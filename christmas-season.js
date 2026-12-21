(function () {
  "use strict";
  var now = new Date(), month = now.getMonth(), day = now.getDate();
  if (!((month === 11 && day >= 1) || (month === 0 && day <= 19))) return;
  document.documentElement.classList.add("novelia-noel");
  if (document.body) document.body.classList.add("novelia-noel");
  if (!document.querySelector('link[data-novelia-season]')) {
    var css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "christmas.css?v=2026-noel-2";
    css.setAttribute("data-novelia-season", "true");
    document.head.appendChild(css);
  }
  if (!document.getElementById("christmasRibbon") && !document.querySelector(".christmas-greeting")) {
    var ribbon = document.createElement("div");
    ribbon.className = "christmas-greeting";
    ribbon.innerHTML = '<span aria-hidden="true">✦</span><strong>Joyeuses fêtes chez Stelloria</strong><span>Des histoires à partager, de la magie à chaque page.</span><a href="noel.html" class="christmas-event-link" style="display:inline-block;margin:6px 0;padding:8px 13px;border-radius:999px;background:#f5d98b;color:#174735;font-weight:700;text-decoration:none">🎁 Ouvrir l’événement</a><span aria-hidden="true">✦</span>';
    var header = document.querySelector("header");
    if (header && header.parentNode) header.parentNode.insertBefore(ribbon, header.nextSibling);
    else document.body.insertBefore(ribbon, document.body.firstChild);
  }
  if (!document.querySelector(".christmas-lights")) {
    var lights = document.createElement("div");
    lights.className = "christmas-lights";
    lights.setAttribute("aria-hidden", "true");
    document.body.appendChild(lights);
  }
  if (!document.querySelector(".christmas-snow") && (!window.matchMedia || !window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    var snow = document.createElement("div");
    snow.className = "christmas-snow";
    snow.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 15; i++) {
      var flake = document.createElement("i");
      flake.textContent = i % 4 === 0 ? "✦" : "❄";
      flake.style.setProperty("--x", ((i * 37) % 100) + "%");
      flake.style.setProperty("--size", (9 + (i % 4) * 3) + "px");
      flake.style.setProperty("--duration", (15 + (i % 6) * 2) + "s");
      flake.style.setProperty("--delay", (-1 * (i % 14)) + "s");
      flake.style.setProperty("--drift", ((i % 2 ? 1 : -1) * (10 + (i % 5) * 6)) + "px");
      snow.appendChild(flake);
    }
    document.body.appendChild(snow);
  }
})();