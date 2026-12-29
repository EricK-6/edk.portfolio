import Section from './Section'
import Reveal from './Reveal'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { PROFILE } from '../content'
import { track } from '../analytics'

const EMAIL = PROFILE.email
const FORMSPREE_ENDPOINT = 'https://formspree.io/f/mvzdebnb'

type FormErrors = Partial<Record<'name' | 'email' | 'message', string>>
type Status = 'idle' | 'sending' | 'success' | 'error'

function isValidEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}

export default function Contact() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [gotcha, setGotcha] = useState('') // honeypot: humans never see it, bots fill it
  const [errors, setErrors] = useState<FormErrors>({})
  const [status, setStatus] = useState<Status>('idle')

  const validate = (): FormErrors => {
    const e: FormErrors = {}
    if (!name.trim()) e.name = 'Name is required'
    if (!email.trim()) e.email = 'Email is required'
    else if (!isValidEmail(email)) e.email = 'Enter a valid email address'
    if (!message.trim()) e.message = 'Message is required'
    return e
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const errs = validate()
    const [firstBad] = Object.keys(errs)
    if (firstBad) {
      setErrors(errs)
      // to the first field that needs fixing
      e.currentTarget.querySelector<HTMLElement>(`[name="${firstBad}"]`)?.focus()
      return
    }
    setErrors({})
    setStatus('sending')
    try {
      const res = await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name, email, subject, message, _gotcha: gotcha }),
      })
      if (res.ok) {
        setStatus('success')
        track('contact-form-sent')
        setName(''); setEmail(''); setSubject(''); setMessage('')
      } else {
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
  }

  return (
    // A split from lg: who to talk to and how on the left, the form on the
    // right. It used to be one centred stack (a status pill, the heading, a
    // row of chips, then the form), which put the quickest way to reach him,
    // the email, in a pill among pills, and made a visitor scroll past
    // everything to start typing.
    <Section id="contact" wide>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] lg:gap-16">
        <Reveal className="min-w-0 lg:pt-2">
          <h2 className="section-title">Let&apos;s talk</h2>
          <p className="section-subtitle">
            A professional opportunity, a collaboration or just a conversation: I&apos;m always open to
            hearing from good people.
          </p>
          {/* the status, as a line rather than a pill: a dot the colour of
              "open", and the words in the body's grey */}
          <p className="mt-6 flex items-center gap-2.5 text-sm text-grey-700">
            <span aria-hidden="true" className="h-2 w-2 flex-none rounded-full bg-emerald-600" />
            Open to chats and collaborations
          </p>

          {/* the direct ways in, as a contact card: one row each, the whole
              row the target */}
          <ul className="mt-8 border-t border-grey-200" aria-label="Reach me directly">
            <li><CopyEmail /></li>
            <li>
              <ChannelLink href={PROFILE.linkedin.url} name="LinkedIn" value={PROFILE.linkedin.handle} event="link-linkedin" icon={<LinkedInIcon />} />
            </li>
            <li>
              <ChannelLink href={PROFILE.github.url} name="GitHub" value={PROFILE.github.handle} event="link-github" icon={<GitHubIcon />} />
            </li>
          </ul>
        </Reveal>

        <div className="min-w-0">
        <Reveal as="form" delay={120} className="card space-y-4 block" onSubmit={handleSubmit} noValidate>
          {status === 'success' && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
              Message sent. I'll be in touch soon.
            </div>
          )}
          {status === 'error' && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
              Something went wrong. Try emailing me directly.
            </div>
          )}

          {/* spam trap: hidden from people (and screen readers), Formspree
              silently drops any submission where it's filled in. The attribute,
              not the class: space-y skips a [hidden] child, so the first field
              gets no stray gap above it */}
          <div hidden>
            <input
              type="text"
              name="_gotcha"
              tabIndex={-1}
              autoComplete="off"
              value={gotcha}
              onChange={(e) => setGotcha(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" error={errors.name}>
              <input
                type="text"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => { setName(e.target.value); setErrors((p) => ({ ...p, name: '' })) }}
                aria-invalid={errors.name ? true : undefined}
                className={inputClass(errors.name)}
                placeholder="Jane Streeter"
              />
            </Field>
            <Field label="Your email" error={errors.email}>
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setErrors((p) => ({ ...p, email: '' })) }}
                aria-invalid={errors.email ? true : undefined}
                className={inputClass(errors.email)}
                placeholder="jane@example.com"
              />
            </Field>
          </div>
          <Field label="Subject">
            <input
              type="text"
              name="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={inputClass()}
              placeholder="I'm here for ..."
            />
          </Field>
          <Field label="Message" error={errors.message}>
            <textarea
              name="message"
              value={message}
              onChange={(e) => { setMessage(e.target.value); setErrors((p) => ({ ...p, message: '' })) }}
              rows={5}
              aria-invalid={errors.message ? true : undefined}
              className={`${inputClass(errors.message)} resize-y min-h-[120px]`}
              placeholder="Hi Eric, This is ..."
            />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={status === 'sending'} className="btn-primary disabled:opacity-60">
              {status === 'sending' ? 'Sending…' : 'Send message'}
            </button>
            <a href={`mailto:${EMAIL}`} className="btn-secondary" data-track="link-email">Just email me directly</a>
          </div>

          <DeliveryTrace status={status} />
        </Reveal>

        {/* always-mounted live region (out of the form's space-y flow) so
            screen readers announce the submit outcome */}
        <p role="status" aria-live="polite" className="sr-only">
          {status === 'success' && "Message sent. I'll be in touch soon."}
          {status === 'error' && 'Something went wrong. Try emailing me directly.'}
          {status === 'sending' && 'Sending message…'}
        </p>
        </div>
      </div>
    </Section>
  )
}

