/* ============================================================
   Rooh — The other modules
   Notices, Events (Calendar), Library, Vehicles, Admin, Public
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, notices, events, albums, photos, prayers, library, docs, vehicles, bookings, chronicle, notifs, audit, ui, util, config } = Rooh;

  /* ============================================================
     CALENDAR
     ============================================================ */
  let calMonth = new Date().getMonth(), calYear = new Date().getFullYear();
  let calSel = util.todayStr();

  Rooh.views.calendar = function () {
    const isM = auth.can("calendar.manage");
    Rooh.live(false);

    const evs = events.all();
    const map = {};
    evs.forEach(e => { if (!map[e.date]) map[e.date] = []; map[e.date].push(e); });

    /* month grid */
    const fDate = new Date(calYear, calMonth, 1);
    const lDate = new Date(calYear, calMonth + 1, 0);
    const cells = [];
    const prevDays = fDate.getDay();
    for (let i = 0; i < prevDays; i++) cells.push("");
    for (let d = 1; d <= lDate.getDate(); d++) {
      const ts = calYear + "-" + util.pad(calMonth + 1) + "-" + util.pad(d);
      cells.push(ts);
    }
    const tail = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < tail; i++) cells.push("");

    const monLbl = ui.MONTHS[calMonth] + " " + calYear;
    const dayList = (map[calSel] || []).sort((a, b) => a.time.localeCompare(b.time));

    Rooh.render(
      '<div class="cal-head" data-reveal>' +
      '<button class="icon-btn" id="cPrev">←</button>' +
      '<h2 style="font-family:var(--font-display);font-size:24px;font-weight:700">' + monLbl + '</h2>' +
      '<button class="icon-btn" id="cNext">→</button></div>' +

      '<div class="cal-grid" data-reveal>' +
      ui.DOW.map(d => '<div class="cal-dow">' + d + '</div>').join("") +
      cells.map((ts, i) => {
        if (!ts) return '<div class="cal-cell blank"></div>';
        const d = parseInt(ts.slice(-2), 10);
        const has = map[ts];
        const dot = has ? '<div class="cal-dots"><i></i></div>' : "";
        return '<div class="cal-cell ' + (ts === util.todayStr() ? "today" : "") + (ts === calSel ? " sel" : "") + '" data-ts="' + ts + '">' + d + dot + '</div>';
      }).join("") +
      '</div>' +

      (isM ? '<div class="row-between mt-20" data-reveal><div class="sect-title"><span class="bar"></span>' + ui.fmtDateLong(calSel) + '</div>' +
        '<button class="btn btn-sm btn-primary" id="cAdd">＋ Add event</button></div>'
        : ui.sect(ui.fmtDateLong(calSel))) +
      '<div class="stack' + (!isM ? ' mt-14' : "") + '" id="cList">' +
      (dayList.map((e, i) => '<div class="row hover-lift" data-reveal="left" style="--i:' + i + '">' +
        '<div class="row-main"><div class="avatar" style="font-size:18px">' + (e.category === "Feast" ? "🎉" : e.category === "Liturgy" ? "🕯️" : "📅") + '</div>' +
        '<div style="min-width:0"><div class="nm">' + ui.esc(e.title) + '</div>' +
        '<div class="meta">' + ui.fmtTime(e.time) + ' · ' + ui.esc(e.place) + '</div></div></div>' +
        '<div class="row-actions">' +
        '<a class="btn btn-sm" target="_blank" rel="noopener" title="Add to Google Calendar" href="' +
        Rooh.gcal.link({ title: e.title, date: e.date, start: e.time, minutes: 60, place: e.place, details: e.category || "" }) + '">📅</a>' +
        (isM ? '<button class="btn btn-sm" data-edit="' + e.id + '">Edit</button>' : "") +
        '</div>' +
        '</div>').join("") || ui.empty("📅", "No events scheduled")) +
      '</div>' +
      '<button class="btn btn-block mt-14" id="cGoogle">📅 Google Calendar</button>' +

      '<div class="sect-title mt-20" data-reveal><span class="bar"></span>Upcoming highlights</div>' +
      '<div class="stack mt-14" id="cHl">' +
      events.upcoming(15).filter(e => e.date > calSel && (e.category === "Feast" || e.category === "Liturgy")).slice(0, 4)
        .map((e, i) => '<div class="row" data-reveal="zoom" style="--i:' + i + '"><div class="row-main">' +
          '<div class="avatar">✨</div><div style="min-width:0"><div class="nm">' + ui.esc(e.title) + '</div>' +
          '<div class="meta">' + ui.fmtDate(e.date) + ' · ' + ui.esc(e.category) + '</div></div></div></div>').join("") +
      '</div>'
    );

    /* ---------- Google Calendar ---------- */
    document.getElementById("cGoogle").addEventListener("click", () => {
      const saved = Rooh.gcal.saved();
      const canSet = auth.can("settings.manage") || auth.can("calendar.manage");
      ui.sheet(
        '<div class="kicker">Google Calendar</div>' +
        '<h3 style="font-family:var(--font-display);font-size:22px;margin-top:4px">Keep the seminary calendar with you</h3>' +
        '<div class="stack mt-14">' +
        '<button class="btn btn-primary btn-block" id="gcAll">\u2b07\ufe0f Save the whole calendar (.ics)</button>' +
        '<p class="hint">Open the saved file and Google Calendar, Apple Calendar or Outlook will import every event in one go.</p>' +
        (saved ? '<a class="btn btn-block" target="_blank" rel="noopener" href="' + ui.esc(saved) + '">🔗 Open the seminary Google Calendar</a>' : "") +
        (canSet ? '<div class="field"><label class="lbl">Seminary Google Calendar address</label>' +
          '<input class="input" id="gcUrl" placeholder="https://calendar.google.com/\u2026" value="' + ui.esc(saved) + '"></div>' +
          '<button class="btn btn-block" id="gcSave">Save the address</button>' +
          '<p class="hint">Paste the share link of the seminary\u2019s Google Calendar. Everyone then gets a one-tap button to open it.</p>' : "") +
        '</div>',
        (root) => {
          root.querySelector("#gcAll").addEventListener("click", () => {
            const list = events.all().map(e => ({
              id: e.id, title: e.title, date: e.date, start: e.time, minutes: 60,
              place: e.place, details: e.category || ""
            }));
            if (!list.length) { ui.toast("There are no events yet.", "err"); return; }
            ui.download("rooh-calendar.ics", Rooh.gcal.ics(list, "Rooh \u2014 " + config.SEMINARY.name), "text/calendar;charset=utf-8");
            ui.toast(list.length + " events saved \u2014 open the file to import them", "ok");
          });
          const sv = root.querySelector("#gcSave");
          if (sv) sv.addEventListener("click", () => {
            Rooh.gcal.save(root.querySelector("#gcUrl").value);
            ui.closeSheet(); ui.toast("Saved", "ok"); Rooh.route();
          });
        });
    });

    document.getElementById("cPrev").addEventListener("click", () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } Rooh.route(); });
    document.getElementById("cNext").addEventListener("click", () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } Rooh.route(); });
    document.querySelectorAll(".cal-cell[data-ts]").forEach(c => c.addEventListener("click", () => { calSel = c.dataset.ts; Rooh.route(); }));
    if (isM) {
      document.getElementById("cAdd").addEventListener("click", () => editEvent(null));
      document.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => editEvent(events.byId(b.dataset.edit))));
    }
  };

  function editEvent(ex) {
    ui.modal({
      title: ex ? "Edit event" : "Add event",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Event title *</label><input class="input" id="eTitle" value="' + ui.esc(ex ? ex.title : "") + '"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Date *</label><input type="date" class="input" id="eDate" value="' + (ex ? ex.date : calSel) + '"></div>' +
        '<div class="field"><label class="lbl">Time *</label><input type="time" class="input" id="eTime" value="' + (ex ? ex.time : "09:00") + '"></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Place / venue</label><input class="input" id="ePlace" value="' + ui.esc(ex ? ex.place : "") + '"></div>' +
        '<div class="field"><label class="lbl">Category</label><select class="input" id="eCat">' +
        ["Liturgy", "Academic", "Spiritual", "Cultural", "Sports", "Feast", "Meeting"].map(c =>
          '<option ' + (ex && ex.category === c ? "selected" : "") + '>' + c + '</option>').join("") +
        '</select></div>' +
        '<div class="field"><label class="lbl">Description</label><textarea class="input" id="eDesc">' + ui.esc(ex ? ex.desc : "") + '</textarea></div>' +
        (ex ? '<button class="btn btn-danger btn-block mt-8" id="eDel">Delete event</button>' : "") +
        '</div>',
      onMount: (root) => {
        if (ex) document.getElementById("eDel").addEventListener("click", () => { events.remove(ex.id); ui.closeModal(); Rooh.route(); ui.toast("Deleted", "ok"); });
      },
      onOk: () => {
        const t = document.getElementById("eTitle").value.trim(), d = document.getElementById("eDate").value;
        if (!t || !d) { ui.toast("Title and date required", "err"); return; }
        const p = {
          title: t, date: d, time: document.getElementById("eTime").value,
          place: document.getElementById("ePlace").value.trim(), category: document.getElementById("eCat").value,
          desc: document.getElementById("eDesc").value.trim()
        };
        if (!ex) p.by = auth.user().name;
        ex ? events.update(ex.id, p) : events.add(p);
        ui.closeModal();
        ui.toast(ex ? "Saved" : "Added", "ok");
        Rooh.route();
      }
    });
  }


  /* ============================================================
     GALLERY / UPLOAD
     ============================================================ */
  function albumDate(a) {
    return String((a && a.date) || "").slice(0, 10);
  }
  const GAL_MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  /* gallery media helpers: photos, videos and external links can live in
     one album. Videos arrive as a data:video URL or a Cloudflare R2
     address that ends in .mp4/.mov/.webm. */
  function isVideo(p) {
    return !!(p && (p.kind === "video" ||
      String(p.srcMime || "").indexOf("video/") === 0 ||
      /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(String(p.src || "")) ||
      /^data:video\//i.test(String(p.src || ""))));
  }
  function isImage(p) {
    return !!(p && p.src && !isVideo(p) &&
      (String(p.srcMime || "").indexOf("image/") === 0 ||
        /^data:image\//i.test(String(p.src || "")) ||
        /\.(jpe?g|png|gif|webp|svg|avif)(\?|#|$)/i.test(String(p.src || ""))));
  }
  function mediaCountLabel(ps) {
    const v = (ps || []).filter(isVideo).length;
    const i = (ps || []).length - v;
    let s = "";
    if (i) s += i + (i === 1 ? " photo" : " photos");
    if (v) s += (s ? " · " : "") + v + (v === 1 ? " video" : " videos");
    return s || "no media yet";
  }
  function mediaFileName(p, idx) {
    const base = String((p && p.title) || "").trim();
    const name = (base && base !== "Photo") ? base : "media-" + (idx + 1);
    let ext = String((p && p.ext) || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!ext) {
      const mimeMap = {
        "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
        "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "application/pdf": "pdf"
      };
      ext = mimeMap[String((p && p.srcMime) || "").toLowerCase()] || "";
    }
    return ext ? name + "." + ext : name;
  }

  Rooh.views.gallery = function (params) {
    const p0 = params && params[0];
    if (p0 && albums.byId(p0)) return albumView(p0);
    Rooh.live(false);
    const canM = auth.can("gallery.upload");
    const year = p0 && /^\d{4}$/.test(p0) ? p0 : null;
    const month = year && params[1] && /^\d{2}$/.test(params[1]) ? params[1] : null;
    const day = month && params[2] && /^\d{2}$/.test(params[2]) ? params[2] : null;
    const allAlbums = albums.all().slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    function cards(list, empty) {
      return '<div class="album-grid mt-20">' +
        (list.map((a, i) => {
          const ps = photos.inAlbum(a.id);
          const cover = ps.find(isImage) || ps.find(p => !isVideo(p));
          const cv = cover ? cover.src : "";
          return '<div class="album spark" data-nav="#/gallery/' + a.id + '" data-reveal="zoom" data-tilt style="--i:' + (i % 12) + '">' +
            (cv ? '<img src="' + cv + '" loading="lazy" alt="Cover">' : '<div style="position:absolute;inset:0;background:var(--glass-2)"></div>') +
            '<div class="cap"><div class="t">' + ui.esc(a.title) + '</div><div class="s">' + mediaCountLabel(ps) + ' · ' + ui.fmtDate(a.date) + '</div></div></div>';
        }).join("") || ui.empty("🖼️", empty)) + '</div>';
    }

    if (year && month && day) {
      const date = year + "-" + month + "-" + day;
      const list = allAlbums.filter(a => albumDate(a) === date);
      Rooh.render(
        ui.back(GAL_MONTHS[+month - 1] + " " + year, "#/gallery/" + year + "/" + month) +
        '<section class="hero" data-reveal><div class="kicker">Gallery</div><h2>' + ui.fmtDateLong(date) + '</h2>' +
        '<p class="greet-sub">' + list.length + ' album' + (list.length === 1 ? "" : "s") + ' this day.</p></section>' +
        (canM ? '<button class="btn btn-primary mt-14" data-nav="#/upload/album">＋ Create album</button>' : "") +
        cards(list, "No albums on this day"));
      return;
    }
    if (year && month) {
      const list = allAlbums.filter(a => albumDate(a).slice(0, 7) === year + "-" + month);
      const days = {};
      list.forEach(a => { const d = albumDate(a); if (d) (days[d] = days[d] || []).push(a); });
      Rooh.render(
        ui.back(year, "#/gallery/" + year) +
        '<section class="hero" data-reveal><div class="kicker">' + year + '</div><h2>' + GAL_MONTHS[+month - 1] + '</h2>' +
        '<p class="greet-sub">Tap a day to open its albums.</p></section>' +
        '<div class="ym-grid mt-20">' +
        (Object.keys(days).sort().reverse().map((d, i) =>
          '<button class="ym-card spark" data-nav="#/gallery/' + d.replace(/-/g, "/") + '" data-reveal="zoom" style="--i:' + i + '">' +
          '<div class="ym-n">' + d.slice(8, 10) + '</div><div class="ym-l">' + days[d].length + ' album' + (days[d].length === 1 ? "" : "s") + '</div></button>'
        ).join("") || ui.empty("📷", "No albums this month")) + '</div>');
      return;
    }
    if (year) {
      const list = allAlbums.filter(a => albumDate(a).slice(0, 4) === year);
      const months = {};
      list.forEach(a => { const m = albumDate(a).slice(5, 7); if (m) (months[m] = months[m] || []).push(a); });
      Rooh.render(
        ui.back("Gallery", "#/gallery") +
        '<section class="hero" data-reveal><div class="kicker">Gallery</div><h2>' + year + '</h2>' +
        '<p class="greet-sub">Tap a month.</p></section>' +
        '<div class="ym-grid mt-20">' +
        Object.keys(months).sort().reverse().map((m, i) =>
          '<button class="ym-card spark" data-nav="#/gallery/' + year + '/' + m + '" data-reveal="zoom" style="--i:' + i + '">' +
          '<div class="ym-n">' + GAL_MONTHS[+m - 1].slice(0, 3) + '</div><div class="ym-l">' + months[m].length + ' albums</div></button>'
        ).join("") + '</div>');
      return;
    }

    const years = {};
    allAlbums.forEach(a => { const y = albumDate(a).slice(0, 4); if (y) (years[y] = years[y] || []).push(a); });
    const ys = Object.keys(years).sort().reverse();
    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="dove" data-lottie-speed="0.6"></div>' +
      '<div class="kicker">Gallery</div><h2>Seminary Life</h2>' +
      '<p class="greet-sub">' + allAlbums.length + ' albums — open a year, then a month, then the day.</p></section>' +
      (canM ? '<button class="btn btn-primary mt-20" data-nav="#/upload/album">＋ Create album</button>' : "") +
      '<div class="ym-grid mt-20">' +
      (ys.map((y, i) => '<button class="ym-card spark" data-nav="#/gallery/' + y + '" data-reveal="zoom" data-tilt style="--i:' + i + '">' +
        '<div class="ym-n">' + y + '</div><div class="ym-l">' + years[y].length + ' albums</div></button>').join("") ||
        ui.empty("🖼️", "No albums yet", "The media team will upload photos here.")) +
      '</div>');
  };

  function albumView(id) {
    const a = albums.byId(id);
    if (!a) { Rooh.render(ui.back("Gallery", "#/gallery") + ui.empty("❓", "Album not found")); return; }
    const canM = auth.can("gallery.upload");
    const ps = photos.inAlbum(a.id);
    Rooh.live(false);

    Rooh.render(
      ui.back("Gallery", "#/gallery") +
      '<div class="row-between" data-reveal>' +
      '<div style="min-width:0"><div class="kicker">' + ui.fmtDateLong(a.date) + ' · ' + mediaCountLabel(ps) + '</div>' +
      '<h2 style="font-family:var(--font-display);font-size:26px;font-weight:700;margin-top:2px">' + ui.esc(a.title) + '</h2></div>' +
      (canM ? '<div class="row-actions"><button class="btn btn-sm btn-primary" id="gUp">＋ Add photos</button>' +
        '<button class="btn btn-sm" id="aEd">Edit album</button></div>' : "") +
      '</div>' +
      (a.desc ? '<p class="muted mt-8" data-reveal>' + ui.esc(a.desc) + '</p>' : "") +
      '<div class="photo-grid mt-20" id="phGrid">' +
      (ps.map((p, i) => '<div class="ph" data-pid="' + p.id + '" data-reveal="zoom" style="--i:' + (i % 16) + '">' +
        (isVideo(p) ? '<div class="ph-v">&#9654;</div><div class="ph-tag">VIDEO</div>'
          : '<img src="' + p.src + '" loading="lazy" alt="">') +
        '</div>').join("") || ui.empty("📸", "No photos yet")) +
      '</div>');

    document.querySelectorAll(".ph[data-pid]").forEach(el => el.addEventListener("click", () => {
      const idx = ps.findIndex(x => x.id === el.dataset.pid);
      if (idx >= 0) openLightbox(ps, idx);
    }));

    /* quick actions under the album title: add a video, add a link to
       outside files (Drive, etc.), or download every photo and video */
    const grid = document.getElementById("phGrid");
    if (grid && (canM || ps.length)) {
      const bar = document.createElement("div");
      bar.className = "chips";
      bar.style.marginTop = "14px";
      bar.innerHTML =
        (canM ? '<button class="btn btn-sm" id="gVid">+ Add video</button>' +
          '<button class="btn btn-sm" id="gLink">+ Add link</button>' +
          '<button class="btn btn-sm" id="gBoard">📺 Board media / wishes</button>' : "") +
        (ps.length ? '<button class="btn btn-sm btn-ghost" id="gDl">&#11015; Download all media</button>' : "");
      grid.parentNode.insertBefore(bar, grid);
    }
    const links = (a.links || []).filter(l => l && l.name && l.url);
    if (links.length && grid) {
      const sec = document.createElement("div");
      sec.style.marginTop = "24px";
      sec.innerHTML = '<div class="kicker">Links &amp; more files</div><div class="stack mt-8">' +
        links.map((l, i) => linkRowHTML(a, l, i)).join("") + '</div>';
      grid.parentNode.insertBefore(sec, grid.nextSibling);
    }
    document.querySelectorAll("[data-ledit]").forEach(b => b.addEventListener("click", () => {
      const l = (a.links || []).find(x => x.id === b.dataset.ledit);
      if (l) linkModal(a, l);
    }));
    document.querySelectorAll("[data-lopen]").forEach(b => b.addEventListener("click", () => {
      const l = (a.links || [])[Number(b.dataset.lopen) || 0];
      if (l && l.url) window.open(l.url, "_blank", "noopener");
    }));
    document.querySelectorAll("[data-ldel]").forEach(b => b.addEventListener("click", async () => {
      const l = (a.links || []).find(x => x.id === b.dataset.ldel);
      if (!l || !await ui.confirmBox({ message: "Remove this link from the album?" })) return;
      albums.update(a.id, { links: (a.links || []).filter(x => x.id !== l.id) });
      audit.log(auth.user().name, "Removed a link from " + a.title);
      ui.toast("Link removed", "ok");
      Rooh.route();
    }));
    const vidB = document.getElementById("gVid");
    if (vidB) vidB.addEventListener("click", () => pickAlbumVideo(a));
    const linkB = document.getElementById("gLink");
    if (linkB) linkB.addEventListener("click", () => linkModal(a, null));
    const brdB = document.getElementById("gBoard");
    if (brdB) brdB.addEventListener("click", () => ui.boardMediaModal(null));
    const dlB = document.getElementById("gDl");
    if (dlB) dlB.addEventListener("click", () => {
      const items = photos.inAlbum(a.id);
      if (!items.length) { ui.toast("Nothing to download yet.", "err"); return; }
      ui.toast("Saving " + items.length + " media file" + (items.length === 1 ? "" : "s") + "...", "ok");
      items.forEach((p, i) => setTimeout(() => {
        ui.downloadSrc(mediaFileName(p, i), p.src);
        if (i === items.length - 1) setTimeout(() => ui.toast("All media saved", "ok"), 400);
      }, i * 400));
    });

    if (!canM) return;
    document.getElementById("gUp").addEventListener("click", () => {
      ui.pickImage((src) => {
        const rec = photos.add({ albumId: a.id, src, title: "Photo", date: util.todayStr(), createdAt: Date.now() });
        Rooh.audit.log(auth.user().name, "Uploaded a photo to " + a.title);
        ui.toast("Photo uploaded (tap photo to also send to Display Board)", "ok");
        Rooh.route();
      }, 1080);
    });
    document.getElementById("aEd").addEventListener("click", () => {
      ui.modal({
        title: "Edit Album",
        body: '<div class="stack"><div class="field"><label class="lbl">Title</label><input class="input" id="aT" value="' + ui.esc(a.title) + '"></div>' +
          '<div class="field"><label class="lbl">Date</label><input type="date" class="input" id="aD" value="' + a.date + '"></div>' +
          '<button class="btn btn-danger btn-block mt-8" id="aDel">Delete album</button></div>',
        onMount: (r) => r.querySelector("#aDel").addEventListener("click", async () => {
          if (!await ui.confirmBox({ message: "Delete this album, its photos, videos and links?" })) return;
          albums.remove(a.id); ui.closeModal(); Rooh.nav("#/gallery");
        }),
        onOk: () => {
          albums.update(a.id, { title: document.getElementById("aT").value, date: document.getElementById("aD").value });
          ui.closeModal(); Rooh.route();
        }
      });
    });
  }

  function openLightbox(ps, start) {
    let cur = start;
    const root = document.createElement("div");
    root.className = "lightbox";
    function draw() {
      const p = ps[cur];
      const onBoard = Rooh.boardMedia && Rooh.boardMedia.hasGalleryRef(p.id);
      root.innerHTML = '<button class="icon-btn lb-x" id="lbX" style="border:none">✕</button>' +
        (cur > 0 ? '<button class="icon-btn lb-nav prev" id="lbP" style="border:none">‹</button>' : "") +
        (cur < ps.length - 1 ? '<button class="icon-btn lb-nav next" id="lbN" style="border:none">›</button>' : "") +
        (isVideo(p) ? '<video src="' + p.src + '" controls playsinline></video>'
          : '<img src="' + p.src + '">') +
        '<div class="lb-actions">' +
        '<button class="btn btn-sm btn-primary" id="lbDl">&#11015; Download</button>' +
        (auth.can("gallery.upload") ? '<button class="btn btn-sm ' + (onBoard ? "btn-primary" : "") + '" id="lbBoard">' + (onBoard ? "📺 On Display Board ✓" : "📺 Send to Display Board") + '</button>' +
          '<button class="btn btn-sm btn-danger" id="lbDel">Delete</button>' : "") +
        '</div>' +
        '<div class="lb-cap">' + ui.esc(p.title) + (p.caption ? " · " + ui.esc(p.caption) : "") + '</div>';

      root.querySelector("#lbX").addEventListener("click", () => root.remove());
      const pB = root.querySelector("#lbP"), nB = root.querySelector("#lbN"),
        db = root.querySelector("#lbDel"), dl = root.querySelector("#lbDl"),
        bb = root.querySelector("#lbBoard");
      if (pB) pB.addEventListener("click", () => { cur--; draw(); });
      if (nB) nB.addEventListener("click", () => { cur++; draw(); });
      if (dl) dl.addEventListener("click", () => ui.downloadSrc(mediaFileName(p, cur), p.src));
      if (bb) bb.addEventListener("click", () => {
        if (!Rooh.boardMedia) return;
        const res = Rooh.boardMedia.toggleFromGallery(p, auth.user() ? auth.user().name : "Media Team");
        ui.toast(res && res.added ? "Added to Display Board" : "Removed from Display Board", "ok");
        draw();
      });
      if (db) db.addEventListener("click", async () => {
        if (!await ui.confirmBox({ message: isVideo(p) ? "Delete this video?" : "Delete this photo?" })) return;
        photos.remove(p.id); root.remove(); Rooh.route();
      });
      Motion.swipe(root, { left: () => { if (cur < ps.length - 1) { cur++; draw(); } }, right: () => { if (cur > 0) { cur--; draw(); } }, down: () => root.remove() });
    }
    document.body.appendChild(root);
    draw();
  }

  /* ---------------- album links & video helpers ---------------- */
  function linkRowHTML(a, l, i) {
    const u = ui.esc(l.url || "#");
    const short = String(l.url || "").length > 58 ? String(l.url || "").slice(0, 58) + "..." : String(l.url || "");
    return '<div class="row file-row" data-reveal="left" style="--i:' + (i % 10) + '">' +
      '<div class="row-main"><div class="ext">LINK</div>' +
      '<div style="min-width:0"><div class="nm"><a class="link-name" href="' + u + '" target="_blank" rel="noopener">' +
      ui.esc(l.name) + '</a></div>' +
      '<div class="meta">' + ui.esc(short) + '</div></div></div>' +
      '<div class="row-actions">' +
      '<button class="btn btn-sm" data-lopen="' + i + '">Open</button>' +
      (auth.can("gallery.upload") ? '<button class="btn btn-sm" data-ledit="' + ui.esc(l.id) + '">Edit</button>' +
        '<button class="btn btn-sm btn-danger" data-ldel="' + ui.esc(l.id) + '">&#10005;</button>' : "") +
      '</div></div>';
  }

  function linkModal(a, link) {
    ui.modal({
      title: link ? "Edit link" : "Add a link",
      okText: link ? "Save link" : "Add link",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Name *</label><input class="input" id="lkN" value="' +
        ui.esc(link ? link.name : "") + '" placeholder="e.g. Feast day photos on Drive"></div>' +
        '<div class="field"><label class="lbl">Web address *</label><input class="input" id="lkU" value="' +
        ui.esc(link ? link.url : "") + '" placeholder="https://drive.google.com/folder/..."></div>' +
        '<p class="hint">Members tap the name to open the page in a new tab. Use this for extra photo folders, videos or documents that live outside Rooh.</p>' +
        '</div>',
      onOk: () => {
        const name = document.getElementById("lkN").value.trim();
        let url = document.getElementById("lkU").value.trim();
        if (!name || !url) { ui.toast("Name and web address are required.", "err"); return; }
        if (!/^https?:\/\//i.test(url)) url = "https://" + url;
        const links = (a.links || []).slice();
        if (link) {
          const i = links.findIndex(x => x.id === link.id);
          if (i >= 0) links[i] = { id: link.id, name: name, url: url };
        } else {
          links.push({ id: "lk" + Date.now().toString(36), name: name, url: url });
        }
        albums.update(a.id, { links: links });
        audit.log(auth.user().name, (link ? "Edited" : "Added") + " a link in " + a.title);
        ui.closeModal();
        ui.toast("Link saved", "ok");
        Rooh.route();
      }
    });
  }

  function pickAlbumVideo(a) {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "video/*";
    inp.addEventListener("change", async () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const base = (f.name || "video").replace(/\.[^.]+$/, "") || "video";
      const ext = (f.name.split(".").pop() || "mp4").toUpperCase().slice(0, 5);
      const hasCloud = !!(Rooh.store && Rooh.store.remote && Rooh.files && Rooh.files.upload);
      if (hasCloud) {
        ui.toast("Uploading video to Cloudflare R2…");
        try {
          const up = await Rooh.files.upload(f, { folder: "albums/" + a.id, name: base });
          photos.add({
            albumId: a.id, src: up.url, srcKey: up.key, srcMime: up.mime,
            title: base, ext: ext, size: (f.size / 1048576).toFixed(1) + " MB",
            kind: "video", date: util.todayStr(), createdAt: Date.now()
          });
          audit.log(auth.user().name, "Uploaded a video to " + a.title);
          ui.toast("Video added (tap video to send to Display Board)", "ok");
          Rooh.route();
        } catch (err) {
          ui.toast(err.message || "Video upload failed", "err");
        }
        return;
      }
      const fr = new FileReader();
      fr.onload = () => {
        photos.add({
          albumId: a.id, src: fr.result, title: base, ext: ext,
          size: Math.round(f.size / 1024) + " KB", kind: "video",
          date: util.todayStr(), createdAt: Date.now()
        });
        audit.log(auth.user().name, "Uploaded a video to " + a.title);
        ui.toast("Video added", "ok");
        Rooh.route();
      };
      fr.readAsDataURL(f);
    });
    inp.click();
  }

  /* ============================================================
     PRAYER
     ============================================================ */
  Rooh.views.prayer = function () {
    const list = prayers.ordered();
    const isM = auth.can("prayer.manage");
    Rooh.live(false);

    Rooh.render(
      '<div class="glass prayer-hero" data-reveal>' +
      '<div class="prayer-lottie" data-lottie="rings" data-lottie-speed="0.38"></div>' +
      '<div class="kicker">' + ui.animIcon("prayer", "sm") + ' <span>Horarium</span></div><div class="tm">Prayer Schedule</div>' +
      '</div>' +
      (isM ? '<div class="row-between mt-14" data-reveal><div class="sect-title"><span class="bar"></span>Liturgy</div>' +
        '<button class="btn btn-sm" id="prAdd">＋ Add</button></div>' : ui.sect("Liturgy")) +
      '<div class="stack' + (!isM ? ' mt-14' : "") + '">' +
      list.map((p, i) => {
        const hasFile = !!(p.src || (p.file && p.file.src));
        return '<div class="hour-row" data-reveal="left" style="--i:' + i + '">' +
          '<div class="tt">' + ui.fmtTime(p.time) + '</div>' +
          '<div style="min-width:0;flex:1"><div class="nm" style="font-weight:700">' + ui.esc(p.title) + '</div>' +
          '<div class="meta" style="font-size:11px;color:var(--text-faint);margin-top:1px">' + ui.esc(p.type) + (hasFile ? " · PDF attached" : "") + '</div></div>' +
          (hasFile ? '<button class="btn btn-sm btn-primary" data-open="' + p.id + '">Open</button>' +
            '<button class="btn btn-sm" data-pdl="' + p.id + '" title="Download">&#11015;</button>' : "") +
          (isM ? '<button class="icon-btn" data-edit="' + p.id + '" title="Edit">&#9999;&#65039;</button>' +
            '<button class="icon-btn" data-prdel="' + p.id + '" title="Delete">&#10005;</button>' : "") +
          '</div>';
      }).join("") +
      '</div>');

    document.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => {
      const pr = prayers.byId(b.dataset.open);
      if (pr) openPrayerFile(pr);
    }));
    document.querySelectorAll("[data-pdl]").forEach(b => b.addEventListener("click", () => {
      const pr = prayers.byId(b.dataset.pdl);
      const src = pr && ((pr.file && pr.file.src) || pr.src);
      if (src) ui.downloadSrc(prayerFileName(pr), src);
    }));

    if (!isM) return;
    document.getElementById("prAdd").addEventListener("click", () => prEdit(null));
    document.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => prEdit(prayers.byId(b.dataset.edit))));
    document.querySelectorAll("[data-prdel]").forEach(b => b.addEventListener("click", async () => {
      const pr = prayers.byId(b.dataset.prdel);
      if (!pr || !await ui.confirmBox({ message: "Delete this prayer entry?" })) return;
      prayers.remove(pr.id);
      ui.toast("Deleted", "ok");
      Rooh.route();
    }));
  };

  function prEdit(ex) {
    ui.modal({
      title: ex ? "Edit prayer" : "Add prayer",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Title *</label><input class="input" id="prT" value="' + ui.esc(ex ? ex.title : "") + '" placeholder="e.g. Morning Prayer of the Church"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Time</label><input type="time" class="input" id="prTm" value="' + (ex ? ex.time : "06:00") + '"></div>' +
        '<div class="field"><label class="lbl">Type</label><select class="input" id="prTy"><option>Office</option><option>Eucharist</option><option>Devotion</option></select></div>' +
        '</div>' +
        (ex && (ex.src || (ex.file && ex.file.src)) ? '<div class="field"><label class="lbl">Attached PDF</label>' +
          '<div class="row" style="padding:10px 12px"><div class="row-main"><div class="ext">PDF</div>' +
          '<div style="min-width:0"><div class="nm">' + ui.esc((ex.file && ex.file.name) || (ex.fileName || "attached file")) + '</div>' +
          '<div class="meta">' + ui.esc((ex.file && ex.file.size) || ex.size || "PDF file") + '</div></div></div>' +
          '<button class="btn btn-sm btn-danger" id="prFRemove">Remove</button></div></div>' : "") +
        '<div class="field"><label class="lbl">Prayer PDF (optional)</label>' +
        '<button class="btn" id="prFile">+ Attach PDF with the full prayer text</button>' +
        '<div class="hint" id="prFileName">' + (ex && (ex.file || ex.src) ? "A PDF is attached." : "No file chosen - the schedule entry works without one.") + '</div></div>' +
        (ex ? '<button class="btn btn-danger btn-block mt-8" id="prDel">Delete this entry</button>' : "") +
        '</div>',
      onMount: (r) => {
        if (ex) {
          r.querySelector("#prTy").value = ex.type;
          r.querySelector("#prDel").addEventListener("click", () => {
            prayers.remove(ex.id); ui.closeModal(); Rooh.route();
          });
          const rm = r.querySelector("#prFRemove");
          if (rm) rm.addEventListener("click", () => {
            r._removeFile = true;
            r.querySelector("#prFileName").textContent = "PDF will be removed when you press Save.";
          });
        }
        r.querySelector("#prFile").addEventListener("click", () => {
          const inp = document.createElement("input");
          inp.type = "file";
          inp.accept = "application/pdf,.pdf";
          inp.addEventListener("change", () => {
            const f = inp.files && inp.files[0];
            if (!f) return;
            const fr = new FileReader();
            fr.onload = () => {
              const name = f.name || "prayer.pdf";
              const ext = (name.split(".").pop() || "PDF").toUpperCase();
              r._file = { src: fr.result, ext: ext, size: Math.round(f.size / 1024) + " KB", name: name };
              r._removeFile = false;
              r.querySelector("#prFileName").textContent = "PDF ready to save: " + name;
            };
            fr.readAsDataURL(f);
          });
          inp.click();
        });
      },
      onOk: (r) => {
        const title = document.getElementById("prT").value.trim();
        if (!title) { ui.toast("A title is required.", "err"); return; }
        const p = {
          title: title,
          time: document.getElementById("prTm").value,
          type: document.getElementById("prTy").value
        };
        if (r && r._file) {
          p.src = r._file.src;
          p.fileName = r._file.name;
          p.ext = r._file.ext;
          p.size = r._file.size;
        } else if (r && r._removeFile) {
          p.src = ""; p.fileName = ""; p.ext = ""; p.size = "";
        }
        ex ? prayers.update(ex.id, p) : prayers.add(p);
        ui.closeModal();
        ui.toast("Saved", "ok");
        Rooh.route();
      }
    });
  }

  function openPrayerFile(pr) {
    const src = pr && ((pr.file && pr.file.src) || pr.src);
    if (!src) { ui.toast("No PDF is attached to this entry.", "err"); return; }
    ui.viewFile({ src: src, name: prayerFileName(pr), ext: (pr.file && pr.file.ext) || pr.ext || "PDF" });
  }

  function prayerFileName(pr) {
    const base = String((pr && pr.title) || "prayer").replace(/[\\/:*?"<>|]+/g, "-").trim().slice(0, 70) || "prayer";
    const ext = String((pr && ((pr.file && pr.file.ext) || pr.ext)) || "pdf").replace(/[^a-z0-9]/gi, "").toLowerCase();
    return base + "." + (ext || "pdf");
  }

  /* ============================================================
     PUBLIC / GUEST
     ============================================================ */
  Rooh.views.public = function () {
    const S = config.SEMINARY;
    const pin = notices.all().find(n => n.pinned && n.audience !== "brothers");
    const members = users.active().filter(u => ["father", "staff", "brother"].indexOf(u.role) >= 0);
    Rooh.render(
      '<div class="pub-hero live-hero">' +
      '<div class="live-stage" id="guestStage" aria-hidden="true">' +
      '<span class="ls-ring r1"></span><span class="ls-ring r2"></span><span class="ls-ring r3"></span><span class="ls-beam"></span></div>' +
      '<div style="position:relative;z-index:2">' +
      '<div class="logo"><img src="assets/logo.png" alt="Rooh"></div>' +
      '<h1>' + ui.esc(S.name.split(" ")[0]) + '</h1>' +
      '<div class="sub">' + ui.esc(Rooh.t("guest.sub")) + '</div>' +
      '<div class="live-clock" id="liveClock"><b>--:--</b><span></span></div>' +
      '<div class="live-verse in" id="liveVerse">The Spirit of the Lord fills the whole world.</div>' +
      ui.wordOfGod("wog-public") +
      '<div class="live-counts">' +
      [[members.length, "Members"], [config.BATCHES.length, "Batches"],
       [albums.all().length, "Albums"], [events.upcoming(99).length, "Programmes"]]
        .map(c => '<span><b data-count="' + c[0] + '">0</b>' + c[1] + '</span>').join("") +
      '</div>' +
      '</div>' +
      '<div class="scroll-cue">' + ui.esc(Rooh.t("guest.scroll")) + '<br>↓</div>' +
      '</div>' +

      '<div class="pub-sect" data-reveal><h2>' + ui.esc(Rooh.t("guest.community.title")) + '</h2>' +
      '<p class="muted mt-8" style="line-height:1.8">' + ui.esc(Rooh.t("guest.community.body")) + '</p>' +
      '<button class="btn btn-primary btn-block mt-14" data-nav="#/directory">' + ui.animIcon("directory", "sm") + ' <span>' + ui.esc(Rooh.t("guest.community.cta").replace(/^🕊️\s*/, "")) + '</span></button></div>' +

      '<div class="pub-sect" data-reveal><h2>' + ui.esc(Rooh.t("guest.about.title")) + '</h2>' +
      '<p class="muted mt-14" style="line-height:1.8;max-width:48ch;font-size:16px">' + ui.esc(S.motto) + '<br>' +
      ui.esc(Rooh.t("guest.about.body")) + ' ' + members.length + ' members live, study and pray here.</p>' +
      '<div class="mt-14">' + ui.seminaryVideoCard({ public: true }) + '</div>' +
      '<button class="btn mt-14" data-nav="#/about">' + ui.animIcon("about", "sm") + ' <span>Explore About Seminary</span></button>' +
      '</div>' +

      '<div class="pub-sect" data-reveal><h2>Seminary Library</h2>' +
      '<div class="mt-14">' + ui.libraryCard({ public: true }) + '</div>' +
      '</div>' +

      (pin ? '<div class="glass card-lg mt-20" data-reveal="left"><div class="kicker">📌 Announcement</div>' +
        '<h3 style="font-family:var(--font-display);font-size:22px;margin-top:6px">' + ui.esc(pin.title) + '</h3>' +
        '<p class="muted mt-8" style="line-height:1.7">' + ui.esc(pin.body) + '</p></div>' : "") +

      '<div class="pub-sect" data-reveal><h2>' + ui.esc(Rooh.t("guest.events.title")) + '</h2>' +
      '<div class="stack mt-14">' +
      chronicle.all().filter(c => c.public).slice(0, 4).map((c, i) =>
        '<div class="row" style="padding:16px" data-reveal="left" style="--i:' + i + '">' +
        '<div style="min-width:0"><div class="kicker" style="color:var(--text-faint)">' + ui.fmtDateLong(c.date) + '</div>' +
        '<div class="nm" style="font-family:var(--font-display);font-size:20px;margin-top:2px">' + ui.esc(c.title) + '</div>' +
        '<div class="muted mt-8" style="line-height:1.6">' + ui.esc(c.body) + '</div></div></div>').join("") +
      '</div></div>' +

      '<div class="pub-sect" data-reveal><h2>' + ui.esc(Rooh.t("guest.contact.title")) + '</h2>' +
      '<div class="grid grid-2 mt-14">' +
      '<div class="glass card"><div class="kicker">Email</div><div class="mt-8" style="font-weight:700">' + ui.esc(S.email) + '</div></div>' +
      '<div class="glass card"><div class="kicker">Phone</div><div class="mt-8" style="font-weight:700">' + ui.esc(S.phone) + '</div></div>' +
      '</div>' +
      (ui.socialBar ? '<div class="mt-14">' + ui.socialBar("guest-social-bar") + '</div>' : "") +
      '</div>' +
      '<div class="watermark-block" style="padding:60px 0 20px">' + ui.esc(Rooh.t("login.title")) + ' · ' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>'
    );
    /* the same live animation as the login screen */
    if (Rooh.startLive) Rooh.startLive(document.getElementById("guestStage"));
  };

})();
