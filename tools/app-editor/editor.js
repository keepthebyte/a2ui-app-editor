import { connect, target, store, detect, loadSettings, theme } from './site.js';
import { EDITABLE, LAYOUTS, esc, fromDoc, toDoc, resolve, messages, components, pages } from './model.js';
import { phone, renderer, toast, loadCatalog } from './shell.js';

const $ = (s) => document.querySelector(s);
const q = new URLSearchParams(location.search);
const st = { cohort: q.get('cohort'), pane: 'sections', sections: [], model: null, origin: 'new', dirty: false, edited: false, log: [], taps: [], dev: false };

// ---------- no site: ask for one ----------
function pick() {
  document.body.innerHTML = `<div class="pick"><h1>App editor</h1><p>Which site's app screens do you want to edit? Enter it as <code>org/site</code>, the way it appears in Experience Workspace.</p>
    <form><input name="site" placeholder="org/site" pattern="[\\w.-]+/[\\w.-]+" required aria-label="Site"><button class="b primary">Open</button></form></div>`;
  document.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const u = new URL(location.href); u.searchParams.set('site', e.target.site.value.trim());
    location.href = u.href;
  });
}

// on its own (not framed by Experience Workspace), keep the workspace's margin around the cards
if (window.self === window.top) document.body.classList.add('solo');
const sdk = await connect();
const t = target(sdk);
if (!t) { pick(); throw new Error('No site chosen'); }
const token = sdk?.token || null;
const kind = await detect(t, token);
const S = store(t, kind, token);
const { settings: set, cohorts, from: configFrom } = await loadSettings(t, S);
const { catalog, custom } = await loadCatalog(set.catalog);
const CATALOG = catalog.id;
const surface = set.surface || 'home';
if (!cohorts.some((c) => c.key === st.cohort)) st.cohort = cohorts[0].key;
const cohort = () => cohorts.find((c) => c.key === st.cohort);
theme(document.documentElement, set);
document.title = `App editor · ${set.name}`;

// the site's web pages, as previewed; if they can't be read, their source (unpublished) through the session
const page = pages(async (path) => {
  const base = `${set.origin}${path}`;
  try {
    const r = await fetch(`${set.read}${path}.plain.html`);
    if (r.ok) return { html: await r.text(), base, via: 'site' };
  } catch { /* cross-origin: try the source */ }
  if (S.auth) {
    const r = await fetch(S.source(`${path}.html`), { headers: S.auth });
    if (r.ok) return { html: await r.text(), base, via: 'source' };
  }
  return { html: '', base };
});

// ---------- load: the saved document if there is one, else the starter ----------
async function load({ starter = false } = {}) {
  const c = cohort();
  st.dirty = false; st.edited = false; st.log = []; page.forget();
  let got = null;
  if (!starter) {
    try {
      const r = S.auth ? await fetch(S.source(`${c.doc}.html`), { headers: S.auth, cache: 'no-store' }) : await fetch(`${set.read}${c.doc}.plain.html`, { cache: 'no-store' });
      if (r.ok) got = fromDoc(await r.text());
    } catch { /* a fresh draft */ }
  }
  if (got?.found) { st.sections = got.sections; st.origin = 'saved'; } else { st.sections = structuredClone(c.sections); st.origin = 'new'; st.dirty = st.sections.length > 0; }
  st.model = await resolve(st.sections, page);
  draw(); render(true);
}

// ---------- the phone ----------
const ph = phone($('#phone'), { name: set.name, logo: set.logo, tabs: set.tabs, label: surface });
let cart = 0;
const r = renderer(ph, catalog, (a) => {
  st.taps.unshift(a);
  if (/add|cart/.test(a.name)) { cart += 1; ph.querySelector('.count').textContent = cart; toast(ph, `Added ${a.context?.item || ''}`); } else toast(ph, `The app handles: ${a.name.replace(/_/g, ' ')}`);
  if (st.pane === 'actions') pane();
});
function fit() { const s = $('.stage'); const k = Math.min(1, (s.clientWidth - 40) / 436); ph.style.transform = `scale(${k})`; }
addEventListener('resize', fit);

