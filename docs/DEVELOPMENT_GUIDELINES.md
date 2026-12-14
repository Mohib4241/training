# Development guidelines

## 1. Language and style

- ES modules, `const`/`let`, JSX files end in `.jsx`. The code is dense; comments say why, not what.
- English only, plain and short. Mouse and touch only.
- Write no manufacturer or model names in Soft or Hard Services text. Head specs with "Typical ...".
- Never put a plaintext password in `src/`, `scripts/`, `docs/` or the README. Plaintext appears only in tests, which use the owner's demo values.
- Never add co-author or tool-attribution trailers to files or commits.

## 2. Folder ownership

| Folder | Holds |
|---|---|
| `src/models/` | Pure rules and data. No React, no DOM, no `window`. |
| `src/views/` | JSX and CSS. No access decisions: ask a model. |
| `src/controllers/` | Hooks and glue between models, services and views. |
| `src/services/` | Browser storage, service worker, lazy loading, audio. |
| `scripts/` | `hash-password.mjs`, the JSX test loader, voice-recording scripts. |
| `tests/` | `node:test` suites, one `*.test.mjs` per area. |

## 3. Invariants

1. First load stays under 125 KB gzip. Import `three`, equipment screens and large views lazily.
2. 100% procedural visuals: no `.png`, `.jpg`, `.webp`, `.wasm`, no Web Workers, no camera or microphone APIs.
3. `server.mjs` and `render.yaml` carry identical security headers; `connect-src` is `'self'` only. Edit both together.
4. Every new page or machine is added to `access.model.jsx` (`routeItems` and `MACHINES`) so `canOpen` covers it.

## 4. Adding things

- **A user:** `npm run hash-password -- soft 'the-password'`, set the printed `<NAME>_SALT` and `<NAME>_HASH` in `.env` and on the host (add the account to `ACCOUNTS` in `src/models/users.model.jsx` if it is new), and map the role in `SECTIONS_OF` in `access.model.jsx` if it is a new role. Add a test.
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
