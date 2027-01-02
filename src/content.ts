// Everything the site says about me, in one place.
//
// Each section used to keep its own copy of its data, and so did the terminal
// and the command palette — so they drifted. The terminal's skills list was
// missing Docker, Terraform, ROS and Spring Boot months after the Skills
// section gained them, and About's "4 certifications" and "8 projects" were
// typed in by hand. Now the sections, the terminal, the palette and the counts
// all read from here: edit a line once and every place that shows it agrees.

// --- me ----------------------------------------------------------------------

export const PROFILE = {
  name: 'Eric Kim',
  fullName: 'Dohyun (Eric) Kim',
  // assembled at runtime so the address never sits whole in the bundle,
  // which is the text most harvesters grep
  email: ['dohyunkim290106', 'gmail.com'].join('@'),
  github: { handle: 'EricK-6', url: 'https://github.com/EricK-6' },
  linkedin: { handle: 'erick06', url: 'https://www.linkedin.com/in/erick06/' },
  // the source of this site, which the footer's "last updated" links to
  repo: 'https://github.com/EricK-6/edk.portfolio',
  city: 'Auckland, NZ',  timeZone: 'Pacific/Auckland',
}

// The two résumés. `aliases` are the words people type for each one, in the
// terminal and in a guessed URL like /cv/hardware.
export const RESUMES = [
  { id: 'software', label: 'SW role', href: './CV_SWE.pdf', aliases: ['software', 'swe', 'sw', 'soft'] },
  { id: 'hardware', label: 'HW role', href: './CV_EEE.pdf', aliases: ['hardware', 'eee', 'hw', 'electrical', 'electronics'] },
] as const

export type ResumeId = (typeof RESUMES)[number]['id']

// --- intro -------------------------------------------------------------------

// The rotating end of "Kia ora, I build …". Each one is a project further down
// the page, said the way you would say it out loud. The "a" lives in Hero.tsx,
// so every phrase here must start with a consonant sound.
export const HERO_PHRASES = [
  'solution that quietly helps people',
  // the nine I lead with, in the order I would tell them: Winnie, Spottern,
  // PULSE, Fivean, bLLaMe, KEB, SLOTLY, V&S, Saltlight. Then the degree work by discipline, as the cards are laid out:
  // software, firmware, hardware, newest first within each.
  // Plain words on purpose: the card blurbs carry the jargon, these should not.
  'robot that looks you in the eye',
  'tool that spots fraud and shows why',
  'mood tracker for what people post',
  'translator from hand signs to speech',
  'helper that explains why code changed',
  'website a whole club runs on',
  'lab booking tool that refuses clashes',
  'map for choosing what an app is built with',
  'game where you keep a lighthouse lit',
  'phone app that plans your meals',
  'forecasting app for the quarter ahead',
  'tiny car that sees the road',
  'Flappy Bird on a chip',
  'rover that plans its own route',
  'meter that tracks your power use',
]

// --- projects ----------------------------------------------------------------

// A build log is the case study behind a project, opened from its card.
// Entries read top to bottom: BRIEF, then whatever the story needs, then
// OUTCOME. `flow` draws a pipeline as a numbered list of stages above the
// entry's text: what each service is, then the one thing it does there.
//
// Copy rule for everything shown on the page: no em or en dashes. Colons,
// commas and full stops do that job, the same as on the CV.
export interface BuildLogEntry {
  code: string
  flow?: { node: string; does: string }[]
  body: string[]
}

export interface ProjectLink {
  label: string
  href: string
}

// A file that backs a project up. A PDF opens in a new tab from `href`; a set
// of `images` opens together in one viewer on the page instead.
export interface ProjectDocument {
  label: string
  href?: string
  images?: string[]
}

// Which shelf a project sits on, which is also how big it is drawn.
//
//   awarded  a competition placement: a full-width row, the clip big enough to read
//   self     taken on outside any course: half-width, because the choosing is the point
//   uni      built for the degree: a third-width card in its discipline's column
export type Shelf = 'awarded' | 'self' | 'uni'

// What kind of work a project is. On the degree shelf it is the column a card
// sits in (software, firmware, hardware); on the self-initiated shelf it is
// the label over the card (see KINDS in Projects).
export type Discipline = 'software' | 'firmware' | 'hardware' | 'backend' | 'fullstack' | 'frontend' | 'ml' | 'ai' | 'game'

export interface Project {
  title: string
  // the anchor (erickk.cloud/#spottern), the terminal's directory name and
  // the analytics event suffix: lowercase, hyphenated, never renamed lightly
  slug: string
  // one line in the terminal's voice, for `ls -l` and search results
  blurb: string
  tag?: string
  year: string
  period?: string
  org?: string
  awardedBy?: string[]
  hostedBy?: string[]
  // the kind of system it is; a project still being built has none yet
  role?: string
  // the one result worth reading without turning the card over: a short
  // line, drawn from the highlights, set on the front of a grid card
  outcome?: string
  highlights?: string[]
  tech?: string[]
  image?: string
  video?: string
  aspect?: string
  focus?: string
  // show the image whole on this background instead of cropping it to the box
  letterbox?: string
  shelf: Shelf
  discipline?: Discipline
  // the floors of the stack it was built on (see STACK below), the one it
  // mostly lives on first: 0 silicon, 1 logic, 2 firmware, 3 robotics,
  // 4 software, 5 cloud
  floors: number[]
  // still being built: no media, no highlights, and it says so rather than
  // showing an empty well and a card that turns over onto nothing
  ongoing?: boolean
  rank?: string
  icon?: string
  links: ProjectLink[]
  documents?: ProjectDocument[]
  log?: BuildLogEntry[]
}

