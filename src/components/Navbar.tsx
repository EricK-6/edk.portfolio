import { useEffect, useRef, useState } from 'react'
import { NAV_PAGES, hrefFor, pageHref, type Page } from '../sitemap'
import { PROFILE, RESUMES } from '../content'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '')

// The bar is the contents page of a printed journal: a masthead, then the
// sections listed in reading order, with a rule under the one you are
// reading.
//
// The entries are pages, not sections: each link is a plain anchor to the
// page's first section, and the active entry is the page the router (see
// usePage) has open.
//
// The bar is also transparent until you leave the intro. It used to be frosted
// at all times, because the document never scrolled and a scroll-triggered
// background would never have fired. Over the photograph a permanent white
// bar was a lid on the picture; now it only appears once there is text
// underneath it that needs separating.
export default function Navbar({ page }: { page: Page }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      setScrolled(window.scrollY > 24)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
    window.addEventListener('scroll', schedule, { passive: true })
    measure()
    return () => {
      window.removeEventListener('scroll', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  // An open menu that scrolls away with the page is a menu you can't close.
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener('scroll', close, { passive: true })
    return () => window.removeEventListener('scroll', close)
  }, [open])

  const lit = scrolled || open

  return (
    <header
      // Fixed rather than sticky: a sticky header sits *in* the flow and
      // takes its 4rem out of the top of the page, which meant the intro's
      // photograph started underneath it instead of behind it. Nothing below
      // needs the space back — the intro is a full viewport tall and every
      // other section clears it with `scroll-padding-top`.
      // `site-header`, `is-lit` and the `nav-*` hooks below are for the home
      // page's ride: while the stage behind the bar is dark, index.css turns
      // the bar's ink light through them (see html[data-sky]).
      className={`site-header screen-only fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-300 ${
        lit
          ? 'is-lit border-grey-200 bg-page/80 backdrop-blur-xl'
          : 'border-transparent bg-transparent'
      }`}
    >
      {/* Three columns, the outer two equal: the index sits on the centre
          line of the page — the same axis as the intro's name under it —
          and the name and the controls sit the same distance in from their
          edges. It was a flex row with space between, which centred the
          index between the two ends rather than on the page; the controls
          are twice the width of the name, so it sat ~40px left of centre.
          Every child names its column, so below xl, where the index is
          hidden, the controls still go to the right rather than the middle. */}
      <nav aria-label="Main" className="relative mx-auto grid h-16 w-full max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-6 px-6 sm:px-8">
        <a
          href={hrefFor('home')}
          className="nav-ink tap-44 col-start-1 justify-self-start font-display text-lg font-semibold tracking-tight text-grey-900"
        >
          {PROFILE.name}<span className="text-accent">.</span>
        </a>

        <ContentsIndex active={page.id} />

        <div className="col-start-3 flex items-center gap-2.5 justify-self-end">
          <ResumeMenu />
          <button
            onClick={() => window.dispatchEvent(new CustomEvent('toggle-terminal'))}
            data-terminal-toggle
            aria-label="Toggle terminal"
            title="Terminal"
            className="nav-btn tap-44 hidden h-9 w-9 items-center justify-center rounded-lg border border-grey-200 bg-white/70 text-grey-600 transition hover:border-grey-300 hover:text-grey-900 sm:inline-flex"
          >
            <TerminalIcon />
          </button>
          <button
            onClick={() => window.dispatchEvent(new CustomEvent('open-command-palette'))}
            aria-label="Open command menu"
            className="nav-btn tap-44 hidden h-9 items-center gap-2 rounded-lg border border-grey-200 bg-white/70 px-2.5 text-xs text-grey-600 transition hover:border-grey-300 hover:text-grey-900 sm:inline-flex"
          >
            <SearchIcon />
            <span className="font-mono">{isMac ? '⌘' : 'Ctrl'} K</span>
          </button>
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="nav-btn tap-44 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-grey-200 bg-white/70 text-grey-700 transition hover:border-grey-300 xl:hidden"
          >
            <MenuIcon open={open} />
          </button>
        </div>
      </nav>

      {open && (
        <div className="nav-panel border-t border-grey-200 bg-page/95 backdrop-blur-xl xl:hidden">
          <ul className="mx-auto flex w-full max-w-6xl flex-col gap-0.5 px-6 py-3 sm:px-8">
            <li>
              <a
                href="#motto"
                onClick={() => setOpen(false)}
                data-track="nav-home"
                aria-current={page.id === 'home' ? 'page' : undefined}
                className={`nav-row flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm transition hover:bg-grey-100 ${
                  page.id === 'home' ? 'text-accent-deep' : 'nav-dim text-grey-700'
                }`}
              >
                Home
              </a>
            </li>
            {NAV_PAGES.map((p) => (
              <li key={p.id}>
                <a
                  href={pageHref(p)}
                  onClick={() => setOpen(false)}
                  aria-current={page.id === p.id ? 'page' : undefined}
                  className={`nav-row flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm transition hover:bg-grey-100 ${
                    page.id === p.id ? 'text-accent-deep' : 'nav-dim text-grey-700'
                  }`}
                >
                  {p.label}
                </a>
              </li>
            ))}
            {/* The navbar's terminal button is hidden on a phone, so the menu is
                how a phone reaches it. */}
            <li>
              <button
                onClick={() => { setOpen(false); window.dispatchEvent(new CustomEvent('open-terminal')) }}
                className="nav-row nav-dim flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-grey-700 transition hover:bg-grey-100"
              >
                {/* the mark after the label, so "Terminal" starts on the same
                    edge as the section links above it */}
                Terminal
                <span className="font-mono text-[10px] text-grey-400">{'>_'}</span>
              </button>
            </li>

            {/* The résumé control is hidden in the bar at this width, so the
                menu carries it. It is the highest-intent click on the site;
                it does not get to be the one thing a phone cannot reach. */}
            <li className="mt-2 flex items-center gap-2 border-t border-grey-200 px-3 pt-3">
              <span className="nav-dim font-mono text-[10px] uppercase tracking-[0.18em] text-grey-500">
                Résumé
              </span>
              {RESUMES.map((r) => (
                <CvLink key={r.id} id={r.id} href={r.href} kind={r.label} onClick={() => setOpen(false)} />
              ))}
            </li>
          </ul>
        </div>
      )}
    </header>
  )
}

