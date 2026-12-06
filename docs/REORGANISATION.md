# Reorganisation summary

## Moved (history preserved with `git mv` where tracked)

| From                                                          | To                                                                        |
| ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `index.html`, `dashboard.html`, `statement.html`              | `src/`                                                                    |
| `css/{variables,reset,base,layout,components,responsive}.css` | `src/css/`                                                                |
| `css/{entry,dashboard,statement}.css`                         | `src/css/pages/`                                                          |
| `js/app.js`                                                   | `src/js/main.js`                                                          |
| `js/components.js`, `js/navigation.js`                        | `src/js/components/chrome.js`, `navigation.js`                            |
| `js/dashboard.js`, `js/statement.js`                          | `src/js/pages/`                                                           |
| `js/demo.js`                                                  | `src/js/utils/demo.js`                                                    |
| `assets/fonts/`                                               | `src/assets/fonts/` (bundled and hashed by Vite)                          |
| `assets/icons/`, `assets/images/`                             | `public/assets/icons/`, `public/assets/images/` (URLs unchanged)          |
| `data/`                                                       | `public/data/` (URL unchanged)                                            |
| `tests/*.spec.js`                                             | `tests/{functional,responsive,visual,accessibility,security,production}/` |
| `tests/helpers.js`                                            | `tests/support/helpers.js`                                                |
| `tests/__snapshots__/visual.spec.js/`                         | `tests/__snapshots__/visual/visual.spec.js/`                              |
| `reports/QA-REPORT.md`, `reports/DEFECTS-AND-FIXES.md`        | `docs/` (reports/ is now generated output only)                           |

## Created

`eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `.editorconfig`, `.gitattributes`, `.nvmrc`, `.env.example`,
`tests/performance/performance.spec.js`, `docs/REORGANISATION.md`; `README.md`, `.gitignore`, `package.json`,
`vite.config.mjs`, `playwright.config.js` and `.github/workflows/playwright.yml` rewritten.

## Modified

- Import paths in `src/js/**`; stylesheet/script/favicon/preload paths in the three HTML pages; the launch-banner URL in `components.css`
  (now `/assets/images/launch-banner.svg`, a `public/` file).
- Vite: `root: src`, `publicDir: public`, `base: './'`, three entry pages; the custom copy plugin was removed (`public/` replaces it),
  which also removes the duplicate unhashed `dist/assets/fonts/`.
- Playwright: the custom static server was replaced by the Vite dev server (cross-platform: no inline `PORT=` env syntax); projects
  map to test categories; `snapshotPathTemplate` unchanged.
- `tools/prerender.js`, `tools/lighthouse.js`, `tools/generate-data.js` retargeted to the new paths and Vite.
- Test path fixes: `dist/` location, `main-*` bundle names, relative `./assets/` URLs, source-scan directories.
- Prettier applied to `src/js`, `src/css`, `tests`, `tools` and configs (formatting only; HTML and SVG deliberately untouched).
- `reports/`, `dist/` and local env files are git-ignored.

## Removed

| File                                                                                                    | Reason                                                                          |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `assets/images/brand-mark.svg`                                                                          | Not referenced anywhere                                                         |
| `tools/serve.js`                                                                                        | Replaced by Vite dev/preview servers                                            |
| `tools/compare.js`, `reports/compare-*.png`                                                             | Needed `../references/` images that do not exist in this repository             |
| `tools/shoot.js`                                                                                        | Ad-hoc script bound to the removed server; Playwright tests produce screenshots |
| `reports/lighthouse-*.json` (old)                                                                       | Stale generated output; regenerated by `npm run lighthouse`                     |
| deps `playwright`, `playwright-core`, `@types/node`, `pixelmatch`, `pngjs`, `@fontsource/source-sans-3` | Redundant or unused (fonts are committed in `src/assets/fonts`)                 |

The earlier staged deletions of third-party brand images (`public/assets/images/lloyds-bank-green-horse-banner.png`, `logo-mobile.webp`)
were left as they were.

## Not changed

Visual design, colours, typography, spacing, Meridian branding, the demonstration disclaimer, behaviour and synthetic data. The nine
visual-regression baselines were not regenerated and still pass. `docs/QA-REPORT.md` is the earlier QA report and still mentions the
removed `tools/compare.js` and `tools/serve.js` in its historical notes.
