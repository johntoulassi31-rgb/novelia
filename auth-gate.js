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

  function showVerificationProblem(offline) {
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
      document.documentElement.classList.remove("stelloria-auth-pending");
    })
    .catch(function () {
      showVerificationProblem(!navigator.onLine);
    });
})();
