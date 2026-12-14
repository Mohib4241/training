# Training Academy

A training tool for facilities-management (FM) teams, in two services: **Soft Services** and **Hard Services**.

1. **Learn the equipment.** Machines as 3D models you can turn, open out and run: a dry and a wet vacuum cleaner and a scrubber (Soft Services), and the Hard Services machines (motors, an alternator, an insulation tester, a multimeter and HVAC). The training names no maker and no model: every machine is a general example and its figures are typical ones.
2. **Practise maintenance.** Each maintenance task is shown first by two demonstration hands, then done step by step with the mouse or touch. A voice guide reads the steps in English.
3. **Work the checklists.** Inspection and maintenance checklists for every machine.

Everything is drawn in code. The site ships no photos and uses no camera or microphone. Scripts, styles and fonts come from this site only, and the page makes no request to any other address.

## Sign-in and access control

Three accounts (`src/models/users.model.jsx`); their salts and hashes are settings, not code (see "Accounts" below):

| Username | Role | Opens |
|---|---|---|
| `soft` | Soft Services | Soft Services only |
| `hard` | Hard Services | Hard Services only |
| `admin` | Both | Soft and Hard Services |

The owner of the demo has the passwords. Only salted PBKDF2-SHA256 hashes (210000 rounds, a random salt per user) are used, and they come from environment settings; the plaintext is never stored. To make a pair for a new password:

```sh
npm run hash-password -- soft 'the-new-password'
```

and set the two printed lines (see "Accounts" below). After a correct password the app issues two signed tokens (HS256, `src/models/token.model.jsx`):

| Token | Lasts | Kept in | Use |
|---|---|---|---|
| Access | 15 minutes | memory only | proves the session; renewed about 30 seconds before it ends, and when a sleeping tab wakes up |
| Refresh | 2 days from the sign-in (a replacement keeps the same end, so it never slides) | `localStorage` | trades for a new access token after a reload; refused if forged, expired or for an unknown user |

Neither token holds a role: the role is looked up again from the username. Sign out removes both. The signing key is the `SESSION_KEY` setting (`npm run session-key` makes one). The key is baked into the public bundle like the hashes, so this proves the flow, not security: anyone who reads the bundle can sign a token. A server that keeps the key would make the same tokens safe.

**Why a session can end on reload:** the refresh token is checked against `SESSION_KEY`, so a deploy or build with a different (or missing) key signs everyone out, and so does clearing the site's storage. Keep the same `SESSION_KEY` across deploys. When the browser cannot store on the device (some private modes) the tab's own storage is used, so a reload still keeps you in; when it cannot check a token at all (no WebCrypto, an `http` address that is not `localhost`) the token is kept rather than thrown away. Signing in or out in one tab is followed by the other tabs.

**Be clear about what this is:** a demo gate, not security. The hashes ship in the public JavaScript, so anyone can read them and guess passwords offline, or edit the code in their own browser. The kept session is a signed refresh token, but its key is in the bundle, so anyone who reads the bundle can sign one for `admin` and skip the password. There is no limit on sign-in attempts either. Real protection needs a backend that checks the password and decides what each person may be sent.

Access follows `src/models/access.model.jsx`: `makeAccess(role).can(item)`, `canOpen(access, route)`, `visibleTree` and `visibleTracks`. Every route, sidebar link and home link is checked against it. A role that opens an address it may not see gets the "not part of your role" page; an unknown role sees nothing.

## Run it

Node 18 or newer. Sign-in uses WebCrypto, which browsers allow on `https` and on `localhost`.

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
| `npm run hash-password -- soft 'pw'` | Prints a salt and hash for a new password. |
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
| Model | `src/models/` | Routes, catalogue, access, users and password hashing, lesson content. Pure data and rules, no React. |
| View | `src/views/` | Layout, pages, equipment screens, 3D viewers, the shared 3D look (`look/`) and styles. |
| Controller | `src/controllers/` | Router, shell, sign-in and session hooks, access, the install prompt, the voice guide. |
| Service | `src/services/` | The kept session, service worker and install prompt, lazy screen loading, guide audio. |

```text
src/App.jsx, src/main.jsx       composition root and entry point (src/sw.js is the service worker)
src/models/                     access.model, users.model, password.model, route.model, catalogue.model, content ...
src/views/                      layout/ pages/ screens/ equipment/ sim3d/ look/ components/ login/ styles/
src/controllers/                router, auth, access, shell, install, guidance, intent, screen
src/services/                   session.service, pwa.service, screens.service, guide-audio
src/assets/                     favicon.svg, icon.svg, audio/ (voice-guide clips)
build.mjs, server.mjs           esbuild build into dist/, and the static server with security headers
render.yaml                     Render static site (same headers as server.mjs)
scripts/                        hash-password.mjs, jsx-loader.mjs, voice-recording scripts
tests/                          node:test suites (npm test)
docs/                           ARCHITECTURE.md, DEVELOPMENT_GUIDELINES.md
```

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (layers, route, auth and access flow, decisions) and [docs/DEVELOPMENT_GUIDELINES.md](docs/DEVELOPMENT_GUIDELINES.md) (the rules).

## Accounts: salts and hashes are settings

The repository holds no password, salt or hash. Each account (`soft`, `hard`, `admin`) needs two settings, `<NAME>_SALT` and `<NAME>_HASH`, and the app needs one `SESSION_KEY` (seven in all, see `.env.example`). `build.mjs` reads them from the environment (or a local, git-ignored `.env`) and puts them in the bundle, so set them before every build. If one is missing, that account cannot sign in; if all are missing, the sign-in page says the accounts are not set up.

1. Make a pair: `npm run hash-password -- soft 'the-password'` prints `SOFT_SALT=...` and `SOFT_HASH=...`.
2. Locally: paste the lines into `.env`. On Render: add them under Environment, then redeploy (a static site bakes them in at build time).
3. A new role also needs an entry in `ACCOUNTS` in `src/models/users.model.jsx`, and in `SECTIONS_OF` and `ROLES` in `src/models/access.model.jsx`.
4. Run `npm test`. The tests make their own salts from the demo passwords; they never read `.env`.

The built files still contain the hashes, so this keeps them out of Git, not out of the browser.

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

Colours come from CSS custom properties. The `--lv-*` tokens at the top of `src/views/look/look.css` set the palette (navy surfaces, a green primary, gold as an accent). Change a token and every screen follows.

## Hosting

`render.yaml` describes a static site: build with `npm run build`, publish `dist/`. Files under `/static/` have a content hash in their name and are cached for a year; `index.html` is always revalidated. The Content-Security-Policy allows this site's own files only (`connect-src 'self'`), and the Permissions-Policy turns the camera, microphone and location off.

## Limits

The machines are teaching models, not service drawings. Completing a practice does not authorise anyone to service real equipment. Follow the equipment manual, your site procedures and the limits of your training.
