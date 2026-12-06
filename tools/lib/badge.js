// Shields-style SVG badge rendering shared by the coverage and badge tools. No network access, no dependencies.
// Every badge carries role="img", an aria-label and a <title>, so it is announced by screen readers.

const COLORS = {
  brightgreen: '#4c1',
  green: '#97ca00',
  yellowgreen: '#a4a61d',
  amber: '#dfb317',
  orange: '#fe7d37',
  red: '#e05d44',
  grey: '#9f9f9f',
  blue: '#007ec6',
  label: '#555',
};

const escapeXML = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const textWidth = (s) => Math.round(String(s).length * 6.4 + 10);

/** @param {{label: string, value: string, color: string, title?: string}} b */
function renderBadge({ label, value, color, title }) {
  const [lw, rw] = [textWidth(label), textWidth(value)];
  const [l, v] = [escapeXML(label), escapeXML(value)];
  const hover = escapeXML(title || `${label}: ${value}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="20" role="img" aria-label="${l}: ${v}"><title>${hover}</title><linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient><clipPath id="r"><rect width="${lw + rw}" height="20" rx="3" fill="#fff"/></clipPath><g clip-path="url(#r)"><rect width="${lw}" height="20" fill="${COLORS.label}"/><rect x="${lw}" width="${rw}" height="20" fill="${color}"/><rect width="${lw + rw}" height="20" fill="url(#s)"/></g><g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="${lw / 2}" y="14">${l}</text><text x="${lw + rw / 2}" y="14">${v}</text></g></svg>\n`;
}

/** JavaScript coverage colour scale: >=95 bright green, >=90 green, >=80 yellow-green, >=70 orange, else red, missing grey. */
function coverageColor(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return COLORS.grey;
  if (pct >= 95) return COLORS.brightgreen;
  if (pct >= 90) return COLORS.green;
  if (pct >= 80) return COLORS.yellowgreen;
  if (pct >= 70) return COLORS.orange;
  return COLORS.red;
}

/** Truncates (never rounds up) to one decimal so a badge cannot claim more than was measured. */
const formatPct = (pct) => `${(Math.floor(pct * 10) / 10).toFixed(1)}%`;

function coverageBadge(label, pct, title) {
  const missing = pct === null || pct === undefined || Number.isNaN(pct);
  return {
    label,
    value: missing ? 'unavailable' : formatPct(pct),
    color: coverageColor(pct),
    title: missing ? `${label}: unavailable (report missing or invalid)` : title,
  };
}

/** Lighthouse category scores (0-100) use Lighthouse's own bands: 90+ good, 50-89 needs improvement, <50 poor. */
function scoreBadge(label, score, title) {
  if (score === null || score === undefined) return { label, value: 'unavailable', color: COLORS.grey };
  return { label, value: String(score), color: score >= 90 ? COLORS.brightgreen : score >= 50 ? COLORS.orange : COLORS.red, title };
}

/** Test-result badge. `c` = {passed, failed, skipped, flaky, total} or null when no report exists. */
function testBadge(label, c, title) {
  if (!c) return { label, value: 'unavailable', color: COLORS.grey, title: `${label}: unavailable (no report)` };
  if (c.total === 0) return { label, value: 'not run', color: COLORS.grey, title: `${label}: no tests executed` };
  if (c.failed > 0) return { label, value: `${c.failed} failed, ${c.passed} passed`, color: COLORS.red, title };
  if (c.passed === 0) return { label, value: `${c.skipped} skipped`, color: COLORS.grey, title };
  const extras = [c.flaky ? `${c.flaky} flaky` : '', c.skipped ? `${c.skipped} skipped` : ''].filter(Boolean);
  return {
    label,
    value: [`${c.passed} passed`, ...extras].join(', '),
    color: c.flaky || c.skipped ? COLORS.amber : COLORS.brightgreen,
    title,
  };
}

module.exports = { COLORS, escapeXML, renderBadge, coverageColor, coverageBadge, scoreBadge, testBadge, formatPct };