// The résumé, as one labelled control with two exact halves.
//
// It used to sit in the intro. Moving it here makes it reachable from anywhere
// on a 7,600px document rather than only from the top of it — on a page this
// long, a recruiter who has just finished reading Projects should not have to
// scroll back to the photograph to get the PDF.
//
// A menu rather than two bare links because the bar has no room for both, and
// because "Software or Hardware" is one decision with two answers, not two
// competing buttons. Minimal in chrome, never in target.
function ResumeMenu() {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); wrap.current?.querySelector('button')?.focus() } }
    // a menu that scrolls away from its button is a menu you cannot close
    const onScroll = () => setOpen(false)
    // Tabbing past the last link closes it, like a click outside does
    const box = wrap.current
    const onFocusOut = (e: FocusEvent) => { if (!box?.contains(e.relatedTarget as Node | null)) setOpen(false) }
    box?.addEventListener('focusout', onFocusOut)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      box?.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll)
    }
  }, [open])

  // A disclosure, not an ARIA menu: role="menu" promises arrow keys, Home and
  // End, none of which a two-link list needs. Tab walks the links as it would
  // anywhere else.
  return (
    <div ref={wrap} className="relative hidden sm:block">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="resume-links"
        className={`tap-44 inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
          open
            ? 'nav-open border-accent/40 bg-accent/10 text-accent-deep'
            : 'nav-btn border-grey-200 bg-white/70 text-grey-700 hover:border-grey-300 hover:text-grey-900'
        }`}
      >
        Résumé
        <ChevronIcon open={open} />
      </button>

      {open && (
        <div
          // `pop`: dark while the stage behind is (see index.css)
          id="resume-links"
          className="pop absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-xl border border-grey-200 bg-white p-1 shadow-lg shadow-black/5"
        >
          {RESUMES.map(({ id, label: kind, href }) => (
            <a
              key={kind}
              data-track={`resume-${id}`}
              href={href}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              aria-label={`${kind} résumé, PDF, opens in a new tab`}
              className="group flex items-center justify-between rounded-lg px-3 py-2 text-sm text-grey-800 transition hover:bg-grey-100 hover:text-accent-deep"
            >
              {kind}
              <OpenIcon />
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

// The mobile menu's flavour: a real pill, because it sits in a list of plain
// text links and would otherwise read as one more row.
function CvLink({ id, href, kind, onClick }: { id: string; href: string; kind: string; onClick: () => void }) {
  return (
    <a
      href={href}
      data-track={`resume-${id}`}
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
      aria-label={`${kind} résumé, PDF, opens in a new tab`}
      className="tap-44 group inline-flex items-center gap-1.5 rounded-lg border border-grey-200 bg-white px-3 py-1.5 text-sm font-medium text-grey-800 transition hover:border-accent/40 hover:text-accent-deep"
    >
      {kind}
      <OpenIcon />
    </a>
  )
}

function OpenIcon() {
  return (
    <svg
      aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className="opacity-55 transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px group-hover:opacity-100"
    >
      <path d="M7 17 17 7" /><path d="M9 7h8v8" />
    </svg>
  )
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true" width="11" height="11" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
      className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

// The pages after the intro, in reading order. Home is the name on the left.
// Plain labels: the rule under the page you are on says where you are.
function ContentsIndex({ active }: { active: string }) {
  return (
    <ul className="col-start-2 hidden items-baseline gap-5 xl:flex">
      {/* Home, which lands where the ride ends: on the motto, with the page
          proper just below. The name in the corner is the way to the very
          top, the board. It sits in the index rather than with the controls
          on the right, so the index is still one group centred on the page. */}
      <li>
        <a href="#motto" data-track="nav-home" aria-current={active === 'home' ? 'page' : undefined} className="group relative flex items-baseline py-1">
          <span
            className={`text-[13px] transition-colors ${
              active === 'home' ? 'nav-ink font-medium text-grey-900' : 'nav-dim text-grey-600 group-hover:text-grey-900'
            }`}
          >
            Home
          </span>
          <span
            aria-hidden="true"
            className={`absolute -bottom-0.5 left-0 h-px w-full origin-left bg-accent transition-[transform,opacity] duration-300 ease-out ${
              active === 'home' ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0 group-hover:scale-x-100 group-hover:opacity-40'
            }`}
          />
        </a>
      </li>
      {NAV_PAGES.map((p) => {
        const on = active === p.id
        return (
          <li key={p.id}>
            <a
              href={pageHref(p)}
              aria-current={on ? 'page' : undefined}
              className="group relative flex items-baseline py-1"
            >
              <span
                className={`text-[13px] transition-colors ${
                  on ? 'nav-ink font-medium text-grey-900' : 'nav-dim text-grey-600 group-hover:text-grey-900'
                }`}
              >
                {p.label}
              </span>
              {/* the rule marks the entry you are reading; on the others it
                  grows in from the left on hover */}
              <span
                aria-hidden="true"
                className={`absolute -bottom-0.5 left-0 h-px w-full origin-left bg-accent transition-[transform,opacity] duration-300 ease-out ${
                  on ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0 group-hover:scale-x-100 group-hover:opacity-40'
                }`}
              />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function TerminalIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
    </svg>
  )
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {open ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
    </svg>
  )
}