function render(full) {
  const msgs = messages(st.model, CATALOG, surface);
  if (!st.model.sections.length) { r.restart([]); ph.querySelector('.surface').innerHTML = '<p class="empty">Nothing on this screen yet. Add a section on the right.</p>'; } else r.restart(msgs);
  if (full) msgs.forEach((m) => logMsg(m, 'From AEM'));
  if (st.pane !== 'sections') pane();
}

function json(o) {
  return esc(JSON.stringify(o, null, 2)).replace(/&quot;([^&]+?)&quot;:/g, '<span class="k">"$1"</span>:').replace(/: &quot;(.*?)&quot;/g, ': <span class="s">"$1"</span>').replace(/: (\d+)/g, ': <span class="n">$1</span>');
}
function logMsg(m, who) { st.log.push({ m, who, t: new Date() }); if (st.log.length > 40) st.log.shift(); }
function send(m) { r.send([m]); logMsg(m, 'Edit'); if (st.pane === 'stream') pane(true); }

// ---------- what an author sees ----------
const KIND = (s) => (s.type === 'hero' ? 'Feature' : s.type === 'banner' ? 'Message' : 'Cards');
const LABEL = { heading: 'Headline', text: 'Description', button: 'Button' };
const ICON = {
  Feature: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 4 4 3-3 6 6"/>',
  Cards: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/>',
  Message: '<rect x="3" y="7" width="18" height="10" rx="3"/><path d="M7 12h6"/>',
};
const ico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

function draw() {
  const c = cohort();
  $('#site').textContent = c.label;
  $('#site').title = `${set.name} › ${surface} › ${c.label}`;
  $('#auds').innerHTML = cohorts.map((a) => `<button class="aud" role="radio" data-aud="${esc(a.key)}" aria-checked="${a.key === st.cohort}"><i style="background:${esc(a.color)}"></i><b>${esc(a.label)}</b>${a.rule ? `<small>${esc(a.rule)}</small>` : ''}</button>`).join('');
  const can = !!S.auth;
  const O = { new: ['new', 'New draft · not saved'], saved: ['saved', 'Saved draft'] };
  const [cls, label] = can ? O[st.origin] : ['warn', 'Preview only'];
  $('#origin').className = `pill ${cls}`; $('#origin').textContent = can && st.dirty && st.origin === 'saved' ? 'Changes not saved' : label;
  $('#save').disabled = !can; $('#publish').disabled = !can;
  $('#save').title = can ? 'Save your changes without changing the app' : 'Open the editor in Experience Workspace to save';
  $('#publish').title = can ? 'People in this cohort see it the next time the app loads the screen' : 'Open the editor in Experience Workspace to publish';
  $('#open').href = S.edit(c.doc);
  // back to this screen's folder in the Experience Workspace file browser
  const folder = c.doc.slice(0, c.doc.lastIndexOf('/'));
  $('#back').href = S.browse(folder);
  $('#back-name').textContent = folder.split('/').pop() || t.site;
  $('#onphone').href = `${new URL('./app-editor/preview.html', location.href).pathname}?site=${t.org}/${t.site}&cohort=${encodeURIComponent(c.key)}`;
  $('#compose').disabled = !c.sections.length;
  $('#where').innerHTML = `Site <code>${esc(t.org)}/${esc(t.site)}</code> · ${kind === 'da' ? 'Experience Workspace' : 'Source Bus'} · document <code>${esc(c.doc)}</code> · settings ${configFrom ? `<code>${esc(configFrom)}</code>` : 'defaults (no settings sheet)'} · catalog ${custom ? `<code>${esc(set.catalog)}</code>` : 'sample'}`;
  pane();
}

