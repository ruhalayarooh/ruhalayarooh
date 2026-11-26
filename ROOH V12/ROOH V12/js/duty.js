/* ============================================================
   Rooh — DutyBoard module
   The complete DutyBoard workflow, carried over into Rooh:
     • permanent work numbers
     • batch + individual assignment, team leader
     • same-day double-booking block
     • publish / edit / delete, history, today's workers
     • duty notifications
     • projector display board (read-only, auto-fitting)
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, duties, notifs, ui, util, config } = Rooh;

  const KINDS = {
    daily:   { label: "Daily Duty",   icon: ui.animIcon("prayer", "sm"), tone: "green", desc: "Repeats every day for a chosen number of days." },
    weekly:  { label: "Weekly Duty",  icon: ui.animIcon("calendar", "sm"), tone: "blue",  desc: "Repeats on chosen weekdays for a number of weeks." },
    special: { label: "Special Duty", icon: ui.animIcon("sparkle", "sm"), tone: "amber", desc: "A one-off work for a feast, programme or emergency." }
  };
  const kindOf = (d) => KINDS[d.kind] ? d.kind : "special";
  function addDays(iso, n) {
    const dt = new Date(iso + "T00:00:00");
    dt.setDate(dt.getDate() + n);
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  }

  /* ---------------- shared card ---------------- */
  function card(d, i) {
    const lead = d.leader ? users.byId(d.leader) : null;
    const n = duties.assignedIds(d).length;
    const today = ui.isToday(d.date);
    return '<div class="duty-card ' + (today ? "today" : "") + '" data-nav="#/duty/' + d.id + '" data-reveal="left" style="--i:' + (i % 10) + '">' +
      '<span class="num-tag">WORK #' + d.num + '</span>' +
      '<div class="chips">' +
      '<span class="pill sm ' + KINDS[kindOf(d)].tone + '">' + KINDS[kindOf(d)].icon + ' ' + KINDS[kindOf(d)].label.replace(" Duty", "") + '</span>' +
      (today ? '<span class="pill green">Today</span>' : d.date > util.todayStr() ? '<span class="pill blue">Upcoming</span>' : '<span class="pill">Past</span>') +
      '<span class="pill amber">' + n + ' member' + (n === 1 ? "" : "s") + '</span>' +
      (lead ? '<span class="pill lead">★ ' + ui.esc(lead.name.split(" ")[0]) + '</span>' : "") +
      '</div>' +
      '<h3>' + ui.esc(d.title) + '</h3>' +
      '<div class="duty-meta"><span>📅 ' + ui.fmtDate(d.date) + '</span>' +
      (d.time ? '<span>⏰ ' + ui.fmtTime(d.time) + '</span>' : "") +
      '<span>👤 ' + ui.esc(d.assignedBy || "—") + '</span></div>' +
      '</div>';
  }

  /* ---------------- main duty view ---------------- */
  let tab = "today";
  Rooh.views.duty = function (params) {
    const p0 = params[0];
    if (p0 === "new") return form(null, params[1] || "special");
    if (p0 === "edit" && params[1]) return form(duties.byId(params[1]), null);
    if (p0 === "manage") return manage();
    if (p0 === "workers") return workers();
    if (p0 === "history") return history();
    if (p0) return details(p0);

    const u = auth.user();
    const manageMode = auth.can("duty.manage");
    Rooh.live(true);

    if (manageMode) {
      const lists = { today: duties.today(), upcoming: duties.upcoming(), past: duties.past(), all: duties.all() };
      const list = lists[tab] || lists.today;
      Rooh.render(
        '<section class="hero" data-reveal>' +
        '<div class="hero-lottie" data-lottie="pulseGrid" data-lottie-speed="0.6"></div>' +
        '<div class="kicker">DutyBoard</div><h2>Work Master Console</h2>' +
        '<p class="greet-sub">Create, schedule and publish the works of the house. Every work keeps its number for life.</p>' +
        '<div class="chips hero-badges">' +
        '<span class="pill gold">' + duties.today().length + ' today</span>' +
        '<span class="pill blue">' + duties.upcoming().length + ' upcoming</span>' +
        '<span class="pill">' + duties.all().length + ' total</span></div>' +
        ui.wordOfGod("wog-hero") +
        '</section>' +
        ui.sect("Create a work") +
        '<div class="kind-grid">' +
        ["daily", "weekly", "special"].map((k, i) =>
          '<button class="kind-tile ' + k + '" data-nav="#/duty/new/' + k + '" data-reveal="zoom" style="--i:' + i + '">' +
          '<span class="ic">' + KINDS[k].icon + '</span>' +
          '<div class="nm">＋ ' + KINDS[k].label + '</div>' +
          '<div class="ds">' + KINDS[k].desc + '</div>' +
          '<div class="ct">' + duties.byKind(k).length + ' created</div></button>').join("") +
        '</div>' +
        '<div class="grid grid-2 mt-14">' +
        '<button class="btn" data-nav="#/duty/workers">🧑‍🤝‍🧑 Today\'s members</button>' +
        '<button class="btn" data-nav="#/duty/manage">🔧 Manage & search</button>' +
        (auth.can("board.view") ? '<button class="btn" data-nav="#/board">📺 Display board</button>' : '<button class="btn" data-nav="#/duty/history">🗂️ History</button>') +
        '</div>' +
        '<div class="seg mt-20" id="dutySeg" data-reveal>' +
        ["today", "upcoming", "past", "all"].map(k =>
          '<button data-t="' + k + '" class="' + (tab === k ? "on" : "") + '">' + k[0].toUpperCase() + k.slice(1) + '</button>').join("") +
        '</div>' +
        '<div class="stack mt-14" id="dutyList">' +
        (list.map(card).join("") || ui.empty("📋", "No works in this view", "Tap “Create a work” to publish one.")) +
        '</div>');
      document.querySelectorAll("#dutySeg button").forEach(b => b.addEventListener("click", () => {
        tab = b.dataset.t;
        Rooh.route();
      }));
      return;
    }

    /* member view */
    const mine = duties.forUser(u.id);
    const today = mine.filter(d => ui.isToday(d.date));
    const upcoming = mine.filter(d => d.date > util.todayStr()).sort((a, b) => a.date.localeCompare(b.date));
    const past = mine.filter(d => d.date < util.todayStr());
    const leading = mine.filter(d => d.leader === u.id);
    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="flame" data-lottie-speed="0.6"></div>' +
      '<div class="kicker">DutyBoard</div><h2>My Works</h2>' +
      '<p class="greet-sub">Everything assigned to you, your batch and the teams you lead.</p>' +
      '<div class="chips hero-badges"><span class="pill gold">' + today.length + ' today</span>' +
      '<span class="pill blue">' + upcoming.length + ' upcoming</span>' +
      (leading.length ? '<span class="pill lead">★ leading ' + leading.length + '</span>' : "") + '</div>' +
      ui.wordOfGod("wog-hero") +
      '</section>' +
      ui.sect("Today") +
      '<div class="stack">' + (today.map(card).join("") ||
        ui.empty("🌿", "No work assigned for today", "Enjoy your day — check back tomorrow.")) + '</div>' +
      ui.sect("Upcoming") +
      '<div class="stack">' + (upcoming.map(card).join("") || ui.empty("📭", "Nothing scheduled yet")) + '</div>' +
      (past.length ? ui.sect("Completed") + '<div class="stack">' + past.slice(0, 6).map(card).join("") + '</div>' : "")
    );
  };

  /* ---------------- details ---------------- */
  function details(id) {
    const d = duties.byId(id);
    if (!d) { Rooh.render(ui.back("Back", "#/duty") + ui.empty("❓", "Work not found")); return; }
    const u = auth.user();
    const lead = d.leader ? users.byId(d.leader) : null;
    const ids = duties.assignedIds(d);
    const canManage = auth.can("duty.manage");
    const mine = ids.indexOf(u.id) >= 0;
    Rooh.live(true);

    Rooh.render(
      ui.back("DutyBoard", "#/duty") +
      '<div class="glass detail-hero" data-reveal>' +
      '<div class="chips">' +
      '<span class="pill gold">WORK #' + d.num + '</span>' +
      (ui.isToday(d.date) ? '<span class="pill green">Today</span>' : "") +
      '<span class="pill amber">' + ids.length + ' member' + (ids.length === 1 ? "" : "s") + '</span>' +
      (mine ? '<span class="pill lead">★ You are assigned</span>' : "") +
      '</div>' +
      '<h2 style="margin-top:10px">' + ui.esc(d.title) + '</h2>' +
      '<div class="duty-meta" style="margin-top:10px"><span>📅 ' + ui.fmtDateLong(d.date) + '</span>' +
      (d.time ? '<span>⏰ ' + ui.fmtTime(d.time) + '</span>' : "") + '</div>' +
      (d.description ? '<p class="muted" style="margin-top:14px;line-height:1.75">' + ui.esc(d.description) + '</p>' : "") +
      '</div>' +

      '<div class="glass card detail-block" data-reveal="left"><div class="kicker">Team leader</div>' +
      (lead ? '<div class="leader-card mt-8" data-nav="#/directory/' + lead.id + '">' + ui.avatar(lead, "lg") +
        '<div><div style="font-weight:800">' + ui.esc(lead.name) + '</div>' +
        '<div class="tiny faint">' + ui.esc([lead.batch, lead.house].filter(Boolean).join(" · ")) + '</div></div></div>'
        : '<p class="muted mt-8">No leader assigned.</p>') + '</div>' +

      '<div class="glass card detail-block" data-reveal="right"><div class="kicker">Assignment</div>' +
      '<div class="chips mt-8">' +
      (d.selectedBatches || []).map(b => '<span class="pill blue">' + ui.esc(b) + ' Batch</span>').join("") +
      users.namesByIds(d.additionalStudents).map(n => '<span class="pill">' + ui.esc(n) + '</span>').join("") +
      (!(d.selectedBatches || []).length && !(d.additionalStudents || []).length ? '<span class="muted">No members assigned.</span>' : "") +
      '</div></div>' +

      '<div class="glass card detail-block" data-reveal><div class="kicker">Members on this work (' + ids.length + ')</div>' +
      '<div class="list mt-8">' +
      ids.map(i2 => users.byId(i2)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name))
        .map(m => '<div class="row" data-nav="#/directory/' + m.id + '"><div class="row-main">' + ui.avatar(m) +
          '<div><div class="nm">' + ui.esc(m.name) + (m.id === d.leader ? ' ★' : "") + '</div>' +
          '<div class="meta">' + ui.esc([m.batch, m.house].filter(Boolean).join(" · ")) + '</div></div></div></div>').join("") +
      '</div></div>' +

      '<div class="glass card detail-block" data-reveal><div class="kicker">Assigned by</div>' +
      '<div style="font-weight:700;margin-top:6px">' + ui.esc(d.assignedBy || "—") + '</div>' +
      '<div class="tiny faint">published ' + ui.relTime(d.createdAt) + '</div></div>' +

      (canManage ? '<div class="grid grid-2 mt-20">' +
        '<button class="btn" data-nav="#/duty/edit/' + d.id + '">✏️ Edit work</button>' +
        '<button class="btn" id="notifyBtn">🔔 Notify members</button>' +
        '<button class="btn btn-danger" id="delBtn">🗑️ Delete work</button>' +
        '<button class="btn btn-ghost" data-nav="#/duty/manage">🔧 Manage all</button>' +
        '</div>' : "")
    );

    if (!canManage) return;
    document.getElementById("notifyBtn").addEventListener("click", () => {
      const n = notifs.send({
        recipients: ids, title: "Work #" + d.num + " · " + d.title,
        message: "You are assigned on " + ui.fmtDateLong(d.date) + (d.time ? " at " + ui.fmtTime(d.time) : "") + ".",
        by: u.name, via: "both", type: "duty", dutyId: d.id
      });
      Rooh.audit.log(u.name, "Sent duty notification for Work #" + d.num + " to " + n + " members");
      ui.toast("Notified " + n + " member" + (n === 1 ? "" : "s"), "ok");
    });
    document.getElementById("delBtn").addEventListener("click", async () => {
      const ok = await ui.confirmBox({ title: "Delete Work #" + d.num + "?", message: "“" + d.title + "” will be removed for everyone. This cannot be undone." });
      if (!ok) return;
      duties.remove(d.id);
      Rooh.audit.log(u.name, "Deleted Work #" + d.num + " (" + d.title + ")");
      ui.toast("Work deleted", "ok");
      Rooh.nav("#/duty");
    });
  }

  /* ---------------- create / edit form ---------------- */
  function form(existing, kind) {
    const u = auth.user();
    const K = kind || kindOf(existing || {});
    const KM = KINDS[K];
    if (!auth.can("duty.manage")) { ui.toast("Only the Work Master can create works.", "err"); Rooh.nav("#/duty"); return; }
    Rooh.live(false);
    const BATCHES = config.BATCHES;
    const selBatches = new Set(existing ? existing.selectedBatches || [] : []);
    const selMembers = new Set(existing ? existing.additionalStudents || [] : []);
    let leader = existing ? existing.leader : null;

    Rooh.render(
      ui.back(existing ? "Cancel edit" : "DutyBoard", existing ? "#/duty/" + existing.id : "#/duty") +
      '<div class="glass card-lg" data-reveal>' +
      '<div class="chips"><span class="pill ' + KM.tone + '">' + KM.icon + ' ' + KM.label + '</span></div>' +
      '<div class="kicker mt-8">' + (existing ? "Edit Work #" + existing.num : "New work · #" + duties.nextNumber()) + '</div>' +
      '<h2 style="font-family:var(--font-display);font-size:24px;margin-top:4px">' + (existing ? "Edit work" : KM.label) + '</h2>' +
      '<p class="hint" style="margin-top:6px">' + KM.desc + '</p>' +
      '<div class="stack mt-14">' +
      '<div class="field"><label class="lbl" for="dTitle">Work title *</label>' +
      '<input class="input" id="dTitle" placeholder="e.g. Chapel & Sanctuary Cleaning" value="' + ui.esc(existing ? existing.title : "") + '"></div>' +
      '<div class="field"><label class="lbl" for="dDesc">Description</label>' +
      '<textarea class="input" id="dDesc" placeholder="What exactly has to be done?">' + ui.esc(existing ? existing.description : "") + '</textarea></div>' +
      '<div class="grid grid-2">' +
      '<div class="field"><label class="lbl" for="dDate">Date *</label><input class="input" type="date" id="dDate" value="' + (existing ? existing.date : util.todayStr()) + '"></div>' +
      '<div class="field"><label class="lbl" for="dTime">Time</label><input class="input" type="time" id="dTime" value="' + (existing ? existing.time : "") + '"></div>' +
      '</div>' +
      (!existing && K === "daily" ?
        '<div class="field"><label class="lbl" for="dDays">Repeat for how many days? *</label>' +
        '<input class="input" type="number" id="dDays" min="1" max="60" value="7">' +
        '<p class="hint mt-8">One work will be created for each day, starting from the date above.</p></div>' : "") +
      (!existing && K === "weekly" ?
        '<div class="field"><label class="lbl">Which weekdays? *</label>' +
        '<div class="chips" id="dDow">' + ui.DOW.map((n, ix) =>
          '<button class="pill btn-like" data-dow="' + ix + '">' + n + '</button>').join("") + '</div></div>' +
        '<div class="field"><label class="lbl" for="dWeeks">Repeat for how many weeks? *</label>' +
        '<input class="input" type="number" id="dWeeks" min="1" max="26" value="4"></div>' : "") +
      (K === "special" ?
        '<label class="check mt-8"><input type="checkbox" id="dPri" ' + (existing && existing.priority ? "checked" : "") + '>' +
        '<span>⚡ Mark as high priority (shown first everywhere)</span></label>' : "") +
      '</div></div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">Assign whole batches</div>' +
      '<div class="grid grid-2 mt-8" id="batchGrid">' +
      BATCHES.map(b => '<label class="check" data-batch="' + ui.esc(b) + '">' +
        '<input type="checkbox" value="' + ui.esc(b) + '" ' + (selBatches.has(b) ? "checked" : "") + '>' +
        '<span>' + ui.esc(b) + '</span><span class="pill sm">' + users.byBatch(b).length + '</span></label>').join("") +
      '</div></div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">Add individual members</div>' +
      '<input class="input mt-8" id="memSearch" placeholder="🔍 Search a member by name or username">' +
      '<p class="hint mt-8">Members already booked for another work on the same day are disabled — this prevents double booking.</p>' +
      '<div class="mt-8 stack" id="memGroups"></div></div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="kicker">Team leader</div>' +
      '<select class="input mt-8" id="leaderSel"></select>' +
      '<p class="hint mt-8">The leader is chosen from the members assigned above and is marked with ★ everywhere.</p></div>' +

      '<label class="check mt-14"><input type="checkbox" id="doNotify" checked><span>Notify every assigned member (in-app + email)</span></label>' +
      '<button class="btn btn-primary btn-block mt-14" id="publishBtn">' + (existing ? "💾 Save changes" : "✅ Publish work") + '</button>' +
      '<div class="spacer"></div>'
    );

    const busy = duties.assignedOnDate(document.getElementById("dDate").value, existing ? existing.id : null);

    /* batches */
    document.querySelectorAll("#batchGrid input").forEach(inp => inp.addEventListener("change", () => {
      inp.checked ? selBatches.add(inp.value) : selBatches.delete(inp.value);
      renderLeader();
    }));

    /* member picker grouped by batch */
    function renderGroups() {
      const q = (document.getElementById("memSearch").value || "").trim().toLowerCase();
      const host = document.getElementById("memGroups");
      const groups = config.BATCHES.concat(["Staff & Faculty"]);
      host.innerHTML = groups.map(g => {
        const list = (g === "Staff & Faculty"
          ? users.all().filter(x => ["father", "workmaster", "staff", "uploader"].indexOf(x.role) >= 0)
          : users.byBatch(g))
          .filter(x => !q || x.name.toLowerCase().includes(q) || (x.username || "").includes(q))
          .sort((a, b) => a.name.localeCompare(b.name));
        if (!list.length) return "";
        const open = !!q || list.some(x => selMembers.has(x.id));
        return '<div class="batch-group ' + (open ? "open" : "") + '">' +
          '<button class="batch-head" type="button"><span>' + ui.esc(g) + '</span>' +
          '<span class="chips"><span class="pill sm">' + list.length + '</span><span class="chev">›</span></span></button>' +
          '<div class="batch-body"><div class="pick-list">' +
          list.map(x => {
            const isBusy = busy.has(x.id) && !selMembers.has(x.id);
            return '<label class="check ' + (isBusy ? "busy" : "") + '">' +
              '<input type="checkbox" value="' + x.id + '" ' + (selMembers.has(x.id) ? "checked" : "") + (isBusy ? " disabled" : "") + '>' +
              '<span style="min-width:0" class="clip">' + ui.esc(x.name) + '</span>' +
              (isBusy ? '<span class="pill sm rose">busy</span>' : "") + '</label>';
          }).join("") +
          '</div></div></div>';
      }).join("");

      host.querySelectorAll(".batch-head").forEach(b => b.addEventListener("click", () => b.parentElement.classList.toggle("open")));
      host.querySelectorAll("input[type=checkbox]").forEach(inp => inp.addEventListener("change", () => {
        inp.checked ? selMembers.add(inp.value) : selMembers.delete(inp.value);
        renderLeader();
      }));
    }

    function renderLeader() {
      const set = new Set();
      selBatches.forEach(b => users.byBatch(b).forEach(x => set.add(x.id)));
      selMembers.forEach(id => set.add(id));
      const list = Array.from(set).map(id => users.byId(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
      const sel = document.getElementById("leaderSel");
      sel.innerHTML = '<option value="">— No leader —</option>' +
        list.map(x => '<option value="' + x.id + '" ' + (leader === x.id ? "selected" : "") + '>' + ui.esc(x.name) + (x.batch ? " · " + ui.esc(x.batch) : "") + '</option>').join("");
      sel.onchange = () => { leader = sel.value || null; };
      if (leader && !set.has(leader)) { leader = null; sel.value = ""; }
    }

    const dow = new Set();
    document.querySelectorAll("#dDow [data-dow]").forEach(b => b.addEventListener("click", () => {
      const v = Number(b.dataset.dow);
      if (dow.has(v)) { dow.delete(v); b.classList.remove("blue"); } else { dow.add(v); b.classList.add("blue"); }
    }));
    document.getElementById("memSearch").addEventListener("input", renderGroups);
    renderGroups();
    renderLeader();

    document.getElementById("publishBtn").addEventListener("click", () => {
      const title = document.getElementById("dTitle").value.trim();
      const date = document.getElementById("dDate").value;
      if (!title || !date) { ui.toast("A title and a date are required.", "err"); return; }
      if (!selBatches.size && !selMembers.size) { ui.toast("Select at least one batch or member.", "err"); return; }
      const priEl = document.getElementById("dPri");
      const payload = {
        title, description: document.getElementById("dDesc").value.trim(), date,
        time: document.getElementById("dTime").value,
        selectedBatches: Array.from(selBatches), additionalStudents: Array.from(selMembers),
        leader, assignedBy: u.name, kind: K, priority: priEl ? priEl.checked : false
      };

      /* build the list of dates this work runs on */
      let dates = [date];
      if (!existing && K === "daily") {
        const n = Math.max(1, Math.min(60, Number(document.getElementById("dDays").value) || 1));
        dates = []; for (let x = 0; x < n; x++) dates.push(addDays(date, x));
      } else if (!existing && K === "weekly") {
        if (!dow.size) { ui.toast("Choose at least one weekday.", "err"); return; }
        const w = Math.max(1, Math.min(26, Number(document.getElementById("dWeeks").value) || 1));
        dates = [];
        for (let x = 0; x < w * 7; x++) {
          const ds = addDays(date, x);
          if (dow.has(new Date(ds + "T00:00:00").getDay())) dates.push(ds);
        }
        if (!dates.length) { ui.toast("No matching weekday in that range.", "err"); return; }
      }

      let rec;
      if (existing) rec = duties.update(existing.id, payload);
      else {
        const sid = dates.length > 1 ? "s_" + Date.now().toString(36) : null;
        const made = dates.map(dt => duties.create(Object.assign({}, payload, { date: dt, seriesId: sid })));
        rec = made[0];
        if (made.length > 1) ui.toast(made.length + " " + KM.label.toLowerCase() + " works created", "ok");
      }
      if (document.getElementById("doNotify").checked) {
        const ids = duties.assignedIds(rec);
        notifs.send({
          recipients: ids, title: "Work #" + rec.num + " · " + rec.title,
          message: (existing ? "This work was updated. " : "You have been assigned. ") +
            ui.fmtDateLong(rec.date) + (rec.time ? " at " + ui.fmtTime(rec.time) : ""),
          by: u.name, via: "both", type: "duty", dutyId: rec.id
        });
      }
      Rooh.audit.log(u.name, (existing ? "Updated" : "Published") + " Work #" + rec.num + " (" + rec.title + ")");
      ui.toast(existing ? "Work updated" : "Work published ✅", "ok");
      Rooh.live(true);
      setTimeout(() => Rooh.nav("#/duty/" + rec.id), 380);
    });
  }

  /* ---------------- manage & search ---------------- */
  function manage() {
    Rooh.live(false);
    const u = auth.user();
    Rooh.render(
      ui.back("DutyBoard", "#/duty") +
      '<div class="sect-title" data-reveal><span class="bar"></span>Manage works</div>' +
      '<div class="filter-bar mt-14" data-reveal>' +
      '<input class="input f1" id="mSearch" placeholder="🔍 Search by title, member or number">' +
      '<select class="input" id="mFilter"><option value="all">All dates</option><option value="today">Today</option>' +
      '<option value="upcoming">Upcoming</option><option value="past">Past</option></select>' +
      '</div><div class="stack mt-14" id="mList"></div>');

    function draw() {
      const q = (document.getElementById("mSearch").value || "").trim().toLowerCase();
      const f = document.getElementById("mFilter").value;
      const t = util.todayStr();
      const rows = duties.all().filter(d => {
        if (f === "today" && d.date !== t) return false;
        if (f === "upcoming" && !(d.date > t)) return false;
        if (f === "past" && !(d.date < t)) return false;
        if (!q) return true;
        if (d.title.toLowerCase().includes(q) || String(d.num) === q) return true;
        return users.namesByIds(duties.assignedIds(d)).some(n => n.toLowerCase().includes(q));
      });
      const host = document.getElementById("mList");
      host.innerHTML = rows.length ? rows.map(d => {
        const n = duties.assignedIds(d).length;
        return '<div class="row"><div class="row-main"><div class="avatar">#' + d.num + '</div>' +
          '<div style="min-width:0"><div class="nm">' + ui.esc(d.title) + '</div>' +
          '<div class="meta">' + ui.fmtDate(d.date) + (d.time ? " · " + ui.fmtTime(d.time) : "") + ' · ' + n + ' member' + (n === 1 ? "" : "s") + '</div></div></div>' +
          '<div class="row-actions"><button class="btn btn-sm" data-nav="#/duty/' + d.id + '">View</button>' +
          '<button class="btn btn-sm btn-danger" data-del="' + d.id + '">Delete</button></div></div>';
      }).join("") : ui.empty("🔍", "No works match");
      host.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => {
        const d = duties.byId(b.dataset.del);
        const ok = await ui.confirmBox({ title: "Delete Work #" + d.num + "?", message: "“" + d.title + "” will be removed for everyone." });
        if (!ok) return;
        duties.remove(d.id);
        Rooh.audit.log(u.name, "Deleted Work #" + d.num);
        ui.toast("Deleted", "ok");
        draw();
      }));
    }
    document.getElementById("mSearch").addEventListener("input", draw);
    document.getElementById("mFilter").addEventListener("change", draw);
    draw();
  }

  /* ---------------- today's workers ---------------- */
  function workers() {
    const t = duties.today();
    const map = new Map();
    t.forEach(d => duties.assignedIds(d).forEach(id => {
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(d);
    }));
    const rows = Array.from(map.entries()).map(([id, ds]) => ({ u: users.byId(id), ds }))
      .filter(r => r.u).sort((a, b) => a.u.name.localeCompare(b.u.name));
    Rooh.render(
      ui.back("DutyBoard", "#/duty") +
      '<section class="hero" data-reveal><div class="kicker">' + ui.fmtDateLong(util.todayStr()) + '</div>' +
      '<h2>Members on duty today</h2><p class="greet-sub">' + rows.length + ' member' + (rows.length === 1 ? "" : "s") +
      ' across ' + t.length + ' work' + (t.length === 1 ? "" : "s") + '.</p></section>' +
      '<div class="list mt-20">' +
      (rows.map((r, i) => '<div class="row" data-nav="#/directory/' + r.u.id + '" data-reveal="left" style="--i:' + (i % 10) + '">' +
        '<div class="row-main">' + ui.avatar(r.u) +
        '<div style="min-width:0"><div class="nm">' + ui.esc(r.u.name) + '</div>' +
        '<div class="meta">' + r.ds.map(d => "#" + d.num + " " + d.title).join(" · ") + '</div></div></div>' +
        (r.ds.some(d => d.leader === r.u.id) ? '<span class="pill lead">★ Leader</span>' : "") + '</div>').join("") ||
        ui.empty("🌿", "Nobody is on duty today")) +
      '</div>');
  }

  /* ---------------- history ---------------- */
  function history() {
    const past = duties.past();
    Rooh.render(
      ui.back("DutyBoard", "#/duty") +
      '<div class="sect-title" data-reveal><span class="bar"></span>Work history</div>' +
      '<div class="stack mt-14">' + (past.map(card).join("") || ui.empty("🗂️", "No past works yet")) + '</div>');
  }

  /* ============================================================
     DISPLAY BOARD — read-only projector screen
     ============================================================ */
  Rooh.views.board = function () {
    Rooh.live(true);
    document.getElementById("topbar").style.display = "none";
    ui.tabbar(null);
    const rows = duties.today().concat(duties.upcoming());
    const clock = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const verse = (Rooh.t ? Rooh.t("word.verse") : "") ||
      "Whatever your task, put yourselves into it, as done for the Lord and not for your Masters.";
    const ref = (Rooh.t ? Rooh.t("word.ref") : "") || "Colossians 3:23";
    const libUrl = (Rooh.texts && Rooh.texts.saved ? Rooh.texts.saved()["seminary.libraryUrl"] : "") ||
      (window.ROOH_CONFIG && window.ROOH_CONFIG.LIBRARY_URL) ||
      (Rooh.t ? Rooh.t("seminary.libraryUrl") : "");
    document.getElementById("view").innerHTML =
      '<div class="viewer-stage">' +
      '<div class="viewer-bar">' +
      '<div class="row-main"><div class="tb-logo" style="width:44px;height:44px"><img src="assets/logo.png" alt="Rooh"></div>' +
      '<div><div style="font-family:var(--font-display);font-size:22px;font-weight:700">Rooh · Work Board</div>' +
      '<div class="kicker">' + ui.esc(config.SEMINARY.name) + ' · ' + ui.fmtDateLong(util.todayStr()) + '</div></div></div>' +
      '<div class="chips"><span class="pill gold">' + clock + '</span>' +
      '<span class="pill">' + ui.animIcon("library", "sm") + ' <span>Seminary Library' + (libUrl ? ': ' + ui.esc(libUrl) : ' · Portal Ready') + '</span></span>' +
      '<button class="btn btn-sm" id="fsBtn">⛶ Full screen</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="logout">Exit</button></div>' +
      '</div>' +
      '<div class="vb-word-bar">' + ui.animIcon("scripture", "sm") + ' <span>“' + ui.esc(verse) + '”</span> <b>— ' + ui.esc(ref) + '</b></div>' +
      '<div class="viewer-board"><div class="vb-grid" id="vbGrid">' +
      (rows.length ? rows.map(d => {
        const ids = duties.assignedIds(d);
        const members = ids.map(i => users.byId(i)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
        return '<div class="vb-card"><div class="vb-title">#' + d.num + ' ' + ui.esc(d.title) + '</div>' +
          '<div class="vb-meta">' + ui.fmtDate(d.date) + (d.time ? " · " + ui.fmtTime(d.time) : "") + '</div>' +
          '<ul class="vb-members">' +
          (members.map(m => '<li class="' + (m.id === d.leader ? "lead" : "") + '">' +
            (m.id === d.leader ? "★ " : "") + ui.esc(m.name) + '</li>').join("") ||
            '<li class="none">No members assigned</li>') +
          '</ul></div>';
      }).join("") : '<div class="vb-empty"><div class="ico">🌿</div>No works scheduled</div>') +
      '</div></div></div>';

    /* auto-fit: shrink the board until everything fits one screen */
    const grid = document.getElementById("vbGrid");
    const boardEl = grid.parentElement;
    let size = 22;
    (function fit() {
      grid.style.fontSize = size + "px";
      if (grid.scrollHeight > boardEl.clientHeight && size > 8) { size -= 0.7; requestAnimationFrame(fit); }
    })();
    const fs = document.getElementById("fsBtn");
    if (fs) fs.addEventListener("click", () => {
      const el = document.documentElement;
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().catch(() => ui.toast("Full screen not allowed here", "err"));
    });
    document.getElementById("watermark").style.display = "none";
  };

  Rooh.duty = { card };
})();
