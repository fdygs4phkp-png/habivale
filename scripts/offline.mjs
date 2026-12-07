// Offline-Fähigkeit für die Web-App (GitHub Pages unter /habivale/).
// Wird von pages.mjs nach dem Kopieren nach docs/ aufgerufen:
//  - docs/sw.js: Service Worker, legt beim ersten Besuch die ganze App (Seiten, Code, Schriften, Bilder) im Gerät ab
//    und liefert sie ohne Internet aus. Neue Version = neuer Cache, alte werden gelöscht.
//  - docs/manifest.webmanifest + Icon: „Zum Home-Bildschirm“ öffnet die App wie eine eigene App.
//  - in jede HTML-Seite: Link zum Manifest und Anmeldung des Service Workers.
import { readdirSync, statSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = '/habivale/';

function walk(dir, rel = '') {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') || / \d+(\.|$)/.test(name)) continue; // .nojekyll, iCloud-Doppel wie „assets 2“
    const p = join(dir, name);
    const r = rel ? rel + '/' + name : name;
    if (statSync(p).isDirectory()) out.push(...walk(p, r));
    else out.push(r);
  }
  return out;
}

export function makeOffline(docs, version) {
  // Icon für den Home-Bildschirm
  copyFileSync('assets/icon.png', join(docs, 'icon.png'));
  writeFileSync(
    join(docs, 'manifest.webmanifest'),
    JSON.stringify(
      {
        name: 'Habivale',
        short_name: 'Habivale',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        background_color: '#0E1630',
        theme_color: '#0E1630',
        icons: [{ src: BASE + 'icon.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
      },
      null,
      2,
    ),
  );

  // HTML-Seiten: Manifest + Service Worker anmelden
  const head =
    `<link rel="manifest" href="${BASE}manifest.webmanifest"/>` +
    `<link rel="apple-touch-icon" href="${BASE}icon.png"/>` +
    `<meta name="apple-mobile-web-app-capable" content="yes"/>` +
    `<script>if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('${BASE}sw.js',{scope:'${BASE}'}).catch(function(){})})}</script>`;
  const files = walk(docs);
  for (const f of files.filter((f) => f.endsWith('.html'))) {
    const p = join(docs, f);
    const html = readFileSync(p, 'utf8');
    if (!html.includes('manifest.webmanifest')) writeFileSync(p, html.replace('</head>', head + '</head>'));
  }

  // Liste aller Dateien, die offline da sein sollen (nicht: version.json – die muss immer frisch vom Netz kommen)
  const urls = files
    .filter((f) => f !== 'version.json' && f !== 'sw.js')
    .map((f) => encodeURI(BASE + f)); // so, wie der Browser die Adresse schreibt (@, +, Klammern bleiben)
  urls.unshift(BASE);
  urls.push(BASE + 'manifest.webmanifest', BASE + 'icon.png');
  const list = [...new Set(urls)];

  const sw = `// Habivale – Offline-Speicher. Automatisch erzeugt von scripts/offline.mjs, nicht von Hand ändern.
const VERSION = ${JSON.stringify(version)};
const CACHE = 'habivale-' + VERSION;
const FILES = ${JSON.stringify(list)};

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // einzeln laden: eine fehlende Datei soll nicht alles verhindern
    await Promise.all(FILES.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('habivale-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(${JSON.stringify(BASE)})) return; // z. B. Supabase: immer Netz
  if (url.pathname.endsWith('/version.json')) return; // Update-Prüfung: immer Netz

  if (req.mode === 'navigate') {
    // Seiten: zuerst Netz (damit Updates ankommen), ohne Internet aus dem Speicher
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) (await caches.open(CACHE)).put(url.pathname, res.clone());
        return res;
      } catch {
        const c = await caches.open(CACHE);
        let p = url.pathname;
        return (await c.match(p)) || (await c.match(p.replace(/\\/$/, '') + '.html')) || (await c.match(${JSON.stringify(BASE)})) || Response.error();
      }
    })());
    return;
  }

  // Code, Schriften, Bilder: zuerst aus dem Speicher, sonst Netz (und merken)
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') c.put(req, res.clone());
    return res;
  })());
});
`;
  writeFileSync(join(docs, 'sw.js'), sw);
  console.log('Offline: ' + list.length + ' Dateien im Service Worker');
}
