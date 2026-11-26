/* ============================================================
   Rooh — Directory module
   The community, divided by role, with photographs.
   • Scroll-reveal feed: each profile fades / softens as it moves
     away from the centre of the screen (above and below)
   • Tap a card → it flips and shows the deeper details
   • The front keeps only what matters at a glance
   • Search, role filter, batch filter, card / list view
   • Uploaders & Administrators can edit profiles and photos
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, duties, ui, util, config } = Rooh;

  /* System control accounts (Administrator, Uploader, Work Master, Vehicle Master,
     Display Board) are excluded from the community Directory. */
  const HIDDEN_ROLES = ["admin", "uploader", "workmaster", "vehiclemaster", "viewer", "public"];
  const ROLE_ORDER = ["father", "staff", "brother"];
  const ROLE_TITLE = {
    father: "Fathers & Formation Staff",
    staff: "Non-Teaching Staff",
    brother: "Brothers"
  };

  let state = { q: "", role: "all", batch: "all", view: "cards" };

  /* ---------------- front / back of a profile card ---------------- */
  const isGuest = () => auth.isPublic();

  function pcard(u, i) {
    /* A guest may see the community — the front of the card only.
       The card does not flip and no personal detail is exposed. */
    if (isGuest()) {
      return '<div class="pcard guest-card" data-fade data-reveal="zoom" style="--i:' + (i % 8) + '">' +
        '<div class="flip-face front glass">' +
        '<span class="pcard-hint locked">🔒 members only</span>' +
        '<div class="pcard-photo"><img src="' + users.photoOf(u) + '" alt="' + ui.esc(u.name) + '" loading="lazy"></div>' +
        '<div class="pcard-front-body">' +
        '<div class="pcard-name">' + ui.esc(u.name) + '</div>' +
        '<div class="pcard-role">' + ui.esc(auth.roleById(u.role).label) + '</div>' +
        '<div class="pcard-line">' + ui.esc(u.batch || "") + '</div>' +
        '<div class="guest-lock">Sign in to see the full details</div>' +
        '</div></div></div>';
    }
    const lead = duties.forUser(u.id).some(d => d.leader === u.id);
    const todays = duties.forUser(u.id).filter(d => ui.isToday(d.date));
    const resp = (u.responsibilities || []).filter(r => r.current);
    return '' +
      '<div class="flip pcard" data-fade data-reveal="zoom" style="--i:' + (i % 8) + '">' +
      '<div class="flip-inner">' +

      /* ---------- FRONT — only the important details ---------- */
      '<div class="flip-face front glass">' +
      '<span class="pcard-hint">tap to flip ⟲</span>' +
      (lead ? '<span class="pcard-lead pill lead sm">★ Leader</span>' : "") +
      '<div class="pcard-photo"><img src="' + users.photoOf(u) + '" alt="' + ui.esc(u.name) + '" loading="lazy"></div>' +
      '<div class="pcard-front-body">' +
      '<div class="pcard-name">' + ui.esc(u.name) + '</div>' +
      '<div class="pcard-role">' + ui.esc(auth.roleById(u.role).label) + '</div>' +
      '<div class="pcard-line">' + ui.esc([u.batch, u.house !== "—" ? u.house : ""].filter(Boolean).join(" · ") || u.houseName || "") + '</div>' +
      (todays.length ? '<div class="chips" style="margin-top:9px"><span class="pill green sm">on duty today</span></div>' : "") +
      '</div></div>' +

      /* ---------- BACK — the balance of the details ---------- */
      '<div class="flip-face back glass pcard-back">' +
      '<div class="row-between"><h4>' + ui.esc(u.name) + '</h4><span class="pill sm">⟲</span></div>' +
      '<div class="chips" style="margin:8px 0 10px">' + ui.roleChip(u.role) + ui.mgmtChips(u) + '</div>' +
      '<div class="kv"><span class="k">Seminary ID</span><span class="v">' + ui.esc(u.seminaryId) + '</span></div>' +
      (u.batch ? '<div class="kv"><span class="k">Batch</span><span class="v">' + ui.esc(u.batch) + '</span></div>' : "") +
      '<div class="kv"><span class="k">Batch name</span><span class="v">' + ui.esc(u.house || "—") + '</span></div>' +
      '<div class="kv"><span class="k">Family name</span><span class="v">' + ui.esc(u.houseName || "—") + '</span></div>' +
      (u.baptismName ? '<div class="kv"><span class="k">Baptism name</span><span class="v">' + ui.esc(u.baptismName) + '</span></div>' : "") +
      (u.address ? '<div class="kv"><span class="k">Address</span><span class="v">' + ui.esc(u.address) + '</span></div>' : "") +
      '<div class="kv"><span class="k">Diocese</span><span class="v">' + ui.esc(u.diocese || "—") + '</span></div>' +
      '<div class="kv"><span class="k">Birthday</span><span class="v">🎂 ' + ui.fmtBirth(u) + '</span></div>' +
      '<div class="kv"><span class="k">Feast day</span><span class="v">✨ ' + ui.fmtMD(u.feastDay) + '</span></div>' +
      (u.alumni ? '<div class="kv"><span class="k">Standing</span><span class="v">🎓 Alumnus' + (u.alumniYear ? " · " + u.alumniYear : "") + '</span></div>' : "") +
      (u.semesterDuty ? '<div class="kv"><span class="k">Semester duty</span><span class="v">📗 ' + ui.esc(u.semesterDuty) + '</span></div>' : "") +
      (u.yearlyDuty ? '<div class="kv"><span class="k">Yearly duty</span><span class="v">📘 ' + ui.esc(u.yearlyDuty) + '</span></div>' : "") +
      (resp.length ? '<div class="kicker" style="margin-top:12px">Responsibilities</div>' +
        '<ul class="resp-list">' + resp.slice(0, 3).map(r =>
          '<li><b>' + ui.esc(r.title) + '</b><br><span class="tiny faint">' + ui.esc(r.term) + '</span></li>').join("") + '</ul>' : "") +
      '<button class="btn btn-sm btn-primary flip-btn" style="width:100%;margin-top:12px" data-nav="#/directory/' + u.id + '">Open full profile →</button>' +
      '</div>' +

      '</div></div>';
  }

  function prow(u, i) {
    return '<div class="row" data-fade data-nav="#/directory/' + u.id + '" style="--i:' + (i % 10) + '">' +
      '<div class="row-main">' + ui.avatar(u) +
      '<div style="min-width:0"><div class="nm">' + ui.esc(u.name) + '</div>' +
      '<div class="meta">' + ui.esc([auth.roleById(u.role).label, u.batch, u.house !== "—" ? u.house : ""].filter(Boolean).join(" · ")) + '</div></div></div>' +
      '<span class="pill sm">' + ui.esc(u.seminaryId) + '</span></div>';
  }

  /* ---------------- list view ---------------- */
  Rooh.views.directory = function (params) {
    const guest = isGuest();
    if (params && params[0]) {
      if (guest) { ui.toast("Sign in to open a full profile.", "err"); Rooh.nav("#/directory"); return; }
      return profile(params[0]);
    }
    Rooh.live(false);
    const canEdit = auth.can("directory.edit");

    const all = users.active().filter(u => HIDDEN_ROLES.indexOf(u.role) < 0);
    const roleCounts = {};
    ROLE_ORDER.forEach(r => roleCounts[r] = all.filter(u => u.role === r).length);

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="dove" data-lottie-speed="0.55"></div>' +
      '<div class="kicker">Directory</div><h2>' + ui.esc(Rooh.t("directory.title")) + '</h2>' +
      '<p class="greet-sub">' + all.length + ' ' + ui.esc(Rooh.t("directory.sub")) + ' ' +
      (guest ? "You are viewing as a guest: names and roles only." : "Tap any card to flip it over.") + '</p>' +
      '<div class="chips hero-badges">' +
      ROLE_ORDER.filter(r => roleCounts[r]).map(r => '<span class="pill sm">' + auth.roleById(r).icon + ' ' + roleCounts[r] + '</span>').join("") +
      '</div></section>' +

      '<div class="dir-head glass">' +
      '<div class="dir-search-row">' +
      '<input class="input f1" id="dirSearch" placeholder="🔍 Search name, roll no, batch name or diocese" value="' + ui.esc(state.q) + '">' +
      '<button class="icon-btn" id="dirView" title="Switch view" aria-label="Switch view">' + (state.view === "cards" ? "☰" : "▦") + '</button>' +
      '</div>' +
      '<div class="dir-filters-row">' +
      '<div class="seg seg-compact" id="dirRole">' +
      '<button data-r="all" class="' + (state.role === "all" ? "on" : "") + '">All</button>' +
      ROLE_ORDER.filter(r => roleCounts[r]).map(r =>
        '<button data-r="' + r + '" class="' + (state.role === r ? "on" : "") + '">' + auth.roleById(r).icon + " " + ui.esc(auth.roleById(r).label.split(" ")[0]) + '</button>').join("") +
      '</div>' +
      '<div class="seg seg-compact" id="dirBatch">' +
      '<button data-b="all" class="' + (state.batch === "all" ? "on" : "") + '">All batches</button>' +
      config.BATCHES.concat(users.alumni().length ? [config.ALUMNI] : []).map(b =>
        '<button data-b="' + ui.esc(b) + '" class="' + (state.batch === b ? "on" : "") + '">' + ui.esc(b.replace(" Year", "")) + '</button>').join("") +
      '</div>' +
      '</div></div>' +

      (canEdit ? '<div class="grid grid-2 mt-8">' +
        '<button class="btn btn-primary" data-nav="#/upload/newmember">➕ Add new member</button>' +
        '<button class="btn" data-nav="#/upload/member">✏️ Edit existing member</button>' +
        (auth.can("batch.manage") ? '<button class="btn" data-nav="#/batches">🎓 Batches & dioceses</button>' : "") +
        '<button class="btn" id="dirDl">⬇️ Download roster</button></div>' : "") +
      (guest ? '<div class="glass card mt-14 guest-note" data-reveal>🔒 <b>Guest view.</b> Phone numbers, dioceses, birthdays, duties and responsibilities are kept for signed-in members. ' +
        '<button class="btn btn-sm btn-primary mt-8" id="guestLogin">Sign in to see everything</button></div>' : "") +
      '<div id="dirBody"></div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>'
    );

    function draw() {
      const q = state.q.trim().toLowerCase();
      const host = document.getElementById("dirBody");
      let pool = all.filter(u => {
        if (state.role !== "all" && u.role !== state.role) return false;
        if (state.batch !== "all" && u.batch !== state.batch) return false;
        if (!q) return true;
        return [u.name, u.username, u.house, u.diocese, u.seminaryId, u.houseName, u.baptismName, u.address]
          .some(v => String(v || "").toLowerCase().includes(q));
      });
      if (!pool.length) { host.innerHTML = ui.empty("🔍", "No members match", "Try a different name, role or batch."); return; }

      const groups = state.role === "all" ? ROLE_ORDER : [state.role];
      host.innerHTML = groups.map(r => {
        const list = pool.filter(u => u.role === r).sort((a, b) =>
          (a.batch || "").localeCompare(b.batch || "") || a.name.localeCompare(b.name));
        if (!list.length) return "";
        const inner = r === "brother" && state.batch === "all"
          ? config.BATCHES.concat(users.alumni().length ? [config.ALUMNI] : []).map(b => {
            const sub = list.filter(u => u.batch === b);
            if (!sub.length) return "";
            return '<div class="row-between" style="margin:16px 0 8px"><span class="kicker">' + ui.esc(b) + '</span>' +
              '<span class="tiny faint">' + sub.length + ' members</span></div>' +
              (state.view === "cards" ? '<div class="dir-grid">' + sub.map(pcard).join("") + '</div>'
                : '<div class="list">' + sub.map(prow).join("") + '</div>');
          }).join("")
          : (state.view === "cards" ? '<div class="dir-grid">' + list.map(pcard).join("") + '</div>'
            : '<div class="list">' + list.map(prow).join("") + '</div>');
        return '<div class="dir-role-band"><span class="nm">' + ui.esc(ROLE_TITLE[r] || auth.roleById(r).label) + '</span>' +
          '<span class="line"></span><span class="ct">' + list.length + '</span></div>' + inner;
      }).join("");
      Motion.mount(host);
    }

    const si = document.getElementById("dirSearch");
    si.addEventListener("input", () => { state.q = si.value; draw(); });
    document.querySelectorAll("#dirRole button").forEach(b => b.addEventListener("click", () => {
      state.role = b.dataset.r;
      document.querySelectorAll("#dirRole button").forEach(x => x.classList.toggle("on", x === b));
      document.getElementById("dirBatch").style.display = (state.role === "all" || state.role === "brother") ? "" : "none";
      draw();
    }));
    document.querySelectorAll("#dirBatch button").forEach(b => b.addEventListener("click", () => {
      state.batch = b.dataset.b;
      document.querySelectorAll("#dirBatch button").forEach(x => x.classList.toggle("on", x === b));
      draw();
    }));
    const dl = document.getElementById("dirDl");
    if (dl) dl.addEventListener("click", () => {
      ui.download("rooh-roster-" + util.todayStr() + ".csv", util.rosterCSV(), "text/csv");
      ui.toast("Roster downloaded — always up to date", "ok");
    });
    const gl = document.getElementById("guestLogin");
    if (gl) gl.addEventListener("click", () => { auth.signOut(); location.hash = "#/"; location.reload(); });
    document.getElementById("dirView").addEventListener("click", () => {
      state.view = state.view === "cards" ? "list" : "cards";
      document.getElementById("dirView").textContent = state.view === "cards" ? "☰" : "▦";
      draw();
    });
    draw();
  };

  /* ---------------- single profile ---------------- */
  function profile(id) {
    const u = users.byId(id);
    if (!u) { Rooh.render(ui.back("Directory", "#/directory") + ui.empty("❓", "Member not found")); return; }
    const me = auth.user();
    const isMe = me && me.id === u.id;
    const canEdit = auth.can("directory.edit");
    const mine = duties.forUser(u.id);
    const upcoming = mine.filter(d => d.date >= util.todayStr());
    const cur = (u.responsibilities || []).filter(r => r.current);
    const prev = (u.responsibilities || []).filter(r => !r.current);
    Rooh.live(false);

    Rooh.render(
      ui.back("Directory", "#/directory") +
      '<div class="glass prof-hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="rings" data-lottie-speed="0.5" style="right:-60px;top:-60px;opacity:.35"></div>' +
      '<div class="prof-photo"><img src="' + users.photoOf(u) + '" alt="' + ui.esc(u.name) + '"></div>' +
      '<div class="prof-name">' + ui.esc(u.name) + '</div>' +
      '<div class="chips" style="justify-content:center;margin-top:10px">' + ui.roleChip(u.role) + ui.mgmtChips(u) + '</div>' +
      '<div class="chips" style="justify-content:center;margin-top:8px">' +
      (u.batch ? '<span class="pill gold sm">' + ui.esc(u.batch) + '</span>' : "") +
      '<span class="pill sm">' + ui.esc(u.house) + '</span>' +
      '<span class="pill sm">' + ui.esc(u.seminaryId) + '</span></div>' +
      (u.bio ? '<p class="muted mt-14" style="line-height:1.7">' + ui.esc(u.bio) + '</p>' : "") +
      '</div>' +

      '<div class="grid grid-2 mt-14">' +
      '<div class="glass card" data-reveal="left"><div class="kicker">Personal</div>' +
      '<div class="kv"><span class="k">Batch name</span><span class="v">' + ui.esc(u.house || "—") + '</span></div>' +
      '<div class="kv"><span class="k">Family name</span><span class="v">' + ui.esc(u.houseName || "—") + '</span></div>' +
      (u.baptismName ? '<div class="kv"><span class="k">Baptism name</span><span class="v">' + ui.esc(u.baptismName) + '</span></div>' : "") +
      (u.address ? '<div class="kv"><span class="k">Address</span><span class="v">' + ui.esc(u.address) + '</span></div>' : "") +
      '<div class="kv"><span class="k">Diocese</span><span class="v">' + ui.esc(u.diocese || "—") + '</span></div>' +
      '<div class="kv"><span class="k">Birthday</span><span class="v">🎂 ' + ui.fmtBirth(u) + '</span></div>' +
      '<div class="kv"><span class="k">Feast day</span><span class="v">✨ ' + ui.fmtMD(u.feastDay) + '</span></div>' +
      (u.semesterDuty ? '<div class="kv"><span class="k">Semester duty</span><span class="v">📗 ' + ui.esc(u.semesterDuty) + '</span></div>' : "") +
      (u.yearlyDuty ? '<div class="kv"><span class="k">Yearly duty</span><span class="v">📘 ' + ui.esc(u.yearlyDuty) + '</span></div>' : "") +
      (u.phone ? '<div class="kv"><span class="k">Phone</span><span class="v">' + ui.esc(u.phone) + '</span></div>' : "") +
      (u.email ? '<div class="kv"><span class="k">Email</span><span class="v clip">' + ui.esc(u.email) + '</span></div>' : "") +
      '</div>' +
      '<div class="glass card" data-reveal="right"><div class="kicker">Seminary responsibilities</div>' +
      (cur.length ? '<ul class="resp-list">' + cur.map(r => '<li><b>' + ui.esc(r.title) + '</b><br><span class="tiny faint">' + ui.esc(r.term) + '</span></li>').join("") + '</ul>'
        : '<p class="muted tiny mt-8">No current responsibilities recorded.</p>') +
      (prev.length ? '<div class="kicker mt-14">Previous</div><ul class="resp-list">' +
        prev.map(r => '<li>' + ui.esc(r.title) + '<br><span class="tiny faint">' + ui.esc(r.term) + '</span></li>').join("") + '</ul>' : "") +
      '</div></div>' +

      ui.sect("Works & duties (" + upcoming.length + " upcoming)",
        '<button class="btn btn-sm" data-nav="#/duty/search/' + u.id + '">📅 All works by date</button>') +
      '<div class="stack">' + (mine.slice(0, 5).map((d, i) => Rooh.duty.card(d, i)).join("") || ui.empty("📋", "No works assigned")) + '</div>' +

      (canEdit ? '<div class="grid grid-2 mt-20">' +
        '<button class="btn btn-primary" id="pPhoto">📷 ' + (u.photo ? "Change" : "Upload") + ' photo</button>' +
        '<button class="btn" id="pEdit">✏️ Edit details</button>' +
        (u.photo ? '<button class="btn btn-ghost" id="pClear">Remove photo</button>' : "") +
        (isMe ? '<button class="btn" data-nav="#/account">⚙️ Account & password</button>' : "") +
        '</div>' : "")
    );

    if (!canEdit) return;
    document.getElementById("pPhoto").addEventListener("click", () => {
      ui.pickImage((dataUrl) => {
        users.update(u.id, { photo: dataUrl });
        Rooh.audit.log(me.name, "Updated the profile photo of " + u.name);
        ui.toast("Photo updated", "ok");
        Rooh.route();
      });
    });
    const pc = document.getElementById("pClear");
    if (pc) pc.addEventListener("click", () => {
      users.update(u.id, { photo: "" });
      ui.toast("Photo removed", "ok");
      Rooh.route();
    });
    const pe = document.getElementById("pEdit");
    if (pe) pe.addEventListener("click", () => editModal(u, me));
  }

  /* ---------------- edit profile details ----------------
     Everything about a member can be changed here: photograph,
     name, username, role, batch (including passing them out to
     Alumni), diocese, date of birth with the year, contact,
     duties and responsibilities.
     ---------------------------------------------------------- */
  function editModal(u, me) {
    if (!auth.canManageUser(u)) {
      ui.toast("Only the Administrator can edit an Administrator, Work Master, Vehicle Master or Uploader account.", "err");
      return;
    }
    const canAll = auth.can("directory.edit");
    const isAdmin = auth.can("users.manage") && auth.can("roles.manage");
    const canBatch = auth.can("batch.manage");
    const ALUMNI = config.ALUMNI;
    const dioceses = config.DIOCESES.slice();
    if (u.diocese && dioceses.indexOf(u.diocese) < 0) dioceses.unshift(u.diocese);
    const batchNames = config.BATCHNAMES.slice();
    if (u.house && u.house !== "—" && batchNames.indexOf(u.house) < 0) batchNames.unshift(u.house);

    ui.modal({
      title: "Edit profile", subtitle: u.name,
      okText: "Save profile",
      body:
        '<div class="stack">' +

        /* ---------- photograph ---------- */
        '<div class="edit-photo">' +
        '<div class="ep-img"><img id="epImg" src="' + users.photoOf(u) + '" alt=""></div>' +
        '<div class="ep-actions">' +
        '<button class="btn btn-sm btn-primary" id="epPick">📷 ' + (u.photo ? "Change" : "Add") + ' photo</button>' +
        '<button class="btn btn-sm" id="epClear">🗑️ Remove photo</button>' +
        '<div class="tiny faint">A square photograph looks best. It is stored inside the app.</div>' +
        '</div></div>' +

        (canAll ? '<div class="field"><label class="lbl">Full name</label><input class="input" id="eName" value="' + ui.esc(u.name) + '"></div>' : "") +
        (isAdmin ? '<div class="grid grid-2">' +
          '<div class="field"><label class="lbl">Username</label><input class="input" id="eUser" autocapitalize="none" value="' + ui.esc(u.username || "") + '"></div>' +
          '<div class="field"><label class="lbl">Seminary ID</label><input class="input" id="eSid" value="' + ui.esc(u.seminaryId || "") + '"></div>' +
          '</div>' +
          '<div class="field"><label class="lbl">Role</label><select class="input" id="eRole">' +
          auth.assignableRoles().map(r =>
            '<option value="' + r + '" ' + (u.role === r ? "selected" : "") + '>' + auth.roleById(r).icon + " " + auth.roleById(r).label + '</option>').join("") +
          '</select></div>' : "") +

        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Family name</label><input class="input" id="eHouseName" value="' + ui.esc(u.houseName || "") + '"></div>' +
        '<div class="field"><label class="lbl">Diocese</label><select class="input" id="eDiocese">' +
        dioceses.map(d => '<option ' + (u.diocese === d ? "selected" : "") + '>' + ui.esc(d) + '</option>').join("") +
        (canBatch ? '<option value="__new">＋ Add a new diocese…</option>' : "") + '</select></div>' +
        '</div>' +

        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Baptism name</label><input class="input" id="eBaptism" value="' + ui.esc(u.baptismName || "") + '" placeholder="e.g. John"></div>' +
        '<div class="field"><label class="lbl">Address</label><input class="input" id="eAddress" value="' + ui.esc(u.address || "") + '" placeholder="Home town, district, state"></div>' +
        '</div>' +

        (canAll ? '<div class="grid grid-2">' +
          '<div class="field"><label class="lbl">Batch</label><select class="input" id="eBatch"><option value="">—</option>' +
          config.BATCHES.map(b => '<option ' + (u.batch === b ? "selected" : "") + '>' + ui.esc(b) + '</option>').join("") +
          '<option value="' + ALUMNI + '" ' + (u.batch === ALUMNI || u.alumni ? "selected" : "") + '>' + ALUMNI + ' (passed out)</option>' +
          (canBatch ? '<option value="__new">＋ Add a new batch…</option>' : "") +
          '</select></div>' +
          '<div class="field"><label class="lbl">Batch name</label><select class="input" id="eHouse"><option value="">—</option>' +
          batchNames.map(h => '<option ' + (u.house === h ? "selected" : "") + '>' + ui.esc(h) + '</option>').join("") +
          (canBatch ? '<option value="__new">＋ Add a new batch name…</option>' : "") +
          '</select></div>' +
          '</div>' : "") +

        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Date of birth (with year)</label>' +
        '<input type="date" class="input" id="eBirthDate" value="' + ui.esc(u.birthDate || "") + '"></div>' +
        '<div class="field"><label class="lbl">Feast day (MM-DD)</label><input class="input" id="eFeast" value="' + ui.esc(u.feastDay || "") + '" placeholder="06-29"></div>' +
        '</div>' +
        '<p class="hint">No year on record? Leave the year blank-looking dates alone and set the day here: ' +
        '<input class="input inline-sm" id="eBirthday" value="' + ui.esc(u.birthday || "") + '" placeholder="MM-DD"></p>' +

        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Phone</label><input class="input" id="ePhone" value="' + ui.esc(u.phone || "") + '"></div>' +
        '<div class="field"><label class="lbl">Email</label><input class="input" id="eEmail" value="' + ui.esc(u.email || "") + '"></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Short biography</label><textarea class="input" id="eBio" placeholder="A line or two about this member">' + ui.esc(u.bio || "") + '</textarea></div>' +

        (canAll ? '<div class="gold-line"></div><div class="kicker mb-8">Office duties</div>' +
          '<div class="field"><label class="lbl">📗 Semester office duty</label>' +
          '<input class="input" id="eSemDuty" value="' + ui.esc(u.semesterDuty || "") + '" placeholder="e.g. Sacristan — Semester I"></div>' +
          '<div class="field"><label class="lbl">📘 Yearly office duty</label>' +
          '<input class="input" id="eYrDuty" value="' + ui.esc(u.yearlyDuty || "") + '" placeholder="e.g. Choir Prefect — 2026"></div>' : "") +
        (canAll ? '<div class="field"><label class="lbl">Current responsibilities (one per line — Title | Term)</label>' +
          '<textarea class="input" id="eResp" placeholder="Sacristan | Annual Duty Office">' +
          ui.esc((u.responsibilities || []).filter(r => r.current).map(r => r.title + " | " + r.term).join("\n")) + '</textarea></div>' : "") +
        (isAdmin ? '<label class="check"><input type="checkbox" id="eActive" ' + (u.active === false ? "" : "checked") + '>' +
          '<span>Account is active (can sign in)</span></label>' : "") +
        '</div>',
      onMount: (r) => {
        r._photo = null;
        const img = r.querySelector("#epImg");
        r.querySelector("#epPick").addEventListener("click", () => ui.pickImage((src) => {
          r._photo = src; img.src = src; ui.toast("Photo ready — press Save", "ok");
        }));
        r.querySelector("#epClear").addEventListener("click", () => {
          r._photo = ""; img.src = util.portrait(u.name); ui.toast("Photo will be removed on save");
        });
        ui.wireAddOption(r.querySelector("#eDiocese"), "diocese");
        ui.wireAddOption(r.querySelector("#eBatch"), "batch");
        ui.wireAddOption(r.querySelector("#eHouse"), "batchname");
      },
      onOk: (r) => {
        const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : null; };
        const patch = {
          houseName: val("eHouseName"),
          baptismName: val("eBaptism") || "",
          address: val("eAddress") || "",
          feastDay: val("eFeast"),
          phone: val("ePhone"), email: val("eEmail"), bio: val("eBio")
        };
        const dio = val("eDiocese");
        if (dio && dio !== "__new") patch.diocese = dio;

        /* birthday — the year is kept when it is given */
        const bd = val("eBirthDate");
        if (bd) { patch.birthDate = bd; patch.birthday = util.mdOf(bd); }
        else {
          patch.birthDate = "";
          const md = util.mdOf(val("eBirthday") || "");
          if (md) patch.birthday = md;
        }

        if (r && r._photo !== null && r._photo !== undefined) patch.photo = r._photo;

        if (canAll) {
          patch.semesterDuty = val("eSemDuty") || "";
          patch.yearlyDuty = val("eYrDuty") || "";
          if (val("eName")) patch.name = val("eName");
          const b = val("eBatch");
          patch.batch = b || "";
          patch.alumni = b === config.ALUMNI;
          if (patch.alumni && !u.alumniYear) patch.alumniYear = new Date().getFullYear();
          patch.house = val("eHouse") || u.house;
          const lines = (val("eResp") || "").split("\n").map(s => s.trim()).filter(Boolean);
          const prev = (u.responsibilities || []).filter(r2 => !r2.current);
          patch.responsibilities = lines.map(l => {
            const p = l.split("|");
            return { title: (p[0] || "").trim(), term: (p[1] || "Current Responsibility").trim(), current: true };
          }).concat(prev);
        }
        if (auth.can("users.manage") && auth.can("roles.manage")) {
          const un = (val("eUser") || "").toLowerCase();
          if (un && un !== u.username) {
            const clash = users.byUsername(un);
            if (clash && clash.id !== u.id) { ui.toast("That username is already taken.", "err"); return; }
            patch.username = un;
          }
          if (val("eSid")) patch.seminaryId = val("eSid");
          const rl = val("eRole"); if (rl) patch.role = rl;
          const ac = document.getElementById("eActive");
          if (ac) patch.active = ac.checked;
        }
        users.update(u.id, patch);
        Rooh.audit.log(me.name, "Edited the profile of " + u.name);
        ui.closeModal();
        ui.toast("Profile saved — the roster file is updated too", "ok");
        Rooh.route();
      }
    });
  }

  Rooh.directory = { pcard, editModal };
})();
