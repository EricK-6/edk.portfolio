// The chat helper's brain: a small set of rules over content.ts, nothing more.
//
// No language model sits behind it, on purpose. The site is static, so a model
// would need a server holding a key, and every answer would be a stranger's
// paraphrase of the page. This reads the same arrays the sections render, so
// whatever it says is already on the page, it stays right whenever a line in
// content.ts changes, and it costs nothing to run. The price is range: it
// answers questions about Eric and his work, and politely says no to the rest
// (sums, physics homework, the weather), which is the brief anyway.
//
// Order of the checks matters and runs most specific first: small talk, then
// a named thing (a project, a role, a club, a skill), then a kind of thing (AI
// projects, the cloud work), then the broad topics, then a search of all the
// text, and only then "I can't help with that".
//
// Copy rule, as everywhere on the page: no em or en dashes.

import {
  CERTS, CLUBS, CLUBS_IN_EXPERIENCE, CLUBS_IN_VOLUNTEERING, DEGREE, EXPERIENCE, EXPERIENCE_SHOWN, HIGHLIGHTS, PROFILE, PROJECTS, RESUMES, SELF_STUDY,
  ROLES, SCHOOL, SKILL_GROUPS, STACK, byRecent, type Project,
} from '../content'

export interface ChatLink {
  label: string
  href: string
  external?: boolean
}

export type Block = { kind: 'p'; text: string } | { kind: 'list'; items: string[] }

export interface Reply {
  blocks: Block[]
  links?: ChatLink[]
  // suggested next questions, sent as typed when tapped
  chips?: string[]
  // a stable name for what was answered, for the analytics event: never the
  // visitor's own words
  intent: string
}

// What the last answer was about, so "tell me more" and "what went wrong"
// have something to point at.
export type Topic =
  | { kind: 'project'; slug: string }
  | { kind: 'job'; id: string }
  | null

// --- text --------------------------------------------------------------------

const strip = (s: string) => s.replace(/\*\*/g, '')