// Awards first: the two placements are the feature rows, the rest the grid.
// Every highlight reads "did X, using Y, to achieve Z", with a number wherever
// one can be backed up. `**bold**` is the same emphasis About uses, on the
// stack and the numbers.
export const PROJECTS: Project[] = [
  {
    title: 'Winnie the Bot',
    slug: 'winnie-the-bot',
    floors: [2, 3],
    blurb: 'AI interactive robot · dual ATmega328P · 3rd place ECSE',
    tag: '3rd Place · ECSE Design Competition 2025',
    year: '2025',
    period: 'Sep 2025',
    // bracketed short form keys the logo, so the ECSE department credit still
    // flies the University of Auckland mark
    awardedBy: ['Department of Electrical, Computer and Software Engineering (UoA)'],
    role: 'Interactive Companion Robot',
    highlights: [
      'Built an AI interviewer robot in a **team of six**, using **two ATmega328P Nanos** for face tracking, arm movement and voice, to recognise faces with **95% accuracy** and take **3rd place**.',
      '**Designed and 3D printed its enclosure**, using **AutoCAD** and vernier caliper measurements of every part, to fit both boards, the servos and the speaker into one compact, durable body.',
    ],
    tech: ['AutoCAD', 'Embedded C', 'ATmega328P Nano', 'Servos', 'HuskyLens'],
    image: './winnie.webp',
    video: './winnie.mp4',
    shelf: 'awarded',
    rank: '3rd',
    links: [],
    documents: [{ label: 'Exhibition poster', images: ['./winniefront.jpeg', './winnieback.jpeg'] }],
    // the deeper case study its Build log button opens in place
    log: [
      {
        code: '01 · BRIEF',
        body: [
          'Build a companion robot for the UoA ECSE Design Competition 2025 that can **hold your gaze, wave, and talk back**. An embedded system that **reads as a character, not a circuit board**.',
        ],
      },
      {
        code: '02 · BUILD',
        body: [
          'Dual ATmega328P Nanos share the workload across servos for head and arm motion, a HuskyLens AI camera for face tracking, and audio peripherals for voice dialogue, all running simultaneously on hardware with **no operating system underneath**.',
          'The enclosure was 3D modelled and printed across **multiple design revisions**, packing every board, servo, and speaker into a compact, durable, desk-friendly form factor.',
        ],
      },
      {
        code: '03 · SETBACK',
        body: [
          "The enclosure fought back at the CAD stage. Winnie's parts are **doll sized**, small enough that measuring them by eye was hopeless and their true dimensions were genuinely hard to pin down.",
          'The fix was **proper metrology**: vernier calipers and lab grade measurement equipment, one component at a time, recording actual sizes until the numbers could be trusted. Those measurements became the 3D CAD model the final enclosure was built from.',
        ],
      },
      {
        code: '04 · OUTCOME',
        body: [
          '**3rd place** at the UoA ECSE Design Competition 2025, awarded by the Department of ECSE in September 2025.',
        ],
      },
    ],
  },
  {
    title: 'Spottern!',
    slug: 'spottern',
    floors: [5, 4],
    blurb: 'Statement-level fraud detection on AWS · top 8 AWS×BNZ hackathon',
    tag: 'Top 8 Finalist · AWS×BNZ AI Hackathon 2026',
    year: '2026',
    period: 'Jul 2026',
    role: 'Statement-level Fraud Detection Platform',
    awardedBy: [
      'Amazon Web Services (AWS)',
      'Bank of New Zealand (BNZ)',
    ],
    highlights: [
      'Built a serverless fraud pipeline of **5 Lambdas**, using **Textract, DynamoDB, S3 and Claude Opus 4.8 on Bedrock**, to check a whole bank statement in **one model call** and explain every flag in plain language.',
      'Led a **team of three** who had never worked together, using **Agile practices** and one to one talks to split the work by strengths, to pitch the product to BNZ and place **top 8 of 20+ teams**.',
    ],
    tech: ['Bedrock', 'Lambda', 'Textract', 'DynamoDB', 'S3', 'Claude Opus 4.8', 'React'],
    image: './spottern.webp', // also the video's poster
    video: './spottern.mp4',
    // 2940x1436. A dashboard is the one thing you cannot crop — a slice off
    // each end takes the readout with it — so this clip keeps its own shape
    // instead of being fitted to the row, and centres against the text beside
    // it. Everything else has no `aspect` and fills the row normally.
    aspect: 'aspect-[2940/1436]',
    shelf: 'awarded',
    rank: 'Top 8',
    links: [
      { label: 'Live demo', href: 'https://erick-6.github.io/Spottern/' },
      { label: 'Git repo', href: 'https://github.com/EricK-6/Spottern' },
    ],
    log: [
      {
        code: '01 · BRIEF',
        body: [
          'The AWS×BNZ AI Hackathon 2026. Spottern reads a whole bank statement, sorts the spending, and **flags anything unusual with a plain-language reason**.',
        ],
      },
      {
        code: '02 · TEAM',
        body: [
          'I was grouped with two people I had never met. **I volunteered to lead** and met each of them one to one to find their strengths: one had strong front-end skills, the other real presentation experience. I split the work along those lines, **took the AWS pipeline myself**, and listened before deciding.',
        ],
      },
      {
        code: '03 · ARCHITECTURE',
        flow: [
          { node: 'S3 · API Gateway', does: 'a PDF upload or a CSV post starts a run' },
          { node: 'Textract', does: 'lifts the transaction table out of a PDF statement' },
          { node: 'Bedrock · Claude Opus 4.8', does: 'reads the whole statement in one call' },
          { node: 'DynamoDB', does: 'stores every enriched transaction' },
          { node: 'SNS · SES', does: 'alerts BNZ fraud-ops and the customer' },
        ],
        body: [
          '**The whole statement goes to the model at once**, because duplicates and out-of-pattern spending only show up in context. A forced tool call with a JSON schema holds the answer to a contract: a category, a flag and a 0 to 1 score for every transaction, plus a plain-language reason for each one it flags, clamped on merge so **a bad verdict can never corrupt a stored record**.',
        ],
      },
      {
        code: '04 · SETBACK',
        body: [
          "Bedrock was the wall. On the university's AWS account, **InvokeModel was blocked** by a Marketplace subscription policy only an org admin could lift. The Converse API was allowed, so I **moved the categorize Lambda onto it** and kept the structured output with a forced tool call. The demo cannot depend on any of that, so the frontend falls back to three sample statements with fraud planted in them, and the hosted demo runs on those.",
        ],
      },
      {
        code: '05 · OUTCOME',
        body: [
          "**Top 8 of 20+ teams**. We finished before the deadline and were invited to BNZ's office to **present to the panel as finalists**.",
        ],
      },
    ],
  },
  {
    title: 'SLOTLY',
    slug: 'slotly',
    floors: [4, 5],
    shelf: 'self',
    discipline: 'backend',
    blurb: 'Lab equipment booking API · Postgres refuses double bookings',
    icon: 'database',
    tag: 'PostgreSQL · Personal Project',
    year: '2026',
    period: 'Oct 2026',
    role: 'Lab Equipment Booking System',
    outcome: '0 failures in 20 concurrent booking runs',
    highlights: [
      'Built a lab equipment booking API in **Express.js and PostgreSQL**, using an exclusion constraint (btree_gist, tstzrange), to make double booking impossible: of **20 simultaneous requests, exactly 1 wins**.',
      'Wrote **24 integration tests** against a real Postgres, using a 20 request race that exposed a deadlock and **row level locking** that fixed it, to cut failed runs from **5 in 10 to 0 in 20**.',
      'Packaged the API and defined its **AWS infrastructure (VPC, RDS, EC2)**, using a **non root Docker image, Terraform and GitHub Actions**, to test, smoke test and validate all of it in **3 CI jobs** on every push.',
    ],
    tech: ['SQL', 'PostgreSQL', 'Express', 'Docker', 'Terraform', 'REST APIs', 'GitHub Actions'],
    image: './slotly.webp',
    letterbox: '#181820', // a terminal screenshot: shown whole on its own dark, not cropped to 16:10
    links: [
      { label: 'Git repo', href: 'https://github.com/EricK-6/slotly' },
    ],
    log: [
      {
        code: '01 · BRIEF',
        body: [
          "Inspired by a lab session this semester in the ECSE lab, where the equipment was overbooked. So I built a booking API for university lab equipment: FPGA boards, oscilloscopes and Raspberry Pis. The one rule that matters is that **two students can never hold the same device at the same time**, even if they press Book in the same instant.",
        ],
      },
      {
        code: '02 · ARCHITECTURE',
        flow: [
          { node: 'Client', does: 'posts a booking with a start and end time' },
          { node: 'Express', does: 'validates the request and opens a transaction' },
          { node: 'Row lock', does: 'makes requests for the same device queue up one at a time' },
          { node: 'PostgreSQL', does: 'an exclusion constraint rejects any overlapping time range' },
          { node: 'Response', does: '201 for the winner, a clean 409 for everyone else' },
        ],
        body: [
          'Most booking code checks "is this slot free?" and then inserts, which races: two requests can both see a free slot. SLOTLY skips the check and **lets the database decide**. Time ranges are half open, so a booking ending at 10:00 and one starting at 10:00 do not clash, and cancelled bookings are excluded so their slot is free again.',
        ],
      },
      {
        code: '03 · SETBACK',
        body: [
          'My first concurrency test passed, so I made it harder: 20 simultaneous requests for the same slot, repeated for 10 rounds. Then it failed, **about once in every two runs**. Postgres was aborting some requests with "**deadlock detected**", so users would have seen a 500 error instead of a 409.',
          'The cause was two exclusion checks waiting on each other. The fix was to **lock the device row at the start of the transaction**, so requests for the same device queue up while different devices never wait on each other. After that, **20 runs in a row passed with zero failures**.',
        ],
      },
      {
        code: '04 · OUTCOME',
        body: [
          '**24 tests run against a real Postgres** on every push, along with a Docker build and smoke test and Terraform format and validate checks. Removing the constraint makes all 20 concurrent requests succeed, which **proves the tests catch the bug they exist for**. The Terraform is validated but not applied, so it costs nothing to leave in the repo.',
        ],
      },
    ],
  },
  {
    title: 'Sentiment PULSE',
    slug: 'sentiment-pulse',
    floors: [5, 4],
    shelf: 'self',
    discipline: 'fullstack',
    blurb: 'Serverless NLP pipeline on AWS + live React dashboard',
    icon: 'cloud',
    tag: 'AWS · Personal Project',
    year: '2026',
    period: 'Jun 2026',
    role: 'Real-time Sentiment Dashboard',
    outcome: 'Streaming pipeline with 44 tests in CI',
    highlights: [
      'Built a serverless streaming pipeline, using **AWS Kinesis, Lambda, Comprehend and DynamoDB** with idempotent writes, to score reviews live without counting a retry twice, and log any failure to a dead letter queue after **2 retries**.',
      'Rewrote its reads and API calls, using a **bounded DynamoDB index query** and **batches of 10**, to cap each dashboard poll at **100 records** and turn **10 Comprehend calls into 1**.',
      'Built its live dashboard, using **React on AWS Amplify** with a built-in simulation, to keep the demo up while the backend is off, with **44 tests (36 frontend, 8 backend)** in GitHub Actions.',
    ],
    tech: ['Kinesis', 'Lambda', 'Comprehend', 'DynamoDB', 'AWS SAM', 'AWS Amplify', 'GitHub Actions', 'React'],
    image: './pulse.webp',
    video: './pulse.mp4',
    links: [
      { label: 'Live demo', href: 'https://master.d3t61ak2oiedfz.amplifyapp.com/' },
      { label: 'Git repo', href: 'https://github.com/EricK-6/sentiment-dashboard' },
    ],
    log: [
      {
        code: '01 · BRIEF',
        body: [
          'A solo project to **put certification study into practice**: stream text in, classify its sentiment with a managed service, and watch it on a live dashboard, all defined as code.',
        ],
      },
      {
        code: '02 · ARCHITECTURE',
        flow: [
          { node: 'Kinesis', does: 'a local producer streams reviews into one shard' },
          { node: 'Lambda · SentimentProcessor', does: 'reads the stream in batches of ten' },
          { node: 'Comprehend', does: 'one BatchDetectSentiment call per batch, not per record' },
          { node: 'DynamoDB', does: "results keyed by the producer's UUID, plus a ByTimestamp index" },
          { node: 'API Gateway · Lambda', does: 'a bounded query for the latest records' },
          { node: 'React on Amplify', does: 'polls every five seconds' },
        ],
        body: [
          'The whole stack is **one AWS SAM template**.',
        ],
      },
      {
        code: '03 · FAILURE MODES',
        body: [
          "Version one worked end to end and was **still wrong twice**. Kinesis delivers at least once, so a retry could write the same review twice, and every poll scanned the whole table. Using the producer's UUID as the key **made retries idempotent**, and a ByTimestamp index turned \"latest N\" into a bounded query.",
          'Then the stream itself: one bad record used to send its whole batch back to the start. Now **a retry picks up at the record that failed**, and anything still failing after two retries is logged to an **SQS dead letter queue** instead of disappearing.',
        ],
      },
      {
        code: '04 · OUTCOME',
        body: [
          'The Kinesis shard bills about $11 a month with no free tier, so the backend is **deployed on demand** and the hosted demo runs on a built-in simulation. **36 frontend and 8 backend tests** run on every push. At real volume I would shard the ByTimestamp index, which keeps every record in one partition.',
        ],
      },
    ],
  },
  {
    title: 'Fivean',
    slug: 'fivean',
    floors: [4],
    shelf: 'self',
    discipline: 'ml',
    blurb: 'Sign language to captions and speech · PyTorch models in the browser',
    icon: 'hand',
    tag: 'PyTorch · Personal Project',
    year: '2026',
    period: 'Dec 2026',
    role: 'Sign Language Communication Aid',
    outcome: '98.7% held out accuracy on ASL letters',
    highlights: [
      'Built a communication aid for people who cannot speak, using **MediaPipe\'s 21 hand points and PyTorch models exported to JavaScript**, to turn ASL fingerspelling and air drawn sketches into speech with **no frame leaving the device**.',
      'Trained two **PyTorch** models, using **2,122 licensed webcam samples** of ASL letters and **312,000 sketches**, to reach **98.7% and 95.3% held out accuracy**, each matching its exported copy to within 0.0001.',
      "Wrote an in browser trainer from scratch, using **backprop with Adam on about 65,000 parameters**, to learn a user's own signs in seconds, with the **5 NZSL vowels** read from fingertip geometry because no dataset exists.",
    ],
    tech: ['Python', 'PyTorch', 'MediaPipe', 'TensorFlow.js', 'JavaScript', 'OpenCV', 'GitHub Actions'],
    image: './fivean.webp', // also the video's poster
    video: './fivean.mp4',
    // portrait clip in a wide well: hold the laptop screen, not the desk
    focus: '35% 45%',
    links: [
      { label: 'Live demo', href: 'https://erick-6.github.io/fivean/' },
      { label: 'Git repo', href: 'https://github.com/EricK-6/fivean' },
    ],
    log: [
      {
        code: '01 · BRIEF',
        body: [
          'It started as a Python and OpenCV webcam demo that tracked my hand. Then the goal changed: **a communication aid for people who cannot speak**, that turns hand signs and air drawing into captions and speech. It had to open from a link on any laptop, with no install and no account, and **the camera feed could never leave the device**.',
          'It has **three modes**. Sign Alphabet types ASL fingerspelling, with NZSL as a beta. Teach It Live learns signs you show it. Air Draw guesses what you sketch in the air and says it out loud.',
        ],
      },
      {
        code: '02 · ARCHITECTURE',
        flow: [
          { node: 'Webcam', does: 'frames stay in the browser tab and are never uploaded' },
          { node: 'MediaPipe Hand Landmarker', does: '21 points per hand, on the GPU with a CPU fallback' },
          { node: 'Features', does: 'points normalised to the wrist and hand size, mirrored for left hands' },
          { node: 'Models', does: 'ASL network in plain JavaScript, sketch CNN in TensorFlow.js, your own signs trained live' },
          { node: 'Speller', does: 'hold a letter to type it, lower your hand to end the word' },
          { node: 'Web Speech', does: 'the caption appears on screen and is spoken aloud' },
        ],
        body: [
          'Both models are trained in PyTorch, then exported with **BatchNorm folded into the weights**, so the browser does one matrix multiply per layer. NZSL has no public dataset, so **the vowels come from geometry instead**: which fingertip of the open hand the other index finger touches. Every other NZSL letter is taught by the person signing it.',
        ],
      },
      {
        code: '03 · SETBACK',
        body: [
          'The first ASL model trained well on two photo sets from Hugging Face. Before putting it on my portfolio I checked their licences, and **neither had one**, so I could not publish a model built on them. I **retrained from scratch** on ASLNow!, an MIT licensed set of 2,122 webcam letters. I added mirrored and 4:3 and 16:9 copies so it would work on any camera, and held out whole samples for validation, so no resized or mirrored copy of a training image could inflate the score.',
          'Teach It Live began as a recurrent network in TensorFlow.js, which took too long to train in a browser tab. I replaced it with **a small network written by hand**, backprop and Adam included, and checked its gradients against numerical ones. It now trains in **about a second**.',
        ],
      },
      {
        code: '04 · OUTCOME',
        body: [
          'Live on GitHub Pages, deployed by GitHub Actions on every push. There is **no server and no third party request**: the models, libraries and fonts ship with the page. Each exported model matches its PyTorch original **to within 0.0001**.',
        ],
      },
    ],
  },
  {
    title: 'bLLaMe',
    slug: 'bllame',
    floors: [4],
    shelf: 'self',
    discipline: 'ai',
    blurb: 'Local AI agent that explains why code changed · LangGraph + RAG + MCP',
    icon: 'branch',
    tag: 'LangGraph · Personal Project',
    year: '2026',
    period: 'Dec 2026',
    role: 'Code History AI Agent',
    outcome: 'Benchmark lifted from 5 to 12 of 12 correct',
    highlights: [
      'Built a local AI agent, using **LangChain, LangGraph and Ollama**, to trace why code changed through **3,400+ commits and 1,400+ PRs and issues** and cite its sources, on an **8 GB laptop at no API cost**.',
      'Combined RAG over **ChromaDB** with exact git search, using a graph of **4,600 links** between commits, PRs and issues, to lift a 12 question benchmark from **5 to 12 correct** and cite the right source on **7 of 8 held out questions**.',
      'Served the agent beyond the terminal, using an **MCP server with 4 tools**, a streaming **FastAPI** chat and **n8n** workflows, to answer inside Claude Code and Cursor from an index refreshed **every 15 minutes**.',
    ],
    tech: ['LangChain', 'LangGraph', 'Ollama', 'RAG', 'ChromaDB', 'MCP', 'n8n', 'FastAPI'],
    image: './bllame.webp', // also the video's poster: the finished, cited answer
    video: './bllame.mp4', // a real run in Terminal, asking when the site moved to TypeScript
    focus: 'left center', // the narrow frame crops the sides; terminal lines start on the left
    links: [
      { label: 'Git repo', href: 'https://github.com/EricK-6/bllame' },
    ],
    log: [
      {
        code: '01 · BRIEF',
        body: [
          'Code assistants explain what code does. **The harder question is why**: why an option was renamed, why a dependency disappeared. That answer is rarely in the code itself. It is spread across commit messages, pull request threads and issues.',
          'bLLaMe, blame with an LLM inside, answers that question the way a developer would and **cites where each part of the answer came from**. It had to run on **my own 8 GB laptop, with no API key and no cost**. I tested it on pallets/click, a Python library, with 3,439 commits, 740 pull requests and 724 issues indexed.',
        ],
      },
      {
        code: '02 · ARCHITECTURE',
        flow: [
          { node: 'git · GitHub GraphQL', does: 'pulls every commit, pull request and issue into the index' },
          { node: 'ChromaDB · SQLite', does: 'embeds them for semantic search, beside a graph of commit, PR and issue links' },
          { node: 'LangGraph', does: 'plans, digs through git, searches, follows links, then grades the evidence and loops if it is thin' },
          { node: 'Ollama · Qwen3 4B', does: 'writes a dated answer from the chosen evidence only' },
          { node: 'FastAPI · MCP', does: 'streams each step to a web chat, and offers the same tools to Claude Code' },
          { node: 'n8n', does: 'refreshes the index every 15 minutes or on a GitHub webhook' },
        ],
        body: [
          'Semantic search finds text that sounds similar, not the change that caused something. So the agent also runs **exact git searches** and walks the links from a commit to the PR that merged it and the issue that PR closed. Every piece of evidence gets one comparable score, however it was found, and the answer **may only cite what reached the final set**.',
        ],
      },
      {
        code: '03 · SETBACK',
        body: [
          'The first model, Qwen3 4B in its thinking mode, spent **three and a half minutes** reasoning before every answer, and some of that reasoning leaked into the answers. Switching to its instruct build and letting the graph do the reasoning brought answers down to **about a minute**.',
          'Then the first benchmark run **got 5 of 12 questions right**. The traces showed why: git searches matched moved files and changelog lines, a bug replaced strong leads with weaker ones, and the agent could go from a PR to its issue but never back. I fixed each in turn with code only searches, a rule that keeps the best lead per item, and a hop from issue back to PR. The score **reached 12 of 12**.',
        ],
      },
      {
        code: '04 · OUTCOME',
        body: [
          'On 8 questions written before any tuning, it **found the right PR or issue for all 8 and cited it in 7**. It runs from a browser chat, the terminal, Claude Code over MCP, or an n8n webhook, and **34 unit tests** cover the citation and linking logic. A 4B model can still miss nuance in a long thread; a bigger one is a single setting away.',
        ],
      },
    ],
  },
  {
    title: 'V&S: Vibe & Stack',
    slug: 'vibe-and-stack',
    floors: [4],
    shelf: 'self',
    discipline: 'frontend',
    blurb: 'Tech stack design playground · 802 cards · compatibility engine · Three.js hero',
    icon: 'layers',
    tag: 'Three.js · Personal Project',
    year: '2026',
    period: 'Dec 2026',
    role: 'Tech Stack Design Playground',
    outcome: '802 technologies, one compatibility engine',
    highlights: [
      'Built a tech stack playground, using plain **JavaScript** and **802 technology cards in 52 categories**, to help beginners choose all **9 layers** of a product themselves and leave with a diagram, decision log and AI brief.',
      'Wrote a **compatibility engine**, using the needs, provides and clashes declared on every card, to recheck all **802 in about 30 ms** and say why parts clash, covered by **25 tests** including all 10 starter templates.',
      "Added a 3D hero, using **Three.js and WebGL** with a flat logo grid as the fallback, to rebuild the stack from each user's picks, and packed the whole blueprint into **one share link**.",
    ],
    tech: ['JavaScript', 'Three.js', 'WebGL', 'HTML/CSS', 'Node.js'],
    image: './vibeandstack.webp', // the project's own social card
    // wider than the card's 16:10, so it is cut from the right, where the
    // logo tiles run off the edge anyway, and the title stays whole
    focus: 'left center',
    links: [
      { label: 'Live demo', href: 'https://erick-6.github.io/vibe-and-stack/' },
      { label: 'Git repo', href: 'https://github.com/EricK-6/vibe-and-stack' },
    ],
    log: [
      {
        code: '01 · BRIEF',
        body: [
          'AI coding assistants will happily choose your database, framework and hosting for you. I wanted beginners to **make those choices themselves first**, so I built a map of every layer of a real product where each piece explains itself, and pieces that cannot work together **refuse to merge and say why**.',
        ],
      },
      {
        code: '02 · ARCHITECTURE',
        flow: [
          { node: 'Card data', does: '802 technologies, each declaring what it needs, provides and clashes with' },
          { node: 'Compatibility engine', does: 'marks every card as fits, swaps, breaks or locked, with a plain English reason' },
          { node: 'Horizontal journey', does: 'one category per screen, wheel driven on desktop, vertical on phones' },
          { node: 'Three.js hero', does: 'the nine layers as slabs, rebuilt from your own picks' },
          { node: 'Review', does: 'an architecture diagram, a decision log and an AI brief to hand your assistant' },
        ],
        body: [
          '**There is no framework, bundler or backend**. The engine is plain JavaScript that runs in the browser and in Node, so the file the page uses is **the same file the tests check**. A whole blueprint, reasons included, is encoded into the share link.',
        ],
      },
      {
        code: '03 · SETBACK',
        body: [
          "The 3D hero fought back twice. Nine stacked slabs **hid each other's logos**, so I **flattened the camera, widened the gaps** and moved the logo tiles to each slab's front edges, the part the slab above never covers.",
          'Then **clicks started missing**. A hovered slab slides towards you, and its label rode along with it, slipping out from under the cursor. **Labels now pin to where each slab rests**, and the stack stops tilting and breathing while the cursor is over it.',
        ],
      },
      {
        code: '04 · OUTCOME',
        body: [
          'Live on GitHub Pages on desktop, tablet and phone. **25 engine tests** cover the compatibility rules and all 10 starter templates. Three.js loads only once WebGL is confirmed, and if it cannot, the page **falls back to a flat logo grid**.',
        ],
      },
    ],
  },
  {
    title: 'Saltlight',
    slug: 'saltlight',
    floors: [4],
    shelf: 'self',
    discipline: 'game',
    blurb: '3D lighthouse storm game · Unity 6 and C# · custom HLSL shaders · synthesised audio',
    icon: 'flame',
    tag: 'Unity · Personal Project',
    year: '2026',
    period: 'Dec 2026',
    role: '3D Unity Game',
    outcome: '60 fps in the browser, every model and sound made in code',
    highlights: [
      'Built a 3D lighthouse survival game, using **Unity 6, C# and custom HLSL shaders** for the ocean, sky, rain and beam, to hold **60 fps in the browser** with no frame over **18 ms** across **1,400 frames**.',
      'Generated every model and sound in code, using **Burst compiled jobs** to synthesise the music and **15 effects**, to ship the whole game as an **11 MB download** with no model, texture or audio files.',
      'Kept the rules in an **engine free C# assembly**, using **65 automated tests** (47 edit mode, 18 play mode), to check the same code the game runs and ship **web and Mac builds** from one project.',
    ],
    tech: ['C#', 'Unity', 'URP', 'HLSL', 'Burst', 'UI Toolkit', 'WebGL'],
    image: './saltlight.webp', // the title screen with its text hidden: the lighthouse alone
    video: './saltlight.mp4', // night four, then the boss on night five
    // the tower stands right of centre in the still and left of it in the clip:
    // this crop keeps it whole in both, and what the beam is hitting in frame
    focus: '30% center',
    links: [
      { label: 'Live demo', href: 'https://erick-6.github.io/saltlight/' },
      { label: 'Git repo', href: 'https://github.com/EricK-6/saltlight' },
    ],
    log: [
      {
        code: '01 · BRIEF',
        body: [
          'A game that runs from a link, with nothing to install. You keep a lighthouse through a storm: ships can only steer while they can see, so **the beam is both how you save them and how you fight**. Each dawn, the salt that saved ships pay buys upgrades for the tower, and every fifth night a boss rises.',
        ],
      },
      {
        code: '02 · ARCHITECTURE',
        flow: [
          { node: 'Game rules', does: 'a C# assembly with no engine reference: beam, heat, waves, steering and upgrades' },
          { node: 'Night director', does: 'spawns harder waves each night and swarms harder towards dawn' },
          { node: 'Shaders', does: 'HLSL for the sea, sky, rain and beam, with ships riding the same waves the GPU draws' },
          { node: 'Render pass', does: 'bloom, tone mapping and a colour grade, added to the URP render graph' },
          { node: 'Synthesiser', does: 'Burst jobs that make the wind, rain, thunder, effects and music' },
        ],
        body: [
          'The rules know nothing about Unity, so **the same code the game runs is the code the tests check**, and the same seed always gives the same night. The ocean evaluates its Gerstner waves in HLSL and in C#, so **boats bob on exactly the water you see**.',
        ],
      },
      {
        code: '03 · SETBACK',
        body: [
          'The music made the browser version **stutter**. Unity has no worker threads there, so synthesising a bar at once froze the picture for up to **68 ms**. I **split the work into steps, one per frame**, and the longest frame I then measured was **under 18 ms**.',
          'On phones, **every tap threw an error** in the newest Chrome. I traced it to Unity\'s own touch handling rather than the game, and **worked around it in the page that loads the build**.',
          'It was also **too easy**. A scripted player with human reaction times cleared six nights without a scratch, so I retuned enemy health and spawn curves until **the same bot started losing ships by night five**.',
        ],
      },
      {
        code: '04 · OUTCOME',
        body: [
          'Live on GitHub Pages with mouse, keyboard and touch controls, and it also builds as a Mac app. **47 edit mode and 18 play mode tests** cover the rules, the sound and the real game. The first night **held 60 fps** in Chrome on an M2 Mac.',
        ],
      },
    ],
  },
  // the card is only the way in: the site around it is the write-up, so it
  // carries no highlights and no build log
  {
    title: 'Personal Portfolio',
    slug: 'personal-portfolio',
    floors: [4],
    shelf: 'self',
    discipline: 'frontend',
    blurb: 'the site you are on · TypeScript and React · a Three.js ride from silicon to cloud',
    icon: 'globe',
    tag: 'TypeScript · Personal Project',
    year: '2026',
    period: 'Apr 2026',
    role: 'Interactive 3D Website',
    outcome: '100 on every desktop Lighthouse score, 3D ride included', // erickk.cloud, 28 Dec 2026
    tech: ['TypeScript', 'React', 'Three.js', 'Transformers.js', 'Tailwind CSS'],
    image: './portfoliosite.webp', // the top of the home page
    links: [{ label: 'Git repo', href: PROFILE.repo }],
  },
  {
    title: 'KEB Web Design',
    slug: 'keb-web-design',
    floors: [4],
    shelf: 'self',
    discipline: 'frontend',
    blurb: "KEB's first ever club website · React 19 + Vite",
    icon: 'globe',
    tag: 'KEB Project Playground 2025 · Team Competition',
    year: '2025',
    period: 'Aug 2025',
    role: 'Homepage for Club',
    outcome: "The club's first website, shipped from scratch",
    hostedBy: ['Korean Engineering Body (KEB)'],
    highlights: [
      "Delivered the Korean Engineering Body's **first website** in a **team of four**, using **React 19, Vite and React Bootstrap**, to give a **170+ member** club one hub for events, sign-ups and updates.",
      'Built its **About page** alongside senior software students, using **one reusable React card** for all **4 committee teams**, to help ship the site from scratch in **about a week**.',
    ],
    tech: ['JavaScript', 'React', 'HTML/CSS', 'Node.js'],
    image: './KEBWebDesign.webp',
    links: [
      { label: 'Live demo', href: 'https://keb-project.vercel.app/' },
      { label: 'Git repo', href: 'https://github.com/Patrick-Sheng/keb-project' },
    ],
    log: [
      {
        code: '01 · BRIEF',
        body: [
          "KEB Project Playground 2025, **my first competition at university**. Each team was set a mission: build something genuinely useful for the Korean Engineering Body. Ours was the club's first website, with a home page, an events listing with a sign-up form, and an About page for the executive team, built **in about a week** in React 19 with Vite, React Router and React Bootstrap.",
        ],
      },
      {
        code: '02 · TEAM',
        body: [
          'I was a junior engineering student on a team of senior software students, so **the least experienced person in the room**. I opened with a team discussion where each of us shared our strengths and weaknesses, and **I went first, admitting my front-end gaps**, so the others felt safe doing the same. We divided the work on that basis.',
        ],
      },
      {
        code: '03 · BUILD',
        body: [
          "I took on the parts I could realistically catch up on fast, asking the seniors questions and learning as I went. The page I owned was About: the club's executive team as cards built from **one reusable component**, each with the team's role, the member's photo, and a link to their profile.",
        ],
      },
      {
        code: '04 · OUTCOME',
        body: [
          "We delivered on time, and the site became the club's first website. What it taught me: **being upfront about what you don't know** is what actually lets a team move fast together.",
        ],
      },
    ],
  },
  {
    title: 'Smart Energy Monitor',
    slug: 'smart-energy-monitor',
    floors: [0, 2],
    shelf: 'uni',
    discipline: 'hardware',
    blurb: 'Dual-channel ATmega328P firmware · 2-layer Altium PCB · ±5% FS spec',
    icon: 'zap',
    tag: 'Embedded C · Team Project',
    year: '2025',
    period: 'Oct 2025',
    org: 'University of Auckland (UoA)',
    role: 'Embedded Energy Monitoring System',
    outcome: 'Designed to a ±5% full scale accuracy spec',
    highlights: [
      'Designed a dual channel energy monitor, using **40 conditioned ADC samples per channel on a 2 MHz ATmega328P**, to work out RMS voltage, peak current and average power **every second**.',
      "Laid out and checked its **double layer PCB**, using **Altium Designer** and a **9600 baud UART** readout, to meet the brief's **±5% full scale accuracy** across **2.5 to 7.5 VA** loads.",
    ],
    tech: ['C', 'ATmega328P', 'LTSpice', 'Atmel AVR', 'Proteus', 'Altium Designer'],
    image: './energy_monitor.webp',
    video: './smart.mp4',
    // the media strip is far wider than it is tall, so a centred crop of this
    // clip lands on bare green PCB; bias it upwards to hold the red
    // seven-segment readout, which is the part that actually moves
    focus: '50% 20%',
    // Coursework repo: it lives in a private university org, so a link here
    // would 404 for every visitor. The media and the tech list carry the card.
    links: [],
  },
  {
    title: 'Flappy Universe',
    slug: 'flappy-universe',
    floors: [1],
    shelf: 'uni',
    discipline: 'firmware',
    blurb: 'VHDL game on a DE0-CV FPGA · 640 × 480 VGA · LFSR pipe gaps',
    icon: 'cpu',
    tag: 'VHDL · Team Project',
    year: '2026',
    period: 'Jun 2026',
    org: 'University of Auckland (UoA)',
    role: 'FPGA Game Implementation',
    outcome: 'A 60 Hz VGA game in 12% of the FPGA logic',
    highlights: [
      "Built a Flappy Bird style game in a **team of three**, using **VHDL on a DE0-CV FPGA** and a PLL driven 25 MHz pixel clock, to render sprites at **640 × 480 and 60 Hz** in **12% of the chip's logic**.",
      "Wrote a **16 bit LFSR** random number generator, using **shift register feedback** seeded by the player's first click, to place pipe gaps, plants and gravity flips from **65,535 states**.",
    ],
    tech: ['VHDL', 'DE0-CV FPGA', 'Intel Quartus Prime', 'ModelSim'],
    image: './flappy_universe.webp',
    video: './flappy.mp4',
    // Coursework repo, private university org: see Smart Energy Monitor.
    links: [],
    documents: [{ label: 'IEEE report', href: './FlappyUniverse_IEEEReport.pdf' }],
  },
  {
    title: 'RoastWorks Analytics',
    slug: 'roastworks-analytics',
    floors: [4],
    shelf: 'uni',
    discipline: 'software',
    blurb: 'PyQt6 + pandas desktop app · 3 forecasting models',
    icon: 'chart',
    tag: 'Python · Team Project',
    year: '2026',
    period: 'May 2026',
    org: 'University of Auckland (UoA)',
    role: 'Business Analytics Dashboard',
    outcome: 'Report time cut from a day to under 30 s',
    highlights: [
      'Built a desktop analytics app, using **PyQt6, pandas and Matplotlib** on **52,000+ records** from **3 business units**, to replace a manual Excel workflow and cut reporting from a full day to **under 30 seconds**.',
      "Added **3 forecasting models**, using **scikit-learn** regression and a **NumPy** build of Holt's Exponential Smoothing on **36 months of data**, to project revenue, cost and margin up to **9 months ahead**, scored by MAE and RMSE.",
    ],
    tech: ['Python', 'PyQt6', 'Pandas', 'Matplotlib', 'scikit-learn', 'NumPy'],
    image: './roastworks.webp',
    // Coursework repo, private university org: see Smart Energy Monitor.
    links: [],
  },
  {
    title: 'MealHub',
    slug: 'mealhub',
    floors: [4, 5],
    shelf: 'uni',
    discipline: 'software',
    blurb: 'Android meal planner · Java + Firebase',
    icon: 'phone',
    tag: 'Java · Team Project',
    year: '2026',
    period: 'Jun 2026',
    org: 'University of Auckland (UoA)',
    role: 'Android Meal Planning App',
    outcome: 'Recipes, nutrition and reviews from Firestore',
    highlights: [
      'Built the **recipe details screen** in **Java**, using **Firebase Firestore** and an image slider that advances every **3 seconds**, to show ingredients, steps and **4 nutrition metrics** for each meal in one place.',
      'Added **user reviews** to that screen, using **Firestore** to store them and **SharedPreferences** to remember which ones a phone wrote, to let people post a review and delete their own.',
    ],
    tech: ['Java', 'Android', 'XML', 'Figma', 'Firebase Firestore'],
    image: './MealHub.webp',
    // Coursework repo, private university org: see Smart Energy Monitor.
    links: [],
  },
  {
    title: 'Eyed JetBot',
    slug: 'embedded-vision-jetbot',
    floors: [3, 4],
    blurb: 'Traffic sign robot · SVM + OpenCV on a Raspberry Pi 5',
    icon: 'bot',
    tag: 'Python · Team Project',
    role: 'Vision-based Traffic Robot',
    outcome: '99.6% cross validation accuracy on signs',
    year: '2026',
    period: 'Oct 2026',
    org: 'University of Auckland (UoA)',
    shelf: 'uni',
    discipline: 'firmware',
    highlights: [
      'Trained a traffic sign classifier on **625 self collected images**, using a **scikit-learn SVM** tuned with GridSearchCV, to reach **99.6% cross validation accuracy** and **97.0% on unseen recordings**.',
      'Deployed it on a **Raspberry Pi 5** robot over SSH, using **Python on Linux** and a vote over the **last 5 frames**, to handle all **5 signs** correctly on full laps of **both test tracks**.',
    ],
    tech: ['Python', 'OpenCV', 'scikit-learn', 'NumPy', 'Embedded Linux'],
    image: './jetbot.webp', // also the video's poster
    video: './jetbot.mp4',
    // landscape clip: the robot sits just left of centre, low in the frame
    focus: '45% 60%',
    links: [],
  },
  {
    title: 'BFS PhotonTracker',
    slug: 'autonomous-pathfinding-bot',
    floors: [3, 0, 2],
    blurb: 'Line following robot · 60 Hz light board + BFS on a PSoC 5',
    icon: 'car',
    tag: 'Embedded C · Team Project',
    role: 'Autonomous Pathfinding Robot',
    outcome: 'BFS paths verified on 46 maze routes',
    year: '2026',
    period: 'Oct 2026',
    org: 'University of Auckland (UoA)',
    shelf: 'uni',
    discipline: 'hardware',
    highlights: [
      'Designed the sensing circuit for a **six sensor light board**, using **LTSpice**, a 3.1 Hz high pass filter and a **PSoC 5** sampling at **4 kHz**, to pick a projected line out of room light by its **60 Hz flicker**.',
      'Programmed pathfinding and motor control in **embedded C**, using **BFS**, which matched A* on all **46 test routes** in **MATLAB**, to drive the shortest path through a **285 cell** projected maze.',
    ],
    tech: ['C', 'LTSpice', 'PSoC', 'MATLAB', 'Altium Designer'],
    image: './photontracker.webp', // also the video's poster
    video: './photontracker.mp4',
    // portrait clip in a wide strip: bias the crop down and right to hold the
    // robot rather than bare floor
    focus: '70% 75%',
    links: [],
    documents: [{ label: 'IEEE report', href: './BFSPhotonTracker_IEEEReport.pdf' }],
  },
]

