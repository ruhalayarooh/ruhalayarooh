/* ============================================================
   Rooh — PWA layer
   Install prompt, offline awareness, update notice, splash removal.
   Kept separate so it can be swapped for any backend/platform later.
   ============================================================ */
(function () {
  "use strict";

  var strip = document.getElementById("netStrip");
  var splash = document.getElementById("bootSplash");
  var deferredPrompt = null;

  /* ---------- remove the boot splash once the app has painted ---------- */
  function hideSplash() {
    window.__roohBooted = true;
    if (!splash) return;
    splash.classList.add("gone");
    setTimeout(function () { if (splash && splash.parentNode) splash.parentNode.removeChild(splash); }, 400);
  }
  window.Rooh = window.Rooh || {};
  window.Rooh.hideSplash = hideSplash;

  var tries = 0;
  (function waitForApp() {
    var v = document.getElementById("view");
    if (window.__roohBooted || (v && (v.children.length > 0 || v.innerHTML.length > 50) && window.Rooh && window.Rooh.route)) {
      hideSplash();
      return;
    }
    if (++tries > 30) { hideSplash(); return; }   // fallback safety: maximum 3 seconds
    setTimeout(waitForApp, 100);
  })();

  /* ---------- network strip ---------- */
  function showStrip(html, tone, ms) {
    if (!strip) return;
    strip.className = "net-strip " + (tone || "");
    strip.innerHTML = html;
    strip.hidden = false;
    if (ms) setTimeout(function () { strip.hidden = true; }, ms);
  }
  function netState() {
    if (navigator.onLine) showStrip("✅ Back online — everything is syncing.", "ok", 2600);
    else showStrip("📴 You are offline — Rooh keeps working with the data on this device.", "warn");
  }
  window.addEventListener("online", netState);
  window.addEventListener("offline", netState);
  if (!navigator.onLine) netState();

  /* ---------- install prompt ---------- */
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (window.Rooh && Rooh.ui && Rooh.ui.topbar) Rooh.ui.topbar();
  });
  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    if (window.Rooh && Rooh.ui) Rooh.ui.toast("Rooh installed — open it from your home screen 🎉", "ok");
  });

  var isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

  window.RoohPWA = {
    canInstall: function () { return !!deferredPrompt || (isIOS && !isStandalone); },
    installed: function () { return isStandalone; },
    async install() {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch (e) {}
        deferredPrompt = null;
        return true;
      }
      if (isIOS && Rooh && Rooh.ui) {
        Rooh.ui.modal({
          title: "Install Rooh on iPhone / iPad", okText: "Got it", cancelText: "Close",
          onOk: function () { Rooh.ui.closeModal(); },
          body: '<div class="stack"><p class="muted" style="line-height:1.8">' +
            '1. Tap the <b>Share</b> button in Safari (the square with the arrow).<br>' +
            '2. Choose <b>Add to Home Screen</b>.<br>' +
            '3. Tap <b>Add</b> — Rooh will open like a normal app, full screen.</p></div>'
        });
        return true;
      }
      if (Rooh && Rooh.ui) Rooh.ui.toast("Use your browser menu → “Install app” / “Add to Home screen”.");
      return false;
    }
  };

  /* ---------- device notifications (phone notification tray) ---------- */
  window.RoohPush = {
    supported: function () { return "Notification" in window; },
    granted: function () { return this.supported() && Notification.permission === "granted"; },
    async ask() {
      if (!this.supported()) { if (window.Rooh && Rooh.ui) Rooh.ui.toast("This device cannot show notifications."); return false; }
      if (Notification.permission === "granted") return true;
      if (Notification.permission === "denied") {
        if (window.Rooh && Rooh.ui) Rooh.ui.toast("Notifications are blocked — allow them in your browser settings.", "err");
        return false;
      }
      var res = await Notification.requestPermission();
      if (window.Rooh && Rooh.ui) Rooh.ui.toast(res === "granted" ? "Notifications on 🔔" : "Notifications not allowed", res === "granted" ? "ok" : "err");
      return res === "granted";
    },
    show(title, body, tag) {
      if (!this.granted()) return;
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.ready) {
          navigator.serviceWorker.ready.then(function (reg) {
            reg.showNotification(title, {
              body: body, icon: "assets/icon-192.png", badge: "assets/icon-192.png",
              tag: tag || "rooh", vibrate: [80, 40, 80], renotify: false
            });
          }).catch(function () { new Notification(title, { body: body, icon: "assets/icon-192.png" }); });
        } else new Notification(title, { body: body, icon: "assets/icon-192.png" });
      } catch (e) {}
    }
  };

  /* ---------- refresh the app whenever the phone comes back online ---------- */
  window.addEventListener("online", function () {
    if (window.Rooh && Rooh.route) setTimeout(function () { try { Rooh.route(); } catch (e) {} }, 400);
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && navigator.onLine && window.Rooh && Rooh.route) {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update(); }).catch(function () {});
      }
      try { Rooh.route(); } catch (e) {}
    }
  });

  /* ---------- service worker + update notice ---------- */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("service-worker.js").then(function (reg) {
        reg.addEventListener("updatefound", function () {
          var nw = reg.installing || reg.waiting;
          if (!nw) return;
          nw.addEventListener("statechange", function () {
            if (nw.state === "installed" && navigator.serviceWorker.controller) {
              showStrip('🔄 A new version of Rooh is ready. <button class="btn btn-sm" id="swReload">Refresh</button>', "ok");
              var b = document.getElementById("swReload");
              if (b) b.addEventListener("click", function () {
                nw.postMessage({ type: "skipWaiting" });
                location.reload();
              });
            }
          });
        });
      }).catch(function () {});
    });
  }
})();
