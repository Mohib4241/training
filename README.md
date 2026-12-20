# Learning Academy

A training tool for facilities-management (FM) teams, in two services: **Soft Services** and **Hard Services**.

1. **Learn the equipment.** Machines as 3D models you can turn, open out and run: a dry and a wet vacuum cleaner and a scrubber (Soft Services), and the Hard Services machines (motors, an alternator, an insulation tester, a multimeter and HVAC). The training names no maker and no model: every machine is a general example and its figures are typical ones.
2. **Practise maintenance.** Each maintenance task is shown first by two demonstration hands, then done step by step with the mouse or touch. A voice guide reads the steps in English or Hinglish.
3. **Work the checklists.** Inspection and maintenance checklists for every machine.

Everything is drawn in code. The site ships no photos and uses no camera or microphone; the only sensors it can read are a headset's own, through WebXR, and only after you press Enter VR. Scripts, styles and fonts come from this site only, and the page makes no request to any other address.

## Open to everyone

There is no sign-in. Anyone who opens the site sees the Home page, Soft Services and Hard Services, and can open every machine, lesson and checklist.

## The voice guide (English and Hinglish)

The guide is a spoken, highlighted tour: a ring goes round the control being explained, the words stay on a small card (Back, Next, Stop) and the voice reads them.

- **It starts by itself.** On arriving at Home, a machine page, a maintenance checklist, or the Hard Services equipment and checklist lists, the tour begins about 0.75 s after the page is ready. Esc, **Stop guide** or the card's **Stop** ends it; pressing or typing on the page yourself before it starts cancels it for that visit. It starts once per visit, never in a hidden tab and never with reduced motion. **Auto guide: On/Off** in the guide controls turns it off for good (saved in the browser).
- **Languages.** The default is **Hinglish** (Hindi words in Roman letters on screen, a Hindi voice); the language list in the guide controls switches to English, and a saved choice is kept. Hinglish exists only in the guide: every other screen is English.
- **Sound is locked on a cold first load.** Browsers allow sound only after a tap or key press. If the guide starts before that, it shows a **Tap to start the guide** button and waits for the tap. Moving around the app by clicking never hits this.
- **Recordings.** Hinglish lines are recorded clips (`src/assets/audio/hi-<hash>.mp3`, fetched only when a step is spoken, so they are not part of the first load). Machine lines in English have clips too; **English lines of the Home and Hard Services list tours have no clip, and the browser voice reads them.** A line is found by a hash of its exact words, so a changed line has no clip until it is recorded again.
- **Recording missing Hinglish clips** with nothing to download, on a Mac: `node --import ./scripts/jsx-loader.mjs scripts/make-guide-audio-say.mjs` (uses the built-in Hindi voice `say -v Lekha` and `ffmpeg`; existing clips are kept; delete a file to record it again). `scripts/make-guide-audio.py` is the older, model-based recorder.

## Run it

Node 18 or newer.

```sh
npm install
npm run build     # builds the site into dist/
npm run serve     # serves dist/ at http://127.0.0.1:5173
```

| Command | What it does |
|---|---|
| `npm run build` | Builds the app into `dist/`: `index.html` at the root, hashed files under `static/`, each also saved as `.br` and `.gz`. |
| `npm run serve` | Serves `dist/` with the same security headers as production. Set `PORT` to change the port. |
| `npm run dev` | A quicker build (lighter compression), then serves it. |
| `npm test` | Runs every test in `tests/`. |
| `npm run check` | Syntax-checks the build script, the server and the source files. |

## Pages

Every page has its own address, so back, forward, reload and shared links work.

| Address | Page |
|---|---|
| `#home` | Home |
| `#dry-vacuum`, `#wet-vacuum` | Dry and wet vacuum cleaners; add `/maintenance` for the maintenance practice |
| `#scrubber` | Scrubber; add `/maintenance` for its inspection lesson |
| `#hard-services`, `#hard-maintenance` | Hard Services equipment and maintenance lists |
| `#equipment/<id>` | A Hard Services machine; add `/experiment` or `/maintenance/<n>` |

## How the code is laid out (MVC)

| Layer | Folder | What is in it |
|---|---|---|
| Model | `src/models/` | Routes, catalogue and lesson content. Pure data and rules, no React. |
| View | `src/views/` | Layout, pages, equipment screens, 3D viewers, the shared 3D look (`look/`) and styles. |
| Controller | `src/controllers/` | Router, shell, the install prompt, the voice guide, and `autoguide` (when the guide starts by itself). |
| Service | `src/services/` | The service worker and install prompt, lazy screen loading, guide audio. |

