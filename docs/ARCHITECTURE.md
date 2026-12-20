# Architecture

## 1. What it is

Learning Academy is a single-page React 19 app with Three.js 3D machines, built by esbuild into a static `dist/` folder. It has two sections, Soft Services (dry vacuum, wet vacuum, scrubber) and Hard Services (six electrical and MEP machines), and three hard-coded demo accounts that decide which section a person may open. There is no backend, no database and no network call other than loading its own files.

## 2. Layers (MVC)

| Layer | Folder | Rule |
|---|---|---|
| Model | `src/models/` | Data and rules. Pure: no React, no DOM. This is where routes, the catalogue and lesson content live, so every rule can be tested without a browser. |
| View | `src/views/` | What is drawn: `layout/` (shell, sidebar), `pages/` (Home, Catalogue), `screens/` and `equipment/` (the 3D machine screens), `sim3d/` (maintenance practice stage and demonstration hands), `look/` (the shared 3D look and the `--lv-*` tokens), `styles/`. A view decides nothing about who may see it. |
| Controller | `src/controllers/` | Hooks and glue that join models to views: `router.controller` (hash to route), `shell.controller`, `install.controller`, `guidance`, `intent.controller`, `screen.controller`. |
| Service | `src/services/` | Things that touch the browser: `pwa.service` (service worker, install prompt), `screens.service` (lazy equipment screens), `guide-audio`. |

`src/App.jsx` is the composition root and `src/main.jsx` the entry point.

## 3. Route flow

1. The address bar holds a hash such as `#equipment/insulation-tester/maintenance/2`.
2. `router.controller` reads `location.hash` and calls `parseRoute` (`route.model`), which returns `{page, machine, view, checklist}`. An unknown hash becomes `{page:'home'}`; `#robots`, `#admin` and `#get-app` no longer exist and also land on home.
3. `App` calls `describeRoute` for the title and breadcrumb, and `Page` picks the view. Every route is open: there is no sign-in and no access check.
4. Equipment pages go to `EquipmentScreen`, which is loaded lazily. `screens.service` creates each screen once, keeps its DOM node, and frees the GPU when the learner leaves.

## 4. Build and lazy loading

`build.mjs` bundles with esbuild (code splitting, content-hashed names under `static/`, `.br` and `.gz` copies) and prints the first-load size. The budget is under 125 KB gzip for html, css, the entry and the preloaded chunks. To stay under it, `three`, `look/bloom`, the equipment screens, the catalogue, Home, Login and the install banner are all imported lazily. Run `npm run build` to see the current figure.

`server.mjs` serves only the files found in `dist/` (an allowlist), with the security headers below. `render.yaml` sets the same headers for the hosted static site. The two must stay identical, and `tests/delivery.test.mjs` compares them.

| Header | Value |
|---|---|
| Content-Security-Policy | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'` |
| Permissions-Policy | `camera=(), microphone=(), geolocation=(), xr-spatial-tracking=(self)` |
| Referrer-Policy, X-Content-Type-Options | `strict-origin-when-cross-origin`, `nosniff` |

Lazy VR files under `src/views/sim3d/xr/` (loaded by dynamic `import()` on Enter VR; `tests/xr-delivery.test.mjs` checks they stay in one lazy chunk):

- `session.jsx`: `xrAvailable()` and `createXRSession()` (reference space, per-frame loop, end).
- `interaction-xr.jsx`: `createXRInteraction()` runs the same task rules with pinch, fingertip and trigger/squeeze input.
- `panel.jsx`: `createVRPanel()`, a canvas-drawn panel pressed with a fingertip.

## 5. Decisions and why

- **Hash routing.** A static host needs no rewrite rules, and every page still has its own address.
- **Open to everyone.** The app has no sign-in, no accounts and no roles; every section and machine is open.
- **Procedural visuals only.** No images, wasm, workers, camera or microphone (the one exception is the opt-in WebXR headset session, see below): the app stays small and the privacy statement stays short.
- **Optional VR practice.** The maintenance checklist can run in a WebXR `immersive-vr` session (Quest Browser). It is opt-in, lazy (`import()` only on the Enter VR click, never in the first load), procedural (joints and controllers are drawn as small meshes; no `XRHandModelFactory`, no `XRControllerModelFactory`, no downloads) and never calls `getUserMedia`: the headset tracks hands itself. `xr-spatial-tracking=(self)` adds no origin, so the CSP is unchanged. WebXR needs HTTPS (or `http://localhost`); a plain `http://<LAN-IP>` is not secure, so test with the Render URL, `adb reverse` or a tunnel. Drag and touch practice is unchanged.
- **Generic equipment names.** The training names no maker or model, and figures are typical ones (`tests/generic-names.test.mjs`).
- **Equipment screens own their DOM.** The 3D engines run outside React's render tree, which is why `screens.service` parks and reuses their nodes.

## 6. Known limits

- The machines are teaching models, not service drawings.