// Newest first.
//
// Something still being built is the most recent thing there is, so it leads.
// Otherwise a period names the month it ended ("May 2026 to Jun 2026" ends in
// June); a project with only a year sorts below anything dated inside that
// year, and two projects that tie keep the order they are written in.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

export function recency(p: Project): number {
  if (p.ongoing) return Infinity
  const ended = (p.period ?? '').split(/\s+to\s+/).pop() ?? ''
  const m = ended.match(/([a-z]{3})[a-z]*\s+(\d{4})/i)
  return m ? Number(m[2]) * 12 + MONTHS.indexOf(m[1].toLowerCase()) : Number(p.year) * 12
}

export const byRecent = (a: Project, b: Project) => recency(b) - recency(a)

// --- experience --------------------------------------------------------------

// Same form as the project highlights: did X, using Y, to achieve Z. A role's
// bullets are kept to a similar length, so an open entry reads as an even block.
export const EXPERIENCE: {
  id: string
  floor?: number
  role: string
  org: string
  // a line under the org, such as the team; optional
  detail?: string
  period: string
  image: string
  // the skills used there, named as on the project cards; Skills reads these
  tech?: string[]
  bullets: string[]
}[] = [
  {
    id: 'mercury',
    floor: 5,
    role: 'Data Engineer Intern',
    org: 'Mercury NZ',
    detail: 'Data Platform Engineering Team',
    period: 'Nov 2026 - Present',
    image: './mercury.jpg',
    tech: ['Databricks', 'SQL', 'Python', 'PySpark', 'AWS'],
    bullets: [
      'Working with the data platform squad, using **Databricks on AWS**, to engineer and harden parts of the platform, including access and jobs, and help build a semantic layer for tools like **Databricks Genie**.',
      'Modelling raw data into clean, reusable, well-governed tables alongside data and platform engineers, using **SQL, Python, PySpark, Unity Catalog and Workflows**, to support **self-serve analytics**.',
    ],
  },
  {
    id: 'cares',
    floor: 3,
    role: 'Research Trainee',
    org: 'University of Auckland',
    detail: 'Centre for Automation and Robotic Engineering Science',
    period: 'Jul 2026 - Nov 2026',
    image: './UoA.jpg',
    tech: ['ROS', 'Python', 'C++'],
    bullets: [
      'Analysed and maintained the **robot soccer system** at UoA’s CARES Lab, working through its camera calibration, **vision processing and decision strategy**, to support its planned migration to a modern framework.',
      'Implemented LiDAR integration and control on a **TurtleBot2**, using **ROS and Python**, to investigate its **navigation algorithms** and build hands-on experience in autonomous systems.',
    ],
  },
  {
    id: 'cilab',
    floor: 3,
    role: 'Robotics Instructor',
    org: 'Creative Imaginary Lab (ciLab)',
    period: 'Apr 2026 - Nov 2026',
    image: './ciLab.jpg',
    tech: ['C'],
    bullets: [
      'Taught robotics to **50+ students**, using hands-on **hardware assembly and programming**, to get their robots completing missions.',
      'Supported student development and coached teams, to prepare them for **nationwide robotics competitions**.',
    ],
  },
  {
    id: 'twelve',
    role: 'Front of House',
    org: 'Twelve Restaurant',
    period: 'Jul 2024 - Jan 2025',
    image: './twelve.jpg',
    bullets: [
      'Delivered exceptional customer service to ensure a positive dining experience for all guests.',
      'Collaborated with the team to ensure smooth service and resolve complex customer issues efficiently.',
    ],
  },
]

