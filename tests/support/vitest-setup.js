// Shared jsdom setup: jsdom has no <dialog> modal API or matchMedia, which the application relies on.
import { afterEach, vi } from 'vitest';

if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

afterEach(() => {
  document.body.innerHTML = '';
  document.body.removeAttribute('data-page');
  document.documentElement.className = '';
  sessionStorage.clear();
  vi.useRealTimers();
});
