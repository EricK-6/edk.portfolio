import { PROJECTS, STACK, floorCode, projectsOn, type Project } from '../content'
import { useTechFilter, uses } from '../techFilter'

// The six floors of the stack in the colours the hero's ride climbs through:
// deep teal at the silicon, sky blue at the cloud, a few stops darker than
// the ride's so a dot on paper still holds 3:1.
const INK = ['#115e59', '#0f766e', '#0e7490', '#0369a1', '#2563eb', '#3b82f6']

// Where one project was built: a dot in each floor's colour and its name,
// bottom of the stack first. The same marks as the directory at the top.
export function Floors({ floors, className = '' }: { floors: number[]; className?: string }) {
  return (
    <ul aria-label="Built on" className={`flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-grey-600 ${className}`}>
      {[...floors].sort((a, b) => a - b).map((level) => (
        <li key={level} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 flex-none rounded-full" style={{ background: INK[level] }} />
          {STACK[level]?.name}
        </li>
      ))}
    </ul>
  )
}

// The section opens on a directory, the board by the lifts that says what is
// on each floor. It reads top down like one, the cloud at the top and the
// boards at the bottom, and a project is listed on every floor it was built
// on, so the ones that run from a circuit board up to the code say so before
// a single picture does. A name opens its project. Full ink is the floor a
// project mostly lives on, grey a floor it passes through; a phone shows only
// the full ink, so the board stays short (a floor nobody lives on would show
// its passers-by rather than stand empty).
export default function StackDirectory() {
  const filter = useTechFilter()
  const floors = [...STACK].reverse()

  return (
    <nav aria-label="Projects by floor of the stack" className="mb-16 sm:mb-20">
      <ol className="border-b border-grey-200">
        {floors.map((floor) => {
          // the ones that live here first, then the ones passing through
          const lives = (p: Project) => p.floors[0] === floor.level
          const all = projectsOn(floor.level)
          const here = [...all.filter(lives), ...all.filter((p) => !lives(p))]
          const living = here.filter(lives).length
          return (
            // a phone sets the floor over its names, so the names get the
            // whole width instead of one to a line beside a label column
            <li key={floor.id} className="grid items-start gap-x-6 gap-y-1.5 border-t border-grey-200 py-3 sm:grid-cols-[11rem_minmax(0,1fr)_2rem]">
              <div className="flex items-center gap-3">
                {/* stacked, the six bars are the stack itself, in its colours */}
                <span aria-hidden="true" className="h-5 w-1.5 flex-none rounded-full sm:h-7" style={{ background: INK[floor.level] }} />
                <span className="hidden font-mono text-xs text-grey-400 sm:inline">{floorCode(floor.level)}</span>
                <span className="text-sm font-medium text-grey-900">{floor.name}</span>
              </div>
              <ul className="flex flex-wrap items-center gap-x-1 gap-y-1 pl-[1.125rem] text-[15px] sm:min-h-7 sm:pl-0">
                {here.map((p, i) => {
                  const home = lives(p)
                  const faded = filter !== null && !uses(p, filter.techs)
                  // the separator leads, so a name hidden on a phone takes its own with it
                  return (
                    <li key={p.slug} className={`items-baseline transition-opacity duration-300 ${home || !living ? 'inline-flex' : 'hidden sm:inline-flex'} ${faded ? 'opacity-30' : ''}`}>
                      {i > 0 && <span aria-hidden="true" className="mr-1 text-grey-300">·</span>}
                      <a
                        href={`#${p.slug}`}
                        data-track={`directory-${p.slug}`}
                        className={`rounded-sm underline-offset-4 transition-colors hover:text-accent-deep hover:underline ${home ? 'font-medium text-grey-900' : 'text-grey-500'}`}
                      >
                        {p.title}
                      </a>
                      {p.rank && <span className="ml-1.5 text-xs font-semibold text-award">{p.rank}</span>}
                    </li>
                  )
                })}
              </ul>
              <span className="hidden pt-1 text-right text-xs tabular-nums text-grey-400 sm:block">{here.length}</span>
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-[13px] text-grey-500">
        {PROJECTS.length} projects, filed by the floors they were built on.
        <span className="hidden sm:inline"> A grey name only passes through that floor.</span>
      </p>
    </nav>
  )
}
