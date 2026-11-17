/* ============================================================
   Rooh — Timetable
   ------------------------------------------------------------
   Three levels, in order of authority:
       Special timetable  →  replaces the whole day
       Date modification  →  changes, cancels or adds single periods
       Weekly timetable   →  the normal repeating week

   Nobody has to understand that. Rooh works out what applies to
   each person's group on the day and simply shows it — including
   what is happening right now on the dashboard.
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, timetable, notifs, audit, ui, util, config, gcal } = Rooh;

  const TT = timetable;
  const mins = (t) => { const p = String(t || "0:0").split(":"); return (+p[0] || 0) * 60 + (+p[1] || 0); };

  function entryRow(e, i, opts) {
    const o = opts || {};
    return '<div class="tt-row' + (e.cancelled ? " off" : "") + (e.added ? " new" : "") +
      (o.live ? " live" : "") + (e.free ? " free" : "") + '" data-reveal="left" style="--i:' + (i % 12) + '">' +
      '<div class="tt-time"><b>' + ui.fmtTime(e.start) + '</b><span>' + ui.fmtTime(e.end) + '</span>' +
      (e.periodNo ? '<span class="tt-pno">P' + e.periodNo + '</span>' : "") + '</div>' +
      '<div class="tt-body"><div class="tt-act">' + TT.icon(e.type) + ' ' + ui.esc(e.activity) +
      (e.cancelled ? ' <span class="pill sm rose">Cancelled</span>' : "") +
      (e.added ? ' <span class="pill sm green">Added</span>' : "") +
      (e.changed && !e.cancelled && !e.added ? ' <span class="pill sm amber">Changed</span>' : "") + '</div>' +
      '<div class="tt-meta">' + [e.type, e.location, e.person].filter(Boolean).map(ui.esc).join(" · ") + '</div>' +
      (e.desc ? '<div class="tt-desc">' + ui.esc(e.desc) + '</div>' : "") + '</div>' +
      (o.actions ? '<div class="tt-actions">' + o.actions(e) + '</div>' : "") +
      '</div>';
  }

  /* ============================================================
     THE USER'S TIMETABLE
     ============================================================ */
  Rooh.views.timetable = function (params) {
    const me = auth.user();
    if (!me) { Rooh.nav("#/dashboard"); return; }
    Rooh.live(false);

    const tab = (params && params[0]) || "today";
    const groups = TT.groups();
    let group = TT.groupFor(me);
    const stored = sessionStorage.getItem("rooh_tt_group");
    if (stored && groups.some(g => g.id === stored)) group = TT.groupById(stored);
    const canManage = auth.can("timetable.manage");

    const TABS = [["today", "Today"], ["week", "Week"], ["class", "Class hours"], ["special", "Special days"], ["changes", "Today's changes"]];

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="rings" data-lottie-speed="0.5"></div>' +
      '<div class="kicker">Timetable</div><h2>' + ui.esc(group ? group.name : "Timetable") + '</h2>' +
      '<p class="greet-sub">Everything your group is doing, worked out for you.</p>' +
      '</section>' +

      (groups.length > 1 ? '<div class="field mt-14" data-reveal><label class="lbl">Showing the timetable for</label>' +
        '<select class="input" id="ttG">' + groups.map(g =>
          '<option value="' + g.id + '"' + (group && g.id === group.id ? " selected" : "") + '>' + ui.esc(g.name) + '</option>').join("") +
        '</select></div>' : "") +

      (canManage ? '<button class="btn btn-block mt-8" data-nav="#/ttmanage">🛠️ Timetable management</button>' : "") +

      '<div class="tabs mt-14" data-reveal>' +
      TABS.map(t => '<button class="tab ' + (t[0] === tab ? "active" : "") + '" data-ttab="' + t[0] + '">' + t[1] + '</button>').join("") +
      '</div><div class="mt-14" id="ttHost"></div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>');

    const gs = document.getElementById("ttG");
    if (gs) gs.addEventListener("change", () => { sessionStorage.setItem("rooh_tt_group", gs.value); Rooh.route(); });
    document.querySelectorAll("[data-ttab]").forEach(b =>
      b.addEventListener("click", () => Rooh.nav("#/timetable/" + b.dataset.ttab)));

    const host = document.getElementById("ttHost");
    if (!group) { host.innerHTML = ui.empty("🗓️", "No timetable group yet", canManage ? "Create one in Timetable management." : "Ask the timetable manager to set one up."); return; }

    if (tab === "today") viewToday(host, group);
    else if (tab === "week") viewWeek(host, group);
    else if (tab === "class") viewClass(host, group);
    else if (tab === "special") viewSpecial(host, group);
    else viewChanges(host, group);
    Motion.mount(host);
  };

  function viewToday(host, group) {
    const date = util.todayStr();
    const nn = TT.nowNext(date, group.id);
    const d = nn.day;

    host.innerHTML =
      (d.changed ? '<div class="tt-alert" data-nav="#/timetable/changes" data-reveal>⚠️ <b>Today\'s timetable has changed.</b> Tap to see what is different.</div>' : "") +
      nowNextCard(nn) +
      ui.sect(ui.fmtDateLong(date)) +
      '<div class="stack">' +
      (d.entries.length ? d.entries.map((e, i) =>
        entryRow(e, i, { live: nn.now && nn.now.id === e.id })).join("")
        : ui.empty("🗓️", "Nothing on the timetable today", "A free day, or the timetable has not been set for this group.")) +
      '</div>' +
      (d.entries.length ? '<button class="btn btn-block mt-14" id="ttIcs">📅 Save today to my calendar (.ics)</button>' : "");

    const b = document.getElementById("ttIcs");
    if (b) b.addEventListener("click", () => {
      const text = gcal.ics(d.entries.filter(e => !e.cancelled).map(e => ({
        id: e.id, title: e.activity, date: date, start: e.start, end: e.end,
        place: e.location, details: [e.type, e.person, e.desc].filter(Boolean).join(" · ")
      })), group.name + " — " + date);
      ui.download("rooh-timetable-" + date + ".ics", text, "text/calendar;charset=utf-8");
      ui.toast("Saved — open it to add the day to Google Calendar", "ok");
    });
  }

  function nowNextCard(nn) {
    const box = (kicker, e, cls) => e
      ? '<div class="tt-now ' + cls + '"><div class="kicker">' + kicker + '</div>' +
        '<div class="tt-now-act">' + TT.icon(e.type) + ' ' + ui.esc(e.activity) + '</div>' +
        '<div class="tt-now-time">' + ui.fmtTime(e.start) + ' – ' + ui.fmtTime(e.end) +
        (e.location ? ' · ' + ui.esc(e.location) : "") + '</div></div>'
      : '<div class="tt-now ' + cls + ' empty"><div class="kicker">' + kicker + '</div>' +
        '<div class="tt-now-act muted">Nothing scheduled</div></div>';
    return '<div class="tt-nownext" data-reveal>' +
      box("Now", nn.now, "is-now") +
      box("Next", nn.next, "is-next") +
      '</div>' +
      (nn.later.length ? '<div class="tt-later" data-reveal><span class="kicker">Later</span> ' +
        nn.later.slice(0, 3).map(e => '<span class="pill sm">' + ui.fmtTime(e.start) + ' ' + ui.esc(e.activity) + '</span>').join("") +
        '</div>' : "");
  }

  function viewWeek(host, group) {
    host.innerHTML = TT.DAYS.map((dn, day) => {
      const l = TT.weeklyOf(group.id, day);
      return '<div class="glass card mt-14" data-reveal="left" style="--i:' + day + '">' +
        '<div class="row-between"><div class="kicker">' + dn + '</div>' +
        '<span class="pill sm">' + l.length + '</span></div>' +
        (l.length ? '<div class="stack mt-8">' + l.map((e, i) => entryRow(e, i, {})).join("") + '</div>'
          : '<p class="muted tiny mt-8">Nothing set for this day.</p>') + '</div>';
    }).join("");
  }

  function viewClass(host, group) {
    const CH = TT.classHours;
    const batch = CH.batchOfGroup(group.id);
    const st = CH.structure(batch).concat(CH.specialOf(batch));
    if (!st.length) {
      host.innerHTML = ui.empty("🏫", "The class hours are not set up yet",
        auth.can("timetable.manage") ? "Set the daily shape in Timetable management → Class hours." : "The timetable manager will set them up.");
      return;
    }
    const DAYS = [1, 2, 3, 4, 5, 6, 0];
    const today = new Date().getDay();
    host.innerHTML =
      '<p class="hint">The same hours every day — only the subject changes. Today is highlighted.</p>' +
      DAYS.map(dv => {
        const rows = CH.entriesFor(group.id, dv);
        const any = rows.some(r => !r.isBreak && !r.free);
        return '<div class="glass card mt-14' + (dv === today ? " tt-today-card" : "") + '" data-reveal="left">' +
          '<div class="row-between"><div class="kicker">' + TT.DAYS[dv] + (dv === today ? " · today" : "") + '</div>' +
          '<span class="pill sm">' + rows.filter(r => !r.isBreak && !r.free).length + ' classes</span></div>' +
          (any ? '<div class="stack mt-8">' + rows.map((r, i) => entryRow(r, i, {})).join("") + '</div>'
            : '<p class="muted tiny mt-8">No subjects set for this day yet.</p>') + '</div>';
      }).join("");
  }

  function viewSpecial(host, group) {
    const l = TT.specialsUpcoming().filter(s => !s.groups || !s.groups.length || s.groups.indexOf(group.id) >= 0);
    host.innerHTML = l.length ? '<div class="stack">' + l.map((s, i) =>
      '<div class="glass card" data-reveal="left" style="--i:' + (i % 10) + '">' +
      '<div class="row-between"><div><div class="kicker">' + ui.fmtDateLong(s.date) + '</div>' +
      '<div class="tt-special-title">' + ui.esc(s.title) + '</div></div>' +
      '<span class="pill gold sm">Special</span></div>' +
      '<div class="stack mt-8">' + (s.entries || []).map((e, j) =>
        entryRow(Object.assign({ id: s.id + "_" + j }, e), j, {})).join("") + '</div></div>').join("") + '</div>'
      : ui.empty("🎉", "No special days coming up");
  }

  function viewChanges(host, group) {
    const date = util.todayStr();
    const d = TT.forDate(date, group.id);
    if (!d.changed) { host.innerHTML = ui.empty("✅", "Today is the normal timetable", "Nothing has been changed for today."); return; }
    const changed = d.entries.filter(e => e.changed || e.cancelled || e.added);
    host.innerHTML =
      (d.special ? '<div class="glass card" data-reveal><div class="kicker">Special timetable</div>' +
        '<div class="tt-special-title">' + ui.esc(d.special.title) + '</div>' +
        '<p class="muted tiny mt-8">Today follows this special timetable instead of the usual one.</p></div>' : "") +
      ui.sect("What is different today") +
      '<div class="stack">' + (changed.length ? changed.map((e, i) => entryRow(e, i, {})).join("")
        : '<p class="muted">The whole day has been replaced by the special timetable above.</p>') + '</div>';
  }

  /* ============================================================
     TIMETABLE MANAGEMENT
     ============================================================ */
  Rooh.views.ttmanage = function (params) {
    if (!auth.can("timetable.manage")) {
      ui.toast("You do not manage the timetable.", "err"); Rooh.nav("#/dashboard"); return;
    }
    Rooh.live(false);
    const me = auth.user();
    const tab = (params && params[0]) || "routine";
    const TABS = [["routine", "Daily routine"], ["class", "Class hours"], ["weekly", "Weekly"], ["special", "Special"], ["mods", "Date changes"], ["groups", "Groups"], ["history", "History"]];

    Rooh.render(
      ui.back("Timetable", "#/timetable") +
      '<section class="hero" data-reveal>' +
      '<div class="kicker">Management</div><h2>Timetable</h2>' +
      '<p class="greet-sub">Set the normal week once. Handle the exceptions by date.</p></section>' +
      '<div class="tabs mt-14" data-reveal>' +
      TABS.map(t => '<button class="tab ' + (t[0] === tab ? "active" : "") + '" data-mtab="' + t[0] + '">' + t[1] + '</button>').join("") +
      '</div><div class="mt-14" id="tmHost"></div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + '</div>');

    document.querySelectorAll("[data-mtab]").forEach(b =>
      b.addEventListener("click", () => Rooh.nav("#/ttmanage/" + b.dataset.mtab)));

    const host = document.getElementById("tmHost");
    if (tab === "routine") mgRoutine(host, me);
    else if (tab === "class") mgClass(host, me);
    else if (tab === "weekly") mgWeekly(host, me);
    else if (tab === "special") mgSpecial(host, me);
    else if (tab === "mods") mgMods(host, me);
    else if (tab === "groups") mgGroups(host, me);
    else mgHistory(host);
    Motion.mount(host);
  };

  /* ---------- the period form, shared everywhere ---------- */
  function periodBody(e) {
    e = e || {};
    return '<div class="stack">' +
      '<div class="field"><label class="lbl">Activity *</label><input class="input" id="peA" value="' + ui.esc(e.activity || "") + '" placeholder="e.g. Moral Theology"></div>' +
      '<div class="grid grid-2">' +
      '<div class="field"><label class="lbl">From *</label><input type="time" class="input" id="peS" value="' + ui.esc(e.start || "09:00") + '"></div>' +
      '<div class="field"><label class="lbl">To *</label><input type="time" class="input" id="peE" value="' + ui.esc(e.end || "10:00") + '"></div>' +
      '</div><div class="grid grid-2">' +
      '<div class="field"><label class="lbl">Type</label><select class="input" id="peT">' +
      TT.TYPES.map(t => '<option ' + (e.type === t ? "selected" : "") + '>' + t + '</option>').join("") + '</select></div>' +
      '<div class="field"><label class="lbl">Place</label><input class="input" id="peL" value="' + ui.esc(e.location || "") + '" placeholder="e.g. Classroom 1"></div>' +
      '</div>' +
      '<div class="field"><label class="lbl">Who is responsible</label><input class="input" id="peP" value="' + ui.esc(e.person || "") + '" placeholder="optional"></div>' +
      '<div class="field"><label class="lbl">Note</label><input class="input" id="peD" value="' + ui.esc(e.desc || "") + '" placeholder="optional"></div>' +
      '</div>';
  }
  function periodRead() {
    const v = (id) => (document.getElementById(id).value || "").trim();
    const rec = { activity: v("peA"), start: v("peS"), end: v("peE"), type: v("peT"), location: v("peL"), person: v("peP"), desc: v("peD") };
    if (!rec.activity) throw new Error("Give the period a name.");
    if (!rec.start || !rec.end) throw new Error("Give a start and an end time.");
    if (rec.end <= rec.start) throw new Error("The period must end after it begins.");
    return rec;
  }

  /* ---------- ask whether to tell the group ---------- */
  function maybeNotify(groupId, title, message, me) {
    ui.modal({
      title: "Notify affected users?", okText: "Send the notification",
      cancelText: "No notification",
      body: '<p class="muted" style="line-height:1.7">' + ui.esc(message) + '</p>' +
        '<p class="hint mt-8">Everyone in this group will see it in their notifications.</p>',
      onOk: () => {
        const people = TT.membersOf(groupId);
        notifs.send({
          recipients: people.map(u => u.id), title: title, message: message,
          by: me.name, type: "info"
        });
        audit.log(me.name, "Notified " + people.length + " member(s) of a timetable change");
        ui.closeModal(); ui.toast("Told " + people.length + " member(s)", "ok");
        Rooh.route();
      }
    });
  }


  /* ---------- inline "Heading — start — end — add more" editor ---------- */
  function blankEvent(type) {
    return { activity: "", start: "09:00", end: "10:00", type: type || "Other", location: "", person: "", desc: "" };
  }
  function eventLine(e, i, prefix) {
    e = e || {};
    return '<div class="tt-inline" data-ix="' + i + '">' +
      '<input class="input tt-h" data-f="activity" placeholder="Heading" value="' + ui.esc(e.activity || "") + '">' +
      '<input type="time" class="input tt-s" data-f="start" value="' + ui.esc(e.start || "09:00") + '">' +
      '<input type="time" class="input tt-e" data-f="end" value="' + ui.esc(e.end || "10:00") + '">' +
      '<button type="button" class="icon-btn sm" data-rm="' + prefix + '" data-ix="' + i + '" title="Remove">✕</button>' +
      '</div>';
  }
  function readEventLines(root) {
    return Array.prototype.slice.call(root.querySelectorAll(".tt-inline")).map(row => {
      const g = (f) => { const el = row.querySelector('[data-f="' + f + '"]'); return el ? el.value.trim() : ""; };
      return { activity: g("activity"), start: g("start"), end: g("end"), type: "Other", location: "", person: "", desc: "" };
    }).filter(e => e.activity && e.start && e.end);
  }
  function wireAddMore(btn, host, prefix, onChange, type) {
    btn.addEventListener("click", () => {
      const i = host.querySelectorAll(".tt-inline").length;
      host.insertAdjacentHTML("beforeend", eventLine(blankEvent(type), i, prefix));
      const last = host.lastElementChild;
      last.querySelectorAll("input").forEach(inp => inp.addEventListener("change", onChange));
      const rm = last.querySelector("[data-rm]");
      if (rm) rm.addEventListener("click", () => { last.remove(); onChange(); });
    });
  }

  /* ---------- DAILY ROUTINE  (Mon–Sun + special + half day) ---------- */
  function mgRoutine(host, me) {
    const groups = TT.groups();
    let gid = sessionStorage.getItem("rooh_tt_mg") || (groups.find(g => g.everyone) || groups[0] || {}).id;
    if (!groups.some(g => g.id === gid)) gid = groups[0] && groups[0].id;
    const house = TT.routine();

    host.innerHTML =
      '<div class="field" data-reveal><label class="lbl">House group this routine belongs to</label>' +
      '<select class="input" id="rtG">' + groups.map(g =>
        '<option value="' + g.id + '"' + (g.id === gid ? " selected" : "") + '>' + ui.esc(g.name) + '</option>').join("") +
      '</select></div>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="kicker">Daily routine · Monday to Sunday</div>' +
      '<p class="hint">Each day: heading — start time — end time — add more. Live house times stay in the data, not in these files.</p>' +
      '<div id="rtDays"></div></div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<label class="check rt-toggle"><input type="checkbox" id="rtSpecOn"' + (house.specialEnabled ? " checked" : "") + '>' +
      '<span><b>Special day timetable</b><br><span class="tiny faint">When this is on, the house follows the events below instead of the normal week.</span></span></label>' +
      '<div id="rtSpecBox" class="' + (house.specialEnabled ? "" : "is-off") + '">' +
      '<div id="rtSpecList" class="stack mt-8"></div>' +
      '<button class="btn btn-sm mt-8" id="rtSpecAdd">＋ Add more</button></div></div>' +

      '<div class="glass card-lg mt-14" data-reveal>' +
      '<label class="check rt-toggle"><input type="checkbox" id="rtHalfOn"' + (house.halfEnabled ? " checked" : "") + '>' +
      '<span><b>Half-day timetable</b><br><span class="tiny faint">Pick morning or afternoon, then set the times for that section.</span></span></label>' +
      '<div id="rtHalfBox" class="' + (house.halfEnabled ? "" : "is-off") + '">' +
      '<div class="chips mt-8">' +
      '<label class="pill btn-like' + (house.halfSection !== "afternoon" ? " gold" : "") + '"><input type="radio" name="rtSec" value="morning"' +
      (house.halfSection !== "afternoon" ? " checked" : "") + '> Morning section</label>' +
      '<label class="pill btn-like' + (house.halfSection === "afternoon" ? " gold" : "") + '"><input type="radio" name="rtSec" value="afternoon"' +
      (house.halfSection === "afternoon" ? " checked" : "") + '> Afternoon section</label></div>' +
      '<div id="rtHalfList" class="stack mt-8"></div>' +
      '<button class="btn btn-sm mt-8" id="rtHalfAdd">＋ Add more</button></div></div>';

    function saveWeekDay(day) {
      const box = document.getElementById("rtDay" + day);
      if (!box) return;
      const rows = readEventLines(box);
      TT.weeklyOf(gid, day).forEach(e => Rooh.ttWeekly.remove(e.id));
      rows.forEach(r => { try { TT.addWeekly(Object.assign({ groupId: gid, day: day }, r)); } catch (err) {} });
    }
    function drawDays() {
      const wrap = document.getElementById("rtDays");
      wrap.innerHTML = TT.DAYS.map((name, day) => {
        const list = TT.weeklyOf(gid, day);
        const rows = list.length ? list : [];
        return '<details class="tt-day" ' + (day === new Date().getDay() ? "open" : "") + '>' +
          '<summary><b>' + name + '</b><span class="pill sm">' + rows.length + '</span></summary>' +
          '<div class="stack mt-8" id="rtDay' + day + '">' +
          (rows.length ? rows.map((e, i) => eventLine(e, i, "w" + day)).join("") : eventLine(blankEvent("Prayer"), 0, "w" + day)) +
          '</div><button class="btn btn-sm mt-8" data-addday="' + day + '">＋ Add more</button></details>';
      }).join("");
      wrap.querySelectorAll("[data-addday]").forEach(b => {
        const day = +b.dataset.addday;
        b.addEventListener("click", () => {
          const box = document.getElementById("rtDay" + day);
          box.insertAdjacentHTML("beforeend", eventLine(blankEvent("Other"), box.children.length, "w" + day));
          wireDay(day);
        });
      });
      TT.DAYS.forEach((_, day) => wireDay(day));
    }
    function wireDay(day) {
      const box = document.getElementById("rtDay" + day);
      if (!box) return;
      const save = () => { saveWeekDay(day); };
      box.querySelectorAll("input").forEach(inp => {
        inp.oninput = inp.onchange = () => { clearTimeout(box._t); box._t = setTimeout(save, 280); };
      });
      box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => {
        const row = b.closest(".tt-inline");
        if (row) row.remove();
        save();
      });
    }

    function drawSpec() {
      const list = TT.routine().special;
      const box = document.getElementById("rtSpecList");
      box.innerHTML = (list.length ? list : [blankEvent("Event")]).map((e, i) => eventLine(e, i, "sp")).join("");
      const save = () => { TT.saveRoutine({ special: readEventLines(box) }); };
      box.querySelectorAll("input").forEach(inp => inp.onchange = save);
      box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { b.closest(".tt-inline").remove(); save(); });
    }
    function drawHalf() {
      const r = TT.routine();
      const key = r.halfSection === "afternoon" ? "halfAfternoon" : "halfMorning";
      const list = r[key] || [];
      const box = document.getElementById("rtHalfList");
      box.innerHTML = (list.length ? list : [blankEvent("Prayer")]).map((e, i) => eventLine(e, i, "hf")).join("");
      const save = () => {
        const patch = {};
        patch[key] = readEventLines(box);
        TT.saveRoutine(patch);
      };
      box.querySelectorAll("input").forEach(inp => inp.onchange = save);
      box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { b.closest(".tt-inline").remove(); save(); });
    }

    document.getElementById("rtG").addEventListener("change", (e) => {
      gid = e.target.value; sessionStorage.setItem("rooh_tt_mg", gid); drawDays();
    });
    document.getElementById("rtSpecOn").addEventListener("change", (e) => {
      TT.saveRoutine({ specialEnabled: e.target.checked });
      document.getElementById("rtSpecBox").classList.toggle("is-off", !e.target.checked);
      audit.log(me.name, e.target.checked ? "Enabled the special-day timetable" : "Turned off the special-day timetable");
    });
    document.getElementById("rtHalfOn").addEventListener("change", (e) => {
      TT.saveRoutine({ halfEnabled: e.target.checked });
      document.getElementById("rtHalfBox").classList.toggle("is-off", !e.target.checked);
      audit.log(me.name, e.target.checked ? "Enabled the half-day timetable" : "Turned off the half-day timetable");
    });
    document.querySelectorAll("[name=rtSec]").forEach(r => r.addEventListener("change", () => {
      TT.saveRoutine({ halfSection: r.value });
      document.querySelectorAll("[name=rtSec]").forEach(x => x.parentElement.classList.toggle("gold", x.checked));
      drawHalf();
    }));
    document.getElementById("rtSpecAdd").addEventListener("click", () => {
      const box = document.getElementById("rtSpecList");
      box.insertAdjacentHTML("beforeend", eventLine(blankEvent("Event"), box.children.length, "sp"));
      const save = () => { TT.saveRoutine({ special: readEventLines(box) }); };
      box.querySelectorAll("input").forEach(inp => inp.onchange = save);
      box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { b.closest(".tt-inline").remove(); save(); });
    });
    document.getElementById("rtHalfAdd").addEventListener("click", () => {
      const box = document.getElementById("rtHalfList");
      box.insertAdjacentHTML("beforeend", eventLine(blankEvent("Prayer"), box.children.length, "hf"));
      const r = TT.routine();
      const key = r.halfSection === "afternoon" ? "halfAfternoon" : "halfMorning";
      const patch = {}; patch[key] = readEventLines(box);
      TT.saveRoutine(patch);
      drawHalf();
    });

    drawDays(); drawSpec(); drawHalf();
  }

  /* ---------- CLASS HOURS ----------
     Step 1: the daily shape (the same five periods and breaks every
             day) is built once, by hand.
     Step 2: week by week only the subjects are edited on a grid.
     The result drops straight into the day's timetable, so the
     dashboard can say which class is running and which is next.
     ------------------------------------------------------------ */
  function mgClass(host, me) {
    const CH = TT.classHours;
    const batches = CH.batches();
    let batch = sessionStorage.getItem("rooh_tt_batch") || batches[0];
    if (batches.indexOf(batch) < 0) batch = batches[0];
    const groups = TT.groups();
    const groupOf = (b) => groups.find(g => g.name === b || (g.batches || []).indexOf(b) >= 0);

    host.innerHTML =
      '<p class="hint" data-reveal>Each batch keeps its own class hours. Heading — start — end — add more. A special class after the normal day sits under each batch.</p>' +
      '<div class="chips mt-8" id="cbChips">' +
      batches.map(b => '<button class="pill btn-like' + (b === batch ? " gold" : "") + '" data-batch="' + ui.esc(b) + '">' + ui.esc(b) + '</button>').join("") +
      '</div>' +
      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="row-between"><div class="kicker" id="cbTitle">Class periods · ' + ui.esc(batch) + '</div>' +
      '<button class="btn btn-sm btn-primary" id="cbAdd">＋ Add more</button></div>' +
      '<div class="stack mt-8" id="cbList"></div></div>' +
      '<div class="glass card-lg mt-14" data-reveal>' +
      '<div class="row-between"><div class="kicker">Special class after the normal time</div>' +
      '<button class="btn btn-sm" id="csAdd">＋ Add more</button></div>' +
      '<p class="hint">Used for extra lectures, choir practice or a guest class after the last period.</p>' +
      '<div class="stack mt-8" id="csList"></div></div>' +
      '<div class="glass card-lg mt-14" data-reveal><div class="kicker">Subjects for this week</div>' +
      '<div class="field mt-8"><label class="lbl">Day</label><select class="input" id="chD">' +
      [1, 2, 3, 4, 5, 6, 0].map(dv => '<option value="' + dv + '"' + (dv === new Date().getDay() ? " selected" : "") + '>' + TT.DAYS[dv] + '</option>').join("") +
      '</select></div><div class="stack mt-8" id="chGrid"></div></div>';

    function gid() {
      const g = groupOf(batch);
      return g ? g.id : (groups[0] && groups[0].id);
    }
    function drawPeriods() {
      document.getElementById("cbTitle").textContent = "Class periods · " + batch;
      const st = CH.structure(batch);
      const box = document.getElementById("cbList");
      box.innerHTML = st.length ? st.map((p, i) => eventLine({ activity: p.label || (p.kind === "break" ? "Break" : "Period"), start: p.start, end: p.end }, i, "cp")).join("")
        : eventLine({ activity: "Period 1", start: "09:00", end: "09:45" }, 0, "cp");
      const save = () => {
        const rows = readEventLines(box);
        const list = rows.map((r, i) => ({
          id: (st[i] && st[i].id) || ("cp_" + batch.replace(/\s+/g, "") + "_" + i + "_" + Date.now().toString(36)),
          kind: /break|tea|lunch|recess/i.test(r.activity) ? "break" : "period",
          label: r.activity, start: r.start, end: r.end
        }));
        CH.saveStructure(list, batch);
        drawGrid();
      };
      box.querySelectorAll("input").forEach(inp => inp.onchange = () => { clearTimeout(box._t); box._t = setTimeout(save, 280); });
      box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { b.closest(".tt-inline").remove(); save(); });
    }
    function drawSpecial() {
      const st = CH.specialOf(batch);
      const box = document.getElementById("csList");
      box.innerHTML = st.length ? st.map((p, i) => eventLine({ activity: p.label || "Special class", start: p.start, end: p.end }, i, "cs")).join("")
        : "";
      if (!box.innerHTML) box.innerHTML = '<p class="muted tiny" id="csEmpty">No special class after hours yet.</p>';
      const save = () => {
        const rows = readEventLines(box);
        const pack = CH.packOf(batch);
        pack.special = rows.map((r, i) => ({
          id: (st[i] && st[i].id) || ("cs_" + i + "_" + Date.now().toString(36)),
          kind: "special", label: r.activity, start: r.start, end: r.end
        }));
        CH.savePack(batch, pack);
      };
      box.querySelectorAll("input").forEach(inp => inp.onchange = save);
      box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { b.closest(".tt-inline").remove(); save(); });
    }
    function drawGrid() {
      const teaching = CH.teaching(batch);
      const holder = document.getElementById("chGrid");
      const day = +document.getElementById("chD").value;
      const g = gid();
      if (!teaching.length) { holder.innerHTML = '<p class="muted tiny">Add the periods above first.</p>'; return; }
      holder.innerHTML = teaching.map((p, i) => {
        const c = CH.cell(g, day, p.id) || {};
        return '<div class="cls-cell">' +
          '<div class="cls-when"><b>' + ui.esc(p.label || ("Period " + (i + 1))) + '</b>' +
          '<span>' + ui.fmtTime(p.start) + ' – ' + ui.fmtTime(p.end) + '</span></div>' +
          '<div class="cls-fields">' +
          '<input class="input" data-cs="' + p.id + '" value="' + ui.esc(c.subject || "") + '" placeholder="Subject">' +
          '<input class="input" data-ct="' + p.id + '" value="' + ui.esc(c.teacher || "") + '" placeholder="Teacher">' +
          '<input class="input" data-cr="' + p.id + '" value="' + ui.esc(c.room || "") + '" placeholder="Room">' +
          '</div></div>';
      }).join("");
      const save = (pid) => {
        const q = (sel) => { const el = holder.querySelector('[data-' + sel + '="' + pid + '"]'); return el ? el.value.trim() : ""; };
        CH.setCell(g, day, pid, { subject: q("cs"), teacher: q("ct"), room: q("cr") });
      };
      holder.querySelectorAll("[data-cs],[data-ct],[data-cr]").forEach(inp => {
        inp.addEventListener("change", () => save(inp.dataset.cs || inp.dataset.ct || inp.dataset.cr));
      });
    }

    document.querySelectorAll("[data-batch]").forEach(b => b.addEventListener("click", () => {
      batch = b.dataset.batch; sessionStorage.setItem("rooh_tt_batch", batch);
      document.querySelectorAll("[data-batch]").forEach(x => x.classList.toggle("gold", x === b));
      drawPeriods(); drawSpecial(); drawGrid();
    }));
    document.getElementById("cbAdd").addEventListener("click", () => {
      const n = CH.structure(batch).length + 1;
      CH.addPeriod({ kind: "period", label: "Period " + n, start: "14:00", end: "14:45" }, batch);
      drawPeriods(); drawGrid();
    });
    document.getElementById("csAdd").addEventListener("click", () => {
      CH.addPeriod({ kind: "special", label: "Special class", start: "16:00", end: "17:00" }, batch);
      drawSpecial();
    });
    document.getElementById("chD").addEventListener("change", drawGrid);
    drawPeriods(); drawSpecial(); drawGrid();
  }

  /* ---------- WEEKLY ---------- */
  function mgWeekly(host, me) {
    const groups = TT.groups();
    let gid = sessionStorage.getItem("rooh_tt_mg") || (groups[0] && groups[0].id);
    if (!groups.some(g => g.id === gid)) gid = groups[0] && groups[0].id;

    host.innerHTML =
      '<div class="field"><label class="lbl">Group</label><select class="input" id="mwG">' +
      groups.map(g => '<option value="' + g.id + '"' + (g.id === gid ? " selected" : "") + '>' + ui.esc(g.name) + '</option>').join("") +
      '</select></div>' +
      '<p class="hint mt-8">Monday to Sunday. Each event is heading — start — end. Tap add more under a day.</p>' +
      '<div id="mwDays" class="mt-8"></div>';

    function saveDay(day) {
      const box = document.getElementById("mwDay" + day);
      const rows = readEventLines(box);
      TT.weeklyOf(gid, day).forEach(e => Rooh.ttWeekly.remove(e.id));
      rows.forEach(r => { try { TT.addWeekly(Object.assign({ groupId: gid, day: day }, r)); } catch (err) {} });
    }
    function draw() {
      document.getElementById("mwDays").innerHTML = TT.DAYS.map((name, day) => {
        const list = TT.weeklyOf(gid, day);
        return '<details class="tt-day" ' + (day === new Date().getDay() ? "open" : "") + '>' +
          '<summary><b>' + name + '</b><span class="pill sm">' + list.length + '</span></summary>' +
          '<div class="stack mt-8" id="mwDay' + day + '">' +
          (list.length ? list.map((e, i) => eventLine(e, i, "mw" + day)).join("") : "") +
          '</div><button class="btn btn-sm mt-8" data-addw="' + day + '">＋ Add more</button></details>';
      }).join("");
      document.querySelectorAll("[data-addw]").forEach(b => b.addEventListener("click", () => {
        const day = +b.dataset.addw;
        const box = document.getElementById("mwDay" + day);
        box.insertAdjacentHTML("beforeend", eventLine(blankEvent("Other"), box.children.length, "mw" + day));
        wire(day);
      }));
      TT.DAYS.forEach((_, d) => wire(d));
    }
    function wire(day) {
      const box = document.getElementById("mwDay" + day);
      if (!box) return;
      const save = () => saveDay(day);
      box.querySelectorAll("input").forEach(inp => inp.onchange = save);
      box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { b.closest(".tt-inline").remove(); save(); });
    }
    document.getElementById("mwG").addEventListener("change", (e) => {
      gid = e.target.value; sessionStorage.setItem("rooh_tt_mg", gid); draw();
    });
    draw();
  }

  /* ---------- SPECIAL DAYS ---------- */
  function mgSpecial(host, me) {
    const groups = TT.groups();
    host.innerHTML =
      '<button class="btn btn-primary btn-block" id="msAdd">＋ New special timetable</button>' +
      '<div class="stack mt-14" id="msList"></div>';

    function draw() {
      const l = Rooh.ttSpecial.all().sort((a, b) => b.date.localeCompare(a.date));
      document.getElementById("msList").innerHTML = l.length ? l.map((s, i) =>
        '<div class="glass card" data-reveal="left" style="--i:' + (i % 10) + '">' +
        '<div class="row-between"><div><div class="kicker">' + ui.fmtDateLong(s.date) + '</div>' +
        '<div class="tt-special-title">' + ui.esc(s.title) + '</div>' +
        '<div class="tiny faint">' + ((s.groups && s.groups.length)
          ? s.groups.map(g => { const x = TT.groupById(g); return x ? x.name : ""; }).filter(Boolean).join(", ")
          : "Every group") + ' · ' + (s.entries || []).length + ' periods</div></div>' +
        '<span class="chips"><button class="icon-btn sm" data-sp="' + s.id + '">✏️</button>' +
        '<button class="icon-btn sm" data-sd="' + s.id + '">🗑️</button></span></div></div>').join("")
        : ui.empty("🎉", "No special timetables yet", "Feast days and seminary events go here.");

      document.querySelectorAll("[data-sp]").forEach(b => b.addEventListener("click", () => editSpecial(Rooh.ttSpecial.byId(b.dataset.sp), me, draw)));
      document.querySelectorAll("[data-sd]").forEach(b => b.addEventListener("click", async () => {
        if (!await ui.confirmBox({ message: "Delete this special timetable?", danger: true })) return;
        Rooh.ttSpecial.remove(b.dataset.sd);
        audit.log(me.name, "Deleted a special timetable");
        ui.toast("Deleted", "ok"); draw();
      }));
      Motion.mount(document.getElementById("msList"));
    }

    document.getElementById("msAdd").addEventListener("click", () => {
      ui.modal({
        title: "New special timetable", okText: "Create",
        body: '<div class="stack">' +
          '<div class="field"><label class="lbl">Date *</label><input type="date" class="input" id="spD" value="' + util.todayStr() + '"></div>' +
          '<div class="field"><label class="lbl">What is it *</label><input class="input" id="spT" placeholder="e.g. Seminary Feast Day"></div>' +
          '<div class="field"><label class="lbl">Which groups</label><select class="input" id="spG" multiple size="' + Math.min(5, groups.length + 1) + '">' +
          '<option value="">— Every group —</option>' +
          groups.map(g => '<option value="' + g.id + '">' + ui.esc(g.name) + '</option>').join("") + '</select>' +
          '<div class="tiny faint" style="margin-top:6px">Leave nothing selected to apply it to the whole seminary.</div></div>' +
          '</div>',
        onOk: () => {
          const date = document.getElementById("spD").value;
          const title = document.getElementById("spT").value.trim();
          if (!date || !title) { ui.toast("A date and a name are needed.", "err"); return; }
          const sel = Array.prototype.slice.call(document.getElementById("spG").selectedOptions).map(o => o.value).filter(Boolean);
          const tmpl = TT.routine();
          const seed = (tmpl.specialEnabled && tmpl.special.length) ? tmpl.special.slice() : [];
          const s = Rooh.ttSpecial.add({ date: date, title: title, groups: sel, entries: seed });
          audit.log(me.name, "Created the special timetable “" + title + "” for " + date);
          ui.closeModal();
          editSpecial(s, me, draw);
        }
      });
    });
    draw();
  }

  function editSpecial(s, me, after) {
    if (!s) return;
    function body() {
      const l = (s.entries || []);
      return '<div class="stack">' +
        '<div class="kicker">' + ui.fmtDateLong(s.date) + ' · ' + ui.esc(s.title) + '</div>' +
        '<div class="stack" id="seList">' + (l.length ? l.map((e, i) =>
          '<div class="tt-row"><div class="tt-time"><b>' + ui.fmtTime(e.start) + '</b><span>' + ui.fmtTime(e.end) + '</span></div>' +
          '<div class="tt-body"><div class="tt-act">' + TT.icon(e.type) + ' ' + ui.esc(e.activity) + '</div>' +
          '<div class="tt-meta">' + [e.type, e.location].filter(Boolean).map(ui.esc).join(" · ") + '</div></div>' +
          '<div class="tt-actions"><button class="icon-btn sm" data-se="' + i + '">🗑️</button></div></div>').join("")
          : '<p class="muted tiny">No periods yet.</p>') + '</div>' +
        '<button class="btn btn-primary btn-block" id="seAdd">＋ Add a period</button></div>';
    }
    function open() {
      ui.modal({
        title: "Special timetable", okText: "Done", body: body(),
        onMount: (r) => {
          r.querySelectorAll("[data-se]").forEach(b => b.addEventListener("click", () => {
            const l = (s.entries || []).slice(); l.splice(+b.dataset.se, 1);
            Rooh.ttSpecial.update(s.id, { entries: l }); s.entries = l;
            ui.closeModal(); open();
          }));
          r.querySelector("#seAdd").addEventListener("click", () => {
            ui.closeModal();
            ui.modal({
              title: "Add a period", subtitle: s.title, okText: "Add", body: periodBody(null),
              onOk: () => {
                try {
                  const l = (s.entries || []).slice();
                  l.push(periodRead());
                  l.sort((a, b) => a.start.localeCompare(b.start));
                  Rooh.ttSpecial.update(s.id, { entries: l }); s.entries = l;
                  ui.closeModal(); open();
                } catch (err) { ui.toast(err.message, "err"); }
              }
            });
          });
        },
        onOk: () => {
          ui.closeModal();
          if (after) after();
          const gid = (s.groups && s.groups[0]) || (TT.groups()[0] && TT.groups()[0].id);
          maybeNotify(gid, "Timetable Updated",
            ui.fmtDateLong(s.date) + " follows a special timetable: " + s.title + ".", me);
        }
      });
    }
    open();
  }

  /* ---------- DATE CHANGES ---------- */
  function mgMods(host, me) {
    const groups = TT.groups();
    let gid = sessionStorage.getItem("rooh_tt_mg") || (groups[0] && groups[0].id);
    if (!groups.some(g => g.id === gid)) gid = groups[0] && groups[0].id;
    let date = util.todayStr();

    host.innerHTML =
      '<div class="grid grid-2">' +
      '<div class="field"><label class="lbl">Group</label><select class="input" id="mdG">' +
      groups.map(g => '<option value="' + g.id + '"' + (g.id === gid ? " selected" : "") + '>' + ui.esc(g.name) + '</option>').join("") +
      '</select></div>' +
      '<div class="field"><label class="lbl">Date</label><input type="date" class="input" id="mdD" value="' + date + '"></div>' +
      '</div>' +
      '<div class="chips mt-8">' +
      '<button class="btn btn-sm btn-primary" id="mdAdd">＋ Add a period</button>' +
      '<button class="btn btn-sm" id="mdHalf">🌤️ Half day</button>' +
      '<button class="btn btn-sm btn-danger" id="mdClear">Undo all changes</button>' +
      '</div>' +
      '<div class="stack mt-14" id="mdList"></div>';

    function draw() {
      const d = TT.forDate(date, gid);
      document.getElementById("mdList").innerHTML =
        (d.special ? '<div class="tt-alert" style="margin-bottom:10px">This date already follows the special timetable “' + ui.esc(d.special.title) + '”.</div>' : "") +
        (d.entries.length ? d.entries.map((e, i) => entryRow(e, i, {
          actions: (x) => (x.added ? '' :
            '<button class="icon-btn sm" data-mx="' + x.id + '" title="Change">✏️</button>' +
            (x.cancelled ? '' : '<button class="icon-btn sm" data-mc="' + x.id + '" title="Cancel">✖️</button>')) +
            (x.added ? '<button class="icon-btn sm" data-mr="' + x.id + '">🗑️</button>' : "")
        })).join("") : ui.empty("🗓️", "Nothing on this date", "Nothing to change yet."));

      document.querySelectorAll("[data-mc]").forEach(b => b.addEventListener("click", async () => {
        if (!await ui.confirmBox({ message: "Cancel this period on " + ui.fmtDateLong(date) + " only?", danger: true })) return;
        Rooh.ttMods.add({ date: date, groupId: gid, kind: "cancel", entryId: b.dataset.mc });
        audit.log(me.name, "Cancelled a period on " + date);
        draw();
        maybeNotify(gid, "Timetable Updated", "A period on " + ui.fmtDateLong(date) + " has been cancelled.", me);
      }));
      document.querySelectorAll("[data-mx]").forEach(b => b.addEventListener("click", () => {
        const cur = TT.forDate(date, gid).entries.find(e => e.id === b.dataset.mx);
        ui.modal({
          title: "Change this period", subtitle: ui.fmtDateLong(date) + " only", okText: "Save the change",
          body: periodBody(cur),
          onOk: () => {
            try {
              Rooh.ttMods.add({ date: date, groupId: gid, kind: "edit", entryId: b.dataset.mx, entry: periodRead() });
              audit.log(me.name, "Changed a period on " + date);
              ui.closeModal(); draw();
              maybeNotify(gid, "Timetable Updated", "A period on " + ui.fmtDateLong(date) + " has been changed.", me);
            } catch (err) { ui.toast(err.message, "err"); }
          }
        });
      }));
      document.querySelectorAll("[data-mr]").forEach(b => b.addEventListener("click", () => {
        Rooh.ttMods.remove(b.dataset.mr); ui.toast("Removed", "ok"); draw();
      }));
      Motion.mount(document.getElementById("mdList"));
    }

    document.getElementById("mdG").addEventListener("change", (e) => { gid = e.target.value; sessionStorage.setItem("rooh_tt_mg", gid); draw(); });
    document.getElementById("mdD").addEventListener("change", (e) => { date = e.target.value; draw(); });

    document.getElementById("mdAdd").addEventListener("click", () => {
      ui.modal({
        title: "Add a period", subtitle: ui.fmtDateLong(date) + " only", okText: "Add", body: periodBody(null),
        onOk: () => {
          try {
            Rooh.ttMods.add({ date: date, groupId: gid, kind: "add", entry: periodRead() });
            audit.log(me.name, "Added a period on " + date);
            ui.closeModal(); draw();
            maybeNotify(gid, "Timetable Updated", "A period has been added on " + ui.fmtDateLong(date) + ".", me);
          } catch (err) { ui.toast(err.message, "err"); }
        }
      });
    });

    document.getElementById("mdHalf").addEventListener("click", () => {
      const house = TT.routine();
      const base = TT.forDate(date, gid).entries.filter(e => !e.added);
      ui.modal({
        title: "Half day", subtitle: ui.fmtDateLong(date), okText: "Save the half day",
        body: (house.halfEnabled
          ? '<p class="muted" style="line-height:1.7">Choose the section that still runs. Times come from Daily routine → Half-day timetable.</p>' +
            '<div class="stack mt-8">' +
            '<label class="check"><input type="radio" name="hdSec" value="morning" checked><span>Morning section</span></label>' +
            '<label class="check"><input type="radio" name="hdSec" value="afternoon"><span>Afternoon section</span></label></div>'
          : '<p class="muted" style="line-height:1.7">Tick the periods that still happen. Everything else is taken off this day.</p>' +
            '<div class="stack mt-8">' + (base.map(e =>
              '<label class="check"><input type="checkbox" class="hdC" value="' + e.id + '" checked>' +
              '<span>' + ui.fmtTime(e.start) + ' · ' + ui.esc(e.activity) + '</span></label>').join("") ||
              '<p class="muted tiny">Nothing scheduled — enable the half-day template in Daily routine instead.</p>') + '</div>'),
        onOk: () => {
          TT.modsFor(date, gid).filter(m => m.kind === "halfday").forEach(m => Rooh.ttMods.remove(m.id));
          if (house.halfEnabled) {
            const sec = (document.querySelector("[name=hdSec]:checked") || {}).value || "morning";
            Rooh.ttMods.add({ date: date, groupId: gid, kind: "halfday", section: sec });
          } else {
            const keep = Array.prototype.slice.call(document.querySelectorAll(".hdC:checked")).map(c => c.value);
            Rooh.ttMods.add({ date: date, groupId: gid, kind: "halfday", keep: keep });
          }
          audit.log(me.name, "Marked " + date + " as a half day");
          ui.closeModal(); draw();
          maybeNotify(gid, "Timetable Updated", ui.fmtDateLong(date) + " is a half day.", me);
        }
      });
    });

    document.getElementById("mdClear").addEventListener("click", async () => {
      const l = TT.modsFor(date, gid);
      if (!l.length) { ui.toast("There are no changes on this date."); return; }
      if (!await ui.confirmBox({ message: "Undo all " + l.length + " change(s) on " + ui.fmtDateLong(date) + "?", danger: true })) return;
      l.forEach(m => Rooh.ttMods.remove(m.id));
      audit.log(me.name, "Undid the timetable changes on " + date);
      ui.toast("Back to the normal timetable", "ok"); draw();
    });

    draw();
  }

  /* ---------- GROUPS ---------- */
  function mgGroups(host, me) {
    host.innerHTML =
      '<button class="btn btn-primary btn-block" id="mgAdd">＋ New group</button>' +
      '<div class="stack mt-14" id="mgList"></div>' +
      '<p class="hint mt-8">A member is given the first group that matches their batch, then their role, and the whole-seminary group if nothing else fits.</p>';

    function draw() {
      const l = TT.groups();
      document.getElementById("mgList").innerHTML = l.map((g, i) =>
        '<div class="row" data-reveal="left" style="--i:' + (i % 10) + '"><div class="row-main">' +
        '<div class="avatar">' + (g.everyone ? "🏛️" : "🎓") + '</div>' +
        '<div style="min-width:0"><div class="nm">' + ui.esc(g.name) + '</div>' +
        '<div class="meta">' + (g.everyone ? "Everyone" :
          [(g.batches || []).join(", "), (g.roles || []).join(", ")].filter(Boolean).join(" · ") || "No one matched yet") +
        ' · ' + TT.membersOf(g.id).length + ' members</div></div></div>' +
        '<span class="chips"><button class="icon-btn sm" data-gd="' + g.id + '">🗑️</button></span></div>').join("");

      document.querySelectorAll("[data-gd]").forEach(b => b.addEventListener("click", async () => {
        if (!await ui.confirmBox({ message: "Delete this group and its weekly timetable?", danger: true })) return;
        TT.weeklyOf(b.dataset.gd).forEach(e => Rooh.ttWeekly.remove(e.id));
        Rooh.ttGroups.remove(b.dataset.gd);
        audit.log(me.name, "Deleted a timetable group");
        ui.toast("Deleted", "ok"); draw();
      }));
      Motion.mount(document.getElementById("mgList"));
    }

    document.getElementById("mgAdd").addEventListener("click", () => {
      const batches = config.BATCHES;
      const roles = ["father", "brother", "staff", "workmaster", "vehiclemaster", "uploader"];
      ui.modal({
        title: "New timetable group", okText: "Create",
        body: '<div class="stack">' +
          '<div class="field"><label class="lbl">Name *</label><input class="input" id="ggN" placeholder="e.g. Second Theology"></div>' +
          '<label class="check"><input type="checkbox" id="ggE"><span>This group is the whole seminary</span></label>' +
          '<div class="field"><label class="lbl">Batches in this group</label><select class="input" id="ggB" multiple size="' + Math.min(5, batches.length || 1) + '">' +
          batches.map(b => '<option>' + ui.esc(b) + '</option>').join("") + '</select></div>' +
          '<div class="field"><label class="lbl">Roles in this group</label><select class="input" id="ggR" multiple size="4">' +
          roles.map(r => '<option value="' + r + '">' + ui.esc(auth.roleById(r).label) + '</option>').join("") + '</select></div>' +
          '</div>',
        onOk: () => {
          try {
            TT.addGroup({
              name: document.getElementById("ggN").value,
              everyone: document.getElementById("ggE").checked,
              batches: Array.prototype.slice.call(document.getElementById("ggB").selectedOptions).map(o => o.value),
              roles: Array.prototype.slice.call(document.getElementById("ggR").selectedOptions).map(o => o.value)
            });
            audit.log(me.name, "Created a timetable group");
            ui.closeModal(); ui.toast("Group created", "ok"); draw();
          } catch (e) { ui.toast(e.message, "err"); }
        }
      });
    });
    draw();
  }

  function mgHistory(host) {
    const l = Rooh.audit.all().filter(a => /timetable|period|half day/i.test(a.action || "")).slice(0, 60);
    host.innerHTML = l.length ? '<div class="stack">' + l.map((a, i) =>
      '<div class="audit-row" data-reveal="left" style="--i:' + (i % 12) + '">' +
      '<div class="row-between"><b>' + ui.esc(a.who) + '</b><span class="when">' + ui.relTime(a.at) + '</span></div>' +
      '<div class="muted mt-8">' + ui.esc(a.action) + '</div></div>').join("") + '</div>'
      : ui.empty("🗂️", "No timetable changes recorded yet");
  }

  /* ============================================================
     THE DASHBOARD CARD  (used by app.js)
     ============================================================ */
  Rooh.timetableCard = function (me) {
    const g = TT.groupFor(me);
    if (!g) return "";
    const date = util.todayStr();
    const nn = TT.nowNext(date, g.id);
    if (!nn.day.entries.length) return "";
    return ui.sect("Right now · " + g.name, '<button class="btn btn-sm" data-nav="#/timetable">Timetable →</button>') +
      (nn.day.changed ? '<div class="tt-alert" data-nav="#/timetable/changes" data-reveal>⚠️ <b>Today\'s timetable has changed.</b> Tap to see what is different.</div>' : "") +
      nowNextCard(nn);
  };
})();
