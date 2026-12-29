import Section from './Section'
import Reveal from './Reveal'
import { SKILL_GROUPS } from '../content'
import { projectsUsing, setTechFilter, techsFor, useTechFilter } from '../techFilter'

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
// reader to the first of them. A skill no project lists (R, JUnit) stays a
// plain word, so nothing offers a jump that lands nowhere.
function pick(item: string) {
  const techs = techsFor(item)
  const hits = projectsUsing(techs)
  if (!hits.length) return
  setTechFilter({ label: item, techs })
  // after the fade has started, so the reader lands on the lit work
  requestAnimationFrame(() => document.getElementById(hits[0].slug)?.scrollIntoView({ block: 'start' }))
}

export default function Skills() {
  const filter = useTechFilter()
  return (
    <Section
      id="skills"
      title="What I work with"
      subtitle="Pick one to see the projects it was used in."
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
                const n = projectsUsing(techsFor(item)).length
                const on = filter?.label === item
                return (
                  <li key={item}>
                    {n > 0 ? (
                      <button
                        type="button"
                        onClick={() => pick(item)}
                        aria-pressed={on}
                        title={`${n} ${n === 1 ? 'project' : 'projects'} built with ${item}`}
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
    </Section>
  )
}
