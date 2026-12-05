// Which site the editor works on, how it reads and writes that site's content, and the site's settings.
//
// The site is, in order: ?site=org/site, the Experience Workspace context (when the editor is copied into a
// site's own code), or the host name it is served from (main--site--org.aem.page or .preview.da.live).
// Pages are read from main--site--org.preview.da.live, which serves the previewed site and allows any origin
// to read it, so the editor works wherever it is hosted. Pictures and links keep the site's own aem.page URLs.
// Content is written through the content store the site uses: Experience Workspace (admin.da.live) or the
// Source Bus (api.aem.live). Both take the author's own IMS token from the Experience Workspace SDK.

const SELF = 'a2ui-app-editor';

// Experience Workspace runs at author.aem.live and da.live. Links back into it (browse, the document) go to
// the one that frames the editor, from its frame ancestors or the referrer; author.aem.live when neither
// says. The SDK is loaded from that host too (connect).
const EW_HOSTS = ['https://author.aem.live', 'https://da.live'];
export function ewOrigin(
  ancestors = [...(globalThis.location?.ancestorOrigins || [])],
  referrer = globalThis.document?.referrer || '',
) {
  let from = '';
  try { from = referrer ? new URL(referrer).origin : ''; } catch { /* not a URL */ }
  return [...ancestors, from].find((o) => EW_HOSTS.includes(o)) || EW_HOSTS[0];
}
const q = new URLSearchParams(location.search);

export async function connect() {
  if (window.self === window.top) return null;
  try {
    const { default: DA_SDK } = await import(`${ewOrigin()}/nx/utils/sdk.js`);
    return await Promise.race([DA_SDK, new Promise((r) => { setTimeout(() => r(null), 4000); })]);
  } catch { return null; }
}

export function target(sdk) {
  const p = (q.get('site') || '').split('/').filter(Boolean);
  if (p.length === 2) return { org: p[0], site: p[1] };
  const c = sdk?.context;
  if (c?.org && c?.repo && c.repo !== SELF) return { org: c.org, site: c.repo };
  const h = location.hostname.split('.')[0].split('--');
  if (h.length === 3 && /\.(aem\.(page|live)|preview\.da\.live)$/.test(location.hostname) && h[1] !== SELF) return { org: h[2], site: h[1] };
  return null;
}

export function store(t, kind, token) {
  const auth = token ? { Authorization: `Bearer ${token}` } : null;
  const api = `https://api.aem.live/${t.org}/sites/${t.site}`;
  const ew = ewOrigin();
  const browse = (folder) => `${ew}/#/${t.org}/${t.site}${folder}`;
  const urls = kind === 'da'
    ? {
      source: (p) => `https://admin.da.live/source/${t.org}/${t.site}${p}`,
      preview: (p) => `https://admin.hlx.page/preview/${t.org}/${t.site}/main${p}`,
      live: (p) => `https://admin.hlx.page/live/${t.org}/${t.site}/main${p}`,
      edit: (p) => `${ew}/edit#/${t.org}/${t.site}${p}`,
    }
    : {
      source: (p) => `${api}/source${p}`,
      preview: (p) => `${api}/preview${p}`,
      live: (p) => `${api}/live${p}`,
      edit: (p) => `${ew}/canvas#/${t.org}/${t.site}${p}`,
    };
  return { kind, auth, browse, ...urls };
}

// Source Bus if the site answers there, otherwise Experience Workspace (DA). ?store= or the store setting wins.
export async function detect(t, token, hint) {
  const want = q.get('store') || hint;
  if (want === 'da' || want === 'sourcebus') return want;
  if (!token) return 'da';
  try {
    const r = await fetch(`https://api.aem.live/${t.org}/sites/${t.site}/source/index.html`, { method: 'HEAD', headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) return 'sourcebus';
  } catch { /* fall through */ }
  return 'da';
}

// ---------- settings: an optional sheet on the site, /app/editor.json by default ----------
export const DEFAULTS = {
  name: 'Your app',
  logo: '',
  surface: 'home',
  folder: '/app/home',
  publish: 'live', // 'live' publishes to aem.live; 'preview' stops at aem.page
  catalog: '', // URL of a JS module exporting { catalog }; empty uses the sample catalog
  tabs: 'Home, Search, Lists, Account',
  store: '',
  primary: '#1D5BD6',
  'primary-dark': '#0F2E6B',
  accent: '#FFD23F',
  ink: '#1C1C1A',
  soft: '#5C5C57',
  background: '#F2F3F5',
  font: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'display-font': '',
};
export const DEFAULT_COHORTS = [{ key: 'everyone', label: 'Everyone', rule: 'Everyone who opens the app', color: '#1D5BD6' }];

export const readOrigin = (t) => `https://main--${t.site}--${t.org}.preview.da.live`;

const rowsOf = (j) => {
  if (!j || typeof j !== 'object') return {};
  if (j[':type'] === 'multi-sheet') return Object.fromEntries((j[':names'] || []).map((n) => [n, j[n]?.data || []]));
  return { cohorts: j.data || [] };
};
const lower = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.trim().toLowerCase(), typeof v === 'string' ? v.trim() : v]));

export function settingsFrom(json, t) {
  const sh = rowsOf(json);
  const set = { ...DEFAULTS };
  (sh.settings || []).map(lower).forEach((r) => { if (r.key && r.value !== undefined && r.value !== '') set[r.key.toLowerCase()] = r.value; });
  set.origin = set.origin || `https://main--${t.site}--${t.org}.aem.page`;
  set.read = q.get('origin') || readOrigin(t);
  set.tabs = String(set.tabs).split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5);
  const folder = set.folder.replace(/\/$/, '');
  const cohorts = (sh.cohorts || []).map(lower).filter((r) => r.key).map((r) => ({
    key: r.key, label: r.label || r.key, rule: r.rule || '', color: r.color || set.primary, doc: r.doc || `${folder}/${r.key}`,
  }));
  const list = cohorts.length ? cohorts : DEFAULT_COHORTS.map((c) => ({ ...c, doc: `${folder}/${c.key}` }));
  const starter = (sh.starter || []).map(lower).filter((r) => r.type);
  list.forEach((c) => {
    c.sections = starter.filter((r) => !r.cohort || r.cohort === '*' || r.cohort.split(',').map((s) => s.trim()).includes(c.key))
      .map(({ cohort, ...s }) => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== '' && v !== undefined)));
  });
  return { settings: set, cohorts: list };
}

// Read the sheet through the content store (the author is signed in), else from the site itself.
export async function loadSettings(t, st) {
  const path = q.get('config') || '/app/editor.json';
  const tries = [];
  if (st?.auth) tries.push(() => fetch(st.source(path), { headers: st.auth, cache: 'no-store' }));
  tries.push(() => fetch(`${q.get('origin') || readOrigin(t)}${path}`, { cache: 'no-store' }));
  for (const go of tries) {
    try {
      const r = await go();
      if (r.ok) return { ...settingsFrom(await r.json(), t), from: path };
    } catch { /* next */ }
  }
  return { ...settingsFrom(null, t), from: null };
}

export function theme(el, s) {
  const v = { '--app-primary': s.primary, '--app-primary-dark': s['primary-dark'], '--app-accent': s.accent, '--app-ink': s.ink, '--app-soft': s.soft, '--app-bg': s.background, '--app-font': s.font, '--app-display': s['display-font'] || s.font };
  Object.entries(v).forEach(([k, x]) => el.style.setProperty(k, x));
}
