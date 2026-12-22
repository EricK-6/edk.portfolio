import {
  memo, useCallback, useEffect, useRef, useState,
  type CSSProperties, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject,
} from 'react'
import { track } from '../analytics'
import type { ChatLink, Reply, Topic } from '../chat/bot'
import { llmEnabled, streamAnswer, type Turn } from '../chat/llm'
import { nearest, warmMatcher } from '../chat/semantic'

// A small helper in the corner that answers questions about Eric from the
// page itself. A question goes down three steps, cheapest first, and stops at
// the first that can answer it:
//
// 1. Rules (src/chat/bot.ts): instant, exact, built from content.ts.
// 2. Meaning (src/chat/semantic.ts): a tiny embedding model in a worker, in
//    the browser, finds the example question closest to what was asked and
//    hands the rules that instead. Still only the site's own words.
// 3. A language model (src/chat/llm.ts, the Worker in /worker): streams a
//    short answer from a fact sheet of the site, on Cloudflare's free tier.
//
// If all three pass, it says so politely. All of it costs nothing to run.
//
// Performance, in order of what it saves:
// - The bot's rules are a chunk of their own, fetched when the visitor shows
//   intent (hovers or focuses the launcher) or once the page has gone idle,
//   so none of it is parsed before first paint.
// - The panel is built on first open and then kept: closing only hides it,
//   so reopening is instant and the conversation keeps its scroll position.
// - The text field owns its own state, so a keystroke re-renders the field,
//   not the conversation. Rows are memoised on a stable id.
// - Every motion is opacity and transform, which the compositor runs alone.
//
// The bubble sits bottom right, under the terminal and the command menu in
// the stacking order, so either of those still opens over it.

type Bot = typeof import('../chat/bot')

let botPromise: Promise<Bot> | undefined
const loadBot = () =>
  (botPromise ??= import('../chat/bot').catch((err) => {
    botPromise = undefined // let the next attempt try again
    throw err
  }))

interface Message {
  id: number
  from: 'bot' | 'visitor'
  text?: string
  reply?: Reply
  // a free-text answer from the language model, streamed in
  ai?: { text: string; done: boolean; links?: ChatLink[] }
  // the rules answered, but for the nearest example question
  matched?: boolean
}

type Status = 'search' | 'think' | null

const AI_CHIPS = ['What has he built?', 'How do I contact him?']

// the conversation as the language model sees it: the last few turns, as text
function toHistory(messages: Message[]): Turn[] {
  const turns: Turn[] = []
  for (const m of messages.slice(-6)) {
    if (m.reply?.intent === 'welcome') continue
    if (m.from === 'visitor') turns.push({ role: 'user', content: m.text ?? '' })
    else if (m.ai) turns.push({ role: 'assistant', content: m.ai.text })
    else if (m.reply && m.id !== 0) {
      turns.push({ role: 'assistant', content: m.reply.blocks.map((b) => (b.kind === 'p' ? b.text : b.items.join('; '))).join(' ') })
    }
  }
  return turns.map((t) => ({ ...t, content: t.content.slice(0, 500) }))
}

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, reducedMotion() ? 0 : ms))

// the stagger index a part of a reply enters at
const at = (i: number) => ({ '--i': i }) as CSSProperties

const media = (q: string) => !!window.matchMedia?.(q).matches
const reducedMotion = () => media('(prefers-reduced-motion: reduce)')
const coarsePointer = () => media('(pointer: coarse)')

const SEEN_KEY = 'chat-seen'
const PEEK_KEY = 'chat-peeked'
const read = (store: 'local' | 'session', key: string) => {
  try { return (store === 'local' ? localStorage : sessionStorage).getItem(key) } catch { return null }
}
const write = (store: 'local' | 'session', key: string) => {
  try { (store === 'local' ? localStorage : sessionStorage).setItem(key, '1') } catch { /* private mode */ }
}

