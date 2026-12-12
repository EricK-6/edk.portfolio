import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import Section from './Section'
import { useOnScreen } from '../useOnScreen'
import { emphasise } from './emphasise'
import { byRecent, PROJECTS, type BuildLogEntry, type Project, type ProjectDocument, type ProjectLink } from '../content'

// The three columns the university shelf is read in. The degree covers all
// three, and which is which is the one thing six cards in a row cannot say.
const DISCIPLINES = [
  { id: 'software', label: 'Software' },
  { id: 'firmware', label: 'Firmware' },
  { id: 'hardware', label: 'Hardware' },
] as const

// The same idea for the self-initiated shelf: what kind of system each one is.
// These do not fall into columns the way the degree does, so a label sits over
// the run of cards it names instead: neighbours of the same kind share one.
// The two learning projects read as one kind, so they share one too.
const KINDS: Record<string, string> = {
  fullstack: 'Full-stack',
  ml: 'AI & ML',
  ai: 'AI & ML',
  frontend: 'Frontend',
  backend: 'Backend',
}

// The self-initiated shelf in reading order, three to a row like the degree's:
// PULSE, Fivean and bLLaMe on top, KEB, V&S and SLOTLY under them. A project
// not listed here still shows, after these, newest first.
const SELF_ORDER = ['sentiment-pulse', 'fivean', 'bllame', 'keb-web-design', 'vibe-and-stack', 'slotly']
const selfRank = (p: Project) => {
  const i = SELF_ORDER.indexOf(p.slug)
  return i === -1 ? SELF_ORDER.length : i
}

// The hairline is a pseudo-element parked in the middle of the 20px column
// gap, so the partition costs the columns no width and all three stay exactly
// as wide as each other. Only from lg, where the three really are side by
// side; narrower than that they wrap, and the rule under each label does the
// separating on its own.
const HAIRLINE =
  'lg:before:absolute lg:before:-left-[10px] lg:before:top-1 lg:before:h-[calc(100%-0.5rem)] lg:before:w-px lg:before:bg-grey-200 lg:before:content-[""]'

function KindLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 border-b border-grey-200 pb-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-grey-400">
      {children}
    </div>
  )
}

