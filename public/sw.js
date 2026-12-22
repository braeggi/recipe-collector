const PAGES = 'pages-v1';
const ASSETS = 'assets-v1';
const IMAGES = 'images-v1';
const LIMITS = { [PAGES]: 60, [ASSETS]: 150, [IMAGES]: 80 };
const OFFLINE_PAGE = '/offline.html';
const SLOW_NETWORK_MS = 4000;
const SAVED_PATH = /^\/recipes(?:\/[0-9a-f]{8}-[0-9a-f-]{27})?\/?$/i;
const ASSET_REFERENCE = /(?:\/_astro\/|\.\/)[\w.-]+\.(?:js|css)/g;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(ASSETS).then((cache) => cache.add(OFFLINE_PAGE)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldCaches().then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'save-page') return;
  const key = savedPageKey(new URL(event.data.url));
  if (key) event.waitUntil(refreshPage(key));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (sameOrigin && url.pathname === '/auth/logout') {
    event.waitUntil(forgetPersonalData());
    return;
  }
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate' && sameOrigin) event.respondWith(openPage(event, url));
  else if (sameOrigin && url.pathname.startsWith('/_astro/')) event.respondWith(openAsset(request));
  else if (request.destination === 'image' && url.protocol.startsWith('http')) event.respondWith(openImage(event));
});

function savedPageKey(url) {
  const onlyNotice = [...url.searchParams.keys()].every((name) => name === 'notice');
  return SAVED_PATH.test(url.pathname) && onlyNotice ? url.pathname.replace(/\/$/, '') : null;
}

async function openPage(event, url) {
  const key = savedPageKey(url);
  const network = fetch(event.request);
  event.waitUntil(network.then((response) => rememberPage(key, url, response.clone())).catch(() => {}));

  const saved = await findSavedPage(key, url);
  try {
    return await (saved ? Promise.race([network, rejectAfter(SLOW_NETWORK_MS)]) : network);
  } catch {
    return saved ?? (await caches.match(OFFLINE_PAGE)) ?? Response.error();
  }
}

async function findSavedPage(key, url) {
  if (key) return caches.match(key, { cacheName: PAGES });
  const isAppStart = url.pathname === '/';
  if (isAppStart && (await caches.match('/recipes', { cacheName: PAGES }))) return Response.redirect('/recipes');
}

async function rememberPage(key, url, response) {
  if (!key) return;
  if (response.type === 'opaqueredirect') return forgetPersonalData();
  if (response.status === 404) return (await caches.open(PAGES)).delete(key);
  if (!response.ok) return;
  if (url.search) return refreshPage(key);
  return savePage(key, response);
}

async function refreshPage(key) {
  const response = await fetch(key, { redirect: 'manual', cache: 'no-cache' });
  if (response.ok) await savePage(key, response);
}

async function savePage(key, response) {
  const html = await response.clone().text();
  await store(PAGES, key, response);
  await saveReferencedAssets(html);
}

async function saveReferencedAssets(source) {
  const cache = await caches.open(ASSETS);
  const paths = new Set((source.match(ASSET_REFERENCE) ?? []).map((path) => path.replace(/^\.\//, '/_astro/')));
  await Promise.all(
    [...paths].map(async (path) => {
      if (await cache.match(path)) return;
      const response = await fetch(path).catch(() => null);
      if (!response?.ok) return;
      await cache.put(path, response.clone());
      if (path.endsWith('.js')) await saveReferencedAssets(await response.text());
    }),
  );
}

async function openAsset(request) {
  const saved = await caches.match(request, { cacheName: ASSETS });
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await store(ASSETS, request, response.clone());
  return response;
}

async function openImage(event) {
  try {
    const response = await fetch(event.request);
    if (response.ok || response.type === 'opaque') event.waitUntil(store(IMAGES, event.request, response.clone()));
    return response;
  } catch {
    return (await caches.match(event.request, { cacheName: IMAGES })) ?? Response.error();
  }
}

async function store(cacheName, key, response) {
  const cache = await caches.open(cacheName);
  await cache.delete(key);
  await cache.put(key, response);
  const keys = (await cache.keys()).filter((request) => new URL(request.url).pathname !== OFFLINE_PAGE);
  await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMITS[cacheName])).map((request) => cache.delete(request)));
}

function forgetPersonalData() {
  return Promise.all([caches.delete(PAGES), caches.delete(IMAGES)]);
}

async function removeOldCaches() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => !(name in LIMITS)).map((name) => caches.delete(name)));
}

function rejectAfter(milliseconds) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('slow network')), milliseconds));
}