// lowercase, "&" spelled out, punctuation to spaces; keeps the characters a
// skill name needs (c++, node.js, c/c++) intact inside a word
export function normalise(raw: string) {
  return raw
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9+#./\s-]/g, ' ')
    .replace(/(^|\s)[./-]+|[./-]+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const words = (q: string) => q.split(' ').filter(Boolean)

const has = (q: string, phrase: string) => ` ${q} `.includes(` ${phrase} `)
const hasAny = (q: string, phrases: string[]) => phrases.some((p) => has(q, p))
// a word that starts with one of these stems ("certif" catches certificate,
// certification, certified)
const stem = (q: string, stems: string[]) => words(q).some((w) => stems.some((s) => w.startsWith(s)))

// one typo allowed in a long word: "spotern", "fiveen", "mercurry"
function near(a: string, b: string) {
  if (a === b) return true
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0, j = 0, edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else { i++; j++ }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

function mentions(q: string, aliases: string[]) {
  if (hasAny(q, aliases)) return true
  const ws = words(q)
  return aliases.some((a) => !a.includes(' ') && a.length >= 5 && ws.some((w) => near(w, a)))
}

const list = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

const p = (text: string): Block => ({ kind: 'p', text })
const ul = (items: string[]): Block => ({ kind: 'list', items })

// --- the things it can name --------------------------------------------------

const PROJECT_ALIASES: Record<string, string[]> = {
  'winnie-the-bot': ['winnie', 'winnie the bot', 'interviewer robot', 'companion robot'],
  spottern: ['spottern', 'fraud', 'fraud detection', 'bnz'],
  slotly: ['slotly', 'lab booking', 'booking tool', 'booking system'],
  'sentiment-pulse': ['pulse', 'sentiment', 'sentiment pulse', 'mood tracker'],
  fivean: ['fivean', 'sign language', 'hand sign', 'hand signs'],
  bllame: ['bllame', 'blame', 'code history', 'git history'],
  'vibe-and-stack': ['v and s', 'vibe', 'vibe and stack', 'vibestack', 'tech stack playground'],
  saltlight: ['saltlight', 'salt light', 'lighthouse', 'lighthouse game', '3d game', 'unity game'],
  'personal-portfolio': ['portfolio site', 'portfolio website'],
  'keb-web-design': ['keb web', 'keb website', 'keb web design', 'club website'],
  'smart-energy-monitor': ['energy monitor', 'smart energy', 'power meter', 'energy meter'],
  'flappy-universe': ['flappy', 'flappy bird', 'flappy universe'],
  'roastworks-analytics': ['roastworks', 'roast works', 'coffee'],
  mealhub: ['mealhub', 'meal hub', 'meal planner', 'meals'],
  'embedded-vision-jetbot': ['jetbot', 'jet bot', 'eyed jetbot', 'jetson'],
  'autonomous-pathfinding-bot': ['photontracker', 'photon tracker', 'photon', 'pathfinding', 'bfs'],
}

const JOB_ALIASES: Record<string, string[]> = {
  mercury: ['mercury', 'mercury nz', 'data platform', 'data engineer'],
  cares: ['cares', 'cares lab', 'research trainee', 'robot soccer', 'turtlebot', 'research'],
  cilab: ['cilab', 'ci lab', 'creative imaginary', 'instructor', 'teaching', 'taught', 'teach'],
  twelve: ['twelve', 'twelve restaurant', 'restaurant', 'front of house', 'hospitality', 'waiter'],
}

const CLUB_ALIASES: Record<string, string[]> = {
  web3: ['web3', 'web3uoa', 'web 3', 'blockchain', 'technical team lead', 'team lead', 'tech lead'],
  keb: ['keb', 'korean engineering', 'korean engineering body', 'academic coordinator', 'coordinator', 'founding member', 'cofound', 'cofounded', 'cofounder',
    'co-found', 'co-founded', 'co-founder', 'co found', 'co founded', 'co founder', 'founded', 'founder'],
}

const projectBySlug = (slug: string) => PROJECTS.find((x) => x.slug === slug)

function findProject(q: string): Project | undefined {
  // "keb" alone is the club; "keb website" is the project, so the project is
  // checked first and only on its longer names
  for (const x of PROJECTS) {
    const aliases = [normalise(x.title), x.slug.replace(/-/g, ' '), ...(PROJECT_ALIASES[x.slug] ?? [])]
    if (mentions(q, aliases)) return x
  }
  return undefined
}

const findIn = <T extends { id: string }>(rows: T[], aliases: Record<string, string[]>, q: string) =>
  rows.find((r) => mentions(q, aliases[r.id] ?? [r.id]))

// --- skills ------------------------------------------------------------------

// every skill the page names: the Skills section and the project tags
const SKILL_KEY = (s: string) => s.toLowerCase().replace(/[\s.-]/g, '')

const SKILLS = (() => {
  const seen = new Map<string, string>()
  for (const g of SKILL_GROUPS) for (const s of g.items) seen.set(SKILL_KEY(s), s)
  for (const x of PROJECTS) for (const s of x.tech ?? []) if (!seen.has(SKILL_KEY(s))) seen.set(SKILL_KEY(s), s)
  return seen
})()

// what people type for a skill, to the key the page uses
const SKILL_SYNONYMS: Record<string, string> = {
  reactjs: 'react', postgres: 'postgresql', psql: 'postgresql', linux: 'linux/bash', bash: 'linux/bash', expressjs: 'express', node: 'nodejs',
  csharp: 'c#', dotnet: 'aspnet', unity3d: 'unity', js: 'javascript', ts: 'typescript', 'c++': 'c/c++', cpp: 'c/c++', c: 'c/c++',
  html: 'html/css', css: 'html/css', tailwind: 'tailwindcss', sklearn: 'scikitlearn', pyqt6: 'pyqt',
  threejs: 'threejs', spring: 'springboot', restapi: 'restapis', restful: 'restapis',
  amazonwebservices: 'aws', githubaction: 'githubactions',
  'ci/cd': 'githubactions', cicd: 'githubactions', ci: 'githubactions', k8s: '', tensorflow: 'tensorflowjs',
  tfjs: 'tensorflowjs', altium: 'altiumdesigner', quartus: 'intelquartusprime', ltspice: 'ltspice',
  spice: 'ltspice', avr: 'atmelavr', mips: 'mipsassembly', torch: 'pytorch',
  cv: '', opencv: 'opencv', langchain: 'langchain', llm: '', llms: '',
}

function findSkill(q: string): string | undefined {
  const ws = words(q)
  // longest run of words first, so "github actions" beats "github"
  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i + n <= ws.length; i++) {
      const raw = ws.slice(i, i + n).join('')
      const key = SKILL_KEY(raw)
      const mapped = key in SKILL_SYNONYMS ? SKILL_SYNONYMS[key] : key
      if (!mapped) continue
      // one letter is a skill only when it is the whole question's subject:
      // "does he know c" yes, "plan b" no
      if (mapped === 'c/c++' && key === 'c' && !/\b(know|use|write|code|program|in|with)\s+c\b/.test(q)) continue
      if (key === 'r' && !/\b(know|use|write|code|program|in|with)\s+r\b/.test(q)) continue
      if (SKILLS.has(mapped)) return SKILLS.get(mapped)
    }
  }
  return undefined
}

// a skill the page names one way and the project tags another: "C/C++" in
// Skills is "C" or "Embedded C" on a card, "AWS" is its services
const RELATED: Record<string, string[]> = {
  'c/c++': ['c', 'c++', 'embeddedc'],
  embeddedc: ['c'],
  aws: ['lambda', 'textract', 'bedrock', 'dynamodb', 's3', 'amazonsns', 'awssam', 'kinesis', 'comprehend', 'awsamplify'],
  sql: ['postgresql'],
}

const usesSkill = (x: { tech?: string[] }, skill: string) => {
  const keys = [SKILL_KEY(skill), ...(RELATED[SKILL_KEY(skill)] ?? [])]
  return (x.tech ?? []).some((t) => keys.includes(SKILL_KEY(t)))
}

// --- answers -----------------------------------------------------------------

const GRADUATES = DEGREE.period.replace(/^Expected Graduation\s*/i, '')

const CAPABILITIES = [
  'Eric\'s projects, and how any one of them was built',
  'his work experience, now and before',
  'his skills, or whether he has used a particular tool',
  'his degree, certifications, awards and volunteering',
  'how to reach him, or which CV to read',
]

// whether the site was built with the chat's language model endpoint
// (see src/chat/llm.ts); the helper describes itself truthfully either way
const AI_ON = !!import.meta.env.VITE_CHAT_API

export const START_CHIPS = ['Who is Eric?', 'What has he built?', 'What is he doing now?', 'How do I contact him?']

function greet(): Reply {
  return {
    intent: 'greeting',
    blocks: [p('Kia ora! I can help you find your way around Eric\'s work. What would you like to know?')],
    chips: START_CHIPS,
  }
}

function identity(): Reply {
  return {
    intent: 'identity',
    blocks: [
      p(AI_ON
        ? 'I\'m a small helper built into Eric\'s site. Most answers come straight from these pages, matched in your browser by a tiny language model. When a question needs more, an open model on Cloudflare answers it, reading only what this site says.'
        : 'I\'m a small helper built into Eric\'s site. I answer from what\'s on these pages, matched in your browser by a tiny language model, so what I tell you is what the site already says, just quicker to find.'),
    ],
    chips: ['What can you do?', 'Who is Eric?'],
  }
}

function capabilities(): Reply {
  return {
    intent: 'capabilities',
    blocks: [p('Ask me about:'), ul(CAPABILITIES), p('I keep to Eric and his work, so I\'ll pass on general questions like maths or physics.')],
    chips: START_CHIPS,
  }
}

function decline(kind: 'offtopic' | 'unknown'): Reply {
  return {
    intent: kind,
    blocks: [
      p(kind === 'offtopic'
        ? 'That one is outside what I know. I only answer questions about Eric and his work, from what\'s on this site.'
        : 'I couldn\'t find that on the site. I only know what these pages say about Eric and his work.'),
      p('You could ask about his projects, experience, skills or how to get in touch.'),
    ],
    chips: START_CHIPS,
  }
}

function about(): Reply {
  const now = EXPERIENCE[0]
  return {
    intent: 'about',
    blocks: [
      p(`${PROFILE.fullName} studies ${DEGREE.award.split(' · ')[1]} at the ${DEGREE.school} (graduating ${GRADUATES}), and works across AI, robotics and cloud. He's based in ${PROFILE.city}.`),
      p(`Right now he's a ${now.role} at ${now.org}. A few highlights:`),
      ul(HIGHLIGHTS.slice(0, 4)),
    ],
    links: [{ label: 'About', href: '#about' }],
    chips: ['What has he built?', 'What are his skills?', 'How do I contact him?'],
  }
}

function contact(): Reply {
  return {
    intent: 'contact',
    blocks: [
      p(`The quickest way is email: ${PROFILE.email}. He's also on LinkedIn and GitHub, and the Contact page has a message form.`),
    ],
    links: [
      { label: 'Email', href: `mailto:${PROFILE.email}`, external: true },
      { label: 'LinkedIn', href: PROFILE.linkedin.url, external: true },
      { label: 'GitHub', href: PROFILE.github.url, external: true },
      { label: 'Contact page', href: '#contact' },
    ],
    chips: ['Which CV should I read?'],
  }
}

function availability(): Reply {
  const now = EXPERIENCE[0]
  return {
    intent: 'availability',
    blocks: [
      p('His Contact page says he\'s open to chats and collaborations, and always happy to hear about a professional opportunity.'),
      p(`Right now he's a ${now.role} at ${now.org}, alongside his degree (graduating ${GRADUATES}). The quickest way to ask him is email: ${PROFILE.email}.`),
    ],
    links: [{ label: 'Email', href: `mailto:${PROFILE.email}`, external: true }, { label: 'Contact page', href: '#contact' }],
    chips: ['Which CV should I read?', 'What experience does he have?'],
  }
}

function resumes(): Reply {
  return {
    intent: 'cv',
    blocks: [p('There are two CVs: one for software roles and one for hardware (electrical and electronics) roles. Pick whichever fits the role you have in mind.')],
    links: RESUMES.map((r) => ({ label: `CV · ${r.label}`, href: r.href, external: true })),
    chips: ['How do I contact him?'],
  }
}

function location(): Reply {
  return {
    intent: 'location',
    blocks: [p(`He's based in ${PROFILE.city}, and studies at the ${DEGREE.school}.`)],
    chips: ['How do I contact him?'],
  }
}

function education(q: string): Reply {
  if (hasAny(q, ['high school', 'secondary', 'pinehurst', 'igcse', 'a level', 'a levels', 'ncea', 'cambridge'])) {
    return {
      intent: 'school',
      blocks: [
        p(`Before university he went to ${SCHOOL.school} in ${SCHOOL.city} (${SCHOOL.period}): ${SCHOOL.award}, ${SCHOOL.note}.`),
        p(`Diligence awards in ${list(SCHOOL.diligence.map((d) => `${d.syllabus} ${d.subject}`))}.`),
      ],
      links: [{ label: 'Education', href: '#education' }],
    }
  }
  const grades = hasAny(q, ['gpa', 'grades', 'grade', 'marks', 'transcript', 'gpe'])
  return {
    intent: grades ? 'education-grades' : 'education',
    blocks: [
      ...(grades ? [p('The site doesn\'t list his grades. Here is what it says about his degree:')] : []),
      p(`${DEGREE.award} at the ${DEGREE.school}, graduating ${GRADUATES}. His concentrations are ${DEGREE.concentrations}.`),
      p('Coursework includes:'),
      ul(DEGREE.coursework),
    ],
    links: [{ label: 'Education', href: '#education' }],
    chips: ['What certifications does he have?', 'What has he built?'],
  }
}

function certifications(): Reply {
  return {
    intent: 'certifications',
    blocks: [
      p(`${CERTS.length} certifications:`),
      ul(CERTS.map((c) => `${c.name} (${c.date}): ${c.description}`)),
    ],
    links: [{ label: 'Certifications', href: '#certifications' }],
    chips: ['What cloud projects has he done?'],
  }
}

function experience(): Reply {
  return {
    intent: 'experience',
    blocks: [p('His roles, newest first:'), ul(EXPERIENCE_SHOWN.map((j) => `${j.role}, ${j.org} (${j.period})`))],
    links: [{ label: 'Experience', href: '#experience' }],
    chips: ['What did he do at Mercury?', 'What did he do at CARES?', 'What did he do at ciLab?'],
  }
}

function job(id: string): Reply {
  const j = EXPERIENCE.find((x) => x.id === id)!
  return {
    intent: `job-${j.id}`,
    blocks: [p(`${j.role} at ${j.org}, ${j.period}.`), ul(j.bullets.map(strip))],
    links: [{ label: 'Experience', href: '#experience' }],
    chips: ['What else has he worked on?', 'What are his skills?'],
  }
}

function current(): Reply {
  const j = EXPERIENCE[0]
  return {
    intent: 'current',
    blocks: [p(`He's currently a ${j.role} at ${j.org} (${j.period}), alongside his degree.`), ul(j.bullets.map(strip))],
    links: [{ label: 'Experience', href: '#experience' }],
    chips: ['What did he do before?', 'What has he built?'],
  }
}

function awards(): Reply {
  const won = PROJECTS.filter((x) => x.shelf === 'awarded')
  return {
    intent: 'awards',
    blocks: [
      p('Two competition placements:'),
      ul(won.map((x) => `${x.title}: ${x.tag}`)),
      p(`He also holds ${CERTS.length} certifications, and diligence awards from school.`),
    ],
    links: won.map((x) => ({ label: x.title, href: `#${x.slug}` })),
    chips: won.map((x) => `Tell me about ${x.title}`),
  }
}

function volunteering(): Reply {
  return {
    intent: 'volunteering',
    blocks: [
      // the clubs, while they are listed here rather than in Experience
      ...(CLUBS_IN_VOLUNTEERING.length ? [p('Student clubs:'), ul(CLUBS_IN_VOLUNTEERING.map((c) => `${c.role}, ${c.org} (${c.period})`))] : []),
      p('Competitions he has helped run:'),
      ul([...ROLES].reverse().map((r) => `${r.title}, ${r.org}`)),
      ...(CLUBS_IN_VOLUNTEERING.length ? [] : [p(`His student clubs (${list(CLUBS.map((c) => c.org))}) are listed with his roles in Experience.`)]),
    ],
    links: [{ label: 'Volunteering', href: '#volunteering' }, ...(CLUBS_IN_VOLUNTEERING.length ? [] : [{ label: 'Experience', href: '#experience' }])],
  }
}

function clubs(): Reply {
  return {
    intent: 'clubs',
    blocks: [p('Student clubs, listed with his roles in Experience:'), ul(CLUBS.map((c) => `${c.role}, ${c.org} (${c.period})`))],
    links: [{ label: 'Experience', href: '#experience' }],
    chips: CLUBS.map((c) => `Tell me about ${CLUB_ALIASES[c.id]?.[0] ?? c.org}`),
  }
}

function club(id: string): Reply {
  const c = CLUBS.find((x) => x.id === id)!
  return {
    intent: `club-${c.id}`,
    blocks: [p(`${c.role} at ${c.org}${c.detail ? `, ${c.detail}` : ''} (${c.period}).`), ul(c.bullets.map(strip))],
    links: [CLUBS_IN_EXPERIENCE ? { label: 'Experience', href: '#experience' } : { label: 'Volunteering', href: '#volunteering' }],
  }
}

function spoken(): Reply {
  return { intent: 'spoken', blocks: [p('The site doesn\'t list the languages he speaks. If you mean programming languages, ask me about his skills.')], chips: ['What are his skills?'] }
}

// What he did in a year: the roles that ran through it and the projects
// dated in it. Asked as "what was he doing in 2025", which no other rule
// answers, and which the plain search would send to whichever project
// happens to mention the year.
function year(y: number): Reply {
  const span = (period: string) => {
    const ys = (period.match(/\d{4}/g) ?? []).map(Number)
    const from = ys[0] ?? NaN
    const to = /present/i.test(period) ? Infinity : (ys[ys.length - 1] ?? from)
    return y >= from && y <= to
  }
  const roles = EXPERIENCE_SHOWN.filter((j) => span(j.period)).map((j) => `${j.role}, ${j.org}`)
  const helped = ROLES.filter((r) => span(r.period)).map((r) => `${r.title}, ${r.org}`)
  const built = PROJECTS.filter((x) => span(String(x.period ?? x.year))).sort(byRecent).map((x) => x.title)
  if (!roles.length && !helped.length && !built.length) {
    return { intent: 'year-none', blocks: [p(`The site doesn't list anything for ${y}.`)], chips: ['What experience does he have?', 'What has he built?'] }
  }
  const blocks: Block[] = []
  if (roles.length) blocks.push(p(`Roles in ${y}:`), ul(roles))
  if (helped.length) blocks.push(p('Competitions he helped run:'), ul(helped))
  if (built.length) blocks.push(p(`Projects from ${y}: ${list(built)}.`))
  return { intent: 'year', blocks, links: [{ label: 'Experience', href: '#experience' }, { label: 'Projects', href: '#projects' }] }
}

function hobbies(): Reply {
  return {
    intent: 'hobbies',
    blocks: [p('Off the clock he drums with friends and trains at the gym. And he loves his vertical mouse. The home page even has a drum machine you can play.')],
    links: [{ label: 'Play the drums', href: '#offclock' }],
  }
}

function skills(): Reply {
  return {
    intent: 'skills',
    blocks: [ul(SKILL_GROUPS.map((g) => `${g.label}: ${g.items.join(', ')}`))],
    links: [{ label: 'Skills', href: '#skills' }],
    chips: ['Does he know Python?', 'What AI projects has he done?'],
  }
}

function skill(name: string): Reply {
  const group = SKILL_GROUPS.find((g) => g.items.some((s) => SKILL_KEY(s) === SKILL_KEY(name)))
  const used = PROJECTS.filter((x) => usesSkill(x, name)).sort(byRecent)
  const said = new RegExp(`(^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}([^a-z0-9]|$)`, 'i')
  // Unity Catalog is a Databricks product, not the Unity engine
  const atWork = EXPERIENCE.filter((j) => usesSkill(j, name) || j.bullets.some((b) => said.test(strip(b).replace('Unity Catalog', ''))))
  const blocks: Block[] = [
    p(group ? `Yes, ${name} is in his ${group.label} skills.` : `Yes, he has used ${name} in his projects.`),
  ]
  if (used.length) blocks.push(p(`He used it in ${list(used.map((x) => x.title))}.`))
  if (atWork.length) blocks.push(p(`It also comes up in his work at ${list(atWork.map((j) => j.org))}.`))
  if (usesSkill(DEGREE, name)) blocks.push(p(`He used it in his degree at the ${DEGREE.school}.`))
  if (name in SELF_STUDY) blocks.push(p('He picked it up through self study.'))
  return {
    intent: 'skill',
    blocks,
    links: used.slice(0, 4).map((x) => ({ label: x.title, href: `#${x.slug}` })),
    chips: used.slice(0, 2).map((x) => `Tell me about ${x.title}`),
  }
}

function unknownSkill(name: string): Reply {
  return {
    intent: 'skill-unknown',
    blocks: [p(`${name} isn't listed anywhere on the site, so I can't say he has used it. His full skills list is in the Skills section.`)],
    links: [{ label: 'Skills', href: '#skills' }],
    chips: ['What are his skills?'],
  }
}

function project(x: Project): Reply {
  const when = x.period ?? x.year
  const blocks: Block[] = [p(`${x.title}${x.role ? ` (${x.role})` : ''}, ${when}.${x.shelf === 'awarded' && x.tag ? ` ${x.tag}.` : ''}`)]
  if (x.ongoing) blocks.push(p('It\'s still being built, so there is not much to show yet.'))
  if (x.highlights?.length) blocks.push(ul(x.highlights.map(strip)))
  if (x.tech?.length) blocks.push(p(`Built with ${list(x.tech)}.`))
  const links: ChatLink[] = [
    { label: 'See the card', href: `#${x.slug}` },
    ...x.links.map((l) => ({ label: l.label, href: l.href, external: true })),
  ]
  return {
    intent: `project-${x.slug}`,
    blocks,
    links,
    chips: x.log?.length ? ['How was it built?', 'What went wrong?'] : ['What else has he built?'],
  }
}

// the build log, by the part asked for
type LogPart = 'build' | 'setback' | 'outcome' | 'brief'

const LOG_CHIPS: Record<LogPart, string> = {
  build: 'How was it built?',
  setback: 'What went wrong?',
  outcome: 'What was the outcome?',
  brief: 'Why was it built?',
}

function logPart(q: string): LogPart {
  if (stem(q, ['setback', 'problem', 'challeng', 'wrong', 'difficult', 'hard', 'issue', 'struggl', 'fail', 'mistake', 'lesson', 'learn'])) return 'setback'
  // whole words for the short ones, so "winnie" is not "win"
  if (stem(q, ['outcome', 'result', 'finish', 'final', 'score', 'impact']) || hasAny(q, ['won', 'win', 'wins', 'winning', 'end', 'ended', 'ending', 'in the end'])) return 'outcome'
  if (stem(q, ['brief', 'goal', 'why', 'purpose', 'aim', 'idea', 'motivat'])) return 'brief'
  return 'build'
}

function buildLog(x: Project, q: string): Reply {
  // this site has no log on its card, but the chat can say how it was made
  if (x.slug === 'personal-portfolio') return site()
  const log = x.log ?? []
  if (!log.length) {
    return {
      intent: 'log-none',
      blocks: [p(`${x.title} doesn't have a build log on the site, but its card has the summary.`)],
      links: [{ label: 'See the card', href: `#${x.slug}` }],
    }
  }
  const part = logPart(q)
  const is = (e: (typeof log)[number], code: RegExp) => code.test(e.code)
  let entries =
    part === 'setback' ? log.filter((e) => is(e, /SETBACK|FAILURE/))
    : part === 'outcome' ? log.filter((e) => is(e, /OUTCOME/))
    : part === 'brief' ? log.filter((e) => is(e, /BRIEF/))
    : [...log.filter((e) => is(e, /ARCHITECTURE|BUILD/)), ...log.filter((e) => !is(e, /BRIEF|OUTCOME|SETBACK|FAILURE|ARCHITECTURE|BUILD/))]
  if (!entries.length) entries = log.slice(0, 1)
  // one entry: a build log entry is already a few paragraphs, and a chat
  // bubble is the wrong place to read all of them
  const e = entries[0]
  const label = (e.code.split('·')[1] ?? e.code).trim()
  const blocks: Block[] = [p(`${label[0]}${label.slice(1).toLowerCase()}: ${strip(e.body[0])}`)]
  if (e.flow?.length) blocks.push(ul(e.flow.map((f) => `${f.node}: ${f.does}`)))
  else if (e.body[1]) blocks.push(p(strip(e.body[1])))
  return {
    intent: `log-${part}`,
    blocks,
    links: [{ label: 'Open the build log', href: `#${x.slug}` }],
    chips: (['build', 'setback', 'outcome'] as LogPart[]).filter((k) => k !== part).map((k) => LOG_CHIPS[k]),
  }
}

function projects(): Reply {
  const won = PROJECTS.filter((x) => x.shelf === 'awarded')
  const self = PROJECTS.filter((x) => x.shelf === 'self').sort(byRecent)
  const uni = PROJECTS.filter((x) => x.shelf === 'uni').sort(byRecent)
  return {
    intent: 'projects',
    blocks: [
      p(`${PROJECTS.length} projects in all.`),
      ul([
        `Awarded: ${list(won.map((x) => x.title))}`,
        `Self-initiated: ${list(self.map((x) => x.title))}`,
        `For the degree: ${list(uni.map((x) => x.title))}`,
      ]),
      p('Ask about any of them by name, or by kind, like "AI projects" or "robotics".'),
    ],
    links: [{ label: 'Projects', href: '#projects' }],
    chips: ['Tell me about Spottern!', 'What AI projects has he done?', 'Tell me about bLLaMe'],
  }
}

// --- kinds of work -----------------------------------------------------------

interface Kind {
  id: string
  words: string[]
  label: string
  floor?: number
  pick: (x: Project) => boolean
}

// the group is Data & AI, and a database alone doesn't make a project AI
const AI_TOOLS = new Set([...(SKILL_GROUPS.find((g) => g.id === 'data-ai')?.items ?? []).filter((s) => s !== 'PostgreSQL'), 'Bedrock', 'Comprehend', 'TensorFlow.js'].map(SKILL_KEY))

const KINDS: Kind[] = [
  {
    id: 'ai', label: 'AI and machine learning',
    words: ['ai', 'ml', 'machine learning', 'artificial intelligence', 'llm', 'llms', 'deep learning', 'neural', 'agent', 'agents', 'agentic', 'computer vision', 'vision', 'model', 'models'],
    pick: (x) => x.discipline === 'ml' || x.discipline === 'ai' || (x.tech ?? []).some((t) => AI_TOOLS.has(SKILL_KEY(t))),
  },
  { id: 'robotics', label: 'robotics', floor: 3, words: ['robot', 'robots', 'robotic', 'robotics', 'rover', 'autonomous'], pick: (x) => x.floors.includes(3) },
  { id: 'cloud', label: 'cloud', floor: 5, words: ['cloud', 'aws', 'serverless', 'devops', 'infrastructure'], pick: (x) => x.floors.includes(5) },
  { id: 'firmware', label: 'embedded and firmware', floor: 2, words: ['embedded', 'firmware', 'microcontroller', 'microcontrollers', 'bare metal', 'arduino'], pick: (x) => x.floors.includes(2) },
  { id: 'hardware', label: 'hardware', floor: 0, words: ['hardware', 'electronics', 'electrical', 'pcb', 'circuit', 'circuits', 'analog', 'analogue', 'board'], pick: (x) => x.floors.includes(0) || x.discipline === 'hardware' },
  { id: 'logic', label: 'digital logic', floor: 1, words: ['fpga', 'vhdl', 'logic', 'digital logic', 'gates'], pick: (x) => x.floors.includes(1) },
  {
    id: 'web', label: 'web and frontend', words: ['web', 'website', 'websites', 'frontend', 'front end', 'ui', 'ux', 'interface', 'javascript'],
    pick: (x) => x.discipline === 'frontend' || x.discipline === 'fullstack' || (x.tech ?? []).some((t) => ['react', 'threejs', 'javascript'].includes(SKILL_KEY(t))),
  },
  {
    id: 'backend', label: 'backend', words: ['backend', 'back end', 'server', 'database', 'databases', 'api', 'apis'],
    pick: (x) => x.discipline === 'backend' || x.discipline === 'fullstack' || (x.tech ?? []).some((t) => ['postgresql', 'express', 'fastapi', 'springboot', 'dynamodb'].includes(SKILL_KEY(t))),
  },
  { id: 'fullstack', label: 'full-stack', words: ['full stack', 'fullstack'], pick: (x) => x.discipline === 'fullstack' },
  { id: 'mobile', label: 'mobile', words: ['mobile', 'android', 'phone', 'ios'], pick: (x) => (x.tech ?? []).some((t) => /android/i.test(t)) },
  {
    id: 'data', label: 'data', words: ['data', 'analytics', 'forecasting', 'dashboard', 'dashboards'],
    pick: (x) => (x.tech ?? []).some((t) => ['pandas', 'numpy', 'pyspark', 'databricks', 'kinesis', 'sql', 'matplotlib'].includes(SKILL_KEY(t))) || /analytics|dashboard/i.test(x.title + (x.role ?? '')),
  },
]

function kind(k: Kind): Reply {
  const picked = PROJECTS.filter(k.pick).sort(byRecent)
  const floor = k.floor !== undefined ? STACK.find((f) => f.level === k.floor) : undefined
  if (floor) {
    const lead = picked.find((x) => x.slug === floor.lead)
    if (lead) {
      picked.splice(picked.indexOf(lead), 1)
      picked.unshift(lead)
    }
  }
  const roles = k.floor !== undefined ? EXPERIENCE.filter((j) => j.floor === k.floor) : []
  const blocks: Block[] = []
  if (floor) blocks.push(p(floor.body))
  blocks.push(picked.length
    ? p(`His ${k.label} projects:`)
    : p(`None of his projects is mainly ${k.label} work, but his full list is in Projects.`))
  if (picked.length) blocks.push(ul(picked.map((x) => `${x.title}${x.role ? `: ${x.role}` : ''}`)))
  if (roles.length) blocks.push(p(`At work: ${list(roles.map((j) => `${j.role} at ${j.org}`))}.`))
  return {
    intent: `kind-${k.id}`,
    blocks,
    links: picked.slice(0, 4).map((x) => ({ label: x.title, href: `#${x.slug}` })),
    chips: picked.slice(0, 2).map((x) => `Tell me about ${x.title}`),
  }
}

function physicsAnswer(): Reply {
  return {
    intent: 'physics-eric',
    blocks: [p(`Physics comes up twice on the site: a diligence award in AS Physics at ${SCHOOL.school}, and helping run the New Zealand Physics and Math Competition 2025. For physics questions themselves, I'm not the right helper.`)],
    links: [{ label: 'Education', href: '#education' }],
  }
}

// --- the site itself ---------------------------------------------------------

function site(): Reply {
  return {
    intent: 'site',
    blocks: [p(`This site is React and TypeScript with Tailwind, and the intro ride up the six floors is drawn in Three.js. ${AI_ON
      ? 'The pages are static. The one backend is a small Cloudflare Worker that answers the chat questions these pages can\'t, reading only what the site says.'
      : 'It runs as a static site with no server, which is also why I\'m a set of rules rather than an AI model.'} There's a terminal too (the >_ button in the navbar) and a command menu on Ctrl or Cmd + K. The source is on GitHub.`)],
    links: [{ label: 'Source on GitHub', href: PROFILE.repo, external: true }],
  }
}

// --- the router --------------------------------------------------------------

const GREETINGS = ['hi', 'hii', 'hello', 'hey', 'heya', 'hiya', 'yo', 'sup', 'kia ora', 'gday', 'good morning', 'good afternoon', 'good evening', 'howdy', 'greetings', 'annyeong', 'hey there', 'hi there', 'hello there']
const THANKS = ['thanks', 'thank you', 'thx', 'ty', 'cheers', 'ta', 'appreciate it', 'nice', 'cool', 'great', 'awesome', 'ok', 'okay', 'got it', 'perfect']
const BYES = ['bye', 'goodbye', 'see you', 'see ya', 'later', 'cya', 'ka kite', 'good night']

// whatever is left of the message once the pleasantries are taken off
function withoutPleasantries(q: string) {
  let out = ` ${q} `
  for (const g of [...GREETINGS, 'please', 'pls', 'can you', 'could you', 'tell me', 'i want to know', 'i would like to know', 'id like to know'].sort((a, b) => b.length - a.length)) {
    out = out.split(` ${g} `).join(' ')
  }
  return out.replace(/\s+/g, ' ').trim()
}

const MATH = /(\d\s*[-+*/^x×÷=%]\s*\d)|\b(solve|integral|integrate|derivative|differentiate|equation|calculate|calculus|algebra|sqrt|square root|logarithm|factorial|prime number|times table)\b/
const PHYSICS = /\b(physics|gravity|velocity|acceleration|quantum|newton|relativity|momentum|thermodynamics|electron|photon energy|ohms law|kinetic|friction)\b/
const OFFTOPIC = /\b(weather|news|stock|stocks|bitcoin|crypto price|recipe|joke|poem|story|song|lyrics|translate|capital of|president|prime minister|movie|movies|football|soccer score|homework|essay|write me|write a|code me|debug my|fix my)\b/

const FOLLOW_UP = ['more', 'tell me more', 'go on', 'details', 'more details', 'and', 'how', 'how so', 'explain', 'elaborate', 'continue']

const STRONG_LOG = ['setback', 'problem', 'challeng', 'wrong', 'difficult', 'struggl', 'fail', 'mistake', 'outcome', 'result', 'lesson', 'learn', 'brief', 'goal', 'motivat']
const TECH_Q = /\b(tech|technology|technologies|built with|made with|written in|language|languages|framework|frameworks|what tools|which tools)\b/

const EDU_WORDS = ['student', 'uni', 'university', 'degree', 'school', 'high school', 'education', 'study', 'studies', 'studying', 'major', 'graduate', 'graduation', 'graduating', 'coursework', 'courses', 'course', 'papers', 'gpa', 'grades', 'academic', 'pinehurst', 'igcse', 'bachelor', 'honours', 'qualification', 'qualifications']
const HOBBY_WORDS = ['hobby', 'hobbies', 'free time', 'for fun', 'fun', 'drum', 'drums', 'drumming', 'drummer', 'music', 'instrument', 'instruments', 'play an instrument', 'gym', 'spare time', 'weekend', 'weekends', 'vertical mouse', 'mouse', 'outside of work', 'off the clock', 'interests', 'personal life']
const AWARD_WORDS = ['award', 'awards', 'awarded', 'achievement', 'achievements', 'prize', 'prizes', 'won', 'win', 'wins', 'competition', 'competitions', 'hackathon', 'hackathons', 'placement', 'placed', 'accomplishments']
// "does he know Korean" asks about a language he speaks, not a skill
const HUMAN_LANGUAGES = ['english', 'korean', 'maori', 'te reo', 'chinese', 'mandarin', 'cantonese', 'japanese', 'spanish', 'french', 'german', 'hindi']
// asking what the site itself is or how it was made, not about Eric's projects
const SITE_WORDS = ['this site', 'this website', 'this page', 'the site', 'the website', 'your site', 'your website', 'his site', 'his website',
  'source code', 'open source', 'terminal', 'command menu', 'site built', 'website built', 'site made', 'website made']

const BEST_WORDS = ['best', 'favourite', 'favorite', 'top', 'strongest', 'proudest', 'biggest', 'main', 'most impressive', 'most interesting', 'coolest', 'key', 'notable', 'highlight', 'highlights', 'standout']

const reply = (r: Reply, topic: Topic) => ({ reply: r, topic })

export function respond(raw: string, last: Topic): { reply: Reply; topic: Topic } {
  const q0 = normalise(raw)
  if (!q0) return reply(greet(), last)

  // --- small talk, when that is all the message is
  if (GREETINGS.includes(q0)) return reply(greet(), last)
  if (THANKS.includes(q0) || /^(thanks|thank you|cheers)\b/.test(q0)) {
    return reply({ intent: 'thanks', blocks: [p('Any time! Anything else you\'d like to know about Eric?')], chips: START_CHIPS }, last)
  }
  if (BYES.includes(q0)) {
    return reply({ intent: 'bye', blocks: [p('Thanks for stopping by! If you\'d like to reach Eric, the Contact page is one click away.')], links: [{ label: 'Contact', href: '#contact' }] }, last)
  }

  const q = withoutPleasantries(q0) || q0
  if (GREETINGS.includes(q)) return reply(greet(), last)

  // --- about the helper itself
  if (/\b(who|what) (are|r) (you|u)\b|\bare (you|u) (a |an )?(bot|robot|ai|human|real|person|chatgpt|gpt|claude|llm)\b|\byour name\b|\bwho (made|built|created) you\b|\bhow do you work\b/.test(q0)) {
    return reply(identity(), last)
  }
  if (q === 'help' || /\b(what can (you|u|i)|what do you (do|know)|what (should|can|could) i ask|help me|how does this work|what is this$)\b/.test(q0)) {
    return reply(capabilities(), last)
  }

  // --- named things
  const proj = findProject(q)
  const jobHit = findIn(EXPERIENCE, JOB_ALIASES, q)
  const clubHit = proj ? undefined : findIn(CLUBS, CLUB_ALIASES, q)
  const skillHit = findSkill(q)
  const kindHit = KINDS.find((x) => mentions(q, x.words))
  const aboutEric = /\b(eric|he|his|him|dohyun)\b/.test(q)

  // sums, physics problems and the rest of the world are a no. Physics about
  // Eric (his AS award, the competition he helped run) is answered below.
  if (!proj && !jobHit && MATH.test(q)) return reply(decline('offtopic'), last)
  if (PHYSICS.test(q) && !aboutEric) return reply(decline('offtopic'), last)
  if (OFFTOPIC.test(q) && !proj && !jobHit && !aboutEric) return reply(decline('offtopic'), last)
  if (/\b(speak|speaks|spoken)\b/.test(q)) return reply(spoken(), last)

  if (proj) {
    const topic: Topic = { kind: 'project', slug: proj.slug }
    const card = /\b(what is|whats|tell me about|about)\b/.test(q0)
    // "language" in "sign language" names the project, it does not ask
    // what the project is written in
    const techQ = TECH_Q.test(q.replace(/\bsign language\b/g, ''))
    if (!card && (stem(q, STRONG_LOG) || stem(q, ['build', 'built', 'made', 'log', 'why', 'how']))) {
      if (techQ) return reply({ intent: 'project-tech', blocks: [p(`${proj.title} is built with ${list(proj.tech ?? [])}.`)], links: [{ label: 'See the card', href: `#${proj.slug}` }] }, topic)
      return reply(buildLog(proj, q), topic)
    }
    if (techQ) return reply({ intent: 'project-tech', blocks: [p(`${proj.title} is built with ${list(proj.tech ?? [])}.`)], links: [{ label: 'See the card', href: `#${proj.slug}` }] }, topic)
    return reply(project(proj), topic)
  }
  if (jobHit) return reply(job(jobHit.id), { kind: 'job', id: jobHit.id })
  if (clubHit) return reply(club(clubHit.id), last)

  if (/\bwhy\b/.test(q) && stem(q, ['hire', 'hiring', 'choose', 'pick'])) {
    const r = about()
    return reply({ ...r, intent: 'about', links: [...(r.links ?? []), { label: 'Contact', href: '#contact' }] }, last)
  }

  // --- whether he is open to work, before "hire" sends it to contact
  // "is he available" is about him; "is the code available" is about a thing
  const seeksWork = /\b(open to (work|opportunit\w*|roles?|offers?|new)|looking for (a |an |new )?(job|jobs|work|role|roles|internship|internships|position|positions|opportunit\w*)|seeking|job hunting|on the market)\b/.test(q)
  const free = /\b(available|availability)\b/.test(q) && aboutEric
    && !stem(q, ['code', 'source', 'demo', 'repo', 'link', 'cv', 'resume', 'report', 'pdf', 'site', 'website', 'online', 'download'])
  if (seeksWork || free) return reply(availability(), last)

  // --- ways to reach him, which beat everything general
  if (stem(q, ['contact', 'email', 'mail', 'reach', 'linkedin', 'hire', 'hiring', 'touch']) || hasAny(q, ['get in touch', 'phone number', 'message him', 'his github', 'github profile'])) {
    return reply(contact(), last)
  }
  if (stem(q, ['cv', 'resume', 'résumé']) || has(q, 'curriculum vitae')) return reply(resumes(), last)
  if (hasAny(q, SITE_WORDS) && !hasAny(q, ['on this site', 'on the site', 'on this website', 'on the website'])) return reply(site(), last)

  // --- follow-ups on what was just shown
  const lastProject = last?.kind === 'project' ? projectBySlug(last.slug) : undefined
  const pointsBack = /\b(it|that|this|the project|that project|this project)\b/.test(q)
  if (lastProject && !stem(q, ['project'])) {
    if (FOLLOW_UP.includes(q) || stem(q, STRONG_LOG) || (pointsBack && stem(q, ['build', 'built', 'made', 'log', 'work', 'why', 'how']))) {
      if (pointsBack && TECH_Q.test(q)) return reply({ intent: 'project-tech', blocks: [p(`${lastProject.title} is built with ${list(lastProject.tech ?? [])}.`)] }, last)
      return reply(buildLog(lastProject, q), last)
    }
    if (pointsBack && TECH_Q.test(q)) {
      return reply({ intent: 'project-tech', blocks: [p(`${lastProject.title} is built with ${list(lastProject.tech ?? [])}.`)] }, last)
    }
    if (pointsBack && stem(q, ['demo', 'link', 'repo', 'github', 'code', 'source', 'try'])) {
      const links = lastProject.links.map((l) => ({ label: l.label, href: l.href, external: true }))
      return reply({
        intent: 'project-links',
        blocks: [p(links.length ? `Here's where to find ${lastProject.title}:` : `${lastProject.title} has no public demo or repo, but its card has the details.`)],
        links: links.length ? links : [{ label: 'See the card', href: `#${lastProject.slug}` }],
      }, last)
    }
  }
  if (last?.kind === 'job' && FOLLOW_UP.includes(q)) {
    const j = EXPERIENCE.find((x) => x.id === last.id)!
    return reply({
      intent: 'job-more',
      blocks: [p(`That's everything the site says about his time at ${j.org}. For more, his CV has the same role, or you could ask him directly.`)],
      links: [{ label: 'Experience', href: '#experience' }, { label: 'Contact', href: '#contact' }],
      chips: ['What else has he worked on?', 'Which CV should I read?'],
    }, last)
  }

  // --- certifications by any name
  if (stem(q, ['certif', 'cert', 'badge', 'credential']) || hasAny(q, ['solutions architect', 'cloud practitioner', 'ai practitioner', 'terraform associate'])) {
    return reply(certifications(), last)
  }

  // --- what kind of work: "AI projects", "python projects", "his best work"
  const wantsProjects = stem(q, ['project', 'built', 'build', 'made', 'portfolio', 'created', 'shipped']) || hasAny(q, ['work on', 'worked on', 'working on'])
  if (wantsProjects && hasAny(q, BEST_WORDS)) {
    const lead = ['spottern', 'winnie-the-bot', 'bllame'].map(projectBySlug).filter(Boolean) as Project[]
    return reply({
      intent: 'projects-best',
      blocks: [p('The site leads with his two award winners, then his newest self-initiated work:'), ul(lead.map((x) => `${x.title}: ${x.shelf === 'awarded' ? x.tag : x.role}`))],
      links: lead.map((x) => ({ label: x.title, href: `#${x.slug}` })),
      chips: lead.map((x) => `Tell me about ${x.title}`),
    }, last)
  }
  if (wantsProjects && kindHit) return reply(kind(kindHit), last)

  // --- skills
  if (stem(q, ['skill'])) {
    if (kindHit?.id === 'ai') {
      const g = SKILL_GROUPS.find((x) => x.id === 'data-ai')!
      return reply({ intent: 'skills-ai', blocks: [p(`${g.label}: ${g.items.join(', ')}.`)], links: [{ label: 'Skills', href: '#skills' }], chips: ['What AI projects has he done?'] }, last)
    }
    return reply(skills(), last)
  }
  if (skillHit) return reply(skill(skillHit), last)

  // "does he know Rust", for a skill the page never names
  const askedSkill = q.match(/\b(?:know|knows|use|used|uses|using|familiar with|experience (?:with|in)|worked with|work with|skilled in|proficient in|good at|code in|program in)\s+([a-z0-9+#.]+(?:\s[a-z0-9+#.]+)?)\s*$/)
  if (askedSkill && hasAny(askedSkill[1], HUMAN_LANGUAGES)) return reply(spoken(), last)
  if (askedSkill && !kindHit && !/^(it|that|this|him|them|the|a|an|any|anything|what|which)\b/.test(askedSkill[1])) {
    const name = askedSkill[1].replace(/\b\w/g, (c) => c.toUpperCase())
    return reply(unknownSkill(name), last)
  }
  if (stem(q, ['stack', 'technolog', 'toolkit', 'tools', 'languages', 'framework', 'proficien', 'expertise', 'tech'])) return reply(skills(), last)

  // --- the broad topics
  if (/\b(now|currently|current|these days|at the moment|right now|present|today)\b/.test(q) && stem(q, ['work', 'job', 'doing', 'role', 'position', 'intern', 'employ'])) {
    return reply(current(), { kind: 'job', id: EXPERIENCE[0].id })
  }
  if (PHYSICS.test(q)) return reply(physicsAnswer(), last)
  const helpedRun = stem(q, ['volunteer', 'staff', 'organis', 'organiz', 'logistic']) || hasAny(q, ['help run', 'helped run', 'helping run', 'help out', 'helped out', 'help with', 'helped with'])
  if (helpedRun) return reply(volunteering(), last)
  if (hasAny(q, AWARD_WORDS)) return reply(awards(), last)
  // while the clubs are in Experience, a question about clubs is answered
  // with them, not with the competitions Volunteering has left
  if (CLUBS_IN_EXPERIENCE && stem(q, ['club', 'leader', 'executive', 'society'])) return reply(clubs(), last)
  if (stem(q, ['volunteer', 'club', 'leadership', 'community', 'society', 'olympiad', 'nzro', 'nzpmc', 'ieee', 'wro', 'executive'])) {
    return reply(volunteering(), last)
  }
  if (hasAny(q, HOBBY_WORDS)) return reply(hobbies(), last)
  if (hasAny(q, EDU_WORDS)) return reply(education(q), last)
  // "where has he worked" asks about work, not where he lives
  const aboutWork = stem(q, ['experience', 'job', 'work', 'career', 'intern', 'employ', 'role', 'position', 'company', 'companies'])
  if (/\b(where|located|location|based|lives|live in|city|country|hometown)\b/.test(q) && !wantsProjects && !aboutWork) return reply(location(), last)
  // "robotics work", "cloud experience": the kind answer names the roles too
  if (kindHit) return reply(kind(kindHit), last)
  if (!wantsProjects && aboutWork) {
    return reply(experience(), last)
  }
  if (wantsProjects) return reply(projects(), last)

  if (/\b(who is|whos|tell me about|about|introduce|summary|summarise|summarize|background|overview|bio)\b/.test(q) && /\b(eric|him|he|dohyun|kim|yourself|you|this person|the owner)\b/.test(q)) {
    return reply(about(), last)
  }
  if (/^(eric|eric kim|dohyun|dohyun kim|about|about him|about eric|who|who is he)$/.test(q)) return reply(about(), last)
  if (/^what (does|do) (he|eric|eric kim|dohyun) do$/.test(q)) return reply(about(), last)

  // "what was he doing in 2025"
  const askedYear = q.match(/\b(20\d\d)\b/)
  if (askedYear) return reply(year(Number(askedYear[1])), last)

  // --- last try: the words of every project and role
  const hit = search(q)
  if (hit) {
    return hit.kind === 'project'
      ? reply(project(projectBySlug(hit.id)!), { kind: 'project', slug: hit.id })
      : reply(job(hit.id), { kind: 'job', id: hit.id })
  }

  return reply(decline(OFFTOPIC.test(q) || MATH.test(q) ? 'offtopic' : 'unknown'), last)
}

// --- a plain search, as a last resort ----------------------------------------

const STOP = new Set(('a an the and or of to in on for with at by from is are was were be been it its this that these those he his him eric '
  + 'what which who whom how why when where does did do has have had can could would should about tell me any some there their they '
  + 'i you your my me we our us project projects work worked thing things use used using make made build built').split(' '))

interface Doc { kind: 'project' | 'job'; id: string; text: string }

const DOCS: Doc[] = [
  ...PROJECTS.map((x) => ({
    kind: 'project' as const,
    id: x.slug,
    text: normalise([x.title, x.blurb, x.role ?? '', x.tag ?? '', ...(x.highlights ?? []), ...(x.tech ?? []), ...(x.log ?? []).flatMap((e) => e.body)].map(strip).join(' ')),
  })),
  ...EXPERIENCE.map((j) => ({ kind: 'job' as const, id: j.id, text: normalise([j.role, j.org, j.detail ?? '', ...j.bullets].map(strip).join(' ')) })),
]

function search(q: string): Doc | undefined {
  const terms = words(q).filter((w) => w.length > 2 && !STOP.has(w))
  if (!terms.length) return undefined
  const found = (d: Doc, t: string) => ` ${d.text} `.includes(` ${t}`)
  // how many documents each term turns up in, counted once per term rather
  // than once per term per document
  const rare = new Map(terms.map((t) => [t, DOCS.filter((o) => found(o, t)).length <= 2]))
  let best: Doc | undefined
  let bestScore = 0
  for (const d of DOCS) {
    let score = 0
    for (const t of terms) {
      if (!found(d, t)) continue
      score += rare.get(t) ? 2 : t.length > 5 ? 1.5 : 1
    }
    if (score > bestScore) { best = d; bestScore = score }
  }
  // one short common word is not enough to send someone to a project
  return bestScore >= Math.min(3, terms.length + 1) ? best : undefined
}

export const WELCOME: Reply = {
  intent: 'welcome',
  blocks: [p('I can tell you about Eric\'s projects, experience and skills, or how to get in touch.')],
  chips: START_CHIPS,
}

// --- for the in-browser matcher and the language model -----------------------

// Example questions, each paired with a question the rules above already
// answer. The browser embeds the examples once; a question the rules miss is
// embedded too and sent on as the `ask` of its nearest example. The `text` is
// written as people say it, the `ask` as the rules read it.
export interface Example { text: string; ask: string }

export const EXAMPLES: Example[] = [
  { text: 'Who is Eric? Introduce him, his background and story', ask: 'Who is Eric?' },
  { text: 'Tell me about yourself, give me a summary of this person', ask: 'Who is Eric?' },
  { text: 'What has he built? Show me his portfolio and side projects', ask: 'What has he built?' },
  { text: 'What is he working on at the moment? His current job right now', ask: 'What is he doing now?' },
  { text: 'What jobs and internships has he had? Work history and employment', ask: 'What experience does he have?' },
  { text: 'How can I get in touch? Reach out, hire him, send an email or message', ask: 'How do I contact him?' },
  { text: 'Can I see his resume? Download the CV', ask: 'Which CV should I read?' },
  { text: 'What are his skills? Tech stack, programming languages and tools he knows', ask: 'What are his skills?' },
  { text: 'Where did he study? University, degree, major and graduation', ask: 'Where does he study?' },
  { text: 'Which high school did he go to?', ask: 'What high school did he go to?' },
  { text: 'What certifications does he hold? AWS and Terraform certificates', ask: 'What certifications does he have?' },
  { text: 'Has he won anything? Awards, prizes, competitions and hackathons', ask: 'What awards has he won?' },
  { text: 'Volunteering, clubs, leadership and community involvement', ask: 'What volunteering has he done?' },
  { text: 'What does he do for fun? Hobbies and interests outside of work', ask: 'What are his hobbies?' },
  { text: 'Where does he live? Which city and country is he based in', ask: 'Where is he based?' },
  { text: 'What is his most impressive project? His best or proudest work', ask: 'What is his best project?' },
  { text: 'How was this website made? What is this site built with', ask: 'How was this site built?' },
  ...KINDS.map((k) => ({ text: `Has he done any ${k.label} projects? Work involving ${k.words.slice(0, 4).join(', ')}`, ask: `${k.label} projects` })),
  ...PROJECTS.map((x) => ({
    text: strip(`${x.title}: ${x.blurb}. ${x.role ?? ''}. Built with ${(x.tech ?? []).slice(0, 5).join(', ')}`),
    ask: `Tell me about ${x.title}`,
  })),
  ...EXPERIENCE.map((j) => ({ text: strip(`${j.role} at ${j.org}. ${j.bullets[0] ?? ''}`).slice(0, 220), ask: `Tell me about his ${JOB_ALIASES[j.id]?.[0] ?? j.org} role` })),
  ...CLUBS.map((c) => ({ text: strip(`${c.role} at ${c.org}. ${c.bullets[0] ?? ''}`).slice(0, 220), ask: `Tell me about ${CLUB_ALIASES[c.id]?.[0] ?? c.org}` })),
]

// Links for a free-text answer: the projects it names, then contact when it
// sends the reader to email. Exact names only, so a passing word never links.
export function linksFor(text: string): ChatLink[] {
  const q = normalise(text)
  const links: ChatLink[] = []
  for (const x of PROJECTS) {
    const aliases = [normalise(x.title), ...(PROJECT_ALIASES[x.slug] ?? []).filter((a) => a.length >= 5)]
    if (hasAny(q, aliases)) links.push({ label: x.title, href: `#${x.slug}` })
  }
  if (q.includes(normalise(PROFILE.email)) || has(q, 'email')) links.push({ label: 'Contact', href: '#contact' })
  return links.slice(0, 3)
}
