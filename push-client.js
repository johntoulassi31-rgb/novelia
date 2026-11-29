(() => {
  if (window.NoveliaPush) return;

  const FIREBASE_CONFIG = {
  "apiKey": "AIzaSyDMcjZ_8ltVkM0ZqBEQ-PMsKyoEjYSfwpQ",
  "authDomain": "novelia-5af05.firebaseapp.com",
  "projectId": "novelia-5af05",
  "storageBucket": "novelia-5af05.firebasestorage.app",
  "messagingSenderId": "74999457319",
  "appId": "1:74999457319:web:9f26c0ba7c8de067531002",
  "measurementId": "G-SCR515YG95"
};
  const VAPID_PUBLIC_KEY = "BACo6E_M1F485HIN5yhx34F3B0y86C0W8iIc-l4QmG48KTgqIB2MQ4MCLxas-7QgxN7c9TnYfrNzqFAU-PWEOIY";
  const SUPABASE_URL = "https://czwaokqpqgrghxeeyguq.supabase.co";
  const SUPABASE_KEY = "sb_publishable_ORoXM7DSfxdLF0jz8JRqqA_SISXCNsg";
  const REGISTER_URL = SUPABASE_URL + "/functions/v1/push-register";
  let firebaseAppPromise = null;
  let messagingPromise = null;
  let nativeToken = null;

  function accessToken() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.includes("auth-token")) continue;
        const parsed = JSON.parse(localStorage.getItem(key) || "{}");
        const token = parsed.access_token || parsed.currentSession?.access_token || parsed.session?.access_token;
        if (token) return token;
      }
    } catch (_) {}
    return null;
  }

  async function registerToken(token, platform) {
    if (!token) return false;
    const jwt = accessToken();
    if (!jwt) {
      try { localStorage.setItem("novelia_pending_push_token", JSON.stringify({ token, platform })); } catch (_) {}
      return false;
    }
    const response = await fetch(REGISTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + jwt
      },
      body: JSON.stringify({
        token,
        platform,
        device_label: (navigator.userAgent || "Novelia device").slice(0, 120)
      })
    });
    if (!response.ok) throw new Error("Enregistrement de l’appareil impossible (" + response.status + ")");
    try { localStorage.removeItem("novelia_pending_push_token"); } catch (_) {}
    return true;
  }

  async function retryPending() {
    try {
      const pending = JSON.parse(localStorage.getItem("novelia_pending_push_token") || "null");
      if (pending?.token) await registerToken(pending.token, pending.platform);
    } catch (_) {}
  }

  async function firebaseMessaging() {
    if (!firebaseAppPromise) {
      firebaseAppPromise = import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js")
        .then(({ initializeApp }) => {
          const app = initializeApp(FIREBASE_CONFIG);
          return import("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js")
            .then(module => ({ app, ...module }));
        });
    }
    if (!messagingPromise) messagingPromise = firebaseAppPromise.then(async ({ app, getMessaging, isSupported }) => {
      if (!(await isSupported())) throw new Error("Les notifications Web ne sont pas prises en charge par ce navigateur.");
      return getMessaging(app);
    });
    return messagingPromise;
  }

  async function enableWebPush() {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      throw new Error("Ce navigateur ne prend pas en charge les notifications Web.");
    }
    await navigator.serviceWorker.register("./service-worker.js");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error("Autorisation de notification refusée.");
    const [{ getToken }, messaging] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js"),
      firebaseMessaging()
    ]);
    const registration = await navigator.serviceWorker.ready;
    const token = await getToken(messaging, { vapidKey: VAPID_PUBLIC_KEY, serviceWorkerRegistration: registration });
    if (!token) throw new Error("Firebase n’a pas fourni de jeton pour cet appareil.");
    await registerToken(token, "web");
    return true;
  }

  window.NoveliaPush = {
    async registerNativeToken(token) {
      nativeToken = token || nativeToken;
      if (nativeToken) {
        try { await registerToken(nativeToken, "android"); }
        catch (error) { console.warn("[Novelia Push]", error); }
      }
    },
    async enableWebPush,
    async retryPending
  };

  window.addEventListener("focus", retryPending);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) retryPending(); });
  retryPending();
})();