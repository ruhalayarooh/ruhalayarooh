/* ============================================================
   Rooh — Notices · Documents · Library · Vehicles · Chronicle
          · My Profile · Upload Centre · Broadcast
   Every screen here is live: it reads and writes the real store,
   respects permissions, and animates on scroll.
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, duties, notices, events, albums, photos, prayers, library, docs,
    vehicles, bookings, chronicle, notifs, audit, ui, util, config } = Rooh;

  /* ============================================================
     NOTICES
     ============================================================ */
  Rooh.views.notices = function () {
    Rooh.live(false);
    const me = auth.user();
    const canPub = auth.can("notice.publish");
    const list = notices.all().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt);

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="spark" data-lottie-speed="0.5"></div>' +
      '<div class="kicker">' + ui.animIcon("notices", "sm") + ' <span>Notice Board</span></div><h2>Announcements</h2>' +
      '<p class="greet-sub">' + list.length + ' notices · ' + list.filter(n => n.pinned).length + ' pinned.</p></section>' +
      (canPub ? '<button class="btn btn-primary btn-block mt-14" id="nAdd">＋ Publish a notice</button>' : "") +
      '<div class="stack mt-20">' +
      (list.map((n, i) => {
        const read = (n.reads || []).indexOf(me.id) >= 0;
        return '<div class="glass card-lg" data-reveal="left" style="--i:' + (i % 10) + '">' +
          '<div class="row-between"><div class="kicker">' + (n.pinned ? "📌 Pinned · " : "") + ui.esc(n.by) + ' · ' + ui.relTime(n.createdAt) + '</div>' +
          (read ? '<span class="pill sm green">read</span>' : '<span class="pill sm amber">new</span>') + '</div>' +
          '<h3 style="font-family:var(--font-display);font-size:21px;margin-top:6px">' + ui.esc(n.title) + '</h3>' +
          '<p class="muted" style="margin-top:8px;line-height:1.75">' + ui.esc(n.body) + '</p>' +
          '<div class="chips mt-14"><span class="pill sm">' + ui.esc(n.audience === "brothers" ? "Brothers" : n.audience === "staff" ? "Staff" : "Whole seminary") + '</span>' +
          '<span class="pill sm">' + (n.reads || []).length + ' read</span></div>' +
          '<div class="row-actions mt-14">' +
          (read ? "" : '<button class="btn btn-sm" data-read="' + n.id + '">Mark read</button>') +
          (canPub ? '<button class="btn btn-sm" data-pin="' + n.id + '">' + (n.pinned ? "Unpin" : "Pin") + '</button>' +
            '<button class="btn btn-sm" data-ned="' + n.id + '">Edit</button>' +
            '<button class="btn btn-sm btn-danger" data-ndel="' + n.id + '">Delete</button>' : "") +
          '</div></div>';
      }).join("") || ui.empty("📢", "No notices yet")) +
      '</div>');

    document.querySelectorAll("[data-read]").forEach(b => b.addEventListener("click", () => {
      notices.markRead(b.dataset.read, me.id); ui.toast("Marked read", "ok"); Rooh.route();
    }));
    if (!canPub) return;
    document.getElementById("nAdd").addEventListener("click", () => noticeModal(null));
    document.querySelectorAll("[data-ned]").forEach(b => b.addEventListener("click", () => noticeModal(notices.byId(b.dataset.ned))));
    document.querySelectorAll("[data-pin]").forEach(b => b.addEventListener("click", () => {
      const n = notices.byId(b.dataset.pin);
      notices.update(n.id, { pinned: !n.pinned }); ui.toast(n.pinned ? "Unpinned" : "Pinned", "ok"); Rooh.route();
    }));
    document.querySelectorAll("[data-ndel]").forEach(b => b.addEventListener("click", async () => {
      if (!await ui.confirmBox({ message: "Delete this notice for everyone?" })) return;
      notices.remove(b.dataset.ndel); ui.toast("Deleted", "ok"); Rooh.route();
    }));
  };

  function noticeModal(ex) {
    const me = auth.user();
    ui.modal({
      title: ex ? "Edit notice" : "Publish a notice",
      okText: ex ? "Save" : "Publish",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Title *</label><input class="input" id="ntT" value="' + ui.esc(ex ? ex.title : "") + '"></div>' +
        '<div class="field"><label class="lbl">Notice *</label><textarea class="input" id="ntB" style="min-height:120px">' + ui.esc(ex ? ex.body : "") + '</textarea></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Audience</label><select class="input" id="ntA">' +
        [["all", "Whole seminary"], ["brothers", "Brothers only"], ["staff", "Staff only"]].map(a =>
          '<option value="' + a[0] + '" ' + (ex && ex.audience === a[0] ? "selected" : "") + '>' + a[1] + '</option>').join("") + '</select></div>' +
        '<label class="check" style="align-self:end"><input type="checkbox" id="ntP" ' + (ex && ex.pinned ? "checked" : "") + '><span>Pin to top</span></label>' +
        '</div>' +
        '<label class="check"><input type="checkbox" id="ntN" ' + (ex ? "" : "checked") + '><span>Also send a notification</span></label>' +
        '</div>',
      onOk: () => {
        const t = document.getElementById("ntT").value.trim(), b = document.getElementById("ntB").value.trim();
        if (!t || !b) { ui.toast("Title and text are required.", "err"); return; }
        const p = { title: t, body: b, audience: document.getElementById("ntA").value, pinned: document.getElementById("ntP").checked };
        const rec = ex ? notices.update(ex.id, p) : notices.add(Object.assign({ by: me.name, reads: [] }, p));
        if (document.getElementById("ntN").checked) {
          const pool = users.active().filter(u => u.role !== "viewer" && u.role !== "admin")
            .filter(u => p.audience === "all" || (p.audience === "brothers" ? u.role === "brother" : u.role === "staff"));
          notifs.send({ recipients: pool.map(u => u.id), title: "📢 " + t, message: b.slice(0, 140), by: me.name, via: "both", type: "notice" });
        }
        audit.log(me.name, (ex ? "Edited" : "Published") + " notice: " + t);
        ui.closeModal(); ui.toast(ex ? "Saved" : "Notice published", "ok"); Rooh.route();
      }
    });
  }

  /* ============================================================
     DOCUMENTS
     ============================================================ */
  Rooh.views.documents = function () {
    Rooh.live(false);
    const canUp = auth.can("docs.upload");
    const list = docs.all();
    const cats = Array.from(new Set(list.map(d => d.cat)));

    Rooh.render(
      '<section class="hero" data-reveal><div class="kicker">' + ui.animIcon("documents", "sm") + ' <span>Documents</span></div><h2>Files & Timetables</h2>' +
      '<p class="greet-sub">' + list.length + ' documents across ' + cats.length + ' categories.</p></section>' +
      (canUp ? '<button class="btn btn-primary btn-block mt-14" id="dcAdd">＋ Upload a document</button>' : "") +
      '<button class="btn btn-block mt-8" id="dcAll">⬇️ Download every file in Rooh (one click)</button>' +
      '<input class="input mt-14" id="dcQ" placeholder="🔍 Search documents">' +
      '<div class="stack mt-14" id="dcList"></div>');

    function draw() {
      const q = (document.getElementById("dcQ").value || "").toLowerCase();
      const host = document.getElementById("dcList");
      const rows = list.filter(d => !q || d.title.toLowerCase().includes(q) || d.cat.toLowerCase().includes(q));
      host.innerHTML = rows.length ? rows.map((d, i) =>
        '<div class="row file-row" data-reveal="left" style="--i:' + (i % 10) + '">' +
        '<div class="row-main"><div class="ext">' + ui.esc(d.ext) + '</div>' +
        '<div style="min-width:0"><div class="nm">' + ui.esc(d.title) + '</div>' +
        '<div class="meta">' + ui.esc(d.cat) + ' · ' + ui.esc(d.size || "") + ' · ' + ui.esc(d.by) + ' · ' + ui.fmtDate(d.date) + '</div></div></div>' +
        '<div class="row-actions">' +
        '<button class="btn btn-sm" data-open="' + d.id + '">Open</button>' +
        (d.src ? '<button class="btn btn-sm" data-ddl="' + d.id + '" title="Download">&#11015; Download</button>' : "") +
        (canUp ? '<button class="btn btn-sm" data-ded="' + d.id + '">Edit</button>' +
          '<button class="btn btn-sm btn-danger" data-ddel="' + d.id + '">&#10005;</button>' : "") +
        '</div></div>').join("")
        : ui.empty("📄", "No documents match");
      host.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => {
        const d = docs.byId(b.dataset.open);
        if (!d || !d.src) { ui.toast("This is a placeholder entry — upload the real file to open it.", "err"); return; }
        ui.viewFile({ src: d.src, name: d.title, ext: d.ext || "" });
      }));
      host.querySelectorAll("[data-ddl]").forEach(b => b.addEventListener("click", () => {
        const d = docs.byId(b.dataset.ddl);
        if (d && d.src) ui.downloadSrc(d.title, d.src);
      }));
      host.querySelectorAll("[data-ded]").forEach(b => b.addEventListener("click", () => {
        const d = docs.byId(b.dataset.ded);
        if (d) docModal(d);
      }));
      host.querySelectorAll("[data-ddel]").forEach(b => b.addEventListener("click", async () => {
        if (!await ui.confirmBox({ message: "Delete this document?" })) return;
        docs.remove(b.dataset.ddel); ui.toast("Deleted", "ok"); Rooh.route();
      }));
      Motion.mount(host);
    }
    document.getElementById("dcQ").addEventListener("input", draw);
    document.getElementById("dcAll").addEventListener("click", () => Rooh.downloadEverything());
    if (canUp) document.getElementById("dcAdd").addEventListener("click", docModal);
    draw();
  };

  function docModal(rawEx) {
    const ex = (rawEx && rawEx.id) ? rawEx : null;
    const me = auth.user();
    ui.modal({
      title: ex ? "Edit document" : "Upload a document", okText: ex ? "Save changes" : "Save document",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Title *</label><input class="input" id="dcT" value="' + ui.esc(ex ? ex.title : "") + '" placeholder="e.g. Semester Timetable"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Category</label><select class="input" id="dcC">' +
        ["Timetable", "Academic", "Formation", "Programme", "Liturgy", "Circular", "Other"].map(c => '<option>' + c + '</option>').join("") + '</select></div>' +
        '<div class="field"><label class="lbl">Date</label><input type="date" class="input" id="dcD" value="' + (ex ? ex.date : util.todayStr()) + '"></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Description</label><textarea class="input" id="dcDesc">' + ui.esc(ex ? ex.desc || "" : "") + '</textarea></div>' +
        (ex && ex.src ? '<div class="row" style="padding:10px 12px"><div class="row-main"><div class="ext">' + ui.esc(ex.ext || "FILE") + '</div>' +
          '<div style="min-width:0"><div class="nm">' + ui.esc(ex.title) + '</div><div class="meta">Attached file · ' + ui.esc(ex.size || "") + '</div></div></div></div>' : "") +
        '<button class="btn" id="dcFile">' + (ex && ex.src ? "Replace attached file (optional)" : "+ Attach file (optional)") + '</button><div class="hint" id="dcFileName">' +
        (ex && ex.src ? "The current file stays until you pick a new one." : "No file chosen") + '</div>' +
        (ex ? '<button class="btn btn-danger btn-block mt-8" id="dcDel">Delete document</button>' : "") +
        '</div>',
      onMount: (r) => {
        r._file = null;
        if (ex) r.querySelector("#dcC").value = ex.cat || "Other";
        const del = r.querySelector("#dcDel");
        if (del) del.addEventListener("click", async () => {
          if (!await ui.confirmBox({ message: "Delete this document?" })) return;
          docs.remove(ex.id); ui.closeModal(); ui.toast("Deleted", "ok"); Rooh.route();
        });
        r.querySelector("#dcFile").addEventListener("click", () => {
          const inp = document.createElement("input");
          inp.type = "file";
          inp.addEventListener("change", () => {
            const f = inp.files[0]; if (!f) return;
            const fr = new FileReader();
            fr.onload = () => {
              r._file = { src: fr.result, ext: (f.name.split(".").pop() || "FILE").toUpperCase(), size: Math.round(f.size / 1024) + " KB", name: f.name };
              r.querySelector("#dcFileName").textContent = f.name;
            };
            fr.readAsDataURL(f);
          });
          inp.click();
        });
      },
      onOk: (r) => {
        const t = document.getElementById("dcT").value.trim();
        if (!t) { ui.toast("A title is required.", "err"); return; }
        const data = {
          title: t, cat: document.getElementById("dcC").value, date: document.getElementById("dcD").value,
          desc: document.getElementById("dcDesc").value.trim()
        };
        if (r && r._file) {
          data.ext = r._file.ext; data.size = r._file.size; data.src = r._file.src;
        }
        if (ex) docs.update(ex.id, data);
        else {
          data.by = me.name;
          data.ext = (r && r._file) ? r._file.ext : "PDF";
          data.size = (r && r._file) ? r._file.size : "—";
          data.src = (r && r._file) ? r._file.src : "";
          docs.add(data);
        }
        audit.log(me.name, (ex ? "Edited document: " : "Uploaded document: ") + t);
        ui.closeModal(); ui.toast("Document saved", "ok"); Rooh.route();
      }
    });
  }

  /* ============================================================
     LIBRARY
     ============================================================ */
  Rooh.views.notes = function () {
    Rooh.live(false);
    const canM = auth.can("notes.manage");
    const list = Rooh.notes.all().slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const me = auth.user();
    const myBatch = me && me.role === "brother" ? me.batch : "all";
    let fBatch = "all", fSub = "all";

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="book" data-lottie-speed="0.55"></div>' +
      '<div class="kicker">' + ui.animIcon("notes", "sm") + ' <span>Class Notes</span></div><h2>Study Corner</h2>' +
      '<p class="greet-sub">' + list.length + ' files shared by your professors and brothers.</p></section>' +
      (canM ? '<button class="btn btn-primary btn-block mt-14" id="cnAdd">＋ Upload class notes</button>' : "") +
      '<div class="grid grid-2 mt-14">' +
      '<div class="field"><label class="lbl">Batch</label><select class="input" id="cnB"><option value="all">All batches</option>' +
      config.BATCHES.map(b => '<option ' + (myBatch === b ? "selected" : "") + '>' + ui.esc(b) + '</option>').join("") + '</select></div>' +
      '<div class="field"><label class="lbl">Subject</label><select class="input" id="cnS"><option value="all">All subjects</option></select></div>' +
      '</div>' +
      '<input class="input" id="cnQ" placeholder="🔎 Search title or subject">' +
      '<div class="stack mt-14" id="cnList"></div>');

    if (myBatch !== "all") fBatch = myBatch;

    function draw() {
      const q = (document.getElementById("cnQ").value || "").toLowerCase();
      const rows = list.filter(n =>
        (fBatch === "all" || n.batch === fBatch) &&
        (fSub === "all" || n.subject === fSub) &&
        (!q || (n.title + n.subject).toLowerCase().includes(q)));
      const host = document.getElementById("cnList");
      host.innerHTML = rows.length ? rows.map((n, i) =>
        '<div class="row file-row" data-reveal="left" style="--i:' + (i % 10) + '">' +
        '<div class="row-main"><div class="ext">' + ui.esc(n.ext || "FILE") + '</div>' +
        '<div style="min-width:0"><div class="nm">' + ui.esc(n.title) + '</div>' +
        '<div class="meta">' + ui.esc(n.subject) + ' · ' + ui.esc(n.batch) + ' · ' + ui.esc(n.size || "") + ' · ' + ui.esc(n.by) + '</div></div></div>' +
        '<div class="row-actions">' +
        '<button class="btn btn-sm" data-cn="' + n.id + '">Open</button>' +
        (n.src ? '<button class="btn btn-sm" data-cndl="' + n.id + '" title="Download">&#11015; Download</button>' : "") +
        (canM ? '<button class="btn btn-sm" data-cned="' + n.id + '">Edit</button>' +
          '<button class="btn btn-sm btn-danger" data-cndel="' + n.id + '">&#10005;</button>' : "") +
        '</div></div>').join("")
        : ui.empty("📚", "No notes here yet", canM ? "Upload the first set of notes for this batch." : "Check another batch or subject.");
      host.querySelectorAll("[data-cn]").forEach(b => b.addEventListener("click", () => {
        const n = Rooh.notes.byId(b.dataset.cn);
        if (!n || !n.src) { ui.toast("This is a placeholder entry — the file was not attached.", "err"); return; }
        ui.viewFile({ src: n.src, name: n.title, ext: n.ext || "" });
      }));
      host.querySelectorAll("[data-cndl]").forEach(b => b.addEventListener("click", () => {
        const n = Rooh.notes.byId(b.dataset.cndl);
        if (n && n.src) ui.downloadSrc(n.title, n.src);
      }));
      host.querySelectorAll("[data-cned]").forEach(b => b.addEventListener("click", () => {
        const n = Rooh.notes.byId(b.dataset.cned);
        if (n) notesModal(n);
      }));
      host.querySelectorAll("[data-cndel]").forEach(b => b.addEventListener("click", async () => {
        if (!await ui.confirmBox({ message: "Delete these notes?" })) return;
        Rooh.notes.remove(b.dataset.cndel); ui.toast("Deleted", "ok"); Rooh.route();
      }));
      Motion.mount(host);
    }

    function drawSubjects() {
      const subs = Array.from(new Set(list.filter(n => fBatch === "all" || n.batch === fBatch).map(n => n.subject)));
      document.getElementById("cnS").innerHTML = '<option value="all">All subjects</option>' + subs.map(s => '<option>' + ui.esc(s) + '</option>').join("");
    }
    document.getElementById("cnB").addEventListener("change", (e) => { fBatch = e.target.value; fSub = "all"; drawSubjects(); draw(); });
    document.getElementById("cnS").addEventListener("change", (e) => { fSub = e.target.value; draw(); });
    document.getElementById("cnQ").addEventListener("input", draw);
    drawSubjects(); draw();

    if (canM) document.getElementById("cnAdd").addEventListener("click", () => notesModal(null));
  };

  function notesModal(rawEx) {
    const ex = (rawEx && rawEx.id) ? rawEx : null;
    const me = auth.user();
    ui.modal({
      title: ex ? "Edit class notes" : "Upload class notes",
      okText: ex ? "Save changes" : "Save notes",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Title *</label><input class="input" id="cnT" value="' + ui.esc(ex ? ex.title : "") + '" placeholder="e.g. Moral Theology — Unit 2"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Subject *</label><input class="input" id="cnSub" value="' + ui.esc(ex ? ex.subject : "") + '" placeholder="e.g. Christology"></div>' +
        '<div class="field"><label class="lbl">Batch *</label><select class="input" id="cnBat">' +
        config.BATCHES.map(b => '<option ' + (ex && ex.batch === b ? "selected" : "") + '>' + ui.esc(b) + '</option>').join("") + '</select></div>' +
        '</div>' +
        (ex && ex.src ? '<div class="row" style="padding:10px 12px"><div class="row-main"><div class="ext">' + ui.esc(ex.ext || "FILE") + '</div>' +
          '<div style="min-width:0"><div class="nm">' + ui.esc(ex.title) + '</div><div class="meta">Attached file · ' + ui.esc(ex.size || "") + '</div></div></div></div>' : "") +
        '<button class="btn" id="cnFile">' + (ex && ex.src ? "Replace attached file (optional)" : "+ Attach file (PDF, PPT, DOC, images...)") + '</button>' +
        '<div class="hint" id="cnFileName">' + (ex && ex.src ? "The current file stays until you pick a new one." : "No file chosen") + '</div>' +
        (ex ? '<button class="btn btn-danger btn-block mt-8" id="cnDel">Delete these notes</button>' : "") +
        '</div>',
      onMount: (r) => {
        r._file = null;
        const del = r.querySelector("#cnDel");
        if (del) del.addEventListener("click", async () => {
          if (!await ui.confirmBox({ message: "Delete these notes?" })) return;
          Rooh.notes.remove(ex.id); ui.closeModal(); ui.toast("Deleted", "ok"); Rooh.route();
        });
        r.querySelector("#cnFile").addEventListener("click", () => {
          const inp = document.createElement("input");
          inp.type = "file";
          inp.addEventListener("change", () => {
            const f = inp.files[0]; if (!f) return;
            const fr = new FileReader();
            fr.onload = () => {
              r._file = { src: fr.result, ext: (f.name.split(".").pop() || "FILE").toUpperCase(), size: Math.round(f.size / 1024) + " KB", name: f.name };
              r.querySelector("#cnFileName").textContent = f.name;
            };
            fr.readAsDataURL(f);
          });
          inp.click();
        });
      },
      onOk: (r) => {
        const t = document.getElementById("cnT").value.trim();
        const s = document.getElementById("cnSub").value.trim();
        if (!t || !s) { ui.toast("Title and subject are required.", "err"); return; }
        const data = {
          title: t, subject: s, batch: document.getElementById("cnBat").value,
          date: util.todayStr()
        };
        if (r && r._file) {
          data.ext = r._file.ext; data.size = r._file.size; data.src = r._file.src;
        }
        if (ex) {
          data.by = ex.by || me.name;
          Rooh.notes.update(ex.id, data);
          audit.log(me.name, "Edited class notes: " + t);
        } else {
          data.by = me.name;
          data.ext = (r && r._file) ? r._file.ext : "PDF";
          data.size = (r && r._file) ? r._file.size : "—";
          data.src = (r && r._file) ? r._file.src : "";
          Rooh.notes.add(data);
          audit.log(me.name, "Uploaded class notes: " + t);
        }
        ui.closeModal();
        ui.toast("Notes saved", "ok");
        Rooh.route();
      }
    });
  }

  /* ============================================================
     VEHICLES
     ============================================================ */
  Rooh.views.vehicles = function (params) {
    Rooh.live(false);
    const me = auth.user();
    const canM = auth.can("vehicle.manage");
    const canB = auth.can("vehicle.book");
    const bs = bookings.all();

    if (params && params[0] === "logs") return logsView();

    /* category filter: deacons see only the deacon vehicle, brothers/staff see common ones */
    const myBatch = me.batch || "";
    const isDeacon = myBatch === "Deacons";
    const privileged = canM || me.role === "father" || me.role === "admin" || me.role === "uploader" || me.role === "workmaster";
    const vs = vehicles.all().filter(v => privileged ? true : (isDeacon ? v.category === "deacons" : v.category !== "deacons"));

    const activeFor = (vid) => bs.find(b => b.vehicleId === vid && b.status === "booked");

    Rooh.render(
      '<section class="hero" data-reveal><div class="kicker">Vehicles</div><h2>' + (canM ? "Vehicle Master" : "Vehicle Booking") + '</h2>' +
      '<p class="greet-sub">' + vs.filter(v => v.status === "available" && !activeFor(v.id)).length + ' of ' + vs.length + ' vehicles available · ' +
      bs.filter(b => b.status === "booked").length + ' on trip now.</p>' +
      (canM ? '<div class="chips hero-badges"><span class="pill gold">🚐 Vehicle Master</span></div>' : "") + '</section>' +

      (canM ? '<div class="grid grid-2 mt-14">' +
        '<button class="btn" data-nav="#/vehicles/logs">🗂️ Vehicle history</button>' +
        '<button class="btn btn-primary" id="vAdd">＋ Add vehicle</button></div>' : "") +

      ui.sect(canM ? "Fleet overview" : "Your vehicles") +
      '<div class="card-grid">' +
      vs.map((v, i) => {
        const act = activeFor(v.id);
        const inUse = !!act;
        const st = v.status === "available" ? (inUse ? "inuse" : "available") : v.status;
        const chip = st === "available" ? '<span class="pill sm green">🟢 Available</span>'
          : st === "inuse" ? '<span class="pill sm rose">🔴 In Use</span>'
          : st === "service" ? '<span class="pill sm amber">🛠️ Under Maintenance</span>'
          : '<span class="pill sm rose">⛔ Unavailable</span>';
        return '<div class="veh-card" data-reveal="zoom" style="--i:' + (i % 8) + '">' +
          (v.photo ? '<img class="veh-photo" src="' + v.photo + '" alt="">' : '<div class="veh-photo-ph">' + (v.type === "Scooter" ? "🛵" : v.type === "Bike" ? "🏍️" : "🚐") + '</div>') +
          '<div class="row-between"><div style="font-weight:800;font-size:15px">' + ui.esc(v.name) + '</div>' + chip + '</div>' +
          '<div class="plate mt-8">' + ui.esc(v.plate || "") + '</div>' +
          '<div class="tiny faint mt-8">' + ui.esc(v.type) + ' · ' + (v.odo || 0).toLocaleString() + ' km</div>' +
          (inUse ? '<div class="kv mt-8"><span class="k">Booked by</span><span class="v">' + ui.esc(act.by) + '</span></div>' +
            '<div class="kv"><span class="k">Expected return</span><span class="v">' + ui.fmtTime(act.ret) + '</span></div>' +
            '<div class="kv"><span class="k">Available after</span><span class="v">' + ui.fmtTime(act.ret) + '</span></div>' : "") +
          '<div class="row-actions mt-14">' +
          (canB && !inUse && v.status === "available" ? '<button class="btn btn-sm btn-primary" data-book="' + v.id + '">Book Vehicle</button>' : "") +
          (inUse && (act.byId === me.id || canM) ? '<button class="btn btn-sm btn-primary" data-ret="' + act.id + '">Complete Journey</button>' : "") +
          (canM ? '<button class="btn btn-sm" data-ved="' + v.id + '">Edit</button>' : "") +
          '</div></div>';
      }).join("") +
      '</div>' +

      /* ---- my active journey (part 2 lives here) ---- */
      (function () {
        const mineActive = bs.filter(b => b.byId === me.id && b.status === "booked");
        if (!mineActive.length) return "";
        return ui.sect("Your active journey") + '<div class="stack">' + mineActive.map(b => {
          const v = vehicles.byId(b.vehicleId) || { name: "—" };
          return '<div class="glass card-lg trip-live" data-reveal>' +
            '<div class="row-between"><div><div class="kicker">🔴 On the road</div>' +
            '<div style="font-family:var(--font-display);font-size:21px;margin-top:2px">' + ui.esc(v.name) + '</div></div>' +
            '<span class="pill sm rose">In use</span></div>' +
            '<div class="kv mt-8"><span class="k">Destination</span><span class="v">' + ui.esc(b.destination || "—") + '</span></div>' +
            '<div class="kv"><span class="k">Purpose</span><span class="v">' + ui.esc(b.purpose) + '</span></div>' +
            ((b.companions || []).length ? '<div class="kv"><span class="k">Companions</span><span class="v">' + ui.esc(b.companions.join(", ")) + '</span></div>' : "") +
            '<div class="kv"><span class="k">Departed</span><span class="v">' + ui.fmtTime(b.time) + '</span></div>' +
            '<div class="kv"><span class="k">Expected back</span><span class="v">' + ui.fmtTime(b.ret) + '</span></div>' +
            '<div class="kv"><span class="k">Starting km</span><span class="v">' + (b.startKm || 0).toLocaleString() + '</span></div>' +
            '<p class="hint mt-8">Part 1 is done. When you return, tap <b>Complete travel</b> and enter the closing kilometre — the vehicle becomes available again automatically.</p>' +
            '<div class="grid grid-2 mt-14">' +
            '<button class="btn btn-primary" data-ret="' + b.id + '">✅ Complete travel</button>' +
            '<button class="btn btn-danger" data-cancel="' + b.id + '">✕ Cancel booking</button></div>' +
            '</div>';
        }).join("") + '</div>';
      })() +

      ui.sect(canM ? "Current bookings" : "My booking history") +
      '<div class="stack">' +
      ((canM ? bs.filter(b => b.status === "booked") : bs.filter(b => b.byId === me.id)).slice(0, 14).map((b, i) => {
        const v = vehicles.byId(b.vehicleId) || { name: "—" };
        const comp = (b.companions || []).length ? " · with " + ui.esc((b.companions || []).join(", ")) : "";
        const tone = b.status === "booked" ? "blue" : b.status === "cancelled" ? "rose" : "green";
        return '<div class="row" data-reveal="left" style="--i:' + (i % 10) + '">' +
          '<div class="row-main"><div class="avatar">' + (b.status === "cancelled" ? "✕" : "🚐") + '</div><div style="min-width:0">' +
          '<div class="nm">' + ui.esc(v.name) + ' · ' + ui.esc(b.purpose) + '</div>' +
          '<div class="meta">' + ui.esc(b.destination || "") + ' · ' + ui.fmtDate(b.date) + ' ' + ui.fmtTime(b.time) + ' → ' + ui.fmtTime(b.actualRet || b.ret) + ' · ' + ui.esc(b.by) + comp + '</div></div></div>' +
          '<div class="row-actions"><span class="pill sm ' + tone + '">' + ui.esc(b.status) + '</span>' +
          (b.status === "booked" && (canM || b.byId === me.id) ? '<button class="btn btn-sm btn-primary" data-ret="' + b.id + '">Complete</button>' +
            '<button class="btn btn-sm btn-danger" data-cancel="' + b.id + '">Cancel</button>' : "") +
          '</div></div>';
      }).join("") || ui.empty("🚐", canM ? "No active bookings" : "You have no bookings", canB ? "Tap Book Vehicle on any available vehicle." : "")) +
      '</div>');

    document.querySelectorAll("[data-book]").forEach(b => b.addEventListener("click", () => bookModal(vehicles.byId(b.dataset.book))));
    document.querySelectorAll("[data-ret]").forEach(b => b.addEventListener("click", () => returnModal(bookings.byId(b.dataset.ret))));
    document.querySelectorAll("[data-cancel]").forEach(b => b.addEventListener("click", () => cancelModal(bookings.byId(b.dataset.cancel))));
    if (!canM) return;
    document.querySelectorAll("[data-ved]").forEach(b => b.addEventListener("click", () => vehModal(vehicles.byId(b.dataset.ved))));
    document.getElementById("vAdd").addEventListener("click", () => vehModal(null));
  };

  function bookModal(v) {
    const me = auth.user();
    const brothers = users.active().filter(x => x.id !== me.id && (x.role === "brother" || x.role === "father" || x.role === "staff")).sort((a, b) => a.name.localeCompare(b.name));
    const comps = [];
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0"), mm = String(now.getMinutes()).padStart(2, "0");
    ui.modal({
      title: "Book " + v.name, subtitle: (v.plate || "") + " · current " + (v.odo || 0).toLocaleString() + " km", okText: "Submit booking",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Driver</label><input class="input" value="' + ui.esc(me.name) + '" disabled></div>' +
        '<div class="field"><label class="lbl">Companion(s)</label>' +
        '<div class="row"><input class="input f1" id="bkCompQ" placeholder="🔎 Search brother"><button class="btn btn-sm" id="bkCompAdd" style="margin-left:8px">Add</button></div>' +
        '<div class="pick-list mt-8" id="bkCompList" style="max-height:130px;overflow:auto"></div>' +
        '<div class="chips mt-8" id="bkCompChips"></div></div>' +
        '<div class="field"><label class="lbl">Purpose *</label><input class="input" id="bkP" placeholder="e.g. Market, Bank, Hospital, Official work"></div>' +
        '<div class="field"><label class="lbl">Destination *</label><input class="input" id="bkDest" placeholder="e.g. Ujjain"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Starting kilometre *</label><input type="number" class="input" id="bkKm" value="' + (v.odo || 0) + '"></div>' +
        '<div class="field"><label class="lbl">Date *</label><input type="date" class="input" id="bkD" value="' + util.todayStr() + '"></div>' +
        '</div><div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Departure time</label><input type="time" class="input" id="bkT" value="' + hh + ':' + mm + '"></div>' +
        '<div class="field"><label class="lbl">Expected return *</label><input type="time" class="input" id="bkR" value="13:00"></div>' +
        '</div>' +
        '<p class="hint">No approval needed — the Vehicle Master sees this booking instantly.</p></div>',
      onMount: (r) => {
        const drawChips = () => {
          r.querySelector("#bkCompChips").innerHTML = comps.map((c, i) =>
            '<span class="pill sm blue">' + ui.esc(c) + ' <b data-cx="' + i + '" style="cursor:pointer">✕</b></span>').join("");
          r.querySelectorAll("[data-cx]").forEach(x => x.addEventListener("click", () => { comps.splice(Number(x.dataset.cx), 1); drawChips(); }));
        };
        const drawList = () => {
          const q = (r.querySelector("#bkCompQ").value || "").toLowerCase();
          r.querySelector("#bkCompList").innerHTML = q ? brothers.filter(x => x.name.toLowerCase().includes(q) && comps.indexOf(x.name) < 0).slice(0, 8)
            .map(x => '<div class="row" data-cp="' + ui.esc(x.name) + '" style="padding:8px 10px;cursor:pointer"><div class="nm">' + ui.esc(x.name) + '</div></div>').join("") : "";
          r.querySelectorAll("[data-cp]").forEach(el => el.addEventListener("click", () => {
            comps.push(el.dataset.cp); r.querySelector("#bkCompQ").value = ""; drawList(); drawChips();
          }));
        };
        r.querySelector("#bkCompQ").addEventListener("input", drawList);
        r.querySelector("#bkCompAdd").addEventListener("click", () => {
          const q = r.querySelector("#bkCompQ").value.trim();
          if (q && comps.indexOf(q) < 0) { comps.push(q); r.querySelector("#bkCompQ").value = ""; drawList(); drawChips(); }
        });
      },
      onOk: () => {
        const p = document.getElementById("bkP").value.trim();
        const dest = document.getElementById("bkDest").value.trim();
        const km = Number(document.getElementById("bkKm").value) || 0;
        if (!p || !dest) { ui.toast("Purpose and destination are required.", "err"); return; }
        bookings.add({
          vehicleId: v.id, by: me.name, byId: me.id, companions: comps.slice(), purpose: p, destination: dest,
          date: document.getElementById("bkD").value, time: document.getElementById("bkT").value,
          ret: document.getElementById("bkR").value, startKm: km, endKm: null, status: "booked"
        });
        users.withExtraRole("vehiclemaster").concat(users.byRole("vehiclemaster")).forEach(vm => notifs.send({
          recipients: [vm.id], title: "🚐 " + v.name + " booked", message: me.name + " took " + v.name + " to " + dest + " (" + p + ").",
          by: me.name, via: "inapp", type: "vehicle"
        }));
        audit.log(me.name, "Booked " + v.name + " → " + dest);
        ui.closeModal(); ui.toast("Booked ✓ Part 1 saved — tap “Complete travel” when you return", "ok"); Rooh.route();
      }
    });
  }

  function cancelModal(b) {
    const v = vehicles.byId(b.vehicleId) || {};
    const me = auth.user();
    ui.modal({
      title: "Cancel this booking?", subtitle: (v.name || "") + " → " + (b.destination || ""), okText: "Yes, cancel booking", danger: true,
      body: '<div class="stack">' +
        '<p class="muted" style="line-height:1.7">The journey was never made. The vehicle becomes available immediately and the Vehicle Master will see this cancellation in the vehicle history.</p>' +
        '<div class="field"><label class="lbl">Reason (optional)</label><input class="input" id="cnR" placeholder="e.g. Plan changed"></div></div>',
      onOk: () => {
        bookings.update(b.id, {
          status: "cancelled", endKm: null, actualRet: "",
          remarks: "Cancelled by " + me.name + (document.getElementById("cnR").value.trim() ? " — " + document.getElementById("cnR").value.trim() : "")
        });
        users.byRole("vehiclemaster").concat(users.withExtraRole("vehiclemaster")).forEach(vm => notifs.send({
          recipients: [vm.id], title: "✕ Booking cancelled", message: me.name + " cancelled " + (v.name || "a vehicle") + " to " + (b.destination || "—") + ".",
          by: me.name, via: "inapp", type: "vehicle"
        }));
        audit.log(me.name, "Cancelled booking of " + (v.name || "vehicle"));
        ui.closeModal(); ui.toast("Booking cancelled — vehicle is free again", "ok"); Rooh.route();
      }
    });
  }

  function returnModal(b) {
    const v = vehicles.byId(b.vehicleId) || {};
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0"), mm = String(now.getMinutes()).padStart(2, "0");
    ui.modal({
      title: "Complete travel", subtitle: (v.name || "") + " · started at " + (b.startKm || 0).toLocaleString() + " km", okText: "Complete journey",
      body: '<div class="stack">' +
        '<p class="hint">Part 2 of 2 — closing the journey. The distance is worked out for you.</p>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Return time</label><input type="time" class="input" id="rtT" value="' + hh + ':' + mm + '"></div>' +
        '<div class="field"><label class="lbl">Ending kilometre *</label><input type="number" class="input" id="rtKm" value="' + (b.startKm || v.odo || 0) + '"></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Remarks (optional)</label><textarea class="input" id="rtR"></textarea></div></div>',
      onOk: () => {
        const endKm = Number(document.getElementById("rtKm").value) || 0;
        if (endKm < (b.startKm || 0)) { ui.toast("Ending km cannot be less than starting km.", "err"); return; }
        bookings.update(b.id, { status: "completed", actualRet: document.getElementById("rtT").value, endKm: endKm, remarks: document.getElementById("rtR").value.trim() });
        if (v.id) vehicles.update(v.id, { odo: endKm });
        audit.log(auth.user().name, "Completed journey on " + (v.name || "vehicle") + " (" + (endKm - (b.startKm || 0)) + " km)");
        ui.closeModal(); ui.toast("Journey completed — vehicle is available again", "ok"); Rooh.route();
      }
    });
  }

  function vehModal(v) {
    ui.modal({
      title: v ? "Edit vehicle" : "Add vehicle", okText: "Save",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Name *</label><input class="input" id="vN" value="' + ui.esc(v ? v.name : "") + '"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Registration number</label><input class="input" id="vP" value="' + ui.esc(v ? v.plate : "") + '"></div>' +
        '<div class="field"><label class="lbl">Type</label><select class="input" id="vT">' +
        ["Bike", "Scooter", "Car", "Van", "SUV", "Bus"].map(t => '<option ' + (v && v.type === t ? "selected" : "") + '>' + t + '</option>').join("") + '</select></div>' +
        '</div><div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Category</label><select class="input" id="vC">' +
        [["common", "Common (all brothers)"], ["deacons", "Deacons only"]].map(c => '<option value="' + c[0] + '" ' + (v && v.category === c[0] ? "selected" : "") + '>' + c[1] + '</option>').join("") + '</select></div>' +
        '<div class="field"><label class="lbl">Current kilometre</label><input type="number" class="input" id="vO" value="' + (v ? v.odo : 0) + '"></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Status</label><select class="input" id="vSt">' +
        [["available", "Available"], ["service", "Under Maintenance"], ["unavailable", "Unavailable"]].map(s => '<option value="' + s[0] + '" ' + (v && v.status === s[0] ? "selected" : "") + '>' + s[1] + '</option>').join("") + '</select></div>' +
        '<button class="btn" id="vPhoto">📷 ' + (v && v.photo ? "Change" : "Add") + ' vehicle photo</button>' +
        (v ? '<button class="btn btn-danger btn-block mt-8" id="vDel">Delete vehicle</button>' : "") + '</div>',
      onMount: (r) => {
        r._photo = v ? v.photo : "";
        r.querySelector("#vPhoto").addEventListener("click", () => ui.pickImage(src => { r._photo = src; ui.toast("Photo attached", "ok"); }, 900));
        if (v) r.querySelector("#vDel").addEventListener("click", async () => {
          if (!await ui.confirmBox({ message: "Delete " + v.name + " and its bookings?" })) return;
          bookings.all().filter(b => b.vehicleId === v.id).forEach(b => bookings.remove(b.id));
          vehicles.remove(v.id); ui.closeModal(); ui.toast("Deleted", "ok"); Rooh.route();
        });
      },
      onOk: (r) => {
        const p = {
          name: document.getElementById("vN").value.trim(), plate: document.getElementById("vP").value.trim(),
          type: document.getElementById("vT").value, category: document.getElementById("vC").value,
          seats: 2, odo: Number(document.getElementById("vO").value) || 0,
          status: document.getElementById("vSt").value, photo: r._photo || ""
        };
        if (!p.name) { ui.toast("A name is required.", "err"); return; }
        v ? vehicles.update(v.id, p) : vehicles.add(p);
        audit.log(auth.user().name, (v ? "Updated" : "Added") + " vehicle: " + p.name);
        ui.closeModal(); ui.toast("Saved", "ok"); Rooh.route();
      }
    });
  }

  function logsView() {
    const bs = bookings.all().slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    Rooh.render(
      ui.back("Vehicles", "#/vehicles") +
      '<div class="sect-title" data-reveal><span class="bar"></span>Vehicle history</div>' +
      '<input class="input mt-14" id="lgQ" placeholder="🔎 Search brother, vehicle, date or destination">' +
      '<div class="timeline mt-20" id="lgList"></div>' +
      '<button class="btn btn-block mt-20" id="lgExport">⬇︎ Export travel log (CSV)</button>');

    function draw() {
      const q = (document.getElementById("lgQ").value || "").toLowerCase();
      const host = document.getElementById("lgList");
      const rows = bs.filter(b => {
        const v = vehicles.byId(b.vehicleId) || {};
        return !q || ((b.purpose || "") + b.by + (v.name || "") + (b.destination || "") + b.date + (b.companions || []).join(" ")).toLowerCase().includes(q);
      });
      host.innerHTML = rows.length ? rows.map((b, i) => {
        const v = vehicles.byId(b.vehicleId) || { name: "—", plate: "" };
        const dist = (b.endKm != null && b.startKm != null) ? (b.endKm - b.startKm) + " km" : "—";
        return '<div class="tl-item" data-reveal="left" style="--i:' + (i % 12) + '">' +
          '<div class="row-between"><b>' + ui.esc(v.name) + '</b><span class="pill sm ' + (b.status === "booked" ? "blue" : "green") + '">' + ui.esc(b.status) + '</span></div>' +
          '<div class="tiny muted" style="margin-top:3px">' + ui.esc(b.purpose) + ' → ' + ui.esc(b.destination || "") + '</div>' +
          '<div class="tiny faint" style="margin-top:3px">' + ui.fmtDateLong(b.date) + ' · ' + ui.fmtTime(b.time) + ' → ' + ui.fmtTime(b.actualRet || b.ret) + ' · ' + ui.esc(b.by) +
          ((b.companions || []).length ? ' · with ' + ui.esc(b.companions.join(", ")) : "") + '</div>' +
          '<div class="tiny faint" style="margin-top:3px">Start ' + (b.startKm || 0).toLocaleString() + ' km · End ' + (b.endKm != null ? b.endKm.toLocaleString() : "—") + ' km · Distance ' + dist + '</div>' +
          (b.remarks ? '<div class="tiny muted" style="margin-top:3px">“' + ui.esc(b.remarks) + '”</div>' : "") +
          '<div class="row-actions mt-8"><button class="btn btn-sm btn-danger" data-arch="' + b.id + '">Archive</button></div></div>';
      }).join("") : ui.empty("🗂️", "No travel records");
      host.querySelectorAll("[data-arch]").forEach(b => b.addEventListener("click", async () => {
        if (!await ui.confirmBox({ message: "Archive (delete) this travel record?" })) return;
        bookings.remove(b.dataset.arch); ui.toast("Archived", "ok"); Rooh.route();
      }));
      Motion.mount(host);
    }
    document.getElementById("lgQ").addEventListener("input", draw);
    document.getElementById("lgExport").addEventListener("click", () => {
      const csv = "Date,Vehicle,Driver,Companions,Destination,Purpose,Departure,Return,StartKm,EndKm,Distance,Status\n" + bs.map(b => {
        const v = vehicles.byId(b.vehicleId) || {};
        return [b.date, v.name, b.by, (b.companions || []).join("; "), b.destination, b.purpose, b.time, b.actualRet || b.ret, b.startKm, b.endKm, (b.endKm != null && b.startKm != null ? b.endKm - b.startKm : ""), b.status].map(x => '"' + String(x == null ? "" : x) + '"').join(",");
      }).join("\n");
      ui.download("rooh-travel-log.csv", csv, "text/csv");
      ui.toast("Exported", "ok");
    });
    draw();
  }

  /* ============================================================
     CHRONICLE
     ============================================================ */
  function ymdOf(d) {
    const s = String(d || "");
    return { y: s.slice(0, 4) || "—", m: s.slice(5, 7) || "01", day: s.slice(8, 10) || "01" };
  }
  const MONTHS_LONG = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  Rooh.views.chronicle = function (params) {
    Rooh.live(false);
    const canM = auth.can("chronicle.manage");
    const year = params && params[0];
    const month = params && params[1];
    const day = params && params[2];
    const list = chronicle.all().filter(c => auth.isPublic() ? c.public : true).sort((a, b) => b.date.localeCompare(a.date));

    if (year && month && day) {
      const date = year + "-" + month + "-" + day;
      const rows = list.filter(c => c.date === date);
      Rooh.render(
        ui.back(MONTHS_LONG[+month - 1] + " " + year, "#/chronicle/" + year + "/" + month) +
        '<section class="hero" data-reveal><div class="kicker">Chronicle</div><h2>' + ui.fmtDateLong(date) + '</h2>' +
        '<p class="greet-sub">' + rows.length + ' entr' + (rows.length === 1 ? "y" : "ies") + ' this day.</p></section>' +
        (canM ? '<button class="btn btn-primary btn-block mt-14" id="chAdd">＋ Write an entry</button>' : "") +
        '<div class="timeline mt-20">' +
        (rows.map((c, i) => '<div class="tl-item" data-reveal="left" style="--i:' + (i % 10) + '">' +
          '<div class="kicker">' + (c.public ? "public" : "internal") + '</div>' +
          '<div style="font-family:var(--font-display);font-size:21px;font-weight:700;margin-top:3px">' + ui.esc(c.title) + '</div>' +
          '<p class="muted" style="margin-top:6px;line-height:1.75">' + ui.esc(c.body) + '</p>' +
          '<div class="tiny faint" style="margin-top:6px">— ' + ui.esc(c.by) + '</div>' +
          (canM ? '<div class="row-actions mt-8"><button class="btn btn-sm" data-ched="' + c.id + '">Edit</button>' +
            '<button class="btn btn-sm btn-danger" data-chdel="' + c.id + '">✕</button></div>' : "") +
          '</div>').join("") || ui.empty("📖", "No chronicle for this day")) +
        '</div>');
      if (canM) {
        document.getElementById("chAdd").addEventListener("click", () => chModal({ date: date }));
        document.querySelectorAll("[data-ched]").forEach(b => b.addEventListener("click", () => chModal(chronicle.byId(b.dataset.ched))));
        document.querySelectorAll("[data-chdel]").forEach(b => b.addEventListener("click", async () => {
          if (!await ui.confirmBox({ message: "Delete this chronicle entry?" })) return;
          chronicle.remove(b.dataset.chdel); ui.toast("Deleted", "ok"); Rooh.route();
        }));
      }
      return;
    }

    if (year && month) {
      const rows = list.filter(c => c.date.slice(0, 7) === year + "-" + month);
      const days = {};
      rows.forEach(c => { (days[c.date] = days[c.date] || []).push(c); });
      const keys = Object.keys(days).sort().reverse();
      Rooh.render(
        ui.back(year, "#/chronicle/" + year) +
        '<section class="hero" data-reveal><div class="kicker">' + year + '</div><h2>' + MONTHS_LONG[+month - 1] + '</h2>' +
        '<p class="greet-sub">' + rows.length + ' entries · tap a day.</p></section>' +
        (canM ? '<button class="btn btn-primary btn-block mt-14" id="chAdd">＋ Write an entry</button>' : "") +
        '<div class="ym-grid mt-20">' +
        (keys.map((d, i) => '<button class="ym-card" data-nav="#/chronicle/' + d.replace(/-/g, "/") + '" data-reveal="zoom" style="--i:' + i + '">' +
          '<div class="ym-n">' + d.slice(8, 10) + '</div><div class="ym-l">' + days[d].length + ' entr' + (days[d].length === 1 ? "y" : "ies") + '</div>' +
          '<div class="tiny faint">' + ui.esc(days[d][0].title) + '</div></button>').join("") || ui.empty("📅", "No entries this month")) +
        '</div>');
      if (canM) document.getElementById("chAdd").addEventListener("click", () => chModal({ date: year + "-" + month + "-01" }));
      return;
    }

    if (year) {
      const rows = list.filter(c => c.date.slice(0, 4) === year);
      const months = {};
      rows.forEach(c => { const m = c.date.slice(5, 7); (months[m] = months[m] || []).push(c); });
      Rooh.render(
        ui.back("Chronicle", "#/chronicle") +
        '<section class="hero" data-reveal><div class="kicker">Chronicle</div><h2>' + ui.esc(year) + '</h2>' +
        '<p class="greet-sub">' + rows.length + ' entries · tap a month.</p></section>' +
        '<div class="ym-grid mt-20">' +
        Object.keys(months).sort().reverse().map((m, i) =>
          '<button class="ym-card" data-nav="#/chronicle/' + year + '/' + m + '" data-reveal="zoom" style="--i:' + i + '">' +
          '<div class="ym-n">' + MONTHS_LONG[+m - 1].slice(0, 3) + '</div>' +
          '<div class="ym-l">' + months[m].length + ' entries</div></button>').join("") +
        '</div>');
      return;
    }

    const years = {};
    list.forEach(c => { const y = ymdOf(c.date).y; (years[y] = years[y] || []).push(c); });
    const ys = Object.keys(years).sort().reverse();
    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="book" data-lottie-speed="0.5"></div>' +
      '<div class="kicker">Chronicle</div><h2>House Diary</h2>' +
      '<p class="greet-sub">' + list.length + ' entries — open a year, then a month, then the day.</p></section>' +
      (canM ? '<button class="btn btn-primary btn-block mt-14" id="chAdd">＋ Write an entry</button>' : "") +
      '<div class="ym-grid mt-20">' +
      (ys.map((y, i) => '<button class="ym-card spark" data-nav="#/chronicle/' + y + '" data-reveal="zoom" data-tilt style="--i:' + i + '">' +
        '<div class="ym-n">' + y + '</div><div class="ym-l">' + years[y].length + ' entries</div></button>').join("") ||
        ui.empty("📖", "The chronicle is empty")) +
      '</div>');
    if (canM) document.getElementById("chAdd").addEventListener("click", () => chModal(null));
  };

  function chModal(ex) {
    ui.modal({
      title: ex ? "Edit entry" : "New chronicle entry", okText: "Save entry",
      body: '<div class="stack">' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Date</label><input type="date" class="input" id="chD" value="' + (ex ? ex.date : util.todayStr()) + '"></div>' +
        '<label class="check" style="align-self:end"><input type="checkbox" id="chP" ' + (!ex || ex.public ? "checked" : "") + '><span>Show publicly</span></label>' +
        '</div>' +
        '<div class="field"><label class="lbl">Title *</label><input class="input" id="chT" value="' + ui.esc(ex ? ex.title : "") + '"></div>' +
        '<div class="field"><label class="lbl">Entry *</label><textarea class="input" id="chB" style="min-height:140px">' + ui.esc(ex ? ex.body : "") + '</textarea></div></div>',
      onOk: () => {
        const t = document.getElementById("chT").value.trim(), b = document.getElementById("chB").value.trim();
        if (!t || !b) { ui.toast("Title and text are required.", "err"); return; }
        const p = { date: document.getElementById("chD").value, title: t, body: b, public: document.getElementById("chP").checked };
        ex ? chronicle.update(ex.id, p) : chronicle.add(Object.assign({ by: auth.user().name }, p));
        ui.closeModal(); ui.toast("Saved", "ok"); Rooh.route();
      }
    });
  }

  /* ============================================================
     MY PROFILE  (opens my own directory page)
     ============================================================ */
  Rooh.views.profile = function () {
    const me = auth.user();
    if (!me) return;
    location.replace("#/directory/" + me.id);
    Rooh.route();
  };

  /* ============================================================
     UPLOAD CENTRE  (the Uploader's home)
     ============================================================ */
  Rooh.views.upload = function (params) {
    Rooh.live(false);
    const me = auth.user();
    const sub = params && params[0];

    if (sub === "album") return albumModal();
    if (sub === "member") return memberPicker();
    if (sub === "newmember") return newMemberModal();

    const canGal = auth.can("gallery.upload"), canDoc = auth.can("docs.upload"),
      canPr = auth.can("prayer.manage"), canLib = auth.can("notes.manage"),
      canCh = auth.can("chronicle.manage"), canDir = auth.can("directory.edit");

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="spark" data-lottie-speed="0.6"></div>' +
      '<div class="kicker">Upload Centre</div><h2>' + ui.esc(Rooh.t("upload.title")) + '</h2>' +
      '<p class="greet-sub">' + ui.esc(Rooh.t("upload.sub")) + '</p>' +
      '</section>' +

      '<div class="stat-grid mt-14">' +
      [[ui.animIcon("gallery"), photos.galleryCount ? photos.galleryCount() : photos.all().length, "Photos"], [ui.animIcon("chronicle"), albums.all().length, "Albums"],
      [ui.animIcon("documents"), docs.all().length, "Documents"], [ui.animIcon("notes"), Rooh.notes.all().length, "Class Notes"],
      [ui.animIcon("library"), chronicle.all().length, "Chronicle"], [ui.animIcon("directory"), users.active().filter(u => ["father", "staff", "brother"].indexOf(u.role) >= 0).length, "Profiles"]]
        .map((s, i) => '<div class="stat" data-reveal="zoom" style="--i:' + i + '"><div class="ico">' + s[0] + '</div>' +
          '<div class="num" data-count="' + s[1] + '">0</div><div class="cap">' + s[2] + '</div></div>').join("") +
      '</div>' +

      ui.sect("Add content") +
      '<div class="mod-grid">' +
      [canGal && [ui.animIcon("gallery"), "New album", "album"], canGal && [ui.animIcon("rollphotos"), "Photos / videos / links", "photos"],
      (canGal || auth.can("settings.manage")) && [ui.animIcon("board"), "Display Board media & wishes", "boardmedia"],
      (canGal || auth.can("settings.manage")) && [ui.animIcon("video"), "About Seminary video", "aboutvideo"],
      canDoc && [ui.animIcon("documents"), "Document / timetable", "doc"], canPr && [ui.animIcon("prayer"), "Prayer entry", "prayer"],
      canLib && [ui.animIcon("notes"), "Class notes", "book"], canCh && [ui.animIcon("chronicle"), "Chronicle entry", "chron"],
      canDir && [ui.animIcon("plus"), "Add new member", "newmember"], canDir && [ui.animIcon("edit"), "Edit existing member", "member"],
      canDir && [ui.animIcon("rollphotos"), "Photos by roll number", "rollphotos"],
      auth.can("batch.manage") && [ui.animIcon("batches"), "Batches & dioceses", "batches"],
      [ui.animIcon("download"), "Download everything", "dlall"],
      auth.can("data.clear") && [ui.animIcon("trash"), "Clear expired items", "clean"]]
        .filter(Boolean).map((t, i) => '<button class="mod-tile spark" data-up="' + t[2] + '" data-reveal="zoom" style="--i:' + i + '">' +
          '<span class="ic">' + t[0] + '</span><div class="nm">' + t[1] + '</div></button>').join("") +
      '</div>' +

      ui.sect("Recent albums", '<button class="btn btn-sm" data-nav="#/gallery">Gallery →</button>') +
      '<div class="album-grid">' +
      albums.all().slice(0, 4).map((a, i) => {
        const ps = photos.inAlbum(a.id);
        return '<div class="album" data-nav="#/gallery/' + a.id + '" data-reveal="zoom" style="--i:' + i + '">' +
          (ps[0] ? '<img src="' + ps[0].src + '" loading="lazy" alt="">' : "") +
          '<div class="cap"><div class="t">' + ui.esc(a.title) + '</div><div class="s">' + ps.length + ' photos</div></div></div>';
      }).join("") +
      '</div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>');

    document.querySelectorAll("[data-up]").forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.up;
      if (k === "album") albumModal();
      if (k === "photos") photoPicker();
      if (k === "boardmedia") ui.boardMediaManagerModal();
      if (k === "aboutvideo") ui.editSeminaryVideoModal();
      if (k === "doc") docModal();
      if (k === "prayer") Rooh.nav("#/prayer");
      if (k === "book") Rooh.nav("#/notes");
      if (k === "chron") chModal(null);
      if (k === "rollphotos") Rooh.nav("#/rollphotos");
      if (k === "member") memberPicker();
      if (k === "newmember") newMemberModal();
      if (k === "photo") memberPicker(true);
      if (k === "batches") Rooh.nav("#/batches");
      if (k === "dlall") Rooh.downloadEverything();
      if (k === "clean") Rooh.cleanupSheet();
    }));
  };

  /* ============================================================
     ONE-CLICK DOWNLOADS  &  CLEAR-OUT  (used from several screens)
     ============================================================ */
  Rooh.downloadEverything = function () {
    const stamp = util.todayStr();
    const n = ui.downloadAll([
      { name: "rooh-roster-" + stamp + ".csv", text: util.rosterCSV(), mime: "text/csv" },
      { name: "rooh-roster-full-" + stamp + ".json", text: util.rosterJSON(), mime: "application/json" }
    ]);
    if (n) audit.log((auth.user() || {}).name || "Member", "Downloaded the roster and " + (n - 2) + " file(s)");
  };

  Rooh.cleanupSheet = function () {
    if (!auth.can("data.clear")) { ui.toast("You can\u2019t clear system data.", "err"); return; }
    const me = auth.user();
    const M = Rooh.maintain;
    const draw = (days) => {
      const s = M.scan(days);
      return '<div class="kicker">🧹 Clear expired things</div>' +
        '<p class="muted mt-8" style="line-height:1.7">Everything below has finished or gone old. Nothing current, pinned or upcoming is touched.</p>' +
        '<div class="field mt-14"><label class="lbl">Older than</label><select class="input" id="clDays">' +
        [7, 14, 30, 60, 90, 180].map(d => '<option value="' + d + '" ' + (d === s.days ? "selected" : "") + '>' + d + ' days</option>').join("") +
        '</select></div>' +
        '<div class="list mt-14">' +
        [["notices", "📢", "Old notices (never pinned ones)"], ["events", "📅", "Events already past"],
         ["notifs", "🔔", "Notifications already read"], ["bookings", "🚐", "Finished vehicle bookings"],
         ["audit", "🗂️", "Audit lines over 90 days"]]
          .map(k => '<label class="check"><input type="checkbox" data-cl="' + k[0] + '" checked>' +
            '<span class="clip">' + k[1] + " " + k[2] + '</span><span class="pill sm">' + s[k[0]].length + '</span></label>').join("") +
        '</div>' +
        '<button class="btn btn-danger btn-block mt-14" id="clGo">Clear the selected items (' + M.total(days) + ')</button>' +
        '<p class="hint mt-8">Members, duties, photos, albums and chronicle entries are never removed by this.</p>';
    };
    ui.sheet('<div id="clWrap">' + draw(30) + '</div>', function wire(root) {
      const rewire = () => {
        root.querySelector("#clDays").addEventListener("change", (e) => {
          root.querySelector("#clWrap").innerHTML = draw(Number(e.target.value));
          rewire();
        });
        root.querySelector("#clGo").addEventListener("click", async () => {
          const days = Number(root.querySelector("#clDays").value);
          const kinds = Array.from(root.querySelectorAll("[data-cl]")).filter(i => i.checked).map(i => i.dataset.cl);
          if (!kinds.length) { ui.toast("Choose what to clear.", "err"); return; }
          if (!await ui.confirmBox({ title: "Clear these items?", message: "They are removed from every device that syncs this app. This cannot be undone.", danger: true })) return;
          const out = M.purge(kinds, days);
          const total = Object.keys(out).reduce((a, k) => a + out[k], 0);
          audit.log(me.name, "Cleared " + total + " expired item(s): " + JSON.stringify(out));
          ui.closeSheet();
          ui.toast("Cleared " + total + " item" + (total === 1 ? "" : "s"), "ok");
          Rooh.route();
        });
      };
      rewire();
    });
  };

  function albumModal() {
    const me = auth.user();
    ui.modal({
      title: "Create an album", okText: "Create album",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Programme name *</label><input class="input" id="alP" placeholder="e.g. Patronal Feast 2026"></div>' +
        '<div class="field"><label class="lbl">Album title *</label><input class="input" id="alT" placeholder="e.g. Feast Day Celebration"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Date</label><input type="date" class="input" id="alD" value="' + util.todayStr() + '"></div>' +
        '<div class="field"><label class="lbl">Category</label><select class="input" id="alC">' +
        ["Feast", "Liturgy", "Cultural", "Sports", "Academic", "Ordination", "Outreach", "Other"].map(c => '<option>' + c + '</option>').join("") + '</select></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Description</label><textarea class="input" id="alDesc"></textarea></div>' +
        '<p class="hint">Albums are grouped by programme automatically, so every programme keeps its own set of photos.</p></div>',
      onOk: () => {
        const p = document.getElementById("alP").value.trim(), t = document.getElementById("alT").value.trim();
        if (!p || !t) { ui.toast("Programme and title are required.", "err"); return; }
        const a = albums.add({
          programme: p, title: t, date: document.getElementById("alD").value,
          category: document.getElementById("alC").value, desc: document.getElementById("alDesc").value.trim(), by: me.name
        });
        audit.log(me.name, "Created album: " + t);
        ui.closeModal(); ui.toast("Album created — add photos now", "ok");
        Rooh.nav("#/gallery/" + a.id);
      }
    });
  }

  function photoPicker() {
    const list = albums.all();
    if (!list.length) { ui.toast("Create an album first.", "err"); albumModal(); return; }
    ui.sheet('<div class="kicker">Choose an album (add photos, videos or links)</div><div class="list mt-14">' +
      list.map(a => '<div class="row" data-nav="#/gallery/' + a.id + '"><div class="row-main">' +
        '<div class="avatar">🗂️</div><div><div class="nm">' + ui.esc(a.title) + '</div>' +
        '<div class="meta">' + ui.esc(a.programme) + ' · ' + photos.inAlbum(a.id).length + ' photos</div></div></div></div>').join("") +
      '</div>', (root) => root.querySelectorAll("[data-nav]").forEach(el => el.addEventListener("click", ui.closeSheet)));
  }

  function newMemberModal() {
    if (!auth.canManageUser(null)) { ui.toast("You do not have authority to create accounts.", "err"); return; }
    ui.modal({
      title: "Add a new member", okText: "Create profile",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Full name *</label><input class="input" id="nmN"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Username *</label><input class="input" id="nmU" autocapitalize="none"></div>' +
        '<div class="field"><label class="lbl">Role</label><select class="input" id="nmR">' +
        auth.assignableRoles().filter(r => r !== "admin").map(r => '<option value="' + r + '">' + auth.roleById(r).icon + " " + auth.roleById(r).label + '</option>').join("") + '</select></div>' +
        '</div><div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Batch</label><select class="input" id="nmB"><option value="">—</option>' +
        config.BATCHES.map(b => '<option>' + ui.esc(b) + '</option>').join("") +
        (auth.can("batch.manage") ? '<option value="__new">＋ Add a new batch…</option>' : "") + '</select></div>' +
        '<div class="field"><label class="lbl">Batch name</label><select class="input" id="nmH"><option value="">—</option>' +
        config.BATCHNAMES.map(h => '<option>' + ui.esc(h) + '</option>').join("") +
        (auth.can("batch.manage") ? '<option value="__new">＋ Add a new batch name…</option>' : "") + '</select></div>' +
        '</div><div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Roll number</label><input class="input" id="nmSid" placeholder="e.g. RMS-2401"></div>' +
        '<div class="field"><label class="lbl">Family name</label><input class="input" id="nmHN"></div>' +
        '</div><div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Diocese</label><select class="input" id="nmD">' +
        config.DIOCESES.map(d => '<option>' + ui.esc(d) + '</option>').join("") +
        (auth.can("batch.manage") ? '<option value="__new">＋ Add a new diocese…</option>' : "") + '</select></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Baptism name</label><input class="input" id="nmBap" placeholder="e.g. John"></div>' +
        '<div class="field"><label class="lbl">Address</label><input class="input" id="nmAddr" placeholder="Home town, district, state"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Date of birth (with year)</label><input type="date" class="input" id="nmBd"></div>' +
        '<div class="field"><label class="lbl">Feast day (MM-DD)</label><input class="input" id="nmFd" placeholder="06-29"></div>' +
        '</div><div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Phone</label><input class="input" id="nmP"></div>' +
        '<div class="field"><label class="lbl">Email</label><input class="input" id="nmE"></div>' +
        '</div>' +
        '<div class="gold-line"></div><div class="kicker mb-8">Office duties</div>' +
        '<div class="field"><label class="lbl">📗 Semester office duty</label><input class="input" id="nmSem" placeholder="e.g. Sacristan — Semester I"></div>' +
        '<div class="field"><label class="lbl">📘 Yearly office duty</label><input class="input" id="nmYr" placeholder="e.g. Choir Prefect — 2026"></div>' +
        '<div class="field"><label class="lbl">Current responsibilities (one per line — Title | Term)</label>' +
        '<textarea class="input" id="nmResp" placeholder="Sacristan | Annual Duty Office"></textarea></div>' +
        '<div class="field"><label class="lbl">Short biography</label><textarea class="input" id="nmBio"></textarea></div>' +
        '<button class="btn" id="nmPhoto">📷 Add photo</button>' +
        '<p class="hint">Signs in with the default password (<b>' + ui.esc(config.DEFAULT_PASSWORD) + '</b>) and must change it at first login. Every detail appears on the profile card.</p></div>',
      onMount: (r) => {
        r._photo = "";
        r.querySelector("#nmPhoto").addEventListener("click", () => ui.pickImage(src => { r._photo = src; ui.toast("Photo attached", "ok"); }));
        ui.wireAddOption(r.querySelector("#nmD"), "diocese");
        ui.wireAddOption(r.querySelector("#nmB"), "batch");
        ui.wireAddOption(r.querySelector("#nmH"), "batchname");
      },
      onOk: (r) => {
        const v = (id) => document.getElementById(id).value.trim();
        if (!v("nmN") || !v("nmU")) { ui.toast("Name and username are required.", "err"); return; }
        if (users.byUsername(v("nmU"))) { ui.toast("Username already taken.", "err"); return; }
        const nu = users.add({
          name: v("nmN"), username: v("nmU").toLowerCase(), role: document.getElementById("nmR").value,
          batch: document.getElementById("nmB").value, house: document.getElementById("nmH").value
        });
        users.update(nu.id, {
          houseName: v("nmHN"), diocese: document.getElementById("nmD").value,
          baptismName: v("nmBap"), address: v("nmAddr"),
          seminaryId: v("nmSid") || undefined,
          birthDate: v("nmBd"), birthday: util.mdOf(v("nmBd")), feastDay: v("nmFd"), phone: v("nmP"), email: v("nmE"),
          bio: v("nmBio"), photo: r._photo || "",
          semesterDuty: v("nmSem"), yearlyDuty: v("nmYr"),
          responsibilities: (v("nmResp") || "").split("\n").map(s => s.trim()).filter(Boolean).map(l => {
            const q = l.split("|");
            return { title: (q[0] || "").trim(), term: (q[1] || "Current Responsibility").trim(), current: true };
          })
        });
        audit.log(auth.user().name, "Added new member: " + v("nmN"));
        ui.closeModal(); ui.toast("Member added — profile is live", "ok");
        Rooh.nav("#/directory/" + nu.id);
      }
    });
  }

  function memberPicker(photoOnly) {
    const list = users.active().filter(u => u.role !== "viewer" && auth.canManageUser(u)).sort((a, b) => a.name.localeCompare(b.name));
    ui.sheet(
      '<div class="kicker">' + (photoOnly ? "Whose photo do you want to update?" : "Whose profile do you want to update?") + '</div>' +
      '<input class="input mt-14" id="mpQ" placeholder="🔍 Search member">' +
      '<div class="list mt-14" id="mpList"></div>',
      (root) => {
        function draw() {
          const q = (root.querySelector("#mpQ").value || "").toLowerCase();
          root.querySelector("#mpList").innerHTML = list.filter(u => !q || u.name.toLowerCase().includes(q))
            .slice(0, 40).map(u => '<div class="row" data-mp="' + u.id + '"><div class="row-main">' + ui.avatar(u) +
              '<div><div class="nm">' + ui.esc(u.name) + '</div><div class="meta">' +
              ui.esc([auth.roleById(u.role).label, u.batch].filter(Boolean).join(" · ")) + '</div></div></div>' +
              '<span class="pill sm">' + (photoOnly ? "📷" : "✏️") + '</span></div>').join("");
          root.querySelectorAll("[data-mp]").forEach(el => el.addEventListener("click", () => {
            const u = users.byId(el.dataset.mp);
            ui.closeSheet();
            if (photoOnly) {
              ui.pickImage((src) => {
                users.update(u.id, { photo: src });
                audit.log(auth.user().name, "Updated photo of " + u.name);
                ui.toast("Photo updated", "ok");
                Rooh.nav("#/directory/" + u.id);
              });
            } else Rooh.directory.editModal(u, auth.user());
          }));
        }
        root.querySelector("#mpQ").addEventListener("input", draw);
        draw();
      });
  }

  /* ============================================================
     BROADCAST — send a notification
     ============================================================ */
  Rooh.views.broadcast = function () {
    if (!auth.can("notify.send")) { ui.toast("You can't send notifications.", "err"); Rooh.nav("#/dashboard"); return; }
    Rooh.live(false);
    const me = auth.user();
    const selBatches = new Set();
    const selUsers = new Set();

    Rooh.render(
      ui.back("Notifications", "#/notifications") +
      '<div class="glass card-lg" data-reveal>' +
      '<div class="kicker">New notification</div>' +
      '<h2 style="font-family:var(--font-display);font-size:24px;margin-top:4px">Send to the house</h2>' +
      '<div class="stack mt-14">' +
      '<div class="field"><label class="lbl">Title *</label><input class="input" id="brT" placeholder="e.g. Choir practice moved"></div>' +
      '<div class="field"><label class="lbl">Message *</label><textarea class="input" id="brM" style="min-height:110px"></textarea></div>' +
      '<div class="field"><label class="lbl">Delivery method</label>' +
      '<div class="seg" id="brVia"><button data-v="inapp" class="on">📱 In-app</button><button data-v="email">✉️ Email</button><button data-v="both">📱＋✉️ Both</button></div></div>' +
      (auth.can("notify.anon") ? '<label class="check" id="brAnonWrap"><input type="checkbox" id="brAnon">' +
        '<span>🎭 Send without my name (anonymous)</span></label>' +
        '<p class="hint">The receivers see “Anonymous member” and a message number. The Administrator can still trace the number back to you.</p>' : "") +
      '</div></div>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="kicker">Recipients</div>' +
      '<div class="seg mt-8" id="brWho">' +
      [["all", "Entire seminary"], ["brother", "All brothers"], ["father", "All fathers"], ["staff", "All staff"], ["batch", "Batches"], ["one", "Individuals"]]
        .map((w, i) => '<button data-w="' + w[0] + '" class="' + (i === 0 ? "on" : "") + '">' + w[1] + '</button>').join("") +
      '</div>' +
      '<div id="brPick" class="mt-14"></div>' +
      '<div class="tiny faint mt-8" id="brCount"></div>' +
      '</div>' +
      '<button class="btn btn-primary btn-block mt-14" id="brSend">✉️ Send notification</button>');

    let via = "inapp", who = "all";

    function pool() {
      const base = users.active().filter(u => u.role !== "viewer");
      if (who === "all") return base;
      if (who === "batch") return base.filter(u => selBatches.has(u.batch));
      if (who === "one") return base.filter(u => selUsers.has(u.id));
      return base.filter(u => u.role === who);
    }
    function drawPick() {
      const host = document.getElementById("brPick");
      if (who === "batch") {
        host.innerHTML = '<div class="grid grid-2">' + config.BATCHES.map(b =>
          '<label class="check"><input type="checkbox" data-bb="' + ui.esc(b) + '" ' + (selBatches.has(b) ? "checked" : "") + '>' +
          '<span>' + ui.esc(b) + '</span><span class="pill sm">' + users.byBatch(b).length + '</span></label>').join("") + '</div>';
        host.querySelectorAll("[data-bb]").forEach(i => i.addEventListener("change", () => {
          i.checked ? selBatches.add(i.dataset.bb) : selBatches.delete(i.dataset.bb);
          count();
        }));
      } else if (who === "one") {
        const list = users.active().filter(u => u.role !== "viewer").sort((a, b) => a.name.localeCompare(b.name));
        host.innerHTML = '<input class="input" id="brQ" placeholder="🔍 Search member"><div class="pick-list mt-8" id="brUsers" style="max-height:260px;overflow:auto"></div>';
        const draw = () => {
          const q = (document.getElementById("brQ").value || "").toLowerCase();
          document.getElementById("brUsers").innerHTML = list.filter(u => !q || u.name.toLowerCase().includes(q)).slice(0, 60)
            .map(u => '<label class="check"><input type="checkbox" data-uu="' + u.id + '" ' + (selUsers.has(u.id) ? "checked" : "") + '>' +
              '<span class="clip">' + ui.esc(u.name) + '</span></label>').join("");
          document.querySelectorAll("[data-uu]").forEach(i => i.addEventListener("change", () => {
            i.checked ? selUsers.add(i.dataset.uu) : selUsers.delete(i.dataset.uu);
            count();
          }));
        };
        document.getElementById("brQ").addEventListener("input", draw);
        draw();
      } else host.innerHTML = "";
      count();
    }
    function count() {
      document.getElementById("brCount").textContent = pool().length + " recipient(s) selected";
    }
    document.querySelectorAll("#brVia button").forEach(b => b.addEventListener("click", () => {
      via = b.dataset.v;
      document.querySelectorAll("#brVia button").forEach(x => x.classList.toggle("on", x === b));
    }));
    document.querySelectorAll("#brWho button").forEach(b => b.addEventListener("click", () => {
      who = b.dataset.w;
      document.querySelectorAll("#brWho button").forEach(x => x.classList.toggle("on", x === b));
      drawPick();
    }));
    drawPick();

    document.getElementById("brSend").addEventListener("click", () => {
      const t = document.getElementById("brT").value.trim(), m = document.getElementById("brM").value.trim();
      if (!t || !m) { ui.toast("Title and message are required.", "err"); return; }
      const list = pool();
      if (!list.length) { ui.toast("Choose at least one recipient.", "err"); return; }
      const anonEl = document.getElementById("brAnon");
      const anon = !!(anonEl && anonEl.checked);
      const n = notifs.send({
        recipients: list.map(u => u.id), title: t, message: m, by: me.name, via,
        type: "broadcast", anon: anon, senderId: me.id, senderName: me.name
      });
      audit.log(me.name, (anon ? "Sent an anonymous notification (" + notifs.lastCode + ") to " : "Sent a notification to ") + n + " member(s) via " + via);
      ui.toast("Sent to " + n + " member" + (n === 1 ? "" : "s") + (anon ? " · " + notifs.lastCode : ""), "ok");
      Rooh.live(true);
      setTimeout(() => Rooh.nav("#/notifications"), 500);
    });
  };

  /* ============================================================
     ANONYMOUS MESSAGE — Privacy-Preserving with Safe Traceability (Phase 6)
     Three linked references:
       Sender: SND-XXXXXX (confidential submission receipt)
       Recipient: RCV-XXXXXX (sees message, never sender)
       Administrator: ADM-XXXXXX (internal case tracking for audit)
     ============================================================ */
  Rooh.views.anon = function () {
    if (!auth.can("notify.anon")) { ui.toast("You can\u2019t send messages.", "err"); Rooh.nav("#/dashboard"); return; }
    Rooh.live(false);
    const me = auth.user();
    const picked = new Set();

    /* Load sender's private submission receipts from local storage */
    let myReceipts = [];
    try {
      myReceipts = JSON.parse(localStorage.getItem("rooh_anon_receipts:v1") || "[]");
    } catch (e) { myReceipts = []; }

    Rooh.render(
      ui.back("Notifications", "#/notifications") +
      '<div class="glass card-lg anon-card" data-reveal>' +
      '<div class="kicker">🎭 Confidential Communication</div>' +
      '<h2 style="font-family:var(--font-display);font-size:24px;margin-top:4px">' + ui.esc(Rooh.t("anon.title")) + '</h2>' +
      '<p class="muted mt-8" style="line-height:1.7">' + ui.esc(Rooh.t("anon.intro")) + '</p>' +

      '<div class="privacy-notice-box mt-14">' +
      '<div class="kicker" style="color:var(--gold)">🛡️ Three-Tier Privacy & Safety Policy</div>' +
      '<p class="tiny muted mt-6" style="line-height:1.6">' +
      '• <b>Recipient:</b> Receives reference <code class="code-sm">RCV-…</code>. Your identity is strictly withheld.<br>' +
      '• <b>Sender:</b> You receive a unique receipt <code class="code-sm">SND-…</code> to keep record of your note.<br>' +
      '• <b>Administration:</b> Managed via case number <code class="code-sm">ADM-…</code> in secure audit logs to prevent abusive misuse.' +
      '</p></div>' +

      '<div class="stack mt-14">' +
      '<div class="field"><label class="lbl">Subject / Title *</label><input class="input" id="anT" placeholder="e.g. Constructive feedback or prayer request" maxlength="70"></div>' +
      '<div class="field"><label class="lbl">Message *</label><textarea class="input" id="anM" style="min-height:120px" maxlength="900" placeholder="Type your message with fraternal charity…"></textarea></div>' +
      '</div></div>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="kicker">Who should receive it?</div>' +
      '<input class="input mt-8" id="anQ" placeholder="🔍 Search seminary members">' +
      '<div class="pick-list mt-8" id="anList" style="max-height:300px;overflow:auto"></div>' +
      '<div class="tiny faint mt-8" id="anCount">Nobody selected yet</div></div>' +
      '<button class="btn btn-primary btn-block mt-14" id="anSend">🎭 Submit Confidential Message</button>' +
      '<p class="hint mt-8">' + ui.esc(Rooh.t("anon.warning")) + '</p>' +

      /* Sender's private submission receipts history */
      (myReceipts.length ?
        '<div class="glass card-lg mt-20" data-reveal><div class="row-between">' +
        '<div class="kicker">My Submission Receipts</div><span class="pill sm">' + myReceipts.length + ' saved</span></div>' +
        '<div class="stack mt-14">' +
        myReceipts.slice(0, 10).map((rc, i) =>
          '<div class="row" style="padding:12px 14px"><div class="row-main">' +
          '<div><div class="kicker" style="color:var(--gold);font-family:monospace">' + ui.esc(rc.sndCode) + '</div>' +
          '<div style="font-weight:600;font-size:13.5px;margin-top:2px">' + ui.esc(rc.title || "Message") + '</div>' +
          '<div class="tiny faint">' + ui.relTime(rc.at) + ' · Sent to ' + (rc.recipientCount || 1) + ' member(s)</div></div></div>' +
          '<span class="pill sm green">Delivered</span></div>').join("") +
        '</div></div>' : ""));

    const list = users.active().filter(u => u.role !== "viewer" && u.id !== me.id)
      .sort((a, b) => a.name.localeCompare(b.name));

    function count() {
      document.getElementById("anCount").textContent =
        picked.size ? picked.size + " member" + (picked.size === 1 ? "" : "s") + " selected" : "Nobody selected yet";
    }
    function draw() {
      const q = (document.getElementById("anQ").value || "").toLowerCase();
      document.getElementById("anList").innerHTML = list
        .filter(u => !q || u.name.toLowerCase().includes(q) || (u.batch || "").toLowerCase().includes(q))
        .slice(0, 80).map(u => '<label class="check"><input type="checkbox" data-an="' + u.id + '" ' + (picked.has(u.id) ? "checked" : "") + '>' +
          '<span class="clip">' + ui.esc(u.name) + '</span><span class="pill sm">' + ui.esc(u.batch || auth.roleById(u.role).label) + '</span></label>').join("");
      document.querySelectorAll("[data-an]").forEach(i => i.addEventListener("change", () => {
        i.checked ? picked.add(i.dataset.an) : picked.delete(i.dataset.an);
        count();
      }));
      Motion.touchify(document.getElementById("anList"));
    }
    document.getElementById("anQ").addEventListener("input", draw);
    draw(); count();

    let lastSentAt = 0;
    document.getElementById("anSend").addEventListener("click", async () => {
      const now = Date.now();
      if (now - lastSentAt < 20000) {
        ui.toast("Please wait a moment before sending another message.", "err");
        return;
      }
      const t = document.getElementById("anT").value.trim();
      const m = document.getElementById("anM").value.trim();
      if (!t || !m) { ui.toast("Subject and message are required.", "err"); return; }
      if (!picked.size) { ui.toast("Choose at least one recipient.", "err"); return; }

      if (!await ui.confirmBox({
        title: "Send Confidential Message?",
        message: "Your name will never be shown to the recipient. You will receive an acknowledgment code for your personal records."
      })) return;

      lastSentAt = Date.now();
      const refs = notifs.genAnonRefs ? notifs.genAnonRefs() : null;

      notifs.send({
        recipients: Array.from(picked), title: t, message: m,
        via: "inapp", anon: true, senderId: me.id, senderName: me.name,
        refs: refs
      });

      const sndCode = refs ? refs.snd : notifs.lastCode;

      ui.modal({
        title: "Message Submitted Confidentially",
        okText: "Done",
        actions: true,
        cancelText: "Copy Reference",
        body: '<div class="conf-ok"><div class="conf-ok-ic">✅</div>' +
          '<p class="muted" style="line-height:1.7;margin-top:8px">Your message was securely dispatched to ' + picked.size + ' recipient(s).</p>' +
          '<div class="glass card mt-14" style="text-align:center;padding:16px">' +
          '<div class="kicker">Your Confidential Receipt Reference</div>' +
          '<div style="font-family:monospace;font-size:20px;font-weight:700;color:var(--gold);margin-top:6px;letter-spacing:1.5px">' + ui.esc(sndCode) + '</div>' +
          '<p class="tiny faint mt-6">Keep this reference if you ever need to identify your submission.</p>' +
          '</div></div>',
        onMount: (root) => {
          const cancelBtn = root.querySelector("[data-close]");
          if (cancelBtn) {
            cancelBtn.textContent = "📋 Copy Code";
            cancelBtn.removeAttribute("data-close");
            cancelBtn.addEventListener("click", () => {
              if (navigator.clipboard) {
                navigator.clipboard.writeText(sndCode).then(() => ui.toast("Receipt code copied", "ok"));
              } else {
                ui.toast("Code: " + sndCode, "ok");
              }
            });
          }
        },
        onOk: () => {
          ui.closeModal();
          Rooh.views.anon();
        }
      });
    });
  };

  /* ============================================================
     BATCHES & DIOCESES — owned by the Uploader
     ============================================================ */
  Rooh.views.batches = function () {
    if (!auth.can("batch.manage")) { ui.toast("Only the Uploader and Administrator manage batches.", "err"); Rooh.nav("#/dashboard"); return; }
    Rooh.live(false);
    const me = auth.user();
    const B = Rooh.batches, D = Rooh.dioceses, N = Rooh.batchNames;
    const ALUMNI = config.ALUMNI;
    const last = B.lastPromotion();
    const alumni = users.alumni();

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="book" data-lottie-speed="0.6"></div>' +
      '<div class="kicker">Uploader</div><h2>' + ui.esc(Rooh.t("batches.title")) + '</h2>' +
      '<p class="greet-sub">' + ui.esc(Rooh.t("batches.sub")) + '</p>' +
      '</section>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="row-between">' +
      '<div class="kicker">Year batches</div><button class="btn btn-sm btn-primary" id="bAdd">＋ New batch</button></div>' +
      '<div class="list mt-14" id="bList"></div>' +
      '<p class="hint mt-8">The order below is the order members move through. The last batch passes out to <b>Alumni</b>.</p></div>' +

      '<div class="glass card-lg mt-14 promote-card" data-reveal><div class="kicker">New academic year</div>' +
      '<h3 style="font-family:var(--font-display);font-size:21px;margin-top:6px">Move every batch up one year</h3>' +
      '<p class="muted mt-8" style="line-height:1.7">First Year becomes Second Year, Second becomes Third, and the final batch passes out and is listed as Alumni. One tap does the whole house.</p>' +
      (last ? '<p class="tiny faint mt-8">Last promotion: ' + ui.relTime(last.at) + ' — ' + ui.esc((last.steps || []).join(", ")) + '</p>' : "") +
      '<button class="btn btn-primary btn-block mt-14" id="bPromote">🎓 Promote the whole house</button>' +
      '<button class="btn btn-block mt-8" id="bMove">➡️ Move one batch to another</button></div>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="row-between">' +
      '<div class="kicker">Alumni · passed out</div><span class="pill sm">' + alumni.length + '</span></div>' +
      (alumni.length ? '<div class="chips mt-8">' + alumni.slice(0, 40).map(u =>
        '<span class="pill sm" data-nav="#/directory/' + u.id + '">' + ui.esc(u.name) + (u.alumniYear ? " · " + u.alumniYear : "") + '</span>').join("") + '</div>'
        : '<p class="muted mt-8">No one has passed out yet.</p>') + '</div>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="row-between">' +
      '<div class="kicker">Batch names</div><button class="btn btn-sm btn-primary" id="nAdd">＋ New batch name</button></div>' +
      '<div class="list mt-14" id="nList"></div>' +
      '<p class="hint mt-8">Every batch name added here appears in the <b>Batch name</b> list on member profiles.</p></div>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="row-between">' +
      '<div class="kicker">Dioceses</div><button class="btn btn-sm btn-primary" id="dAdd">＋ New diocese</button></div>' +
      '<div class="list mt-14" id="dList"></div>' +
      '<p class="hint mt-8">Every diocese added here appears in the diocese list on member profiles.</p></div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>');

    function drawB() {
      const list = B.all();
      document.getElementById("bList").innerHTML = list.map((b, i) =>
        '<div class="row" data-reveal="left" style="--i:' + i + '"><div class="row-main">' +
        '<div class="avatar">' + (i + 1) + '</div><div><div class="nm">' + ui.esc(b) + '</div>' +
        '<div class="meta">' + B.count(b) + ' members · next year → ' + ui.esc(B.next(b)) + '</div></div></div>' +
        '<span class="chips">' +
        (i > 0 ? '<button class="icon-btn sm" data-up="' + i + '" title="Move up">↑</button>' : "") +
        '<button class="icon-btn sm" data-edit="' + ui.esc(b) + '" title="Rename">✏️</button>' +
        '<button class="icon-btn sm" data-del="' + ui.esc(b) + '" title="Delete">🗑️</button></span></div>').join("")
        || ui.empty("🎓", "No batches yet", "Add the first year batch to begin.");
      wireB();
      Motion.mount(document.getElementById("bList"));
    }
    function wireB() {
      document.querySelectorAll("[data-up]").forEach(btn => btn.addEventListener("click", () => {
        const i = Number(btn.dataset.up), l = B.all();
        const t = l[i - 1]; l[i - 1] = l[i]; l[i] = t;
        B.reorder(l); drawB(); ui.toast("Order updated", "ok");
      }));
      document.querySelectorAll("[data-edit]").forEach(btn => btn.addEventListener("click", () => {
        const old = btn.dataset.edit;
        ui.modal({
          title: "Rename batch", subtitle: old, okText: "Save name",
          body: '<div class="field"><label class="lbl">Batch name</label><input class="input" id="bnN" value="' + ui.esc(old) + '"></div>' +
            '<p class="hint mt-8">Every member in this batch is updated automatically.</p>',
          onOk: () => {
            try {
              const n = B.rename(old, document.getElementById("bnN").value);
              audit.log(me.name, "Renamed batch " + old + " (" + n + " members updated)");
              ui.closeModal(); ui.toast("Batch renamed", "ok"); drawB();
            } catch (e) { ui.toast(e.message, "err"); }
          }
        });
      }));
      document.querySelectorAll("[data-del]").forEach(btn => btn.addEventListener("click", () => {
        const name = btn.dataset.del;
        const others = B.all().filter(b => b !== name);
        ui.modal({
          title: "Delete batch", subtitle: name + " · " + B.count(name) + " members", okText: "Delete batch", danger: true,
          body: '<p class="muted" style="line-height:1.7">Where should the members of this batch go?</p>' +
            '<div class="field mt-8"><select class="input" id="bDelTo"><option value="">No batch</option>' +
            others.map(b => '<option>' + ui.esc(b) + '</option>').join("") +
            '<option value="' + ALUMNI + '">' + ALUMNI + ' (passed out)</option></select></div>',
          onOk: () => {
            const to = document.getElementById("bDelTo").value;
            const n = B.remove(name, to);
            audit.log(me.name, "Deleted batch " + name + " (" + n + " members moved to " + (to || "no batch") + ")");
            ui.closeModal(); ui.toast("Batch deleted", "ok"); drawB();
          }
        });
      }));
    }
    function drawD() {
      const list = D.all();
      document.getElementById("dList").innerHTML = list.map((d, i) =>
        '<div class="row" data-reveal="left" style="--i:' + (i % 12) + '"><div class="row-main">' +
        '<div class="avatar">⛪</div><div><div class="nm">' + ui.esc(d) + '</div>' +
        '<div class="meta">' + D.count(d) + ' members</div></div></div>' +
        '<span class="chips"><button class="icon-btn sm" data-dedit="' + ui.esc(d) + '">✏️</button>' +
        '<button class="icon-btn sm" data-ddel="' + ui.esc(d) + '">🗑️</button></span></div>').join("");
      document.querySelectorAll("[data-dedit]").forEach(btn => btn.addEventListener("click", () => {
        const old = btn.dataset.dedit;
        ui.modal({
          title: "Rename diocese", subtitle: old, okText: "Save",
          body: '<div class="field"><input class="input" id="dnN" value="' + ui.esc(old) + '"></div>',
          onOk: () => {
            try {
              const n = D.rename(old, document.getElementById("dnN").value);
              audit.log(me.name, "Renamed diocese " + old + " (" + n + " profiles updated)");
              ui.closeModal(); ui.toast("Diocese renamed", "ok"); drawD();
            } catch (e) { ui.toast(e.message, "err"); }
          }
        });
      }));
      document.querySelectorAll("[data-ddel]").forEach(btn => btn.addEventListener("click", async () => {
        const name = btn.dataset.ddel;
        if (!await ui.confirmBox({ title: "Remove " + name + "?", message: "It disappears from the list of choices. Members already marked with it keep their diocese.", danger: true })) return;
        D.remove(name);
        audit.log(me.name, "Removed diocese " + name);
        ui.toast("Diocese removed", "ok"); drawD();
      }));
      Motion.mount(document.getElementById("dList"));
    }

    document.getElementById("bAdd").addEventListener("click", () => ui.modal({
      title: "New batch", okText: "Create batch",
      body: '<div class="field"><label class="lbl">Batch name *</label><input class="input" id="bNewN" placeholder="e.g. Fourth Year"></div>' +
        '<p class="hint mt-8">It is added at the end of the order. Use ↑ on the list to move it earlier.</p>',
      onOk: () => {
        try {
          const n = Rooh.batches.add(document.getElementById("bNewN").value);
          audit.log(me.name, "Created batch " + n);
          ui.closeModal(); ui.toast("Batch created", "ok"); drawB();
        } catch (e) { ui.toast(e.message, "err"); }
      }
    }));
    document.getElementById("dAdd").addEventListener("click", () => ui.modal({
      title: "New diocese", okText: "Add diocese",
      body: '<div class="field"><label class="lbl">Diocese *</label><input class="input" id="dNewN" placeholder="e.g. Khandwa"></div>',
      onOk: () => {
        try {
          const n = Rooh.dioceses.add(document.getElementById("dNewN").value);
          audit.log(me.name, "Added diocese " + n);
          ui.closeModal(); ui.toast("Diocese added", "ok"); drawD();
        } catch (e) { ui.toast(e.message, "err"); }
      }
    }));
    document.getElementById("bPromote").addEventListener("click", async () => {
      const l = B.all();
      const preview = l.map((b, i) => b + " → " + (i === l.length - 1 ? ALUMNI : l[i + 1]) + " (" + B.count(b) + ")").join(" · ");
      if (!await ui.confirmBox({
        title: "Promote the whole house?",
        message: "Everyone moves up one year — " + preview + ". The last batch is marked as Alumni. This is saved permanently."
      })) return;
      const r = B.promoteAll();
      audit.log(me.name, "Promoted the whole house — " + (r.steps.join(", ") || "nothing to move"));
      ui.toast(r.promoted + " promoted · " + r.alumni + " passed out", "ok");
      Rooh.route();
    });
    document.getElementById("bMove").addEventListener("click", () => {
      const l = B.all();
      ui.modal({
        title: "Move one batch", okText: "Move batch",
        body: '<div class="grid grid-2">' +
          '<div class="field"><label class="lbl">From</label><select class="input" id="mvF">' +
          l.map(b => '<option>' + ui.esc(b) + '</option>').join("") + '</select></div>' +
          '<div class="field"><label class="lbl">To</label><select class="input" id="mvT">' +
          l.map(b => '<option>' + ui.esc(b) + '</option>').join("") +
          '<option value="' + ALUMNI + '">' + ALUMNI + ' (passed out)</option></select></div></div>',
        onOk: () => {
          const f = document.getElementById("mvF").value, t = document.getElementById("mvT").value;
          if (f === t) { ui.toast("Choose two different batches.", "err"); return; }
          const n = B.move(f, t);
          audit.log(me.name, "Moved " + n + " member(s) from " + f + " to " + t);
          ui.closeModal(); ui.toast(n + " member" + (n === 1 ? "" : "s") + " moved", "ok");
          Rooh.route();
        }
      });
    });
    /* ---------- batch names: add · rename · delete ---------- */
    function drawN() {
      const list = N.all();
      document.getElementById("nList").innerHTML = list.map((n, i) =>
        '<div class="row" data-reveal="left" style="--i:' + (i % 12) + '"><div class="row-main">' +
        '<div class="avatar">🏠</div><div><div class="nm">' + ui.esc(n) + '</div>' +
        '<div class="meta">' + N.count(n) + ' members</div></div></div>' +
        '<span class="chips"><button class="icon-btn sm" data-nedit="' + ui.esc(n) + '">✏️</button>' +
        '<button class="icon-btn sm" data-ndel="' + ui.esc(n) + '">🗑️</button></span></div>').join("")
        || ui.empty("🏠", "No batch names yet", "Add the first batch name to begin.");

      document.querySelectorAll("[data-nedit]").forEach(btn => btn.addEventListener("click", () => {
        const old = btn.dataset.nedit;
        ui.modal({
          title: "Rename batch name", subtitle: old, okText: "Save name",
          body: '<div class="field"><label class="lbl">Batch name</label><input class="input" id="nnN" value="' + ui.esc(old) + '"></div>' +
            '<p class="hint mt-8">Every member carrying this batch name is updated automatically.</p>',
          onOk: () => {
            try {
              const c = N.rename(old, document.getElementById("nnN").value);
              audit.log(me.name, "Renamed batch name " + old + " (" + c + " members updated)");
              ui.closeModal(); ui.toast("Batch name renamed", "ok"); drawN();
            } catch (e) { ui.toast(e.message, "err"); }
          }
        });
      }));
      document.querySelectorAll("[data-ndel]").forEach(btn => btn.addEventListener("click", () => {
        const name = btn.dataset.ndel;
        const others = N.all().filter(x => x !== name);
        ui.modal({
          title: "Delete batch name", subtitle: name + " · " + N.count(name) + " members", okText: "Delete", danger: true,
          body: '<p class="muted" style="line-height:1.7">Which batch name should these members carry instead?</p>' +
            '<div class="field mt-8"><select class="input" id="nDelTo"><option value="">— none</option>' +
            others.map(x => '<option>' + ui.esc(x) + '</option>').join("") + '</select></div>',
          onOk: () => {
            const to = document.getElementById("nDelTo").value;
            const c = N.remove(name, to);
            audit.log(me.name, "Deleted batch name " + name + " (" + c + " members moved)");
            ui.closeModal(); ui.toast("Batch name deleted", "ok"); drawN();
          }
        });
      }));
      Motion.mount(document.getElementById("nList"));
    }
    document.getElementById("nAdd").addEventListener("click", () => {
      ui.modal({
        title: "New batch name", okText: "Add batch name",
        body: '<div class="field"><label class="lbl">Batch name</label><input class="input" id="nNewN" placeholder="e.g. Benjamins"></div>',
        onOk: () => {
          try {
            const n = N.add(document.getElementById("nNewN").value);
            audit.log(me.name, "Added batch name " + n);
            ui.closeModal(); ui.toast("Batch name added", "ok"); drawN();
          } catch (e) { ui.toast(e.message, "err"); }
        }
      });
    });

    drawB(); drawN(); drawD();
  };


  /* ============================================================
     PHOTOS BY ROLL NUMBER
     ------------------------------------------------------------
     One page, every face. The Uploader picks a batch, sees every
     roll number in it, and attaches each photograph right here —
     no opening a single profile. Photographs save the moment they
     are chosen. A whole folder can be dropped in at once and the
     app matches each file to its roll number by the file name.
     ============================================================ */
  Rooh.views.rollphotos = function () {
    if (!auth.can("directory.edit")) {
      ui.toast("Only the Uploader and the Administrator manage member photographs.", "err");
      Rooh.nav("#/dashboard"); return;
    }
    Rooh.live(false);
    const me = auth.user();
    const ALUMNI = config.ALUMNI;

    let fBatch = "all", q = "", onlyMissing = false;

    /* the people this account is actually allowed to touch */
    const roster = () => users.active()
      .filter(u => u.role !== "viewer" && auth.canManageUser(u));

    const rollKey = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const rollNum = (v) => { const m = String(v || "").match(/(\d+)\s*$/); return m ? String(+m[1]) : ""; };
    const byRoll = (a, b) => {
      const na = +(rollNum(a.seminaryId) || 1e9), nb = +(rollNum(b.seminaryId) || 1e9);
      return na - nb || a.name.localeCompare(b.name);
    };

    function shown() {
      const t = q.trim().toLowerCase();
      return roster().filter(u =>
        (fBatch === "all" || (fBatch === "none" ? !u.batch || u.batch === "—" : u.batch === fBatch)) &&
        (!onlyMissing || !u.photo) &&
        (!t || (u.name + " " + (u.seminaryId || "") + " " + (u.house || "")).toLowerCase().includes(t))
      ).sort(byRoll);
    }

    const batchList = config.BATCHES.concat([ALUMNI]);

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="spark" data-lottie-speed="0.6"></div>' +
      '<div class="kicker">Upload Centre</div><h2>Photos by Roll Number</h2>' +
      '<p class="greet-sub">Every roll number on one page. Tap a face to attach its photograph — it saves at once.</p>' +
      '</section>' +

      '<div class="stat-grid mt-14" id="rpStats"></div>' +

      '<div class="glass card mt-14" data-reveal>' +
      '<div class="grid grid-2">' +
      '<div class="field"><label class="lbl">Batch</label><select class="input" id="rpB">' +
      '<option value="all">All batches</option>' +
      batchList.map(x => '<option>' + ui.esc(x) + '</option>').join("") +
      '<option value="none">— No batch</option></select></div>' +
      '<div class="field"><label class="lbl">Search</label><input class="input" id="rpQ" placeholder="🔍 Roll no or name"></div>' +
      '</div>' +
      '<label class="check mt-8"><input type="checkbox" id="rpMiss"><span>Show only the people still without a photograph</span></label>' +
      '<button class="btn btn-primary btn-block mt-14" id="rpBulk">📁 Add a whole folder — matched by file name</button>' +
      '<p class="hint mt-8">Name each file after its roll number — <b>RMS-2401.jpg</b>, <b>2401.png</b> — and every photograph lands on the right person by itself.</p>' +
      '</div>' +

      '<div class="roll-grid mt-14" id="rpGrid"></div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>');

    /* ---------- drawing ---------- */
    function drawStats() {
      const all = roster();
      const withP = all.filter(u => u.photo).length;
      document.getElementById("rpStats").innerHTML =
        [["👥", all.length, "People"], ["\u2705", withP, "With photo"], ["\u2b55", all.length - withP, "Still missing"]]
          .map((s, i) => '<div class="stat" data-reveal="zoom" style="--i:' + i + '"><div class="ico">' + s[0] + '</div>' +
            '<div class="num">' + s[1] + '</div><div class="cap">' + s[2] + '</div></div>').join("");
    }

    function draw() {
      const list = shown();
      const host = document.getElementById("rpGrid");
      host.innerHTML = list.length ? list.map((u, i) =>
        '<div class="roll-cell' + (u.photo ? " has" : "") + '" data-reveal="zoom" style="--i:' + (i % 12) + '">' +
        '<button class="roll-photo" data-pick="' + u.id + '" title="Attach a photograph">' +
        '<img src="' + users.photoOf(u) + '" alt="' + ui.esc(u.name) + '" loading="lazy">' +
        '<span class="roll-cam">' + (u.photo ? "🔄" : "📷") + '</span></button>' +
        '<input class="input roll-no" data-roll="' + u.id + '" value="' + ui.esc(u.seminaryId || "") + '" placeholder="Roll no">' +
        '<div class="roll-name" title="' + ui.esc(u.name) + '">' + ui.esc(u.name) + '</div>' +
        '<div class="roll-meta">' + ui.esc(u.batch || "—") + '</div>' +
        (u.photo ? '<button class="roll-clear" data-clear="' + u.id + '">Remove photo</button>' : '<div class="roll-none">No photo yet</div>') +
        '</div>').join("")
        : ui.empty("📸", "Nobody here", "Try another batch, or clear the search.");

      host.querySelectorAll("[data-pick]").forEach(btn => btn.addEventListener("click", () => {
        const u = users.byId(btn.dataset.pick);
        ui.pickImage((src) => {
          users.update(u.id, { photo: src });
          audit.log(me.name, "Added the photograph of " + u.name + " (" + (u.seminaryId || "no roll no") + ")");
          ui.toast(u.name + " — photograph saved", "ok");
          drawStats(); draw();
        });
      }));

      host.querySelectorAll("[data-clear]").forEach(btn => btn.addEventListener("click", async () => {
        const u = users.byId(btn.dataset.clear);
        if (!await ui.confirmBox({ message: "Remove the photograph of " + u.name + "?", danger: true })) return;
        users.update(u.id, { photo: "" });
        audit.log(me.name, "Removed the photograph of " + u.name);
        ui.toast("Photograph removed", "ok");
        drawStats(); draw();
      }));

      host.querySelectorAll("[data-roll]").forEach(inp => inp.addEventListener("change", () => {
        const u = users.byId(inp.dataset.roll);
        const v = inp.value.trim();
        const clash = roster().find(x => x.id !== u.id && rollKey(x.seminaryId) && rollKey(x.seminaryId) === rollKey(v));
        if (clash) { ui.toast("Roll no " + v + " already belongs to " + clash.name + ".", "err"); inp.value = u.seminaryId || ""; return; }
        users.update(u.id, { seminaryId: v });
        audit.log(me.name, "Set the roll number of " + u.name + " to " + v);
        ui.toast("Roll number saved", "ok");
      }));

      Motion.mount(host);
    }

    /* ---------- a whole folder at once ---------- */
    function shrink(dataUrl, max, cb) {
      const img = new Image();
      img.onload = function () {
        const sc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        try { cb(c.toDataURL("image/jpeg", 0.78)); } catch (e) { cb(dataUrl); }
      };
      img.onerror = () => cb(dataUrl);
      img.src = dataUrl;
    }

    function bulk(files) {
      const people = roster();
      const exact = {}, loose = {}, dupe = {};
      people.forEach(u => {
        const k = rollKey(u.seminaryId);
        if (k) exact[k] = u;
        const n = rollNum(u.seminaryId);
        if (n) { if (loose[n]) dupe[n] = true; else loose[n] = u; }
      });

      let done = 0, missed = [];
      const total = files.length;
      ui.toast("Reading " + total + " file" + (total === 1 ? "" : "s") + "\u2026");

      files.forEach(f => {
        const stem = f.name.replace(/\.[^.]+$/, "");
        const k = rollKey(stem), n = rollNum(stem);
        const u = exact[k] || (n && !dupe[n] ? loose[n] : null);
        if (!u) { missed.push(f.name); finish(); return; }
        const fr = new FileReader();
        fr.onload = () => shrink(fr.result, 460, (src) => {
          users.update(u.id, { photo: src });
          done++; finish();
        });
        fr.onerror = () => { missed.push(f.name); finish(); };
        fr.readAsDataURL(f);
      });

      let seen = 0;
      function finish() {
        if (++seen < total) return;
        audit.log(me.name, "Added " + done + " member photographs by roll number");
        ui.toast(done + " photograph" + (done === 1 ? "" : "s") + " matched and saved" +
          (missed.length ? " \u00b7 " + missed.length + " unmatched" : ""), done ? "ok" : "err");
        if (missed.length) ui.modal({
          title: "Files with no matching roll number", okText: "Close", onOk: () => ui.closeModal(),
          body: '<p class="muted" style="line-height:1.7">These files did not match any roll number on this page. Rename them after the roll number and try again.</p>' +
            '<div class="chips mt-8">' + missed.slice(0, 40).map(x => '<span class="pill sm">' + ui.esc(x) + '</span>').join("") + '</div>'
        });
        drawStats(); draw();
      }
      if (!total) return;
    }

    document.getElementById("rpBulk").addEventListener("click", () => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
      inp.addEventListener("change", () => {
        const files = Array.prototype.slice.call(inp.files || []);
        if (files.length) bulk(files);
      });
      inp.click();
    });

    document.getElementById("rpB").addEventListener("change", (e) => { fBatch = e.target.value; draw(); });
    document.getElementById("rpQ").addEventListener("input", (e) => { q = e.target.value; draw(); });
    document.getElementById("rpMiss").addEventListener("change", (e) => { onlyMissing = e.target.checked; draw(); });

    drawStats(); draw();
  };

  /* documents / chronicle modals are reused by the Upload Centre */
  Rooh.content = { docModal, chModal, albumModal, noticeModal };
})();