// --- the stack ---------------------------------------------------------------

// The six floors between a circuit board and the cloud, bottom to top. This
// is the motto ("From silicon to serverless") spelled out: the home page rides
// one signal up through them, and the terminal lists them with `stack`.
//
// A floor says what kind of engineering happens there, in the same plain voice
// as the rest of the page. Which projects were built on it is read off each
// project's `floors` and each role's `floor`, so a new project lands on the
// right floor everywhere by itself. The one thing typed here is `lead`: the
// strongest work on the floor, which the body describes first and the list
// under it names first. Every body is about the same length and leads with
// that project, then the rest of the floor.
export interface Floor {
  level: number
  id: string
  name: string
  // the statement, set large beside the floor as the signal crosses it
  title: string
  body: string
  tools: string[]
  // the slug of the project the floor leads with
  lead: string
}

export const STACK: Floor[] = [
  {
    level: 0,
    id: 'silicon',
    name: 'Silicon',
    title: 'Boards and analog front ends.',
    body: 'A light sensor that finds a line by its 60 Hz flicker, simulated in LTSpice, and an energy monitor PCB laid out in Altium to read within 5% of full scale.',
    tools: ['Altium Designer', 'LTSpice', 'Proteus'],
    lead: 'autonomous-pathfinding-bot',
  },
  {
    level: 1,
    id: 'logic',
    name: 'Logic',
    title: 'A game written in gates.',
    body: 'VHDL on an FPGA, for a game: sprites drawn at 60 Hz over VGA, PLL clock division, and a hardware LFSR that decides where the next pipe goes.',
    tools: ['VHDL', 'DE0-CV FPGA', 'Intel Quartus Prime', 'ModelSim'],
    lead: 'flappy-universe',
  },
  {
    level: 2,
    id: 'firmware',
    name: 'Firmware',
    title: 'Bare-metal C, no OS underneath.',
    body: "An ATmega328P that samples a load and works out its RMS voltage, current and power every second, motor control on a PSoC 5, and a robot's face, arms and voice.",
    tools: ['Embedded C', 'ATmega328P', 'PSoC', 'Atmel AVR'],
    lead: 'smart-energy-monitor',
  },
  {
    level: 3,
    id: 'robotics',
    name: 'Robotics',
    title: 'Machines that sense, plan and move.',
    body: 'A traffic sign classifier steering a robot in real time, BFS path planning through a projected maze, and LiDAR navigation on a TurtleBot2 in ROS.',
    tools: ['ROS', 'OpenCV', 'scikit-learn', 'Embedded Linux'],
    lead: 'embedded-vision-jetbot',
  },
  {
    level: 4,
    id: 'software',
    name: 'Software',
    title: 'Software you can try yourself.',
    body: 'An agent that explains why code changed, citing the commits behind it, and a browser app that turns hand signs into speech. Plus Android, desktop and web apps.',
    tools: ['Python', 'LangGraph', 'PyTorch', 'JavaScript', 'React'],
    lead: 'bllame',
  },
  {
    level: 5,
    id: 'cloud',
    name: 'Cloud',
    title: 'Serverless, and defined as code.',
    body: 'A fraud pipeline where Bedrock reads bank statements and explains every flag, a live sentiment stream on Kinesis, and a data engineering internship on Databricks.',
    tools: ['AWS', 'Terraform', 'Databricks', 'Docker'],
    lead: 'spottern',
  },
]

