/* ============================================================
   Rooh — Shared UI kit
   Escaping, toasts, modals, sheets, confirmations, chrome
   (top bar / tab bar / role-preview banner), formatting,
   image picking + resizing, and small render helpers.
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, notifs, config } = Rooh;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const initials = Rooh.util.initials;

  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(msg, type) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.className = "toast show " + (type || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = "toast " + (type || ""); }, 2800);
    if (type === "ok") Motion.haptic(18);
    if (type === "err") Motion.haptic([14, 40, 14]);
  }

  /* ---------------- modal ---------------- */
  function modal(opts) {
    const root = document.getElementById("modalRoot");
    root.className = "modal-root on";
    root.innerHTML =
      '<div class="scrim" data-close="1"></div>' +
      '<div class="modal" role="dialog" aria-modal="true">' +
      (opts.title ? '<h3>' + esc(opts.title) + '</h3>' : "") +
      (opts.subtitle ? '<p class="muted tiny" style="margin-top:4px">' + esc(opts.subtitle) + '</p>' : "") +
      '<div class="modal-body" style="margin-top:14px">' + (opts.body || "") + '</div>' +
      (opts.actions === false ? "" :
        '<div class="actions">' +
        '<button class="btn btn-ghost" data-close="1">' + esc(opts.cancelText || "Cancel") + '</button>' +
        '<button class="btn ' + (opts.danger ? "btn-danger" : "btn-primary") + '" id="modalOk">' + esc(opts.okText || "Confirm") + '</button>' +
        '</div>') +
      '</div>';
    root.querySelectorAll("[data-close]").forEach(el => el.addEventListener("click", closeModal));
    const ok = document.getElementById("modalOk");
    if (ok && opts.onOk) ok.addEventListener("click", () => opts.onOk(root));
    if (opts.onMount) opts.onMount(root);
    Motion.mount(root);
    return root;
  }
  function closeModal() {
    const root = document.getElementById("modalRoot");
    root.className = "modal-root";
    root.innerHTML = "";
  }
  function confirmBox(o) {
    return new Promise(res => {
      modal({
        title: o.title || "Are you sure?",
        body: '<p class="muted" style="line-height:1.6">' + esc(o.message || "") + '</p>',
        okText: o.okText || "Yes, continue", danger: o.danger !== false,
        onOk: () => { closeModal(); res(true); }
      });
      document.getElementById("modalRoot").querySelectorAll(".scrim,[data-close]")
        .forEach(el => el.addEventListener("click", () => res(false)));
    });
  }

  /* ---------------- bottom sheet ---------------- */
  function sheet(html, onMount) {
    const root = document.getElementById("sheetRoot");
    root.className = "sheet-root on";
    root.innerHTML = '<div class="scrim" data-close="1"></div><div class="sheet"><div class="sheet-handle"></div>' + html + '</div>';
    root.querySelectorAll("[data-close]").forEach(el => el.addEventListener("click", closeSheet));
    Motion.swipe(root.querySelector(".sheet"), { down: closeSheet });
    if (onMount) onMount(root);
    Motion.mount(root);
    return root;
  }
  function closeSheet() {
    const root = document.getElementById("sheetRoot");
    root.className = "sheet-root";
    root.innerHTML = "";
  }

  /* ---------------- formatting ---------------- */
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function fmtDate(d) {
    try {
      const dt = new Date(d + "T00:00:00");
      return DOW[dt.getDay()] + ", " + MONTHS[dt.getMonth()].slice(0, 3) + " " + dt.getDate();
    } catch (e) { return d; }
  }
  function fmtDateLong(d) {
    try {
      const dt = new Date(d + "T00:00:00");
      return DOW[dt.getDay()] + ", " + dt.getDate() + " " + MONTHS[dt.getMonth()] + " " + dt.getFullYear();
    } catch (e) { return d; }
  }
  function fmtMD(md) {
    if (!md) return "—";
    const p = md.split("-");
    return Number(p[1]) + " " + (MONTHS[Number(p[0]) - 1] || "");
  }
  function fmtTime(t) {
    if (!t) return "";
    const p = String(t).split(":");
    const h = Number(p[0]), m = Number(p[1] || 0);
    const ap = h >= 12 ? "PM" : "AM";
    return (((h + 11) % 12) + 1) + ":" + String(m).padStart(2, "0") + " " + ap;
  }
  const isToday = (d) => d === Rooh.util.todayStr();
  function relTime(ts) {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + "m ago";
    if (s < 86400) return Math.floor(s / 3600) + "h ago";
    if (s < 604800) return Math.floor(s / 86400) + "d ago";
    return new Date(ts).toLocaleDateString();
  }

  /* ---------------- small render helpers ---------------- */
  function avatar(u, cls) {
    if (!u) return '<div class="avatar ' + (cls || "") + '">?</div>';
    return '<div class="avatar ' + (cls || "") + '"><img src="' + users.photoOf(u) + '" alt="' + esc(u.name) + '" loading="lazy"></div>';
  }
  function empty(icon, text, sub) {
    return '<div class="glass empty" data-reveal><span class="ico">' + icon + '</span>' +
      '<div style="font-weight:700">' + esc(text) + '</div>' +
      (sub ? '<div class="tiny faint" style="margin-top:5px">' + esc(sub) + '</div>' : "") + '</div>';
  }
  function sect(title, right) {
    return '<div class="row-between" style="margin:22px 0 12px" data-reveal>' +
      '<div class="sect-title"><span class="bar"></span>' + esc(title) + '</div>' +
      (right || "") + '</div>';
  }
  function back(label, hash) {
    return '<button class="btn btn-sm btn-ghost" data-nav="' + esc(hash) + '" style="margin-bottom:12px">← ' + esc(label) + '</button>';
  }
  function pwField(id, label, ph) {
    return '<div class="field"><label class="lbl" for="' + id + '">' + esc(label) + '</label>' +
      '<div class="pw-wrap"><input class="input" type="password" id="' + id + '" placeholder="' + esc(ph || "") + '" autocomplete="off">' +
      '<button class="pw-toggle" type="button" data-pw="' + id + '" aria-label="Show password">👁️</button></div></div>';
  }
  function wirePw(root) {
    (root || document).querySelectorAll("[data-pw]").forEach(b => {
      b.addEventListener("click", () => {
        const i = document.getElementById(b.dataset.pw);
        if (!i) return;
        i.type = i.type === "password" ? "text" : "password";
        b.textContent = i.type === "password" ? "👁️" : "🙈";
      });
    });
  }
  function roleChip(roleId) {
    const r = auth.roleById(roleId);
    return '<span class="pill ' + (r.tone || "") + '">' + r.icon + " " + esc(r.label) + '</span>';
  }
  function mgmtChips(u) {
    return (u.extraRoles || []).map(id => {
      const m = auth.mgmtById(id);
      return m ? '<span class="pill amber sm">' + m.icon + " " + esc(m.label) + '</span>' : "";
    }).join("");
  }

  /* ---------------- image picking (profile photos, gallery) ---------------- */
  function pickImage(cb, maxSize) {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.addEventListener("change", () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => resize(fr.result, maxSize || 460, cb);
      fr.readAsDataURL(f);
    });
    inp.click();
  }
  function resize(dataUrl, max, cb) {
    const img = new Image();
    img.onload = function () {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      try { cb(c.toDataURL("image/jpeg", 0.78)); }
      catch (e) { cb(dataUrl); }
    };
    img.onerror = () => cb(dataUrl);
    img.src = dataUrl;
  }

  function download(name, text, mime) {
    const a = document.createElement("a");
    a.href = "data:" + (mime || "text/plain;charset=utf-8") + "," + encodeURIComponent(text);
    a.download = name;
    a.click();
  }
  /** save a stored file (photo, PDF, note) straight from its data URL */
  function downloadSrc(name, src) {
    const a = document.createElement("a");
    a.href = src; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  /* ---------------- in-app file viewer ----------------
     PDFs, images and videos open inside Rooh in a full-screen
     overlay, so nobody has to leave the app to read or watch.
     A Download button is always available in the bar. */
  function mimeOf(src) {
    const s = String(src || "").toLowerCase();
    const d = /^data:([^;,]+)/.exec(s);
    if (d) return d[1];
    if (/\.(jpe?g)$/.test(s)) return "image/jpeg";
    if (/\.png$/.test(s)) return "image/png";
    if (/\.gif$/.test(s)) return "image/gif";
    if (/\.webp$/.test(s)) return "image/webp";
    if (/\.svg$/.test(s)) return "image/svg+xml";
    if (/\.pdf$/.test(s)) return "application/pdf";
    if (/\.mp4$/.test(s)) return "video/mp4";
    if (/\.mov$/.test(s)) return "video/quicktime";
    if (/\.webm$/.test(s)) return "video/webm";
    return "";
  }
  function isDataUrl(v) { return typeof v === "string" && v.indexOf("data:") === 0; }
  function dataUrlToBlobUrl(src) {
    try {
      const m = /^data:([^;,]+)?((?:;[^,]*)?),(.*)$/s.exec(String(src || ""));
      if (!m) return src;
      const mime = m[1] || "application/octet-stream";
      const meta = m[2] || "";
      const raw = m[3] || "";
      let bytes;
      if (meta.indexOf(";base64") >= 0) {
        const bin = atob(raw);
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      } else {
        bytes = new TextEncoder().encode(decodeURIComponent(raw));
      }
      return URL.createObjectURL(new Blob([bytes], { type: mime }));
    } catch (e) { return src; }
  }
  function viewFile(item) {
    const src = (item && item.src) || "";
    if (!src) { toast("No file is attached to this entry.", "err"); return null; }
    const name = (item && (item.downloadName || item.name)) || "file";
    const mime = mimeOf(src);
    const ext = String((item && item.ext) || "").toUpperCase();
    const isPdf = mime === "application/pdf" || ext === "PDF";
    const isImg = !isPdf && mime.indexOf("image/") === 0;
    const isVid = !isPdf && !isImg && (mime.indexOf("video/") === 0 || (item && item.kind === "video"));
    const root = document.createElement("div");
    root.className = "reader";
    root.innerHTML =
      '<div class="reader-bar">' +
      '<button class="btn btn-sm btn-ghost" id="rdBack">&#8592; Back</button>' +
      '<div class="reader-title">' + esc(name) + '</div>' +
      '<button class="btn btn-sm btn-primary" id="rdDl">&#11015; Download</button>' +
      '</div>' +
      '<div class="reader-body" id="rdBody"></div>';
    const body = root.querySelector("#rdBody");
    root.querySelector("#rdBack").addEventListener("click", () => {
      if (root._url) URL.revokeObjectURL(root._url);
      root.remove();
    });
    root.querySelector("#rdDl").addEventListener("click", () => downloadSrc(name, src));
    document.body.appendChild(root);
    if (isImg) {
      body.innerHTML = '<div class="reader-media"><img src="' + esc(src) + '" alt=""></div>';
    } else if (isVid) {
      body.innerHTML = '<div class="reader-media"><video src="' + esc(src) + '" controls playsinline></video></div>';
    } else if (isPdf) {
      const target = isDataUrl(src) ? dataUrlToBlobUrl(src) : src;
      if (target !== src) root._url = target;
      body.innerHTML = '<iframe class="reader-frame" src="' + esc(target) + '" title="' + esc(name) + '"></iframe>';
      body.insertAdjacentHTML("beforeend",
        '<div class="reader-hint">If the document does not open above, press Download to read it outside the app.</div>');
    } else {
      body.innerHTML = '<div class="reader-note"><div class="nm">' + esc(name) + '</div>' +
        '<p class="muted">This file type cannot be previewed inside Rooh.</p>' +
        '<button class="btn btn-primary" id="rdDl2">&#11015; Download and open in its app</button></div>';
      body.querySelector("#rdDl2").addEventListener("click", () => downloadSrc(name, src));
    }
    return root;
  }
  /** one click, everything: the roster plus every uploaded file */
  function downloadAll(extra) {
    const files = (extra || []).concat(Rooh.util.allFiles());
    if (!files.length) { toast("There is nothing to download yet.", "err"); return 0; }
    toast("Saving " + files.length + " file" + (files.length === 1 ? "" : "s") + "…", "ok");
    files.forEach((f, i) => setTimeout(() => {
      if (f.text != null) download(f.name, f.text, f.mime);
      else downloadSrc(f.name, f.src);
      if (i === files.length - 1) setTimeout(() => toast("All " + files.length + " files saved", "ok"), 400);
    }, i * 350));
    return files.length;
  }
  /** Adds “＋ Add a new …” behaviour to a batch or diocese dropdown, so
      the Uploader can create one without leaving the form. */
  function wireAddOption(sel, kind) {
    if (!sel) return;
    const isB = kind === "batch";
    const isN = kind === "batchname";
    const word = isB ? "batch" : isN ? "batch name" : "diocese";
    const store = () => (isB ? Rooh.batches : isN ? Rooh.batchNames : Rooh.dioceses);
    const rebuild = (pick) => {
      const list = isB ? Rooh.config.BATCHES : isN ? Rooh.config.BATCHNAMES : Rooh.config.DIOCESES;
      sel.innerHTML = ((isB || isN) ? '<option value="">—</option>' : "") +
        list.map(v => '<option>' + esc(v) + '</option>').join("") +
        (isB ? '<option value="' + Rooh.config.ALUMNI + '">' + Rooh.config.ALUMNI + ' (passed out)</option>' : "") +
        '<option value="__new">＋ Add a new ' + word + '…</option>';
      if (pick) sel.value = pick;
    };
    sel.addEventListener("focus", () => { sel.dataset.prev = sel.value; });
    sel.addEventListener("change", () => {
      if (sel.value !== "__new") return;
      const prev = sel.dataset.prev || "";
      const name = window.prompt("Name of the new " + word);
      if (!name) { sel.value = prev; return; }
      try {
        store().add(name);
        rebuild(String(name).trim());
        toast((isB ? "Batch" : isN ? "Batch name" : "Diocese") + " added — it now shows on every profile", "ok");
      } catch (e) { toast(e.message, "err"); sel.value = prev; }
    });
  }

  /** birthday shown with the year and the age when we know it */
  function fmtBirth(u) {
    if (!u) return "—";
    const md = fmtMD(u.birthday);
    const y = Rooh.util.yearOf(u.birthDate);
    if (!y) return md;
    const age = Rooh.util.ageOf(u);
    return md + " " + y + (age == null ? "" : " · " + age + " yrs");
  }

  /* ---------------- app chrome ---------------- */
  function topbar() {
    const el = document.getElementById("topbar");
    const s = auth.session();
    if (!s) { el.innerHTML = ""; el.style.display = "none"; return; }
    el.style.display = "";
    const u = auth.user();
    const role = auth.effectiveRole();
    const unread = u ? notifs.unread(u.id).length : 0;
    const isPub = auth.isPublic();
    const h = (location.hash || "#/").replace(/^#\/?/, "").split("/").filter(Boolean)[0] || "dashboard";
    const ROOTS = ["dashboard", "public", "board", ""];
    const showBack = ROOTS.indexOf(h) < 0;
    el.innerHTML =
      '<div class="tb-left">' +
      (showBack ? '<button class="icon-btn tb-back" data-act="goback" title="Back">←</button>' : "") +
      '<div class="tb-logo" data-nav="#/' + (isPub ? "public" : "dashboard") + '"><img src="assets/logo.png" alt="Rooh"></div>' +
      '<div class="tb-title"><h1>Rooh</h1>' +
      '<div class="sub">' + esc(isPub ? "Public View" : auth.roleById(role).label + " · " + (u ? u.name.split(" ")[0] : "")) + '</div></div>' +
      '</div>' +
      '<div class="tb-right">' +
      ((u && u.role === "admin") ? '<button class="icon-btn" data-act="roleSwitch" title="View as another role">👁️</button>' : "") +
      '<button class="icon-btn" data-act="theme" title="Switch theme">' + (document.documentElement.dataset.theme === "light" ? "🌙" : "☀️") + '</button>' +
      (isPub ? "" :
        '<button class="icon-btn" data-nav="#/notifications" title="Notifications">🔔' +
        (unread ? '<span class="badge-dot">' + (unread > 9 ? "9+" : unread) + '</span>' : "") + '</button>') +
      (isPub ? '<button class="btn btn-sm btn-primary" data-act="logout">Sign in</button>' :
        '<button class="icon-btn" data-act="menu" title="Menu">☰</button>') +
      '</div>';
  }

  function previewBanner() {
    const el = document.getElementById("previewBanner");
    const r = auth.previewing();
    if (!r) { el.innerHTML = ""; return; }
    el.innerHTML = '<div class="preview-banner">👁️ Previewing as <b>' + esc(auth.roleById(r).label) + '</b>' +
      '<button class="btn btn-sm" data-act="endPreview">Exit</button></div>';
  }

  function tabbar(items, active) {
    const el = document.getElementById("tabbar");
    if (!items || !items.length) { el.innerHTML = ""; el.style.display = "none"; return; }
    el.style.display = "";
    el.innerHTML = items.map(i =>
      '<button class="tab-btn ' + (i.id === active ? "active" : "") + '" data-nav="' + esc(i.hash) + '">' +
      '<span class="ic">' + i.icon + '</span><span>' + esc(i.label) + '</span></button>').join("");
  }

  Rooh.ui = {
    esc, initials, toast, modal, closeModal, confirmBox, sheet, closeSheet,
    fmtDate, fmtDateLong, fmtTime, fmtMD, isToday, relTime, MONTHS, DOW,
    avatar, empty, sect, back, pwField, wirePw, roleChip, mgmtChips, fmtBirth, wireAddOption,
    pickImage, download, downloadSrc, downloadAll, viewFile, mimeOf, isDataUrl,
    topbar, tabbar, previewBanner
  };
})();