function pane(newest) {
  const el = $('#pane');
  if (st.pane === 'sections') {
    el.innerHTML = `<p class="explain"><b>Change the words and the phone updates as you type.</b> Nothing reaches the app until you publish.</p>${st.model.sections.map(secView).join('')}
      <div class="add-row">Add <button class="b" data-add="hero">Feature</button><button class="b" data-add="cards">Cards</button><button class="b" data-add="banner">Message</button></div>`;
  } else if (st.pane === 'stream') {
    el.innerHTML = `<p class="explain"><b>The A2UI v1.0 messages the app receives</b>, newest first. A change of words is one <code>updateDataModel</code>; a change of layout is <code>updateComponents</code>. Components come from the app's catalog (<code>${esc(CATALOG)}</code>); words and prices sit in the data model.</p>${st.log.slice().reverse().map((x, i) => `<section class="msg${newest && i === 0 ? ' new' : ''}"><header>${Object.keys(x.m).find((k) => k !== 'version')}<span>${x.who} · ${x.t.toLocaleTimeString()}</span></header><pre>${json(x.m)}</pre></section>`).join('')}`;
  } else {
    el.innerHTML = `<p class="explain"><b>Taps go back as A2UI actions.</b> The app handles them, or passes them to an agent. Tap a button on the phone.</p>${st.taps.map((a) => `<section class="msg"><header>action · ${esc(a.name)}<span>${new Date(a.timestamp || Date.now()).toLocaleTimeString()}</span></header><pre>${json(a)}</pre></section>`).join('')}`;
  }
}

function secView(s, i) {
  const src = st.sections[i] || {};
  const n = st.model.sections.length;
  const kind = KIND(s);
  const thumb = s.image || s.items?.find((x) => x.image)?.image;
  const from = s.source && s.block
    ? (s.found
      ? `<p class="src">${s.type === 'hero' ? 'Picture' : `${s.items?.length || 0} item${s.items?.length === 1 ? '' : 's'}`} from <a href="${esc(set.origin)}${esc(s.source)}" target="_blank" rel="noopener">${esc(s.source)}</a>${s.via === 'source' ? ' (unpublished source)' : ''}. Change them on that page.</p>`
      : `<p class="src missing">No <code>${esc(s.block)}</code> block on ${esc(s.source)}.</p>`)
    : '';
  const fields = EDITABLE[s.type].map((k) => `<div class="fld"><label for="f${i}${k}">${LABEL[k]}</label><input id="f${i}${k}" data-i="${i}" data-k="${k}" value="${esc(src[k] ?? '')}" placeholder="${esc(s[k] && src[k] === undefined ? s[k] : '')}"></div>`).join('');
  const where = s.type === 'banner' ? '' : `<div class="fld pair"><label for="f${i}source">From page</label><input id="f${i}source" data-i="${i}" data-k="source" value="${esc(src.source || '')}" placeholder="/path"><input data-i="${i}" data-k="block" value="${esc(src.block || '')}" placeholder="block name" aria-label="Block"></div>`;
  const layout = s.type !== 'cards' ? '' : `<div class="fld"><label>Show as</label><div class="seg sm" role="radiogroup" aria-label="Show as">${Object.entries(LAYOUTS).filter(([v]) => v !== 'tabs' || s.labels).map(([v, l]) => `<button role="radio" data-i="${i}" data-set="layout" data-v="${v}" aria-checked="${s.layout === v}">${l}</button>`).join('')}</div></div>
    <div class="fld"><label>How many</label><div class="seg sm" role="radiogroup" aria-label="How many">${[2, 3, 4, 5, 7].map((v) => `<button role="radio" data-i="${i}" data-set="count" data-v="${v}" aria-checked="${(+src.count || 4) === v}">${v}</button>`).join('')}</div></div>`;
  const tools = `<button class="ic" data-mv="${i}:-1" ${i ? '' : 'disabled'} title="Move up" aria-label="Move up"><i class="i i-chevronup"></i></button><button class="ic" data-mv="${i}:1" ${i < n - 1 ? '' : 'disabled'} title="Move down" aria-label="Move down"><i class="i i-chevrondown"></i></button><button class="ic" data-rm="${i}" title="Remove from this screen" aria-label="Remove"><i class="i i-delete"></i></button>`;
  return `<div class="sec" data-sec="${i}"><div class="sec-h">${thumb ? `<img class="th" src="${esc(thumb)}" alt="">` : `<span class="th">${ico(kind)}</span>`}<div class="sec-t"><b>${kind}</b><small>${esc(s.heading || s.text || '')}</small></div><span class="sp"></span>${tools}</div>${from}${fields}${where}${layout}<code class="dev-only tech">app-${s.type} · component s${i}${s.block ? ` · ${esc(s.source)} › ${esc(s.block)}` : ''}</code></div>`;
}