// What was built on a floor: its lead, then the projects that mostly live
// there, then the ones that only pass through it, newest first within each.
export function projectsOn(level: number): Project[] {
  const on = PROJECTS.filter((p) => p.floors.includes(level))
  const lead = STACK[level]?.lead
  const rank = (p: Project) => (p.slug === lead ? -1 : p.floors[0] === level ? 0 : 1)
  return on.sort((a, b) => rank(a) - rank(b) || byRecent(a, b))
}

export const rolesOn = (level: number) => EXPERIENCE.filter((j) => j.floor === level)

// "L2", the way a floor is written everywhere it is named
export const floorCode = (level: number) => `L${level}`

// --- skills ------------------------------------------------------------------

// Five groups, read straight off the two CVs' skills rows: the SWE CV's four
// in its order, then the EEE CV's hardware row.
export const SKILL_GROUPS = [
  {
    id: 'languages',
    label: 'Languages & Tools',
    // Both CVs' first rows, the languages first and then the tools.
    items: ['Python', 'SQL', 'C/C++', 'C#', 'Java', 'JavaScript', 'TypeScript', 'HTML/CSS', 'R', 'VHDL', 'MIPS Assembly', 'MATLAB', 'Git', 'Unity', 'Android', 'Figma', 'Embedded Linux', 'ROS'],
  },
  {
    id: 'frameworks',
    label: 'Frameworks',
    items: ['React', 'Next.js', 'Three.js', 'Tailwind CSS', 'Node.js', 'Express', 'FastAPI', 'JUnit', 'Spring Boot', 'Hibernate', 'ASP.NET'],
  },
  {
    id: 'cloud-devops',
    label: 'Cloud & DevOps',
    // The CV collapses the AWS services to the word "AWS" because a one-page
    // PDF has no room (Docker, Terraform and GitHub Actions sit here on the CV
    // too). The site names the services the CV's project bullets lean on, and
    // leaves out the plumbing (SNS, SAM, Amplify) so the row stays readable.
    items: ['AWS', 'Lambda', 'DynamoDB', 'S3', 'Bedrock', 'Kinesis', 'Textract', 'Comprehend', 'Docker', 'Terraform', 'GitHub Actions', 'Linux/Bash'],
  },
  {
    id: 'data-ai',
    label: 'Data & AI',
    // The SWE CV's own Data & AI row, as it is written there.
    items: ['Databricks', 'PySpark', 'PostgreSQL', 'PyTorch', 'scikit-learn', 'OpenCV', 'LangGraph', 'LangChain', 'Ollama', 'RAG', 'MCP'],
  },
  {
    id: 'hardware-eda',
    label: 'Hardware Tools',
    items: ['Altium Designer', 'LTSpice', 'Intel Quartus Prime', 'ModelSim', 'PSoC', 'Atmel AVR', 'Proteus', 'AutoCAD'],
  },
]

