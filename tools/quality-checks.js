// Runs ESLint and Prettier and records the outcome in reports/quality-checks.json for the badge and release tools.
// Exits 1 when either fails, so it can never hide a lint or formatting failure.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const run = (cmd, args) => spawnSync('npx', ['--no-install', cmd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const lint = run('eslint', ['.', '--format', 'json']);
let eslint = null;
try {
  const files = JSON.parse(lint.stdout);
  eslint = { errors: files.reduce((a, f) => a + f.errorCount, 0), warnings: files.reduce((a, f) => a + f.warningCount, 0) };
} catch {
  console.error(lint.stderr || lint.stdout);
}

const fmt = run('prettier', ['--check', '.']);
// Prettier prints "[warn] <file>" per unformatted file plus a summary line, which is also prefixed "[warn]".
const unformatted =
  fmt.status === 0
    ? 0
    : (fmt.stderr + fmt.stdout).split('\n').filter((l) => /^\[warn\] \S/.test(l) && !/^\[warn\] (Code style issues|Run Prettier)/.test(l))
        .length;
const prettier = fmt.status === 0 || unformatted ? { unformatted } : null;

fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync('reports/quality-checks.json', JSON.stringify({ date: new Date().toISOString(), eslint, prettier }, null, 2));
console.log(
  `ESLint: ${eslint ? `${eslint.errors} errors, ${eslint.warnings} warnings` : 'did not run'}; Prettier: ${prettier ? `${prettier.unformatted} unformatted files` : 'did not run'}`,
);
process.exit(eslint && prettier && !eslint.errors && !prettier.unformatted ? 0 : 1);
