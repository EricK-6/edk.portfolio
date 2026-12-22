// A placing or a count set as a figure: the digits large in the display face,
// any words around them ("Top", "rd") small and raised beside them. The
// awarded projects use it at full size; About's proof row at `md`.
// Decorative: callers give the same words to assistive tech as text.
export default function RankFigure({ value, size = 'lg', tone = 'award' }: {
  value: string
  size?: 'lg' | 'md'
  // award: the amber every placing on the site wears; ink: a plain count
  tone?: 'award' | 'ink'
}) {
  const digits = size === 'lg' ? 'text-[3.5rem] sm:text-[4.25rem]' : 'text-[2.75rem] sm:text-[3.25rem]'
  const words = size === 'lg' ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-start font-display font-semibold leading-[0.8] tracking-tight ${tone === 'award' ? 'text-award' : 'text-grey-900'}`}
    >
      {value.split(/(\d+)/).filter(Boolean).map((part, i) =>
        /^\d+$/.test(part) ? (
          <span key={i} className={`${digits} tabular-nums`}>{part}</span>
        ) : (
          <span key={i} className={`mt-[0.15em] px-0.5 ${words}`}>{part.trim()}</span>
        )
      )}
    </span>
  )
}
