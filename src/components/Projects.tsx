import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import Section from './Section'
import { useOnScreen } from '../useOnScreen'
import { emphasise } from './emphasise'
import { byRecent, PROJECTS, type BuildLogEntry, type Project, type ProjectDocument, type ProjectLink } from '../content'
import { isShared, projectsUsing, setTechFilter, toggleTech, useTechFilter, uses } from '../techFilter'

// A tech tag. One that more than one project carries is a button: pressing it
// lights every project built with it and fades the rest (see techFilter.ts),
// and pressing it again puts it down. One only this project carries stays a
// plain label, since there is nothing for it to point at. The picked tech
// turns teal wherever it appears, so the thread through the cards is visible.
function TechTag({ tech }: { tech: string }) {
  const filter = useTechFilter()
  const on = filter?.techs.includes(tech) ?? false
  const tone = on ? '!bg-accent/10 !text-accent-deep !ring-accent/30' : ''
  if (!isShared(tech)) return <span className={`tag ${tone}`}>{tech}</span>
  return (
    <button
      type="button"
      aria-pressed={filter?.label === tech}
      title={on ? 'Show every project again' : `Show the projects built with ${tech}`}
      data-track={`tech-${tech}`}
      // the card turns over on a press anywhere else on it, but not on this
      onClick={(e) => { e.stopPropagation(); toggleTech(tech) }}
      className={`tag cursor-pointer transition-colors hover:!ring-grey-400 hover:text-grey-900 focus:outline-none focus-visible:ring-2 focus-visible:!ring-accent ${tone}`}
    >
      {tech}
    </button>
  )
}

// Fades a project the picked tech is not part of. Nothing moves and nothing
// is hidden: the work around it stays where it was, just quieter.
function useDimmed(project: Project) {
  const filter = useTechFilter()
  return filter !== null && !uses(project, filter.techs)
}
const DIM = 'transition-opacity duration-300'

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

function KindLabel({ children, className = 'mb-4' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`border-b border-grey-200 pb-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-grey-400 ${className}`}>
      {children}
    </div>
  )
}

