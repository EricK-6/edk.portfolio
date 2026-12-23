import { Fragment, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import Section from './Section'
import RankFigure from './RankFigure'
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
const IGNORE = () => {}

// The three columns the university shelf is read in. The degree covers all
// three, and which is which is the one thing six cards in a row cannot say.
const DISCIPLINES = [
  { id: 'software', label: 'Software' },
  { id: 'firmware', label: 'Firmware' },
  { id: 'hardware', label: 'Hardware' },
] as const

// The same idea for the self-initiated shelf: what kind of system each one is.
// These do not fall into columns the way the degree does, so each project
// names its kind in the line over its title. The two learning projects read
// as one kind, so they share a name.
const KINDS: Record<string, string> = {
  fullstack: 'Full-stack',
  ml: 'AI & ML',
  ai: 'AI & ML',
  frontend: 'Frontend',
  backend: 'Backend',
}

// The self-initiated shelf in reading order, two to a row: PULSE and Fivean,
// bLLaMe and KEB, V&S and SLOTLY. A project not listed here still shows,
// after these, newest first.
const SELF_ORDER = ['sentiment-pulse', 'fivean', 'bllame', 'keb-web-design', 'vibe-and-stack', 'slotly']
const selfRank = (p: Project) => {
  const i = SELF_ORDER.indexOf(p.slug)
  return i === -1 ? SELF_ORDER.length : i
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
            <div className="flex items-baseline gap-2 border-b border-grey-200 pb-2.5">
              <span className="text-sm font-medium text-grey-900">{label}</span>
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
// A tag with the label its shelf already gives every project taken off:
// "Personal Project" under Self-initiated, "Team Project" under university
// (the shelf's blurb says they were built in teams). A label only some of a
// shelf share, like KEB's "Team Competition", stays.
const shelfTag = (tag?: string) => tag?.replace(/\s*·\s*(Personal|Team) Project$/, '')

// A project's date, in its caption: the month a period ended in, so
// 'May 2026 to Jun 2026' reads 'Jun 2026'. It used to be a badge on the
// picture's corner, where it sat on the screenshots' own buttons.
const dateOf = (p: Project) => p.period?.split(/\s+to\s+/).pop() ?? p.year

function UniRow({ project }: { project: Project }) {
  const { slug, title, role, outcome, highlights, tech, links, documents } = project
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState(false)
  const [still] = useClipPaused()
  const dimmed = useDimmed(project)
  // A row has room for its whole stack, so every tag shows: nothing hides
  // behind a "+2", and a picked tech is always in sight without help.
  const all = tech ?? []
  const has = Boolean(highlights?.length)
  // a row with no details does not open for the terminal either
  useProjectRequests(slug, has ? setOpen : IGNORE, has ? setOpen : undefined)
  const date = dateOf(project)

  return (
    <article
      id={slug}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`relative scroll-mt-28 py-6 sm:py-7 ${DIM} ${dimmed ? 'opacity-30' : ''}`}
    >
      <div
        onClick={has ? () => setOpen((o) => !o) : undefined}
        className={`grid grid-cols-[min(7.5rem,40%)_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-6 lg:grid-cols-[15rem_minmax(0,1fr)_15rem_12rem] lg:items-center lg:gap-x-8 ${has ? 'cursor-pointer' : ''}`}
      >
        <ProjectMedia project={project} rounded="rounded-xl" paused={still || !hover} />

        {/* the thumbnail never takes more than 40% of a narrow row, and a
            long word breaks rather than running off it: at 320px with the
            text enlarged, "Implementation" used to overflow the page */}
        <div className="min-w-0 break-words">
          {/* the date alone: the language the tag starts with is the first of
              the stack shown beside it */}
          {date && <div className="text-xs text-grey-500 sm:text-[13px]">{date}</div>}
          <h4 className="mt-1 text-base font-semibold tracking-tight text-grey-900 sm:text-lg">{title}</h4>
          {role && <div className="mt-0.5 text-sm text-grey-700 sm:text-[15px]">{role}</div>}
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

        {/* a press on a report opens the report, it does not open the row */}
        <div onClick={(e) => e.stopPropagation()} className="col-start-2 flex flex-wrap items-center gap-2 lg:col-start-auto lg:justify-end">
          {(links.length > 0 || (documents?.length ?? 0) > 0) && (
            <ProjectLinks slug={slug} links={links} documents={documents} />
          )}
          {has && <DetailsButton slug={slug} open={open} onClick={() => setOpen((o) => !o)} />}
        </div>
      </div>

      {/* The highlights open under the row, in line with its text. The
          wrapper is always there so the button's aria-controls names it. */}
      {has && (
        <div id={`${slug}-details`} hidden={!open}>
          {open && (
            <div className="unfold pt-4 sm:grid sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-x-8">
              <Highlights items={highlights!} className="max-w-3xl text-[13px] sm:col-start-2 sm:text-sm" />
            </div>
          )}
        </div>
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

// The three shelves, each opened like a chapter: its title in the display
// face after a dot of the shelf's own colour, and one line on what puts a
// project there. Amber is the award token the placings wear, teal the site's
// accent for the work nobody set, and grey the degree. The large serif
// numerals that used to open them (01, 02, 03) counted what the switcher
// already counts. Every class is written out whole so Tailwind generates it.
type ShelfId = Project['shelf']

const SHELVES: { id: ShelfId; label: string; title: string; blurb: string; dot: string }[] = [
  {
    id: 'awarded',
    label: 'Awarded',
    title: 'Awarded in competition',
    blurb: 'Placed against other teams, judged by faculty and industry panels.',
    dot: 'bg-award-soft',
  },
  {
    id: 'self',
    label: 'Self-initiated',
    title: 'Self-initiated',
    blurb: 'Taken on outside any course, each with a build log of how it went.',
    dot: 'bg-accent-light',
  },
  {
    id: 'uni',
    label: 'University',
    title: 'Engineered at university',
    blurb: 'Built in teams for the degree, across software, firmware and hardware.',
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
      <div className="pointer-events-auto flex w-full max-w-md flex-wrap items-center justify-center gap-1 rounded-full border border-grey-200 bg-page/85 p-1 shadow-[0_6px_20px_-12px_rgb(28_25_23/0.25)] backdrop-blur-xl sm:w-auto sm:max-w-none">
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
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-1.5 py-1.5 text-[12px] font-medium transition sm:flex-none sm:px-4 sm:text-[13px] ${
                on ? 'bg-white text-grey-900 shadow-sm ring-1 ring-grey-200' : 'text-grey-500 hover:text-grey-800'
              } ${matched && count === 0 ? 'opacity-40' : ''}`}
            >
              {/* the narrowest phones drop the dot so the three still fit */}
              <span aria-hidden="true" className={`h-1.5 w-1.5 flex-none rounded-full max-[359px]:hidden ${on ? s.dot : 'bg-grey-300'}`} />
              {s.label}
              <span className={`text-[11px] tabular-nums ${matched && count > 0 ? 'text-accent' : 'text-grey-400'}`}>{count}</span>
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
// The heading sits a step under the page's title ("Things I've built"); it
// used to be the larger of the two. No count beside it: the switcher above
// already shows one per shelf.
function Shelf({ id, rule = true, children }: { id: ShelfId; rule?: boolean; children: ReactNode }) {
  const s = SHELVES.find((x) => x.id === id)!
  return (
    <section id={shelfAnchor(id)} aria-labelledby={`${shelfAnchor(id)}-title`} className="scroll-mt-12">
      <header className={`mb-8 sm:mb-10 ${rule ? 'border-b border-grey-200 pb-5' : ''}`}>
        <div className="min-w-0">
          <h3 id={`${shelfAnchor(id)}-title`} className="flex items-center gap-3 font-display text-[1.375rem] font-medium leading-tight tracking-tight text-grey-900 [overflow-wrap:anywhere] sm:text-[1.5rem]">
            <span aria-hidden="true" className={`h-2.5 w-2.5 flex-none rounded-full ${s.dot}`} />
            {s.title}
          </h3>
          <p className="mt-1.5 text-sm text-grey-600 sm:text-[15px]">{s.blurb}</p>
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

// The self-initiated shelf, two to a row. On a laptop the pair is uneven, one
// card three fifths of the row and one two fifths, and the wide side swaps
// every row: six equal cards read as a grid of boxes, this reads as a spread.
// The pictures in a row stay one height, so the titles beside them line up:
// 16:9 at three fifths is as tall as 32:27 at two fifths. Under lg the two
// are equal again, and on a phone it is one column.
const WIDE = 'aspect-[16/10] lg:aspect-[16/9]'
const NARROW = 'aspect-[16/10] lg:aspect-[32/27]'

function SelfRows({ items }: { items: Project[] }) {
  // one build log open on the shelf at a time
  const [logFor, setLogFor] = useState<string | null>(null)
  const rows = Array.from({ length: Math.ceil(items.length / 2) }, (_, r) => items.slice(r * 2, r * 2 + 2))
  return (
    <div className="space-y-14 lg:space-y-16">
      {rows.map((pair, r) => {
        const wideFirst = r % 2 === 0
        return (
          // From md the two cards are subgrids over three shared rows (the
          // card, its buttons, its details), so the buttons stay level when
          // one card's details open. A build log comes after its card in the
          // page, so on a phone it opens right under it; from md it takes
          // the whole row under the pair (order-last), as wide as a log wants.
          <div
            key={pair[0].slug}
            // minmax(0, 1fr) on a phone: an open log used to stretch the one
            // column past the screen at 200% text
            className={`grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-14 md:grid-cols-2 md:gap-y-0 lg:gap-x-12 ${
              wideFirst ? 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : 'lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'
            }`}
          >
            {pair.map((p, i) => (
              <Fragment key={p.slug}>
                <ProjectCard
                  project={p}
                  shape={(i === 0) === wideFirst ? WIDE : NARROW}
                  logOpen={logFor === p.slug}
                  setLogOpen={(v) => setLogFor(v ? p.slug : null)}
                />
                <LogPanel project={p} open={logFor === p.slug} onClose={() => setLogFor(null)} className="-mt-8 md:order-last md:col-span-2 md:mt-10" />
              </Fragment>
            ))}
          </div>
        )
      })}
    </div>
  )
}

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
  //   awarded  a panel each on the hero's dark, big enough for the clip to read
  //   self     two to a row, one wide and one narrow, picture and words on the paper
  //   uni      a compact row, under its discipline
  //
  // Depth did not go anywhere: the details and the build log open in place,
  // one click away, on the ones that have them.
  // The awarded pair keeps the order it is written in rather than sorting by
  // date: the two rows alternate sides, so their order is a composition and
  // not a chronology. The self-initiated shelf is placed by SELF_ORDER.
  // The degree shelf is newest first within each column. `filter` hands back
  // a new array, so sorting it in place leaves the authored order alone.
  const { awarded, self, uni } = SHELVED
  return (
    <Section
      id="projects"
      title="Things I've built"
      // The range in one line, the site's motto (from silicon to serverless)
      // in the work's own terms. It used to count the shelves instead ("Two
      // awarded, six I took on myself..."), which the switcher already does.
      subtitle="From bare-metal C on a microcontroller to serverless pipelines on AWS."
      wide
    >
      {/* The switcher is sticky inside this wrapper, so it lets go when the
          last shelf ends. */}
      <div className="relative">
        <ShelfSwitcher />

        <div className="space-y-20 sm:space-y-28">
          {awarded.length > 0 && (
            <Shelf id="awarded">
              <div className="space-y-6 sm:space-y-8">
                {awarded.map((p, i) => (
                  <FeatureRow key={p.title} project={p} reverse={i % 2 === 1} />
                ))}
              </div>
            </Shelf>
          )}

          {/* Nobody set these, which is the whole reason they sit apart. Two
              to a row so the clips are big enough to read; the order follows
              SELF_ORDER, not the dates. */}
          {self.length > 0 && (
            <Shelf id="self">
              <SelfRows items={self} />
            </Shelf>
          )}

          {/* One column a discipline, so the degree's range reads at a glance
              rather than as six cards in a row. */}
          {uni.length > 0 && (
            // no rule of its own: the first discipline's heading draws one
            // a few lines down, and two read as a stutter
            <Shelf id="uni" rule={false}>
              <UniList columns={DISCIPLINES} items={uni} />
            </Shelf>
          )}
        </div>
      </div>

      {/* A postscript, centred, the way a letter ends: the one line about this
          site, where the work ends. It used to sit in the footer where nobody
          reads. */}
      <p className="mt-12 text-center text-xs text-grey-500">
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

// The play/pause control laid over a clip. It is never inside another
// button, and a press on it stays its own.
function ClipToggle({ title, paused, onToggle, className = '' }: { title: string; paused: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      // stopPropagation: on a card the toggle sits on the face, which opens the details on a press
      onClick={(e) => { e.stopPropagation(); onToggle() }}
      aria-label={`${paused ? 'Play' : 'Pause'} the ${title} clip`}
      title={paused ? 'Play clip' : 'Pause clip'}
      className={`z-20 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-[#292524] shadow-sm backdrop-blur transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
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
function ProjectMedia({ project, rounded = 'rounded-xl', fill = false, paused = false, shape, children }: { project: Project; rounded?: string; fill?: boolean; paused?: boolean; shape?: string; children?: ReactNode }) {
  const { title, image, video, focus, aspect, letterbox, ongoing } = project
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
  // and a grid card uses a plain 16:10, or the `shape` its row gives it. Both cover, because both are ordinary
  // photographs and stills where a small crop costs nothing.
  const box = aspect || shape || (fill ? 'aspect-[16/10] md:aspect-auto md:h-full' : 'aspect-[16/10]')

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
        <span className="text-sm text-grey-400">
          {ongoing ? 'Coming soon' : title[0]}
        </span>
      )}
      {children}
    </div>
  )
}

// Lets something outside the section open a project: the terminal's
// `open spottern` dispatches `project-request` with the slug, and the matching
// row or card opens its build log (or, with no log, its details).
export type ProjectRequest = { slug: string; what: 'log' | 'details' }

function useProjectRequests(slug: string, setLog: (v: boolean) => void, setDetails?: (v: boolean) => void) {
  useEffect(() => {
    const onRequest = (e: Event) => {
      const req = (e as CustomEvent<ProjectRequest>).detail
      if (req?.slug !== slug) return
      if (req.what === 'log') {
        setLog(true)
        // the log opens under the project, out of sight: bring its top in
        // once it is drawn
        const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        requestAnimationFrame(() => requestAnimationFrame(() =>
          document.getElementById(`${slug}-log`)?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })))
      } else setDetails?.(true)
    }
    window.addEventListener('project-request', onRequest)
    return () => window.removeEventListener('project-request', onRequest)
  }, [slug, setLog, setDetails])
}

// An awarded project, open on the page like the others: the clip on one side
// and the case for it on the other, the two alternating sides so the pair
// does not read as one block. Placings are the strongest proof on the site,
// so the rank figure is the one change of scale in the section.
function FeatureRow({ project, reverse }: { project: Project; reverse: boolean }) {
  const { title, tag, role, awardedBy, hostedBy, org, highlights, tech, links, documents, log, rank } = project
  const [logOpen, setLogOpen] = useState(false)
  const [paused, setPaused] = useClipPaused()
  const dimmed = useDimmed(project)
  const date = dateOf(project)
  const when = date && <span className="font-normal text-grey-500"> · {date}</span>
  // "3rd Place · ECSE Design Competition 2025": the placing goes under the
  // large figure in words, the competition beside it
  const [placing, competition] = tag?.includes(' · ') ? tag.split(' · ') : [tag, undefined]
  const placed = placing ? placing.charAt(0) + placing.slice(1).toLowerCase() : undefined
  useProjectRequests(project.slug, setLogOpen)

  return (
    // Both columns stretch to the same height and both finish on the same
    // line: the two clips are different shapes (a 1.28:1 robot video, a
    // 2.05:1 dashboard), so the well takes its height from the row and the
    // text column pushes its stack and links to the bottom.
    // the id is the project's anchor: erickk.cloud/#spottern (and /spottern,
    // via 404.html) lands here
    <article id={project.slug} className={`scroll-mt-28 ${DIM} ${dimmed ? 'opacity-30' : ''}`}>
      <div className="grid gap-7 md:grid-cols-[1.1fr_1fr] md:gap-10 lg:gap-12">
        {/* items-center: a clip that keeps its own shape sits level with the
            middle of the text beside it */}
        <div className={`relative flex items-center ${reverse ? 'md:order-2' : ''}`}>
          <ProjectMedia project={project} rounded="rounded-2xl" fill paused={paused}>
            {project.video && (
              <ClipToggle title={title} paused={paused} onToggle={() => setPaused((p) => !p)} className="absolute bottom-3 left-3" />
            )}
          </ProjectMedia>
        </div>

        <div className={`flex flex-col md:py-2 ${reverse ? 'md:order-1' : ''}`}>
          {rank ? (
            <div className="flex items-end gap-4">
              <RankFigure value={rank} />
              <div className="min-w-0 pb-0.5 [overflow-wrap:anywhere]">
                <div className="text-[13px] font-semibold text-award">{placed}{when}</div>
                {competition && <div className="mt-0.5 text-sm font-medium text-grey-800">{competition}</div>}
              </div>
            </div>
          ) : (
            tag && <div className="text-[13px] font-semibold text-award">{tag}{when}</div>
          )}
          <h4 className={`${rank ? 'mt-6' : 'mt-2'} text-2xl font-semibold tracking-tight text-grey-900 sm:text-[1.75rem]`}>{title}</h4>
          <div className="mt-1 text-[15px] text-grey-700">{role}</div>

          {(awardedBy || hostedBy || org) && (
            <Affiliation
              label={awardedBy ? 'Awarded by' : hostedBy ? 'Hosted by' : 'Associated with'}
              names={awardedBy ?? hostedBy ?? (org ? [org] : [])}
            />
          )}

          {highlights && highlights.length > 0 && (
            <ul className="mt-5 space-y-2 text-sm leading-relaxed text-grey-700">
              {highlights.map((h) => (
                <li key={h} className="flex gap-2.5">
                  <span aria-hidden="true" className="mt-[0.55em] inline-block h-1.5 w-1.5 flex-none rounded-full bg-accent" />
                  <span>{emphasise(h)}</span>
                </li>
              ))}
            </ul>
          )}

          {/* mt-auto: the stack below the prose sits on the bottom edge of the
              row, level with the foot of the picture beside it */}
          <div className="mt-auto pt-6">
            {tech && tech.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {tech.map((t) => <TechTag key={t} tech={t} />)}
              </div>
            )}
            <ProjectLinks slug={project.slug} links={links} documents={documents} log={log} logOpen={logOpen} onToggleLog={() => setLogOpen((o) => !o)} className="mt-5" />
          </div>
        </div>
      </div>

      <LogPanel project={project} open={logOpen} onClose={() => setLogOpen(false)} className="mt-8" />
    </article>
  )
}

// The control that opens a project's details in place, and closes them:
// the chevron turns with it, and aria-expanded says which it is.
function DetailsButton({ slug, open, onClick, className = '' }: { slug: string; open: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={`${slug}-details`}
      data-track={open ? undefined : `details-${slug}`}
      onClick={(e) => { e.stopPropagation(); onClick() }}
      className={`tap-44 inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-grey-600 transition-colors hover:bg-grey-100 hover:text-grey-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      Details
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? 'rotate-180' : ''}`}>
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  )
}

// One of the self-initiated six. No card round it: the picture and the words
// sit on the paper, two to a row (one wide, one narrow; see SelfRows), so the
// clips are big enough to read and the shelf stops looking like a grid of
// boxes. What the work is and what it achieved are on the face; a press on it
// or on Details opens the highlights and the whole stack under the buttons.
// It used to turn over, which hid the face to show them. The build log opens
// under the pair (SelfRows), not inside the card.
function ProjectCard({ project, shape, logOpen, setLogOpen }: { project: Project; shape?: string; logOpen: boolean; setLogOpen: (v: boolean) => void }) {
  const { slug, title, tag, role, outcome, highlights, tech, discipline, links, documents, log, video } = project
  const [open, setOpen] = useState(false)
  const [paused, setPaused] = useClipPaused()
  // Only a card with highlights has details to open. One still being built
  // has none yet.
  const has = Boolean(highlights?.length)
  useProjectRequests(slug, setLogOpen, has ? setOpen : undefined)
  const dimmed = useDimmed(project)
  const filter = useTechFilter()
  const all = tech ?? []
  // four tags on the face; the details carry the lot
  const shown = frontTech(all, filter?.techs)
  const kind = discipline ? KINDS[discipline] : undefined
  const caption = [kind, shelfTag(tag), dateOf(project)].filter(Boolean).join(' · ')

  return (
    <article id={slug} className={`flex scroll-mt-28 flex-col md:row-span-3 md:grid md:grid-rows-subgrid ${DIM} ${dimmed ? 'opacity-30' : ''}`}>
      <div
        onClick={has ? () => setOpen((o) => !o) : undefined}
        className={`group/card flex flex-col ${has ? 'cursor-pointer' : ''}`}
      >
        <ProjectMedia project={project} rounded="rounded-2xl" paused={paused} shape={shape}>
          {/* bottom-left, as on an awarded row: the top corners of a
              screenshot are where its own window and header controls sit */}
          {video && (
            <ClipToggle title={title} paused={paused} onToggle={() => setPaused((p) => !p)} className="absolute bottom-3 left-3" />
          )}
        </ProjectMedia>

        <div className="pt-5">
          <div className="text-[13px] text-grey-500">{caption}</div>
          <h4 className="mt-1 text-xl font-semibold tracking-tight text-grey-900 transition-colors group-hover/card:text-accent-deep sm:text-[1.375rem]">
            {title}
          </h4>
          {role && <div className="mt-0.5 text-[15px] text-grey-700">{role}</div>}

          {/* The one result a skim should not miss, on the face rather
              than in the details: almost nobody opens twelve of them. */}
          {outcome && (
            <div className="mt-3 flex items-start gap-1.5 text-sm font-medium leading-snug text-grey-900">
              <OutcomeArrow />
              <span>{outcome}</span>
            </div>
          )}

          {/* Not on a phone, where six cards of tags made the shelf a
              screen longer; the details still list the whole stack. */}
          {all.length > 0 && (
            <div className="mt-4 hidden flex-wrap gap-1.5 sm:flex">
              {shown.map((t) => <TechTag key={t} tech={t} />)}
              {all.length > shown.length && (
                <span className="self-center text-xs text-grey-400">+{all.length - shown.length}</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* One row of controls: the build log, the demo, the repo, any report,
          and Details at its end. */}
      {(has || log || links?.length > 0 || (documents?.length ?? 0) > 0) && (
        <div className="mt-5 flex flex-wrap items-center gap-1.5">
          <ProjectLinks slug={slug} links={links} documents={documents} log={log} logOpen={logOpen} onToggleLog={() => setLogOpen(!logOpen)} />
          {has && <DetailsButton slug={slug} open={open} onClick={() => setOpen((o) => !o)} className="ml-auto" />}
        </div>
      )}

      {/* the highlights and the whole stack open under the buttons */}
      {has && (
        <div id={`${slug}-details`} hidden={!open}>
          {open && (
            <div className="unfold mt-4 space-y-4">
              <Highlights items={highlights!} className="text-sm" />
              {all.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {all.map((t) => <TechTag key={t} tech={t} />)}
                </div>
              )}
            </div>
          )}
        </div>
      )}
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
function ProjectLinks({ slug, links, documents, log, logOpen = false, onToggleLog, className = '' }: { slug: string; links?: ProjectLink[]; documents?: ProjectDocument[]; log?: BuildLogEntry[]; logOpen?: boolean; onToggleLog?: () => void; className?: string }) {
  const [viewing, setViewing] = useState<ProjectDocument | null>(null)
  if (!log && !links?.length && !documents?.length) return null
  const docClass = 'tap-44 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-grey-300 bg-white px-2.5 py-1.5 text-sm font-medium text-grey-800 transition hover:border-grey-400 hover:text-grey-900'
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {log && (
        <button
          type="button"
          id={`${slug}-log-toggle`}
          onClick={onToggleLog}
          aria-expanded={logOpen}
          aria-controls={`${slug}-log`}
          data-track={`buildlog-${slug}`}
          className="tap-44 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/5 px-2.5 py-1.5 text-sm font-medium text-accent transition hover:border-accent/70 hover:bg-accent/10 aria-expanded:border-accent/70 aria-expanded:bg-accent/15"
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
      <div className="text-xs text-grey-500">{label}</div>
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
                <span className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded bg-grey-200 px-1.5 text-[11px] font-semibold text-grey-600">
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

// a green LED marking a deployed demo you can open right now; it holds still,
// since a deployed page is up, not busy
function LiveLed() {
  return <span aria-hidden="true" className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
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
        <li key={st.node} className="relative grid grid-cols-[1.6rem_minmax(0,1fr)] text-sm sm:grid-cols-[1.6rem_minmax(0,13.5rem)_minmax(0,1fr)]">
          <span aria-hidden="true" className="absolute -left-[20.5px] top-[0.55em] h-2 w-2 rounded-full bg-accent ring-2 ring-white" />
          <span className="pt-[0.1em] text-xs tabular-nums text-grey-400">{i + 1}</span>
          <span className="font-medium text-grey-900">{st.node}</span>
          <span className="col-start-2 text-grey-600 sm:col-start-3">{st.does}</span>
        </li>
      ))}
    </ol>
  )
}

// A document viewer (a report, a poster) in a modal, rendered through a
// portal: a modal belongs at the top of the document, out of reach of any
// ancestor's overflow or stacking context.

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
          <div className="text-sm font-medium text-grey-700">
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

// '02 · BUILD' reads 'Build' here: the entries already sit in order, and the
// uppercase code stays in content.ts because the chat and terminal use it.
const logHeading = (code: string) => {
  const word = code.split('·').pop()!.trim().toLowerCase()
  return word.charAt(0).toUpperCase() + word.slice(1)
}

// A project's build log, open on the page under the project: the brief, the
// build, what went wrong and how it ended. It used to be a dialog with
// Previous and Next; it is reading rather than a task, so it opens in place,
// two columns wide on a laptop. Closing from its foot hands the keyboard (and
// the scroll) back to the Build log button, which can be far above by then.
function BuildLog({ project, onClose }: { project: Project; onClose: () => void }) {
  const close = () => {
    onClose()
    document.getElementById(`${project.slug}-log-toggle`)?.focus()
  }
  return (
    <div className="unfold rounded-2xl border border-grey-200 bg-white p-5 sm:p-7">
      <h5 className="text-base font-semibold tracking-tight text-grey-900">Build log · {project.title}</h5>
      <div className="mt-5 lg:columns-2 lg:gap-12">
        {project.log?.map((entry) => (
          <section key={entry.code} className="mb-6 break-inside-avoid last:mb-0">
            <h6 className="text-[13px] font-semibold text-accent">{logHeading(entry.code)}</h6>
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
      <button
        type="button"
        onClick={close}
        className="tap-44 -ml-2 mt-6 inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-grey-600 transition-colors hover:bg-grey-100 hover:text-grey-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        Close build log
      </button>
    </div>
  )
}

// Where a build log opens. The wrapper is always there, hidden while shut,
// so the Build log button's aria-controls always names something.
function LogPanel({ project, open, onClose, className = '' }: { project: Project; open: boolean; onClose: () => void; className?: string }) {
  if (!project.log) return null
  return (
    <div id={`${project.slug}-log`} hidden={!open} className={`scroll-mt-28 ${className}`}>
      {open && <BuildLog project={project} onClose={onClose} />}
    </div>
  )
}
