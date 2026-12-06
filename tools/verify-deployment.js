// Probes the production URL and records the HTTP status in reports/deployment.json. Deployment health is reported on its own
// and is never an input to the release decision.   node tools/verify-deployment.js [url]
const fs = require('node:fs');
const url = process.argv[2] || 'https://ui-digital-transformation.vercel.app/';
(async () => {
  let rec;
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
    rec = { url, status: res.status, ok: res.ok, checkedAt: new Date().toISOString() };
  } catch (e) {
    rec = { url, status: null, ok: false, error: String(e.message), checkedAt: new Date().toISOString() };
  }
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync('reports/deployment.json', JSON.stringify(rec, null, 2));
  console.log(`${url} -> ${rec.status ?? rec.error}`);
  process.exit(rec.ok ? 0 : 1);
})();