// The message's journey, drawn: from a chip (you) to a cloud (my inbox), the
// same two ends as the motto in About. Idle it is a quiet wire; while the
// message is on its way a packet runs along it; once delivered the wire fills
// in the accent and the cloud lights; if it fails the wire breaks. Decorative
// only: the live region below the form is what a screen reader hears.
const TRACE_CAPTION: Record<Status, string> = {
  idle: 'ready when you are',
  sending: 'sending…',
  success: 'delivered · 200 OK',
  error: "didn't get through",
}

function DeliveryTrace({ status }: { status: Status }) {
  const done = status === 'success'
  const failed = status === 'error'
  return (
    <div aria-hidden="true" className="border-t border-grey-200 pt-4">
      <div className="flex items-center gap-3 text-grey-400">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
          <rect x="5" y="5" width="14" height="14" rx="2" />
          <rect x="9.5" y="9.5" width="5" height="5" />
          <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
        </svg>

        <span className="relative h-4 flex-1">
          {/* the wire: dashed and grey until delivered, broken when it fails */}
          <span
            className={`absolute inset-x-0 top-1/2 h-px -translate-y-1/2 transition-colors duration-500 ${
              done ? 'bg-accent' : failed ? 'border-t border-dashed border-red-300 bg-transparent' : 'bg-grey-300'
            }`}
          />
          {status === 'sending' && (
            <span className="absolute top-1/2 h-2 w-2 -translate-y-1/2 animate-[packet_1.1s_ease-in-out_infinite] rounded-full bg-accent motion-reduce:left-1/2 motion-reduce:animate-none" />
          )}
        </span>

        <svg
          width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
          className={`flex-none transition-colors duration-500 ${done ? 'text-accent' : ''}`}
        >
          <path d="M17.5 18.5H8.5a5.5 5.5 0 1 1 5.28-7h3.72a3.5 3.5 0 1 1 0 7Z" />
        </svg>
      </div>
      <p className={`mt-2 text-center text-xs transition-colors ${done ? 'text-accent-deep' : failed ? 'text-red-700' : 'text-grey-500'}`}>
        {TRACE_CAPTION[status]}
      </p>
    </div>
  )
}

