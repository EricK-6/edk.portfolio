import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Section from './Section'
import Reveal from './Reveal'
import RankFigure from './RankFigure'
import { CERTS, PROJECTS } from '../content'
import { useAucklandTime } from '../useAucklandTime'
import { useOnScreen } from '../useOnScreen'
import type { Robot } from '../about/robot'

// The introduction, set as a spread: a robot that looks back and where he is
// on one side, the story on the other, the proof underneath.
//
// The page arrives here straight out of the ride, the loudest thing on the
// site, and used to drop into a single narrow column of text. The paragraphs
// are the same few (short on purpose: who he is and what he is doing now,
// nothing the proof row already says). What changed is that the section has
// a character, the first paragraph is set as the lede, and the old bullet
// list of highlights became figures that each open the thing they count.

// Placements first, newest first, then the counts. Every figure comes from
// content.ts, so a new certificate or project updates it here too.
const RANKED = PROJECTS.filter((p) => p.rank).sort((a, b) => Number(b.year) - Number(a.year))
const ISSUERS = [...new Set(CERTS.map((c) => c.issuer))].join(' and ')

interface Proof {
  key: string
  figure: string
  award: boolean
  label: string
  note: string
  href: string
}

const PROOF: Proof[] = [
  ...RANKED.map((p) => ({
    key: p.slug,
    figure: p.rank ?? '',
    award: true,
    // the tag reads "3rd Place · ECSE Design Competition 2025": the figure
    // already says the first half, and the year moves under the name so
    // each label holds one line
    label: (p.tag?.split(' · ')[1] ?? p.title).replace(/\s+\d{4}$/, ''),
    note: `${p.title} · ${p.year}`,
    href: `#${p.slug}`,
  })),
  { key: 'certs', figure: String(CERTS.length), award: false, label: 'Certifications', note: ISSUERS, href: '#certifications' },
  { key: 'projects', figure: String(PROJECTS.length), award: false, label: 'Projects', note: 'AI, robotics and cloud', href: '#projects' },
]

// one column per figure from md, however many the content gives
const PROOF_COLUMNS = { '--proof-cols': PROOF.map((p) => (p.award ? '1.15fr' : '1fr')).join(' ') } as CSSProperties

export default function About() {
  const clock = useAucklandTime()

  return (
    // The heading is the greeting, kept from before: the motto is where the
    // ride ends, one scroll up, so this section opens the way a person would.
    <Section id="about">
      <div className="about-spread">
        <Reveal className="about-head">
          <p className="section-kicker">About</p>
          <h2 className="section-title">Hey, I&apos;m Eric.</h2>
        </Reveal>

        {/* A phone gets a small window beside the caption; from md the robot
            has a column of its own. */}
        <Reveal delay={80} className="about-figure">
          <RobotFrame />
          <p className="about-caption">
            <span className="font-medium text-grey-900">Auckland, NZ</span>
            {/* the footer's clock: whether a reply is likely before morning */}
            {clock && (
              <span className="flex items-center gap-2 text-grey-600">
                <span aria-hidden="true" className="h-1.5 w-1.5 flex-none rounded-full bg-accent" />
                <span className="tabular-nums">{clock.text} there now</span>
              </span>
            )}
          </p>
        </Reveal>

        <Reveal delay={140} className="about-body space-y-4 leading-relaxed text-grey-700">
          <p className="text-lg leading-relaxed text-grey-800 sm:text-[1.1875rem]">
            I study Computer Systems Engineering at the University of Auckland,
            and I work across <Bold>AI</Bold>, <Bold>Robotics</Bold> and <Bold>Cloud Computing</Bold>,
            with <Bold>{CERTS.length} certs</Bold> to back it up.
          </p>
          <p>
            I was a research trainee at <Bold>CARES</Bold>, working on robot soccer vision
            and TurtleBot navigation. I also taught robotics at <Bold>ciLab</Bold>, coaching student
            teams for national competitions.
          </p>
          <p>
            I&apos;m currently a <Bold>Data Platform Intern</Bold> at <Bold>Mercury NZ</Bold>, working
            with <Bold>Databricks on AWS</Bold>. Outside of work, I drum with friends and train at the
            gym. Oh, and I love my vertical mouse.
          </p>
          <p>
            If any of this sounds interesting, feel free
            to <a href="#contact" className="whitespace-nowrap font-semibold text-grey-900 underline underline-offset-2 transition-colors hover:text-accent-deep">say hi</a>.
          </p>
        </Reveal>
      </div>

      {/* The proof. Each figure is a way in: the placing opens its project,
          the counts open the shelf they count. */}
      <Reveal delay={200} className="mt-14 border-t border-grey-200 pt-8 sm:mt-16 sm:pt-10">
        <h3 className="sr-only">Highlights</h3>
        <ul style={PROOF_COLUMNS} className="grid grid-cols-2 gap-x-6 gap-y-9 md:gap-x-0 md:[grid-template-columns:var(--proof-cols)]">
          {PROOF.map((p) => (
            <li key={p.key} className="md:border-l md:border-grey-200 md:px-6 md:first:border-l-0 md:first:pl-0">
              <a href={p.href} data-track={`about-${p.key}`} className="proof-link group block rounded-lg">
                <span className="sr-only">{p.figure} </span>
                <RankFigure value={p.figure} size="md" tone={p.award ? 'award' : 'ink'} />
                <span className="mt-4 block text-sm font-medium text-grey-900 transition-colors group-hover:text-accent-deep">
                  {p.label}
                </span>
                <span className="mt-0.5 block text-[13px] text-grey-500">{p.note}</span>
              </a>
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  )
}

// The robot is three.js, which the hero has usually fetched already; it loads
// once its frame is within a screen of being seen. The canvas is made here and
// not by React, so a remount never hands a disposed context to a new robot.
function RobotFrame() {
  const frame = useRef<HTMLButtonElement>(null)
  const robot = useRef<Robot | null>(null)
  const near = useOnScreen(frame, '400px', true)
  const [state, setState] = useState<'waiting' | 'ready' | 'off'>('waiting')

  useEffect(() => {
    const host = frame.current
    if (!near || !host) return
    let dead = false
    const canvas = document.createElement('canvas')
    canvas.className = 'robot-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    host.appendChild(canvas)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    import('../about/robot')
      .then(({ startRobot }) => {
        if (dead) return
        robot.current = startRobot(canvas, { still, onLost: () => setState('off') })
        setState('ready')
      })
      // no WebGL, or the chunk did not arrive: the frame goes, the caption stays
      .catch(() => { if (!dead) setState('off') })
    return () => {
      dead = true
      robot.current?.dispose()
      robot.current = null
      canvas.remove()
    }
  }, [near])

  // nothing to press until the robot is there
  const ready = state === 'ready'
  return (
    <button
      ref={frame}
      type="button"
      data-state={state}
      data-track="about-robot"
      aria-label="Say hi to the robot"
      disabled={!ready}
      aria-hidden={ready ? undefined : true}
      onClick={() => robot.current?.wave()}
      className="robot-frame"
    />
  )
}

function Bold({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-grey-900">{children}</strong>
}
