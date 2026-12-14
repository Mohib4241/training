# Architecture

## 1. What it is

Training Academy is a single-page React 19 app with Three.js 3D machines, built by esbuild into a static `dist/` folder. It has two sections, Soft Services (dry vacuum, wet vacuum, scrubber) and Hard Services (six electrical and MEP machines), and three hard-coded demo accounts that decide which section a person may open. There is no backend, no database and no network call other than loading its own files.

## 2. Layers (MVC)

| Layer | Folder | Rule |
|---|---|---|
| Model | `src/models/` | Data and rules. Pure: no React, no DOM. This is where routes, the catalogue, access, users, password hashing and lesson content live, so every rule can be tested without a browser. |
| View | `src/views/` | What is drawn: `layout/` (shell, sidebar), `pages/` (Login, Home, Catalogue, NoAccess), `screens/` and `equipment/` (the 3D machine screens), `sim3d/` (maintenance practice stage and demonstration hands), `look/` (the shared 3D look and the `--lv-*` tokens), `styles/`. A view decides nothing about who may see it. |
| Controller | `src/controllers/` | Hooks and glue that join models to views: `router.controller` (hash to route), `auth.controller` (sign in, sign out, restore), `access.controller` (the role's access object), `shell.controller`, `install.controller`, `guidance`, `intent.controller`, `screen.controller`. |
| Service | `src/services/` | Things that touch the browser: `session.service` (the refresh token in `localStorage`, the access token in memory), `pwa.service` (service worker, install prompt), `screens.service` (lazy equipment screens), `guide-audio`. |

`src/App.jsx` is the composition root and `src/main.jsx` the entry point.

## 3. Route flow

1. The address bar holds a hash such as `#equipment/insulation-tester/maintenance/2`.
2. `router.controller` reads `location.hash` and calls `parseRoute` (`route.model`), which returns `{page, machine, view, checklist}`. An unknown hash becomes `{page:'home'}`; `#robots`, `#admin` and `#get-app` no longer exist and also land on home.
3. `App` asks `canOpen(access, route)` (section 5). If allowed, `describeRoute` gives the title and breadcrumb and `Page` picks the view; if not, `NoAccessPage` is shown.
4. Equipment pages go to `EquipmentScreen`, which is loaded lazily. `screens.service` creates each screen once, keeps its DOM node, and frees the GPU when the learner leaves.

## 4. Auth flow

1. `App` calls `useSession()`. While `status` is `loading`, a loading line shows; at start-up `startSession` looks for a kept refresh token in `localStorage`, verifies it (signature, type, end time, known user) and trades it for a new 15-minute access token.
2. A kept username is looked up again with `roleOf` in `users.model`. The stored value is never a role, so editing storage cannot grant one.
3. Without a session the only page is `LoginPage` (`status: 'out'`).
4. `signIn(username, password)` hashes the password with PBKDF2-SHA256 (210000 rounds, the user's salt) through WebCrypto, compares it in constant time with the stored hash, and on success issues an access token (15 minutes, memory) and a refresh token (2 days from now, `localStorage`), calls `setSession` and schedules the next renewal about 30 seconds before the access token ends. A renewal replaces the refresh token with one that ends at the same moment, so the 2 days never slide; a failed renewal signs out. An unknown username still costs one hash, so timing does not reveal which names exist. Failure always says "Wrong username or password".
5. Sign out clears the session and storage. Closing the tab ends it too.

## 5. Access flow

- `makeAccess(role)` returns `{role, can(item)}`; an item is a section id (`soft`, `hard`) or a machine id. `soft` opens Soft Services, `hard` opens Hard Services, `admin` opens both. An unknown role opens nothing.
- `routeItems(route)` names the section and machine a page belongs to; `canOpen(access, route)` is true when `can` is true for each. The home page belongs to no section, so every signed-in role sees it.
- The same functions drive the menus: `visibleTree` prunes the sidebar and `visibleTracks` prunes the Home cards. A link a role cannot open is not drawn, and a deep link to it shows `NoAccessPage`.

## 6. Build and lazy loading

`build.mjs` bundles with esbuild (code splitting, content-hashed names under `static/`, `.br` and `.gz` copies) and prints the first-load size. The budget is under 125 KB gzip for html, css, the entry and the preloaded chunks. To stay under it, `three`, `look/bloom`, the equipment screens, the catalogue, Home, Login and the install banner are all imported lazily. Run `npm run build` to see the current figure.

`server.mjs` serves only the files found in `dist/` (an allowlist), with the security headers below. `render.yaml` sets the same headers for the hosted static site. The two must stay identical, and `tests/delivery.test.mjs` compares them.

| Header | Value |
|---|---|
| Content-Security-Policy | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'` |
| Permissions-Policy | `camera=(), microphone=(), geolocation=()` |
| Referrer-Policy, X-Content-Type-Options | `strict-origin-when-cross-origin`, `nosniff` |

## 7. Decisions and why

- **Hash routing.** A static host needs no rewrite rules, and every page still has its own address.
- **Hashes, not passwords, in the bundle.** The salts and hashes are environment settings (`.env` locally, the host's environment on Render), read by `build.mjs`, so they are not in Git. They are still baked into the public bundle, so this is a demo gate; the README says so and a real backend is the answer for real protection.
- **Role looked up, never stored.** The session keeps a username only.
- **Access in one model.** One pure module decides everything, so the menus, the home page and the route guard cannot disagree.
- **Procedural visuals only.** No images, wasm, workers, camera or microphone: the app stays small and the privacy statement stays short.
- **Generic equipment names.** The training names no maker or model, and figures are typical ones (`tests/generic-names.test.mjs`).
- **Equipment screens own their DOM.** The 3D engines run outside React's render tree, which is why `screens.service` parks and reuses their nodes.

## 8. Known limits

- The login gate runs in the browser: anyone can read the bundle, so it only keeps honest users to their own section.
- WebCrypto needs `https` or `localhost`; on plain `http` sign-in shows a clear message.
- The machines are teaching models, not service drawings.