```text
src/App.jsx, src/main.jsx       composition root and entry point (src/sw.js is the service worker)
src/models/                     route.model, catalogue.model, content ...
src/views/                      layout/ pages/ screens/ equipment/ sim3d/ look/ components/ styles/
src/controllers/                router, shell, install, guidance, intent, screen
src/services/                   pwa.service, screens.service, guide.service, pagetour.service, guide-audio
src/assets/                     favicon.svg, icon.svg, audio/ (voice-guide clips)
build.mjs, server.mjs           esbuild build into dist/, and the static server with security headers
render.yaml                     Render static site (same headers as server.mjs)
scripts/                        jsx-loader.mjs, voice-recording scripts
tests/                          node:test suites (npm test)
docs/                           ARCHITECTURE.md, DEVELOPMENT_GUIDELINES.md
```

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (layers, route flow, decisions) and [docs/DEVELOPMENT_GUIDELINES.md](docs/DEVELOPMENT_GUIDELINES.md) (the rules).

## Add a machine

1. Describe it: a Hard Services machine is a new entry in `hardModules` in `src/models/hard-content.jsx` (id, name, path, parts, inputs, checks, checklists in `hard-checklists.jsx`); a vacuum goes in `vacuumModules` in `soft-content.jsx`.
2. Put it in the menu and on Home: `HARD_TREE` follows `hardList` by itself; Soft machines are added by hand to `SOFT_TREE` and `TRACKS` in `src/models/catalogue.model.jsx`.
3. Register it for access: add it to `MACHINES` in `src/models/access.model.jsx` (Hard machines follow `hardList` automatically).
4. Keep the name generic (no maker or model), run `npm test` and fix the counts the tests assert.

## Deploy on Render

Create a Static Site from this repository, or use the Blueprint: `render.yaml` runs `npm ci --include=dev && npm run build`, publishes `dist/` and sets the security headers (Node 22, branch `main`). Anywhere else, serve `dist/` with the same headers listed in `server.mjs`.

## Verified results

Run on Node 26.7.0 and npm 11.6.2:

- `npm run check`: clean.
- `npm test`: 210 tests, all passing.
- `npm run build`: first load 413.7 KB raw, 117.8 KB gzip, 101.8 KB brotli, under the 125 KB limit.
- `npm run serve`: answers `200` on `/` with the headers above.

## Theme

Colours follow the Learning Academy look of the live site: a deep teal sidebar (`#12343e`), a teal accent (`#087e83`) and an amber call to action. The `--lv-*` and `--lk-*` tokens at the top of `src/views/look/look.css`, and the rules in `src/views/styles/style.css`, set the palette.

## Hosting

`render.yaml` describes a static site: build with `npm run build`, publish `dist/`. Files under `/static/` have a content hash in their name and are cached for a year; `index.html` is always revalidated. The Content-Security-Policy allows this site's own files only (`connect-src 'self'`), and the Permissions-Policy turns the camera, microphone and location off and allows the headset session (`xr-spatial-tracking`) for this site only.

## Trying the VR mode

The maintenance checklist can be practised in a headset (Meta Quest 2, 3 or 3S, Quest Browser). It is opt-in: nothing XR loads until you press Enter VR. You use your own hands (pinch to grab, fingertip to press) or the controllers. The headset tracks them itself; the page never opens a camera. Mouse and touch practice is unchanged.

1. WebXR needs a secure context (HTTPS). Open the Render URL of the deployed site in the Quest Browser.
2. For local testing, `http://localhost` counts as secure, but a Quest on the same Wi-Fi opening `http://<LAN-IP>:port` does NOT: the Enter VR button will not appear. Either use the Render URL, or plug the Quest in over USB and run `adb reverse tcp:PORT tcp:PORT`, then open `http://localhost:PORT` in the headset, or use an HTTPS tunnel.
3. Open Equipment, pick a machine and its Maintenance checklist, then press Enter VR and accept the headset prompt.
4. Pull the plug, take out the clip or filter with the same steps as on screen. Use the panel in front of you for Next, Back and Exit.

`xr-spatial-tracking=(self)` only lets this page itself start a session. It adds no origin to the Content-Security-Policy, which is unchanged, and the camera and microphone stay switched off. The XR code is procedural (no downloaded hand or controller models) and lives in a lazy chunk.

## Limits

The machines are teaching models, not service drawings. Completing a practice does not authorise anyone to service real equipment. Follow the equipment manual, your site procedures and the limits of your training.