// Skills learnt outside any project, role or course, each with the line its
// notice in Skills shows. The last one is a hint: it works in the terminal,
// which the notice's tile opens.
export const SELF_STUDY: Record<string, string> = {
  'Next.js': '404: lecture not found',
  'ASP.NET': 'await Coffee.BrewAsync();',
  'Linux/Bash': '$ sudo hire-me',
}

// --- education ---------------------------------------------------------------

export const DEGREE = {
  id: 'uoa',
  school: 'University of Auckland',
  city: 'Auckland, NZ',
  period: 'Expected Graduation Nov 2027',
  award: 'Bachelor of Engineering (Honours) · Computer Systems Engineering',
  concentrations: 'Embedded Systems & Software Design',
  // The papers a reader scans for, in one line under the concentration
  // rather than the fourteen-row grid this used to be. Six names will wrap on
  // narrower screens, which is fine for a sentence of coursework; the rest of
  // the hardware papers are left out: the degree's own name has already said
  // "Computer Systems".
  coursework: [
    'Object-Oriented Programming',
    'Software Quality Assurance',
    'Data Structures & Algorithms',
    'Database Systems',
    'Software Architecture',
    'AI & Machine Learning',
  ],
  // skills from the degree that no project or role carries
  tech: ['R', 'MIPS Assembly', 'Git', 'JUnit', 'Spring Boot', 'Hibernate'],
  logo: './UoA.jpg',
}

