importScripts(
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js"
);

const NOVELIA_FIREBASE_CONFIG = {
  apiKey: "AIzaSyDMcjZ_8ltVkM0ZqBEQ-PMsKyoEjYSfwpQ",
  authDomain: "novelia-5af05.firebaseapp.com",
  projectId: "novelia-5af05",
  storageBucket: "novelia-5af05.firebasestorage.app",
  messagingSenderId: "74999457319",
  appId: "1:74999457319:web:9f26c0ba7c8de067531002",
  measurementId: "G-SCR515YG95"
};
firebase.initializeApp(NOVELIA_FIREBASE_CONFIG);
const firebaseMessaging = firebase.messaging();

firebaseMessaging.onBackgroundMessage(payload => {
  const data = payload.data || {};
  const notification = payload.notification || {};
  const title = notification.title || data.title || "Novelia";
  const options = {
    body: notification.body || data.body || "Tu as une nouvelle notification.",
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    data: { url: data.url || "./notifications.html" },
    tag: data.notification_id || undefined,
    renotify: false
  };
  return self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./notifications.html", self.location.href).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});


const CACHE_NAME = "novelia-shell-v102";
const CACHE_PREFIX = "novelia-shell-";
const CDN_CACHE = "novelia-cdn-v2";
const CDN_ORIGIN = "https://cdn.jsdelivr.net";

const APP_FILES = [
  "./",
  "./index.html",
  "./login.html",
  "./library.html",
  "./contests.html",
  "./palmares.html",
  "./contest-admin.html",
  "./contest-jury.html",
  "./ambassador-space.html",
  "./notifications.html",
  "./reader.html",
  "./author-dashboard.html",
  "./profile.html",
  "./members.html",
  "./settings.html",
  "./ambassadeurs-admin.html",
  "./stats.html",
  "./admin.html",
  "./public-profile.html",
  "./earnings.html",
  "./earnings-admin.html",
  "./monetization-info.html",
  "./payment-result.html",
  "./purchases.html",
  "./downloads.html",
  "./copyright.html",
  "./protection.html",
  "./offline.html",
  "./bottom-nav.js",
  "./analytics.js",
  "./push-client.js",
  "./theme-gold.css",
  "./home-banners.css",
  "./christmas.css",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

const EDITOR_MODULES = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.109.0/+esm",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Précharge les pages de rédaction, même si l'auteur ne les a jamais ouvertes.
    await cache.addAll(APP_FILES);
    // Précharge les points d'entrée Supabase utilisés par les pages d'écriture.
    // Les dépendances secondaires seront mises en cache au premier chargement en ligne.
    const cdnCache = await caches.open(CDN_CACHE);
    await Promise.allSettled(EDITOR_MODULES.map(async url => {
      const response = await fetch(url, { mode: "cors", cache: "reload" });
      if (response.ok) await cdnCache.put(url, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => (key.startsWith(CACHE_PREFIX) || key.startsWith("novelia-cdn-")) && key !== CACHE_NAME && key !== CDN_CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Les dépendances CDN sont versionnées : cache-first pour le mode hors ligne.
  if (url.origin === CDN_ORIGIN && url.pathname.startsWith("/npm/")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CDN_CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    })());
    return;
  }

  // Les appels Supabase et les autres domaines restent gérés par le navigateur.
  if (url.origin !== self.location.origin) return;

  // Navigation : réseau en priorité, page en cache si hors ligne.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        // Les lecteurs hors ligne utilisent des paramètres (db_story, local_story).
        // On sert donc la page mise en cache sans tenir compte de la query string.
        const shellCache = await caches.open(CACHE_NAME);
        return await shellCache.match(request, { ignoreSearch: true }) ||
          await caches.match("./offline.html") ||
          Response.error();
      }
    })());
    return;
  }

  // Ressources statiques : réponse immédiate depuis le cache,
  // puis actualisation en arrière-plan pour éviter les anciennes versions.
  const cachedResponse = caches.match(request);
  const networkResponse = fetch(request).then(async response => {
    if (response.ok && response.type === "basic") {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  }).catch(() => null);

  event.waitUntil(networkResponse.then(() => undefined));

  event.respondWith((async () => {
    const cached = await cachedResponse;
    if (cached) return cached;

    const response = await networkResponse;
    return response || Response.error();
  })());
});
