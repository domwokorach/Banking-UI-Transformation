// Dependency audit: `npm audit` (production + dev) written to reports/npm-audit.json; exits non-zero on moderate+ findings.
const { spawnSync } = require('child_process');
const fs = require('fs');
const r = spawnSync('npm', ['audit', '--json'], { encoding: 'utf8' });
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync('reports/npm-audit.json', r.stdout);
const meta = JSON.parse(r.stdout).metadata?.vulnerabilities || {};
console.log('npm audit vulnerabilities:', JSON.stringify(meta));
process.exit((meta.moderate || 0) + (meta.high || 0) + (meta.critical || 0) > 0 ? 1 : 0);
