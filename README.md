# Nool (நூல்)

Free, offline-capable Tamil learning PWA. Teaches reading Tamil through its
classics (Kural, Sangam poetry). No backend in v1 — static site, progress
saved on-device.

## Folder structure

- `design/` — the approved visual reference (six HTML screens + `DESIGN-SPEC.md`).
  Read-only; the real app must match it, not the other way round. Its own
  `index.html` is just a side-by-side viewer of the six screens — unrelated to
  the app's root `index.html`.
- `public/` — static assets served as-is.
  - `fonts/` — self-hosted Noto Sans Tamil, Tiro Tamil, Atkinson Hyperlegible
    (per spec: no Google Fonts link in the shipped app).
  - `audio/` — recorded vowel/letter audio, `vowel-<roman>.mp3` (e.g. `vowel-a.mp3`).
  - `icons/` — PWA icons.
- `src/css/` — `tokens.css` (colors/type/radius, transcribed from the spec),
  `base.css`, `components.css`.
- `src/js/` — `app.js` (router/shell), `state.js` (on-device progress),
  `path.js` (learn path), `lesson.js` (lesson flow).
- `src/data/` — lesson content (e.g. Unit 1 vowel table). Content only,
  never AI-written; comes from the spec's content tables.
- `index.html` — the real app shell.
- `manifest.webmanifest`, `service-worker.js` — PWA.
- `NEEDS_REVIEW.md` — any Tamil copy awaiting native-speaker sign-off.

## Working rules

- Never hand-write or correct Tamil copy without a native speaker reviewing it
  — log anything new in `NEEDS_REVIEW.md`.
- Match `design/DESIGN-SPEC.md` exactly: colors, radii, type sizes, copy.
- Commit and push to the private GitHub repo at the end of every session, and
  keep one backup copy.

## Architecture decision — no framework

Nool stays plain HTML/CSS/JS with no build step. Screen transitions use the
native View Transitions API (src/js/transitions.js) instead of a framework
like React or Svelte. Reasoning: this is a free, offline-capable static PWA
built with limited Antigravity credits — a framework's build pipeline and
bundle size work against both goals, and the native API gets smooth
transitions without one. Revisit only if app.js/state.js/path.js/lesson.js
become genuinely unmanageable once real lesson logic exists — not before.


## Run locally and deploy

Nool is a static site with no build step. Because service workers only register on
`https://` or `http://localhost`, serve the project root over HTTP locally rather
than opening `index.html` with `file://`:

```sh
python -m http.server 8080
```

Then open `http://localhost:8080/`.

For free static hosting (Cloudflare Pages, Netlify, GitHub Pages, or similar),
deploy the repository root (`index.html`, `manifest.webmanifest`,
`service-worker.js`, `_headers`, `public/`, `src/`). No build command is needed
(leave build command empty and publish directory `.`). Hosts that support
`_headers` (Cloudflare Pages and Netlify) will automatically apply the
revalidation headers for HTML/service-worker and immutable long-term caching for
fonts, icons, and mascot assets.
