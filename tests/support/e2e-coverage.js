// Browser (Chromium) coverage settings shared by the Playwright fixture and the global setup/teardown.
// Collected from the Vite dev server, so scripts and stylesheets map one-to-one onto src/ (no minified bundle involved).
// This report is independent of the Vitest report in reports/coverage and is never merged with it.
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');

const enabled = process.env.E2E_COVERAGE === '1';

const options = {
  name: 'Meridian Bank UI: Playwright browser coverage (Chromium)',
  outputDir: path.join(ROOT, 'reports/coverage-e2e'),
  // html/v8: browsable reports. json + json-summary + lcovonly: machine-readable. console-summary: terminal.
  reports: ['v8', 'v8-json', 'html', 'json', 'json-summary', 'lcovonly', 'console-summary'],
  // Only the application's own scripts and stylesheets (not Vite's client, node_modules or the sprite/JSON requests).
  entryFilter: (entry) => /^https?:\/\/localhost:\d+\/(js|css)\/.+\.(js|css)(\?.*)?$/.test(entry.url),
  // Served files are reported as localhost-<port>/js/main.js; fold them onto the repository path src/js/main.js
  // so measured and unvisited files line up.
  sourcePath: (filePath, info) => {
    // Source maps name the file bare ("main.js"); the related dist file carries the directory.
    const m = (info.distFile || filePath).match(/(?:src|localhost-\d+)\/((?:js|css)\/.+)$/);
    return m ? `src/${m[1]}` : filePath;
  },
  // Unvisited files are listed at 0% instead of silently disappearing.
  all: {
    dir: [path.join(ROOT, 'src/js'), path.join(ROOT, 'src/css')],
    filter: { '**/*.js': true, '**/*.css': true },
  },
};

module.exports = { enabled, options };
