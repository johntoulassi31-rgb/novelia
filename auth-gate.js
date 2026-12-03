/* Garde d'accès global Novelia : toute page applicative exige une session Supabase. */
(function () {
  "use strict";
  var path = window.location.pathname;
  var file = path.split("/").pop() || "index.html";
  var publicPages = ["login.html", "reset-password.html", "confidentialite.html", "offline.html"];
  if (publicPages.indexOf(file) !== -1) return;

  var style = document.createElement("style");
  style.textContent = "html.novelia-auth-pending body{visibility:hidden!important}html.novelia-auth-error body{visibility:visible!important}";
  document.documentElement.classList.add("novelia-auth-pending");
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
      document.documentElement.classList.remove("novelia-auth-pending");
    })
    .catch(function () {
      document.documentElement.classList.remove("novelia-auth-pending");
      document.documentElement.classList.add("novelia-auth-error");
      var notice = document.createElement("div");
      notice.setAttribute("role", "alert");
      notice.style.cssText = "position:fixed;z-index:99999;inset:0 0 auto;padding:16px;background:#702d43;color:#fff;text-align:center;font:14px Arial,sans-serif";
      notice.textContent = "Impossible de vérifier ta connexion. Vérifie Internet puis actualise la page ou connecte-toi.";
      document.body.insertBefore(notice, document.body.firstChild);
    });
})();