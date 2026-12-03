// A sample A2UI catalog: the components a native app would ship. AEM composes them; it never redefines them.
// A real app has its own catalog (SwiftUI, Jetpack Compose, Flutter, React Native); this one draws the same
// contract in the browser so authors can see the screen. Point the `catalog` setting at your own module to
// swap it: export `catalog` (an A2UI Catalog) with these component names and properties.
//
// Theme with CSS custom properties on the phone: --app-primary, --app-primary-dark, --app-accent, --app-ink,
// --app-soft, --app-bg, --app-font, --app-display. The renderer draws into the page, not a shadow root, so
// every class here starts with sx- to stay clear of the page's own styles. Every tap is an A2UI action naming what was tapped.
import { Catalog } from 'https://esm.sh/@a2ui/web_core@0.17.0';
import { A2uiLitElement } from 'https://esm.sh/@a2ui/web_core@0.17.0/universal';
import { CommonSchemas, ChildListSchema } from 'https://esm.sh/@a2ui/web_core@0.17.0/v1_0';
import { z } from 'https://esm.sh/zod@3.25.76';
import { html, css, nothing } from 'https://esm.sh/lit@3.3.3';

export const CATALOG_ID = 'https://github.com/keepthebyte/a2ui-app-editor/catalogs/sample/v1';
const S = CommonSchemas.DynamicString.optional();
const V = CommonSchemas.DynamicValue.optional();

const plus = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
const tag = (p) => (p ? html`<span class="sx-tk">${p}</span>` : nothing);

class Base extends A2uiLitElement {
  tap(name, context) { this.context?.dispatchAction?.({ event: { name, context } }); }
  section() { return this.controller?.props?.section; }
  list(p) { return Array.isArray(p.items) ? p.items : []; }
  head(p) { return p.headline || p.text ? html`<div class="sx-hd">${p.headline ? html`<h3>${p.headline}</h3>` : nothing}${p.text ? html`<p>${p.text}</p>` : nothing}</div>` : nothing; }
}

const shared = css`
  :is(sample-hero, sample-tabs, sample-stack, sample-list, sample-banner) { display: block; font-family: var(--app-font, system-ui, sans-serif); color: var(--app-ink, #1C1C1A); }
  .sx-hd { padding: 24px 20px 12px; }
  .sx-hd h3 { margin: 0; font: 700 21px/1.2 var(--app-display, var(--app-font)); text-wrap: balance; }
  .sx-hd p { margin: 6px 0 0; font-size: 14px; line-height: 1.45; color: var(--app-soft, #5C5C57); }
  .sx-tk { display: inline-block; padding: 3px 8px; border-radius: 8px; background: var(--app-accent, #FFD23F); color: var(--app-ink, #1C1C1A); font-weight: 700; font-size: 15px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .sx-meta { font-size: 13px; line-height: 1.4; color: var(--app-soft, #5C5C57); }
  .sx-add { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--app-primary, #1D5BD6); color: #fff; cursor: pointer; }
  .sx-add svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
  .sx-add.sx-on { background: var(--app-primary-dark, #0F2E6B); }
  .sx-pill { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--app-primary, #1D5BD6); color: #fff; font: 700 15px var(--app-font); cursor: pointer; }
  button:active { transform: scale(.97); }`;

// ---------- Hero: picture, headline, one action ----------
class Hero extends Base {
  static styles = [shared, css`
    .sx-h { background: var(--app-primary-dark, #0F2E6B); color: #fff; padding: 18px 20px 22px; }
    img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 16px; }
    h2 { font: 700 28px/1.1 var(--app-display, var(--app-font)); margin: 16px 0 8px; text-wrap: balance; }
    p { margin: 0 0 16px; font-size: 16px; line-height: 1.45; opacity: .85; }
    .sx-go { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 52px; padding: 0 8px 0 22px; border: 0; border-radius: 999px; background: var(--app-accent, #FFD23F); color: var(--app-ink, #1C1C1A); font: 700 16px var(--app-font); cursor: pointer; }
    .sx-go span { background: var(--app-ink, #1C1C1A); color: var(--app-accent, #FFD23F); border-radius: 999px; padding: 8px 14px; }`];
  render() {
    const p = this.controller?.props; if (!p) return nothing;
    return html`<section class="sx-h">${p.image ? html`<img src=${p.image} alt=${p.alt || ''}>` : nothing}${p.headline ? html`<h2>${p.headline}</h2>` : nothing}${p.text ? html`<p>${p.text}</p>` : nothing}
      ${p.button ? html`<button class="sx-go" @click=${() => this.tap(p.actionName || 'open', { section: this.section(), item: p.headline, price: p.price || '' })}>${p.button}${p.price ? html`<span>${p.price}</span>` : nothing}</button>` : nothing}</section>`;
  }
}

