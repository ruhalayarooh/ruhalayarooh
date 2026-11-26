/* ============================================================
   Rooh — Application shell
   Hash router, common login, forced password change, dashboards,
   notifications, and the chrome wiring. Every module registers a
   view into Rooh.views and this file routes to it.
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, duties, notices, events, notifs, prayers, albums, photos,
    library, docs, vehicles, bookings, chronicle, audit, settings, config, ui, util } = Rooh;
  const notes = Rooh.notes;
  const view = document.getElementById("view");
  Rooh.views = Rooh.views || {};

  /* ---------------- module registry ---------------- */
  const MODULES = [
    { id: "duty", label: "DutyBoard", icon: ui.animIcon("duty"), hash: "#/duty", count: () => myDutyCount() , group: "house" },
    { id: "directory", label: "Directory", icon: ui.animIcon("directory"), hash: "#/directory", count: () => users.active().filter(u => ["father", "staff", "brother"].indexOf(u.role) >= 0).length , group: "house" },
    { id: "calendar", label: "Calendar", icon: ui.animIcon("calendar"), hash: "#/calendar", count: () => events.upcoming(99).length , group: "life" },
    { id: "prayer", label: "Prayer", icon: ui.animIcon("prayer"), hash: "#/prayer", count: () => prayers.all().length , group: "life" },
    { id: "timetable", label: "Timetable", icon: ui.animIcon("timetable"), hash: "#/timetable" , group: "life" },
    { id: "conference", label: "Spiritual Conference", icon: ui.animIcon("conference"), hash: "#/conference", perm: "conference.book" , group: "life" },
    { id: "gallery", label: "Gallery", icon: ui.animIcon("gallery"), hash: "#/gallery", count: () => albums.all().length , group: "memory" },
    { id: "notes", label: "Class Notes", icon: ui.animIcon("notes"), hash: "#/notes", count: () => Rooh.notes.all().length , group: "study" },
    { id: "notices", label: "Notices", icon: ui.animIcon("notices"), hash: "#/notices", count: () => notices.all().length , group: "house" },
    { id: "documents", label: "Documents", icon: ui.animIcon("documents"), hash: "#/documents", count: () => docs.all().length , group: "study" },
    { id: "vehicles", label: "Vehicles", icon: ui.animIcon("vehicles"), hash: "#/vehicles", count: () => vehicles.all().length , group: "house" },
    { id: "chronicle", label: "Chronicle", icon: ui.animIcon("chronicle"), hash: "#/chronicle", count: () => chronicle.all().length , group: "memory" },
    { id: "profile", label: "My Profile", icon: ui.animIcon("profile"), hash: "#/profile" , group: "me" },
    { id: "upload", label: "Upload Centre", icon: ui.animIcon("upload"), hash: "#/upload", perm: "gallery.upload" , group: "studio" },
    { id: "batches", label: "Batches & Names", icon: ui.animIcon("batches"), hash: "#/batches", perm: "batch.manage", count: () => Rooh.config.BATCHES.length , group: "studio" },
    { id: "rollphotos", label: "Photos by Roll No", icon: ui.animIcon("rollphotos"), hash: "#/rollphotos", perm: "directory.edit", count: () => users.active().filter(u => u.role !== "viewer" && !u.photo).length , group: "studio" },
    { id: "ttmanage", label: "Timetable Management", icon: ui.animIcon("ttmanage"), hash: "#/ttmanage", perm: "timetable.manage" , group: "studio" },
    { id: "anon", label: "Anonymous Message", icon: ui.animIcon("anon"), hash: "#/anon", perm: "notify.anon" , group: "me" },
    { id: "admin", label: "Admin Console", icon: ui.animIcon("admin"), hash: "#/admin", perm: "roles.manage" , group: "studio" },
    { id: "board", label: "Display Board", icon: ui.animIcon("board"), hash: "#/board", perm: "board.view" , group: "house" },
    { id: "games", label: "Free Time", icon: ui.animIcon("games"), hash: "#/games" , group: "me" },
    { id: "about", label: "Seminary", icon: ui.animIcon("about"), hash: "#/about" , group: "me" },
    { id: "health", label: "Health & Security", icon: ui.animIcon("health"), hash: "#/health", perm: "roles.manage", group: "studio" }
  ];
  Rooh.MODULES = MODULES;

  const allowedModules = () => MODULES.filter(m => !m.perm || auth.can(m.perm));

  function myDutyCount() {
    const u = auth.user();
    if (!u) return 0;
    if (auth.can("duty.manage")) return duties.today().length;
    return duties.forUser(u.id).filter(d => d.date >= util.todayStr()).length;
  }

  const TABS = {
    admin: ["dashboard", "duty", "directory", "admin", "more"],
    uploader: ["dashboard", "upload", "directory", "gallery", "more"],
    workmaster: ["dashboard", "duty", "directory", "notices", "more"],
    vehiclemaster: ["dashboard", "vehicles", "directory", "notices", "more"],
    father: ["dashboard", "duty", "directory", "notices", "more"],
    brother: ["dashboard", "duty", "directory", "calendar", "more"],
    staff: ["dashboard", "duty", "directory", "calendar", "more"],
    viewer: ["board"],
    public: ["public", "directory", "gallery", "chronicle", "about"]
  };
  const TAB_META = {
    dashboard: { icon: ui.animIcon("home"), label: "Home", hash: "#/dashboard" },
    duty: { icon: ui.animIcon("duty"), label: "Duties", hash: "#/duty" },
    directory: { icon: ui.animIcon("directory"), label: "Directory", hash: "#/directory" },
    admin: { icon: ui.animIcon("admin"), label: "Admin", hash: "#/admin" },
    upload: { icon: ui.animIcon("upload"), label: "Upload", hash: "#/upload" },
    gallery: { icon: ui.animIcon("gallery"), label: "Gallery", hash: "#/gallery" },
    notices: { icon: ui.animIcon("notices"), label: "Notices", hash: "#/notices" },
    calendar: { icon: ui.animIcon("calendar"), label: "Calendar", hash: "#/calendar" },
    vehicles: { icon: ui.animIcon("vehicles"), label: "Vehicles", hash: "#/vehicles" },
    chronicle: { icon: ui.animIcon("chronicle"), label: "Chronicle", hash: "#/chronicle" },
    about: { icon: ui.animIcon("about"), label: "About", hash: "#/about" },
    board: { icon: ui.animIcon("board"), label: "Board", hash: "#/board" },
    public: { icon: ui.animIcon("home"), label: "Home", hash: "#/public" },
    more: { icon: ui.animIcon("more"), label: "More", hash: "#/more" }
  };

  /* ---------------- render plumbing ---------------- */
  let current = { route: "dashboard", params: [], live: true };

  function render(html, opts) {
    window.__roohBooted = true;
    Motion.destroyLotties();
    if (Rooh.stopLive) Rooh.stopLive();
    view.innerHTML = '<div class="screen">' + html + '</div>';
    ui.wirePw(view);
    if (ui.wireLibrary) ui.wireLibrary(view);
    if (ui.wireVideoCards) ui.wireVideoCards(view);
    Motion.mount(view);
    if (!(opts && opts.keepScroll)) window.scrollTo(0, 0);
    document.getElementById("topbar").classList.remove("hidden");
    document.getElementById("tabbar").classList.remove("hidden");
  }
  Rooh.render = render;
  /** modules call Rooh.live(false) on form screens so a live data
      refresh never wipes what the user is typing */
  Rooh.live = function (v) { current.live = !!v; };

  /** page title, footer credit and app name follow the editable content */
  function applyBrand() {
    const wm = document.getElementById("watermark");
    if (wm) wm.innerHTML = '<span class="wm-dot"></span> ' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b>';
    document.title = Rooh.t("login.title") + " — " + Rooh.t("seminary.name");
  }
  Rooh.applyBrand = applyBrand;

  function chrome(activeTab) {
    applyBrand();
    ui.topbar();
    ui.previewBanner();
    const role = auth.effectiveRole();
    const keys = TABS[role] || TABS.brother;
    ui.tabbar(keys.map(k => Object.assign({ id: k }, TAB_META[k])), activeTab);
    document.getElementById("watermark").style.display = role === "viewer" ? "none" : "";
  }

  function nav(hash, replace) {
    if (replace) location.replace(hash); else location.hash = hash;
    if (location.hash === hash) route();
  }
  Rooh.nav = nav;

  /* ---------------- router ---------------- */
  function route() {
    const h = (location.hash || "#/").replace(/^#\/?/, "");
    const parts = h.split("/").filter(Boolean);
    const name = parts[0] || "dashboard";
    const s = auth.session();

    if (!s) { showLogin(); return; }
    if (auth.mustChangePassword()) { showForceChange(); return; }

    if (auth.isPublic()) {
      const pubOk = ["public", "gallery", "chronicle", "about", "more", "directory"];
      const r = pubOk.indexOf(name) >= 0 ? name : "public";
      current = { route: r, params: parts.slice(1), live: true };
      Rooh.views[r === "public" ? "public" : r](parts.slice(1));
      chrome(r);
      return;
    }
    if (auth.effectiveRole() === "viewer" && name !== "board") { nav("#/board", true); return; }

    const fn = Rooh.views[name];
    if (!fn) { nav("#/dashboard", true); return; }
    const mod = MODULES.find(m => m.id === name);
    if (mod && mod.perm && !auth.can(mod.perm)) {
      ui.toast("You don't have permission for that.", "err");
      nav("#/dashboard", true);
      return;
    }
    current = { route: name, params: parts.slice(1), live: true };
    fn(parts.slice(1));
    const keys = TABS[auth.effectiveRole()] || TABS.brother;
    chrome(keys.indexOf(name) >= 0 ? name : "more");
  }
  Rooh.route = route;
  Rooh.rerender = function () { if (current.live) route(); };

  window.addEventListener("hashchange", route);

  /* live refresh when data changes (skips forms so typing is never lost) */
  let refreshTimer = null;
  Rooh.store.onChange(() => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (!current.live) return;
      if (view.querySelector("form, input, textarea, select")) { ui.topbar(); return; }
      route();
    }, 260);
  });

  /* ---------------- global interaction wiring ---------------- */
  document.addEventListener("click", (e) => {
    const navEl = e.target.closest("[data-nav]");
    if (navEl) {
      const h = navEl.dataset.nav;
      if (h === "#/more") { moreSheet(); return; }
      nav(h);
      return;
    }
    const actEl = e.target.closest("[data-act]");
    if (!actEl) return;
    const act = actEl.dataset.act;

    if (act === "theme") {
      const nextT = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = nextT;
      settings.save({ theme: nextT });
      ui.topbar();
      ui.toast(nextT === "light" ? "Dawn theme" : "Sanctuary theme");
    }
    if (act === "goback") {
      const h = (location.hash || "#/").replace(/^#\/?/, "").split("/").filter(Boolean);
      if (h.length > 1) { nav("#/" + h.slice(0, -1).join("/")); }
      else if (window.history.length > 1) window.history.back();
      else nav(auth.isPublic() ? "#/public" : "#/dashboard");
    }
    if (act === "roleSwitch") { roleSwitchSheet(); }
    if (act === "askPush" && window.RoohPush) RoohPush.ask().then(() => route());
    if (act === "install") { ui.closeSheet(); if (window.RoohPWA) RoohPWA.install(); }
    if (act === "menu") moreSheet();
    if (act === "logout") {
      auth.signOut();
      ui.closeSheet();
      location.hash = "#/";
      showLogin();
    }
    if (act === "endPreview") {
      auth.endPreview();
      ui.toast("Back in Administrator mode", "ok");
      nav("#/dashboard");
      route();
    }
  });

  /* ---------------- role preview sheet (Administrator) ---------------- */
  function roleSwitchSheet() {
    const me = auth.user();
    if (!me || me.role !== "admin") return;
    ui.sheet(
      '<div class="kicker">👁️ View the app as another role</div>' +
      '<p class="muted tiny mt-8">You stay signed in as the Administrator. Everything you see, tap and open will behave exactly as it does for that role.</p>' +
      '<div class="mod-grid mt-14">' +
      auth.ROLES.filter(x => x.id !== "admin").map(x =>
        '<button class="mod-tile" data-prev="' + x.id + '"><span class="ic">' + x.icon + '</span>' +
        '<div class="nm">' + ui.esc(x.label) + '</div></button>').join("") +
      '</div>' +
      (auth.previewing() ? '<button class="btn btn-block mt-14" data-act="endPreview">↩︎ Back to Administrator</button>' : "") +
      '<div class="watermark-block">Administrator preview mode</div>',
      (root) => {
        root.querySelectorAll("[data-prev]").forEach(el => el.addEventListener("click", () => {
          ui.closeSheet();
          auth.startPreview(el.dataset.prev);
          ui.toast("Now viewing as " + auth.roleById(el.dataset.prev).label, "ok");
          nav("#/dashboard"); route();
        }));
      });
  }

  /* ---------------- "More" sheet ---------------- */
  function moreSheet() {
    const u = auth.user();
    const role = auth.effectiveRole();
    const mods = auth.isPublic()
      ? MODULES.filter(m => ["gallery", "chronicle", "about"].indexOf(m.id) >= 0)
      : allowedModules();
    ui.sheet(
      (u ? '<div class="row" style="border:none;background:transparent;padding:0 0 14px">' +
        '<div class="row-main">' + ui.avatar(u, "lg") +
        '<div><div class="nm" style="font-size:16px">' + ui.esc(u.name) + '</div>' +
        '<div class="chips" style="margin-top:5px">' + ui.roleChip(role) + ui.mgmtChips(u) + '</div></div></div></div>'
        : '<div class="ta-c" style="padding-bottom:12px"><b>Public view</b></div>') +
      '<div class="more-groups">' +
      [["house","House life"],["life","Day & formation"],["study","Study"],["memory","Memory"],["studio","Settings"],["me","For me"]].map(g => {
        const list = mods.filter(m => (m.group || "house") === g[0]);
        if (!list.length) return "";
        return '<div class="kicker mt-14">' + g[1] + '</div><div class="mod-grid stagger">' +
          list.map(m => '<button class="mod-tile spark" data-nav="' + m.hash + '"><span class="ic">' + m.icon + '</span>' +
            '<div class="nm">' + ui.esc(m.label) + '</div>' +
            (m.count ? '<div class="ct">' + m.count() + '</div>' : "") + '</button>').join("") +
          '</div>';
      }).join("") +
      '</div>' +
      '<div class="gold-line"></div>' +
      (auth.user() && auth.user().role === "admin" ?
        '<div class="gold-line"></div>' +
        '<div class="row-between" style="margin-bottom:8px"><div class="kicker">👁️ View the app as another role</div>' +
        (auth.previewing() ? '<button class="btn btn-sm" data-act="endPreview">Exit preview</button>' : "") + '</div>' +
        '<div class="chips">' +
        auth.ROLES.filter(x => x.id !== "admin" && x.id !== "public").map(x =>
          '<button class="pill btn-like ' + (auth.previewing() === x.id ? "gold" : x.tone) + '" data-prev="' + x.id + '">' +
          x.icon + " " + ui.esc(x.label) + '</button>').join("") +
        '</div><div class="spacer-8"></div>' : "") +
      ((window.RoohPWA && RoohPWA.canInstall() && !RoohPWA.installed()) ?
        '<button class="btn btn-primary btn-block" data-act="install">⬇︎ Install Rooh as an app</button><div class="spacer-8"></div>' : "") +
      '<div class="grid grid-2">' +
      (u ? '<button class="btn" data-nav="#/account">⚙️ Account & Password</button>' : "") +
      '<button class="btn btn-danger" data-act="logout">' + (auth.isPublic() ? "🔐 Sign in" : "↩︎ Sign out") + '</button>' +
      '</div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>',
      (root) => {
        root.querySelectorAll("[data-nav]").forEach(el => el.addEventListener("click", ui.closeSheet));
        root.querySelectorAll("[data-prev]").forEach(el => el.addEventListener("click", () => {
          ui.closeSheet();
          auth.startPreview(el.dataset.prev);
          ui.toast("Viewing as " + auth.roleById(el.dataset.prev).label, "ok");
          nav("#/dashboard"); route();
        }));
      }
    );
  }

  /* ============================================================
     LIVE ANIMATION  (login + guest screens)
     A real-time canvas backdrop, a ticking clock and a line of
     scripture that changes on its own — the screen is never still.
     ============================================================ */
  let liveFx = null, liveTimer = null;
  const LIVE_LINES = () => {
    const l = Rooh.texts.list("login.verses");
    return l.length ? l : ["The Spirit of the Lord fills the whole world."];
  };
  function greeting() {
    const h = new Date().getHours();
    return h < 5 ? Rooh.t("greet.night") : h < 12 ? Rooh.t("greet.morning")
      : h < 16 ? Rooh.t("greet.afternoon") : h < 20 ? Rooh.t("greet.evening") : Rooh.t("greet.night");
  }
  function startLive(stage) {
    stopLive();
    if (stage && window.Motion && Motion.liveBackdrop) liveFx = Motion.liveBackdrop(stage);
    const tick = () => {
      const c = document.getElementById("liveClock");
      if (!c) return;
      const d = new Date();
      const hh = ((d.getHours() + 11) % 12) + 1;
      c.innerHTML = '<b>' + hh + ":" + String(d.getMinutes()).padStart(2, "0") +
        ' <i>' + (d.getHours() >= 12 ? "PM" : "AM") + '</i></b>' +
        '<span>' + greeting() + " · " + ui.fmtDateLong(util.todayStr()) + '</span>';
      const v = document.getElementById("liveVerse");
      if (v) {
        const lines = LIVE_LINES();
        const idx = Math.floor(Date.now() / 7000) % lines.length;
        if (v.dataset.i !== String(idx)) {
          v.dataset.i = String(idx);
          v.classList.remove("in");
          setTimeout(() => { v.textContent = lines[idx]; v.classList.add("in"); }, 180);
        }
      }
    };
    tick();
    liveTimer = setInterval(tick, 1000);
  }
  function stopLive() {
    if (liveFx) { try { liveFx.destroy(); } catch (e) {} liveFx = null; }
    clearInterval(liveTimer); liveTimer = null;
  }
  Rooh.startLive = startLive;
  Rooh.stopLive = stopLive;

  /* ============================================================
     LOGIN — one common login for every role (Modernized & Accelerated)
     ============================================================ */
  function showLogin() {
    stopLive();
    applyBrand();
    document.getElementById("topbar").style.display = "none";
    ui.tabbar(null);
    document.getElementById("previewBanner").innerHTML = "";
    Motion.destroyLotties();

    if (Rooh.hideSplash) Rooh.hideSplash();

    view.innerHTML =
      '<div class="login-wrap screen" id="loginWrap">' +
      '<div class="live-stage" id="loginStage" aria-hidden="true">' +
      '<span class="ls-ring r1"></span><span class="ls-ring r2"></span><span class="ls-ring r3"></span><span class="ls-beam"></span>' +
      '</div>' +
      '<div class="login-card login-card-modern" data-tilt="6">' +
      '<div class="tilt-inner">' +
      '<div class="live-clock" id="liveClock"><b>--:--</b><span></span></div>' +
      '<div class="login-logo login-logo-halo">' +
      '<div class="halo-pulse" aria-hidden="true"></div>' +
      '<img src="assets/logo.png" alt="Rooh" loading="eager">' +
      '</div>' +
      '<div class="login-title">' + ui.esc(Rooh.t("login.title")) + '</div>' +
      '<div class="login-sub">' + ui.esc(Rooh.t("login.sub")) + '</div>' +
      '<div class="seminary-name"><span class="ln">' + ui.esc(Rooh.t("login.line1")) + '</span><span class="ln">' + ui.esc(Rooh.t("login.line2")) + '</span></div>' +
      '<div class="live-verse in" id="liveVerse">' + ui.esc(LIVE_LINES()[0] || "") + '</div>' +
      ui.wordOfGod("wog-login") +
      '<p class="login-tag">' + ui.esc(Rooh.t("login.tag")) + '</p>' +
      '<div class="login-err-msg" id="loginErrMsg" style="display:none" role="alert"></div>' +
      '<form class="login-form login-form-modern" id="loginForm" autocomplete="on">' +
      '<div class="field field-animated"><label class="lbl" for="username">Username</label>' +
      '<input class="input input-modern" id="username" placeholder="e.g. sebin.sojan" autocapitalize="none" autocomplete="username" required></div>' +
      ui.pwField("password", "Password", "Enter your password") +
      '<button class="btn btn-primary btn-block btn-login-submit" type="submit" id="loginSubmitBtn">' +
      '<span class="btn-text">' + ui.esc(Rooh.t("login.submit")) + '</span>' +
      '<span class="btn-spinner" aria-hidden="true"></span>' +
      '</button>' +
      '</form>' +
      '<div class="login-extra">' +
      '<button class="link-btn" id="forgotBtn">Forgot password?</button>' +
      '<button class="link-btn" id="publicBtn">' + ui.esc(Rooh.t("login.guest")) + '</button>' +
      '</div>' +
      (ui.socialBar ? ui.socialBar("login-social-bar") : "") +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>' +
      '</div><div class="tilt-sheen"></div></div></div>';

    ui.wirePw(view);
    Motion.mount(view);
    startLive(document.getElementById("loginStage"));

    document.getElementById("publicBtn").addEventListener("click", () => {
      auth.signInPublic();
      nav("#/public");
      route();
    });
    document.getElementById("forgotBtn").addEventListener("click", () => {
      ui.modal({
        title: Rooh.t("login.forgotTitle"),
        body: '<p class="muted" style="line-height:1.7">' + ui.esc(Rooh.t("login.forgot")) + '</p>' +
          '<div class="glass card mt-14" style="line-height:1.9"><b>If you are a member:</b><br>' +
          '1. Contact the <b>Seminary Administrator</b><br>' +
          '2. The Administrator resets your password to the default<br>' +
          '3. Sign in with the default password — Rooh then asks you to create a new one</div>' +
          '<div class="glass card mt-8" style="line-height:1.9"><b>If you are the Administrator:</b><br>' +
          'Your own password is not reset by anyone else. Sign in with your Administrator account and change it under <b>Account &amp; Password</b>. ' +
          'If it is lost entirely, use <b>Factory reset</b> on the deployment to restore the default Administrator login.</div>' +
          '<p class="hint mt-14">Administrator · ' + ui.esc(config.SEMINARY.email) + ' · ' + ui.esc(config.SEMINARY.phone) + '</p>',
        okText: "Got it", onOk: ui.closeModal
      });
    });

    const form = document.getElementById("loginForm");
    let isSubmitting = false;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const unInput = document.getElementById("username");
      const pwInput = document.getElementById("password");
      const btn = document.getElementById("loginSubmitBtn");
      const errBox = document.getElementById("loginErrMsg");

      const un = (unInput ? unInput.value : "").trim();
      const pw = (pwInput ? pwInput.value : "").trim();

      if (!un) {
        if (errBox) { errBox.textContent = "Please enter your username."; errBox.style.display = "block"; }
        if (unInput) unInput.focus();
        return;
      }
      if (!pw) {
        if (errBox) { errBox.textContent = "Please enter your password."; errBox.style.display = "block"; }
        if (pwInput) pwInput.focus();
        return;
      }

      if (errBox) { errBox.style.display = "none"; errBox.textContent = ""; }

      isSubmitting = true;
      if (btn) {
        btn.disabled = true;
        btn.classList.add("is-loading");
      }

      const release = () => {
        isSubmitting = false;
        if (btn) {
          btn.disabled = false;
          btn.classList.remove("is-loading");
        }
      };

      let attempt;
      try {
        attempt = Promise.resolve(auth.signIn(un, pw));
      } catch (err) {
        release();
        if (errBox) { errBox.textContent = err.message; errBox.style.display = "block"; }
        ui.toast(err.message, "err");
        return;
      }

      attempt.then((s) => {
        ui.toast("Welcome, " + s.name.split(" ")[0], "ok");
        setTimeout(() => {
          release();
          if (auth.mustChangePassword()) { showForceChange(); return; }
          nav(auth.effectiveRole() === "viewer" ? "#/board" : "#/dashboard");
          route();
        }, 360);
      }).catch((err) => {
        release();
        if (errBox) { errBox.textContent = err.message; errBox.style.display = "block"; }
        ui.toast(err.message, "err");
      });
    });
  }

  /* ---------------- forced password change ---------------- */
  function showForceChange() {
    const u = auth.user();
    document.getElementById("topbar").style.display = "none";
    ui.tabbar(null);
    current.live = false;
    render(
      '<div class="center-screen"><div class="login-card">' +
      '<div class="login-logo"><img src="assets/logo.png" alt="Rooh"></div>' +
      '<h2 class="ta-c" style="font-family:var(--font-display);font-size:26px">Create your password</h2>' +
      '<p class="login-tag">Welcome ' + ui.esc(u.name.split(" ")[0]) + ' — please replace the temporary password before continuing.</p>' +
      '<div class="stack">' +
      ui.pwField("curPw", "Temporary password", "") +
      ui.pwField("newPw", "New password", "at least 6 characters") +
      ui.pwField("newPw2", "Repeat new password", "") +
      '<button class="btn btn-primary btn-block" id="savePw">Save & continue</button>' +
      '<button class="btn btn-ghost btn-block" data-act="logout">Sign out</button>' +
      '</div></div></div>');
    document.getElementById("savePw").addEventListener("click", () => {
      const a = document.getElementById("newPw").value, b = document.getElementById("newPw2").value;
      if (a !== b) { ui.toast("The two new passwords don't match.", "err"); return; }
      let attempt;
      try { attempt = Promise.resolve(auth.changeOwnPassword(document.getElementById("curPw").value, a)); }
      catch (err) { ui.toast(err.message, "err"); return; }
      attempt.then(() => {
        ui.toast("Password updated — welcome to Rooh", "ok");
        current.live = true;
        nav("#/dashboard");
        route();
      }).catch((err) => { ui.toast(err.message, "err"); });
    });
  }

  /* ============================================================
     DASHBOARD
     ============================================================ */
  Rooh.views.dashboard = function () {
    const u = auth.user();
    const role = auth.effectiveRole();
    const hour = new Date().getHours();
    const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    const my = duties.forUser(u.id);
    const myToday = my.filter(d => ui.isToday(d.date));
    const upcomingEv = events.upcoming(3);
    const pinned = notices.all().filter(n => n.pinned);
    const cel = users.celebrations(10);
    const unread = notifs.unread(u.id).length;

    const stats = role === "admin" ? [
      { ic: ui.animIcon("users"), n: users.active().filter(x => x.role !== "viewer").length, c: "Accounts", hash: "#/admin" },
      { ic: ui.animIcon("duty"), n: duties.all().length, c: "Duties", hash: "#/duty" },
      { ic: ui.animIcon("bell", unread ? "ringing" : ""), n: notifs.all().length, c: "Notifications", hash: "#/notifications" },
      { ic: ui.animIcon("documents"), n: Rooh.audit.all().length, c: "Audit entries", hash: "#/admin" }
    ] : role === "workmaster" ? [
      { ic: ui.animIcon("duty"), n: duties.today().length, c: "Today's works", hash: "#/duty" },
      { ic: ui.animIcon("calendar"), n: duties.upcoming().length, c: "Upcoming", hash: "#/duty" },
      { ic: ui.animIcon("directory"), n: users.brothers().length, c: "Brothers", hash: "#/directory" },
      { ic: ui.animIcon("users"), n: duties.today().reduce((m, d) => m + duties.assignedIds(d).length, 0), c: "On duty today", hash: "#/duty/workers" }
    ] : role === "vehiclemaster" ? [
      { ic: ui.animIcon("vehicles"), n: vehicles.all().length, c: "Vehicles", hash: "#/vehicles" },
      { ic: ui.animIcon("board"), n: bookings.all().filter(b => b.status === "booked").length, c: "On the road", hash: "#/vehicles" },
      { ic: ui.animIcon("check"), n: vehicles.all().filter(v => v.status === "available" && !bookings.all().some(b => b.vehicleId === v.id && b.status === "booked")).length, c: "Available", hash: "#/vehicles" },
      { ic: ui.animIcon("chronicle"), n: bookings.all().filter(b => b.status !== "booked").length, c: "Journeys logged", hash: "#/vehicles/logs" }
    ] : role === "uploader" ? [
      { ic: ui.animIcon("gallery"), n: photos.galleryCount ? photos.galleryCount() : photos.all().length, c: "Photos", hash: "#/gallery" },
      { ic: ui.animIcon("notes"), n: notes.all().length, c: "Class notes", hash: "#/notes" },
      { ic: ui.animIcon("documents"), n: docs.all().length, c: "Documents", hash: "#/documents" },
      { ic: ui.animIcon("directory"), n: users.active().filter(x => ["father", "staff", "brother"].indexOf(x.role) >= 0).length, c: "Profiles", hash: "#/directory" }
    ] : [
      { ic: ui.animIcon("duty"), n: myToday.length, c: "My works today", hash: "#/duty" },
      { ic: ui.animIcon("calendar"), n: my.filter(d => d.date > util.todayStr()).length, c: "Upcoming works", hash: "#/duty" },
      { ic: ui.animIcon("notices"), n: notices.all().length, c: "Notices", hash: "#/notices" },
      { ic: ui.animIcon("bell", unread ? "ringing" : ""), n: unread, c: "Unread", hash: "#/notifications" }
    ];

    render(
      /* hero */
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="flame" data-lottie-speed="0.62"></div>' +
      '<div class="kicker">' + ui.esc(auth.roleById(role).label) + '</div>' +
      '<h2>' + greet + ', ' + ui.esc(
        u.source === "system" ? auth.roleById(role).label
          : (role === "father" ? "Fr. " + u.name.split(" ")[0] : u.name.split(" ")[0])) + '</h2>' +
      '<p class="greet-sub">' + ui.esc(Rooh.t("dash." + role, Rooh.t("dash.other"))) + '</p>' +
      (Rooh.t("dash.welcome") ? '<p class="greet-note">' + ui.esc(Rooh.t("dash.welcome")) + '</p>' : "") +
      '<div class="chips hero-badges">' +
      (u.batch ? '<span class="pill gold">' + ui.esc(u.batch) + '</span>' : "") +
      (u.house && u.house !== "—" ? '<span class="pill blue">' + ui.esc(u.house) + '</span>' : "") +
      '<span class="pill">' + ui.esc(u.seminaryId) + '</span>' +
      ui.mgmtChips(u) +
      '</div>' +
      ui.wordOfGod("wog-hero") +
      '</section>' +

      /* stats */
      '<div class="stat-grid mt-14">' +
      stats.map((s, i) => '<div class="stat" data-nav="' + s.hash + '" data-reveal="zoom" style="--i:' + i + '">' +
        '<div class="ico">' + s.ic + '</div><div class="num" data-count="' + s.n + '">0</div>' +
        '<div class="cap">' + ui.esc(s.c) + '</div></div>').join("") +
      '</div>' +

      /* seminary library access section (shown on every role dashboard) */
      ui.sect("Seminary Library") +
      ui.libraryCard() +

      /* what is happening right now, from the timetable */
      (Rooh.timetableCard ? Rooh.timetableCard(u) : "") +

      /* my next spiritual conference */
      (function () {
        if (!Rooh.conference || !auth.can("conference.book")) return "";
        const asF = auth.can("conference.hold");
        const l = asF ? Rooh.conference.forFather(u.id, false) : Rooh.conference.forBrother(u.id, false);
        if (!l.length) return "";
        const b = l[0], tm = Rooh.conference.timeOf(b);
        const other = asF ? (users.byId(b.brotherId) || {}).name : "Fr. " + ((users.byId(b.fatherId) || {}).name || "");
        return ui.sect("Next spiritual conference", '<button class="btn btn-sm" data-nav="#/conference/mine">Open \u2192</button>') +
          '<div class="glass card conf-next" data-nav="#/conference/mine" data-reveal="left">' +
          '<div class="row-between"><div><div class="kicker">' + ui.fmtDateLong(b.date) + '</div>' +
          '<div class="conf-time">' + ui.fmtTime(tm.start) + ' \u2013 ' + ui.fmtTime(tm.end) + '</div>' +
          '<div class="muted tiny mt-8">' + ui.esc(other || "") + (tm.place ? ' \u00b7 ' + ui.esc(tm.place) : "") + '</div></div>' +
          '<span class="pill green sm">Confirmed</span></div></div>';
      })() +

      /* today's duties */
      ui.sect(auth.can("duty.manage") ? "Today on the DutyBoard" : "My works today",
        '<button class="btn btn-sm" data-nav="#/duty">Open →</button>') +
      '<div class="stack">' +
      ((auth.can("duty.manage") ? duties.today() : myToday).slice(0, 3).map((d, i) => Rooh.duty.card(d, i)).join("") ||
        ui.empty("🌿", "Nothing scheduled for today", "Enjoy the quiet — check the calendar for what's next.")) +
      '</div>' +

      /* pinned notices */
      (pinned.length ? ui.sect("Pinned notice", '<button class="btn btn-sm" data-nav="#/notices">All →</button>') +
        '<div class="glass card-lg" data-reveal="left"><div class="kicker">📌 ' + ui.esc(pinned[0].by) + ' · ' + ui.relTime(pinned[0].createdAt) + '</div>' +
        '<h3 style="font-family:var(--font-display);font-size:21px;margin-top:6px">' + ui.esc(pinned[0].title) + '</h3>' +
        '<p class="muted" style="margin-top:8px;line-height:1.7">' + ui.esc(pinned[0].body) + '</p></div>' : "") +

      (function () {
        const GROUPS = [
          { id: "house", title: "House life", hint: "Duties, people, notices, vehicles" },
          { id: "life", title: "Day & formation", hint: "Timetable, prayer, calendar, conference" },
          { id: "study", title: "Study", hint: "Class notes and documents" },
          { id: "memory", title: "Memory", hint: "Chronicle and gallery" },
          { id: "studio", title: "Settings & studio", hint: "Upload and admin — live house data is never overwritten" },
          { id: "me", title: "For me", hint: "Profile, free time, about" }
        ];
        const mods = allowedModules().filter(m => m.id !== "about");
        return GROUPS.map(g => {
          const list = mods.filter(m => (m.group || "house") === g.id);
          if (!list.length) return "";
          return '<details class="dash-group" open data-reveal>' +
            '<summary><span class="bar"></span><span>' + ui.esc(g.title) + '</span>' +
            '<span class="pill sm">' + list.length + '</span></summary>' +
            '<p class="hint" style="margin:6px 0 10px">' + ui.esc(g.hint) + '</p>' +
            '<div class="mod-grid">' +
            list.map((m, i) =>
              '<button class="mod-tile spark" data-nav="' + m.hash + '" data-reveal="zoom" data-tilt style="--i:' + i + '">' +
              '<span class="ic">' + m.icon + '</span><div class="nm">' + ui.esc(m.label) + '</div>' +
              (m.count ? '<div class="ct">' + m.count() + '</div>' : "") + '</button>').join("") +
            '</div></details>';
        }).join("");
      })() +

      /* upcoming + celebrations */
      '<div class="grid grid-2 mt-20">' +
      '<div><div class="sect-title" style="margin-bottom:10px" data-reveal><span class="bar"></span>Coming up</div><div class="stack">' +
      (upcomingEv.map((e, i) => '<div class="row" data-nav="#/calendar" data-reveal="left" style="--i:' + i + '">' +
        '<div class="row-main"><div class="avatar">' + (e.category === "Feast" ? "🎉" : e.category === "Sports" ? "⚽" : e.category === "Academic" ? "🎓" : "🕯️") + '</div>' +
        '<div><div class="nm">' + ui.esc(e.title) + '</div><div class="meta">' + ui.fmtDate(e.date) + " · " + ui.fmtTime(e.time) + " · " + ui.esc(e.place) + '</div></div></div></div>').join("") ||
        ui.empty("📅", "No upcoming events")) + '</div></div>' +
      '<div><div class="sect-title" style="margin-bottom:10px" data-reveal><span class="bar"></span>Birthdays & feast days</div><div class="stack">' +
      (cel.slice(0, 4).map((c, i) => '<div class="row" data-nav="#/directory/' + c.user.id + '" data-reveal="right" style="--i:' + i + '">' +
        '<div class="row-main">' + ui.avatar(c.user) +
        '<div><div class="nm">' + ui.esc(c.user.name) + '</div>' +
        '<div class="meta">' + (c.kind === "Birthday" ? "🎂 " : "✨ ") + c.kind + " · " + (c.days === 0 ? "Today" : c.days === 1 ? "Tomorrow" : "in " + c.days + " days") + '</div></div></div></div>').join("") ||
        ui.empty("🎂", "None in the next 10 days")) + '</div></div>' +
      '</div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("login.title")) + ' · ' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>'
    );
  };

  /* ============================================================
     NOTIFICATIONS
     ============================================================ */
  Rooh.views.notifications = function () {
    const u = auth.user();
    const list = notifs.forUser(u.id);
    render(
      ui.back("Back", "#/dashboard") +
      '<div class="row-between" data-reveal><div class="sect-title"><span class="bar"></span>Notifications</div>' +
      (list.length ? '<button class="btn btn-sm" id="readAll">Mark all read</button>' : "") + '</div>' +
      ((window.RoohPush && RoohPush.supported() && !RoohPush.granted()) ?
        '<button class="btn btn-block mt-14" data-act="askPush">🔔 Show Rooh alerts in my phone notifications</button>' : "") +
      '<div class="grid grid-2 mt-14">' +
      (auth.can("notify.send") ? '<button class="btn btn-primary" data-nav="#/broadcast">✉️ Send a notification</button>' : "") +
      (auth.can("notify.anon") ? '<button class="btn" data-nav="#/anon">🎭 Send anonymously</button>' : "") +
      '</div>' +
      (list.length ? '<div class="grid grid-2 mt-8">' +
        '<button class="btn btn-sm" id="clrRead">🧹 Clear read</button>' +
        '<button class="btn btn-sm btn-danger" id="clrAll">🗑️ Clear all</button></div>' : "") +
      '<div class="stack mt-14">' +
      (list.map((n, i) => '<div class="notif-row ' + (n.read ? "" : "unread") + (n.anon ? " anon" : "") + '" data-reveal="left" style="--i:' + (i % 10) + '">' +
        (n.read ? "" : '<span class="dot"></span>') +
        '<div style="min-width:0"><div style="font-weight:700">' + (n.anon ? '🎭 ' : "") + ui.esc(n.title) + '</div>' +
        '<div class="tiny muted" style="margin-top:4px;line-height:1.6">' + ui.esc(n.message) + '</div>' +
        '<div class="tiny faint" style="margin-top:6px">' + ui.esc(n.anon ? "Anonymous member" : n.by) + ' · ' + ui.relTime(n.createdAt) +
        ' · ' + (n.via === "both" ? "in-app + email" : n.via === "email" ? "email" : "in-app") +
        (n.code ? ' · <span class="msg-id">' + ui.esc(n.code) + '</span>' : "") + '</div>' +
        (n.anon ? '<div class="tiny faint mt-8">The sender is hidden. Quote the message number to the Administrator if this message troubles you.</div>' : "") +
        '</div></div>').join("") ||
        ui.empty("🔔", Rooh.t("notif.empty"), Rooh.t("notif.emptySub"))) +
      '</div>');
    const ra = document.getElementById("readAll");
    if (ra) ra.addEventListener("click", () => { notifs.markAllRead(u.id); ui.toast("All marked read", "ok"); });
    const cr = document.getElementById("clrRead");
    if (cr) cr.addEventListener("click", () => {
      const n = notifs.clear(u.id, true);
      ui.toast(n ? "Cleared " + n + " read notification" + (n === 1 ? "" : "s") : "Nothing read to clear", n ? "ok" : "");
      route();
    });
    const ca = document.getElementById("clrAll");
    if (ca) ca.addEventListener("click", async () => {
      if (!await ui.confirmBox({ title: "Clear every notification?", message: "Your whole notification list will be emptied. Nobody else is affected.", danger: true })) return;
      const n = notifs.clear(u.id, false);
      ui.toast("Cleared " + n + " notification" + (n === 1 ? "" : "s"), "ok");
      route();
    });
  };

  /* ============================================================
     ACCOUNT (password, notification preferences, theme, data)
     ============================================================ */
  Rooh.views.account = function () {
    const u = auth.user();
    current.live = false;
    render(
      ui.back("Back", "#/dashboard") +
      '<div class="sect-title" data-reveal><span class="bar"></span>Account & Security</div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">Change password</div>' +
      '<div class="stack mt-8">' +
      ui.pwField("aCur", "Current password", "") +
      ui.pwField("aNew", "New password", "at least 6 characters") +
      ui.pwField("aNew2", "Repeat new password", "") +
      '<button class="btn btn-primary" id="aSave">Update password</button>' +
      '<p class="hint">Forgotten passwords are reset by the Administrator only. After a reset you will be asked to create a new password at your next sign-in.</p>' +
      '</div></div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">Notification preferences</div>' +
      '<div class="stack mt-8">' +
      '<label class="check"><input type="checkbox" id="nInApp" ' + (u.notify && u.notify.inApp ? "checked" : "") + '><span>In-app notifications</span></label>' +
      '<label class="check"><input type="checkbox" id="nEmail" ' + (u.notify && u.notify.email ? "checked" : "") + '><span>Email notifications</span></label>' +
      '<label class="check"><input type="checkbox" id="nChime" ' + (localStorage.getItem("rooh_sound_enabled") !== "false" ? "checked" : "") + '><span>Sanctuary chime (gentle reverent audio feedback)</span></label>' +
      '<div class="row gap-8">' +
      '<button class="btn btn-primary" id="nSave">Save preferences</button>' +
      '<button class="btn btn-ghost" id="nTestChime" type="button">🔔 Test Chime</button>' +
      '</div>' +
      '</div></div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">Appearance</div>' +
      '<div class="seg mt-8" id="themeSeg">' +
      '<button data-t="dark" class="' + (document.documentElement.dataset.theme !== "light" ? "on" : "") + '">🌙 Sanctuary</button>' +
      '<button data-t="light" class="' + (document.documentElement.dataset.theme === "light" ? "on" : "") + '">☀️ Dawn</button>' +
      '</div></div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">Downloads</div>' +
      '<div class="grid grid-2 mt-8">' +
      '<button class="btn btn-primary" id="dlEvery">⬇︎ Download everything</button>' +
      '<button class="btn" id="dlRoster">⬇︎ Roster (CSV)</button>' +
      '</div>' +
      '<p class="hint mt-8">“Download everything” saves the live roster plus every document, class note and photo that has been uploaded — in one click. The roster is rebuilt after every change, so it is never out of date.</p>' +
      '</div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">My notifications</div>' +
      '<div class="grid grid-2 mt-8">' +
      '<button class="btn" id="acClrRead">🧹 Clear read</button>' +
      '<button class="btn btn-danger" id="acClrAll">🗑️ Clear all</button>' +
      '</div>' +
      (auth.can("data.clear") ? '<button class="btn btn-block mt-8" id="acClean">🧽 Clear expired notices & old records (house-wide)</button>' : "") +
      '</div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">This device</div>' +
      '<div class="grid grid-2 mt-8">' +
      '<button class="btn" id="exportData">⬇︎ Export my data (JSON)</button>' +
      '<button class="btn btn-danger" data-act="logout">↩︎ Sign out</button>' +
      '</div>' +
      '<p class="hint mt-8">Rooh keeps a local copy of seminary data on this device, mirrored in a second safe copy, so nothing is lost when the app is updated or re-deployed.</p>' +
      '</div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>'
    );

    document.getElementById("aSave").addEventListener("click", () => {
      const a = document.getElementById("aNew").value, b = document.getElementById("aNew2").value;
      if (a !== b) { ui.toast("New passwords don't match.", "err"); return; }
      try {
        auth.changeOwnPassword(document.getElementById("aCur").value, a);
        ui.toast("Password updated", "ok");
        ["aCur", "aNew", "aNew2"].forEach(id => document.getElementById(id).value = "");
      } catch (e) { ui.toast(e.message, "err"); }
    });
    document.getElementById("nSave").addEventListener("click", () => {
      const chimeOn = document.getElementById("nChime").checked;
      localStorage.setItem("rooh_sound_enabled", chimeOn ? "true" : "false");
      users.update(u.id, { notify: { inApp: document.getElementById("nInApp").checked, email: document.getElementById("nEmail").checked, sound: chimeOn } });
      ui.toast("Preferences saved", "ok");
    });
    document.getElementById("nTestChime").addEventListener("click", () => {
      if (ui.playChime) ui.playChime();
    });
    document.querySelectorAll("#themeSeg button").forEach(b => b.addEventListener("click", () => {
      document.documentElement.dataset.theme = b.dataset.t;
      settings.save({ theme: b.dataset.t });
      document.querySelectorAll("#themeSeg button").forEach(x => x.classList.toggle("on", x === b));
      ui.topbar();
    }));
    document.getElementById("dlEvery").addEventListener("click", () => Rooh.downloadEverything());
    document.getElementById("dlRoster").addEventListener("click", () => {
      ui.download("rooh-roster-" + util.todayStr() + ".csv", util.rosterCSV(), "text/csv");
      ui.toast("Roster downloaded", "ok");
    });
    document.getElementById("acClrRead").addEventListener("click", () => {
      const n = notifs.clear(u.id, true);
      ui.toast(n ? "Cleared " + n + " read notification(s)" : "Nothing read to clear", n ? "ok" : "");
    });
    document.getElementById("acClrAll").addEventListener("click", async () => {
      if (!await ui.confirmBox({ title: "Clear every notification?", message: "Your notification list will be emptied.", danger: true })) return;
      ui.toast("Cleared " + notifs.clear(u.id, false) + " notification(s)", "ok");
    });
    const acc = document.getElementById("acClean");
    if (acc) acc.addEventListener("click", () => Rooh.cleanupSheet());
    document.getElementById("exportData").addEventListener("click", () => {
      const me = users.byId(u.id);
      const copy = Object.assign({}, me); delete copy.password;
      ui.download("rooh-" + me.username + ".json", JSON.stringify({ profile: copy, duties: duties.forUser(u.id) }, null, 2), "application/json");
      ui.toast("Exported", "ok");
    });
  };

  /* ============================================================
     ABOUT / SEMINARY — Phase 4 Beautiful Public Profile
     ============================================================ */
  Rooh.views.about = function () {
    const S = config.SEMINARY;
    const shot = settings.get().aboutPhoto || "";
    const canShot = auth.can("settings.manage") || auth.can("gallery.upload");
    const canEditContent = auth.can("settings.manage");
    const T = Rooh.texts;

    const intro = T.get("about.intro");
    const history = T.get("about.history");
    const mission = T.get("about.mission");
    const identity = T.get("about.identity");
    const rectorMsg = T.get("about.rectorMessage");
    const rectorNm = T.get("about.rectorName");

    render(
      (shot
        ? '<figure class="about-shot" data-reveal>' +
          '<div class="about-shot-bg" style="background-image:url(' + JSON.stringify(shot) + ')"></div>' +
          '<img class="about-shot-img" src="' + shot + '" alt="' + ui.esc(S.name) + '">' +
          '<figcaption class="about-shot-cap"><span class="kicker">' + ui.esc(S.place) + '</span>' +
          '<span class="about-shot-name">' + ui.esc(S.name) + '</span></figcaption>' +
          '</figure>'
        : (canShot
          ? '<button class="about-shot about-shot-empty" id="abAdd" data-reveal>' +
            '<span class="ic">🏞️</span><span class="nm">Add the seminary photograph</span>' +
            '<span class="tiny faint">It becomes the background of this page — shown in full, never cut.</span></button>'
          : "")) +

      '<section class="hero' + (shot ? ' hero-tight' : '') + ' about-hero-modern" data-reveal>' +
      '<div class="hero-lottie" data-lottie="dove" data-lottie-speed="0.6"></div>' +
      '<div class="kicker">' + ui.animIcon("directory", "sm") + ' <span>Ruhalaya Major Seminary</span></div>' +
      '<h2>' + ui.esc(S.name) + '</h2>' +
      '<p class="greet-sub">' + ui.esc(S.long) + ' · ' + ui.esc(S.place) + '</p>' +
      '<div class="verse">“' + ui.esc(S.motto) + '”<span class="ref">Rooh · Formation for the Church</span></div>' +
      ui.wordOfGod("wog-about") +
      '</section>' +

      (canShot ? '<div class="chips mt-8">' +
        (shot ? '<button class="btn btn-sm" id="abAdd">📷 Change photograph</button><button class="btn btn-sm btn-danger" id="abDel">🗑️ Remove</button>' : "") +
        (canEditContent ? '<button class="btn btn-sm btn-ghost" data-nav="#/admin">⚙️ Edit Seminary Texts</button>' : "") +
        '</div>' : "") +

      /* Always-visible Seminary Drone Video */
      '<div class="mt-20">' + ui.seminaryVideoCard() + '</div>' +

      /* Quick facts stats grid */
      '<div class="card-grid mt-20" data-reveal>' +
      [[ui.animIcon("about", "lg"), "Established", S.established],
       [ui.animIcon("users", "lg"), "Community", users.active().filter(u => ["father", "staff", "brother"].indexOf(u.role) >= 0).length + " members"],
       [ui.animIcon("batches", "lg"), "Batches", config.BATCHES.length + " formation batches"],
       [ui.animIcon("directory", "lg"), "Dioceses", (config.DIOCESES || []).length + " mission dioceses"],
       [ui.animIcon("notices", "lg"), "Email", S.email],
       [ui.animIcon("profile", "lg"), "Phone", S.phone]].map((r, i) =>
        '<div class="glass card stat-card-hover" data-reveal="zoom" style="--i:' + i + '"><div class="about-fact-ic">' + r[0] + '</div>' +
        '<div class="kicker mt-8">' + ui.esc(r[1]) + '</div>' +
        '<div style="font-weight:700;margin-top:4px">' + ui.esc(r[2]) + '</div></div>').join("") +
      '</div>' +

      /* Narrative content sections */
      '<div class="about-sections-grid mt-20">' +

      (intro ? '<div class="glass card-lg about-narrative-card" data-reveal="left">' +
        '<div class="kicker">Introduction</div>' +
        '<h3 class="about-heading">Heart of Formation</h3>' +
        '<p class="about-body-text">' + ui.esc(intro) + '</p></div>' : "") +

      (history ? '<div class="glass card-lg about-narrative-card" data-reveal="right">' +
        '<div class="kicker">Our Journey</div>' +
        '<h3 class="about-heading">History & Heritage</h3>' +
        '<p class="about-body-text">' + ui.esc(history) + '</p></div>' : "") +

      (mission ? '<div class="glass card-lg about-narrative-card" data-reveal="left">' +
        '<div class="kicker">Purpose</div>' +
        '<h3 class="about-heading">Mission & Vision</h3>' +
        '<p class="about-body-text">' + ui.esc(mission) + '</p></div>' : "") +

      (identity ? '<div class="glass card-lg about-narrative-card" data-reveal="right">' +
        '<div class="kicker">Charism</div>' +
        '<h3 class="about-heading">Identity & Life</h3>' +
        '<p class="about-body-text">' + ui.esc(identity) + '</p></div>' : "") +

      (rectorMsg ? '<div class="glass card-lg about-narrative-card rector-card" data-reveal="up">' +
        '<div class="kicker">Superior’s Message</div>' +
        '<h3 class="about-heading">A Word from the Rector</h3>' +
        '<blockquote class="rector-quote">“' + ui.esc(rectorMsg) + '”</blockquote>' +
        '<div class="rector-author">— ' + ui.esc(rectorNm || "Rector") + '</div></div>' : "") +

      '</div>' +

      /* Contact & Social Links */
      '<div class="glass card-lg mt-20 about-contact-card" data-reveal>' +
      '<div class="kicker">Connect with Us</div>' +
      '<h3 class="about-heading">Seminary Social Channels & Address</h3>' +
      '<p class="muted mt-8" style="line-height:1.7">' + ui.esc(S.address || "Ruhalaya Major Seminary, Ujjain, Madhya Pradesh, India") + '</p>' +
      '<div class="mt-14">' + ui.socialBar("about-social-bar") + '</div>' +
      '</div>' +

      '<div class="glass card-lg mt-20" data-reveal>' +
      '<div class="kicker">About this platform</div>' +
      '<p class="muted mt-8" style="line-height:1.8">Rooh brings the whole seminary into one place — the DutyBoard, member directory, prayer schedules, liturgical calendar, gallery, class notes, notices, documents and vehicles — with role-based access so everyone sees exactly what belongs to them.</p>' +
      '<div class="gold-line"></div>' +
      '<div class="ta-c"><div class="kicker">Design & Development</div>' +
      '<div style="font-family:var(--font-display);font-size:26px;letter-spacing:2px;margin-top:6px">' + ui.esc(Rooh.t("credits.designer")) + '</div>' +
      '<div class="tiny faint" style="margin-top:4px">Designed by Ruha Media</div></div>' +
      '</div>');

    const abAdd = document.getElementById("abAdd");
    if (abAdd) abAdd.addEventListener("click", () => ui.pickImage((src) => {
      settings.save({ aboutPhoto: src });
      audit.log(auth.user() ? auth.user().name : "Someone", "Changed the seminary photograph");
      ui.toast("Seminary photograph saved", "ok");
      route();
    }, 1600));
    const abDel = document.getElementById("abDel");
    if (abDel) abDel.addEventListener("click", async () => {
      if (!await ui.confirmBox({ message: "Remove the seminary photograph from the About page?", danger: true })) return;
      settings.save({ aboutPhoto: "" });
      ui.toast("Photograph removed", "ok");
      route();
    });
  };

  /* ============================================================
     GAMES (free time / offline fun)
     ============================================================ */
  let gameInst = null;
  Rooh.views.games = function (params) {
    if (gameInst) { try { gameInst.destroy(); } catch (e) {} gameInst = null; }
    const id = params && params[0];
    const list = (window.DutyBoardGames && window.DutyBoardGames.list) || [];
    if (id) {
      current.live = false;
      render(ui.back("All games", "#/games") + '<div class="glass card" id="gameHost" data-reveal></div>');
      const host = document.getElementById("gameHost");
      if (window.DutyBoardGames) gameInst = window.DutyBoardGames.mount(id, host);
      return;
    }
    render(
      '<section class="hero" data-reveal><div class="kicker">Free time</div><h2>Games</h2>' +
      '<p class="greet-sub">A few minutes of rest between works and study — no internet needed.</p></section>' +
      '<div class="game-grid mt-20">' +
      list.map((g, i) => '<button class="game-card" data-nav="#/games/' + g.id + '" data-reveal="zoom" style="--i:' + i + '">' +
        '<div class="game-emoji">' + g.emoji + '</div><div style="min-width:0">' +
        '<div style="font-weight:800">' + ui.esc(g.name) + '</div>' +
        '<div class="kicker">' + ui.esc(g.tag) + '</div>' +
        '<div class="tiny muted">' + ui.esc(g.desc) + '</div></div></button>').join("") +
      '</div>');
  };

  /* ============================================================
     BOOT — Accelerated Initial Render (Fixes 20s Delay)
     ============================================================ */
  function boot() {
    window.__roohBooted = true;
    const hasSession = !!auth.session();

    /* If no user session is present, open login immediately without waiting for DB */
    if (!hasSession) {
      const st = settings.get();
      document.documentElement.dataset.theme = st.theme || "dark";
      applyBrand();
      showLogin();
      if (Rooh.hideSplash) Rooh.hideSplash();
      if (Rooh.backend && !Rooh.backend.ready) {
        Rooh.backend.start().catch(() => {});
      }
      return;
    }

    /* Active session exists: show genuine loading experience while backend synchronizes */
    if (Rooh.backend && !Rooh.backend.ready) {
      view.innerHTML = ui.loader("data");
      if (Rooh.hideSplash) Rooh.hideSplash();
      Rooh.backend.start().then(boot, boot);
      return;
    }

    const st = settings.get();
    document.documentElement.dataset.theme = st.theme || "dark";
    Motion.mountLotties(document.getElementById("bgLottie").parentElement);
    const bg = document.getElementById("bgLottie");
    bg.dataset.lottie = "spirit";
    bg.dataset.lottieSpeed = "0.5";
    Motion.mountLotties(document.body);
    applyBrand();

    if (Rooh.hideSplash) Rooh.hideSplash();

    if (!auth.session()) { showLogin(); return; }
    if (!location.hash || location.hash === "#" || location.hash === "#/") {
      location.replace(auth.isPublic() ? "#/public" : auth.effectiveRole() === "viewer" ? "#/board" : "#/dashboard");
    }
    route();
  }

  /* Rapid DOM readiness boot: don't wait for heavy external images to load before rendering */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 10));
  } else {
    setTimeout(boot, 10);
  }

  /* Service worker (skipped silently inside sandboxed previews) */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", () => { navigator.serviceWorker.register("service-worker.js").catch(() => {}); });
  }

  /* Service worker (skipped silently inside sandboxed previews) */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", () => { navigator.serviceWorker.register("service-worker.js").catch(() => {}); });
  }
})();
