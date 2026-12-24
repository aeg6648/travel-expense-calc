// TRIP-B service worker: the home page, and with it the trips saved in this
// browser, opens without a connection.
//
//   Pages        come from the network. When that fails, the home page is shown
//                from a copy and any other page is replaced by /offline.html.
//   Build files  (/_next/static/) never change under one address, so a stored
//                one is used first.
//   The rest     is left to the browser and never stored: prices and everything
//                else under /api/, /go, shared trips, the owner's page, other
//                sites.
//
// The page asks for a new copy whenever the home page is opened
// (components/OfflineNotice.tsx). The copy is replaced only after every file the
// new version needs has arrived, so its parts always fit together. A tab may
// still run the version before, whose files are kept until the next change.
//
// To switch all of this off, deploy a worker that only calls
// self.registration.unregister().

const SHELL = 'tripb-shell-2';
const BUILD = 'tripb-build-1';
const HOME = '/';
const OFFLINE = '/offline.html';
const ICON = '/icons/icon-192.png'; // shown on the offline page
const LIST = '/home-files.json'; // only in the store: { base, now, before }, paths of build files

const PATIENCE = 6000; // ms before a copy is shown instead of a page that does not come
const MOST_HOME = 80; // files of one version of the home page
const MOST_OTHERS = 120; // newest files of other pages

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      await shell.addAll([OFFLINE, ICON].map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('tripb-') && n !== SHELL && n !== BUILD).map((n) => caches.delete(n)));
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(event, url.pathname === HOME));
  else if (url.pathname.startsWith('/_next/static/')) event.respondWith(buildFile(event));
  else if (url.pathname === ICON) event.respondWith(fetch(request).catch(async () => (await find(SHELL, ICON)) || Response.error()));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'keep-home') event.waitUntil(keepHome(event.data.all === true));
});

// ── Answering ──

async function find(store, key) {
  const cache = await caches.open(store);
  return cache.match(key, { ignoreVary: true });
}

async function page(event, isHome) {
  const answer = Promise.resolve(event.preloadResponse).then((early) => early || fetch(event.request));
  event.waitUntil(answer.then(tidyOnce, () => {}));
  const copy = isHome ? await find(SHELL, HOME) : undefined;
  if (!copy) return answer.catch(async () => (await find(SHELL, OFFLINE)) || Response.error());

  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(resolve, PATIENCE); });
  const res = await Promise.race([answer.catch(() => undefined), late]);
  clearTimeout(timer);
  return res && res.status < 500 ? res : copy;
}

async function buildFile(event) {
  const build = await caches.open(BUILD);
  const kept = await build.match(event.request, { ignoreSearch: true, ignoreVary: true });
  if (kept) return kept;
  const res = await fetch(event.request);
  if (isBuildFile(res)) {
    const spare = res.clone();
    event.waitUntil(build.put(new URL(event.request.url).pathname, spare).catch(() => {})); // the disk may be full
  }
  return res;
}

/** The development server uses the same addresses again for changed files and does not say "immutable". */
function isBuildFile(res) {
  return res.ok && res.type === 'basic' && /immutable/.test(res.headers.get('cache-control') || '');
}

// ── Keeping the home page ──

let keeping = null;

/** `all`: also what the page loads only on demand, such as the trip planner. */
function keepHome(all) {
  // Several tabs may ask at once. A failure leaves the copy as it was.
  if (!keeping) keeping = renewCopy(all).catch(() => {}).finally(() => { keeping = null; });
  return keeping;
}

async function renewCopy(all) {
  const res = await fetch(HOME, { cache: 'no-cache' });
  if (!res.ok || res.redirected || !/^text\/html/.test(res.headers.get('content-type') || '')) return;
  const html = await res.text();
  const shell = await caches.open(SHELL);
  const build = await caches.open(BUILD);

  // What the page names itself is needed to start it.
  const files = new Set(pathsIn(html));
  if (files.size === 0 || files.size > MOST_HOME) return;
  const base = [...files].sort().join();
  let scripts = await Promise.all([...files].map((path) => textOf(build, path)));
  if (scripts.includes(null)) return;

  // What its scripts can load later is good to have. They may name more scripts in turn.
  for (let round = 0; all && round < 3; round++) {
    const more = [...new Set(scripts.flatMap(partsIn))].filter((path) => !files.has(path)).slice(0, MOST_HOME - files.size);
    if (more.length === 0) break;
    scripts = await Promise.all(more.map(async (path) => {
      const text = await textOf(build, path).catch(() => null);
      if (text !== null) files.add(path);
      return text || '';
    }));
  }

  const old = await readList();
  const sameBuild = old.base === base;
  const list = {
    base,
    now: sameBuild ? [...new Set([...old.now, ...files])] : [...files],
    before: sameBuild ? old.before : old.now,
  };
  await shell.put(LIST, new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } }));
  await shell.put(HOME, new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // The page can read this, so it knows that it is a copy and from when.
      'Server-Timing': `copy;desc="${new Date().toISOString()}"`,
    },
  }));
  await tidy();
}

/** Stores a build file if necessary. The text of scripts, '' for others, null when it could not be fetched. */
async function textOf(build, path) {
  let res = await build.match(path, { ignoreVary: true });
  if (!res) {
    res = await fetch(path).catch(() => null);
    if (!res || !isBuildFile(res)) return null;
    await build.put(path, res.clone());
  }
  return path.endsWith('.js') ? res.text() : '';
}

/** Build files named in a page or a script. */
function pathsIn(text) {
  return [...text.matchAll(/static\/(?:chunks|css|media)\/[\w./%@~+-]+?\.(?:js|css|woff2)(?!\w)/g)].map((m) => `/_next/${m[0]}`);
}

/**
 * Files a script can load later. Turbopack writes their paths out. webpack puts
 * them together from ids: "static/chunks/"+(({12:"map"})[e]||e)+"."+({12:"3f…"})[e]+".js"
 */
function partsIn(script) {
  const paths = pathsIn(script);
  const rule = /"static\/chunks\/"\+([^]{1,20000}?)\+"\.js"/.exec(script);
  if (!rule) return paths;
  const maps = [...rule[1].matchAll(/\{([^{}]*)\}/g)].map((m) => new Map([...m[1].matchAll(/["']?([\w-]+)["']?:["']([\w.~-]+)["']/g)].map((pair) => [pair[1], pair[2]])));
  const hashes = maps.pop() || new Map();
  const names = maps.pop() || new Map();
  for (const [id, hash] of hashes) paths.push(`/_next/static/chunks/${names.get(id) || id}.${hash}.js`);
  return paths;
}

async function readList() {
  try {
    const stored = await find(SHELL, LIST);
    const list = await stored.json();
    if (Array.isArray(list.now) && Array.isArray(list.before)) return list;
  } catch { /* nothing kept yet */ }
  return { base: '', now: [], before: [] };
}

/** Build files are kept for two versions of the home page and for the pages opened last. */
async function tidy() {
  const build = await caches.open(BUILD);
  const { now, before } = await readList();
  const home = new Set([...now, ...before]);
  const others = (await build.keys()).filter((r) => !home.has(new URL(r.url).pathname)); // oldest first
  await Promise.all(others.slice(0, -MOST_OTHERS).map((r) => build.delete(r)));
}

// Visitors who never open the home page also collect files of old versions.
let tidied = false;
async function tidyOnce() {
  if (tidied) return;
  tidied = true;
  await tidy().catch(() => {});
}
