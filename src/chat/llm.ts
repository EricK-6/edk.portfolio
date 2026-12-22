// The chat's last resort: the Cloudflare Worker in /worker, which streams a
// short answer from a small open model that reads only this site's facts.
// Unset VITE_CHAT_API and this whole step is skipped.

const API = import.meta.env.VITE_CHAT_API?.replace(/\/+$/, '')

export const llmEnabled = !!API

// how long the stream may stay silent, before the first word or between words
const IDLE_MS = 12_000

export interface Turn { role: 'user' | 'assistant'; content: string }

// Streams the answer into onText (the whole text so far, each time) and
// resolves with the finished text. Rejects on any failure before the first
// word, so the caller can fall back; after that, it resolves with what came.
export async function streamAnswer(
  question: string,
  history: Turn[],
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<string> {
  if (!API) throw new Error('chat api not configured')
  signal.throwIfAborted()
  // the first word must come within 12 seconds, or the site answers itself;
  // after that, a stream that goes quiet for as long is cut off too, so the
  // dock never sits on "typing" forever
  const slow = new AbortController()
  const stop = () => slow.abort()
  signal.addEventListener('abort', stop)
  let timer = setTimeout(stop, IDLE_MS)
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  try {
    const res = await fetch(`${API}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, history }),
      signal: slow.signal,
    })
    if (!res.ok || !res.body) throw new Error(`chat api ${res.status}`)
    reader = res.body.getReader()
    const decoder = new TextDecoder()
    let text = ''
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>
      try {
        chunk = await reader.read()
      } catch (err) {
        // cut off after the first word: keep what came, as promised above
        if (text.trim() && slow.signal.aborted && !signal.aborted) return text.trim()
        throw err
      }
      if (chunk.done) break
      text += decoder.decode(chunk.value, { stream: true })
      if (text) {
        clearTimeout(timer)
        timer = setTimeout(stop, IDLE_MS)
        onText(text)
      }
    }
    text += decoder.decode()
    if (!text.trim()) throw new Error('empty answer')
    return text.trim()
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
    reader?.cancel().catch(() => { /* already closed */ })
  }
}