// The degree shelf, drawn smaller than the rest on purpose: the size a
// project is drawn at says how much weight it carries, so the awards get a
// full row each, the work nobody set gets a card, and coursework gets a
// compact row. These six were the same cards as the self-initiated six, and
// once past the chapter heading the two read as one shelf.
//
// One run of rows a discipline, under a small label, so the degree's range
// (software, firmware, hardware) still reads at a glance.
function UniList({ columns, items }: { columns: readonly { id: string; label: string }[]; items: Project[] }) {
  return (
    <div className="space-y-8">
      {columns.map(({ id, label }) => {
        const group = items.filter((p) => p.discipline === id)
        if (!group.length) return null
        return (
          <div key={id}>
            <div className="flex items-baseline gap-3 border-b border-grey-200 pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-grey-400">
              {label}
              <span className="ml-auto tabular-nums">{String(group.length).padStart(2, '0')}</span>
            </div>
            <div className="divide-y divide-grey-200">
              {group.map((p) => <UniRow key={p.slug} project={p} />)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// What the front of a card or a row shows of its stack: four tags, but a
// picked tech past the fourth takes the last place, so a project that lights
// up always shows why.
function frontTech(all: string[], picked: string[] | undefined) {
  const hit = picked ? all.find((t) => picked.includes(t)) : undefined
  return hit && all.indexOf(hit) > 3 ? [...all.slice(0, 3), hit] : all.slice(0, 4)
}

// One degree project as a row: a thumbnail, what it is and what it achieved,
// its stack, and a Details toggle that opens the highlights in place. A row
// can grow, unlike a card in a grid, so the detail opens underneath instead of
// covering the picture.
//
// The thumbnails are stills until someone shows interest: four of the six are
// clips, and four small loops running side by side in a list is noise. A clip
// plays while the row is hovered or open, and never for anyone whose system
// asks for reduced motion.
function UniRow({ project }: { project: Project }) {
  const { slug, title, tag, period, year, role, outcome, highlights, tech, icon, links, documents } = project
  const { open, setOpen, frontRef, backRef, toggleRef, boxRef } = useFlip()
  const [hover, setHover] = useState(false)
  const [still] = useClipPaused()
  const dimmed = useDimmed(project)
  useProjectRequests(slug, setOpen, setOpen)
  // A row has room for its whole stack, so every tag shows: nothing hides
  // behind a "+2", and a picked tech is always in sight without help.
  const all = tech ?? []
  const has = Boolean(highlights?.length)
  // a stamp, like a card's: the month a period ended in
  const date = period?.split(/\s+to\s+/).pop() ?? year

  return (
    <article
      id={slug}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`relative scroll-mt-28 py-6 sm:py-7 ${DIM} ${dimmed ? 'opacity-30' : ''}`}
    >
      <div className="[perspective:1600px]">
        <div ref={boxRef} className={`${FLIPPER} ${open ? '[transform:rotateX(180deg)]' : ''}`}>
          <div
            ref={frontRef}
            onClick={has ? () => setOpen(true) : undefined}
            className={`grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-6 lg:grid-cols-[15rem_minmax(0,1fr)_15rem_12rem] lg:items-center lg:gap-x-8 ${FACE} ${has ? 'cursor-pointer' : ''}`}
          >
            <ProjectMedia project={project} rounded="rounded-xl" paused={still || !hover || open} turned={open} bare />

            <div className="min-w-0">
              {/* pr: the title line keeps clear of the date stamp in the
                  row's corner wherever it runs to the right edge (below lg
                  the stack and actions sit under the text, not beside it).
                  A long title wraps there rather than losing its end. */}
              <h4 className="flex items-start gap-2 pr-20 text-base font-semibold tracking-tight text-grey-900 sm:text-lg lg:items-center lg:pr-0">
                <span className="mt-[0.3em] lg:mt-0"><ProjectIcon type={icon} /></span>
                <span className="lg:truncate">{title}</span>
              </h4>
              {tag && <div className="mt-0.5 text-xs text-grey-500 sm:text-[13px]">{tag}</div>}
              {role && <div className="mt-2 text-sm text-grey-700 sm:text-[15px]">{role}</div>}
              {outcome && (
                <div className="mt-2 flex items-start gap-1.5 text-[13px] font-medium leading-snug text-grey-900 sm:text-sm">
                  <OutcomeArrow />
                  <span>{outcome}</span>
                </div>
              )}
            </div>

            {/* stack and actions: under the text on a phone and a tablet,
                their own columns on a desktop */}
            {all.length > 0 && (
              <div className="col-start-2 flex flex-wrap gap-1.5 lg:col-start-auto">
                {all.map((t) => <TechTag key={t} tech={t} />)}
              </div>
            )}

            {/* a press on a report opens the report, it does not turn the row */}
            <div onClick={(e) => e.stopPropagation()} className="col-start-2 flex items-center gap-2 lg:col-start-auto lg:justify-end">
              {(links.length > 0 || (documents?.length ?? 0) > 0) && (
                <ProjectLinks slug={slug} links={links} documents={documents} onOpenLog={() => {}} />
              )}
              {has && <FlipButton slug={slug} open={open} onClick={() => setOpen(true)} buttonRef={toggleRef} />}
            </div>
          </div>

          {/* The back: the highlights where the text was, under the title,
              and Back where Details was. It is the face's own size, and
              scrolls in the rare case it has more to say than the face. */}
          {has && (
            <div
              ref={backRef}
              id={`${slug}-details`}
              tabIndex={-1}
              onClick={() => setOpen(false)}
              onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
              className={`absolute inset-0 flex cursor-pointer flex-col gap-3 overflow-y-auto overscroll-contain [transform:rotateX(180deg)] focus:outline-none sm:grid sm:grid-cols-[13rem_minmax(0,1fr)] sm:content-start sm:gap-x-6 lg:grid-cols-[15rem_minmax(0,1fr)_12rem] lg:content-center lg:items-center lg:gap-x-8 ${FACE}`}
            >
              <div className="min-w-0 pr-20 sm:pr-0">
                <h4 className="flex items-center gap-2 text-base font-semibold tracking-tight text-grey-900 sm:text-lg">
                  <ProjectIcon type={icon} />
                  <span>{title}</span>
                </h4>
                {tag && <div className="mt-0.5 text-xs text-grey-500 sm:text-[13px]">{tag}</div>}
              </div>
              <Highlights items={highlights!} className="max-w-3xl text-[13px] sm:text-sm" />
              <div className="flex sm:col-start-2 lg:col-start-auto lg:justify-end">
                <FlipButton back slug={slug} open={open} onClick={() => setOpen(false)} className="-ml-2 lg:ml-0" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* the date in the row's top-right corner, the same stamp a card
          carries on its clip; the thumbnail itself stays clean, and the
          stamp stays put while the row turns */}
      {date && (
        <span className="absolute right-0 top-6 rounded-full border border-grey-200 bg-white px-2.5 py-1 text-xs font-medium text-grey-800 sm:top-7">
          {date}
        </span>
      )}
    </article>
  )
}

function OutcomeArrow() {
  return (
    <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="mt-[0.15em] flex-none text-accent">
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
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
    <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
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
                <ProjectCard project={p} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// The three shelves, each opened like a chapter: a large serif numeral in the
// shelf's own colour, its title and one line on what puts a project there,
// over a hairline with a short stroke of the same colour where it starts.
//
// They used to be told apart by an 11px grey label, the same size and weight
// as the kind labels under them (Full-stack, Firmware), so the two levels read
// as one and "which of these won something?" took a careful look. A tinted
// panel round each shelf fixed that but boxed the page in; the numeral does
// the same job with nothing drawn round the work. Amber is the award token the
// rank chips already use, teal the site's accent for the work nobody set, and
// grey the degree. Every class is written out whole so Tailwind generates it.
type ShelfId = Project['shelf']

const SHELVES: { id: ShelfId; n: string; label: string; title: string; blurb: string; ink: string; dot: string }[] = [
  {
    id: 'awarded',
    n: '01',
    label: 'Awarded',
    title: 'Awarded in competition',
    blurb: 'Placed against other teams, judged by faculty and industry panels.',
    ink: 'text-award',
    dot: 'bg-award-soft',
  },
  {
    id: 'self',
    n: '02',
    label: 'Self-initiated',
    title: 'Self-initiated',
    blurb: 'Taken on outside any course, each with a build log of how it went.',
    ink: 'text-accent',
    dot: 'bg-accent-light',
  },
  {
    id: 'uni',
    n: '03',
    label: 'University',
    title: 'Engineered at university',
    blurb: 'Built for the degree, across software, firmware and hardware.',
    ink: 'text-grey-400',
    dot: 'bg-grey-400',
  },
]

// The shelves' anchors. Not URL hashes: the router reads every hash as a
// section or a project, so the switcher scrolls to these instead of linking.
const shelfAnchor = (id: ShelfId) => `shelf-${id}`

// How far down the viewport a shelf's top has to pass before the switcher
// calls it the one being read: under the navbar and the switcher itself.
const SPY_LINE = 160

// Which shelf the reader is in, for the switcher to light. The last shelf
// whose top has gone under the line wins; above the first, the first.
function useActiveShelf(ids: ShelfId[]) {
  const [active, setActive] = useState<ShelfId>(ids[0])
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      let current = ids[0]
      for (const id of ids) {
        const el = document.getElementById(shelfAnchor(id))
        if (el && el.getBoundingClientRect().top <= SPY_LINE) current = id
      }
      setActive(current)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure) }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
    // the ids are a fixed list; joining them keeps the effect from rerunning every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join()])
  return active
}

// A pill that follows the reader down the section, just under the navbar:
// the three shelves with their counts, the one being read lit in its own
// colour. It is sticky inside the shelves' wrapper, so it lets go when the
// last shelf ends and never rides over Skills.
//
// While a tech is picked (a tag, or a skill in Skills) the counts become the
// projects that use it, and a dark chip under the pill says so and puts it
// down: the one loud thing in the section, because it is the one state the
// reader has to be able to leave. Escape puts it down too.
function ShelfSwitcher() {
  const filter = useTechFilter()
  const matched = filter ? projectsUsing(filter.techs) : null
  const shown = SHELVES.filter((s) => SHELVED[s.id].length > 0)
  const active = useActiveShelf(shown.map((s) => s.id))

  useEffect(() => {
    if (!filter) return
    const onKey = (e: KeyboardEvent) => {
      // a dialog open over the page has its own Escape
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) setTechFilter(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [filter])

  return (
    // pointer-events: the bar is as wide as the page, but only the pill and
    // the chip should catch a click; the cards under its empty sides should not.
    // On a phone the pill is the full width, so cards scrolling past showed
    // round it and under it: there the bar is a band of paper flush under the
    // navbar instead, edge to edge, and what scrolls beneath it is hidden.
    <nav aria-label="Project shelves" className="screen-only pointer-events-none sticky top-16 z-30 -mx-6 mb-10 flex flex-col items-center gap-2 border-b border-grey-200/70 bg-page/95 px-6 py-2 backdrop-blur-md sm:top-[4.75rem] sm:mx-0 sm:mb-12 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
      <div className="pointer-events-auto flex w-full max-w-md items-center gap-1 rounded-full border border-grey-200 bg-page/85 p-1 shadow-[0_6px_20px_-12px_rgb(28_25_23/0.25)] backdrop-blur-xl sm:w-auto sm:max-w-none">
        {shown.map((s) => {
          const on = s.id === active
          const count = matched ? matched.filter((p) => p.shelf === s.id).length : SHELVED[s.id].length
          return (
            <button
              key={s.id}
              type="button"
              aria-current={on ? 'true' : undefined}
              data-track={`shelf-${s.id}`}
              onClick={() => document.getElementById(shelfAnchor(s.id))?.scrollIntoView({ block: 'start' })}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] font-medium transition sm:flex-none sm:px-4 sm:text-[13px] ${
                on ? 'bg-white text-grey-900 shadow-sm ring-1 ring-grey-200' : 'text-grey-500 hover:text-grey-800'
              } ${matched && count === 0 ? 'opacity-40' : ''}`}
            >
              <span aria-hidden="true" className={`h-1.5 w-1.5 flex-none rounded-full ${on ? s.dot : 'bg-grey-300'}`} />
              {s.label}
              <span className={`font-mono text-[10px] tabular-nums ${matched && count > 0 ? 'text-accent' : 'text-grey-400'}`}>{count}</span>
            </button>
          )
        })}
      </div>
      <div aria-live="polite" className="pointer-events-auto">
        {filter && matched && (
          <button
            type="button"
            onClick={() => setTechFilter(null)}
            data-track="tech-clear"
            className="inline-flex items-center gap-2 rounded-full bg-grey-900/90 py-1 pl-3 pr-2 text-[12px] text-grey-200 shadow-[0_6px_20px_-10px_rgb(28_25_23/0.5)] backdrop-blur transition hover:bg-grey-900"
          >
            <span>
              {matched.length} {matched.length === 1 ? 'project uses' : 'projects use'}{' '}
              <strong className="font-semibold text-white">{filter.label}</strong>
            </span>
            <span className="sr-only">. Show every project.</span>
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="rounded-full bg-white/10 p-0.5">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </nav>
  )
}

// One shelf: its chapter heading, then the work. scroll-mt clears the
// switcher (the navbar is already cleared by scroll-padding-top on <html>).
function Shelf({ id, count, children }: { id: ShelfId; count: number; children: ReactNode }) {
  const s = SHELVES.find((x) => x.id === id)!
  return (
    <section id={shelfAnchor(id)} aria-labelledby={`${shelfAnchor(id)}-title`} className="scroll-mt-12">
      <header className="mb-8 sm:mb-10">
        <div className="flex items-end gap-4 sm:gap-6">
          <span aria-hidden="true" className={`font-display text-[3.25rem] font-semibold leading-[0.78] tabular-nums tracking-tight sm:text-[4.5rem] ${s.ink}`}>
            {s.n}
          </span>
          <div className="min-w-0 flex-1">
            <h3 id={`${shelfAnchor(id)}-title`} className="text-xl font-semibold tracking-tight text-grey-900 sm:text-2xl">
              {s.title}
            </h3>
            <p className="mt-1 text-sm text-grey-600">{s.blurb}</p>
          </div>
          <span className="hidden flex-none pb-0.5 font-mono text-[11px] uppercase tracking-[0.16em] text-grey-400 sm:block">
            {count} {count === 1 ? 'project' : 'projects'}
          </span>
        </div>
        {/* the hairline, and the short stroke of the shelf's colour it starts with */}
        <div aria-hidden="true" className="relative mt-5 h-px bg-grey-200">
          <span className={`absolute -top-px left-0 h-[3px] w-14 rounded-full ${s.dot}`} />
        </div>
      </header>
      {children}
    </section>
  )
}

// The shelves in the order they are drawn. The awarded pair keeps the order it
// is written in (see Projects), the self-initiated shelf follows SELF_ORDER,
// and the degree shelf is newest first. `filter` hands back a new array, so
// sorting it in place leaves the authored order alone.
const SHELVED = {
  awarded: PROJECTS.filter((p) => p.shelf === 'awarded'),
  self: PROJECTS.filter((p) => p.shelf === 'self').sort((a, b) => selfRank(a) - selfRank(b) || byRecent(a, b)),
  uni: PROJECTS.filter((p) => p.shelf === 'uni').sort(byRecent),
}

// Every project with a build log, in the order the page shows them, so the
// log's Previous and Next walk the section the way a reader would.
const LOGGED = [...SHELVED.awarded, ...SHELVED.self, ...SHELVED.uni].filter((p) => p.log)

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
  const { awarded, self, uni } = SHELVED
  return (
    <Section
      id="projects"
      kicker="Projects"
      title="Things I've built"
      // No subtitle: it counted the shelves in a sentence ("Two awarded, six
      // I took on myself..."), which the switcher and the chapter headings
      // under it now say on their own.
      wide
    >
      {/* The switcher is sticky inside this wrapper, so it lets go when the
          last shelf ends. */}
      <div className="relative">
        <ShelfSwitcher />

        <div className="space-y-20 sm:space-y-28">
          {awarded.length > 0 && (
            <Shelf id="awarded" count={awarded.length}>
              <div className="space-y-10 sm:space-y-12">
                {awarded.map((p, i) => (
                  <FeatureRow key={p.title} project={p} reverse={i % 2 === 1} />
                ))}
              </div>
            </Shelf>
          )}

          {/* The same cards as the degree work, so the two shelves read as one
              body of work: nobody set these, which is the whole reason they sit
              apart. The grid follows SELF_ORDER, not the dates. */}
          {self.length > 0 && (
            <Shelf id="self" count={self.length}>
              <Cells items={self} />
            </Shelf>
          )}

          {/* One column a discipline, so the degree's range reads at a glance
              rather than as six cards in a row. */}
          {uni.length > 0 && (
            <Shelf id="uni" count={uni.length}>
              <UniList columns={DISCIPLINES} items={uni} />
            </Shelf>
          )}
        </div>
      </div>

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

// Whether a clip is held still. It starts held for anyone whose system asks
// for reduced motion: up to six clips loop at once in this section, and a
// poster with a play button is the polite default there. Anyone can pause or
// play one at will, since a loop that cannot be stopped is its own problem.
function useClipPaused() {
  return useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}

// The play/pause control laid over a clip. It is a sibling of whatever the
// card turns over on, never inside it, so it is never a button in a button.
function ClipToggle({ title, paused, onToggle, className = '' }: { title: string; paused: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={`${paused ? 'Play' : 'Pause'} the ${title} clip`}
      title={paused ? 'Play clip' : 'Pause clip'}
      className={`z-20 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-grey-800 shadow-sm backdrop-blur transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        {paused ? <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" /> : <path d="M6 4h4v16H6zM14 4h4v16h-4z" />}
      </svg>
    </button>
  )
}

// The clip or the still, in a 16:10 well.
//
// A video only plays while it is actually on screen — with four of them in one
// section, letting them all loop the whole way down the page is real battery
// for no benefit, and `useOnScreen` answers the honest question of whether
// anyone can see it — and while nobody has paused it.
function ProjectMedia({ project, rounded = 'rounded-xl', fill = false, paused = false, turned = false, bare = false, children }: { project: Project; rounded?: string; fill?: boolean; paused?: boolean; turned?: boolean; bare?: boolean; children?: ReactNode }) {
  const { title, image, video, focus, aspect, letterbox, year, period, ongoing } = project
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
    if (onScreen && !paused) v.play().catch(() => { /* autoplay policy: the poster stays */ })
    else v.pause()
  }, [onScreen, paused, video])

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
  const stamp = period?.split(/\s+to\s+/).pop() ?? year

  const box = aspect || (fill ? 'aspect-[16/10] md:aspect-auto md:h-full' : 'aspect-[16/10]')

  // On a turned card or row the whole well is hidden. iOS Safari gives a
  // video a layer of its own, and the rounded, clipped box round it one too,
  // and neither inherits the face's backface-visibility: they showed through
  // the back of a turned card, and through a turned row, whose back has no
  // fill. So each carries the property itself, and as a backstop the well
  // goes outright at the halfway point of the 500ms turn, when the face is
  // edge-on, and comes back at the same point.
  return (
    <div
      className={`relative w-full ${box} overflow-hidden bg-grey-100 ${rounded} ${FACE} [transition:visibility_0s_linear_250ms] motion-reduce:[transition-delay:0s] ${turned ? 'invisible' : ''} ${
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
          className={`h-full w-full object-cover ${FACE}`}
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
      {/* The date badge lives inside the media box, on its corner, the same
          month and year on an awarded row as on a card, so every project
          dates itself in one place. A compact row prints its date as text
          and wants a clean thumbnail (`bare`).
          The rank used to sit in the other corner as a small chip; it is the
          large figure beside an awarded title now (RankFigure). */}
      {stamp && !bare && (
        <span className="absolute right-3 top-3 rounded-full bg-white/85 px-2.5 py-1 text-xs font-medium text-grey-800 backdrop-blur">
          {stamp}
        </span>
      )}
      {children}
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
  const { title, tag, role, awardedBy, hostedBy, org, highlights, tech, links, documents, log, rank } = project
  const [logOpen, setLogOpen] = useState(false)
  const [paused, setPaused] = useClipPaused()
  const dimmed = useDimmed(project)
  // "3rd Place · ECSE Design Competition 2025": the placing goes under the
  // large figure in words, the competition beside it
  const [placing, competition] = tag?.includes(' · ') ? tag.split(' · ') : [tag, undefined]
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
    <article id={project.slug} className={`grid scroll-mt-28 gap-6 md:grid-cols-[1.05fr_1fr] md:gap-10 ${DIM} ${dimmed ? 'opacity-30' : ''}`}>
      {/* items-center: a clip that keeps its own shape sits level with the
          middle of the text beside it. One that fills the row is already the
          full height, so centring costs it nothing. */}
      <div className={`relative flex items-center ${reverse ? 'md:order-2' : ''}`}>
        <ProjectMedia project={project} rounded="rounded-2xl" fill paused={paused}>
          {project.video && (
            <ClipToggle title={title} paused={paused} onToggle={() => setPaused((p) => !p)} className="absolute bottom-3 left-3" />
          )}
        </ProjectMedia>
      </div>

      <div className={`flex flex-col ${reverse ? 'md:order-1' : ''}`}>
        {rank ? (
          <div className="flex items-end gap-4">
            <RankFigure rank={rank} />
            <div className="min-w-0 pb-0.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-award">{placing}</div>
              {competition && <div className="mt-0.5 text-sm font-medium text-grey-800">{competition}</div>}
            </div>
          </div>
        ) : (
          tag && (
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-award">
              {tag}
            </div>
          )
        )}
        <h4 className={`${rank ? 'mt-5' : 'mt-2'} text-xl font-semibold tracking-tight text-grey-900 sm:text-2xl`}>{title}</h4>
        <div className="mt-1.5 text-sm font-medium text-grey-700">{role}</div>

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
            {tech.map((t) => <TechTag key={t} tech={t} />)}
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

// Turning a project over. The face and the back share one box: the back is
// pinned over the face and starts turned away, and the pair rotates together,
// so nothing around it moves. A card turns sideways and a row, wide and
// short, turns top to bottom. For anyone whose system asks for reduced
// motion the turn is instant.
const FLIPPER = 'relative transition-transform duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] [transform-style:preserve-3d] motion-reduce:transition-none'
const FACE = '[-webkit-backface-visibility:hidden] [backface-visibility:hidden]'

// Which side is up, and where the keyboard goes when it changes. Opening
// moves focus onto the back, so a screen reader lands on what appeared and
// Escape has somewhere to be heard; closing hands it back to the button that
// opened it. The side turned away is inert, so Tab never walks into a face
// nobody can see.
function useFlip() {
  const [open, setOpen] = useState(false)
  const frontRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  // The back is pinned to the face's size, which on a phone is often too
  // short for the highlights: they scrolled in a little box of their own,
  // with Back out of sight under them. On a phone the box grows to fit the
  // back while it is up instead, and settles back at the halfway point of
  // the return turn, once the face is edge-on.
  useLayoutEffect(() => {
    const box = boxRef.current
    const back = backRef.current
    if (!box || !back) return
    if (open) {
      if (!window.matchMedia('(max-width: 639px)').matches) return
      box.style.minHeight = ''
      if (back.scrollHeight > back.clientHeight) box.style.minHeight = `${back.scrollHeight}px`
      return
    }
    const settle = window.setTimeout(() => { box.style.minHeight = '' }, 250)
    return () => window.clearTimeout(settle)
  }, [open])
  useEffect(() => {
    if (frontRef.current) frontRef.current.inert = open
    if (backRef.current) backRef.current.inert = !open
    if (open) {
      wasOpen.current = true
      backRef.current?.focus({ preventScroll: true })
    } else if (wasOpen.current) {
      wasOpen.current = false
      toggleRef.current?.focus({ preventScroll: true })
    }
  }, [open])
  return { open, setOpen, frontRef, backRef, toggleRef, boxRef }
}

// The control that turns a project over, and the one that turns it back.
// The whole face turns on a press too; this is the one a keyboard reaches.
function FlipButton({ back = false, slug, open, onClick, buttonRef, className = '' }: { back?: boolean; slug: string; open: boolean; onClick: () => void; buttonRef?: RefObject<HTMLButtonElement>; className?: string }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      {...(back ? { 'aria-label': 'Turn back to the front' } : { 'aria-expanded': open, 'aria-controls': `${slug}-details` })}
      data-track={back ? undefined : `details-${slug}`}
      onClick={(e) => { e.stopPropagation(); onClick() }}
      className={`tap-44 inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-grey-500 transition-colors hover:bg-grey-100 hover:text-grey-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5" />
      </svg>
      {back ? 'Back' : 'Details'}
    </button>
  )
}

// One of the self-initiated six, in the grid: what the work is and what it
// achieved on the face, and the highlights and the whole stack on the back.
//
// The face turns on a press anywhere (the tag buttons on it excepted) or on
// its Details button, and the back turns back the same way, or on Escape.
// The links sit in a footer outside the part that turns, so a demo or a repo
// is one click away on either side.
function ProjectCard({ project }: { project: Project }) {
  const { slug, title, tag, role, outcome, highlights, tech, icon, links, documents, log, video } = project
  const { open, setOpen, frontRef, backRef, toggleRef, boxRef } = useFlip()
  const [logOpen, setLogOpen] = useState(false)
  const [paused, setPaused] = useClipPaused()
  // A card only turns over if there is something on the other side. One
  // still being built has no highlights yet, so it has no back.
  const has = Boolean(highlights?.length)
  useProjectRequests(slug, setLogOpen, has ? setOpen : undefined)
  const dimmed = useDimmed(project)
  const filter = useTechFilter()
  const all = tech ?? []
  // four tags on the face; the back carries the lot
  const shown = frontTech(all, filter?.techs)

  return (
    <article id={slug} className={`card relative flex h-full scroll-mt-28 flex-col overflow-hidden !p-0 ${DIM} ${dimmed ? 'opacity-30' : ''}`}>
      <div className="relative flex flex-1 flex-col [perspective:1400px]">
        <div ref={boxRef} className={`flex flex-1 flex-col ${FLIPPER} ${open ? '[transform:rotateY(180deg)]' : ''}`}>
          <div
            ref={frontRef}
            onClick={has ? () => setOpen(true) : undefined}
            className={`flex flex-1 flex-col bg-white ${FACE} ${has ? 'cursor-pointer' : ''}`}
          >
            {/* a clip nobody can see does not need to play */}
            <ProjectMedia project={project} rounded="rounded-none" paused={paused || open} turned={open} />

            <div className="flex flex-1 flex-col p-5">
              <h4 className="flex items-center gap-2 text-[15px] font-semibold text-grey-900">
                <ProjectIcon type={icon} />
                {title}
              </h4>
              <div className="mt-0.5 text-xs text-grey-500">{tag}</div>
              {role && <div className="mt-2 text-sm text-grey-700">{role}</div>}

              {/* The one result a skim should not miss, on the face rather
                  than the back: almost nobody turns over twelve cards. */}
              {outcome && (
                <div className="mt-3 flex items-start gap-1.5 text-[13px] font-medium leading-snug text-grey-900">
                  <OutcomeArrow />
                  <span>{outcome}</span>
                </div>
              )}

              {all.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {shown.map((t) => <TechTag key={t} tech={t} />)}
                  {all.length > shown.length && (
                    <span className="self-center font-mono text-[11px] text-grey-400">+{all.length - shown.length}</span>
                  )}
                </div>
              )}

              {has && (
                <FlipButton slug={slug} open={open} onClick={() => setOpen(true)} buttonRef={toggleRef} className="-ml-2 mt-auto self-start pt-4" />
              )}
            </div>
          </div>

          {has && (
            <div
              ref={backRef}
              id={`${slug}-details`}
              tabIndex={-1}
              onClick={() => setOpen(false)}
              onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
              className={`absolute inset-0 flex cursor-pointer flex-col gap-3 overflow-y-auto overscroll-contain bg-white p-5 [transform:rotateY(180deg)] focus:outline-none ${FACE}`}
            >
              <h4 className="flex items-center gap-2 text-[15px] font-semibold text-grey-900">
                <ProjectIcon type={icon} />
                {title}
              </h4>
              <Highlights items={highlights!} />
              {all.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {all.map((t) => <TechTag key={t} tech={t} />)}
                </div>
              )}
              <FlipButton back slug={slug} open={open} onClick={() => setOpen(false)} className="-ml-2 mt-auto self-start" />
            </div>
          )}
        </div>
      </div>

      {/* Over the clip's top-left corner (the date has the top-right), and
          outside the part that turns: hidden while the back is up. */}
      {video && !open && (
        <ClipToggle title={title} paused={paused} onToggle={() => setPaused((p) => !p)} className="absolute left-3 top-3" />
      )}

      {/* the footer both sides share: the build log, the demo, the repo and any report */}
      {(log || links?.length > 0 || (documents?.length ?? 0) > 0) && (
        <div className="border-t border-grey-200 px-5 py-4">
          <ProjectLinks slug={slug} links={links} documents={documents} log={log} onOpenLog={() => setLogOpen(true)} />
        </div>
      )}

      {logOpen && <BuildLogModal project={project} onClose={() => setLogOpen(false)} />}
    </article>
  )
}

function Highlights({ items, className = 'text-[13px]' }: { items: string[]; className?: string }) {
  return (
    <ul className={`space-y-2 leading-relaxed text-grey-700 ${className}`}>
      {items.map((h) => (
        <li key={h} className="flex gap-2">
          <span aria-hidden="true" className="mt-[0.5em] inline-block h-1 w-1 flex-none rounded-full bg-accent" />
          <span>{emphasise(h)}</span>
        </li>
      ))}
    </ul>
  )
}


// One row of buttons, all the same shape. The build log used to be a bare
// text link with a row of its own on the cards; it is a button now, tinted
// with the accent so it still reads as the deeper option, and short enough
// ("Build log") to share a row with a demo and a repo on a third-width card.
//
// A demo reads "Live demo" everywhere, with the green LED beside it.
function ProjectLinks({ slug, links, documents, log, onOpenLog, className = '' }: { slug: string; links?: ProjectLink[]; documents?: ProjectDocument[]; log?: BuildLogEntry[]; onOpenLog: () => void; className?: string }) {
  const [viewing, setViewing] = useState<ProjectDocument | null>(null)
  if (!log && !links?.length && !documents?.length) return null
  const docClass = 'tap-44 inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-grey-300 bg-white px-2.5 py-1.5 text-sm font-medium text-grey-800 transition hover:border-grey-400 hover:text-grey-900'
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {log && (
        <button
          type="button"
          onClick={onOpenLog}
          data-track={`buildlog-${slug}`}
          aria-label="Open the build log"
          className="tap-44 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/5 px-2.5 py-1.5 text-sm font-medium text-accent transition hover:border-accent/70 hover:bg-accent/10"
        >
          <BookIcon />
          Build log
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
            className="tap-44 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-grey-300 bg-white px-2.5 py-1.5 text-sm font-medium text-grey-800 transition hover:border-grey-400 hover:text-grey-900"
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
            <DocIcon />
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

// The placing, set as large as the shelf numerals and in the award amber,
// so "3rd" and "Top 8" are the first thing an awarded row says. Figures are
// set large and words small ("3" with a raised "rd", a small "Top" before
// "8"), which keeps the mark compact whatever the placing reads. Decorative:
// the placing is also spelled out in words beside it.
function RankFigure({ rank }: { rank: string }) {
  return (
    <span aria-hidden="true" className="flex flex-none items-start font-display font-semibold leading-[0.8] tracking-tight text-award">
      {rank.split(/(\d+)/).filter(Boolean).map((part, i) =>
        /^\d+$/.test(part) ? (
          <span key={i} className="text-[3.5rem] tabular-nums sm:text-[4.25rem]">{part}</span>
        ) : (
          <span key={i} className="mt-[0.15em] px-0.5 text-lg sm:text-xl">{part.trim()}</span>
        )
      )}
    </span>
  )
}

// The small glyph before each grid card's title (the two awarded projects
// carry a large rank figure instead). A hue per project so the grid stays scannable at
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

// an open book: the case study behind a project
function BookIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
      <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
    </svg>
  )
}

// a page with a folded corner: a report that opens as a PDF
function DocIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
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
  // callers pass a fresh arrow each render; reading it through a ref keeps
  // the effect below to one run per opening, so a parent re-render cannot
  // bounce focus out of the dialog and back
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    // freeze the page behind the modal
    const prev = document.body.style.overflow
    const opener = document.activeElement // the control that opened this
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCloseRef.current(); return }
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
  }, [])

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

// The log opens on the project it was asked for, and Previous and Next walk
// the other seven in page order (LOGGED), so a reader who liked one does not
// have to close it and hunt for the next. The arrow keys do the same. Its
// foot carries the project's demo and repo: the end of a case study is where
// someone wants to try the thing.
function BuildLogModal({ project: opened, onClose }: { project: Project; onClose: () => void }) {
  const [project, setProject] = useState(opened)
  const topRef = useRef<HTMLDivElement>(null)
  const at = LOGGED.findIndex((p) => p.slug === project.slug)
  const prev = at > 0 ? LOGGED[at - 1] : null
  const next = at >= 0 && at < LOGGED.length - 1 ? LOGGED[at + 1] : null

  // a new log starts at its top, not wherever the last one was scrolled to:
  // the dialog panel is the log's parent, and the one that scrolls
  useEffect(() => {
    const panel = topRef.current?.parentElement
    if (panel) panel.scrollTop = 0
  }, [project])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && prev) setProject(prev)
      else if (e.key === 'ArrowRight' && next) setProject(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [prev, next])

  const step = 'inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-grey-600 transition hover:bg-grey-100 hover:text-grey-900'

  return (
    <Modal label={`Build log: ${project.title}`} heading={`Build log · ${project.title}`} onClose={onClose}>
      <div ref={topRef} className="space-y-5 px-5 py-5">
        {project.log?.map((entry) => (
          <section key={entry.code}>
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.25em] text-accent">
              {entry.code}
            </h4>
            {entry.flow && <Pipeline stages={entry.flow} />}
            {/* `**bold**` in a log marks the decision, the snag or the
                result in each paragraph, so a skim of the bold alone tells
                the story */}
            {entry.body.map((para) => (
              <p key={para} className="mt-2 text-sm leading-relaxed text-grey-700">
                {emphasise(para)}
              </p>
            ))}
          </section>
        ))}
      </div>

      {project.links.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-grey-200 px-5 py-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-grey-400">Try it</span>
          <ProjectLinks slug={project.slug} links={project.links} onOpenLog={() => {}} />
        </div>
      )}

      {/* Sticky at the foot of the dialog, so the way on is always in reach
          however long the log is. */}
      <nav aria-label="Other build logs" className="sticky bottom-0 flex items-center justify-between gap-2 border-t border-grey-200 bg-white/95 px-3 py-2.5 backdrop-blur">
        <div className="flex min-w-0 flex-1">
          {prev && (
            <button type="button" onClick={() => setProject(prev)} data-track={`buildlog-prev-${prev.slug}`} className={step}>
              <span aria-hidden="true">←</span>
              <span className="truncate">{prev.title}</span>
            </button>
          )}
        </div>
        <span className="flex-none font-mono text-[11px] tabular-nums text-grey-400">
          {at + 1} / {LOGGED.length}
        </span>
        <div className="flex min-w-0 flex-1 justify-end">
          {next && (
            <button type="button" onClick={() => setProject(next)} data-track={`buildlog-next-${next.slug}`} className={step}>
              <span className="truncate">{next.title}</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      </nav>
    </Modal>
  )
}
