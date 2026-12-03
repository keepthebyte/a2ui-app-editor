#!/usr/bin/env node
// Local development: serves this repo, and passes every other path to the site you edit, so the editor reads
// the site's pages from the same origin (no CORS). No dependencies.
//
//   node dev.mjs org/site [--port 3000] [--config ./my-editor.json]
//   open http://localhost:3000/tools/app-editor.html?site=org/site&origin=http://localhost:3000
//
// Without Experience Workspace there is no sign-in, so the editor is preview only: it shows the published
// screens and lets you try edits, but cannot save. --config serves a local settings sheet at /app/editor.json.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const site = args.find((a) => /^[\w.-]+\/[\w.-]+$/.test(a));
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
if (!site) { console.error('Usage: node dev.mjs org/site [--port 3000] [--config file.json]'); process.exit(1); }
const [org, name] = site.split('/');
const upstream = `https://main--${name}--${org}.aem.page`;
const port = +opt('port', 3000);
const config = opt('config');
const root = fileURLToPath(new URL('.', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (config && path === '/app/editor.json') {
    res.writeHead(200, { 'content-type': TYPES['.json'] }); res.end(await readFile(config)); return;
  }
  const file = normalize(join(root, path));
  if (file.startsWith(root) && !path.includes('/.')) {
    try {
      if ((await stat(file)).isFile()) { res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(await readFile(file)); return; }
    } catch { /* not ours: pass it on */ }
  }
  const up = await fetch(`${upstream}${req.url}`);
  const headers = { 'content-type': up.headers.get('content-type') || 'application/octet-stream' };
  res.writeHead(up.status, headers);
  res.end(Buffer.from(await up.arrayBuffer()));
}).listen(port, () => console.log(`http://localhost:${port}/tools/app-editor.html?site=${site}&origin=http://localhost:${port}`));
