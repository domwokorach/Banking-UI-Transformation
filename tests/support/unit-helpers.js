// Helpers shared by the Vitest unit and integration suites.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { vi } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');

/** The real synthetic data served to the browser, so integration tests exercise production content. */
export const readData = (name) => JSON.parse(readFileSync(resolve(ROOT, 'public/data', `${name}.json`), 'utf8'));

/** Body markup of a real application page (scripts in it are not executed when assigned via innerHTML). */
export function pageBody(file) {
  const html = readFileSync(resolve(ROOT, 'src', file), 'utf8');
  return html.slice(html.indexOf('<body'), html.indexOf('</body>')).replace(/^<body[^>]*>/, '');
}

/** Stubs fetch() with the real JSON files. `overrides` maps a file name to a Response-like object or a function. */
export function stubFetch(overrides = {}) {
  const fetchMock = vi.fn(async (url) => {
    const name = String(url)
      .replace(/^data\//, '')
      .replace(/\.json$/, '');
    const override = overrides[name];
    if (override) return typeof override === 'function' ? override() : override;
    return { ok: true, status: 200, json: async () => structuredClone(readData(name)) };
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Controllable matchMedia: set `mq.matches` via `mq.fire(value)` to emulate a viewport change. */
export function installMatchMedia(matches = false) {
  const listeners = new Set();
  const mq = {
    matches,
    media: '',
    addEventListener: (_type, fn) => listeners.add(fn),
    removeEventListener: (_type, fn) => listeners.delete(fn),
    fire(next) {
      mq.matches = next;
      listeners.forEach((fn) => fn({ matches: next }));
    },
  };
  window.matchMedia = vi.fn(() => mq);
  return mq;
}

/** Lets pending promise callbacks (fetch mocks, awaited renders) settle. */
export const flush = () => new Promise((r) => setTimeout(r, 0));