// ---------- editing: words are data-model updates, layout is a component update ----------
let timer;
async function refresh(i, input) {
  const fresh = (await resolve([st.sections[i]], page)).sections[0];
  const layoutChanged = !ph.querySelector('a2ui-surface') || st.model.sections[i]?.layout !== fresh.layout || st.model.sections[i]?.items?.length !== fresh.items?.length || st.model.sections[i]?.found !== fresh.found;
  st.model.sections[i] = fresh;
  st.dirty = true; st.edited = true; if (st.origin === 'saved' && S.auth) $('#origin').textContent = 'Changes not saved';
  if (input) input.closest('.sec').querySelector('.sec-t small').textContent = fresh.heading || fresh.text || '';
  if (layoutChanged) { await relayout(); return; }
  send({ version: '1.0', updateDataModel: { surfaceId: surface, path: `/sections/${i}`, value: fresh } });
}
$('#pane').addEventListener('input', (e) => {
  const { i, k } = e.target.dataset; if (i === undefined || !k) return;
  const v = e.target.value;
  if (v) st.sections[+i][k] = v; else delete st.sections[+i][k];
  clearTimeout(timer);
  if (k === 'source' || k === 'block') timer = setTimeout(() => refresh(+i), 500);
  else refresh(+i, e.target);
});
async function relayout() {
  st.dirty = true; st.edited = true;
  // the phone redraws from scratch (the surface may not exist yet); the log shows what an app already showing it receives
  logMsg({ version: '1.0', updateComponents: { surfaceId: surface, components: components(st.model) } }, 'Edit');
  logMsg({ version: '1.0', updateDataModel: { surfaceId: surface, path: '/', value: st.model } }, 'Edit');
  const focus = document.activeElement?.id;
  render(false); draw();
  if (focus) { const el = document.getElementById(focus); el?.focus(); el?.setSelectionRange?.(el.value.length, el.value.length); }
}
const NEW = {
  hero: { type: 'hero', heading: 'A new feature', button: 'Open' },
  cards: { type: 'cards', heading: 'New cards', source: '/', block: '', count: '3' },
  banner: { type: 'banner', heading: 'A new message.', button: 'Open' },
};
$('#pane').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const { mv, rm, set: key, v, add } = b.dataset;
  if (mv) { const [i, d] = mv.split(':').map(Number); [st.sections[i], st.sections[i + d]] = [st.sections[i + d], st.sections[i]]; [st.model.sections[i], st.model.sections[i + d]] = [st.model.sections[i + d], st.model.sections[i]]; }
  else if (rm) { st.sections.splice(+rm, 1); st.model.sections.splice(+rm, 1); }
  else if (key) { const i = +b.dataset.i; st.sections[i][key] = v; st.model.sections[i] = (await resolve([st.sections[i]], page)).sections[0]; }
  else if (add) { const s = structuredClone(NEW[add]); st.sections.push(s); st.model.sections.push((await resolve([s], page)).sections[0]); }
  else return;
  await relayout();
  if (add) $('#pane').lastElementChild.previousElementSibling?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('#pane').addEventListener('mouseover', (e) => ph.querySelector('.slot').classList.toggle('flash', !!e.target.closest('[data-sec]')));
