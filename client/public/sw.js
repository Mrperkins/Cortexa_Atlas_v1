// Generic browser storage is for anonymous public application files only.
// Governed offline clinical/Place snapshots require a separate authorization path.
const CACHE_NAME = "atlas-static-v2";
const STATIC_ASSETS = ["/", "/manifest.json", "/favicon.png", "/icon-192.png",
  "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png"];
const PUBLIC_TYPES = {
  ".js": ["text/javascript", "application/javascript"],
  ".css": ["text/css"], ".svg": ["image/svg+xml"], ".png": ["image/png"],
  ".jpg": ["image/jpeg"], ".jpeg": ["image/jpeg"], ".webp": ["image/webp"],
  ".woff": ["font/woff"], ".woff2": ["font/woff2"],
};
const ownedCache = (name) => /^(syndex-|atlas-static-)/.test(name);
function staticPath(url) {
  if (url.origin !== self.location.origin || url.search || url.hash) return false;
  return STATIC_ASSETS.includes(url.pathname) ||
    /^\/assets\/[A-Za-z0-9_-]+\.(?:js|css|svg|png|jpg|jpeg|webp|woff2?)$/.test(url.pathname);
}
function safePublicResponse(url, response) {
  if (!response || !response.ok || response.status !== 200 || response.redirected ||
      !["basic", "default"].includes(response.type) ||
      !staticPath(url)) return false;
  if (response.url && response.url !== url.href) return false;
  const control = response.headers.get("cache-control") || "";
  const vary = (response.headers.get("vary") || "").toLowerCase().split(",").map(v => v.trim());
  if (/(?:^|,)\s*(?:private|no-store)(?:\s|,|=|$)/i.test(control) ||
      vary.some(v => ["*", "cookie", "authorization"].includes(v)) ||
      response.headers.has("set-cookie")) return false;
  const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (url.pathname === "/") return type === "text/html";
  if (url.pathname === "/manifest.json") return ["application/json", "application/manifest+json"].includes(type);
  const extension = url.pathname.slice(url.pathname.lastIndexOf("."));
  return (PUBLIC_TYPES[extension] || []).includes(type);
}
async function purgeLegacyCaches() {
  for (const name of await caches.keys()) {
    if (ownedCache(name) && name !== CACHE_NAME) await caches.delete(name);
  }
}
async function sanitizeStaticCache() {
  const cache = await caches.open(CACHE_NAME);
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    // Nonstatic/API keys are removed without opening their cached responses.
    if (!staticPath(url)) { await cache.delete(request); continue; }
    if (!safePublicResponse(url, await cache.match(request))) await cache.delete(request);
  }
}
const unavailable = (api = false) => new Response(api
  ? JSON.stringify({code:"ATLAS_OFFLINE_API_UNAVAILABLE",message:"Live data unavailable. Reconnect and retry."})
  : "App files unavailable offline. Reconnect and retry.", {
  status:503,headers:{"Content-Type":api?"application/json":"text/plain; charset=utf-8","Cache-Control":"no-store"}
});
async function publicFile(url, networkFirst = false) {
  let cache;
  try { cache = await caches.open(CACHE_NAME); } catch { /* Network remains usable without browser storage. */ }
  const cached = async () => {
    if (!cache) return null;
    try {
      const value = await cache.match(url.href);
      if (safePublicResponse(url, value)) return value;
      if (value) await cache.delete(url.href);
    } catch { /* A storage read failure is not a reason to replay old data. */ }
    return null;
  };
  if (!networkFirst) { const value = await cached(); if (value) return value; }
  try {
    // Never inherit an Authorization header, cookie or arbitrary query from a
    // page request into a public-file fill.
    const response = await fetch(new Request(url.href, {credentials:"omit",cache:"no-store",redirect:"error"}));
    if (cache && safePublicResponse(url, response)) {
      try { await cache.put(url.href, response.clone()); } catch { /* No private fallback. */ }
    } else if (cache) {
      await cache.delete(url.href);
    }
    return response;
  } catch {
    if (networkFirst) { const value = await cached(); if (value) return value; }
    return unavailable();
  }
}
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    await Promise.allSettled(STATIC_ASSETS.map(path => publicFile(new URL(path,self.location.origin),true)));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    await purgeLegacyCaches();
    await sanitizeStaticCache();
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request=event.request,url=new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    event.respondWith((async () => {
      // Old in-flight controllers can recreate an obsolete cache after upgrade.
      // Clean it again, but never read any cache as an API fallback.
      try { await purgeLegacyCaches(); } catch { /* API remains network-only. */ }
      try { return await fetch(new Request(request,{cache:"no-store"})); } catch { return unavailable(true); }
    })());
    return;
  }
  if (request.headers.has("authorization")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => publicFile(new URL("/",self.location.origin))));
    return;
  }
  if (staticPath(url)) event.respondWith(publicFile(url));
});