// One column a kind of work, each under its own label, so the range reads at a
// glance rather than as a row of cards. `equal` gives every card one height
// (see ProjectCard), so the cards line up across the columns.
function Columns({
  columns,
  items,
  equal = false,
}: {
  columns: readonly { id: string; label: string }[]
  items: Project[]
  equal?: boolean
}) {
  // only the columns that hold something, so the hairlines land between real neighbours
  const filled = columns.filter(({ id }) => items.some((p) => p.discipline === id))
  return (
    <div className="mt-6 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {filled.map(({ id, label }, i) => {
        const group = items.filter((p) => p.discipline === id)
        return (
          <div key={id} className={`relative flex flex-col ${i > 0 ? HAIRLINE : ''}`}>
            <KindLabel>{label}</KindLabel>
            <div className={`flex flex-1 flex-col gap-5 ${equal ? '' : '[&>article]:flex-1'}`}>
              {group.map((p) => (
                <ProjectCard key={p.title} project={p} equal={equal} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Written out whole so Tailwind sees every class it has to generate.
const SPAN = ['', 'lg:col-span-1', 'lg:col-span-2', 'lg:col-span-3']
const COLS = ['', 'lg:grid-cols-1', 'lg:grid-cols-2', 'lg:grid-cols-3']

// The same grid and the same card as the degree's, read row by row. From lg,
// where three sit side by side, a run of neighbours of one kind shares a label
// across its cards (a run never crosses into the next row). Narrower than
// that the rows reflow, so the runs are flattened with `contents` and every
// card carries its kind on its own.
function Cells({ items }: { items: Project[] }) {
  const runs: { label: string; start: number; items: Project[] }[] = []
  items.forEach((p, i) => {
    const label = p.discipline ? KINDS[p.discipline] ?? '' : ''
    const last = runs[runs.length - 1]
    if (last && last.label === label && i % 3 !== 0) last.items.push(p)
    else runs.push({ label, start: i, items: [p] })
  })
  return (
    <div className="mt-6 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {runs.map(({ label, start, items: run }) => (
        <div key={run[0].title} className={`contents lg:relative lg:flex lg:flex-col ${SPAN[run.length]} ${start % 3 > 0 ? HAIRLINE : ''}`}>
          <div className="hidden lg:block">
            <KindLabel>{label}</KindLabel>
          </div>
          <div className={`contents lg:grid lg:flex-1 lg:gap-x-5 ${COLS[run.length]}`}>
            {run.map((p) => (
              <div key={p.title} className="flex flex-col [&>article]:flex-1">
                <div className="lg:hidden">
                  <KindLabel>{label}</KindLabel>
                </div>
                <ProjectCard project={p} equal />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// A quiet rule-and-label separating the two shelves of the section.
function SubLabel({ children, count, className = '' }: { children: ReactNode; count: number; className?: string }) {
  return (
    <div className={`flex items-baseline gap-3 border-b border-grey-200 pb-2.5 ${className}`}>
      <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-grey-500">
        {children}
      </h3>
      <span className="ml-auto font-mono text-[11px] tabular-nums text-grey-400">
        {String(count).padStart(2, '0')}
      </span>
    </div>
  )
}

// small counts as words: a sentence reads better than a numeral
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const cap = (w: string) => w[0].toUpperCase() + w.slice(1)

export default function Projects() {
  // Every project shows its own media.
  //
  // This was a master-detail explorer: a list of eight titles beside one
  // detail card. It was built for the old layout, where a section had to fit
  // inside a single fixed-height tile and only one thing could be on screen at
  // once. The cost was that seven of the eight projects were invisible at any
  // moment — and four of them are short videos of hardware actually running,
  // which is the most persuasive thing on the site. A recruiter skimming saw a
  // list of eight words.
  //
  // A scrolling document has no such constraint, so the section is three
  // shelves, and the shelf a project sits on is also how big it is drawn:
  //
  //   awarded  a full-width row each, big enough for the clip to read
  //   self     a third-width card, three to a row, each under its kind
  //   uni      a third-width card, in its discipline's column
  //
  // Depth did not go anywhere: the build log is still one click away on the
  // ones that have one.
  // The awarded pair keeps the order it is written in rather than sorting by
  // date: the two rows alternate sides, so their order is a composition and
  // not a chronology. The self-initiated shelf is placed by SELF_ORDER.
  // The degree shelf is newest first within each column. `filter` hands back
  // a new array, so sorting it in place leaves the authored order alone.
  const awarded = PROJECTS.filter((p) => p.shelf === 'awarded')
  const self = PROJECTS.filter((p) => p.shelf === 'self').sort((a, b) => selfRank(a) - selfRank(b) || byRecent(a, b))
  const uni = PROJECTS.filter((p) => p.shelf === 'uni').sort(byRecent)
  const logs = PROJECTS.filter((p) => p.log).length
  return (
    <Section
      id="projects"
      kicker="Projects"
      title="Things I've built"
      // The counts are read off the list, so the sentence stays true as it
      // grows. The logs exist for the ones taken on outside any course, which
      // is what makes them worth pointing at.
      subtitleOneLine
      subtitle={
        <>
          {cap(WORDS[awarded.length])} awarded, {WORDS[self.length]} I took on myself, {WORDS[uni.length]} from my
          degree. The {WORDS[logs]} I chose come with a{' '}
          {/* nowrap, with the full stop inside it, so the phrase never splits across lines */}
          <span className="whitespace-nowrap">
            <strong className="font-semibold text-grey-900">build log</strong>.
          </span>
        </>
      }
      wide
    >
      <SubLabel count={awarded.length}>Awarded in competition</SubLabel>
      <div className="mt-6 space-y-8 sm:space-y-12">
        {awarded.map((p, i) => (
          <FeatureRow key={p.title} project={p} reverse={i % 2 === 1} />
        ))}
      </div>

      {/* The same cards as the degree work, so the two shelves read as one
          body of work: nobody set these, which is the whole reason they sit
          apart. The grid follows SELF_ORDER, not the dates. */}
      <SubLabel count={self.length} className="mt-14">Self-initiated</SubLabel>
      <Cells items={self} />

      {/* One column a discipline, so the degree's range reads at a glance
          rather than as six cards in a row. The labels are lighter than the
          shelf's own, because they sit under it. */}
      <SubLabel count={uni.length} className="mt-14">Engineered at university</SubLabel>
      <Columns columns={DISCIPLINES} items={uni} equal />

      {/* A postscript, centred, the way a letter ends: the one line about this
          site, where the work ends. It used to sit in the footer where nobody
          reads. */}
      <p className="mt-12 text-center font-mono text-[11px] tracking-wide text-grey-400">
        P.S. This site is built with{' '}
        <a
          href="https://www.typescriptlang.org/"
          target="_blank"
          rel="noreferrer"
          className="underline decoration-grey-300 underline-offset-2 transition-colors hover:text-grey-700"
        >
          TypeScript
        </a>
        ,{' '}
        <a
          href="https://tailwindcss.com/"
          target="_blank"
          rel="noreferrer"
          className="underline decoration-grey-300 underline-offset-2 transition-colors hover:text-grey-700"
        >
          Tailwind CSS
        </a>
        ,{' '}
        <a
          href="https://threejs.org/"
          target="_blank"
          rel="noreferrer"
          className="underline decoration-grey-300 underline-offset-2 transition-colors hover:text-grey-700"
        >
          Three.js
        </a>{' '}
        and{' '}
        {/* the chat's in-browser model; the four Ts are a happy accident */}
        <a
          href="https://huggingface.co/docs/transformers.js"
          target="_blank"
          rel="noreferrer"
          className="underline decoration-grey-300 underline-offset-2 transition-colors hover:text-grey-700"
        >
          Transformers.js
        </a>
        .
      </p>
    </Section>
  )
}

// The clip or the still, in a 16:10 well.
//
// A video only plays while it is actually on screen — with four of them in one
// section, letting them all loop the whole way down the page is real battery
// for no benefit, and `useOnScreen` answers the honest question of whether
// anyone can see it.
function ProjectMedia({ project, rounded = 'rounded-xl', fill = false }: { project: Project; rounded?: string; fill?: boolean }) {
  const { title, image, video, focus, aspect, letterbox, year, period, rank, ongoing } = project
  const ref = useRef<HTMLVideoElement | HTMLImageElement>(null)
  const onScreen = useOnScreen(ref)
  // A <video> fetches its poster (and, with preload="metadata", the head of
  // its file) the moment it is in the DOM, whatever `loading` says, so five
  // clips far down the page were taking ~270KB of a phone's first seconds
  // from the intro photograph. They get their poster and source once they
  // come within a couple of screens instead, and keep them after.
  const near = useOnScreen(ref, '1200px 0px', true)

  useEffect(() => {
    const v = ref.current
    if (!v || !video || !(v instanceof HTMLVideoElement)) return
    if (onScreen) v.play().catch(() => { /* autoplay policy: the poster stays */ })
    else v.pause()
  }, [onScreen, video])

  // Three cases, and only one of them crops.
  //
  // `aspect` means the clip carries its own shape — a wide dashboard, say —
  // so the box is cut to fit the picture rather than the picture to the box.
  // Nothing is lost and there is no grey to pad it out with; the row centres
  // it against the text instead.
  //
  // Otherwise a feature row stretches the well to the row's height (`fill`),
  // and a grid card uses a plain 16:10. Both cover, because both are ordinary
  // photographs and stills where a small crop costs nothing.
  // A badge is a stamp, not a span: a period that runs across months is shown
  // by the one it ended in, so 'May 2026 to Jun 2026' stamps as 'Jun 2026'.
  const stamp = fill ? year : period?.split(/\s+to\s+/).pop() ?? year

  const box = aspect || (fill ? 'aspect-[16/10] md:aspect-auto md:h-full' : 'aspect-[16/10]')

  return (
    <div
      className={`relative w-full ${box} overflow-hidden bg-grey-100 ${rounded} ${
        image || video ? '' : 'flex items-center justify-center'
      }`}
      style={letterbox ? { background: letterbox } : undefined}
    >
      {video ? (
        <video
          ref={ref as RefObject<HTMLVideoElement>}
          src={near ? video : undefined}
          poster={near ? image : undefined}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={`${title} demo`}
          className="h-full w-full object-cover"
          style={focus ? { objectPosition: focus } : undefined}
        />
      ) : image ? (
        <img
          ref={ref as RefObject<HTMLImageElement>}
          src={image}
          alt={title}
          loading="lazy"
          decoding="async"
          className={`h-full w-full ${letterbox ? 'object-contain' : 'object-cover'}`}
          style={focus ? { objectPosition: focus } : undefined}
        />
      ) : (
        // Nothing to show yet. The well says so rather than standing empty or
        // filling with a letter that means nothing: there is no screenshot of
        // a robot that is still on the bench.
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-grey-400">
          {ongoing ? 'Coming soon' : title[0]}
        </span>
      )}
      {/* Both badges live inside the media box, not on the column around it.
          The column is full height so a clip can centre in it — pinning the
          rank to the column left it floating in the gap above the picture,
          while the year (already in here) sat correctly on the corner. */}
      {rank && (
        <span className="absolute left-3 top-3 inline-flex items-center rounded-full bg-white/90 px-2.5 py-1 shadow-sm backdrop-blur">
          <RankChip rank={rank} />
        </span>
      )}
      {/* A grid card has no line of its own for the date, so the badge carries
          the month; a feature row already prints the period under its title,
          so there the badge stays the year and does not say it twice. */}
      {stamp && (
        <span className="absolute right-3 top-3 rounded-full bg-white/85 px-2.5 py-1 text-xs font-medium text-grey-800 backdrop-blur">
          {stamp}
        </span>
      )}
    </div>
  )
}

// Lets something outside the section open a project: the terminal's
// `open spottern` dispatches `project-request` with the slug, and the matching
// row or card opens its build log (or, with no log, turns its card over).
export type ProjectRequest = { slug: string; what: 'log' | 'details' }

function useProjectRequests(slug: string, setLog: (v: boolean) => void, setDetails?: (v: boolean) => void) {
  useEffect(() => {
    const onRequest = (e: Event) => {
      const req = (e as CustomEvent<ProjectRequest>).detail
      if (req?.slug !== slug) return
      if (req.what === 'log') setLog(true)
      else setDetails?.(true)
    }
    window.addEventListener('project-request', onRequest)
    return () => window.removeEventListener('project-request', onRequest)
  }, [slug, setLog, setDetails])
}

// An awarded project, full width: the clip on one side and the case for it on
// the other. The two alternate sides so the pair does not read as one block.
function FeatureRow({ project, reverse }: { project: Project; reverse: boolean }) {
  const { title, tag, period, role, awardedBy, hostedBy, org, highlights, tech, links, documents, log } = project
  const [logOpen, setLogOpen] = useState(false)
  useProjectRequests(project.slug, setLogOpen)

  return (
    // Both columns stretch to the same height and both finish on the same
    // line. Neither centring nor top-aligning did that: the two clips are
    // different shapes (a 1.28:1 robot video, a 2.05:1 dashboard), so one side
    // always ran out before the other and the row read as lopsided. Now the
    // well takes its height from the row, and the text column is a flex column
    // whose tech and links are pushed to the bottom — so the picture and the
    // case for it share a top edge and a bottom edge.
    // the id is the project's anchor: erickk.cloud/#spottern (and /spottern,
    // via 404.html) lands here
    <article id={project.slug} className="grid gap-6 md:grid-cols-[1.05fr_1fr] md:gap-10">
      {/* items-center: a clip that keeps its own shape sits level with the
          middle of the text beside it. One that fills the row is already the
          full height, so centring costs it nothing. */}
      <div className={`relative flex items-center ${reverse ? 'md:order-2' : ''}`}>
        <ProjectMedia project={project} rounded="rounded-2xl" fill />
      </div>

      <div className={`flex flex-col ${reverse ? 'md:order-1' : ''}`}>
        <div className="flex items-start justify-between gap-4">
          {tag && (
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-award">
              {tag}
            </div>
          )}
        </div>
        <h4 className="mt-2 text-xl font-semibold tracking-tight text-grey-900 sm:text-2xl">{title}</h4>
        <div className="mt-1 text-sm text-grey-500">{period}</div>
        <div className="mt-2 text-sm font-medium text-grey-700">:: {role}</div>

        {(awardedBy || hostedBy || org) && (
          <Affiliation
            label={awardedBy ? 'Awarded by' : hostedBy ? 'Hosted by' : 'Associated with'}
            names={awardedBy ?? hostedBy ?? (org ? [org] : [])}
          />
        )}

        {highlights && highlights.length > 0 && (
          <ul className="mt-4 space-y-2 text-sm leading-relaxed text-grey-700">
            {highlights.map((h) => (
              <li key={h} className="flex gap-2">
                <span aria-hidden="true" className="mt-[0.5em] inline-block h-1.5 w-1.5 flex-none rounded-full bg-accent" />
                <span>{emphasise(h)}</span>
              </li>
            ))}
          </ul>
        )}

        {/* mt-auto: the stack below the prose sits on the bottom edge of the
            row, level with the foot of the picture beside it */}
        {tech && tech.length > 0 && (
          <div className="mt-auto flex flex-wrap gap-1.5 pt-5">
            {tech.map((t) => <span key={t} className="tag">{t}</span>)}
          </div>
        )}

        <ProjectLinks
          slug={project.slug}
          links={links}
          documents={documents}
          log={log}
          onOpenLog={() => setLogOpen(true)}
          className={tech && tech.length > 0 ? 'mt-5' : 'mt-auto pt-5'}
        />
      </div>

      {logOpen && <BuildLogModal project={project} onClose={() => setLogOpen(false)} />}
    </article>
  )
}

// One of the six, in the grid.
//
// The card shows what the work is; a press turns it over for why it matters —
// the same two highlights the awarded rows carry, plus the full tech list.
// Same contract as the certificate medallions: nothing moves until you ask,
// and the next press puts it back.
//
// The links are deliberately outside the part that turns over. They sit in a
// footer that both faces share, so a demo or a repo is one click away whether
// the card is showing its picture or its detail — and, because the footer is
// a sibling of the toggle rather than inside it, those links are never nested
// inside a button.
//
// The detail is an overlay pinned to the flip region rather than an expansion,
// so opening one never changes the height of its grid row and never pushes the
// five cards around it.
//
// `equal` pins the height, so the degree shelf's six cards are one size
// whatever they hold: the front already stretches (flex-1) and the footer sits
// on the bottom edge, so a card with less to say just has more air in it.
function ProjectCard({ project, equal = false }: { project: Project; equal?: boolean }) {
  const { title, tag, role, highlights, tech, icon, links, documents, log } = project
  const [open, setOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  // A card only turns over if there is something on the other side. One still
  // being built has no highlights yet, so it is a plain card: no cursor, no
  // tab stop, and no "Click for details" promising a face that never arrives.
  const flips = Boolean(highlights?.length)
  useProjectRequests(project.slug, setLogOpen, flips ? setOpen : undefined)
  const frontRef = useRef<HTMLDivElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const hasOpened = useRef(false)

  // A disclosure has to hand focus back where it came from. Opening moves it
  // into the detail (so a screen reader lands on what appeared, and Escape has
  // somewhere to be heard); closing returns it to the card that opened it.
  //
  // Both happen in the effect, not in the handlers: the front is `invisible`
  // while the card is open, and calling .focus() on it from inside the click
  // handler ran before React had re-rendered — so it was still unfocusable,
  // the call silently did nothing, and focus fell to <body>.
  useEffect(() => {
    if (open) {
      hasOpened.current = true
      detailRef.current?.focus()
    } else if (hasOpened.current) {
      hasOpened.current = false
      frontRef.current?.focus()
    }
  }, [open])

  // `equal` is a floor, not a fixed height: 33.5rem is what the tallest card
  // (a build log and two buttons under two rows of tags) needs at the widest a
  // three-up card gets, so on a desktop every card on both shelves is exactly
  // this tall. On a tablet the 16:10 well grows with the card and a card may
  // grow past it rather than cut off its own buttons. On a phone, one to a
  // row, there is nothing to line up with, so each is as tall as it is.
  return (
    <article id={project.slug} className={`card relative flex flex-col overflow-hidden !p-0 ${equal ? 'sm:min-h-[33.5rem]' : 'h-full'}`}>
      {/* the part that turns over */}
      <div className="relative flex flex-1 flex-col">
        <div
          ref={frontRef}
          {...(flips
            ? {
                role: 'button',
                tabIndex: 0,
                'aria-expanded': open,
                'aria-label': `${title}: show details`,
                'data-track': `details-${project.slug}`,
                onClick: () => setOpen(true),
                onKeyDown: (e: ReactKeyboardEvent<HTMLDivElement>) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true) }
                },
              }
            : {})}
          className={`flex flex-1 flex-col ${
            flips ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent' : ''
          } ${open ? 'invisible' : ''}`}
        >
          <ProjectMedia project={project} rounded="rounded-none" />

          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h4 className="flex items-center gap-2 text-[15px] font-semibold text-grey-900">
                  <ProjectIcon type={icon} />
                  {title}
                </h4>
                <div className="mt-0.5 text-xs text-grey-500">{tag}</div>
              </div>
            </div>
            {role && <div className="mt-2 text-sm text-grey-700">{role}</div>}

            {tech && tech.length > 0 && (
              // capped at four on the front; the detail face carries the lot
              <div className="mt-4 flex flex-wrap gap-1.5">
                {tech.slice(0, 4).map((t) => <span key={t} className="tag">{t}</span>)}
                {tech.length > 4 && (
                  <span className="self-center font-mono text-[11px] text-grey-400">+{tech.length - 4}</span>
                )}
              </div>
            )}

            {flips && (
              <div className="mt-auto pt-5 font-mono text-[10px] uppercase tracking-[0.14em] text-grey-400">
                Click for details
              </div>
            )}
          </div>
        </div>

        {open && (
          <div
            ref={detailRef}
            tabIndex={-1}
            // a press anywhere on the face puts it back
            onClick={() => setOpen(false)}
            onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
            className="absolute inset-0 z-10 flex flex-col gap-3 overflow-y-auto overscroll-contain bg-white p-5 focus:outline-none"
          >
            <h4 className="flex items-center gap-2 text-[15px] font-semibold text-grey-900">
              <ProjectIcon type={icon} />
              {title}
            </h4>

            {highlights && highlights.length > 0 && (
              <ul className="space-y-2 text-[13px] leading-relaxed text-grey-700">
                {highlights.map((h) => (
                  <li key={h} className="flex gap-2">
                    <span aria-hidden="true" className="mt-[0.5em] inline-block h-1 w-1 flex-none rounded-full bg-accent" />
                    <span>{emphasise(h)}</span>
                  </li>
                ))}
              </ul>
            )}

            {tech && tech.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tech.map((t) => <span key={t} className="tag">{t}</span>)}
              </div>
            )}

            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setOpen(false) }}
              className="mt-auto self-start pt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-grey-400 transition-colors hover:text-grey-700"
            >
              Click again to close
            </button>
          </div>
        )}
      </div>

      {/* the footer both faces share */}
      {(log || links?.length > 0) && (
        <div className="border-t border-grey-200 px-5 py-4">
          <ProjectLinks slug={project.slug} links={links} log={log} onOpenLog={() => setLogOpen(true)} stacked />
        </div>
      )}

      {/* A document is not a footer: the card is a fixed height, and a footer
          row for one button pushed it out past the edge. It floats in the
          bottom right corner instead, over either face. */}
      {documents && documents.length > 0 && (
        <ProjectLinks slug={project.slug} documents={documents} onOpenLog={() => {}} className="absolute bottom-2 right-3 z-20" />
      )}

      {logOpen && <BuildLogModal project={project} onClose={() => setLogOpen(false)} />}
    </article>
  )
}

// `stacked` (the grid cards) gives the build log a row of its own: a card is
// too narrow for it and two buttons, and wrapping stranded "Git repo" alone.
function ProjectLinks({ slug, links, documents, log, onOpenLog, stacked = false, className = '' }: { slug: string; links?: ProjectLink[]; documents?: ProjectDocument[]; log?: BuildLogEntry[]; onOpenLog: () => void; stacked?: boolean; className?: string }) {
  const [viewing, setViewing] = useState<ProjectDocument | null>(null)
  if (!log && !links?.length && !documents?.length) return null
  const docClass = 'tap-44 inline-flex items-center gap-1.5 rounded-lg border border-grey-300 bg-white px-3 py-1.5 text-sm font-medium text-grey-800 transition hover:border-grey-400 hover:text-grey-900'
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      {log && (
        <button
          type="button"
          onClick={onOpenLog}
          data-track={`buildlog-${slug}`}
          className={`tap-44 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline ${stacked && links?.length ? 'basis-full justify-start' : ''}`}
        >
          Open the build log
        </button>
      )}
      {links?.map((l) => {
        const demo = /demo/i.test(l.label)
        const git = l.href.includes('github.com')
        return (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noreferrer"
            data-track={`${demo ? 'demo' : git ? 'repo' : 'link'}-${slug}`}
            // the mark alone for a repo: the label stays for screen readers
            aria-label={git ? l.label : undefined}
            title={git ? l.label : undefined}
            className="tap-44 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-grey-300 bg-white px-3 py-1.5 text-sm font-medium text-grey-800 transition hover:border-grey-400 hover:text-grey-900"
          >
            {demo && <LiveLed />}
            {git && <GitHubIcon />}
            {!git && l.label}
          </a>
        )
      })}
      {documents?.map((d) =>
        d.images ? (
          <button key={d.label} type="button" onClick={() => setViewing(d)} data-track={`doc-${slug}`} className={docClass}>
            <PosterIcon />
            {d.label}
          </button>
        ) : (
          <a key={d.label} href={d.href} target="_blank" rel="noreferrer" data-track={`doc-${slug}`} className={docClass}>
            {d.label}
          </a>
        )
      )}
      {viewing?.images && (
        <Modal label={viewing.label} heading={viewing.label} onClose={() => setViewing(null)} wide>
          <div className="grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-5">
            {viewing.images.map((src) => (
              <img key={src} src={src} alt="" className="w-full rounded-lg border border-grey-200" />
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}

function RankChip({ rank }: { rank: string }) {
  return (
    <span className="min-w-[2.6rem] flex-none rounded bg-award-soft/20 px-1 py-0.5 text-center font-mono text-[10px] font-semibold uppercase leading-none tracking-tight text-award">
      {rank}
    </span>
  )
}

// The small glyph before each grid card's title (the two awarded projects
// carry a RankChip instead). A hue per project so the grid stays scannable at
// a glance. These sit one stop darker than the originals and at 80% opacity:
// full-strength 500s were a rainbow competing with the award chips, and a
// single flat grey went too far the other way and vanished.
const ICON_STYLES: Record<string, string> = {
  bot: 'text-violet-600/80',
  car: 'text-rose-600/80',
  cloud: 'text-sky-600/80',
  globe: 'text-indigo-600/80',
  zap: 'text-yellow-600/80',
  cpu: 'text-lime-700/80',
  chart: 'text-orange-600/80',
  phone: 'text-emerald-600/80',
  database: 'text-teal-600/80',
  hand: 'text-fuchsia-600/80',
  branch: 'text-pink-600/80',
  layers: 'text-blue-600/80',
}

const ICON_PATHS: Record<string, ReactNode> = {
  // a head, two eyes and an antenna: the two bots, rather than borrowing the
  // chip and the lightning bolt that already mean something else here
  bot: (
    <>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 3v5" />
      <circle cx="12" cy="3" r="1" />
      <path d="M9 13h.01M15 13h.01" />
    </>
  ),
  car: (
    <>
      <path d="M5 12l1.6-4A2 2 0 0 1 8.5 6.7h7a2 2 0 0 1 1.9 1.3L19 12" />
      <rect x="3" y="12" width="18" height="4.5" rx="1.5" />
      <circle cx="7.5" cy="17.5" r="1.8" />
      <circle cx="16.5" cy="17.5" r="1.8" />
    </>
  ),
  cloud: <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
      <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  zap: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />,
  cpu: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2" />
    </>
  ),
  chart: (
    <>
      <path d="M3 3v18h18" />
      <path d="M8 17v-3M13 17V8M18 17V5" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M12 18h.01" />
    </>
  ),
  // an open hand, four fingers and a thumb: the one project you sign to
  hand: (
    <>
      <path d="M18 11V6a2 2 0 0 0-4 0" />
      <path d="M14 10V4a2 2 0 0 0-4 0v2" />
      <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </>
  ),
  // a git branch, a trunk and the commit it split from: the one project that
  // reads a repository's history
  branch: (
    <>
      <path d="M6 3v12" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </>
  ),
  // three stacked sheets: the one project about picking each layer of a stack
  layers: (
    <>
      <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
      <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
      <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
    </>
  ),
}

function ProjectIcon({ type }: { type?: string }) {
  if (!type) return null
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`flex-none ${ICON_STYLES[type] ?? ''}`}
    >
      {ICON_PATHS[type]}
    </svg>
  )
}

const LOGOS: Record<string, string> = {
  AWS: './aws.jpg',
  BNZ: './bnz.jpg',
  KEB: './KEB.webp',
  UoA: './UoA.jpg',
}

const shortForm = (name: string) => {
  const bracketed = name.match(/\(([^)]+)\)/)
  if (bracketed) return bracketed[1]
  const initials = name.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join('')
  return initials.slice(0, 4) || name.slice(0, 2).toUpperCase()
}
const fullName = (name: string) => name.replace(/\s*\([^)]*\)\s*/g, ' ').trim()

function Affiliation({ label, names }: { label: string; names: string[] }) {
  return (
    <div className="mt-3">
      <div className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-grey-400">
        {label}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {names.map((name) => {
          const key = shortForm(name)
          const logo = LOGOS[key]
          return (
            <span
              key={name}
              className="inline-flex items-center gap-2 rounded-lg border border-grey-300/80 bg-grey-100 py-1 pl-1.5 pr-2.5"
            >
              {logo ? (
                // one fixed height, width free: the square marks (AWS, BNZ,
                // UoA, KEB) come out as 24px squares, and a wide wordmark would
                // keep its proportions instead of being squashed square
                <img
                  src={logo}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-6 w-auto max-w-[4.5rem] flex-none rounded object-contain"
                />
              ) : (
                // an organisation with no logo file gets its initials, in
                // neutral grey: an accent-tinted badge read as a status pill
                <span className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded bg-grey-200 px-1.5 font-mono text-[10px] font-semibold tracking-wider text-grey-600">
                  {key}
                </span>
              )}
              <span className="text-xs font-medium text-grey-700">{fullName(name)}</span>
            </span>
          )
        })}
      </div>
    </div>
  )
}

// blinking green LED marking a deployed demo you can open right now
function LiveLed() {
  return (
    <span aria-hidden="true" className="relative flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
    </span>
  )
}

function PosterIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <circle cx="9" cy="9" r="1.5" />
      <path d="m20 16-5-5-8 8" />
    </svg>
  )
}

function GitHubIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56 0-.27-.01-1-.02-1.96-3.2.7-3.88-1.54-3.88-1.54-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.77 1.05.77 2.11 0 1.52-.01 2.75-.01 3.12 0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5z" />
    </svg>
  )
}

// A pipeline, drawn the way Experience draws a career: a hairline with a dot
// at each stop. Each stage is numbered, named, and given the one thing it
// does, so the architecture reads in the order data actually moves through
// it. Plain markup rather than a diagram: it wraps on a phone, it is the
// page's own grammar, and a screen reader gets an ordered list.
function Pipeline({ stages }: { stages: NonNullable<BuildLogEntry['flow']> }) {
  return (
    <ol className="mb-1 mt-3 space-y-2 border-l border-grey-200 pl-4">
      {stages.map((st, i) => (
        <li key={st.node} className="relative grid grid-cols-[1.6rem_1fr] text-sm sm:grid-cols-[1.6rem_13.5rem_1fr]">
          <span aria-hidden="true" className="absolute -left-[20.5px] top-[0.55em] h-2 w-2 rounded-full bg-accent ring-2 ring-white" />
          <span className="pt-[0.2em] font-mono text-[10px] tabular-nums text-grey-400">{String(i + 1).padStart(2, '0')}</span>
          <span className="font-medium text-grey-900">{st.node}</span>
          <span className="col-start-2 text-grey-600 sm:col-start-3">{st.does}</span>
        </li>
      ))}
    </ol>
  )
}

// Case-study modal styled as a build log, rendered through a portal: a modal
// belongs at the top of the document, out of reach of any ancestor's
// overflow or stacking context.

// Everything a Tab is allowed to land on inside the dialog.
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function Modal({ label, heading, onClose, wide = false, children }: { label: string; heading: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // freeze the page behind the modal
    const prev = document.body.style.overflow
    const opener = document.activeElement // the control that opened this
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return }
      if (e.key !== 'Tab') return
      // Tab has to stay inside. The dialog is portalled to the end of
      // <body>, so the first Tab used to walk straight past it into the page
      // it is covering — the terminal drawer, then the whole navbar — with
      // the modal still open and nothing on screen to say where focus went.
      const items = [...(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
      if (!items.length) { e.preventDefault(); return }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      const inside = panelRef.current?.contains(active) ?? false
      if (e.shiftKey ? (active === first || !inside) : (active === last || !inside)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      // hand the keyboard back to the control that opened the dialog, rather
      // than dropping it wherever the last Tab happened to leave it
      if (opener instanceof HTMLElement && document.contains(opener)) opener.focus()
    }
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className={`relative max-h-full w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} overflow-y-auto rounded-2xl border border-grey-300 bg-white shadow-2xl`}
      >
        <div className="flex items-center justify-between border-b border-grey-200 px-5 py-3.5">
          <div className="font-mono text-xs font-medium uppercase tracking-[0.25em] text-grey-500">
            {heading}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-grey-500 hover:bg-grey-200 hover:text-grey-800"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}

function BuildLogModal({ project, onClose }: { project: Project; onClose: () => void }) {
  return (
    <Modal label={`Build log: ${project.title}`} heading={`Build log · ${project.title}`} onClose={onClose}>
      <div className="space-y-5 px-5 py-5">
        {project.log?.map((entry) => (
          <section key={entry.code}>
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.25em] text-accent">
              {entry.code}
            </h4>
            {entry.flow && <Pipeline stages={entry.flow} />}
            {entry.body.map((para) => (
              <p key={para} className="mt-1.5 text-sm leading-relaxed text-grey-700">
                {para}
              </p>
            ))}
          </section>
        ))}
      </div>
    </Modal>
  )
}
