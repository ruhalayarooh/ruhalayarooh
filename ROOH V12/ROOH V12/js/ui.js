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

  /* ---------------- sanctuary chime (Web Audio API) ---------------- */
  function playChime() {
    try {
      if (localStorage.getItem("rooh_sound_enabled") === "false") return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      // Gentle harmonic chime (C5 & E5) with soft bell envelope
      [523.25, 659.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        gain.gain.setValueAtTime(0.0001, now + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.03, now + i * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.00001, now + i * 0.08 + 0.85);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.9);
      });
    } catch (_) {}
  }

  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(msg, type) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.className = "toast show " + (type || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = "toast " + (type || ""); }, 2800);
    if (type === "ok") {
      Motion.haptic(18);
      playChime();
    }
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
  /* ---------------- icon library (lightweight, accessible SVGs) ---------------- */
  const ICONS = {
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>',
    bell: '<svg class="ic-bell" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    calendar: '<svg class="ic-cal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>',
    dove: '<svg class="ic-dove" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a8 8 0 0 0-8 8c0 5 8 12 8 12s8-7 8-12a8 8 0 0 0-8-8zm0 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/></svg>',
    cross: '<svg class="ic-cross" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 8h10"/></svg>',
    chat: '<svg class="ic-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
    duty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>',
    directory: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m4.52 11.64c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.24-.75-.67-1.25-1.49-1.4-1.74-.14-.25-.02-.39.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.43.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.07-.11-.23-.17-.48-.3"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/></svg>',
    website: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" x2="22" y1="12" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    sparkle: '<svg class="ic-sparkle" viewBox="0 0 24 24" fill="currentColor"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3z"/></svg>'
  };

  function icon(name, cls) {
    const raw = ICONS[name] || ICONS.dove;
    if (!cls) return raw;
    return raw.replace("<svg", '<svg class="' + esc(cls) + '"');
  }

  function animIcon(name, cls) {
    if (Rooh.icons && Rooh.icons.animIcon) return Rooh.icons.animIcon(name, cls);
    return icon(name, cls);
  }

  function wordOfGod(cls) {
    const verse = (Rooh.t ? Rooh.t("word.verse") : "") ||
      "Whatever your task, put yourselves into it, as done for the Lord and not for your Masters.";
    const ref = (Rooh.t ? Rooh.t("word.ref") : "") || "Colossians 3:23";
    return '<div class="word-of-god ' + (cls || "") + '" data-reveal>' +
      '<div class="wog-kicker">' + animIcon("scripture", "sm") + ' <span>Word of God</span></div>' +
      '<blockquote class="wog-text">“' + esc(verse) + '”</blockquote>' +
      '<div class="wog-ref">— ' + esc(ref) + '</div>' +
      '</div>';
  }

  function resolveLibraryUrl() {
    const saved = (Rooh.texts && Rooh.texts.saved) ? Rooh.texts.saved()["seminary.libraryUrl"] : "";
    const fromCfg = (window.ROOH_CONFIG && window.ROOH_CONFIG.LIBRARY_URL) || "";
    const fromText = Rooh.t ? Rooh.t("seminary.libraryUrl") : "";
    const raw = String(saved || fromCfg || fromText || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    return "https://" + raw;
  }

  function libraryCard(opts) {
    const o = opts || {};
    const url = resolveLibraryUrl();
    const title = (Rooh.t ? Rooh.t("seminary.libraryTitle") : "") || "Seminary Library";
    const desc = (Rooh.t ? Rooh.t("seminary.libraryDesc") : "") ||
      "Access the Ruhalaya Major Seminary library portal, digital catalogue, e-books and research resources.";
    const canEdit = !o.public && auth && auth.can && auth.can("settings.manage");

    return '<section class="glass card-lg lib-portal-card' + (o.cls ? " " + o.cls : "") + '" data-reveal>' +
      '<div class="lib-portal-lottie" data-lottie="book" data-lottie-speed="0.5"></div>' +
      '<div class="lib-portal-inner">' +
      '<div class="row-between">' +
      '<div class="kicker">' + animIcon("library", "sm") + ' <span>Ruhalaya Library</span></div>' +
      '<span class="pill sm ' + (url ? "green" : "amber") + '">' + (url ? "Online Portal" : "Link Ready") + '</span>' +
      '</div>' +
      '<h3 class="lib-portal-title">' + esc(title) + '</h3>' +
      '<p class="muted lib-portal-desc">' + esc(desc) + '</p>' +
      '<div class="lib-portal-actions">' +
      (url
        ? '<a class="btn btn-primary" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
          animIcon("external", "sm") + ' <span>Open Seminary Library</span></a>'
        : '<div class="lib-portal-placeholder">' +
          '<span class="tiny muted">Library website link can be added anytime in <b>config.js</b> or <b>Admin Console → Content</b>.</span>' +
          '</div>') +
      (canEdit ? '<button class="btn btn-sm" type="button" data-lib-edit="1">' +
        animIcon("ttmanage", "sm") + ' <span>' + (url ? "Edit Library Link" : "Add Library Link") + '</span></button>' : "") +
      (!o.public && !o.hideNotes ? '<button class="btn btn-sm" type="button" data-nav="#/notes">' +
        animIcon("notes", "sm") + ' <span>Class Notes</span></button>' : "") +
      '</div></div></section>';
  }

  function wireLibrary(root) {
    (root || document).querySelectorAll("[data-lib-edit]").forEach(btn => {
      if (btn.dataset.libWired === "1") return;
      btn.dataset.libWired = "1";
      btn.addEventListener("click", () => {
        const cur = resolveLibraryUrl();
        modal({
          title: "Seminary Library Website",
          subtitle: "Link shown across all dashboards",
          okText: "Save Library Link",
          body: '<div class="stack">' +
            '<div class="field"><label class="lbl">Library Website URL</label>' +
            '<input class="input" id="libUrlInp" value="' + esc(cur) + '" placeholder="https://library.ruhalaya.org" autocapitalize="none"></div>' +
            '<p class="hint">Everyone logged in (and guests) will see a one-tap button to open the seminary library website.</p>' +
            '</div>',
          onOk: () => {
            const val = (document.getElementById("libUrlInp").value || "").trim();
            if (val && !/^https?:\/\//i.test(val)) {
              toast("Please enter a valid URL starting with http:// or https://", "err");
              return;
            }
            if (Rooh.texts && Rooh.texts.set) Rooh.texts.set("seminary.libraryUrl", val);
            if (Rooh.audit && auth.user && auth.user()) {
              Rooh.audit.log(auth.user().name, val ? "Updated Seminary Library URL" : "Cleared Seminary Library URL");
            }
            closeModal();
            toast(val ? "Seminary Library link saved" : "Library link cleared", "ok");
            if (Rooh.route) Rooh.route();
          }
        });
      });
    });
  }

  function resolveSeminaryVideo() {
    const saved = (Rooh.settings && Rooh.settings.get) ? (Rooh.settings.get().aboutVideo || "") : "";
    const cfgUrl = (window.ROOH_CONFIG && window.ROOH_CONFIG.SEMINARY_VIDEO_URL) || "";
    return String(saved || cfgUrl || "assets/ruhalaya-drone-2025.mp4").trim();
  }

  function seminaryVideoCard(opts) {
    const o = opts || {};
    const src = resolveSeminaryVideo();
    const title = (Rooh.t ? Rooh.t("seminary.videoTitle") : "") || "Ruhalaya Campus — Aerial View 2025";
    const canEdit = !o.public && auth && !auth.isPublic() &&
      (auth.can("settings.manage") || auth.can("gallery.upload"));
    return '<figure class="about-video-card glass' + (o.cls ? " " + o.cls : "") + '" data-reveal>' +
      '<div class="about-video-head">' +
      '<div class="kicker">' + animIcon("video", "sm") + ' <span>Seminary Film</span></div>' +
      '<div class="about-video-actions">' +
      '<span class="pill sm gold">Drone View 2025</span>' +
      (canEdit ? '<button class="btn btn-sm" type="button" data-vid-edit="1">✏️ Edit Video</button>' : "") +
      '<button class="btn btn-sm btn-ghost" type="button" data-vid-fs="1">⛶ Theatre</button>' +
      '</div></div>' +
      '<div class="about-video-frame">' +
      '<div class="about-video-poster" aria-hidden="true">' +
      '<img src="assets/logo.png" alt="" loading="eager">' +
      '<span class="about-video-loading">Buffering campus film…</span>' +
      '</div>' +
      '<video class="about-video-player" src="' + esc(src) + '" controls autoplay muted loop playsinline preload="auto"></video>' +
      '</div>' +
      '<figcaption class="about-video-cap">' +
      '<div class="about-video-title">' + esc(title) + '</div>' +
      '<div class="tiny muted">Ruhalaya Major Seminary · Ujjain</div>' +
      '</figcaption></figure>';
  }

  function editSeminaryVideoModal() {
    if (!auth || !(auth.can("settings.manage") || auth.can("gallery.upload"))) {
      toast("Only the Administrator or Media Uploader can edit the seminary video.", "err");
      return;
    }
    const st = (Rooh.settings && Rooh.settings.get) ? Rooh.settings.get() : {};
    const curUrl = st.aboutVideo || "";
    const curTitle = (Rooh.t ? Rooh.t("seminary.videoTitle") : "") || "Ruhalaya Campus — Aerial View 2025";
    const hasCloud = !!(Rooh.store && Rooh.store.remote && Rooh.files && Rooh.files.upload);

    modal({
      title: "Edit Seminary Video",
      subtitle: "Shown always in About Seminary",
      okText: "Save Video",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Video Title</label>' +
        '<input class="input" id="svTitle" value="' + esc(curTitle) + '" placeholder="e.g. Ruhalaya Campus — Aerial View 2025"></div>' +
        '<div class="field"><label class="lbl">Video URL (Cloudflare R2 or assets path)</label>' +
        '<input class="input" id="svUrl" value="' + esc(curUrl) + '" placeholder="https://pub-....r2.dev/seminary/ruhalaya-drone-2025.mp4" autocapitalize="none"></div>' +
        '<button class="btn" type="button" id="svPick">' +
        (hasCloud ? "📤 Upload video file to Cloudflare R2" : "📤 Choose a video file") + '</button>' +
        '<div class="hint" id="svStatus">' +
        (curUrl ? "Custom video is currently active." : "Leave URL blank to use the default video from config.js / assets.") +
        '</div>' +
        (curUrl ? '<button class="btn btn-sm btn-ghost" type="button" id="svReset">↺ Restore default seminary video</button>' : "") +
        '</div>',
      onMount: (r) => {
        const urlInp = r.querySelector("#svUrl");
        const statusEl = r.querySelector("#svStatus");
        const pickBtn = r.querySelector("#svPick");
        const rstBtn = r.querySelector("#svReset");

        if (rstBtn) {
          rstBtn.addEventListener("click", () => {
            urlInp.value = "";
            statusEl.textContent = "Cleared — press Save Video to restore the default seminary video.";
          });
        }

        pickBtn.addEventListener("click", () => {
          const inp = document.createElement("input");
          inp.type = "file";
          inp.accept = "video/mp4,video/webm,video/quicktime,video/*";
          inp.addEventListener("change", async () => {
            const f = inp.files && inp.files[0];
            if (!f) return;
            if (hasCloud) {
              pickBtn.disabled = true;
              statusEl.textContent = "Uploading " + f.name + " (" + (f.size / 1048576).toFixed(1) + " MB) to Cloudflare R2…";
              try {
                const up = await Rooh.files.upload(f, { folder: "seminary", name: "seminary-video" });
                urlInp.value = up.url;
                statusEl.textContent = "Uploaded to Cloudflare R2. Press Save Video to publish.";
                toast("Video uploaded to R2", "ok");
              } catch (err) {
                statusEl.textContent = "Upload failed: " + (err.message || err);
                toast(err.message || "Video upload failed", "err");
              } finally {
                pickBtn.disabled = false;
              }
            } else {
              if (f.size > 4 * 1024 * 1024) {
                toast("In local mode, upload the video to Cloudflare R2 and paste its URL above.", "err");
                statusEl.textContent = "File is over 4 MB — upload it to Cloudflare R2 and paste the public URL above.";
                return;
              }
              const fr = new FileReader();
              fr.onload = () => {
                urlInp.value = fr.result;
                statusEl.textContent = "Video loaded (" + f.name + "). Press Save Video to apply.";
              };
              fr.readAsDataURL(f);
            }
          });
          inp.click();
        });
      },
      onOk: () => {
        const nextUrl = (document.getElementById("svUrl").value || "").trim();
        const nextTitle = (document.getElementById("svTitle").value || "").trim();
        if (nextUrl && !/^https?:\/\//i.test(nextUrl) && !/^assets\//i.test(nextUrl) && !/^data:video\//i.test(nextUrl)) {
          toast("Video URL must start with https://, http://, or assets/.", "err");
          return;
        }
        if (Rooh.settings && Rooh.settings.save) Rooh.settings.save({ aboutVideo: nextUrl });
        if (Rooh.texts && Rooh.texts.set) Rooh.texts.set("seminary.videoTitle", nextTitle);
        if (Rooh.audit && auth.user && auth.user()) {
          Rooh.audit.log(auth.user().name, nextUrl ? "Updated the About Seminary video" : "Restored the default About Seminary video");
        }
        closeModal();
        toast("Seminary video saved", "ok");
        if (Rooh.route) Rooh.route();
      }
    });
  }

  function wireVideoCards(root) {
    (root || document).querySelectorAll(".about-video-frame video").forEach(vid => {
      if (vid.dataset.vidStateWired === "1") return;
      vid.dataset.vidStateWired = "1";
      const frame = vid.closest(".about-video-frame");
      const ready = () => {
        if (!frame) return;
        frame.classList.add("is-ready");
        frame.classList.remove("is-buffering");
      };
      const wait = () => { if (frame) frame.classList.add("is-buffering"); };
      vid.addEventListener("loadeddata", ready);
      vid.addEventListener("canplay", ready);
      vid.addEventListener("playing", ready);
      vid.addEventListener("waiting", wait);
      if (vid.readyState >= 2) ready();
    });
    (root || document).querySelectorAll("[data-vid-fs]").forEach(btn => {
      if (btn.dataset.vidWired === "1") return;
      btn.dataset.vidWired = "1";
      btn.addEventListener("click", () => {
        const card = btn.closest(".about-video-card");
        const vid = card ? card.querySelector("video") : null;
        const src = vid ? vid.getAttribute("src") : resolveSeminaryVideo();
        const title = (Rooh.t ? Rooh.t("seminary.videoTitle") : "") || "Ruhalaya Campus — Aerial View 2025";
        viewFile({ src, name: title, downloadName: "Drone Video-Ruhalaya 2025.mp4", kind: "video", ext: "MP4" });
      });
    });
    (root || document).querySelectorAll("[data-vid-edit]").forEach(btn => {
      if (btn.dataset.vidEditWired === "1") return;
      btn.dataset.vidEditWired = "1";
      btn.addEventListener("click", () => editSeminaryVideoModal());
    });
  }

  /* ---------------- Display Board Media / Wishes / Ideas ---------------- */
  function canEditBoardMedia() {
    return !!(auth && !auth.isPublic() && (auth.can("gallery.upload") || auth.can("settings.manage") || auth.can("roles.manage")));
  }

  function boardMediaModal(existing, onDone) {
    if (!canEditBoardMedia()) {
      toast("Only the Administrator or Media Uploader can publish to the Display Board.", "err");
      return;
    }
    const ex = existing && existing.id ? existing : null;
    const me = auth.user();
    const hasCloud = !!(Rooh.store && Rooh.store.remote && Rooh.files && Rooh.files.upload);
    const kinds = [
      ["wish", "Wish / Greeting"],
      ["idea", "Idea / Thought"],
      ["image", "Photo / Poster"],
      ["gif", "Animated GIF"],
      ["video", "Short Video"]
    ];
    const tones = [
      ["gold", "Gold"],
      ["sky", "Sky Blue"],
      ["sage", "Emerald"],
      ["rose", "Rose"]
    ];

    modal({
      title: ex ? "Edit Display Board Item" : "Publish to Display Board",
      subtitle: "Images, GIFs, short videos, wishes & ideas",
      okText: ex ? "Save Changes" : "Publish to Board",
      body: '<div class="stack">' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Type</label><select class="input" id="bmKind">' +
        kinds.map(k => '<option value="' + k[0] + '" ' + (ex && ex.kind === k[0] ? "selected" : "") + '>' + k[1] + '</option>').join("") +
        '</select></div>' +
        '<div class="field"><label class="lbl">Accent Theme</label><select class="input" id="bmTone">' +
        tones.map(t => '<option value="' + t[0] + '" ' + (ex && ex.tone === t[0] ? "selected" : "") + '>' + t[1] + '</option>').join("") +
        '</select></div></div>' +
        '<div class="field"><label class="lbl">Title / Heading</label>' +
        '<input class="input" id="bmTitle" value="' + esc(ex ? ex.title || "" : "") + '" placeholder="e.g. Happy Feast Day! or Morning Reflection"></div>' +
        '<div class="field"><label class="lbl">Wish, Idea or Caption</label>' +
        '<textarea class="input" id="bmMsg" placeholder="Write a wish, announcement, quote or idea to display on the common board…">' + esc(ex ? ex.message || "" : "") + '</textarea></div>' +
        '<div class="field"><label class="lbl">Media (Image, GIF or Short Video)</label>' +
        '<input class="input" id="bmUrl" value="' + esc(ex ? ex.src || "" : "") + '" placeholder="Upload from device below or paste media URL" autocapitalize="none"></div>' +
        '<div class="row-actions">' +
        '<button class="btn f1" type="button" id="bmPick">📤 Choose Image / GIF / Short Video</button>' +
        (ex && ex.src ? '<button class="btn btn-sm btn-ghost" type="button" id="bmClrMedia">Clear media</button>' : "") +
        '</div>' +
        '<div class="hint" id="bmStatus">' + (ex && ex.src ? "Media attached (" + esc(ex.kind || "media") + ")." : "Supports JPG, PNG, WebP, animated GIFs, and MP4/WebM short videos from your device.") + '</div>' +
        '<div class="grid grid-2">' +
        '<label class="check"><input type="checkbox" id="bmPin" ' + (ex && ex.pinned ? "checked" : "") + '><span>📌 Pin first</span></label>' +
        '<label class="check"><input type="checkbox" id="bmActive" ' + (!ex || ex.active !== false ? "checked" : "") + '><span>👁️ Visible on board</span></label>' +
        '</div></div>',
      onMount: (r) => {
        r._mediaMeta = ex ? { srcMime: ex.srcMime || "", ext: ex.ext || "" } : {};
        const urlInp = r.querySelector("#bmUrl");
        const kindSel = r.querySelector("#bmKind");
        const statusEl = r.querySelector("#bmStatus");
        const pickBtn = r.querySelector("#bmPick");
        const clrBtn = r.querySelector("#bmClrMedia");
        if (clrBtn) {
          clrBtn.addEventListener("click", () => {
            urlInp.value = "";
            r._mediaMeta = {};
            statusEl.textContent = "Media cleared.";
          });
        }
        pickBtn.addEventListener("click", () => {
          const inp = document.createElement("input");
          inp.type = "file";
          inp.accept = "image/*,.gif,video/mp4,video/webm,video/quicktime,video/*";
          inp.addEventListener("change", async () => {
            const f = inp.files && inp.files[0];
            if (!f) return;
            const mime = (f.type || "").toLowerCase();
            const ext = (f.name.split(".").pop() || "").toLowerCase();
            const isVid = mime.indexOf("video/") === 0 || /^(mp4|webm|mov|m4v)$/.test(ext);
            const isGif = mime === "image/gif" || ext === "gif";
            kindSel.value = isVid ? "video" : isGif ? "gif" : "image";
            r._mediaMeta = { srcMime: mime, ext: ext.toUpperCase() };

            if (hasCloud) {
              pickBtn.disabled = true;
              statusEl.textContent = "Uploading " + f.name + " (" + (f.size / 1048576).toFixed(2) + " MB)…";
              try {
                const up = await Rooh.files.upload(f, { folder: "board", name: isVid ? "board-vid" : isGif ? "board-gif" : "board-img" });
                urlInp.value = up.url;
                r._mediaMeta = { srcMime: up.mime || mime, ext: ext.toUpperCase() };
                statusEl.textContent = "Uploaded to Cloudflare R2! Press Publish to save.";
                toast("Media uploaded", "ok");
              } catch (err) {
                statusEl.textContent = "Upload failed: " + (err.message || err);
                toast(err.message || "Upload failed", "err");
              } finally {
                pickBtn.disabled = false;
              }
            } else {
              if ((isVid || isGif) && f.size > 4.5 * 1024 * 1024) {
                toast("In local mode, choose a clip/GIF under 4.5 MB or paste a URL.", "err");
                statusEl.textContent = "File exceeds 4.5 MB local storage limit — choose a shorter file or paste a URL.";
                return;
              }
              if (!isVid && !isGif) {
                const fr = new FileReader();
                fr.onload = () => resize(fr.result, 1280, (small) => {
                  urlInp.value = small;
                  statusEl.textContent = "Photo ready (" + f.name + ").";
                });
                fr.readAsDataURL(f);
              } else {
                const fr = new FileReader();
                fr.onload = () => {
                  urlInp.value = fr.result;
                  statusEl.textContent = (isGif ? "Animated GIF" : "Short video") + " ready (" + f.name + ").";
                };
                fr.readAsDataURL(f);
              }
            }
          });
          inp.click();
        });
      },
      onOk: (r) => {
        const title = (document.getElementById("bmTitle").value || "").trim();
        const message = (document.getElementById("bmMsg").value || "").trim();
        const src = (document.getElementById("bmUrl").value || "").trim();
        const kind = document.getElementById("bmKind").value;
        const tone = document.getElementById("bmTone").value;
        const pinned = document.getElementById("bmPin").checked;
        const active = document.getElementById("bmActive").checked;

        if (!title && !message && !src) {
          toast("Add a title, message, or media file.", "err");
          return;
        }
        const meta = (r && r._mediaMeta) || {};
        const patch = {
          kind, tone, title, message, src,
          srcMime: meta.srcMime || "",
          ext: meta.ext || "",
          pinned, active,
          by: (ex && ex.by) || (me ? me.name : "Media Team")
        };
        if (ex) Rooh.boardMedia.update(ex.id, patch);
        else Rooh.boardMedia.add(patch);
        if (Rooh.audit && me) {
          Rooh.audit.log(me.name, (ex ? "Updated" : "Published") + " Display Board item: " + (title || kind));
        }
        closeModal();
        toast(ex ? "Display Board item updated" : "Published to Display Board", "ok");
        if (onDone) onDone();
        else if (Rooh.route) Rooh.route();
      }
    });
  }

  function boardMediaManagerModal(onDone) {
    if (!canEditBoardMedia()) return;
    const list = Rooh.boardMedia ? Rooh.boardMedia.all() : [];
    modal({
      title: "Display Board Showcase",
      subtitle: list.length + " item" + (list.length === 1 ? "" : "s") + " (images, GIFs, videos, wishes & ideas)",
      actions: false,
      body: '<div class="stack">' +
        '<div class="row-actions">' +
        '<button class="btn btn-primary f1" type="button" id="bmAddNew">＋ Add Image / GIF / Video / Wish</button>' +
        '<button class="btn btn-ghost" type="button" data-close="1">Close</button>' +
        '</div>' +
        '<div class="list" style="max-height:54dvh;overflow:auto">' +
        (list.length ? list.map(b =>
          '<div class="row"><div class="row-main">' +
          '<div class="ext">' + esc((b.kind || "POST").toUpperCase().slice(0, 4)) + '</div>' +
          '<div style="min-width:0"><div class="nm">' + esc(b.title || b.message || "Media item") + '</div>' +
          '<div class="meta">' + (b.pinned ? "📌 Pinned · " : "") + (b.active !== false ? "Visible" : "Hidden") + ' · ' + esc(b.by || "") + '</div></div></div>' +
          '<div class="row-actions">' +
          '<button class="btn btn-sm" type="button" data-bmed="' + b.id + '">Edit</button>' +
          '<button class="btn btn-sm btn-danger" type="button" data-bmdel="' + b.id + '">✕</button>' +
          '</div></div>').join("")
          : empty("📺", "No Display Board posts yet", "Upload a photo, animated GIF, short video, wish, or idea.")) +
        '</div></div>',
      onMount: (r) => {
        r.querySelector("#bmAddNew").addEventListener("click", () => {
          closeModal();
          boardMediaModal(null, () => { if (onDone) onDone(); else if (Rooh.route) Rooh.route(); });
        });
        r.querySelectorAll("[data-bmed]").forEach(btn => btn.addEventListener("click", () => {
          const item = Rooh.boardMedia.byId(btn.dataset.bmed);
          closeModal();
          if (item) boardMediaModal(item, () => { if (onDone) onDone(); else if (Rooh.route) Rooh.route(); });
        }));
        r.querySelectorAll("[data-bmdel]").forEach(btn => btn.addEventListener("click", async () => {
          const id = btn.dataset.bmdel;
          if (!await confirmBox({ message: "Remove this item from the Display Board?" })) return;
          Rooh.boardMedia.remove(id);
          toast("Removed from Display Board", "ok");
          closeModal();
          if (onDone) onDone();
          else if (Rooh.route) Rooh.route();
        }));
      }
    });
  }

  function back(label, hash) {
    return '<button class="btn btn-sm btn-ghost" data-nav="' + esc(hash) + '" style="margin-bottom:12px">← ' + esc(label) + '</button>';
  }
  function pwField(id, label, ph) {
    return '<div class="field"><label class="lbl" for="' + id + '">' + esc(label) + '</label>' +
      '<div class="pw-wrap"><input class="input" type="password" id="' + id + '" placeholder="' + esc(ph || "") + '" autocomplete="current-password">' +
      '<button class="pw-toggle" type="button" data-pw="' + id + '" aria-label="Toggle password visibility">' + icon("eye", "pw-ic-eye") + '</button></div></div>';
  }
  function wirePw(root) {
    (root || document).querySelectorAll("[data-pw]").forEach(b => {
      b.addEventListener("click", () => {
        const i = document.getElementById(b.dataset.pw);
        if (!i) return;
        const isPw = i.type === "password";
        i.type = isPw ? "text" : "password";
        b.innerHTML = icon(isPw ? "eyeOff" : "eye", isPw ? "pw-ic-off" : "pw-ic-eye");
        b.setAttribute("aria-label", isPw ? "Hide password" : "Show password");
        Motion.haptic(10);
      });
    });
  }

  /* ---------------- toggle switch helper ---------------- */
  function toggleSwitch(id, checked, label, extraAttrs) {
    return '<label class="switch-row" for="' + esc(id) + '">' +
      (label ? '<span class="switch-lbl">' + esc(label) + '</span>' : "") +
      '<span class="switch">' +
      '<input type="checkbox" id="' + esc(id) + '" ' + (checked ? "checked" : "") + ' ' + (extraAttrs || "") + '>' +
      '<span class="switch-slider"></span></span></label>';
  }

  /* ---------------- social media links renderer ---------------- */
  function socialBar(cls) {
    const list = (Rooh.social && Rooh.social.active) ? Rooh.social.active() : [];
    if (!list.length) return "";
    return '<div class="social-bar ' + (cls || "") + '" role="navigation" aria-label="Seminary Social Channels">' +
      list.map(s => {
        const p = (s.platform || "website").toLowerCase();
        const ic = ICONS[p] || ICONS.website;
        const safeUrl = String(s.url || "").replace(/[<>"']/g, "");
        if (!/^https?:\/\//i.test(safeUrl)) return "";
        return '<a class="social-icon-btn soc-' + p + '" href="' + esc(safeUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(s.label || p) + '" title="' + esc(s.label || p) + '">' +
          ic + '</a>';
      }).join("") +
      '</div>';
  }

  /* ---------------- authentic spiritual loading view ---------------- */
  function loader(context, msg) {
    const titles = {
      initial: "Ruhalaya Major Seminary",
      auth: "Verifying Authentication",
      login: "Entering Sanctuary",
      data: "Opening House Records"
    };
    const subs = {
      initial: "The Spirit of the Lord fills the whole world",
      auth: "Validating your credentials and role permissions...",
      login: "Signing you into Rooh...",
      data: "Retrieving timetable, duties and seminary updates..."
    };
    const title = titles[context] || "Rooh";
    const sub = msg || subs[context] || "One Spirit · One House";
    return '<div class="rooh-loader-wrap" role="status" aria-live="polite">' +
      '<div class="rooh-loader-core">' +
      '<div class="rooh-glow-aura"></div>' +
      '<div class="rooh-ring-outer"></div>' +
      '<div class="rooh-ring-inner"></div>' +
      '<div class="rooh-emblem"><img src="assets/logo.png" alt="Rooh" class="rooh-logo-pulse"></div>' +
      '</div>' +
      '<div class="rooh-loader-title">' + esc(title) + '</div>' +
      '<div class="rooh-loader-msg">' + esc(sub) + '</div>' +
      '<div class="rooh-dots"><span></span><span></span><span></span></div>' +
      '</div>';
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
      (showBack ? '<button class="icon-btn tb-back" data-act="goback" title="Back" aria-label="Back">' + animIcon("back") + '</button>' : "") +
      '<div class="tb-logo" data-nav="#/' + (isPub ? "public" : "dashboard") + '"><img src="assets/logo.png" alt="Rooh"></div>' +
      '<div class="tb-title"><h1>Rooh</h1>' +
      '<div class="sub">' + esc(isPub ? "Public View" : auth.roleById(role).label + " · " + (u ? u.name.split(" ")[0] : "")) + '</div></div>' +
      '</div>' +
      '<div class="tb-right">' +
      ((u && u.role === "admin") ? '<button class="icon-btn" data-act="roleSwitch" title="View as another role" aria-label="View as another role">' + animIcon("eye") + '</button>' : "") +
      '<button class="icon-btn" data-act="theme" title="Switch theme" aria-label="Switch theme">' + animIcon(document.documentElement.dataset.theme === "light" ? "moon" : "sun") + '</button>' +
      (isPub ? "" :
        '<button class="icon-btn" data-nav="#/notifications" title="Notifications" aria-label="Notifications">' + animIcon("bell", unread ? "ringing" : "") +
        (unread ? '<span class="badge-dot">' + (unread > 9 ? "9+" : unread) + '</span>' : "") + '</button>') +
      (isPub ? '<button class="btn btn-sm btn-primary" data-act="logout">Sign in</button>' :
        '<button class="icon-btn" data-act="menu" title="Menu" aria-label="Menu">' + animIcon("menu") + '</button>') +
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
    topbar, tabbar, previewBanner,
    icon, animIcon, svg: ICONS, toggleSwitch, socialBar, loader, playChime,
    wordOfGod, libraryCard, wireLibrary, seminaryVideoCard, wireVideoCards, editSeminaryVideoModal,
    canEditBoardMedia, boardMediaModal, boardMediaManagerModal
  };
})();
