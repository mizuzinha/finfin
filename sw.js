// Guarda o Finfin no aparelho para abrir sem internet.
// Com internet, a versão publicada sempre vem primeiro; a cópia só entra quando a rede falha ou demora.
// Lançamentos e senha não passam por aqui: a conversa com a planilha vai direto para o Google.
const PREFIX = 'finfin-app-';
const CACHE = PREFIX + 'v1';
const BASE = new URL('./', self.registration.scope);
const PAGE = new URL('index.html', BASE).href;
const OLD_RPG = new URL('rpg.html', BASE).href;
const IMAGES = ['bg_mar_dia.jpeg', 'bg_mar_dia.jpg', 'bg_mar_dia.png', 'bg_mar_noite.jpeg', 'bg_mar_noite.jpg', 'bg_mar_noite.png', 'bg-dia.jpg', 'bg-noite.jpg', 'coin.jpeg', 'favicon.png', 'oinc.jpeg', 'avatar_1.png', 'avatar_2.png', 'avatar_3.png', 'avatar_4.png', 'avatar_5.png', 'avatar_6.png', 'avatar_7.png', 'avatar_8.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new Request(PAGE, { cache: 'reload' }));
    // Imagem que falte não impede o app de abrir sem internet
    await Promise.all([OLD_RPG, ...IMAGES.map((f) => new URL(f, BASE).href)].map((u) => cache.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function page(url, key) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  const fresh = fetch(url, { cache: 'no-store' }).then(async (res) => {
    if (res.ok) await cache.put(key, res.clone());
    return res;
  });
  if (!saved) return fresh;
  fresh.catch(() => {});
  const late = new Promise((resolve) => setTimeout(() => resolve(null), 4000));
  try {
    const res = await Promise.race([fresh, late]);
    return res && res.ok ? res : saved;
  } catch {
    return saved;
  }
}

// Imagens e letras: usa a cópia na hora e renova por trás
async function asset(event, key) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  const fresh = fetch(event.request).then(async (res) => {
    if (res.ok || res.type === 'opaque') await cache.put(key, res.clone());
    return res;
  });
  if (!saved) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return saved;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (FONT_HOSTS.includes(url.hostname)) { event.respondWith(asset(event, url.href)); return; }
  if (url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  const file = url.pathname.slice(BASE.pathname.length);
  if (req.mode === 'navigate') {
    if (file === '' || file === 'index.html') event.respondWith(page(url.href, PAGE));
    else if (file === 'rpg.html') event.respondWith(page(url.href, OLD_RPG));
    return;
  }
  if (req.destination === 'image' && !file.includes('/')) event.respondWith(asset(event, url.origin + url.pathname));
});