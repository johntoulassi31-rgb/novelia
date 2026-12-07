/* Garde d'accès global Stelloria : toute page applicative exige une session Supabase. */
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

  import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.109.0/+esm")
    .then(function (module) {
      var client = module.createClient(
        "https://czwaokqpqgrghxeeyguq.supabase.co",
        "sb_publishable_ORoXM7DSfxdLF0jz8JRqqA_SISXCNsg"
      );
      return client.auth.getSession();
    })
    .then(function (result) {
      if (!result || result.error || !result.data || !result.data.session) {
        window.location.replace(loginUrl.href);
        return;
      }
      document.documentElement.classList.remove("stelloria-auth-pending");
    })
    .catch(function () {
      var blocker = document.createElement("div");
      blocker.setAttribute("role", "alert");
      blocker.style.cssText = "position:fixed;z-index:2147483647;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;box-sizing:border-box;background:#f7f1e8;color:#38282d;text-align:center;font:16px Arial,sans-serif";
      var title = document.createElement("strong");
      title.textContent = "Connexion non vérifiée";
      var message = document.createElement("p");
      message.textContent = "Stelloria ne peut pas vérifier ta session. Vérifie ta connexion Internet puis réessaie.";
      var retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "Réessayer";
      retry.style.cssText = "padding:12px 22px;border:0;border-radius:8px;background:#702d43;color:#fff;font-weight:bold";
      retry.addEventListener("click", function () { window.location.reload(); });
      var login = document.createElement("a");
      login.href = loginUrl.href;
      login.textContent = "Aller à la connexion";
      login.style.color = "#702d43";
      blocker.appendChild(title);
      blocker.appendChild(message);
      blocker.appendChild(retry);
      blocker.appendChild(login);
      document.documentElement.appendChild(blocker);
    });
})();