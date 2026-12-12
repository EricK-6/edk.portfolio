// The chat's last resort: the Cloudflare Worker in /worker, which streams a
// short answer from a small open model that reads only this site's facts.
// Unset VITE_CHAT_API and this whole step is skipped.

const API = import.meta.env.VITE_CHAT_API?.replace(/\/+$/, '')

export const llmEnabled = !!API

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
  // the first word must come within 12 seconds, or the site answers itself
  const slow = new AbortController()
  const stop = () => slow.abort()
  signal.addEventListener('abort', stop)
  const timer = setTimeout(stop, 12_000)
  try {
    const res = await fetch(`${API}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, history }),
      signal: slow.signal,
    })
    if (!res.ok || !res.body) throw new Error(`chat api ${res.status}`)
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let text = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      text += decoder.decode(value, { stream: true })
      if (text) { clearTimeout(timer); onText(text) }
    }
    text += decoder.decode()
    if (!text.trim()) throw new Error('empty answer')
    return text.trim()
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
  }
}
