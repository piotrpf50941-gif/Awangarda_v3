const CACHE = "awangarda-cache-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./favicon-16.png",
  "./favicon-32.png",
  "./splash-640x1136.png",
  "./splash-750x1334.png",
  "./splash-828x1792.png",
  "./splash-1125x2436.png",
  "./splash-1242x2208.png",
  "./splash-1242x2688.png",
  "./splash-1536x2048.png",
  "./splash-1668x2224.png",
  "./splash-1668x2388.png",
  "./splash-2048x2732.png"
];

self.addEventListener("install", (e)=>{
  e.waitUntil(
    caches.open(CACHE).then(cache=>cache.addAll(ASSETS))
  );
});

self.addEventListener("activate", (e)=>{
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.map(k => (k!==CACHE ? caches.delete(k) : null)))
    )
  );
});

self.addEventListener("fetch", (e)=>{
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
