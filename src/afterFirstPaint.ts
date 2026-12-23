// Resolves once the frame after the first paint has started. Anything the
// first screen does not need (three.js, the terminal, the command menu) waits
// for it, so on a slow phone it does not split the bandwidth with the script,
// styles and fonts that the first paint is waiting on.
export const afterFirstPaint = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
