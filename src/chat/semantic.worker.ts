// The chat's in-browser matcher, in a worker so the page never stutters while
// it runs. A small sentence-embedding model (all-MiniLM-L6-v2, quantised,
// about 23 MB, cached by the browser after the first visit) turns the bot's
// example questions and the visitor's question into vectors; the nearest
// example wins. Nothing leaves the browser.

import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers'

env.allowLocalModels = false

const MODEL = 'Xenova/all-MiniLM-L6-v2'
const DIM = 384

type In =
  | { type: 'init'; texts: string[] }
  | { type: 'match'; id: number; text: string }

let extractor: FeatureExtractionPipeline | undefined
let corpus: Float32Array | undefined
let count = 0

async function embed(texts: string[]) {
  const out = await extractor!(texts, { pooling: 'mean', normalize: true })
  return out.data as Float32Array
}

self.onmessage = async (e: MessageEvent<In>) => {
  const msg = e.data
  try {
    if (msg.type === 'init') {
      extractor ??= await pipeline('feature-extraction', MODEL, { dtype: 'q8', device: 'wasm' })
      corpus = await embed(msg.texts)
      count = msg.texts.length
      self.postMessage({ type: 'ready' })
      return
    }
    if (!extractor || !corpus) throw new Error('not ready')
    const q = await embed([msg.text])
    let best = -1
    let score = -1
    for (let i = 0; i < count; i++) {
      let dot = 0
      for (let d = 0; d < DIM; d++) dot += q[d] * corpus[i * DIM + d]
      if (dot > score) { score = dot; best = i }
    }
    self.postMessage({ type: 'match', id: msg.id, index: best, score })
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.type === 'match' ? msg.id : undefined, message: String(err) })
  }
}