// how long the "typing" beat lasts: a little longer for a longer answer, so
// it reads as a reply rather than a page swap, and never long enough to wait on
function beat(reply: Reply) {
  const size = reply.blocks.reduce((n, b) => n + (b.kind === 'p' ? b.text.length : b.items.join(' ').length), 0)
  return 280 + Math.min(340, size * 0.6)
}

export default function ChatDock() {
  const [open, setOpen] = useState(false)
  const [built, setBuilt] = useState(false)
  const [ready, setReady] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [typing, setTyping] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const [seen, setSeen] = useState(() => read('local', SEEN_KEY) === '1')
  const [peek, setPeek] = useState(false)

  const bot = useRef<Bot | null>(null)
  const topic = useRef<Topic>(null)
  const nextId = useRef(1)
  const busy = useRef(false)
  // bumped by "start over", so an answer still on its way is dropped
  const run = useRef(0)
  const abort = useRef<AbortController>()
  const history = useRef<Message[]>([])
  history.current = messages
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)

  const warm = useCallback(() => {
    if (bot.current) return
    loadBot()
      .then((b) => {
        if (bot.current) return
        bot.current = b
        setMessages((m) => (m.length ? m : [{ id: 0, from: 'bot', reply: b.WELCOME }]))
        setReady(true)
      })
      .catch(() => { /* offline: the next hover or open tries again */ })
  }, [])

  // fetch the rules once the page has settled, so the first open is instant
  useEffect(() => {
    let idle: number | undefined
    const t = setTimeout(() => {
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(warm, { timeout: 4000 })
      else warm()
    }, 2500)
    return () => {
      clearTimeout(t)
      if (idle !== undefined) window.cancelIdleCallback(idle)
      abort.current?.abort()
    }
  }, [warm])

  // once a session, a first-time visitor gets a short "ask me" beside the
  // launcher. It never comes back after they have opened the chat once.
  useEffect(() => {
    if (seen || read('session', PEEK_KEY) === '1') return
    let hide: ReturnType<typeof setTimeout> | undefined
    const show = setTimeout(() => {
      write('session', PEEK_KEY)
      setPeek(true)
      hide = setTimeout(() => setPeek(false), 5500)
    }, 7000)
    return () => { clearTimeout(show); clearTimeout(hide) }
  }, [seen])

  useEffect(() => {
    if (!open) return
    track('chat-open')
    warm()
    setPeek(false)
    if (!seen) { setSeen(true); write('local', SEEN_KEY) }
    // a phone keeps its keyboard down until the visitor taps the field
    if (!coarsePointer()) inputRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      setOpen(false)
      launcherRef.current?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, seen, warm])

  // Keep the newest message in view. A long answer is scrolled to its top,
  // not its end: the reader starts at its first line, not its last.
  useEffect(() => {
    const el = logRef.current
    if (!el || !open) return
    const newest = el.lastElementChild as HTMLElement | null
    const last = messages[messages.length - 1]
    const behavior = reducedMotion() ? 'auto' : 'smooth'
    const top = newest && last?.from === 'bot' && !typing && newest.offsetHeight > el.clientHeight - 24
      ? newest.offsetTop - 12
      : el.scrollHeight
    el.scrollTo({ top, behavior })
  }, [messages, typing, open])

  const ask = useCallback((raw: string) => {
    const text = raw.trim()
    const b = bot.current
    if (!text || !b || busy.current) return false
    busy.current = true
    const gen = run.current
    const past = toHistory(history.current)
    setMessages((m) => [...m, { id: nextId.current++, from: 'visitor', text }])
    const stale = () => gen !== run.current
    const done = () => { busy.current = false; setTyping(false); setStatus(null) }
    const say = (reply: Reply, extra: Partial<Message> = {}) => {
      if (stale()) return
      const id = nextId.current++
      done()
      setMessages((m) => [...m, { id, from: 'bot', reply, ...extra }])
    }

    void (async () => {
      // 1. the rules
      const first = b.respond(text, topic.current)
      if (first.reply.intent !== 'unknown') {
        topic.current = first.topic
        track(`chat-${first.reply.intent}`)
        setTyping(true)
        await pause(beat(first.reply))
        say(first.reply)
        return
      }

      // 2. the nearest example question, by meaning, in the browser
      setTyping(true)
      setStatus('search')
      const ask = await nearest(text, b.EXAMPLES, llmEnabled ? 4000 : 15000)
      if (stale()) return
      if (ask) {
        const second = b.respond(ask, topic.current)
        if (second.reply.intent !== 'unknown' && second.reply.intent !== 'offtopic') {
          topic.current = second.topic
          track(`chat-match-${second.reply.intent}`)
          say(second.reply, { matched: true })
          return
        }
      }

      // 3. the language model, streamed
      if (llmEnabled) {
        setStatus('think')
        const id = nextId.current++
        const controller = new AbortController()
        abort.current = controller
        let shown = false
        let latest = ''
        let frame = 0
        const flush = () => {
          frame = 0
          if (stale()) return
          setMessages((m) => m.map((x) => (x.id === id ? { ...x, ai: { text: latest, done: false } } : x)))
        }
        try {
          const answer = await streamAnswer(text, past, (t) => {
            if (stale()) return
            latest = t
            if (!shown) {
              shown = true
              setTyping(false)
              setStatus(null)
              setMessages((m) => [...m, { id, from: 'bot', ai: { text: t, done: false } }])
            } else if (!frame) {
              // one render a frame, however fast the words arrive
              frame = requestAnimationFrame(flush)
            }
          }, controller.signal)
          cancelAnimationFrame(frame)
          if (stale()) return
          topic.current = null
          track('chat-llm')
          done()
          setMessages((m) => m.map((x) => (x.id === id ? { ...x, ai: { text: answer, done: true, links: b.linksFor(answer) } } : x)))
          return
        } catch {
          cancelAnimationFrame(frame)
          if (stale()) return
          if (shown) {
            done()
            setMessages((m) => m.map((x) => (x.id === id ? { ...x, ai: { text: latest, done: true } } : x)))
            return
          }
        }
      }

      // 4. nothing found it
      track('chat-unknown')
      say(first.reply)
    })()
    return true
  }, [])

  const reset = useCallback(() => {
    const b = bot.current
    if (!b) return
    run.current++
    abort.current?.abort()
    busy.current = false
    topic.current = null
    setTyping(false)
    setStatus(null)
    setMessages([{ id: nextId.current++, from: 'bot', reply: b.WELCOME }])
    track('chat-reset')
    if (!coarsePointer()) inputRef.current?.focus({ preventScroll: true })
  }, [])

  // a tapped suggestion hands the keyboard back to the input, except on a
  // touch screen, where focusing it would throw up the keyboard unasked
  const onChip = useCallback((q: string) => {
    ask(q)
    if (!coarsePointer()) inputRef.current?.focus({ preventScroll: true })
  }, [ask])

  // a link to a section closes the panel on a phone, where it covers the page
  const onLink = useCallback((external?: boolean) => {
    if (!external && media('(max-width: 639px)')) setOpen(false)
  }, [])

  // The panel is built on intent (hover, focus, a touch), a moment before
  // the click, so the click only flips it open and the spring-in has a closed
  // state to spring from. A click with no warning (a keyboard Enter straight
  // after load) builds it closed and opens it two frames later.
  const intent = () => { setBuilt(true); warm() }
  // a visitor typing their own question is the one who may need the matcher,
  // so its model starts loading at their first keystroke, not before
  const onType = useCallback(() => {
    if (bot.current) warmMatcher(bot.current.EXAMPLES)?.catch(() => { /* retried on a miss */ })
  }, [])

  const toggle = () => {
    if (built) { setOpen((o) => !o); return }
    setBuilt(true)
    requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)))
  }

  let lastBot = -1
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].from === 'bot') { lastBot = messages[i].id; break }

  // the welcome is a screen of its own until the first question, then it
  // steps aside so the conversation starts at the top
  const shown = messages.length > 1 ? messages.filter((m) => m.reply?.intent !== 'welcome') : messages
  const welcome = shown.length === 1 && shown[0].reply?.intent === 'welcome' ? shown[0].reply : null

  return (
    <div className="print:hidden">
      {built && (
        <section
          data-open={open}
          aria-label="Ask about Eric"
          className="chat-panel pop fixed bottom-[5rem] right-3 z-40 flex h-[min(600px,calc(100dvh-9.5rem))] w-[min(380px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-grey-200 bg-white sm:bottom-[5.5rem] sm:right-6"
        >
          <header className="flex h-14 flex-none items-center gap-1 border-b border-grey-200 pl-5 pr-2.5">
            <p className="flex-1 truncate text-sm font-semibold text-grey-900">Ask about Eric</p>
            <button
              type="button"
              onClick={reset}
              aria-label="Start over"
              title="Start over"
              className={`chat-icon-btn tap-44 ${messages.length > 1 ? '' : 'invisible'}`}
            >
              <ResetIcon />
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); launcherRef.current?.focus({ preventScroll: true }) }}
              aria-label="Close chat"
              title="Close (Esc)"
              className="chat-icon-btn tap-44"
            >
              <CloseIcon />
            </button>
          </header>

          <div
            ref={logRef}
            className="chat-log relative flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5"
            role="log"
            aria-live="polite"
            aria-busy={messages.some((m) => m.ai && !m.ai.done)}
            aria-label="Conversation"
          >
            {welcome ? (
              <Welcome reply={welcome} onPick={onChip} />
            ) : (
              shown.map((m) =>
                m.from === 'visitor' ? (
                  <VisitorMessage key={m.id} text={m.text!} />
                ) : m.ai ? (
                  <AiMessage key={m.id} text={m.ai.text} done={m.ai.done} links={m.ai.links} latest={m.id === lastBot && !typing} onChip={onChip} onLink={onLink} />
                ) : (
                  <BotMessage key={m.id} reply={m.reply!} matched={m.matched} latest={m.id === lastBot && !typing} onChip={onChip} onLink={onLink} />
                ),
              )
            )}
            {(typing || !ready) && <TypingDots status={status} />}
          </div>

          <Composer inputRef={inputRef} onAsk={ask} onType={onType} disabled={!ready} />
        </section>
      )}

      <button
        ref={launcherRef}
        type="button"
        onClick={toggle}
        onPointerEnter={intent}
        onFocus={intent}
        onTouchStart={intent}
        aria-label={open ? 'Close chat' : 'Ask about Eric'}
        aria-expanded={open}
        data-open={open}
        data-track={open ? undefined : 'chat-launcher'}
        className="chat-launcher fixed bottom-4 right-3 z-40 h-12 w-12 rounded-full text-white sm:bottom-6 sm:right-6"
      >
        <span className="chat-glyph chat-glyph-open"><ChatIcon /></span>
        <span className="chat-glyph chat-glyph-close"><CloseIcon size={20} /></span>
        <span className="chat-hint" data-show={peek && !open} aria-hidden="true">Ask me about Eric</span>
      </button>
    </div>
  )
}

