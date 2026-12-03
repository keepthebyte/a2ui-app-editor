// The native app's own frame, mocked: status bar, app bar, tab bar. It ships inside the app, so AEM never
// sends it and nobody edits it. Only the slot between the bars is an A2UI surface.
import { MessageProcessor } from 'https://esm.sh/@a2ui/web_core@0.17.0';
import { basicCatalog } from 'https://esm.sh/@a2ui/web_core@0.17.0/catalogs/basic/v1';
import { renderMarkdown } from 'https://esm.sh/@a2ui/markdown-it@0.2.5';
import 'https://esm.sh/@a2ui/lit@0.17.0';
import { esc } from './model.js';

const I = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  cart: '<path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
  tab: '<rect x="4" y="4" width="16" height="16" rx="4"/>',
  home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

export function phone(host, { name = 'Your app', logo = '', tabs = [], label = 'home' } = {}) {
  const mark = logo ? `<img src="${esc(logo)}" alt="${esc(name)}" width="30" height="30">` : `<span class="mark" aria-label="${esc(name)}">${esc(name.trim()[0] || 'A')}</span>`;
  host.innerHTML = `
  <div class="phone">
    <div class="shell top" data-shell="Status bar and app bar: part of the app">
      <div class="status"><b>9:41</b><span><i></i><i></i><i></i><em></em></span></div>
      <div class="appbar">${mark}<div class="search">${svg('search')}Search</div><button class="cart" aria-label="Cart">${svg('cart')}<span class="count">0</span></button></div>
    </div>
    <div class="slot"><div class="slot-tag">A2UI surface · ${esc(label)}</div><div class="surface"></div></div>
    <nav class="shell tabs" data-shell="Tab bar: part of the app">
      ${tabs.map((l, i) => `<span class="${i ? '' : 'on'}">${svg(i ? 'tab' : 'home')}${esc(l)}</span>`).join('')}
    </nav>
    <div class="toast" role="status"></div>
  </div>`;
  return host.querySelector('.phone');
}

// one renderer per phone: the A2UI web renderer (@a2ui/lit) with the basic catalog and the app's catalog
export function renderer(phoneEl, catalog, onAction) {
  const slot = phoneEl.querySelector('.surface');
  slot.addEventListener('context-request', (e) => {
    if (e.context === Symbol.for('A2UIMarkdown')) { e.stopPropagation(); e.callback(renderMarkdown); }
  });
  let processor;
  const reset = () => {
    processor?.dispose?.();
    slot.innerHTML = '';
    processor = new MessageProcessor([basicCatalog, catalog], (a) => onAction?.(a));
    processor.onSurfaceCreated((s) => { const el = document.createElement('a2ui-surface'); el.surface = s; slot.append(el); });
  };
  reset();
  return {
    send(msgs) { processor.processMessages(msgs); },
    restart(msgs) { reset(); processor.processMessages(msgs); },
  };
}

export function toast(phoneEl, text) {
  const t = phoneEl.querySelector('.toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(t.timer); t.timer = setTimeout(() => t.classList.remove('on'), 2200);
}

export async function loadCatalog(url) {
  if (url) {
    try { const m = await import(url); if (m.catalog) return { catalog: m.catalog, custom: true }; } catch (e) { console.warn('Catalog failed to load, using the sample', e); }
  }
  const m = await import('./catalog.js');
  return { catalog: m.catalog, custom: false };
}
