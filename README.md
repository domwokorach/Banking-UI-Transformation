# UI Digital Transformation 2014 UI demonstration

![Unit test coverage](docs/badges/coverage.svg)

A fictional, fully responsive internet-banking front end (HTML5, CSS3, vanilla ES modules) built and bundled with **Vite**
and tested end-to-end with **Playwright**.

> **Demonstration only.** Meridian Bank is a fictional banking brand used exclusively for demonstration purposes. This
> user-interface prototype was originally created in 2014 as part of a Digital Transformation programme. All customers,
> account details, balances and transactions are synthetic. No credentials are requested, no real banking services or
> financial transactions are provided, and no network request leaves the local server.

## Quick start

Requirements: Node.js 24 LTS (see `.nvmrc`; 22 or newer works) on macOS, Windows or Linux. CI uses the same `.nvmrc`.

```bash
npm install
npm run install:browsers   # one-off: Playwright browsers (Chromium, Firefox, WebKit)
npm run dev                # http://localhost:5173/
```

| Page                         | File                 | URL                                                 |
| ---------------------------- | -------------------- | --------------------------------------------------- |
| Engineering workspace (home) | `src/index.html`     | `/` (`/engineering-demo.html` redirects here)       |
| Demo entry screen            | `src/entry.html`     | `/entry.html`                                       |
| Account overview             | `src/dashboard.html` | `/dashboard.html`                                   |
| Statement                    | `src/statement.html` | `/statement.html?account=classic\|esaver\|platinum` |

## Project structure

```
.
├── src/                    Vite root – everything that is bundled
│   ├── index.html  entry.html  dashboard.html  statement.html      (build entry points; public/engineering-demo.html is a redirect stub)
│   ├── css/
│   │   ├── variables.css reset.css base.css layout.css components.css responsive.css   shared, mobile-first
│   │   └── pages/          entry.css dashboard.css statement.css                       page-specific
│   ├── js/
│   │   ├── main.js         entry module: renders shared chrome, wires behaviours, starts the page module
│   │   ├── components/     chrome.js (header, footer, sidebar, accordions…)  navigation.js (menu, search, dropdowns)
│   │   ├── pages/          dashboard.js  statement.js
│   │   └── utils/          demo.js (session state, JSON loading, toasts, dialogs, formatting)
│   └── assets/fonts/       Source Sans 3 (SIL OFL) – bundled and hashed by Vite via CSS @font-face
├── public/                 copied verbatim to dist/ (referenced by URL from JS/HTML, so not hashed)
│   ├── assets/icons/sprite.svg
│   ├── assets/images/      meridian-banner.svg, meridian-mark.svg, app-illustration.svg, launch-banner.svg, favicon.png
│   └── data/               accounts.json  transactions.json  notifications.json   (synthetic)
├── tests/                  Playwright specs grouped by category (see Testing)
│   ├── unit/ integration/  Vitest (jsdom) suites for src/js
│   ├── functional/ responsive/ visual/ accessibility/ performance/ security/ production/   Playwright
│   ├── support/            helpers.js (Playwright), fixtures.js (browser coverage), unit-helpers.js (Vitest)
│   └── __snapshots__/      visual baselines
├── tools/                  audit.js  lighthouse.js  prerender.js  generate-data.js
├── docs/                   QA-REPORT.md  DEFECTS-AND-FIXES.md  REORGANISATION.md
├── .github/workflows/      CI (lint, format check, tests, audit, Lighthouse)
├── vite.config.mjs  vitest.config.mjs  playwright.config.js  playwright.coverage.config.js  eslint.config.mjs  .prettierrc.json  .editorconfig  .env.example
└── reports/  dist/         generated – git-ignored (docs/badges/coverage.svg is the one generated file that is committed)
```

Design notes:

- **Mobile-first.** Base styles are the phone layout; `responsive.css` adds 600 / 768 / 1024 / 1200px steps, with fluid
  scaling up to Full HD and 4K. The desktop two-column geometry (625 + 272px) is preserved; at < 768px the logo is centred
  and the hamburger menu replaces the desktop navigation.
- **No layout shift.** Header, banner, sidebar, products, footer and account cards are rendered by JS _and_ baked into the HTML
  between `<!--prerender-->` markers (`npm run prerender`); JS then hydrates them.
