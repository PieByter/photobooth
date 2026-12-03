/* KiraKira Photobooth service worker. */
const VERSION = "kirakii-v4";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;

const PRECACHE_URLS = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icon.svg",
  "/demo/demo-1.jpg",
  "/demo/demo-2.jpg",
  "/demo/demo-3.jpg",
  "/demo/demo-4.jpg",
];

const OFFLINE_HTML = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#050a17" />
  <title>Offline · KiraKira Photobooth</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100svh;
      display: grid;
      place-items: center;
      padding: 24px;
      background:
        radial-gradient(circle at 20% 10%, #65e6ff33, transparent 35%),
        radial-gradient(circle at 80% 90%, #b49cff33, transparent 40%),
        #050a17;
      color: #f4f7ff;
      font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    main {
      width: min(440px, 100%);
      padding: 30px;
      border: 1px solid #ffffff1f;
      border-radius: 28px;
      background: #ffffff0a;
      box-shadow: 0 30px 80px -40px #000;
      text-align: center;
    }
    .mark {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      margin: 0 auto 18px;
      border-radius: 17px;
      background: linear-gradient(135deg, #8fe9ff, #b9a2ff);
      color: #041219;
      font-size: 26px;
      font-weight: 800;
    }
    .brand {
      margin: 0 0 10px;
      color: #b9f1ff;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.18em;
      text-transform: uppercase;
    }
    h1 {
      margin: 0;
      font-size: clamp(1.8rem, 6vw, 2.5rem);
      line-height: 1;
      letter-spacing: -0.05em;
    }
    p {
      margin: 14px 0 22px;
      color: #e8f1ff9e;
      font-size: 0.86rem;
      line-height: 1.6;
    }
    .actions { display: grid; gap: 8px; }
    a, button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 44px;
      border: 1px solid #ffffff1f;
      border-radius: 999px;
      background: #ffffff0d;
      color: #f4f7ff;
      font: inherit;
      font-size: 0.78rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
    }
    a { background: #b9f1ff; color: #041219; border-color: transparent; }
  </style>
</head>
<body>
  <main>
    <div class="mark">K</div>
    <p class="brand">KiraKira Photobooth</p>
    <h1>Kamu sedang offline.</h1>
    <p>Halaman ini belum tersimpan di perangkat. Sambungkan internet lagi, lalu coba muat ulang.</p>
    <div class="actions">
      <a href="/">Kembali ke beranda</a>
      <button type="button" onclick="location.reload()">Coba lagi</button>
    </div>
  </main>
</body>
</html>`;

async function precachePage(url) {
  const pageCache = await caches.open(PAGE_CACHE);
  const staticCache = await caches.open(STATIC_CACHE);

  try {
    const response = await fetch(url, { cache: "reload" });
    if (!response.ok) return;

    const html = await response.clone().text();
    await pageCache.put(url, response);

    const assetUrls = [
      ...new Set(
        [
          ...html.matchAll(
            /(?:src|href)="(\/(?:_next\/static|demo|stickers)\/[^"]+)"/g,
          ),
        ].map((match) => match[1]),
      ),
    ];

    await Promise.allSettled(
      assetUrls.map(async (assetUrl) => {
        const assetResponse = await fetch(assetUrl, { cache: "reload" });
        if (assetResponse.ok) {
          await staticCache.put(assetUrl, assetResponse);
        }
      }),
    );
  } catch {
    // Precache bersifat best-effort; halaman tetap bisa online.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          const response = await fetch(url, { cache: "reload" });
          if (response.ok) await staticCache.put(url, response);
        }),
      );
      await Promise.allSettled([precachePage("/"), precachePage("/booth")]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !key.startsWith(VERSION))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/stickers/") ||
    url.pathname.startsWith("/demo/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/favicon.ico"
  );
}

async function handleStatic(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    return cached || Response.error();
  }
}

async function handleNavigation(request) {
  const cache = await caches.open(PAGE_CACHE);

  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;

    return new Response(OFFLINE_HTML, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (
    isStaticAsset(url) ||
    request.destination === "style" ||
    request.destination === "script" ||
    request.destination === "font"
  ) {
    event.respondWith(handleStatic(request));
  }
});