$('#pane').addEventListener('mouseleave', () => ph.querySelector('.slot').classList.remove('flash'));

const status = (s) => { $('#status').textContent = s; };
// Show or hide a side panel, as Experience Workspace's canvas does: the panel closes from its own header;
// while it is closed, the editor's toolbar shows the button that opens it again.
function panel(side, show) {
  $(`#${side}`).hidden = !show;
  $(`#open-${side}`).hidden = show;
  fit();
  $(show ? `#close-${side}` : `#open-${side}`).focus();
}
document.addEventListener('click', async (e) => {
  if (!e.target.closest('.more')) $('.more').open = false;
  const b = e.target.closest('button'); if (!b || b.closest('#pane')) return;
  if (b.closest('.menu')) $('.more').open = false;
  if (b.dataset.aud) {
    if (st.dirty && S.auth && st.sections.length && !window.confirm('Leave this cohort without saving?')) return;
    st.cohort = b.dataset.aud; const u = new URL(location.href); u.searchParams.set('cohort', st.cohort); history.replaceState(null, '', u); await load();
  } else if (b.dataset.pane) { st.pane = b.dataset.pane; document.querySelectorAll('[data-pane]').forEach((x) => x.setAttribute('aria-checked', x === b)); pane(); }
  else if (b.id === 'compose') { await load({ starter: true }); status('Started again from the starter. Save to keep it.'); }
  else if (b.id === 'devtoggle') { st.dev = !st.dev; document.body.classList.toggle('dev', st.dev); b.setAttribute('aria-checked', st.dev); if (!st.dev) { st.pane = 'sections'; document.querySelectorAll('[data-pane]').forEach((x) => x.setAttribute('aria-checked', x.dataset.pane === 'sections')); } pane(); }
  else if (/^(open|close)-(left|right)$/.test(b.id)) panel(b.id.split('-')[1], b.id.startsWith('open'));
  else if (b.id === 'save') await save();
  else if (b.id === 'publish') await publish();
});

// Going back to the file browser keeps the author's edits: save first, then leave. Untouched drafts aren't written.
$('#back').addEventListener('click', async (e) => {
  if (!st.edited || !S.auth) return;
  e.preventDefault();
  if (!(await save())) return;
  try { window.top.location.href = $('#back').href; } catch { status('Saved. Select the folder link again to go back.'); }
});

async function save() {
  const c = cohort();
  status('Saving…');
  const body = toDoc(st.sections, { title: `${set.name} · ${surface} · ${c.label}`, cohort: c.label, rule: c.rule, surface, catalog: CATALOG });
  const opts = kind === 'da'
    ? (() => { const fd = new FormData(); fd.append('data', new Blob([body], { type: 'text/html' })); return { method: 'PUT', headers: S.auth, body: fd }; })()
    : { method: 'PUT', headers: { ...S.auth, 'Content-Type': 'text/html' }, body };
  const res = await fetch(S.source(`${c.doc}.html`), opts);
  if (res.ok) { st.origin = 'saved'; st.dirty = false; st.edited = false; draw(); status(`Saved · ${new Date().toLocaleTimeString()}`); } else status(`Couldn't save (${res.status}). Try again.`);
  return res.ok;
}
async function publish() {
  const c = cohort();
  if ((st.dirty || st.origin === 'new') && !(await save())) return;
  status('Publishing…');
  const p = await fetch(S.preview(c.doc), { method: 'POST', headers: S.auth });
  if (!p.ok) { status(`Couldn't preview (${p.status}). Try again.`); return; }
  if (set.publish === 'live') {
    const l = await fetch(S.live(c.doc), { method: 'POST', headers: S.auth });
    if (!l.ok) { status(`Previewed, but couldn't publish (${l.status}).`); return; }
  }
  status(`Live for ${c.label} · ${new Date().toLocaleTimeString()}`);
}

fit();
try { await load(); } catch (e) { status(`Couldn't load this screen: ${e.message}`); console.error(e); }