- **Simulated money.** Payments and transfers change balances in `sessionStorage` only; "Exit demonstration" clears it.
- **Crisp images.** Logos and illustrations are SVG, so they stay sharp at any pixel density, including 4K.
- **Links to pages that do not exist** are `href="#"` with `data-demo`; clicking shows a "Demonstration only" notice.

## npm scripts

| Script                                                                                    | Purpose                                                                                              |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run dev`                                                                             | Vite dev server (port 5173, override with `DEV_PORT`)                                                |
| `npm run build`                                                                           | Production build into `dist/` (all three pages)                                                      |
| `npm run preview`                                                                         | Serve `dist/` (port 4173)                                                                            |
| `npm run lint` / `lint:fix`                                                               | ESLint                                                                                               |
| `npm run format` / `format:check`                                                         | Prettier (HTML and SVG are excluded: prerendered markup is whitespace-sensitive)                     |
| `npm test`                                                                                | All Chromium tests against the dev server                                                            |
| `npm run test:functional` · `test:responsive` · `test:visual` · `test:a11y` · `test:perf` | One category at a time                                                                               |
| `npm run test:unit`                                                                       | Vitest unit + integration tests (`tests/unit`, `tests/integration`, jsdom)                           |
| `npm run test:coverage`                                                                   | Same, with V8 coverage → `reports/coverage/`; fails below 80%                                        |
| `npm run test:coverage:e2e`                                                               | Chromium Playwright suite with JS + CSS coverage → `reports/coverage-e2e/`                           |
| `npm run test:coverage:report`                                                            | Combined summary, uncovered code, threshold check, badge (`docs/badges/coverage.svg`)                |
| `npm run test:e2e`                                                                        | Every project: Chromium, Firefox, WebKit, Pixel 7, iPhone 14, production build                       |
| `npm run test:update`                                                                     | Regenerate visual baselines after an intentional change (see note below)                             |
| `npm run test:report`                                                                     | Open the HTML report (`reports/html`)                                                                |
| `npm run audit`                                                                           | `npm audit` → `reports/npm-audit.json` (fails on moderate or worse)                                  |
| `npm run lighthouse`                                                                      | Build, then Lighthouse (mobile + desktop) → `reports/lighthouse/`, `reports/lighthouse-summary.json` |
| `npm run test:all`                                                                        | lint + format + coverage (unit, browser) + e2e + audit + Lighthouse                                  |
| `npm run prerender` / `generate-data`                                                     | Regenerate prerendered markup (dev server must be running) / synthetic transactions                  |

## Testing

Tests live in `tests/<category>/` and run through Playwright projects defined in `playwright.config.js`:

| Category         | Covers                                                                                                                                | Runs on                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `functional/`    | smoke (no console errors, no failed or external requests), navigation, forms and simulated payments, links, logo and menu, accordions | Chromium; smoke/navigation/forms/logo-and-menu also on Firefox, WebKit, Pixel 7, iPhone 14 |
| `responsive/`    | no horizontal overflow at 16 widths (320–2560), layout geometry, screenshots at 320 → 4K                                              | Chromium                                                                                   |
| `visual/`        | pixel snapshots (mobile, tablet, desktop)                                                                                             | Chromium                                                                                   |
| `accessibility/` | axe-core, skip link, focus order, names, headings, contrast                                                                           | Chromium                                                                                   |
| `performance/`   | transfer-size budgets and layout shift on the production build                                                                        | production-build project                                                                   |
| `security/`      | secret scan, no real-looking personal data, no third-party brands/URLs/trackers, disclaimer present                                   | Chromium                                                                                   |
| `production/`    | `dist/` contents, content types, hashed assets, built app works                                                                       | production-build project                                                                   |

**Visual baselines are per operating system.** Font rasterisation differs between platforms, so snapshots are stored as
`<name>-darwin.png` (macOS) and `<name>-linux.png` (CI) in `tests/__snapshots__/`. `npm run test:update` refreshes the
baselines for the OS you run it on. To refresh the Linux ones after an intentional UI change, copy the `*-actual.png` files
from the `qa-reports` artifact of a failed CI run (or run `test:update` in `mcr.microsoft.com/playwright:v1.65.2-noble`)
and rename them to `-linux.png`.

Outputs (all git-ignored): `reports/html` (HTML report), `reports/results.json`, `reports/screenshots/` (viewport screenshots),
`reports/axe/`, `reports/test-results/` (failure screenshots and traces). Test ports: 4183 (dev) and 4174 (production preview).

## Code coverage

Two independent measurements, both generated by `npm run test:coverage` / `test:coverage:e2e` and summarised by
`npm run test:coverage:report` (which also writes `reports/coverage-summary.md`, and the GitHub Actions job summary in CI).

| Measurement                 | Tool                          | Output                                                                                          | Measures                                                |
| --------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Unit + integration (jsdom)  | Vitest + V8 (`vitest.config`) | `reports/coverage/` (`index.html`, `coverage-final.json`, `coverage-summary.json`, `lcov.info`) | Every file in `src/js`, including files no test imports |
| Browser E2E (real Chromium) | Playwright + monocart         | `reports/coverage-e2e/` (same formats, plus `coverage-report.json` for CSS)                     | JS (via source maps) and CSS rules the browser used     |

- **Thresholds.** The mandatory minimum is **80%** for statements, branches, functions and lines (JS, both measurements);
  the preferred target is **95%**. Vitest enforces the minimum itself; `test:coverage:report` enforces it for the browser run
  and exits non-zero on any breach. CSS has no statements or branches: it is judged on used bytes and lines against a 70%
  regression floor, because state- and breakpoint-specific rules are never all exercised by one browser run.
- **Not merged.** jsdom and Chromium execute the same source differently, so adding the two reports would double count. They are
  reported side by side. The badge shows the **lowest of the four unit/integration metrics**, as measured by the last run.
- **Browser coverage** is recorded by the `tests/support/fixtures.js` drop-in for `@playwright/test`, only when
  `E2E_COVERAGE=1` (set by `playwright.coverage.config.js`); normal runs are unchanged. It uses the Vite dev server, so scripts
  map one-to-one onto `src/`. Specs that open their own browser contexts are not recorded.
- **Refreshing the badge.** Run `npm run test:coverage && npm run test:coverage:report` and commit `docs/badges/coverage.svg`.
  CI raises a warning if the committed badge differs from the coverage it measured.

## Security and data

- All data in `public/data/*.json` is synthetic and deterministic (`tools/generate-data.js`). There are no real customers,
  passwords, tokens or API keys; the `security/` tests scan the source for them on every run.
- The only browser storage used is a demo `sessionStorage` key; no cookies, no `localStorage`, no third-party requests.
- Dependencies are dev-only (build and test tooling). `npm run audit` records the result in `reports/npm-audit.json`.

## Deviations from the original reference design

Brand name, logo, regulatory marks and copy are fictional; some colours were adjusted for WCAG contrast; Source Sans 3 replaces a
proprietary typeface; the entry page offers a demo button instead of collecting credentials. Details are in
[docs/QA-REPORT.md](docs/QA-REPORT.md); the full list of changes from this reorganisation is in
[docs/REORGANISATION.md](docs/REORGANISATION.md).

## Engineering workspace (simulated)

`npm run dev`, then open <http://localhost:5173/> (the old `/engineering-demo.html` URL redirects here). The original banking UI stays at <http://localhost:5173/dashboard.html> and is embedded unchanged (same-origin iframe, allow-listed pages only, so the workspace can never load itself).

Three resizable columns (40 / 25 / 35 %): banking preview, a developer workspace (animated terminal, simulated DevTools, code review, test and coverage dashboard) and a simulated Jenkins pipeline with release-risk assessment. **Run guided demo** plays the 19-step defect-to-production workflow; it stops at the production approval gate until you press **Approve Deployment**. The **Scenario** selector switches between GO, CONDITIONAL GO and NO-GO (failing tests) outcomes. Append `?speed=10` to the URL to run faster.

- Everything is a simulation: no command executes, nothing is pushed or deployed, and all test/coverage numbers are labelled simulated.
- The terminal is a vanilla-JS equivalent of the Aceternity Terminal (that component is React-only; the project is vanilla JS + Vite, so it was not installed).
- Code lives in `src/js/engineering/`, styles in `src/css/engineering/`, tests in `tests/unit/engineering-core.test.js`, `tests/integration/engineering-components.test.js` and `tests/functional/engineering-demo.spec.js`. `Jenkinsfile` mirrors the pipeline stages for reference.