// ---------- Tabs: one item open at a time, picked by its label (no carousels) ----------
class Tabs extends Base {
  static properties = { sel: { state: true } };
  static styles = [shared, css`
    .sx-tabs { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; padding: 0 20px 14px; }
    .sx-tabs button { display: grid; justify-items: center; gap: 1px; min-width: 0; padding: 8px 2px; border: 1px solid #D4D6DA; border-radius: 12px; background: #fff; color: inherit; font: 600 12px/1.2 var(--app-font); cursor: pointer; }
    .sx-tabs button small { font-size: 11px; font-weight: 500; opacity: .75; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sx-tabs button[aria-selected='true'] { background: var(--app-primary-dark, #0F2E6B); border-color: transparent; color: #fff; }
    .sx-card { margin: 0 20px; border-radius: 24px; overflow: hidden; background: #fff; box-shadow: 0 16px 36px -18px rgb(0 0 0 / 40%); }
    img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
    .sx-c { padding: 16px 18px 18px; } h4 { margin: 0 0 4px; font: 700 20px/1.2 var(--app-display, var(--app-font)); }
    .sx-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 14px; }`];
  render() {
    const p = this.controller?.props; if (!p) return nothing;
    const items = this.list(p); if (!items.length) return nothing;
    const sel = Math.min(this.sel ?? 0, items.length - 1);
    const d = items[sel];
    return html`${this.head(p)}
      <div class="sx-tabs" role="tablist">${items.map((x, i) => { const [w, ...rest] = String(x.label || i + 1).split(/\s+/); return html`<button role="tab" aria-selected=${i === sel} @click=${() => { this.sel = i; }}>${w}${rest.length ? html`<small>${rest.join(' ')}</small>` : nothing}</button>`; })}</div>
      <article class="sx-card">${d.image ? html`<img src=${d.image} alt=${d.alt || d.title}>` : nothing}<div class="sx-c"><h4>${d.title}</h4><div class="sx-meta">${d.text || d.meta}</div>
        <div class="sx-row">${tag(d.price)}${p.button ? html`<button class="sx-pill" @click=${() => this.tap(p.actionName || 'open', { section: this.section(), item: d.title, price: d.price, label: d.label })}>${p.button}</button>` : nothing}</div></div></article>`;
  }
}

// ---------- Stack: cards one under another, picture beside the words ----------
class Stack extends Base {
  static properties = { added: { state: true } };
  static styles = [shared, css`
    ul { list-style: none; margin: 0; padding: 0 20px; display: grid; gap: 10px; }
    li { display: grid; grid-template-columns: 88px 1fr auto; gap: 14px; align-items: center; padding: 10px; border-radius: 18px; background: #fff; }
    li.sx-noimg { grid-template-columns: 1fr auto; padding-left: 16px; }
    img { width: 88px; height: 88px; border-radius: 12px; object-fit: cover; display: block; }
    h4 { margin: 0 0 3px; font: 700 16px/1.25 var(--app-font); } .sx-tk { margin-top: 8px; }`];
  render() {
    const p = this.controller?.props; if (!p) return nothing;
    this.added ??= new Set();
    return html`${this.head(p)}<ul>${this.list(p).map((d) => html`<li class=${d.image ? '' : 'sx-noimg'}>${d.image ? html`<img src=${d.image} alt=${d.alt || d.title}>` : nothing}<div><h4>${d.title}</h4><div class="sx-meta">${d.text || d.meta}</div>${tag(d.price)}</div>
      ${p.button ? html`<button class="sx-add ${this.added.has(d.title) ? 'sx-on' : ''}" aria-label="${p.button} ${d.title}" @click=${() => { this.added = new Set([...this.added, d.title]); this.tap(p.actionName || 'open', { section: this.section(), item: d.title, price: d.price || '' }); }}>${plus}</button>` : nothing}</li>`)}</ul>`;
  }
}

