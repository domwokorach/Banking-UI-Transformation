# QA report: Meridian Bank Digital Transformation UI (2014 demonstration)

Run: 2026-12-06 · Playwright 1.65.2 · Node 24 · macOS (arm64). Everything below was executed in this run unless listed under "Not run / blocked".

## 1. Pass/fail summary (`npm run test:e2e`, single clean run)

**545 passed, 0 failed, 2 skipped** (547 tests). Skips are deliberate: the Explore dropdown test on Pixel 7 / iPhone 14 emulation (control removed on phones, see D-1).

| Project          | Engine / device                                           | Tests           | Result   |
| ---------------- | --------------------------------------------------------- | --------------- | -------- |
| chromium         | Desktop Chrome (all specs)                                | 318             | all pass |
| firefox          | Desktop Firefox (smoke, navigation, forms, logo-and-menu) | 55              | all pass |
| webkit           | Desktop Safari engine (same subset)                       | 55              | all pass |
| mobile-chrome    | Pixel 7 emulation                                         | 54 (+1 skipped) | all pass |
| mobile-safari    | iPhone 14 emulation                                       | 54 (+1 skipped) | all pass |
| production-build | Chromium vs `vite preview` of `dist/`                     | 9               | all pass |

Coverage: page load / console / failed requests / off-origin requests; images and SVG sprite symbols; every link on 5 page variants; logo position (desktop + mobile) and hamburger (open, close ×4 ways, focus trap, resize); navigation, search, dropdown, back-to-top, footer accordions; payment/transfer dialog validation and state; statement filters, sorting, pagination, tabs; layout (overflow, interactive-element overlap, header overlap, gutter consistency, centring) at 320, 375, 768, 1024, 1280, 1920 (Full HD) and 3840 (4K); axe-core WCAG 2.0–2.2 A/AA; keyboard/focus/target size/reflow; secrets, PII, third-party-brand and tracking scans; synthetic-data and disclaimer checks at desktop and mobile; production build contents and behaviour.

Reports: `reports/html/index.html` (HTML report), `reports/results.json`, failed-test screenshots/traces in `reports/test-results/` (none in the final run).

## 2. Responsive screenshots

`reports/screenshots/` – 21 full-page PNGs (entry, dashboard, statement × 7 viewports: 320, 375, 768, 1024, 1280, 1920, 3840 px). These are evidence, not a comparison to the original design (see section 8).
Visual regression baselines (`tests/__snapshots__`, 9 images at 375/820/1280) were regenerated after the fixes; they guard against future change, they do not prove fidelity to the original.

## 3. Accessibility (`reports/axe/*.json`)

axe-core, tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, 5 page variants × desktop/mobile, plus the open dialog and open mobile drawer: **0 violations**.
Also passing: skip link; visible focus on every tab stop of all three pages; no keyboard trap; drawer focus trap and Escape; dialog focus return; accessible names on all controls and icon buttons; heading order; target size ≥ 24 px (WCAG 2.2 SC 2.5.8); no overflow at 320 px (reflow) or at 200 % text; reduced motion.
**Needs manual review:** axe flagged `color-contrast` as "incomplete" (could not be computed automatically) on a few nodes per page. Not manually verified. No screen-reader testing (VoiceOver/NVDA) was done. Automated checks cover only a portion of WCAG; this is not a conformance claim.
Known limitation (not changed): on phones the statement column headers are visually hidden (cards layout), so sorting is available to assistive tech/keyboard only.

## 4. Performance: Lighthouse on `dist/` (`reports/lighthouse-summary.json`, HTML in `reports/lighthouse/`)

| Page                                                                                                                                                                                         | Profile | Perf | A11y | Best practices | SEO | LCP       | CLS    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ---- | ---- | -------------- | --- | --------- | ------ |
| index                                                                                                                                                                                        | mobile  | 100  | 100  | 100            | 100 | 0.9 s     | 0      |
| dashboard                                                                                                                                                                                    | mobile  | 96   | 100  | 100            | 100 | 2.9 s     | 0      |
| statement                                                                                                                                                                                    | mobile  | 95   | 100  | 100            | 100 | 3.0 s     | 0.007  |
| index / dashboard / statement                                                                                                                                                                | desktop | 100  | 100  | 100            | 100 | 0.2–0.6 s | ≤0.002 |
| Measured locally with Lighthouse's simulated throttling; not a field measurement. Dashboard/statement mobile LCP (~3 s) is the only below-100 area (simulated slow-4G, JS-hydrated content). |

## 5. Security and data

- `npm audit`: **0 vulnerabilities** (`reports/npm-audit.json`).
- Source scan: no keys/tokens/private keys/credentials, no `.env`, no emails, phone numbers, IBANs, card numbers or sort codes, no external URLs, tracking, `eval` or cookies. Runtime: no off-origin requests; only `sessionStorage` key `meridian-demo-state`; no cookies/localStorage.
- Synthetic data: 3 fictional accounts, fictional payees, no 8-digit account numbers; no credential/card fields anywhere.
- Disclaimer ("Demonstration only … © Meridian Banking Group 2014 … fictional … synthetic … No real banking services") and the "DEMO ONLY" badge are visible on every page at desktop and mobile, with ≥ 4.5:1 contrast.
- Search and statement filter inputs are escaped (injection attempts tested).

## 6. Production build

`npm run build` → `dist/` with all 3 pages, hashed JS/CSS, fonts, sprite, images and JSON; no source maps, no localhost/test strings, no third-party brand. Served with `vite preview`; 9 tests pass, incl. full functionality and zero console/network errors. Lighthouse was run on this build.

## 7. Defects found and fixed (also listed in `reports/DEFECTS-AND-FIXES.md`)

## 8. Not run / blocked

- **Reference-design comparison: BLOCKED.** `../references/` (LB-LOGIN/LB-01/LB-02.webp used by `tools/compare.js`) does not exist on this machine. No claim is made about fidelity to the original design. Earlier numbers in the old report (15–24 % mismatch) were not reproduced.
- **Real Safari / iOS / Android devices, Edge:** not run. WebKit is Playwright's engine build; mobile projects are emulation.
- **4K, Full HD:** covered in Chromium only (layout + screenshots), not other engines.
- **Manual screen-reader and color-contrast "incomplete" items:** not done.
- **Lighthouse on source tree / field data:** not run.
- A stale `node tools/serve.js` (PID 9372, started 09:37, serving a Trash copy of the project on :4173) was left untouched; tests use ports 4183/4174.