// The field keeps its own text, so typing never re-renders the conversation.
// Up and down walk back through what the visitor has asked, like a shell.
function Composer({ inputRef, onAsk, onType, disabled }: {
  inputRef: RefObject<HTMLInputElement>
  onAsk: (q: string) => boolean
  onType: () => void
  disabled: boolean
}) {
  const [value, setValue] = useState('')
  const history = useRef<string[]>([])
  const cursor = useRef(-1)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!onAsk(value)) return
    history.current.push(value.trim())
    cursor.current = -1
    setValue('')
  }

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    const h = history.current
    if (!h.length) return
    if (e.key === 'ArrowUp' && (cursor.current !== -1 || !value)) {
      e.preventDefault()
      cursor.current = cursor.current === -1 ? h.length - 1 : Math.max(0, cursor.current - 1)
      setValue(h[cursor.current])
    } else if (e.key === 'ArrowDown' && cursor.current !== -1) {
      e.preventDefault()
      cursor.current = cursor.current + 1 >= h.length ? -1 : cursor.current + 1
      setValue(cursor.current === -1 ? '' : h[cursor.current])
    }
  }

  const live = !!value.trim() && !disabled

  return (
    <form onSubmit={submit} className="flex-none px-3 pb-2.5 pt-1">
      <div className="chat-field flex items-center gap-1 rounded-xl border border-grey-control bg-white py-1 pl-3.5 pr-1">
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => { setValue(e.target.value); cursor.current = -1; onType() }}
          onKeyDown={onKeyDown}
          placeholder="Ask a question…"
          aria-label="Your question"
          maxLength={200}
          autoComplete="off"
          enterKeyHint="send"
          className="chat-input h-9 min-w-0 flex-1 bg-transparent text-sm text-grey-900 placeholder:text-grey-400 focus:outline-none"
        />
        <button type="submit" disabled={!live} data-live={live} aria-label="Send" className="chat-send">
          <SendIcon />
        </button>
      </div>
      <p className="mt-2 text-center text-[11px] text-grey-400">
        {llmEnabled ? 'Answers come from this site. AI replies can be imperfect.' : 'Answers come from this site.'}
      </p>
    </form>
  )
}

