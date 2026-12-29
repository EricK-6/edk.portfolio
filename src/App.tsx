import { Fragment, Suspense, lazy, type ComponentType } from 'react'
import Navbar from './components/Navbar'
import Ride from './components/Ride'
import About from './components/About'
import Projects from './components/Projects'
import Experience from './components/Experience'
import Skills from './components/Skills'
import Drums from './components/Drums'
import Education from './components/Education'
import Certifications from './components/Certifications'
import Volunteering from './components/Volunteering'
import Contact from './components/Contact'
import Footer from './components/Footer'
import Divider from './components/Divider'
import Cursor from './components/Cursor'
import ChatDock from './components/ChatDock'
import { PAGES, anchorOf, pageHref, type SectionId } from './sitemap'
import { usePage } from './router'
import { afterFirstPaint } from './afterFirstPaint'

// Neither shows until it is asked for (Cmd+K, Ctrl+`, a menu item), and with
// the shell they are ~45KB of the first script, so they load once the page
// has painted, not in front of it. Each registers its own shortcut once loaded.
const CommandPalette = lazy(() => afterFirstPaint().then(() => import('./components/CommandPalette')))
const TerminalDock = lazy(() => afterFirstPaint().then(() => import('./components/TerminalDock')))

// Four pages, each a scrolling document of its own sections (see sitemap.ts
// for which holds what). The URL hash is a section's anchor, so '#skills'
// opens the Projects & Skills page and scrolls to Skills.
const SECTIONS: Record<SectionId, ComponentType> = {
  home: Ride,
  about: About,
  experience: Experience,
  offclock: Drums,
  projects: Projects,
  skills: Skills,
  education: Education,
  certifications: Certifications,
  volunteering: Volunteering,
  contact: Contact,
}

export default function App() {
  const page = usePage()

  return (
    <>
      <Cursor />
      <Suspense fallback={null}>
        <CommandPalette />
        <TerminalDock />
      </Suspense>
      <ChatDock />
      <Navbar page={page} />

      {/* The fixed header is 4rem tall and takes no room in the flow. Every
          section already opens with 5rem of its own padding, so without this a
          page that starts with a section put its heading 1rem under the bar,
          where every other heading on the site has 5rem above it. */}
      <main id="main" key={page.id} tabIndex={-1} className={`outline-none ${page.id === 'home' ? '' : 'pt-16'}`}>
        {/* Home's is the name in the hero; the others open on a section's h2 */}
        {page.id !== 'home' && <h1 className="sr-only">{page.label}</h1>}
        {page.sections.map((id, i) => {
          const Component = SECTIONS[id]
          return (
            <Fragment key={anchorOf(id)}>
              {i > 0 && <Divider />}
              <Component />
            </Fragment>
          )
        })}
        <NextPage id={page.id} />
      </main>

      <Footer />
    </>
  )
}

// One quiet line at the end of a page, so a reader who reached the bottom has
// somewhere to go without climbing back to the header. The last page has none.
// Left on a phone, where the chat launcher holds the bottom right corner.
function NextPage({ id }: { id: string }) {
  const next = PAGES[PAGES.findIndex((p) => p.id === id) + 1]
  if (!next) return null
  return (
    // Projects runs wider than the other pages; this ends on its edge there
    <div className={`container-page flex pb-4 sm:justify-end ${id === 'work' ? 'max-w-6xl' : ''}`}>
      <a href={pageHref(next)} className="next-page" data-track={`next-${next.id}`}>
        <span className="group-label">Next</span>
        {/* font-sans: Fraunces has no arrow, and hunting for one in the system's
            fonts held up the first layout of every page */}
        <span className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{next.label} <span aria-hidden="true" className="font-sans">→</span></span>
      </a>
    </div>
  )
}
