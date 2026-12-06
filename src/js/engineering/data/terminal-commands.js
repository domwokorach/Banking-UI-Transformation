// Simulated shell. Nothing here executes git/npm: every command only prints canned output.
// Output line classes: p plain, d dim, ok, warn, err, add, del, hunk, mod (modified file), new (untracked/staged)
const L = (cls, text) => ({ cls, text });
const BR = 'fix/dashboard-responsive-layout';

export const DIFF_FILES = [
  {
    path: 'src/css/responsive.css',
    hunks: [
      {
        head: '@@ -118,9 +118,14 @@ @media (max-width: 47.99em)',
        lines: [
          [' ', '  .site-header__top .container {'],
          ['-', '    flex-wrap: nowrap;'],
          ['-', '    min-width: 480px;'],
          ['+', '    flex-wrap: wrap;'],
          ['+', '    min-width: 0;'],
          [' ', '    gap: 0.5rem;'],
          [' ', '  }'],
          ['-', '  .primary-nav ul { display: flex; }'],
          ['+', '  .primary-nav[hidden-mobile] ul { display: none; }'],
          ['+', '  .primary-nav.is-open ul { display: flex; flex-direction: column; }'],
        ],
      },
    ],
  },
  {
    path: 'src/js/components/navigation.js',
    hunks: [
      {
        head: '@@ -22,10 +22,13 @@ export function initNavigation(root = document)',
        lines: [
          [' ', '  const toggle = root.querySelector("[data-menu-toggle]");'],
          ['-', '  const nav = document.getElementById(toggle.getAttribute("aria-controls"));'],
          ['-', '  toggle.addEventListener("click", () => nav.classList.toggle("is-open"));'],
          ['+', '  const nav = toggle && root.getElementById(toggle.getAttribute("aria-controls"));'],
          ['+', '  if (!toggle || !nav) return;'],
          ['+', '  toggle.addEventListener("click", () => {'],
          ['+', '    const open = nav.classList.toggle("is-open");'],
          ['+', '    toggle.setAttribute("aria-expanded", String(open));'],
          ['+', '    toggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");'],
          ['+', '  });'],
        ],
      },
    ],
  },
  {
    path: 'tests/unit/navigation.test.js',
    hunks: [
      {
        head: '@@ -40,3 +40,12 @@ describe("navigation")',
        lines: [
          [' ', '  it("toggles the menu", () => {'],
          ['+', '  it("keeps aria-expanded in sync with the open state", () => {'],
          ['+', '    toggle.click();'],
          ['+', '    expect(toggle.getAttribute("aria-expanded")).toBe("true");'],
          ['+', '    toggle.click();'],
          ['+', '    expect(toggle.getAttribute("aria-expanded")).toBe("false");'],
          ['+', '  });'],
        ],
      },
    ],
  },
];

const diffLines = () =>
  DIFF_FILES.flatMap((f) => [
    L('d', `diff --git a/${f.path} b/${f.path}`),
    L('d', `--- a/${f.path}`),
    L('d', `+++ b/${f.path}`),
    ...f.hunks.flatMap((h) => [L('hunk', h.head), ...h.lines.map(([k, t]) => L(k === '+' ? 'add' : k === '-' ? 'del' : 'p', k + t))]),
  ]);

