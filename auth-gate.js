/* Garde d'accès global Stelloria : protège les pages privées sans confondre panne réseau et déconnexion. */
(function () {
  "use strict";
  var path = window.location.pathname;
  var file = path.split("/").pop() || "index.html";
  var publicPages = ["index.html", "discovery.html", "authors.html", "public-profile.html", "ambassadeur.html", "palmares.html", "login.html", "reset-password.html", "confidentialite.html", "copyright.html", "offline.html"];
  var isPublicStory = path.indexOf("/novelia/histoire/") !== -1 && /\.html$/i.test(file);
  if (publicPages.indexOf(file) !== -1 || isPublicStory) return;

  var style = document.createElement("style");
  style.textContent = "html.stelloria-auth-pending body{visibility:hidden!important}";
  document.documentElement.classList.add("stelloria-auth-pending");
  document.head.appendChild(style);

  var target = window.location.href;
  var appRoot = new URL("/novelia/", window.location.origin);
  var loginUrl = new URL("login.html", appRoot);
  loginUrl.searchParams.set("next", target);

  var pendingNotice = null;
  var verificationTimer = null;

  function clearVerificationTimer() {
    if (verificationTimer) {
      clearTimeout(verificationTimer);
      verificationTimer = null;
    }
  }

  function removePendingNotice() {
    if (pendingNotice && pendingNotice.parentNode) pendingNotice.parentNode.removeChild(pendingNotice);
    pendingNotice = null;
  }

  function showPendingTimeout() {
    // Ne jamais bloquer l'affichage : si le réseau ou le CDN ne répond pas,
    // laisser la page et ses contenus déjà mis en cache rester accessibles.
    document.documentElement.classList.remove("stelloria-auth-pending");
    // Un délai de vérification n'est pas une preuve de déconnexion.
    // Ne pas afficher de fenêtre qui gêne la lecture hors ligne.
    return;
    if (pendingNotice) return;
    pendingNotice = document.createElement("div");
    pendingNotice.setAttribute("role", "status");
    pendingNotice.style.cssText = "position:fixed;z-index:2147483647;left:12px;right:12px;top:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;padding:13px 16px;box-sizing:border-box;border:1px solid #d8bd72;border-radius:12px;background:#fff8e6;color:#392b08;text-align:center;font:14px Arial,sans-serif;box-shadow:0 4px 18px #0002";
    var message = document.createElement("span");
    message.textContent = "La vérification de connexion prend trop de temps. La page est affichée, mais certaines données peuvent rester indisponibles.";
    var retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Réessayer";
    retry.style.cssText = "padding:9px 15px;border:0;border-radius:8px;background:#ae8419;color:#fff;font-weight:bold";
    retry.addEventListener("click", function () { window.location.reload(); });
    pendingNotice.appendChild(message);
    pendingNotice.appendChild(retry);
    document.body.appendChild(pendingNotice);
  }

  function showVerificationProblem(offline) {
    clearVerificationTimer();
    removePendingNotice();
    document.documentElement.classList.remove("stelloria-auth-pending");
    // Hors ligne, afficher la page mise en cache ; les fonctions serveur resteront indisponibles.
    if (offline) return;
    var blocker = document.createElement("div");
    blocker.setAttribute("role", "alert");
    blocker.style.cssText = "position:fixed;z-index:2147483647;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;box-sizing:border-box;background:#10082e;color:#f6f0ff;text-align:center;font:16px Arial,sans-serif";
    var title = document.createElement("strong");
    title.textContent = offline ? "Mode hors connexion" : "Connexion non vérifiée";
    var message = document.createElement("p");
    message.textContent = offline
      ? "Cette rubrique nécessite une connexion pour vérifier ton compte. Reconnecte-toi à Internet puis réessaie. Tu peux revenir à l'accueil pour consulter les contenus disponibles hors ligne."
      : "Stelloria n'a pas pu vérifier ta session. Ta session n'a pas été supprimée. Vérifie ta connexion puis réessaie.";
    var retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Réessayer";
    retry.style.cssText = "padding:12px 22px;border:0;border-radius:8px;background:#f4c96b;color:#171044;font-weight:bold";
    retry.addEventListener("click", function () { window.location.reload(); });
    var home = document.createElement("a");
    home.href = appRoot.href;
    home.textContent = "Retour à l'accueil";
    home.style.color = "#f4c96b";
    blocker.appendChild(title);
    blocker.appendChild(message);
    blocker.appendChild(retry);
    blocker.appendChild(home);
    document.documentElement.appendChild(blocker);
  }

  verificationTimer = setTimeout(showPendingTimeout, 10000);

  import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.109.0/+esm")
    .then(function (module) {
      // Active le rafraîchissement et renouvelle un jeton expiré avant d'ouvrir une page privée.
      var client = module.createClient(
        "https://czwaokqpqgrghxeeyguq.supabase.co",
        "sb_publishable_ORoXM7DSfxdLF0jz8JRqqA_SISXCNsg",
        { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
      );
      return client.auth.getSession().then(function (result) {
        if (!result || result.error || !result.data || !result.data.session) return result;
        var session = result.data.session;
        var expiresAt = Number(session.expires_at || 0);
        if (expiresAt && expiresAt <= Math.floor(Date.now() / 1000) + 90) {
          return client.auth.refreshSession().then(function (refreshed) {
            if (refreshed.error) throw refreshed.error;
            return refreshed;
          });
        }
        return result;
      });
    })
    .then(function (result) {
      if (!result || result.error) {
        showVerificationProblem(!navigator.onLine);
        return;
      }
      if (!result.data || !result.data.session) {
        if (!navigator.onLine) {
          showVerificationProblem(true);
          return;
        }
        window.location.replace(loginUrl.href);
        return;
      }
      clearVerificationTimer();
      removePendingNotice();
      document.documentElement.classList.remove("stelloria-auth-pending");
    })
    .catch(function () {
      showVerificationProblem(!navigator.onLine);
    });
})();
