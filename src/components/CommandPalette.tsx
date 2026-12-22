import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { goTo } from '../router'
import { CLUBS_IN_EXPERIENCE, PROFILE, RESUMES } from '../content'
import { track } from '../analytics'

const EMAIL = PROFILE.email
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '')

// Cmd/Ctrl+K command palette. Also opens on a custom 'open-command-palette'
// event so the navbar button (and anything else) can trigger it.
export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [copied, setCopied] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const itemRefs = useRef<(HTMLLIElement | null)[]>([])
  const panelRef = useRef<HTMLDivElement>(null)

  const close = () => setOpen(false)

  // Closing by any route — a command, Escape, a click on the dim, Cmd+K again —
  // leaves it ready rather than still holding the last search.
  useEffect(() => {
    if (!open) { setQuery(''); setActive(0) }
  }, [open])

  const go = (id: string) => {
    close()
    goTo(id)
  }
  const openLink = (href: string) => { close(); window.open(href, '_blank', 'noopener,noreferrer') }
  const downloadCV = (href: string) => {
    close()
    const a = document.createElement('a')
    a.href = href
    a.download = ''
    document.body.appendChild(a)
    a.click()
    a.remove()
  }
  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard blocked - no-op */ }
  }

  // global open/close shortcut + event hook
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault()
        setOpen((o) => !o)
      }
      // No bare "/" any more: a one-key shortcut with no way to turn it off
      // fires on speech input and stray keys (WCAG 2.1.4).
    }
    const onOpenEvent = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('open-command-palette', onOpenEvent)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('open-command-palette', onOpenEvent)
    }
  }, [])

  // While open: focus the input, lock the page behind it, keep Tab inside the
  // dialog, and hand focus back to whatever opened it on the way out. It claims
  // aria-modal, so the keyboard has to actually be modal — Tab used to walk
  // straight out into the tile behind the dim.
  useEffect(() => {
    if (!open) return
    track('palette-open')
    const restoreTo = document.activeElement
    inputRef.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKey = (e: KeyboardEvent) => {
      // Escape from anywhere in the dialog, not only from the input: once you
      // Tab to a row, the input's own handler is no longer the one listening
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false); return }
      if (e.key !== 'Tab') return
      const stops = panelRef.current?.querySelectorAll<HTMLElement>('input, button')
      if (!stops?.length) return
      const first = stops[0]
      const last = stops[stops.length - 1]
      if (!panelRef.current?.contains(document.activeElement)) { e.preventDefault(); first.focus() }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    // Back/forward (or any hash change the palette didn't cause) moves the page
    // underneath it; a menu for a section you have already left should not survive.
    const onHash = () => setOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('hashchange', onHash)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('hashchange', onHash)
      if (restoreTo instanceof HTMLElement) restoreTo.focus()
    }
  }, [open])

  const commands = [
    { id: 'stack', label: 'Ride the stack', hint: 'Silicon to serverless', keywords: 'stack floors ride home top silicon serverless board lift', icon: <HashIcon />, run: () => go('home') },
    { id: 'about', label: 'About', hint: 'Profile', keywords: 'about profile bio me', icon: <HashIcon />, run: () => go('about') },
    { id: 'experience', label: 'Experience', hint: 'Where I’ve worked', keywords: `experience work jobs roles${CLUBS_IN_EXPERIENCE ? ' clubs leadership keb web3 web3uoa' : ''}`, icon: <HashIcon />, run: () => go('experience') },
    { id: 'projects', label: 'Projects', hint: 'Things I’ve built', keywords: 'projects work portfolio builds', icon: <HashIcon />, run: () => go('projects') },
    { id: 'skills', label: 'Skills', hint: 'What I work with', keywords: 'skills tech stack tools', icon: <HashIcon />, run: () => go('skills') },
    { id: 'certifications', label: 'Certifications', hint: 'What I’m certified in', keywords: 'certifications credentials awards aws credly', icon: <HashIcon />, run: () => go('certifications') },
    { id: 'education', label: 'Education', hint: 'Where I’ve studied', keywords: 'education university degree uoa', icon: <HashIcon />, run: () => go('education') },
    { id: 'volunteering', label: 'Volunteering', hint: CLUBS_IN_EXPERIENCE ? 'Events I’ve helped run' : 'Clubs and events I’ve helped run', keywords: `volunteering activities competitions events${CLUBS_IN_EXPERIENCE ? '' : ' leadership clubs keb web3 web3uoa'}`, icon: <HashIcon />, run: () => go('volunteering') },
    { id: 'offclock', label: 'Drum machine', hint: 'Off the clock', keywords: 'drums beat music off the clock sequencer kit play', icon: <HashIcon />, run: () => go('offclock') },
    { id: 'terminal', label: 'Open terminal', hint: isMac ? '⌘ `' : 'Ctrl `', keywords: 'terminal shell cli console command', icon: <TerminalIcon />, run: () => { close(); window.dispatchEvent(new CustomEvent('open-terminal')) } },
    { id: 'contact', label: 'Contact', hint: 'Let’s talk', keywords: 'contact email message reach', icon: <HashIcon />, run: () => go('contact') },
    { id: 'cv-swe', label: 'Download CV : Software', hint: 'PDF', keywords: 'cv resume pdf download software swe engineering', icon: <DownloadIcon />, run: () => downloadCV(RESUMES[0].href) },
    { id: 'cv-eee', label: 'Download CV : Hardware', hint: 'PDF', keywords: 'cv resume pdf download hardware electrical electronics eee', icon: <DownloadIcon />, run: () => downloadCV(RESUMES[1].href) },
    { id: 'email', label: 'Copy email', hint: copied ? 'Copied' : EMAIL, keywords: 'email contact mail copy', icon: <MailIcon />, run: copyEmail },
    { id: 'github', label: 'GitHub', hint: PROFILE.github.handle, keywords: 'github code repos source', icon: <GitHubIcon />, run: () => openLink(PROFILE.github.url) },
    { id: 'linkedin', label: 'LinkedIn', hint: PROFILE.linkedin.handle, keywords: 'linkedin profile network', icon: <LinkedInIcon />, run: () => openLink(PROFILE.linkedin.url) },
  ]

  const q = query.trim().toLowerCase()
  const filtered = q
    ? commands.filter((c) => (c.label + ' ' + c.keywords).toLowerCase().includes(q))
    : commands
  const activeIdx = Math.min(active, Math.max(0, filtered.length - 1))

  const onInputKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, filtered.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') {
      e.preventDefault()
      const c = filtered[activeIdx]
      if (c) { track(`palette-${c.id}`); c.run() }
    }
    else if (e.key === 'Escape') { e.preventDefault(); close() }
  }

  // keep the highlighted row scrolled into view
  useEffect(() => {
    itemRefs.current[activeIdx]?.scrollIntoView({ block: 'nearest' })
  }, [activeIdx, open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh] animate-fade-in"
      onMouseDown={close}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        onMouseDown={(e) => e.stopPropagation()}
        className="pop relative w-full max-w-xl overflow-hidden rounded-2xl border border-grey-300 bg-grey-100 shadow-xl"
      >
        <div className="flex items-center gap-3 border-b border-grey-200 px-4">
          <SearchIcon />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }}
            onKeyDown={onInputKey}
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-autocomplete="list"
            aria-activedescendant={filtered[activeIdx] ? `cmd-${filtered[activeIdx].id}` : undefined}
            aria-label="Search commands"
            placeholder="Jump to a section, download CV, copy email…"
            className="h-12 w-full bg-transparent text-sm text-grey-900 placeholder:text-grey-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded border border-grey-300 px-1.5 py-0.5 font-mono text-[10px] text-grey-500">
            esc
          </kbd>
        </div>

        <p className="sr-only" role="status">
          {filtered.length === 0 ? 'No matches' : `${filtered.length} ${filtered.length === 1 ? 'result' : 'results'}`}
          {copied ? '. Email copied' : ''}
        </p>
        {filtered.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-grey-500">No matches</p>
        )}
        <ul id="cmd-list" role="listbox" aria-label="Commands" className="max-h-[55vh] overflow-y-auto p-2 empty:hidden">
          {filtered.map((c, i) => (
            <li
              key={c.id}
              id={`cmd-${c.id}`}
              role="option"
              aria-selected={i === activeIdx}
              ref={(el: HTMLLIElement | null) => { itemRefs.current[i] = el }}
              onMouseEnter={() => setActive(i)}
              onClick={() => { track(`palette-${c.id}`); c.run() }}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                i === activeIdx ? 'bg-grey-200' : ''
              }`}
            >
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-md border border-grey-200 text-grey-500">
                  {c.icon}
                </span>
                <span className="flex-1 text-sm font-medium text-grey-900">{c.label}</span>
                <span className="font-mono text-xs text-grey-400 truncate max-w-[45%] text-right">{c.hint}</span>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-4 border-t border-grey-200 px-4 py-2 text-[11px] text-grey-500">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
            <span className="flex items-center gap-1"><Kbd>↵</Kbd> select</span>
          </div>
          <span className="flex items-center gap-1"><Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd><Kbd>K</Kbd> toggle</span>
        </div>
      </div>
    </div>
  )
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-[18px] items-center justify-center rounded border border-grey-300 px-1 py-0.5 font-mono text-[10px] leading-none text-grey-500">
      {children}
    </kbd>
  )
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-grey-400">
      <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
    </svg>
  )
}
function TerminalIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  )
}
function HashIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="9" x2="20" y2="9" /><line x1="4" y1="15" x2="20" y2="15" /><line x1="10" y1="3" x2="8" y2="21" /><line x1="16" y1="3" x2="14" y2="21" />
    </svg>
  )
}
function DownloadIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  )
}
function MailIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" />
    </svg>
  )
}
function GitHubIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56 0-.27-.01-1-.02-1.96-3.2.7-3.88-1.54-3.88-1.54-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.77 1.05.77 2.11 0 1.52-.01 2.75-.01 3.12 0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5z" />
    </svg>
  )
}
function LinkedInIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.05-1.86-3.05-1.86 0-2.15 1.45-2.15 2.95v5.67H9.32V9h3.42v1.56h.05a3.75 3.75 0 0 1 3.38-1.86c3.61 0 4.28 2.38 4.28 5.47v6.28zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.55V9h3.57v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45C23.2 24 24 23.23 24 22.28V1.72C24 .77 23.2 0 22.22 0z" />
    </svg>
  )
}