export const COMMANDS = [
  // ── Git workflow ──
  {
    id: 'git-status',
    group: 'Git',
    cmd: 'git status',
    out: [
      L('p', 'On branch main'),
      L('p', "Your branch is up to date with 'origin/main'."),
      L('p', ''),
      L('p', 'nothing to commit, working tree clean'),
    ],
  },
  { id: 'git-branch', group: 'Git', cmd: 'git branch', out: [L('ok', '* main'), L('p', '  release/2014-demo')] },
  { id: 'git-checkout', group: 'Git', cmd: `git checkout -b ${BR}`, effect: 'branch', out: [L('ok', `Switched to a new branch '${BR}'`)] },
  {
    id: 'git-diff',
    group: 'Git',
    cmd: 'git diff',
    effect: 'modify',
    out: [...diffLines(), L('d', ' 3 files changed, 21 insertions(+), 5 deletions(-)')],
  },
  {
    id: 'git-log',
    group: 'Git',
    cmd: 'git log --oneline',
    out: [
      L('p', '7a7bf2b (HEAD -> main, origin/main) Set header top container min-height to 64px'),
      L('p', '9e1b5cf Commit'),
      L('p', '1e5c488 Per-platform visual baselines (darwin + linux)'),
      L('p', 'f562e1c Update README.md'),
    ],
  },
  { id: 'git-add', group: 'Git', cmd: 'git add .', effect: 'stage', out: [L('d', '(3 files staged)')] },
  {
    id: 'git-commit',
    group: 'Git',
    cmd: 'git commit -m "fix: resolve dashboard responsive layout defects"',
    effect: 'commit',
    out: [
      L('ok', `[${BR} 7be40c1] fix: resolve dashboard responsive layout defects`),
      L('p', ' 3 files changed, 21 insertions(+), 5 deletions(-)'),
    ],
  },
  {
    id: 'git-push',
    group: 'Git',
    cmd: `git push -u origin ${BR}`,
    effect: 'push',
    out: [
      L('warn', '⚠ SIMULATION: no network call is made, nothing is pushed to any remote.'),
      L('p', 'Enumerating objects: 14, done.'),
      L('p', 'Writing objects: 100% (8/8), 1.42 KiB | 1.42 MiB/s, done.'),
      L('p', `To github.com:meridian-demo/banking-ui.git (fictional)`),
      L('ok', ` * [new branch]      ${BR} -> ${BR}`),
      L('p', `branch '${BR}' set up to track 'origin/${BR}'.`),
      L('d', 'webhook → Jenkins: multibranch scan queued'),
    ],
  },
  // ── Code quality & testing ──
  {
    id: 'npm-install',
    group: 'Quality',
    cmd: 'npm install',
    out: [L('p', 'up to date, audited 413 packages in 1s'), L('p', ''), L('ok', 'found 0 vulnerabilities')],
  },
  {
    id: 'npm-lint',
    group: 'Quality',
    cmd: 'npm run lint',
    effect: 'lint',
    out: [L('d', '> meridian-bank-ui-demo@1.0.0 lint'), L('d', '> eslint .'), L('ok', '✔ 0 errors, 0 warnings (38 files)')],
  },
  {
    id: 'npm-unit',
    group: 'Quality',
    cmd: 'npm run test:unit',
    effect: 'unit',
    out: [
      L('d', '> vitest run'),
      L('p', ''),
      L('ok', ' ✓ tests/unit/chrome.test.js (11)'),
      L('ok', ' ✓ tests/unit/navigation.test.js (9)  ← new regression test'),
      L('ok', ' ✓ tests/unit/statement-logic.test.js (17)'),
      L('ok', ' ✓ tests/unit/demo.test.js (11)'),
      L('ok', ' ✓ tests/integration/dashboard.test.js (6)'),
      L('ok', ' ✓ tests/integration/main.test.js (5)'),
      L('ok', ' ✓ tests/integration/statement.test.js (5)'),
      L('p', ''),
      L('p', ' Test Files  7 passed (7)'),
      L('ok', '      Tests  64 passed (64)'),
      L('d', '   Duration  5.45s'),
    ],
  },
  {
    id: 'npm-test',
    group: 'Quality',
    cmd: 'npm run test',
    effect: 'test',
    out: [
      L('d', '> playwright test --project=chromium'),
      L('p', 'Running 96 tests using 4 workers'),
      L('ok', '  ✓ functional › navigation › primary nav toggles at 375px (412ms)'),
      L('ok', '  ✓ functional › forms › search panel opens (188ms)'),
      L('ok', '  ✓ accessibility › dashboard has no axe violations (1.2s)'),
      L('ok', '  ✓ responsive › no horizontal overflow 320–1920px (3.4s)'),
      L('warn', '  ⚠ visual › dashboard-mobile (retry 1 passed)'),
      L('ok', '  ✓ security › no inline credentials in markup (96ms)'),
      L('d', '  …'),
      L('ok', '  94 passed'),
      L('warn', '  2 skipped (webkit-only, tagged @linux-baseline)'),
      L('d', '  (31.4s)'),
    ],
  },
  {
    id: 'npm-coverage',
    group: 'Quality',
    cmd: 'npm run test:coverage',
    effect: 'coverage',
    out: [
      L('d', '> vitest run --coverage'),
      L('ok', ' Test Files  7 passed (7)   Tests  64 passed (64)'),
      L('p', ''),
      L('p', '--------------------|---------|----------|---------|---------'),
      L('p', 'File                | % Stmts | % Branch | % Funcs | % Lines'),
      L('p', '--------------------|---------|----------|---------|---------'),
      L('ok', 'All files           |   94.20 |    88.60 |   96.10 |   94.80'),
      L('p', ' chrome.js          |   96.40 |    90.00 |  100.00 |   97.10'),
      L('p', ' navigation.js      |   93.50 |    87.50 |  100.00 |   94.00'),
      L('p', ' dashboard.js       |   92.30 |    85.00 |   91.70 |   93.00'),
      L('p', '--------------------|---------|----------|---------|---------'),
      L('ok', '✔ coverage thresholds met (min 80%)'),
      L('d', 'report: coverage/index.html'),
    ],
  },
  {
    id: 'npm-e2e',
    group: 'Quality',
    cmd: 'npm run test:e2e',
    effect: 'e2e',
    out: [
      L('d', '> playwright test'),
      L('p', 'Running 128 tests using 4 workers'),
      L('ok', '  ✓ [chromium] 94 passed'),
      L('ok', '  ✓ [firefox]  18 passed'),
      L('ok', '  ✓ [webkit]   14 passed'),
      L('ok', '  ♿ accessibility (axe-core): 12 passed, 0 violations'),
      L('ok', '  📱 responsive 320 / 375 / 768 / 1280 / 1920: 21 passed'),
      L('ok', '  ✔ 126 passed'),
      L('warn', '  2 skipped'),
      L('d', '  (1.1m)'),
    ],
  },
  {
    id: 'npm-build',
    group: 'Quality',
    cmd: 'npm run build',
    effect: 'build',
    out: [
      L('d', '> vite build'),
      L('p', 'vite v8 building for production…'),
      L('p', '✓ 41 modules transformed.'),
      L('p', 'dist/dashboard.html          9.8 kB │ gzip: 2.9 kB'),
      L('p', 'dist/assets/main-3f9a1c.js   18.4 kB │ gzip: 6.7 kB'),
      L('ok', '✔ built in 612ms'),
    ],
  },
];

export const SCRIPTS = Object.fromEntries(COMMANDS.map((c) => [c.cmd, c]));
export const WORKFLOW_GROUPS = ['Git', 'Quality'];

// The same checks as the above, in the failure scenario (used when the scenario is "failing tests").
export const E2E_FAIL_OUT = [
  L('d', '> playwright test'),
  L('p', 'Running 128 tests using 4 workers'),
  L('err', '  ✘ [chromium] functional › navigation toggle opens menu at 375px'),
  L('err', '    Expected: aria-expanded="true"   Received: "false"'),
  L('err', '  ✘ [chromium] responsive › header does not overflow at 320px'),
  L('err', '    Expected scrollWidth (402) <= clientWidth (320)'),
  L('err', '  2 failed'),
  L('ok', '  124 passed'),
  L('warn', '  2 skipped'),
  L('err', '✘ npm run test:e2e exited with code 1'),
];
export const E2E_WARN_OUT = [
  ...COMMANDS.find((c) => c.id === 'npm-e2e').out.slice(0, 5),
  L('warn', '  ⚠ a11y: color-contrast 4.3:1 on .demo-badge (minor, DEF-118)'),
  L('ok', '  ✔ 125 passed'),
  L('warn', '  2 skipped, 1 warning'),
];
