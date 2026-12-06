# Visual comparison and quality assurance report

Run date: 2026-12-06. Tooling: Playwright 1.65 (Chromium), pixelmatch, Lighthouse 12 (headless Chrome, default mobile profile).

## 1. Reference comparison (`npm run compare`)

Each page is rendered at the viewport the reference was scaled to and overlaid on the reference (sheets: `reports/compare-*.png`, left to right: reference, render, diff).

| Page | Viewport | Reference size | Render size | Mismatch (pixelmatch, threshold 0.25) |
|---|---|---|---|---|
| Entry | 1600 | 1600x1399 | 1600x1104 | 24.1% |
| Dashboard | 1280 | 1280x2859 | 1280x2688 | 17.5% |
| Statement | 1280 | 1280x2857 | 1280x2826 | 14.9% |

These figures are **indicative, not a similarity score**. Brand, copy, photography, fonts and intentionally changed regions (see README "Deviations") are not masked, and vertical offsets of a few pixels propagate down the page. **Pixel-perfect accuracy was not achieved or claimed.**
Geometry that was measured and asserted in tests: 944px dashboard container, 625px main column, 272px sidebar, 80px header.
Remaining known differences: the entry page is ~295px shorter (no User ID field, checkbox or FSCS block); heading/body sizes differ slightly because of the substitute font; dashboard sections are within ~170px overall height.

## 2. Automated tests (`npm test`): 82 passed

- Responsive: 16 widths (320-2560) x 3 pages -> no horizontal overflow and no console errors (48 tests); desktop column geometry; mobile single-column order and menu; 44px touch targets.
- Functional: entry (no credential inputs, demo button, accordions); dashboard (3 accounts, 4 sidebar cards, banner dismissal and persistence, show-more, sidebar expand, dropdown + Escape, search, simulated transfer incl. validation, exit, demo-link notice); statement (pagination, text/type/date filters, sorting with `aria-sort`, detail expansion, keyboard tabs, per-account statements).
- Visual: 9 full-page baselines (entry/dashboard/statement x 375/820/1280). These are regression baselines created from this build; they do not compare against the references.

## 3. Lighthouse (mobile profile, local server)

| Page | Performance | Accessibility | Best practices | CLS |
|---|---|---|---|---|
| Entry | 99 | 100 | 100 | 0 |
| Dashboard | 97 | 100 | 100 | 0.005 |
| Statement | 96 | 100 (after heading-order fix; re-run not repeated) | 100 | 0.007 |

Before prerendering shared markup, dashboard performance was 73 (CLS 0.835). Statement accessibility was 99 and the only failing audit (heading order) was fixed afterwards; the page was not re-audited.

## 4. Accessibility (WCAG 2.0 target)

Landmarks, skip link, visible focus rings, labelled controls, `aria-expanded`/`aria-controls` on disclosures, ARIA tabs with arrow keys, sortable headers with `aria-sort`, table semantics preserved when restacked, live regions for toasts/results, reduced-motion support, 44px targets. Contrast ratios were computed (white on lime 2.68 fails -> dark text 5.31; white on warning red 4.52; muted text 6B6B6B on F6F6F6 ~5.0). **Not done:** manual screen-reader testing (VoiceOver/NVDA) and a formal WCAG audit.

## 5. Browser coverage

Run: Chromium (full), Firefox (tagged subset), iPhone-13 viewport on Chromium (tagged subset). **Not run:** real Safari/WebKit, iOS Safari, Edge, Android Chrome. Features used (CSS grid, custom properties, `<dialog>`, ES modules) are supported in current versions of all of them but this is unverified here.

## 6. Known limitations

- Statement date inputs render with the browser's native control, so appearance varies by browser.
- Prerendered HTML must be refreshed with `npm run prerender` when templates or JSON change.
- Simulated transactions live in `sessionStorage`; `statement.html` shows them, but upcoming/direct-debit lists are static.
