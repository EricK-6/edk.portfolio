# Personal Portfolio

Hey, I'm **Dohyun (Eric) Kim**, a Computer Systems Engineering (Hons) student at the University of Auckland. This is the personal site I built to show what I've worked on and to share my CV and projects.

🔗 **Live at [erickk.cloud](https://erickk.cloud/)**

It's four pages, each one a normal scrolling document, and one idea runs through all of them: the motto, **from silicon to serverless**, taken literally.

- **Home** (the ride, About, Experience, a drum machine), **Projects** (projects, skills), **Background** (education, certifications, volunteering) and **Contact**. Every section keeps its own anchor, so `#skills` opens the Projects page and scrolls to Skills.

- **The ride.** The home page opens on a live circuit board with my name on it. Scrolling pushes one signal off a pin of the ATmega328P and up through six floors: silicon, logic, firmware, robotics, software, cloud. Each floor is drawn in code from the work I did on it (the energy monitor's display, Flappy Universe's real LFSR taps, a UART frame that spells my initials, a maze being searched, SLOTLY's own constraint, Fivean's hand landmarks, bLLaMe's commit graph, Spottern's pipeline), and the ride ends by climbing through the clouds onto the paper the rest of the site is printed on. It is Three.js, loaded as its own chunk after first paint.
- **The stack is a system, not a hero image.** The same six floors answer to `stack` in the terminal, which lists what I built on each, and `floor 3` rides the home page up to one. Which projects are on which floor is read from `content.ts`.
- **Projects sit on three shelves:** awarded, self-initiated and university, with a switcher that stays in view as you scroll. Details and build logs (the brief, the architecture, what went wrong, how it ended) open in place, and picking a tech on a project or in Skills lights up everything built with it. A skill used in a role or the degree says where in a notice with the logo.
- **A robot at the desk.** About has a small one modelled on Winnie, the robot that placed third at the ECSE Design Competition. It follows your pointer, blinks, and waves when you press it.
- **Off the clock.** I drum, so the home page keeps a drum machine: sixteen steps, four voices, every sound synthesised with the Web Audio API, and a pattern is one copyable link.
- **Everything below the ride is paper.** A flat off-white document, a narrow reading measure, hairline rules between sections, and a header that lists the four pages and underlines the one you're on. Every page ends at the lake: the photograph from Queenstown that used to be the hero is now the footer.
- **Command palette** (`Cmd`/`Ctrl + K`) and a **terminal** (`Ctrl + \``) that browses the page as a filesystem: `ls`, `cd` (it opens the right page and scrolls there), `cat`, `grep`, pipes, `stack`, `floor 3`, `open spottern` (opens its build log), `./spottern` (a replay of the pipeline). It works like a normal shell: you type, it prints, and `help` lists the commands.
- **A chat helper** (bottom right) answers questions about me from the site's own words, cheapest step first: rules built from `content.ts`, then a small embedding model that runs in the browser (loaded only once someone types their own question), then a language model on a Cloudflare Worker that reads only a fact sheet of the site. See [`worker/README.md`](worker/README.md).
- **The page never fights the scroll.** There's no wheel hijacking and no snap. The ride is a `position: sticky` stage inside a tall section: the scroll is only ever read, never taken over, so the scrollbar, `Cmd+F`, the keyboard and Back all behave. An earlier version of this site reinterpreted the wheel as travel between sections, and that cost all four.
- **It steps aside.** With reduced motion on, on a window too short to hold it, or with no WebGL, the ride becomes a still board (or none) and the six floors become a plain list with the same words and links. Add `?flat` to the URL to see that version.

---

## Built with

- [Vite](https://vitejs.dev/) + [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Three.js](https://threejs.org/) for the ride and the robot in About, loaded lazily so neither holds up the first paint
- The Web Audio API for the drum machine: no samples, no library
- [Transformers.js](https://huggingface.co/docs/transformers.js) for the chat's in-browser matcher, in a Web Worker
- Hosted on **GitHub Pages**, deployed automatically with GitHub Actions

The site itself is static: all the content lives in one file, `src/content.ts`, and the contact form runs through [Formspree](https://formspree.io/). The one backend is the chat's Cloudflare Worker in `worker/`, on the free tier. It's optional: with `VITE_CHAT_API` unset, the chat keeps its first two steps and skips the language model.

## Running it locally

```bash
npm install      # first time only
npm run dev      # start the dev server
```

Then open http://localhost:5173.

## Building for production

```bash
npm run build      # type-checks (tsc --noEmit), then outputs the static site into dist/
npm run preview    # serve that build locally to double-check it
npm run typecheck  # tsc --noEmit on its own
npm run lint       # eslint .
```

## Deploying

I let GitHub handle this. Every time I push to `main`, [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs the linter and the build, then publishes `dist/` to the `gh-pages` branch, so the live site updates on its own — no manual step.

If I ever need to push a build by hand:

```bash
npm run deploy     # reinstalls node_modules from the lockfile, builds, then publishes dist/
```

> **On `base`:** `vite.config.ts` uses `base: './'`, so every asset path is relative and the same build works at a domain root or under a subpath. The domain itself is set by `public/CNAME`.

## How it's laid out

```
├── .github/workflows/deploy.yml   # lint, build and deploy on push to main
├── scripts/make-og.mjs            # regenerates public/og-image.jpg (see its header)
├── public/                        # served as is: images, clips and PDFs, plus the files below
│   ├── 404.html                   # also catches guessed URLs: /cv, /projects, /spottern …
│   ├── CNAME                      # the custom domain, erickk.cloud
│   ├── CV_SWE.pdf                 # the two CVs the navbar links to
│   ├── CV_EEE.pdf
│   ├── qt.jpg / qt.webp           # the lake, now the footer of every page (+ qt-sm.* for small screens)
│   ├── og-image.jpg
│   └── robots.txt / sitemap.xml
├── src/
│   ├── App.tsx                    # the four pages, and which sections each holds
│   ├── content.ts                 # every word and link the site shows, and the six floors (see below)
│   ├── analytics.ts               # GoatCounter click events (data-track="…")
│   ├── ride/                      # the ride's scene, in three.js
│   │   ├── timeline.ts            # the ride's clock, in beats: what happens when, shared with the page
│   │   ├── scene.ts               # camera, shaders, the signal, the sky
│   │   ├── plates.ts              # the six floors' artwork, drawn in code
│   │   ├── pen.ts                 # the 2D pen that draws a floor and its signal paths
│   │   └── lfsr.ts                # Flappy Universe's LFSR, used by the logic floor
│   ├── about/robot.ts             # the robot in About, the only other place three.js is imported
│   ├── chat/                      # the chat helper's three steps
│   │   ├── bot.ts                 # rules: instant answers built from content.ts
│   │   ├── semantic.ts            # the in-browser matcher (semantic.worker.ts runs the model)
│   │   ├── llm.ts                 # streams an answer from the Worker
│   │   └── facts.ts               # the fact sheet the Worker's model reads
│   ├── shell/                     # the terminal's brain: a filesystem built from content.ts, commands, replays
│   ├── main.tsx
│   ├── router.ts                  # picks the page from the URL hash and lands on the section
│   ├── sitemap.ts                 # the pages, their sections and their labels, in one place
│   ├── techFilter.ts              # pick a tech on a tag or in Skills, and the projects built with it light up
│   ├── sand.ts                    # one word turning into another, as sand (SandMark.tsx)
│   ├── useOnScreen.ts             # loads clips late and pauses them off screen
│   ├── useAucklandTime.ts         # what time it is where I am, for About and the footer
│   ├── afterFirstPaint.ts         # holds back the ride, terminal and command menu until the page has painted
│   ├── press.ts                   # says "Tap" on a touch screen and "Click" anywhere else
│   ├── index.css                  # Tailwind + my shared component classes + the ride's stage
│   └── components/
│       ├── Navbar.tsx             # masthead + contents index (turns light while over the ride)
│       ├── Ride.tsx               # the pinned stage: name, captions, gauge, and scroll into beats
│       ├── Motto.tsx              # "From silicon to serverless." where the ride ends
│       ├── Divider.tsx            # the rule between sections
│       ├── About.tsx
│       ├── Experience.tsx
│       ├── Drums.tsx              # off the clock: the drum machine
│       ├── Projects.tsx           # the three shelves, their switcher, details and build logs
│       ├── Skills.tsx
│       ├── Education.tsx
│       ├── Certifications.tsx     # cert cards that link out to Credly
│       ├── Volunteering.tsx
│       ├── Contact.tsx            # Formspree contact form
│       ├── Footer.tsx             # the lake, and what time it is in Auckland
│       ├── CommandPalette.tsx     # Cmd/Ctrl + K
│       ├── ChatDock.tsx           # the chat helper (src/chat does the work)
│       ├── TerminalDock.tsx       # the terminal drawer (src/shell does the work)
│       ├── Cursor.tsx             # the dot-and-trail cursor (fine pointers only)
│       ├── Section.tsx            # shared section wrapper
│       ├── RankFigure.tsx         # a placing or a count, set large ("3rd", "Top 8")
│       ├── SandMark.tsx           # the clubs' wordmark in Volunteering, when they are listed there
│       ├── Chevron.tsx            # the mark on anything that opens in place
│       ├── emphasise.tsx          # turns **bold** in content.ts into emphasis
│       └── Reveal.tsx             # scroll-into-view animation
├── worker/                        # the chat's Cloudflare Worker (its own README)
├── tailwind.config.js
├── tsconfig.json
├── vite.config.ts
└── package.json
```

## Editing the content

Everything the site says lives in **`src/content.ts`**: profile links, the two résumés, the intro's rotating phrases, projects (with their build logs), experience, skills, education, certifications and volunteering. Edit a line there and every place that shows it agrees: the section, the terminal, the command palette and the chat's own answers. The counts in About are computed from the lists. The one exception is the chat's language model, which reads a fact sheet bundled into the Worker, so run `npm run chat:deploy` after an edit.

Every project and experience bullet has the same form: did X, using Y, to achieve Z, with a number where I can back one up. `**bold**` marks the stack and the numbers.

Each project also names the floors of the stack it was built on (`floors: [2, 3]`, the one it mostly lives on first), and each floor's own words live in `STACK` in the same file. That is all the ride and the terminal's `stack` need: add a project with its floors and it appears on the right floor in both.

For a project's media, drop the file into `public/` and set `image` (and `video`, if there is a clip) on its entry. Each project's `slug` is its anchor (`erickk.cloud/#spottern`), so don't rename one lightly.

## Updating my CV

Both CVs (`CV_SWE.pdf` and `CV_EEE.pdf`) live in `public/` and are committed to the repo — the Résumé menu in the navbar links straight to them. To update one, just replace the PDF in `public/` and push.

## A few notes to self

- The palette is locked light: there's no theme toggle, and no `dark:` classes in the markup. The ride is dark on purpose and carries its own colours.
- The ride's pace is one number, `BEAT_VH` in `src/ride/timeline.ts`: how much scrolling one beat costs. Everything else in that file is when things happen, in beats.
- The ride sets `data-sky` on `<html>` (`dark` or `light`); the navbar, the cursor, the chat and the pop-up panels read it from CSS. Nothing else should need to know.
- A floor's artwork is drawn by `src/ride/plates.ts` onto two canvases: what you see, and a map of how far along each wire every pixel is. The second is what lets pulses run along traces and lets the scroll light the signal's route.
- `public/404.html` redirects guessed URLs before painting. It can't import `content.ts`, so if a project's `slug` changes, update its list there too.
- Clicks worth counting carry `data-track="name"`; one listener in `analytics.ts` reports them to GoatCounter as events (localhost is never counted).
- Anchor offsets are `scroll-padding-top` on `<html>`, in one place. Don't also add `scroll-mt` to sections, because the two add up. The project shelves, the projects and the contact fields use a little on purpose, to clear the shelf switcher and to show a field's label.
- The contact form posts to Formspree (set by `FORMSPREE_ENDPOINT` in `Contact.tsx`), with a plain `mailto:` fallback underneath it.
- Both CVs in `public/` are public once the site is deployed — if I don't want my phone number scraped, I can keep redacted PDFs in `public/` and the full ones to myself.
