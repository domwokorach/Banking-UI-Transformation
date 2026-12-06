// Renders each page at the viewport width the reference screenshot was scaled to, then writes
// reports/compare-<name>.png (reference | render | pixel diff) and prints the mismatch ratio.
// Fictional branding, copy and demo notices differ by design, so the ratio is indicative only.
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch').default || require('pixelmatch');

const JOBS = [
  { name: 'entry', page: 'index.html', ref: 'LB-LOGIN.webp', width: 1600 },
  { name: 'dashboard', page: 'dashboard.html', ref: 'LB-01.webp', width: 1280 },
  { name: 'statement', page: 'statement.html', ref: 'LB-02.webp', width: 1280 },
];
const refDir = path.join(__dirname, '..', '..', 'references');
const outDir = path.join(__dirname, '..', 'reports');

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  for (const job of JOBS) {
    const ctx = await browser.newContext({ viewport: { width: job.width, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(`http://localhost:4173/${job.page}`);
    await p.waitForLoadState('networkidle');
    const render = PNG.sync.read(await p.screenshot({ fullPage: true }));

    const webp = fs.readFileSync(path.join(refDir, job.ref)).toString('base64');
    await p.setContent(`<body style="margin:0"><img id="r" src="data:image/webp;base64,${webp}" style="width:${job.width}px;display:block"></body>`);
    await p.waitForFunction(() => document.getElementById('r').complete);
    const ref = PNG.sync.read(await p.screenshot({ fullPage: true }));

    const w = job.width; const h = Math.min(render.height, ref.height);
    const crop = (img) => { const o = new PNG({ width: w, height: h }); PNG.bitblt(img, o, 0, 0, w, h, 0, 0); return o; };
    const a = crop(ref); const b = crop(render); const d = new PNG({ width: w, height: h });
    const diff = pixelmatch(a.data, b.data, d.data, w, h, { threshold: 0.25 });
    const sheet = new PNG({ width: w * 3, height: h });
    [a, b, d].forEach((img, i) => PNG.bitblt(img, sheet, 0, 0, w, h, i * w, 0));
    fs.writeFileSync(path.join(outDir, `compare-${job.name}.png`), PNG.sync.write(sheet));
    console.log(`${job.name}: ref ${ref.width}x${ref.height}, render ${render.width}x${render.height}, mismatch ${(100 * diff / (w * h)).toFixed(1)}% of compared pixels`);
    await ctx.close();
  }
  await browser.close();
})();
