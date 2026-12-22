import { useEffect, useState } from 'react'
import { PROFILE } from './content'

// What time it is where he is, kept current. A site that knows its own time
// zone can say something a visitor from elsewhere would otherwise have to
// work out: whether a reply is likely before morning. The footer and the
// About portrait both say it; null when the browser has no time zone data.
export function useAucklandTime(): { text: string } | null {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 20_000)
    return () => window.clearInterval(timer)
  }, [])
  try {
    const parts = new Intl.DateTimeFormat('en-NZ', { timeZone: PROFILE.timeZone, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(now)
    return { text: parts.map((p) => p.value).join('').replace(/\s+/g, ' ').trim() }
  } catch {
    return null
  }
}
