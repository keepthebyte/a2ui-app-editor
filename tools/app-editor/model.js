// AEM content <-> A2UI, for one app screen (a surface).
//
// Three shapes of the same screen:
//   sections   what an author edits: one block per section in a document, key | value rows
//   model      the sections with their content read from the site's own web pages (the A2UI data model)
//   messages   A2UI v1.0: createSurface, updateComponents (the layout), updateDataModel (the content)
//
// A section carries its own words, or points at a block on a web page (Source + Block). Block content is read
// from the page, so a change on the website shows up in the app the next time the screen is built.

export const BLOCK = { hero: 'app-hero', cards: 'app-cards', banner: 'app-banner' };
const TYPE = Object.fromEntries(Object.entries(BLOCK).map(([k, v]) => [v, k]));
// the rows an author sees in each block, in order
export const FIELDS = {
  hero: ['heading', 'text', 'button', 'action', 'source', 'block'],
  cards: ['heading', 'text', 'button', 'action', 'layout', 'show', 'count', 'source', 'block'],
  banner: ['heading', 'text', 'button', 'action', 'tone', 'progress'],
};
export const EDITABLE = { hero: ['heading', 'text', 'button'], cards: ['heading', 'text', 'button'], banner: ['heading', 'text', 'button'] };
export const LAYOUTS = { tabs: 'Tabs', stack: 'Stack', list: 'List' };
// older documents
const LAYOUT_ALIAS = { week: 'tabs', docket: 'list' };
const SHOW_ALIAS = { dishes: 'images', products: 'rows' };

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
const txt = (el) => clean(el && el.textContent);
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const PRICE = /^(?:[$€£¥₹]\s?\d|[A-Z]{3}\s?\d|\d[\d.,]*\s?(?:[€£$]|kr|zł))/;
export const isPrice = (s) => PRICE.test(clean(s));
const HEAD = 'h1, h2, h3, h4, h5, h6';

// ---------- reading pages: EDS .plain.html, or a source document ----------
export function parseBlocks(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const els = doc.querySelectorAll('main > div > div[class], body > div > div[class]');
  return [...els].map((el) => ({ name: el.classList[0], rows: [...el.children].map((r) => [...r.children]) }));
}

// ---------- the authored document ----------
export function fromDoc(html) {
  const blocks = parseBlocks(html);
  const sections = blocks.filter((b) => TYPE[b.name]).map((b) => {
    const s = { type: TYPE[b.name] };
    b.rows.forEach(([k, v]) => {
      if (!k || !v) return;
      const key = txt(k).toLowerCase();
      const a = v.querySelector('a');
      s[key] = a ? new URL(a.getAttribute('href'), 'https://x').pathname : txt(v);
    });
    if (s.layout) s.layout = LAYOUT_ALIAS[s.layout] || s.layout;
    if (s.show) s.show = SHOW_ALIAS[s.show] || s.show;
    return s;
  });
  const meta = blocks.find((b) => b.name === 'metadata');
  return { sections, found: !!sections.length, meta: meta ? Object.fromEntries(meta.rows.map(([k, v]) => [txt(k).toLowerCase(), txt(v)])) : {} };
}

export function toDoc(sections, { title, cohort, rule, surface, catalog }) {
  const row = (k, v) => `<div><div>${k[0].toUpperCase()}${k.slice(1)}</div><div>${v}</div></div>`;
  const blocks = sections.map((s) => {
    const rows = FIELDS[s.type].filter((k) => s[k] !== undefined && s[k] !== '').map((k) => row(k, k === 'source' ? `<a href="${esc(s[k])}">${esc(s[k])}</a>` : `<p>${esc(s[k])}</p>`));
    return `<div><div class="${BLOCK[s.type]}">${rows.join('')}</div></div>`;
  });
  const meta = `<div><div class="metadata">${row('title', esc(title))}${row('cohort', esc(cohort))}${rule ? row('rule', esc(rule)) : ''}${row('surface', esc(surface))}${row('catalog', esc(catalog))}${row('robots', 'noindex, nofollow')}</div></div>`;
  return `<body><header></header><main>${blocks.join('')}${meta}</main><footer></footer></body>`;
}

// ---------- reusing the website's content ----------
// read(path) returns { html, base } for a page; the editor decides where from (the site, or its source).
export function pages(read) {
  const cache = new Map();
  const get = (path) => {
    const p = path === '/' ? '/index' : path;
    if (!cache.has(p)) cache.set(p, read(p).then((r) => ({ ...r, blocks: r.html ? parseBlocks(r.html) : [] })).catch(() => ({ html: '', blocks: [] })));
    return cache.get(p);
  };
  get.forget = () => cache.clear();
  return get;
}

const abs = (src, base) => { try { return new URL(src, base).href; } catch { return src; } };

function intro(b) {
  const r = b.rows.find((cells) => cells.length === 1 && cells[0].querySelector('h1, h2, h3') && !cells[0].querySelector('img'));
  if (!r) return {};
  const h = r[0].querySelector('h1, h2, h3');
  return { heading: txt(h), text: txt([...r[0].querySelectorAll('p')].find((p) => txt(p))) };
}