export const SCHOOL = {
  id: 'pinehurst',
  school: 'Pinehurst School',
  city: 'Auckland, NZ',
  period: 'Aug 2018 - Dec 2023',
  award: 'High School Diploma',
  note: 'Cambridge International Education (CIE) IGCSE, AS, and A2 levels',
  // The diligence awards were the substance of the "multiple diligence awards"
  // line, so they are shown as the awards themselves — one chip per subject,
  // with the syllabus it was sat under.
  diligence: [
    { syllabus: 'AS', subject: 'Physics' },
    { syllabus: 'IGCSE', subject: 'Computer Science' },
    { syllabus: 'NCEA', subject: 'English' },
  ],
  logo: './pinehurst.jpeg',
}

// --- certifications ----------------------------------------------------------

// Grouped by level. Order within a group is oldest-earned first. The colour
// each one's issuer line takes is derived from its tier and issuer (see
// Certifications.tsx), so a new badge lands in the right ink by itself.
export const CERTS = [
  {
    id: 'solutions-architect',
    name: 'AWS Certified Solutions Architect - Associate',
    short: 'Solutions Architect',
    tier: 'Associate',
    issuer: 'AWS',
    date: 'Aug 2026',
    image: './saa.webp',
    description: 'Designs resilient, secure, cost-optimised architectures on AWS.',
    credlyUrl: 'https://www.credly.com/badges/c24fa5a9-1240-4555-8119-2e1decdf0a25/public_url',
  },
  {
    id: 'terraform-associate',
    name: 'HashiCorp Certified: Terraform Associate',
    short: 'Terraform Associate',
    tier: 'Associate',
    issuer: 'HashiCorp',
    date: 'Sep 2026',
    image: './terraform.webp',
    description: 'Provisions and manages infrastructure as code with Terraform.',
    credlyUrl: 'https://www.credly.com/badges/5e4289f2-8f20-4b81-b842-1b34501d85d4/public_url',
  },
  {
    id: 'cloud-practitioner',
    name: 'AWS Certified Cloud Practitioner',
    short: 'Cloud Practitioner',
    tier: 'Foundational',
    issuer: 'AWS',
    date: 'Apr 2026',
    image: './cloud.webp',
    description: 'Covers core AWS concepts, services and best practices.',
    credlyUrl: 'https://www.credly.com/badges/9865f524-64b4-45e4-9f56-8c226ec8308a/public_url',
  },
  {
    id: 'ai-practitioner',
    name: 'AWS Certified AI Practitioner',
    short: 'AI Practitioner',
    tier: 'Foundational',
    issuer: 'AWS',
    date: 'May 2026',
    image: './ai.webp',
    description: 'Covers AI/ML fundamentals and generative AI on AWS.',
    credlyUrl: 'https://www.credly.com/badges/e924df22-3bc9-48c2-847d-d6077a5551d0/public_url',
  },
]

