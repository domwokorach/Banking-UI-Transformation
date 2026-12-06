// Bakes the JS-rendered shared markup (header, banner, sidebar, products, footer, account cards) into the
// HTML files between <!--prerender--> markers so the first paint has no layout shift. JS then hydrates it.
// Needs the dev server:  npm run dev  (port 5173), then in another terminal:  npm run prerender
// Run after changing src/js/components/chrome.js, src/js/pages/*.js or public/data/*.json.
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const root = path.join(__dirname, '..', 'src');
const BASE = `http://localhost:${process.env.DEV_PORT || 5173}`;
const PAGES = ['dashboard.html', 'statement.html'];
const SELECTORS = [
  '[data-mount="header"]',
  '[data-mount="banner"]',
  '[data-mount="sidebar"]',
  '[data-mount="products"]',
  '[data-mount="footer"]',
  '#account-stack',
  '#statement-account',
];

(async () => {
  const browser = await chromium.launch();
  for (const file of PAGES) {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    await page.goto(`${BASE}/${file}`);
    await page.waitForLoadState('networkidle');
    await page.locator('.account').first().waitFor();
    // Content of each mount as rendered, with transient attributes normalised.
    const html = await page.evaluate(
      (sels) =>
        Object.fromEntries(
          sels.map((s) => {
            const el = document.querySelector(s);
            return [s, el ? el.innerHTML.replace(/<!--.*?-->/g, '') : null];
          }),
        ),
      SELECTORS,
    );
    let src = fs.readFileSync(path.join(root, file), 'utf8');
    for (const sel of SELECTORS) {
      if (html[sel] == null) continue;
      const attr = sel.startsWith('#') ? `id="${sel.slice(1)}"` : `data-mount="${sel.match(/"(.*)"/)[1]}"`;
      const re = new RegExp(`(<[^>]*${attr}[^>]*>\\s*<!--prerender-->)[\\s\\S]*?(<!--/prerender-->)`);
      if (!re.test(src)) continue;
      src = src.replace(re, (_, a, b) => `${a}${html[sel]}${b}`);
    }
    fs.writeFileSync(path.join(root, file), src);
    console.log('prerendered', file);
  }
  await browser.close();
})();
