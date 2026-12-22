// The page's side of the in-browser matcher (semantic.worker.ts). The worker
// and its model are only fetched for a visitor who starts typing their own
// question: someone who only taps the suggestions never downloads it.

import type { Example } from './bot'

// below this, the nearest example is not near enough to answer for it
const THRESHOLD = 0.55

let worker: Worker | undefined
let ready: Promise<void> | undefined
let examples: Example[] = []
let nextId = 1
const waiting = new Map<number, (r: { index: number; score: number } | null) => void>()

const frugal = () => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return !!c?.saveData || /(^|-)2g$/.test(c?.effectiveType ?? '')
}

export function warmMatcher(list: Example[]) {
  if (ready || frugal() || typeof Worker === 'undefined') return ready
  examples = list
  ready = new Promise<void>((resolve, reject) => {
    worker = new Worker(new URL('./semantic.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      const m = e.data
      if (m.type === 'ready') resolve()
      else if (m.type === 'match') { waiting.get(m.id)?.({ index: m.index, score: m.score }); waiting.delete(m.id) }
      else if (m.type === 'error') {
        if (m.id === undefined) reject(new Error(m.message))
        else { waiting.get(m.id)?.(null); waiting.delete(m.id) }
      }
    }
    worker.onerror = () => reject(new Error('matcher worker failed'))
    worker.postMessage({ type: 'init', texts: list.map((x) => x.text) })
  }).catch((err) => {
    // a failed load (offline, blocked CDN) may be retried by the next question
    worker?.terminate()
    worker = undefined
    ready = undefined
    throw err
  })
  return ready
}

async function within<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([p, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms) })])
  } finally {
    clearTimeout(timer)
  }
}

// The `ask` of the example nearest the question, or null: when nothing is
// close, when the model is not loaded within `waitMs`, or on any failure.
export async function nearest(text: string, list: Example[], waitMs: number): Promise<string | null> {
  try {
    await within(warmMatcher(list) ?? Promise.reject(new Error('unavailable')), waitMs)
    const id = nextId++
    const hit = await within(new Promise<{ index: number; score: number } | null>((resolve) => {
      if (!worker) return resolve(null)
      waiting.set(id, resolve)
      worker.postMessage({ type: 'match', id, text })
    }), 3000).finally(() => waiting.delete(id))
    if (!hit || hit.score < THRESHOLD) return null
    return examples[hit.index]?.ask ?? null
  } catch {
    return null
  }
}