// The first screen: a hello, then the questions most people ask, as rows
// big enough to tap without aiming.
function Welcome({ reply, onPick }: { reply: Reply; onPick: (q: string) => void }) {
  const intro = reply.blocks.find((b) => b.kind === 'p')
  return (
    <div className="chat-rise pt-2">
      <p className="font-display text-[1.6rem] font-medium leading-tight tracking-tight text-grey-900">Kia ora.</p>
      {intro?.kind === 'p' && <p className="mt-2 text-sm leading-relaxed text-grey-600">{intro.text}</p>}
      <p className="mb-1 mt-7 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-grey-400">Try asking</p>
      <div>
        {(reply.chips ?? []).map((c, i) => (
          <button key={c} type="button" onClick={() => onPick(c)} className="chat-starter chat-rise" style={at(i + 1)}>
            <span>{c}</span>
            <span className="chat-starter-arrow" aria-hidden="true"><ArrowIcon /></span>
          </button>
        ))}
      </div>
    </div>
  )
}

const VisitorMessage = memo(function VisitorMessage({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="chat-mine chat-rise max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm text-grey-900">
        <span className="sr-only">You: </span>
        {text}
      </p>
    </div>
  )
})

function Blocks({ blocks, stagger = false }: { blocks: Reply['blocks']; stagger?: boolean }) {
  return (
    <>
      {blocks.map((b, i) =>
        b.kind === 'p' ? (
          <p key={i} className={stagger ? 'chat-rise' : undefined} style={stagger ? at(i) : undefined}>{b.text}</p>
        ) : (
          <ul key={i} className={`space-y-1.5 ${stagger ? 'chat-rise' : ''}`} style={stagger ? at(i) : undefined}>
            {b.items.map((item, j) => (
              <li key={j} className="flex gap-2.5">
                <span className="mt-[0.65em] inline-block h-1 w-1 flex-none rounded-full bg-grey-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ),
      )}
    </>
  )
}

function Links({ links, from, onLink }: { links: ChatLink[]; from: number; onLink: (external?: boolean) => void }) {
  return (
    <div className="flex max-w-full flex-wrap gap-1.5">
      {links.map((l, i) => (
        <a
          key={l.href + l.label}
          href={l.href}
          onClick={() => onLink(l.external)}
          {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className="chat-link chat-rise"
          style={at(from + i)}
        >
          {l.label}
          <span className="chat-link-arrow" aria-hidden="true">{l.external ? '↗' : '→'}</span>
        </a>
      ))}
    </div>
  )
}

function Chips({ chips, from, onChip }: { chips: string[]; from: number; onChip: (q: string) => void }) {
  return (
    <div className="flex max-w-full flex-wrap gap-1.5 pt-1">
      {chips.map((c, i) => (
        <button key={c} type="button" onClick={() => onChip(c)} className="chat-chip chat-rise" style={at(from + i)}>
          {c}
        </button>
      ))}
    </div>
  )
}

const BotMessage = memo(function BotMessage({ reply, matched, latest, onChip, onLink }: {
  reply: Reply
  matched?: boolean
  latest: boolean
  onChip: (q: string) => void
  onLink: (external?: boolean) => void
}) {
  // each part arrives a beat after the one before it: blocks, then links,
  // then suggestions, so a long answer unfolds instead of landing in one slab
  const n = reply.blocks.length
  const links = reply.links?.length ?? 0
  return (
    <div className="flex flex-col items-start gap-3">
      {matched && <Label>Closest match on the site</Label>}
      <div className="chat-answer space-y-2.5 text-sm leading-relaxed text-grey-800">
        <span className="sr-only">Assistant: </span>
        <Blocks blocks={reply.blocks} stagger />
      </div>
      {links > 0 && <Links links={reply.links!} from={n} onLink={onLink} />}
      {/* suggestions only under the newest answer, so the history stays quiet */}
      {latest && !!reply.chips?.length && <Chips chips={reply.chips} from={n + links} onChip={onChip} />}
    </div>
  )
})

const STATUS: Record<Exclude<Status, null>, string> = {
  search: 'Searching the site',
  think: 'Thinking',
}

function TypingDots({ status }: { status: Status }) {
  return (
    <div className="chat-rise flex h-5 items-center gap-2.5" role="status">
      <span className="sr-only">{status ? STATUS[status] : 'Typing'}</span>
      <span className="flex gap-1">
        {[0, 1, 2].map((d) => (
          <span key={d} className="chat-dot h-1.5 w-1.5 rounded-full bg-grey-400" style={{ animationDelay: `${d * 140}ms` }} />
        ))}
      </span>
      {status && <span key={status} className="chat-rise text-xs text-grey-500">{STATUS[status]}…</span>}
    </div>
  )
}

function Label({ children, ai = false }: { children: string; ai?: boolean }) {
  return (
    <span className="chat-rise inline-flex items-center gap-1.5 text-[11px] font-medium text-grey-400">
      {ai && <SparkIcon />}
      {children}
    </span>
  )
}

// A free-text answer: short paragraphs and "- " lists, as the model is asked
// to write. Rendered as text, never as HTML.
function blocksOf(text: string): Reply['blocks'] {
  const out: Reply['blocks'] = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const item = /^[-*•]\s+(.*)$/.exec(line)
    const last = out[out.length - 1]
    if (item) {
      if (last?.kind === 'list') last.items.push(item[1])
      else out.push({ kind: 'list', items: [item[1]] })
    } else out.push({ kind: 'p', text: line })
  }
  return out
}

const AiMessage = memo(function AiMessage({ text, done, links, latest, onChip, onLink }: {
  text: string
  done: boolean
  links?: ChatLink[]
  latest: boolean
  onChip: (q: string) => void
  onLink: (external?: boolean) => void
}) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Label ai>AI answer</Label>
      <div className={`chat-answer space-y-2.5 text-sm leading-relaxed text-grey-800 ${done ? '' : 'chat-streaming'}`}>
        <Blocks blocks={blocksOf(text.replace(/\*\*/g, ''))} />
      </div>
      {done && !!links?.length && <Links links={links} from={0} onLink={onLink} />}
      {done && latest && <Chips chips={AI_CHIPS} from={links?.length ?? 0} onChip={onChip} />}
    </div>
  )
})

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function SparkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
    </svg>
  )
}

function ChatIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    </svg>
  )
}

function CloseIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

function ResetIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  )
}