// One item per row: a row with a picture is a card; a row of text with a price is a line in a list.
export function items(b, base) {
  const out = [];
  b.rows.forEach((cells) => {
    const all = cells.map(txt);
    const img = cells.map((c) => c.querySelector('img')).find(Boolean);
    const pi = all.findIndex(isPrice);
    if (img) {
      const tc = cells.find((c) => c.querySelector(HEAD)) || cells.find((c) => !c.querySelector('img') && txt(c) && !isPrice(txt(c)));
      if (!tc) return;
      const h = tc.querySelector(HEAD);
      const ps = [...tc.querySelectorAll('p')].map(txt).filter((t) => t && !isPrice(t));
      const title = h ? txt(h) : ps.shift() || txt(tc);
      if (!title || (cells.length === 1 && !h)) return;
      const label = cells.length > 2 && cells[0] !== tc && !cells[0].querySelector('img') && !isPrice(all[0]) ? all[0] : '';
      const a = tc.querySelector('a');
      out.push({ kind: 'card', image: abs(img.getAttribute('src'), base), alt: img.getAttribute('alt') || title, title, text: ps[0] || '', meta: ps[1] || '', label, price: pi >= 0 ? all[pi] : '', link: a ? abs(a.getAttribute('href'), base) : '' });
    } else if (cells.length >= 2 && pi > 0) {
      const pc = cells[pi];
      const struck = pc.querySelector('em, del, s');
      const price = clean(txt(pc).replace(struck ? txt(struck) : '\u0000', ''));
      const next = all[pi + 1] || '';
      const was = struck ? txt(struck).replace(/^was\s*/i, '') : (isPrice(next) ? next : '');
      const note = all.slice(pi + 1).find((t) => t && !isPrice(t)) || '';
      out.push({ kind: 'row', title: all[0], price, was, note });
    }
  });
  return out;
}

function hero(b, base) {
  const img = b.rows.flat().map((c) => c.querySelector('img')).find(Boolean);
  const h = b.rows.flat().find((c) => c.querySelector(HEAD));
  const pr = b.rows.flat().map(txt).find(isPrice);
  return { image: img ? abs(img.getAttribute('src'), base) : '', alt: img?.getAttribute('alt') || '', heading: h ? txt(h.querySelector(HEAD)) : '', text: h ? txt([...h.querySelectorAll('p')].find((p) => txt(p))) : '', price: pr || '' };
}

const progressOf = (v) => {
  if (!v) return 0;
  const m = String(v).replace(/,/g, '').match(/^([\d.]+)\s*\/\s*([\d.]+)$/);
  const n = m ? +m[1] / +m[2] : parseFloat(v) > 1 ? parseFloat(v) / 100 : parseFloat(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
};

// sections -> data model (what the app binds to)
export async function resolve(sections, page) {
  const out = [];
  for (const s of sections) {
    const d = { type: s.type, source: s.source || '', block: s.block || '', found: true };
    let src = {};
    let list = [];
    if (s.source && s.block) {
      const p = await page(s.source);
      const b = p.blocks.find((x) => x.name === s.block);
      if (!b) d.found = false;
      else if (s.type === 'hero') src = hero(b, p.base);
      else { src = intro(b); list = items(b, p.base); }
      d.via = p.via || '';
    }
    d.heading = s.heading ?? src.heading ?? '';
    d.text = s.text ?? src.text ?? '';
    d.button = s.button ?? '';
    d.action = s.action || (s.type === 'cards' ? 'add_to_cart' : 'open');
    if (s.type === 'hero') Object.assign(d, { image: src.image || '', alt: src.alt || '', price: src.price || '' });
    if (s.type === 'cards') {
      const show = s.show || 'all';
      d.items = list.filter((i) => (show === 'images' ? i.kind === 'card' : show === 'rows' ? i.kind === 'row' : true)).slice(0, +s.count || 4);
      d.labels = d.items.length > 1 && d.items.every((i) => i.label);
      const want = s.layout && LAYOUTS[s.layout] ? s.layout : '';
      d.layout = want === 'tabs' && !d.labels ? 'stack' : want || (d.items.every((i) => i.kind === 'row') && d.items.length ? 'list' : 'stack');
    }
    if (s.type === 'banner') { d.tone = s.tone || 'plain'; d.progress = progressOf(s.progress); }
    out.push(d);
  }
  return { sections: out };
}

// ---------- A2UI: one catalog component per section, bound to its slice of the data model ----------
export const NAMES = { hero: 'Hero', banner: 'Banner', tabs: 'Tabs', stack: 'Stack', list: 'List' };
export function components(model) {
  const c = [{ id: 'root', component: 'Screen', children: model.sections.map((_, i) => `s${i}`) }];
  model.sections.forEach((s, i) => {
    const p = `/sections/${i}`;
    const bind = (k) => ({ '@path': `${p}/${k}` });
    const comp = { id: `s${i}`, component: NAMES[s.type] || NAMES[s.layout], section: i, actionName: s.action, headline: bind('heading'), text: bind('text'), button: bind('button') };
    if (s.type === 'hero') Object.assign(comp, { image: bind('image'), alt: bind('alt'), price: bind('price') });
    if (s.type === 'cards') comp.items = bind('items');
    if (s.type === 'banner') Object.assign(comp, { tone: bind('tone'), progress: bind('progress') });
    c.push(comp);
  });
  return c;
}

export function messages(model, catalogId, surfaceId = 'home') {
  return [
    { version: '1.0', createSurface: { surfaceId, catalogId } },
    { version: '1.0', updateComponents: { surfaceId, components: components(model) } },
    { version: '1.0', updateDataModel: { surfaceId, path: '/', value: model } },
  ];
}
