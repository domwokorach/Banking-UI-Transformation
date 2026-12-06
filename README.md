# Meridian Bank - internet banking UI demonstration

A fictional, fully responsive internet-banking front end built with HTML5, CSS3 and vanilla ES modules.
**Everything is a demonstration:** the brand, customer, balances and transactions are synthetic, no credentials are
requested, and no network call leaves the local server. The reference screenshots in `../references` were used as
design references only; their brand, logo and copy are not reproduced.

## Run it

```bash
npm install        # dev tooling only (Playwright, pixelmatch); the site itself has no dependencies
npm start          # http://localhost:4173/   (or: python3 -m http.server 4173)
```

Serve over HTTP: browsers block `fetch()` of the local JSON when a page is opened from `file://` (the page then shows an explanatory message).

| Page | File |
|---|---|
| Demo entry screen | `index.html` |
| Account overview | `dashboard.html` |
| Statement (`?account=classic\|esaver\|platinum`) | `statement.html` |

## Structure

```
index.html dashboard.html statement.html
css/   variables reset base layout components entry dashboard statement responsive
js/    app (entry) navigation components dashboard statement demo
data/  accounts.json transactions.json notifications.json
assets/ fonts (Source Sans 3, SIL OFL), icons/sprite.svg, images/
tests/ responsive.spec.js visual.spec.js functionality.spec.js
tools/ serve.js  generate-data.js  prerender.js  compare.js  shoot.js
reports/ QA-REPORT.md, comparison sheets, Lighthouse JSON
```

Notes on design:
- **Mobile-first.** Base styles are the phone layout; `responsive.css` adds 600 / 768 / 1024 / 1200px steps.
- **No layout shift.** Header, banner, sidebar, products, footer and account cards are rendered by `js/components.js` / `js/dashboard.js`
  *and* baked into the HTML by `npm run prerender` (between `<!--prerender-->` markers); JS hydrates them. Re-run it after editing those templates or the JSON.
- **Simulated money.** Payments/transfers change balances in `sessionStorage` only; "Exit demonstration" clears it. The statement page shows the simulated entries.
- **Links to pages that do not exist** (profile, FAQs, products...) are `href="#"` with `data-demo`; clicking shows a "Demonstration only" notice instead of a dead link.
- Tables keep real table semantics (explicit ARIA roles) and restack as cards below 768px.

## Tests

```bash
npm test               # Playwright: 16 widths x 3 pages overflow/console checks, behaviour tests, visual baselines
npm run test:update    # regenerate visual baselines after intentional changes
npm run compare        # writes reports/compare-*.png (reference | render | diff) and prints mismatch %
```
Projects: Chromium (everything), Firefox and an iPhone-13-sized viewport (tests tagged `@cross`). WebKit/Safari, Edge and
Android Chrome were **not** run here (see QA report).

## Deviations from the reference screenshots

| Deviation | Reason |
|---|---|
| Brand name, logo, FSCS mark, copy, customer-facing legal text replaced; "Demo only" badge added; "Log out" is "Exit demonstration" | Fictional branding and persistent demo label required; no real regulatory claims |
| Entry page has a "Demonstration customer" panel and an "Enter" button instead of User ID / checkbox / Continue | Must not collect credentials |
| Banner text is dark green (`#013220`), not white; promo tab and "Apply online now" use dark text on lime | White on `#7FAC30` is 2.68:1 and fails WCAG 2.0 contrast; dark text is 5.3:1 |
| "No thanks" button is `#4B7A1E` rather than the reference's lighter olive | White text on the original shade failed contrast |
| Muted text `#6B6B6B` and "+"/promo accents `#B5D56F` on dark green | Contrast (4.5:1 minimum) |
| Source Sans 3 instead of the bank's proprietary typeface | Legally available humanist sans; slightly wider glyphs |
| Banner pointer notch under the nav bar omitted | Decorative; not required |
| Launch banner photo replaced with an SVG rocket illustration | No licensed photography |
| Statement date filters use native `type="date"` inputs; Search/Clear buttons wrap under the filters | Accessibility and mobile usability; 625px column is too narrow for one row |
| Globe/pie/coin sidebar icons are simplified SVGs | Original artwork unavailable |
| Reference screenshots are scaled captures: a 1280px desktop viewport (1600px for entry) is assumed, giving a 944px dashboard container with 625 + 272px columns | Derived by measurement; true source width is unknown |
| Tablet and mobile layouts, mobile menu and footer accordions are proposals | No native references were supplied |
