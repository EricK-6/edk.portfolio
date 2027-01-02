import { useSyncExternalStore } from 'react'
import { DEGREE, EXPERIENCE, PROJECTS, SELF_STUDY } from './content'

// "Where did he use that?" A tech picked on a project's tag or in Skills
// lights every project built with it and fades the rest. One small store,
// because the two sections that set it are siblings on the page.
export interface TechFilter {
  // what the reader picked, as they saw it ("AWS", "Python")
  label: string
  // the tags it stands for on the project cards
  techs: string[]
}

let current: TechFilter | null = null
const listeners = new Set<() => void>()

export function setTechFilter(next: TechFilter | null) {
  current = next
  listeners.forEach((l) => l())
}

export function useTechFilter() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => { listeners.delete(l) }
    },
    () => current,
    () => null
  )
}

// A skill the CV names as one word where the cards name the parts. AWS is
// every service a card lists, and the word itself on a role; C/C++ is the C on
// the embedded cards and the C++ on a role.
const ALIASES: Record<string, string[]> = {
  AWS: ['AWS', 'Lambda', 'DynamoDB', 'S3', 'Bedrock', 'Kinesis', 'Textract', 'Comprehend', 'AWS SAM', 'AWS Amplify'],
  'C/C++': ['C', 'C++', 'Embedded C'],
}

export const techsFor = (name: string) => ALIASES[name] ?? [name]

export const uses = (p: { tech?: string[] }, techs: string[]) => (p.tech ?? []).some((t) => techs.includes(t))

export const projectsUsing = (techs: string[]) => PROJECTS.filter((p) => uses(p, techs))

// Where a skill was used besides a project: the roles, the degree, then self
// study, which has no logo. They are not on this page, so Skills names them in a notice instead of going there.
const PLACES = [
  ...EXPERIENCE.map((j) => ({ id: j.id, name: j.org, detail: j.role, logo: j.image, tech: j.tech })),
  { id: DEGREE.id, name: DEGREE.school, detail: DEGREE.award.split(' · ')[1], logo: DEGREE.logo, tech: DEGREE.tech },
  ...Object.entries(SELF_STUDY).map(([skill, note]) => ({ id: 'self', name: 'Self study', detail: note, logo: undefined, tech: [skill] })),
]
export const placesUsing = (techs: string[]) => PLACES.filter((p) => uses(p, techs))

// A tag only offers to filter when more than one project carries it: picking
// a tag that lights nothing but its own card would be a button that does
// nothing anyone can see.
const counts = new Map<string, number>()
for (const p of PROJECTS) for (const t of p.tech ?? []) counts.set(t, (counts.get(t) ?? 0) + 1)
export const isShared = (tech: string) => (counts.get(tech) ?? 0) > 1

// pick a tech, or put it down if it is already the one picked
export function toggleTech(label: string, techs = techsFor(label)) {
  setTechFilter(current?.label === label ? null : { label, techs })
}
