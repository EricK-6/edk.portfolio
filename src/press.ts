// The word for pressing something. A hint that says "Click" reads wrong under
// a thumb, so a touch screen gets "Tap". Read once: a device does not swap
// its pointer while the page is open.
export const PRESS =
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'
