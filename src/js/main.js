// Entry point: renders shared chrome, wires shared behaviours, then starts the page module.
import { renderChrome, initAccordions, initDisclosures, initFooterCollapse, initBanner } from './components/chrome.js';
import { initNavigation } from './components/navigation.js';
import { initDemoLinks, loadJSON } from './utils/demo.js';
import { initDashboard, initSidebar } from './pages/dashboard.js';
import { initStatement } from './pages/statement.js';

async function start() {
  const page = document.body.dataset.page;
  renderChrome();
  initDemoLinks();
  initDisclosures();
  initAccordions();
  initNavigation();
  initFooterCollapse();

  if (page === 'dashboard' || page === 'statement') {
    const bannerMount = document.querySelector('[data-mount="banner"]');
    try {
      const notifications = await loadJSON('notifications');
      if (bannerMount) initBanner(bannerMount, notifications);
      const unread = document.querySelector('[data-unread]');
      if (unread) unread.textContent = notifications.messages.unread;
    } catch (err) {
      console.warn(err);
    }
    await initSidebar();
    if (page === 'dashboard') await initDashboard();
    if (page === 'statement') await initStatement();
  }
}

start().catch((err) => console.error(err));
