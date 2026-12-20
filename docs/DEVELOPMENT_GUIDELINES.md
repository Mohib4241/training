# Development guidelines

## 1. Language and style

- ES modules, `const`/`let`, JSX files end in `.jsx`. The code is dense; comments say why, not what.
- English, plain and short, everywhere except the voice guide, which also speaks Hinglish (guide files only). Mouse and touch, plus the opt-in headset session of the maintenance practice.
- Write no manufacturer or model names in Soft or Hard Services text. Head specs with "Typical ...".
- Never add co-author or tool-attribution trailers to files or commits.

## 2. Folder ownership

| Folder | Holds |
|---|---|
| `src/models/` | Pure rules and data. No React, no DOM, no `window`. |
| `src/views/` | JSX and CSS. Keep decisions in a model. |
| `src/controllers/` | Hooks and glue between models, services and views. |
| `src/services/` | Browser storage, service worker, lazy loading, audio. |
| `scripts/` | the JSX test loader, voice-recording scripts. |
| `tests/` | `node:test` suites, one `*.test.mjs` per area. |

## 3. Invariants

1. First load stays under 125 KB gzip. Import `three`, equipment screens and large views lazily.
2. 100% procedural visuals: no `.png`, `.jpg`, `.webp`, `.wasm`, no Web Workers, no camera or microphone APIs. One precise exception: a WebXR `immersive-vr` session, started only by the Enter VR click, with no `getUserMedia`, no `<video>`, no downloaded models (no `XRHandModelFactory` or `XRControllerModelFactory`), code in a lazy chunk under `src/views/sim3d/xr/`, everything drawn procedurally.
3. `server.mjs` and `render.yaml` carry identical security headers; `connect-src` is `'self'` only. Edit both together.

## 4. Adding things

- **A machine:** see "Add a machine" in the README.

## 5. Tests and delivery

Before a push run, in this order:

```sh
npm run check
npm test
npm run build
```

`npm test` runs `node --import ./scripts/jsx-loader.mjs --test tests/*.test.mjs`. The loader lets Node import `.jsx` models directly. `tests/docs.test.mjs` fails if the README names a script that `package.json` lacks or a path that does not exist.

Commits are made by the repository owner under their own name.
