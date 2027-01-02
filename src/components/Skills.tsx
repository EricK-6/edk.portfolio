import Section from './Section'
import Reveal from './Reveal'
import { SKILL_GROUPS } from '../content'
import { placesUsing, projectsUsing, setTechFilter, techsFor, toggleTech, useTechFilter } from '../techFilter'

// Five groups, read straight off the two CVs' skills rows (the lists
// themselves live in content.ts).
//
// This section used to carry a logo beside every one of the thirty-seven
// chips, a 4px accent gradient bar over each column, and an accent-tinted icon
// tile per group. On a page whose whole premise is calm it was the loudest
// block on the site — and the decoration was working against the only job the
// section has, which is letting someone check whether a particular tool is on
// the list. Thirty-seven third-party marks at 16px are thirty-seven different
// hues fighting for the same glance, and at that size a wordmark like JUnit or
// SQL is mush: the word "Python" is more legible than the Python logo. So the
// marks are gone, and with them thirty-seven image requests. What is left is
// the thing a reader was scanning for in the first place — the words.
//
// A skill that a project on the page was built with answers the next
// question too: pressing it lights those projects up above and takes the
// reader to the first of them. One used in a role or the degree says so in a
// notice with the logo, and stays put, since those are on other pages. Self
// study gets the same notice. A skill nothing lists stays a plain word.
function pick(item: string) {
  const techs = techsFor(item)
  const hits = projectsUsing(techs)
  if (!hits.length) return toggleTech(item)
  setTechFilter({ label: item, techs })
  // after the fade has started, so the reader lands on the lit work
  requestAnimationFrame(() => document.getElementById(hits[0].slug)?.scrollIntoView({ block: 'start' }))
}

// The notice: where else the picked skill was used, by logo. It stays until it
// is closed or another skill is picked. The live region is always there, so a
// screen reader hears it fill.
function UsedAt() {
  const filter = useTechFilter()
  const places = filter ? placesUsing(filter.techs) : []
  return (
    // on a phone it stops short of the chat launcher in the bottom right corner
    <div aria-live="polite" className="screen-only pointer-events-none fixed bottom-4 left-3 right-[4.5rem] z-30 flex justify-center sm:bottom-6 sm:left-20 sm:right-20">
      {filter && places.length > 0 && (
        <div key={filter.label} className="pop pointer-events-auto flex items-start gap-3 rounded-xl border border-grey-200 bg-white p-3 shadow-lg shadow-black/5">
          <div className="min-w-0">
            <p className="text-[13px] text-grey-600">
              <strong className="font-semibold text-grey-900">{filter.label}</strong> {places[0].id === 'self' ? 'was picked up in' : 'was used at'}
            </p>
            <ul className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-5">
              {places.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5">
                  {p.logo ? (
                    <img src={p.logo} alt="" className="h-9 w-9 flex-none rounded-lg bg-white object-contain" />
                  ) : (
                    // the easter egg: self study has no logo, so it gets a prompt, and the prompt works
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new Event('open-terminal'))}
                      aria-label="Open the terminal"
                      data-track="skill-egg-terminal"
                      className="h-9 w-9 flex-none rounded-lg bg-[#292524] font-mono text-[13px] font-semibold text-[#5eead4] transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      &gt;_
                    </button>
                  )}
                  <span className="min-w-0 text-[13px] leading-snug">
                    <span className="block font-medium text-grey-900">{p.name}</span>
                    <span className={`block text-grey-600 ${p.logo ? '' : 'font-mono text-xs'}`}>{p.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={() => setTechFilter(null)}
            aria-label="Close"
            data-track="skill-notice-close"
            className="flex-none rounded-md p-1 text-grey-500 transition-colors hover:text-grey-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}

export default function Skills() {
  const filter = useTechFilter()
  return (
    <Section
      id="skills"
      title="What I work with"
      subtitle="Pick one to see where it was used."
      wide
    >
      {/* A row a group, the way the CVs set them: the names down one edge and
          the lists down another, so there is one place to look for each. They
          were two to a row, which left the fifth alone in the middle. On a
          phone the name goes over its list. */}
      <div className="divide-y divide-grey-200 border-t border-grey-200">
        {SKILL_GROUPS.map((g, i) => (
          <Reveal key={g.label} delay={i * 70} className="grid gap-x-10 gap-y-3 py-5 md:grid-cols-[12rem_minmax(0,1fr)]">
            {/* md:pt-1: level with the words in the first line of chips */}
            <div className="flex items-baseline gap-2 md:pt-1">
              <h3 className="group-label">
                {g.label}
              </h3>
              <span className="text-[13px] tabular-nums text-grey-400">
                {g.items.length}
              </span>
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {g.items.map((item) => {
                const chip = 'rounded-md bg-grey-100 px-2.5 py-1 text-sm ring-1 ring-inset ring-grey-200'
                const techs = techsFor(item)
                const n = projectsUsing(techs).length
                const usedIn = [
                  ...(n ? [`${n} ${n === 1 ? 'project' : 'projects'}`] : []),
                  ...placesUsing(techs).map((p) => p.name),
                ]
                const on = filter?.label === item
                return (
                  <li key={item}>
                    {usedIn.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => pick(item)}
                        aria-pressed={on}
                        title={`${item}: ${usedIn.join(', ')}`}
                        data-track={`skill-${item}`}
                        className={`${chip} cursor-pointer text-grey-800 transition-colors hover:text-grey-900 hover:ring-grey-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          on ? '!bg-accent/10 !text-accent-deep !ring-accent/30' : ''
                        }`}
                      >
                        {item}
                      </button>
                    ) : (
                      <span className={`inline-block ${chip} text-grey-600`}>{item}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          </Reveal>
        ))}
      </div>
      <UsedAt />
    </Section>
  )
}
