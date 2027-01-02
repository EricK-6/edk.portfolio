// The fact sheet the chat's language model answers from: content.ts, flattened
// to plain lines. It is built from the same arrays the sections render, so
// the model never knows anything the page does not say, and it stays right
// whenever a line in content.ts changes. The Cloudflare Worker in /worker
// imports this file and bundles it, so the sheet is fixed at deploy time:
// redeploy the worker after editing content.ts.
//
// Kept compact on purpose: every character here is an input token on every
// question, and the free tier is counted in tokens.

import {
  CERTS, CLUBS_IN_VOLUNTEERING, DEGREE, EXPERIENCE_SHOWN, HIGHLIGHTS, PROFILE, PROJECTS, RESUMES,
  ROLES, SCHOOL, SELF_STUDY, SKILL_GROUPS, byRecent,
} from '../content'

const clean = (s: string) => s.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
const join = (xs: (string | undefined)[] | undefined, sep = '; ') => (xs ?? []).filter(Boolean).map((x) => clean(x!)).join(sep)

export function factSheet(): string {
  const out: string[] = []
  const line = (s = '') => out.push(s)

  line(`# ${PROFILE.fullName}`)
  line(`Based in ${PROFILE.city}. Email ${PROFILE.email}. GitHub ${PROFILE.github.url}. LinkedIn ${PROFILE.linkedin.url}.`)
  line(`CVs on the site: ${RESUMES.map((r) => `${r.id} (${r.label})`).join(', ')}.`)
  line(`Highlights: ${join(HIGHLIGHTS)}.`)

  line()
  line('# Education')
  line(`${DEGREE.award}, ${DEGREE.school}, ${DEGREE.period}. Concentrations: ${DEGREE.concentrations}.`)
  if ('coursework' in DEGREE) line(`Coursework: ${join(DEGREE.coursework as string[], ', ')}.`)
  line(`Used in the degree: ${join(DEGREE.tech, ', ')}.`)
  line(`${SCHOOL.award}, ${SCHOOL.school}, ${SCHOOL.period}. ${SCHOOL.note}.`)

  line()
  line('# Experience (newest first)')
  for (const j of EXPERIENCE_SHOWN) {
    line(`- ${j.role}, ${j.org}${j.detail ? ` (${j.detail})` : ''}, ${j.period}: ${join(j.bullets, ' ')}${'tech' in j && j.tech ? ` Tech: ${join(j.tech, ', ')}.` : ''}`)
  }

  line()
  line('# Projects (newest first)')
  for (const x of [...PROJECTS].sort(byRecent)) {
    const meta = [x.period ?? x.year, x.tag, x.role, x.ongoing ? 'ongoing' : undefined].filter(Boolean).join(', ')
    line(`## ${x.title} (${meta})`)
    line(clean(x.blurb))
    if (x.outcome) line(`Result: ${clean(x.outcome)}.`)
    if (x.awardedBy?.length) line(`Awarded by: ${join(x.awardedBy, ', ')}.`)
    if (x.highlights?.length) line(join(x.highlights, ' '))
    if (x.tech?.length) line(`Tech: ${join(x.tech, ', ')}.`)
    // the build log in brief: its first line under each heading
    for (const e of x.log ?? []) {
      const first = e.body[0]
      if (first) line(`${e.code.replace(/^\d+\s*·\s*/, '')}: ${clean(first)}`)
    }
  }

  line()
  line('# Skills')
  for (const g of SKILL_GROUPS) line(`${g.label}: ${g.items.join(', ')}.`)
  line(`Learnt through self study: ${Object.keys(SELF_STUDY).join(', ')}.`)

  line()
  line('# Certifications')
  // counted per issuer in so many words: left to itself, a model rounds
  // "four certifications, mostly AWS" up to "four AWS certifications"
  const issuers = [...new Set(CERTS.map((c) => c.issuer))]
  line(`${CERTS.length} certifications in total: ${issuers.map((i) => `${CERTS.filter((c) => c.issuer === i).length} from ${i}`).join(', ')}.`)
  for (const c of CERTS) line(`- ${c.name} (${c.issuer}, ${c.date})`)

  line()
  line(CLUBS_IN_VOLUNTEERING.length ? '# Clubs and volunteering' : '# Volunteering')
  for (const c of CLUBS_IN_VOLUNTEERING) line(`- ${c.role}, ${c.org}, ${c.period}: ${join(c.bullets, ' ')}`)
  for (const r of ROLES) line(`- ${r.title}, ${r.org}, ${r.period}: ${clean(r.description)}`)

  line()
  line('# Off the clock')
  line('Drums with friends, trains at the gym, loves his vertical mouse. The home page has a drum machine visitors can play.')

  return out.join('\n')
}
