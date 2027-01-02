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


const CACHE_NAME = "novelia-shell-v226";
const CACHE_PREFIX = "novelia-shell-";
const CDN_CACHE = "novelia-cdn-v2";
const CDN_ORIGIN = "https://cdn.jsdelivr.net";

const APP_FILES = [
  "./",
  "./admin.html",
  "./ambassadeur.html",
  "./ambassadeurs-admin.html",
  "./monthly-rewards-admin.html",
  "./ambassador-space.html",
  "./author-dashboard.html",
  "./authors.html",
  "./clubs.html",
  "./coins.html",
  "./calendar.html",
  "./stelloria-experience.html",
  "./achievements.html",
  "./diamond-shop.html",
  "./boutique.html",
  "./missions.html",
  "./community.html",
  "./community-hub.html",
  "./menu.html",
  "./classement.html",
  "./confidentialite.html",
  "./contest-admin.html",
  "./contest-jury.html",
  "./contests.html",
  "./jury-candidature.html",
  "./copyright.html",
  "./discovery.html",
  "./downloads.html",
  "./earnings-admin.html",
  "./earnings.html",
  "./enchanted-gallery.html",
  "./gallery-admin.html",
  "./gem-admin.html",
  "./gemstone-vault.html",
  "./google146687a5c8cbb290.html",
  "./histoire/1fc0ac71-36e6-40b9-bd69-e530f2c680fc.html",
  "./histoire/210ba392-ea0d-43e8-8329-ca07e6e18b6f.html",
  "./histoire/c56bc035-649d-49f1-af1d-1779f3cc6f4a.html",
  "./histoire/d5c74ed3-5ceb-4db4-9bb0-42dda68db52d.html",
  "./index-novelia-pwa.html",
  "./index.html",
  "./library.html",
  "./login.html",
  "./members.html",
  "./messages.html",
  "./monetization-info.html",
  "./my-stories.html",
  "./notifications.html",
  "./novelia-plus.html",
  "./offline.html",
  "./palmares.html",
  "./payment-result.html",
  "./profile.html",
  "./protection.html",
  "./public-profile.html",
  "./publish.html",
  "./purchases.html",
  "./reader-notifications.html",
  "./reader.html",
  "./reset-password.html",
  "./settings.html",
  "./stats.html",
  "./suppression-compte.html",
  "./write.html",
  "./analytics.js",
  "./auth-gate.js",
  "./auth-gate.js?v=2",
  "./auth-gate.js?v=3",
  "./bottom-nav.js",
  "./christmas-season.js",
  "./christmas.css",
  "./home-banners.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/stelloria-icon.svg",
  "./icons/stelloria-coin.svg",
  "./icons/stelloria-logo-original.png",
  "./icon-192.png",
  "./icon-512.png",
  "./images/automne.png",
  "./images/badge-ambassadeur.png",
  "./images/badge-ambassadeur.svg",
  "./images/banner-accueil.svg",
  "./images/banner-ambassadeur.svg",
  "./images/banner-romance-romantasy.svg",
  "./images/banner-auteurs.svg",
  "./images/banner-communaute.svg",
  "./images/lune.png",
  "./images/roses.png",
  "./images/ville.png",
  "./manifest.webmanifest",
  "./palette.css",
  "./palette.css?v=3",
  "./palette.css?v=4",
  "./service-worker.js",
  "./suspension-banner.js",
  "./teams.html",
  "./theme-gold.css",
  "./update-check.js"
];

const EDITOR_MODULES = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.109.0/+esm",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Précharge chaque ressource séparément : un fichier manquant ne bloque pas toute l'installation.
    const precacheResults = await Promise.allSettled(APP_FILES.map(async path => {
      const response = await fetch(path, { cache: "reload" });
      if (!response.ok) throw new Error("Préchargement impossible : " + path);
      await cache.put(path, response);
    }));
    const failedPrecache = precacheResults.filter(result => result.status === "rejected");
    if (failedPrecache.length) console.warn("Stelloria : certaines ressources n'ont pas été mises en cache.", failedPrecache.length);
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