// ---------- List: lines of text with a price, on one card ----------
class List extends Base {
  static properties = { added: { state: true } };
  static styles = [shared, css`
    .sx-l { margin: 0 20px; padding: 4px 16px; background: #fff; border-radius: 16px; }
    .sx-ln { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; align-items: center; padding: 12px 0; border-bottom: 1px solid #E6E7EA; }
    .sx-ln:last-child { border-bottom: 0; }
    h4 { margin: 0; font: 600 15px/1.3 var(--app-font); }
    .sx-pr { grid-column: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .sx-was { font-size: 13px; color: var(--app-soft, #5C5C57); text-decoration: line-through; }
    .sx-meta { grid-column: 1; } .sx-add { grid-column: 2; grid-row: 1 / span 3; }`];
  render() {
    const p = this.controller?.props; if (!p) return nothing;
    this.added ??= new Set();
    return html`${this.head(p)}<div class="sx-l">${this.list(p).map((d) => html`<div class="sx-ln"><h4>${d.title}</h4>
      <div class="sx-pr">${tag(d.price)}${d.was ? html`<span class="sx-was">${d.was}</span>` : nothing}</div>${d.note || d.text ? html`<div class="sx-meta">${d.note || d.text}</div>` : nothing}
      ${p.button ? html`<button class="sx-add ${this.added.has(d.title) ? 'sx-on' : ''}" aria-label="${p.button} ${d.title}" @click=${() => { this.added = new Set([...this.added, d.title]); this.tap(p.actionName || 'open', { section: this.section(), item: d.title, price: d.price || '' }); }}>${plus}</button>` : nothing}</div>`)}</div>`;
  }
}

// ---------- Banner: one line and one action, with an optional progress bar ----------
class Banner extends Base {
  static styles = [shared, css`
    .sx-b { display: flex; align-items: center; gap: 14px; margin: 22px 20px 0; padding: 16px 16px 16px 18px; border-radius: 18px; background: #fff; }
    .sx-b p { flex: 1; min-width: 0; margin: 0; font-size: 15px; line-height: 1.4; }
    .sx-b .sx-pill { flex: none; min-height: 40px; padding: 0 16px; font-size: 14px; background: #fff; color: var(--app-primary, #1D5BD6); border: 1.5px solid currentColor; }
    .sx-b.sx-accent { background: color-mix(in srgb, var(--app-accent, #FFD23F) 22%, #fff); }
    .sx-b.sx-dark { background: var(--app-primary-dark, #0F2E6B); color: #fff; } .sx-b.sx-dark .sx-pill { background: transparent; color: #fff; }
    .sx-bar { display: block; height: 6px; border-radius: 3px; background: color-mix(in srgb, currentColor 14%, transparent); margin-top: 10px; overflow: hidden; }
    .sx-bar i { display: block; height: 100%; background: var(--app-primary, #1D5BD6); border-radius: 3px; } .sx-dark .sx-bar i { background: var(--app-accent, #FFD23F); }`];
  render() {
    const p = this.controller?.props; if (!p) return nothing;
    return html`<div class="sx-b sx-${p.tone || 'plain'}"><p>${p.headline ? html`<b>${p.headline}</b> ` : nothing}${p.text || ''}${p.progress ? html`<span class="sx-bar"><i style="width:${Math.round(p.progress * 100)}%"></i></span>` : nothing}</p>
      ${p.button ? html`<button class="sx-pill" @click=${() => this.tap(p.actionName || 'open', { section: this.section() })}>${p.button}</button>` : nothing}</div>`;
  }
}

// ---------- Screen: the surface's root, sections one under another ----------
class Screen extends Base {
  static styles = css`sample-screen { display: block; padding-bottom: 28px; }`;
  render() {
    const p = this.controller?.props; if (!p) return nothing;
    return html`${(Array.isArray(p.children) ? p.children : []).map((c) => this.renderNode(c))}`;
  }
}

const base = { headline: S, text: S, button: S, section: V, actionName: S };
const API = {
  Screen: { children: ChildListSchema.describe('REF:#/$defs/ChildList|The sections, top to bottom.') },
  Hero: { ...base, image: S, alt: S, price: S },
  Tabs: { ...base, items: V },
  Stack: { ...base, items: V },
  List: { ...base, items: V },
  Banner: { ...base, tone: S, progress: V },
};
const EL = { Screen, Hero, Tabs, Stack, List, Banner };
export const catalog = new Catalog(CATALOG_ID, '1.0', Object.entries(API).map(([name, shape]) => {
  const el = EL[name];
  el.tagName = `sample-${name.toLowerCase()}`;
  return { name, schema: z.object(shape), tagName: el.tagName, element: el };
}));
