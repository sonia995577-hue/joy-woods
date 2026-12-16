/* Joy Woods Companion PWA Offline Service Worker (v5) */
const CACHE_NAME = "joy-woods-pwa-v5";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=v5",
  "./data/spots.json?v=v5",
  "./art/hero_diorama.webp?v=v5",
  "./art/map_sonoma.webp?v=v5",
  "./art/ico_cabin.webp?v=v5",
  "./art/ico_pastel.webp?v=v5",
  "./art/ico_market.webp?v=v5",
  "./art/ico_coffee.png?v=v5",
  "./art/apple-touch-icon.png?v=v5",
  "./art/icon-192.png?v=v5",
  "./lib/leaflet.css",
  "./lib/leaflet.js"
];
const COVER_ASSETS = [
  "./joy_woods_spots_assets/mcm_off_1_courtyard.jpg",
  "./joy_woods_xhs_assets/ov_w7b1_n06_14.webp",
  "./joy_woods_spots_assets/arm_off_1.jpg",
  "./joy_woods_xhs_assets/ov_bar1_n01_02.webp",
  "./joy_woods_xhs_assets/ov_bod2_n05_09.webp",
  "./joy_woods_spots_assets/re_off_1_solarium.jpg",
  "./joy_woods_spots_assets/pet_off_2_riverfront.jpg",
  "./joy_woods_spots_assets/sr_lodge_off_1_solarium.jpg",
  "./joy_woods_xhs_assets/ov_m1_n01_03.webp",
  "./joy_woods_xhs_assets/ov_food_n02_10.webp",
  "./joy_woods_xhs_assets/ov_w8c1_n05_02.webp",
  "./joy_woods_spots_assets/sr_off_4_depot.png",
  "./joy_woods_spots_assets/dawn_off_3_fireplace_day.jpg",
  "./joy_woods_spots_assets/occ_grove_1.jpg",
  "./joy_woods_spots_assets/tc_off_1_cliff_firepit.jpg",
  "./joy_woods_xhs_assets/ov_w10p_n01_16.webp",
  "./joy_woods_xhs_assets/ov_osm2_n01_12.webp"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(c => Promise.allSettled(CORE_ASSETS.map(u => c.add(u)))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/version.json")) return;

  if (req.mode === "navigate" || url.pathname.endsWith("/index.html") || url.pathname.endsWith("/")) {
    event.respondWith(
      fetch(new Request(req.url, { cache: "no-cache" })).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put("./index.html", copy));
        }
        return res;
      }).catch(() => caches.match("./index.html", { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: false }).then(hit => hit || caches.match(req, { ignoreSearch: true }).then(loose => {
      if (loose) return loose;
      return fetch(req).then(res => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      });
    }))
  );
});

self.addEventListener("message", event => {
  if (!event.data || event.data.type !== "CACHE_ALL_OFFLINE") return;
  const port = event.source;
  const list = [...CORE_ASSETS, ...COVER_ASSETS];
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    let done = 0;
    const total = list.length;
    for (let i = 0; i < list.length; i += 6) {
      const chunk = list.slice(i, i + 6);
      await Promise.allSettled(chunk.map(async u => {
        const hit = await cache.match(u, { ignoreSearch: true });
        if (!hit) {
          const res = await fetch(u);
          if (res && res.ok && res.status === 200) await cache.put(u, res);
        }
        done += 1;
      }));
      if (port) port.postMessage({ type: "OFFLINE_PROGRESS", done, total });
    }
    if (port) port.postMessage({ type: "OFFLINE_DONE", done, total });
  })());
});
