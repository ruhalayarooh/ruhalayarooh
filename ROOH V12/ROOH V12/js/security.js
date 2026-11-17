/* ============================================================
   Rooh — Health, lockout, CSP-friendly hardening
   Works fully offline. Does not touch live house data.
   ============================================================ */
(function () {
  "use strict";

  const LOCK_KEY = "rooh_lock:v1";
  const MAX_FAILS = 5;
  const LOCK_MS = 5 * 60 * 1000;

  function lockState() {
    try { return JSON.parse(sessionStorage.getItem(LOCK_KEY) || "{}"); } catch (e) { return {}; }
  }
  function saveLock(s) { try { sessionStorage.setItem(LOCK_KEY, JSON.stringify(s)); } catch (e) {} }

  const Guard = {
    lockedUntil() { return Number(lockState().until || 0); },
    fails() { return Number(lockState().fails || 0); },
    remainingMs() { return Math.max(0, Guard.lockedUntil() - Date.now()); },
    isLocked() { return Guard.remainingMs() > 0; },
    noteFail() {
      const s = lockState();
      const fails = (Number(s.fails) || 0) + 1;
      const rec = { fails: fails, until: fails >= MAX_FAILS ? Date.now() + LOCK_MS : 0 };
      saveLock(rec);
      return rec;
    },
    noteOk() { saveLock({ fails: 0, until: 0 }); },
    wrapSignIn() {
      const auth = Rooh.auth;
      if (!auth || auth._guarded) return;
      const orig = auth.signIn.bind(auth);
      auth.signIn = function (username, password) {
        if (Guard.isLocked()) {
          const sec = Math.ceil(Guard.remainingMs() / 1000);
          throw new Error("Too many attempts. Wait " + sec + "s, then try again.");
        }
        const good = (s) => { Guard.noteOk(); return s; };
        const bad = (err) => {
          if (err && err.offline) throw err;          /* a lost connection is not a failed attempt */
          const rec = Guard.noteFail();
          if (rec.until) throw new Error("Account entry is paused for 5 minutes after too many attempts.");
          const left = MAX_FAILS - rec.fails;
          throw new Error(err.message + (left > 0 ? " (" + left + " tries left)" : ""));
        };
        try {
          const s = orig(username, password);
          /* Supabase answers with a promise; the on-device store answers
             at once. Both are guarded the same way. */
          if (s && typeof s.then === "function") return s.then(good, bad);
          return good(s);
        } catch (err) { return bad(err); }
      };
      auth._guarded = true;
    }
  };

  function probe(path) {
    return fetch(path, { cache: "no-store" }).then(r => ({ path: path, ok: r.ok, status: r.status }))
      .catch(() => ({ path: path, ok: false, status: 0 }));
  }

  const Health = {
    async scan() {
      const files = [
        "index.html", "manifest.json", "service-worker.js",
        "css/base.css", "css/motion.css", "css/modules.css",
        "js/data.js", "js/rbac.js", "js/ui.js", "js/app.js", "js/timetable.js",
        "js/public.js", "js/modules.js", "js/security.js", "js/pwa.js",
        "assets/logo.png", "assets/icon-192.png"
      ];
      const online = typeof navigator !== "undefined" ? navigator.onLine : true;
      const results = [];
      for (let i = 0; i < files.length; i++) {
        try { results.push(await probe(files[i])); }
        catch (e) { results.push({ path: files[i], ok: false, status: 0 }); }
      }
      let storeOk = true, storeNote = "Store readable";
      try {
        const n = (Rooh.store.get("users") || []).length;
        storeNote = n + " member record" + (n === 1 ? "" : "s") + " in the local store";
      } catch (e) { storeOk = false; storeNote = "Store could not be read"; }
      const https = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
      const sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
      const missing = results.filter(r => !r.ok);
      return {
        online: online, https: https, sw: sw, storeOk: storeOk, storeNote: storeNote,
        files: results, missing: missing,
        ok: missing.length === 0 && storeOk
      };
    },
    repairHints(scan) {
      const tips = [];
      if (scan.missing.length) tips.push("Re-upload the whole project folder (css/, js/, assets/) — a missing file is listed below.");
      if (!scan.https) tips.push("Serve the app over HTTPS so the service worker, install prompt and lock screen stay available.");
      if (!scan.sw) tips.push("Open the app once online so the offline cache can install. After that it works without a network.");
      if (!scan.storeOk) tips.push("The local store could not be read. Do not factory-reset unless you have an export.");
      if (!tips.length) tips.push("Everything this device can check is healthy. Live house data was not changed.");
      return tips;
    }
  };

  Rooh.guard = Guard;
  Rooh.health = Health;

  Rooh.views.health = function () {
    if (!Rooh.auth.can("roles.manage")) {
      Rooh.ui.toast("Health & Security is for the Administrator.", "err");
      Rooh.nav("#/dashboard");
      return;
    }
    Rooh.live(false);
    Rooh.render(
      Rooh.ui.back("Home", "#/dashboard") +
      '<section class="hero" data-reveal><div class="kicker">Health & Security</div><h2>House check</h2>' +
      '<p class="greet-sub">Runs on this device, online or offline. It never rewrites live timetable, chronicle or member data.</p></section>' +
      '<button class="btn btn-primary btn-block mt-14" id="hxGo">Run the check</button>' +
      '<div id="hxOut" class="mt-14"></div>'
    );
    document.getElementById("hxGo").addEventListener("click", async () => {
      const host = document.getElementById("hxOut");
      host.innerHTML = '<p class="muted">Checking files and the local store…</p>';
      const scan = await Health.scan();
      const tips = Health.repairHints(scan);
      host.innerHTML =
        '<div class="stat-grid">' +
        [["🌐", scan.online ? "Online" : "Offline", scan.online ? "Network present" : "Using the offline cache"],
         ["🔒", scan.https ? "Secure origin" : "Insecure origin", scan.https ? "HTTPS / localhost" : "Use HTTPS in production"],
         ["📦", scan.sw ? "Cache ready" : "No cache yet", scan.sw ? "Service worker controlling" : "Open once online"],
         ["🗃️", scan.storeOk ? "Store OK" : "Store error", scan.storeNote]]
          .map((s, i) => '<div class="stat" data-reveal="zoom" style="--i:' + i + '"><div class="ico">' + s[0] + '</div>' +
            '<div class="num" style="font-size:16px">' + s[1] + '</div><div class="cap">' + s[2] + '</div></div>').join("") +
        '</div>' +
        '<div class="glass card mt-14"><div class="kicker">What to do</div><ul class="hint" style="margin:10px 0 0 18px;line-height:1.7">' +
        tips.map(x => "<li>" + Rooh.ui.esc(x) + "</li>").join("") + "</ul></div>" +
        (scan.missing.length
          ? '<div class="glass card mt-14"><div class="kicker">Missing files</div><div class="stack mt-8">' +
            scan.missing.map(f => '<div class="row"><div class="nm">' + Rooh.ui.esc(f.path) + '</div></div>').join("") +
            "</div></div>"
          : '<p class="hint mt-14">All core files answered. Settings changes in this app never replace live house records.</p>');
      if (window.Motion) Motion.mount(host);
    });
  };

  /* harden forms + wrap sign-in once the auth module exists */
  function boot() {
    try { Guard.wrapSignIn(); } catch (e) {}
    document.addEventListener("submit", (e) => {
      const f = e.target;
      if (f && f.tagName === "FORM") {
        const act = (f.getAttribute("action") || "").trim();
        if (/^https?:/i.test(act) && act.indexOf(location.origin) !== 0) e.preventDefault();
      }
    }, true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