// `field` is the touch hook: on a coarse pointer index.css gives these 16px
// type (or iOS zooms the page on focus) and a 44px minimum height. scroll-mt
// is the label's room: focus scrolls to the field, and stopped at its edge
// with the label under the navbar.
const inputClass = (error?: string) =>
  `field scroll-mt-10 w-full rounded-lg border px-3 py-2 text-sm placeholder:text-grey-400 focus:outline-none focus:ring-2 transition
   bg-grey-50 text-grey-900
   ${error
     ? 'border-red-400 focus:border-red-400 focus:ring-red-400/20'
     : 'border-grey-300 focus:border-accent focus:ring-accent/20'
   }`

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-grey-700">
        {label}
      </span>
      {children}
      {/* an alert, so it is read out even when focus was already here */}
      {error && <p role="alert" className="mt-1.5 text-[13px] text-red-700">{error}</p>}
    </label>
  )
}

// The address as a pill that copies itself.
//
// What most visitors do with an address is paste it somewhere: into a mail
// client they actually use, a message, a form. A mailto: link opens whichever
// app the machine thinks is the default, which on many laptops is one nobody
// has set up. So pressing it copies, says so, and "Just email me directly"
// below it is the mail-client route. If the clipboard is blocked, it falls
// back to mailto: rather than doing nothing.
//
// Both actions sit in the same grid cell, so swapping "Copy" for "Copied"
// never changes the action's width and the address beside it stays put.
function CopyEmail() {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL)
    } catch {
      window.location.href = `mailto:${EMAIL}`
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        data-track="copy-email"
        className={CHANNEL_ROW}
      >
        <ChannelBody
          icon={<MailIcon />}
          name="Email"
          value={EMAIL}
          action={
            <span className="grid">
              <span className={`col-start-1 row-start-1 text-right ${copied ? 'invisible' : ''}`}>Copy</span>
              <span aria-hidden="true" className={`col-start-1 row-start-1 flex items-center gap-1.5 text-accent-deep ${copied ? '' : 'invisible'}`}>
                <CheckIcon />
                Copied
              </span>
            </span>
          }
        />
      </button>
      <span role="status" aria-live="polite" className="sr-only">{copied ? 'Email address copied' : ''}</span>
    </>
  )
}

function CheckIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

// compact pill links for the direct contact channels: icon + address / id
// One row of the contact card: the service's mark in a quiet tile, its name
// over the handle, and what pressing it does on the right.
const CHANNEL_ROW =
  'tap-44 group flex w-full items-center gap-3.5 border-b border-grey-200 py-3.5 text-left focus-visible:outline-offset-4'

function ChannelBody({ icon, name, value, action }: { icon: ReactNode; name: string; value: string; action: ReactNode }) {
  return (
    <>
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-grey-200 bg-white text-grey-600 transition-colors group-hover:border-accent/40 group-hover:text-accent-deep">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-grey-900 transition-colors group-hover:text-accent-deep">{name}</span>
        <span className="block truncate text-[13px] text-grey-500">{value}</span>
      </span>
      <span className="flex flex-none items-center text-xs font-medium text-grey-500 transition-colors group-hover:text-grey-800">
        {action}
      </span>
    </>
  )
}

function ChannelLink({ href, name, value, event, icon }: { href: string; name: string; value: string; event: string; icon: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      data-track={event}
      className={CHANNEL_ROW}
    >
      <ChannelBody icon={icon} name={name} value={value} action={<><OpenIcon /><span className="sr-only">opens in a new tab</span></>} />
    </a>
  )
}

function OpenIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  )
}

function MailIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 6L2 7" />
    </svg>
  )
}

function LinkedInIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.05-1.86-3.05-1.86 0-2.15 1.45-2.15 2.95v5.67H9.32V9h3.42v1.56h.05a3.75 3.75 0 0 1 3.38-1.86c3.61 0 4.28 2.38 4.28 5.47v6.28zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.55V9h3.57v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45C23.2 24 24 23.23 24 22.28V1.72C24 .77 23.2 0 22.22 0z" />
    </svg>
  )
}

function GitHubIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56 0-.27-.01-1-.02-1.96-3.2.7-3.88-1.54-3.88-1.54-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.77 1.05.77 2.11 0 1.52-.01 2.75-.01 3.12 0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5z" />
    </svg>
  )
}
