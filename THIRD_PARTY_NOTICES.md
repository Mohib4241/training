# Third-party notices

| Component | Used for | Licence | Where it lives |
|---|---|---|---|
| `three` 0.186 | All 3D rendering | MIT | npm dependency, bundled into lazy chunks |
| `react`, `react-dom` 19 | The app shell and pages | MIT | npm dependencies, bundled |
| `@fontsource/chakra-petch`, `@fontsource/ibm-plex-sans-condensed`, `@fontsource/ibm-plex-mono` | Typography: headings and large numbers (Chakra Petch), body and labels (IBM Plex Sans Condensed), codes, units and keycaps (IBM Plex Mono) | SIL Open Font License 1.1 | npm dev dependencies; only the latin-subset `.woff2` files are used, and the build hashes them into `dist/static/fonts/`. No font service is contacted at runtime. |
| `esbuild` | Build tool only; not shipped | MIT | npm dev dependency |

Password hashing uses the browser's own WebCrypto (PBKDF2-SHA256); no crypto library is bundled.

The voice recordings in `src/assets/audio/` were made for this project with `scripts/make-guide-audio.py` (the Kokoro text-to-speech model, Apache-2.0, run offline). The model is not part of this repository or of the site; the licences of the Python package and model files should be confirmed before the clips are redistributed outside this project.

The build runs esbuild with `legalComments: 'eof'`, so the licence comments of bundled libraries stay at the end of the bundle files they belong to; this file lists the licences in one place.

The site ships no photos or other picture files. Machines are 3D models built from code, and icons are inline SVG.