export const CERT_TIERS = ['Associate', 'Foundational']

export type Cert = (typeof CERTS)[number]

// --- volunteering ------------------------------------------------------------

// The two student clubs, newest first. They have moved between Experience
// and Volunteering; CLUBS_IN_EXPERIENCE below says where they are now.
//
// `mark` is the club's name as the sand wordmark over them spells it. The two
// share "EB", which is the whole trick: KEB becomes WEB3 by turning one letter
// to sand and pouring it back as two (see components/SandMark.tsx).
export const CLUBS: {
  id: string
  mark: string
  role: string
  org: string
  // a line under the role, such as the team; optional
  detail?: string
  period: string
  image: string
  bullets: string[]
}[] = [
  {
    id: 'web3',
    mark: 'WEB3',
    role: 'Technical Team Lead',
    org: 'WEB3UOA',
    period: 'Oct 2026 - Present',
    image: './web3.jpg',
    bullets: [
      'Leading the **technical team**, using **technical workshops**, industry and social events, to serve a community of **500+ members**.',
      'Building **industry connections**, working with the events team, to grow engagement in Web3.',
    ],
  },
  {
    id: 'keb',
    mark: 'KEB',
    role: 'Academic Coordinator',
    org: 'Korean Engineering Body (KEB)',
    detail: 'Founding Member',
    period: 'Jul 2024 - Oct 2026',
    image: './KEB.webp',
    bullets: [
      'Co-founded an engineering community, working in a **17-member executive team**, to grow it to **170+ members**.',
      'Delivered **tutorial sessions** and supported academic event planning, to help **junior engineering students**.',
    ],
  },
]

// Trial: list the clubs in Experience, by date among the jobs, instead of at
// the top of Volunteering. false puts them back under the sand wordmark.
export const CLUBS_IN_EXPERIENCE = true

// What the Experience section lists, newest first: the jobs, and the clubs
// too while they are there. The page, the terminal and the chat all read this,
// so they agree on where a club is. Sorted by when a role started, then by
// when it ended, an ongoing one counting as latest.
const monthOf = (s: string) => {
  const m = s.match(/([a-z]{3})[a-z]*\s+(\d{4})/i)
  return m ? Number(m[2]) * 12 + MONTHS.indexOf(m[1].toLowerCase()) : Infinity
}
const startOf = (period: string) => monthOf(period.split(' - ')[0])
const endOf = (period: string) => monthOf(period.split(' - ')[1] ?? '')

export const EXPERIENCE_SHOWN = CLUBS_IN_EXPERIENCE
  ? [...EXPERIENCE, ...CLUBS].sort((a, b) => startOf(b.period) - startOf(a.period) || endOf(b.period) - endOf(a.period))
  : EXPERIENCE

// the clubs still listed under Volunteering
export const CLUBS_IN_VOLUNTEERING = CLUBS_IN_EXPERIENCE ? [] : CLUBS

// The competitions, oldest first (the section turns them round).
//
// One line a role. These were two CV bullets each, which is right on a PDF
// and wrong in a timeline step: every extra line stretches the step. The CV is one
// click away in the navbar for anyone who wants the full pair.
export const ROLES: {
  id: string
  title: string
  detail?: string
  org: string
  period: string
  image: string
  description: string
  link?: { label: string; href: string }
}[] = [
  {
    id: 'ieee-nzro-2025',
    title: 'Full-time Student Volunteer',
    org: 'IEEE · NZRO 2025',
    period: 'Jul 2025',
    image: './IEEE.webp',
    description:
      '40+ hours on operations and logistics at the New Zealand Robot Olympiad 2025.',
  },
  {
    id: 'nzpmc',
    title: 'Logistics Team Member',
    org: 'The NZPMC Ltd · NZPMC 2025',
    period: 'Jul 2025',
    image: './nzpmc.jpeg',
    description:
      'Logistics team for the New Zealand Physics and Math Competition 2025.',
  },
  {
    id: 'cares-wro-2026',
    title: 'Competition Staff',
    org: 'CARES · WRO 2026',
    period: 'May 2026',
    image: './cares.jpeg',
    description:
      'Volunteered with CARES at the World Robot Olympiad 2026.',
  },
  {
    id: 'ieee-nzro-2026',
    title: 'Competition Staff',
    org: 'IEEE R&A · NZRO 2026',
    period: 'Jul 2026',
    image: './ieee_r&a.webp',
    description:
      'Official staff at the New Zealand Robot Olympiad 2026, leading operations.',
  },
]

// --- about -------------------------------------------------------------------

// Every line here is verifiable further down the page: the roles in
// Experience, the placements in Projects, the certificates in Certifications, the
// counts from those lists themselves — which is why the counts are computed
// rather than typed.
//
// Ordered as the grid reads, two to a row: the two placements first, because
// they are the hardest claims to fake; then the certificates and the project
// count, which back up the breadth; then the two posts held, which are the
// context for all of it. The volunteering stays out: it is a section of its
// own further down.
export const HIGHLIGHTS = [
  'Top 8 finalist · AWS×BNZ AI Hackathon',
  '3rd place · ECSE Design Competition',
  `${CERTS.length} devops certifications · AWS and IaC`,
  `${PROJECTS.length} projects across AI, Robotics & Cloud`,
  'Data Engineer Intern @ Mercury NZ',
  'Research Trainee @ UoA CARES',
]
