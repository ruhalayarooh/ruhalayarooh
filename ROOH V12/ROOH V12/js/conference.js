/* ============================================================
   Rooh — Spiritual Conference Booking
   ------------------------------------------------------------
   A Father opens a period on a date and says how many Brothers he
   can see. Rooh divides the period into equal appointments.
   A Brother finds the Father, sees which appointments are free,
   and takes one. Both sides are told at once, and either may
   cancel — the appointment goes straight back on offer.

   A Brother never learns who else has booked.
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, conference, notifs, audit, ui, util, config, gcal } = Rooh;

  const T = (b) => conference.timeOf(b);
  const nameOf = (id) => { const u = users.byId(id); return u ? u.name : "Someone"; };
  const frName = (id) => { const u = users.byId(id); return u ? "Fr. " + u.name : "The Father"; };

  /* ---------------- notifications ---------------- */
  function tell(userId, title, message, by, type) {
    if (!userId) return;
    notifs.send({ recipients: [userId], title: title, message: message, by: by || "Spiritual Conference", type: type || "info" });
  }

  /* ============================================================
     THE PAGE
     ============================================================ */
  Rooh.views.conference = function (params) {
    const me = auth.user();
    if (!me) { Rooh.nav("#/dashboard"); return; }
    const canHold = auth.can("conference.hold");
    const canBook = auth.can("conference.book");
    const isAdmin = auth.can("roles.manage");
    if (!canHold && !canBook && !isAdmin) {
      ui.toast("The spiritual conference is for Fathers and Brothers.", "err");
      Rooh.nav("#/dashboard"); return;
    }
    Rooh.live(false);

    /* a Brother looking at one Father's open times */
    if (params && params[0] === "father" && params[1]) return fatherPage(params[1], me);

    const isRealFather = me.role === "father";
    const tab = (params && params[0]) || (isAdmin && !isRealFather ? "all" : canHold ? "times" : "find");

    const pend = canHold ? conference.pendingCount(me.id) : 0;
    const TABS = canHold
      ? [["times", "My times"], ["requests", "Requests" + (pend ? " (" + pend + ")" : "")],
         ["booked", "Booked"], ["mine", "My conferences"], ["past", "History"]]
      : [["find", "Find a Father"], ["mine", "My conferences"], ["past", "History"]];
    /* the Administrator oversees the whole system */
    if (isAdmin) TABS.push(["all", "Everything"]);

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="dove" data-lottie-speed="0.55"></div>' +
      '<div class="kicker">Spiritual Conference</div><h2>Conference</h2>' +
      '<p class="greet-sub">' + (canHold
        ? "Open the times you are free and Rooh will hand them out one by one."
        : "Find a Father, take a free appointment, and it is yours.") + '</p>' +
      '</section>' +
      '<div class="tabs mt-14" data-reveal>' +
      TABS.map(t => '<button class="tab ' + (t[0] === tab ? "active" : "") + '" data-ctab="' + t[0] + '">' + t[1] + '</button>').join("") +
      '</div>' +
      '<div class="mt-14" id="cfHost"></div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + ' <b>' + ui.esc(Rooh.t("credits.designer")) + '</b></div>');

    document.querySelectorAll("[data-ctab]").forEach(b =>
      b.addEventListener("click", () => Rooh.nav("#/conference/" + b.dataset.ctab)));

    const host = document.getElementById("cfHost");
    if (tab === "times") myTimes(host, me);
    else if (tab === "requests") requestsTab(host, me);
    else if (tab === "booked") whoBooked(host, me);
    else if (tab === "find") findFather(host, me);
    else if (tab === "mine") myConferences(host, me, canHold);
    else if (tab === "all") everything(host);
    else pastConferences(host, me, canHold);
    Motion.mount(host);
  };

  /* ============================================================
     FATHER — MY TIMES
     ============================================================ */
  function myTimes(host, me) {
    const list = conference.upcomingOf(me.id);

    host.innerHTML =
      '<button class="btn btn-primary btn-block" id="cfNew">＋ Open a new conference time</button>' +
      '<div class="stack mt-14" id="cfTimes"></div>';

    function draw() {
      const l = conference.upcomingOf(me.id);
      document.getElementById("cfTimes").innerHTML = l.length ? l.map((s, i) => {
        const subs = conference.subSlots(s);
        const taken = subs.filter(x => x.booking).length;
        return '<div class="glass card conf-slot" data-reveal="left" style="--i:' + (i % 10) + '">' +
          '<div class="row-between">' +
          '<div><div class="kicker">' + ui.fmtDateLong(s.date) + '</div>' +
          '<div class="conf-time">' + ui.fmtTime(s.start) + ' – ' + ui.fmtTime(s.end) + '</div>' +
          (s.place ? '<div class="tiny faint">' + ui.esc(s.place) + '</div>' : "") + '</div>' +
          '<div class="ta-c"><div class="conf-count">' + (s.count - taken) + '</div>' +
          '<div class="tiny faint">free of ' + s.count + '</div></div></div>' +
          '<div class="conf-pills mt-8">' + subs.map(x =>
            '<span class="conf-pill ' + (x.booking ? "taken" : "free") + '">' +
            (x.booking ? "🔴" : "🟢") + " " + ui.fmtTime(x.start) + '</span>').join("") + '</div>' +
          '<div class="row-actions mt-8">' +
          '<button class="btn btn-sm" data-open="' + s.id + '">Who has booked</button>' +
          '<button class="btn btn-sm btn-danger" data-del="' + s.id + '">Close this time</button>' +
          '</div></div>';
      }).join("") : ui.empty("🕯️", "No times open yet", "Open a period and Brothers can begin booking.");

      document.querySelectorAll("[data-open]").forEach(b =>
        b.addEventListener("click", () => slotSheet(b.dataset.open, me, draw)));
      document.querySelectorAll("[data-del]").forEach(b =>
        b.addEventListener("click", async () => {
          const s = Rooh.confSlots.byId(b.dataset.del);
          const subs = conference.subSlots(s).filter(x => x.booking);
          if (!await ui.confirmBox({
            title: "Close this time?",
            message: subs.length
              ? subs.length + " Brother(s) have booked here. They will be told it is cancelled."
              : "This period will no longer be offered.", danger: true
          })) return;
          subs.forEach(x => tell(x.booking.brotherId, "Your Spiritual Conference has been cancelled",
            frName(me.id) + " has cancelled the conference on " + ui.fmtDateLong(s.date) + " at " + ui.fmtTime(x.start) + ".",
            "Spiritual Conference", "err"));
          conference.removeSlot(s.id);
          audit.log(me.name, "Closed a spiritual conference time on " + s.date);
          ui.toast("Time closed", "ok");
          draw();
        }));
      Motion.mount(document.getElementById("cfTimes"));
    }

    document.getElementById("cfNew").addEventListener("click", () => {
      ui.modal({
        title: "Open a conference time", okText: "Open this time",
        body: '<div class="stack">' +
          '<div class="field"><label class="lbl">Date *</label><input type="date" class="input" id="csD" min="' + util.todayStr() + '" value="' + util.todayStr() + '"></div>' +
          '<div class="grid grid-2">' +
          '<div class="field"><label class="lbl">From *</label><input type="time" class="input" id="csS" value="16:00"></div>' +
          '<div class="field"><label class="lbl">To *</label><input type="time" class="input" id="csE" value="17:00"></div>' +
          '</div>' +
          '<div class="grid grid-2">' +
          '<div class="field"><label class="lbl">How many Brothers *</label><input type="number" class="input" id="csN" value="3" min="1" max="20"></div>' +
          '<div class="field"><label class="lbl">Where</label><input class="input" id="csP" placeholder="e.g. Parlour 2"></div>' +
          '</div>' +
          '<div class="field"><label class="lbl">A note for the Brothers</label><input class="input" id="csNote" placeholder="optional"></div>' +
          '<p class="hint">Rooh divides the period equally. 4:00–5:00 PM for 3 Brothers becomes three appointments of twenty minutes.</p>' +
          '</div>',
        onOk: () => {
          try {
            const s = conference.openSlot({
              fatherId: me.id,
              date: document.getElementById("csD").value,
              start: document.getElementById("csS").value,
              end: document.getElementById("csE").value,
              count: document.getElementById("csN").value,
              place: document.getElementById("csP").value.trim(),
              note: document.getElementById("csNote").value.trim()
            });
            audit.log(me.name, "Opened a spiritual conference time on " + s.date);
            ui.closeModal(); ui.toast("Time opened — Brothers can book now", "ok");
            draw();
          } catch (e) { ui.toast(e.message, "err"); }
        }
      });
    });

    draw();
  }

  /** the Father opens one period and sees exactly who is coming */
  function slotSheet(slotId, me, after) {
    const s = Rooh.confSlots.byId(slotId);
    if (!s) return;
    const subs = conference.subSlots(s);
    ui.sheet(
      '<div class="kicker">' + ui.fmtDateLong(s.date) + '</div>' +
      '<h3 style="font-family:var(--font-display);font-size:22px;margin-top:4px">' +
      ui.fmtTime(s.start) + ' – ' + ui.fmtTime(s.end) + '</h3>' +
      '<div class="list mt-14">' + subs.map(x => {
        const b = x.booking;
        const u = b ? users.byId(b.brotherId) : null;
        return '<div class="row"><div class="row-main">' +
          (u ? ui.avatar(u) : '<div class="avatar">🟢</div>') +
          '<div style="min-width:0"><div class="nm">' + (u ? ui.esc(u.name) : "Free") + '</div>' +
          '<div class="meta">' + ui.fmtTime(x.start) + ' – ' + ui.fmtTime(x.end) +
          (u && u.batch ? ' · ' + ui.esc(u.batch) : "") + '</div></div></div>' +
          (b ? '<button class="btn btn-sm btn-danger" data-cx="' + b.id + '">Cancel</button>' : "") +
          '</div>';
      }).join("") + '</div>',
      (root) => {
        root.querySelectorAll("[data-cx]").forEach(btn => btn.addEventListener("click", async () => {
          const bk = Rooh.confBook.byId(btn.dataset.cx);
          if (!await ui.confirmBox({ message: "Cancel " + nameOf(bk.brotherId) + "'s conference?", danger: true })) return;
          const tm = T(bk);
          conference.cancel(bk.id, "father");
          tell(bk.brotherId, "Your Spiritual Conference has been cancelled",
            frName(me.id) + " has cancelled your conference on " + ui.fmtDateLong(bk.date) + " at " + ui.fmtTime(tm.start) + ".",
            "Spiritual Conference", "err");
          audit.log(me.name, "Cancelled the conference of " + nameOf(bk.brotherId));
          ui.closeSheet(); ui.toast("Cancelled — the Brother has been told", "ok");
          if (after) after();
        }));
      });
  }

  /* ============================================================
     FATHER — WHO HAS BOOKED
     ============================================================ */
  function whoBooked(host, me) {
    const list = conference.forFather(me.id, false);
    host.innerHTML = list.length ? '<div class="stack">' + list.map((b, i) => {
      const u = users.byId(b.brotherId), tm = T(b);
      return '<div class="row" data-reveal="left" style="--i:' + (i % 10) + '">' +
        '<div class="row-main">' + (u ? ui.avatar(u) : '<div class="avatar">🕊️</div>') +
        '<div style="min-width:0"><div class="nm">' + ui.esc(u ? u.name : "Brother") + '</div>' +
        '<div class="meta">' + ui.fmtDate(b.date) + ' · ' + ui.fmtTime(tm.start) + ' – ' + ui.fmtTime(tm.end) +
        (u && u.batch ? ' · ' + ui.esc(u.batch) : "") + '</div></div></div>' +
        '<button class="btn btn-sm btn-danger" data-fc="' + b.id + '">Cancel</button></div>';
    }).join("") + '</div>'
      : ui.empty("🕊️", "Nobody has booked yet", "Open a time and it will appear here.");

    host.querySelectorAll("[data-fc]").forEach(btn => btn.addEventListener("click", async () => {
      const bk = Rooh.confBook.byId(btn.dataset.fc);
      if (!await ui.confirmBox({ message: "Cancel " + nameOf(bk.brotherId) + "'s conference?", danger: true })) return;
      const tm = T(bk);
      conference.cancel(bk.id, "father");
      tell(bk.brotherId, "Your Spiritual Conference has been cancelled",
        frName(me.id) + " has cancelled your conference on " + ui.fmtDateLong(bk.date) + " at " + ui.fmtTime(tm.start) + ".",
        "Spiritual Conference", "err");
      audit.log(me.name, "Cancelled the conference of " + nameOf(bk.brotherId));
      ui.toast("Cancelled", "ok"); Rooh.route();
    }));
  }

  /* ============================================================
     BROTHER — FIND A FATHER
     ============================================================ */
  function findFather(host, me) {
    const fathers = conference.fathers();
    host.innerHTML =
      '<button class="btn btn-primary btn-block" id="cfAsk">🙏 Ask a Father for a meeting</button>' +
      '<p class="hint mt-8">Take a free appointment below, or simply ask — the Father will answer with a time to come and meet him.</p>' +
      '<input class="input mt-14" id="cfQ" placeholder="🔍 Search a Father by name">' +
      '<div class="list mt-14" id="cfF"></div>';
    document.getElementById("cfAsk").addEventListener("click", () => requestModal(me));

    function draw() {
      const q = (document.getElementById("cfQ").value || "").toLowerCase();
      const l = fathers.filter(f => !q || f.name.toLowerCase().includes(q));
      document.getElementById("cfF").innerHTML = l.length ? l.map((f, i) => {
        const open = conference.upcomingOf(f.id);
        let free = 0;
        open.forEach(s => free += conference.subSlots(s).filter(x => !x.booking).length);
        return '<div class="row" data-nav="#/conference/father/' + f.id + '" data-reveal="left" style="--i:' + (i % 10) + '">' +
          '<div class="row-main">' + ui.avatar(f) +
          '<div style="min-width:0"><div class="nm">Fr. ' + ui.esc(f.name) + '</div>' +
          '<div class="meta">' + (open.length
            ? free + ' appointment' + (free === 1 ? "" : "s") + ' free · next ' + ui.fmtDate(open[0].date)
            : 'No times open just now') + '</div></div></div>' +
          '<span class="pill sm ' + (free ? "green" : "") + '">' + (free || "—") + '</span></div>';
      }).join("") : ui.empty("🕯️", "No Father found", "Try another name.");
      Motion.mount(document.getElementById("cfF"));
    }
    document.getElementById("cfQ").addEventListener("input", draw);
    draw();
  }

  /* ============================================================
     BROTHER — ONE FATHER'S OPEN TIMES
     ============================================================ */
  function fatherPage(fid, me) {
    const f = users.byId(fid);
    if (!f) { Rooh.nav("#/conference"); return; }
    const open = conference.upcomingOf(fid);

    Rooh.render(
      ui.back("Find a Father", "#/conference/find") +
      '<div class="glass prof-hero" data-reveal>' +
      '<div class="prof-photo"><img src="' + users.photoOf(f) + '" alt="' + ui.esc(f.name) + '"></div>' +
      '<div class="prof-name">Fr. ' + ui.esc(f.name) + '</div>' +
      '<div class="chips" style="justify-content:center;margin-top:8px">' +
      '<span class="pill sm">Spiritual Conference</span></div></div>' +
      '<div class="stack mt-14" id="cfSlots"></div>' +
      '<div class="watermark-block">' + ui.esc(Rooh.t("credits.line")) + '</div>');

    function draw() {
      const l = conference.upcomingOf(fid);
      document.getElementById("cfSlots").innerHTML = l.length ? l.map((s, i) => {
        const subs = conference.subSlots(s);
        return '<div class="glass card" data-reveal="left" style="--i:' + (i % 10) + '">' +
          '<div class="kicker">' + ui.fmtDateLong(s.date) + '</div>' +
          (s.place ? '<div class="tiny faint mt-8">📍 ' + ui.esc(s.place) + '</div>' : "") +
          (s.note ? '<div class="muted tiny mt-8">' + ui.esc(s.note) + '</div>' : "") +
          '<div class="conf-slotlist mt-8">' + subs.map(x =>
            x.booking
              ? '<div class="conf-row taken"><span>🔴 ' + ui.fmtTime(x.start) + ' – ' + ui.fmtTime(x.end) + '</span><span class="tiny">Booked</span></div>'
              : '<div class="conf-row free" data-book="' + s.id + ':' + x.i + '">' +
                '<span>🟢 ' + ui.fmtTime(x.start) + ' – ' + ui.fmtTime(x.end) + '</span>' +
                '<span class="btn btn-sm btn-primary">Book</span></div>').join("") +
          '</div></div>';
      }).join("") : ui.empty("🕯️", "No times open", "Fr. " + f.name + " has not opened any conference times yet.");

      document.querySelectorAll("[data-book]").forEach(el => el.addEventListener("click", () => {
        const [sid, i] = el.dataset.book.split(":");
        confirmBooking(sid, +i, me, f, draw);
      }));
      Motion.mount(document.getElementById("cfSlots"));
    }
    draw();
  }

  function confirmBooking(slotId, idx, me, f, after) {
    const s = Rooh.confSlots.byId(slotId);
    const x = conference.subSlots(s)[idx];
    ui.modal({
      title: "Book this conference?", okText: "Book it",
      body: '<div class="conf-confirm">' +
        '<div class="kv"><span class="k">Father</span><span class="v">Fr. ' + ui.esc(f.name) + '</span></div>' +
        '<div class="kv"><span class="k">Date</span><span class="v">' + ui.fmtDateLong(s.date) + '</span></div>' +
        '<div class="kv"><span class="k">Time</span><span class="v">' + ui.fmtTime(x.start) + ' – ' + ui.fmtTime(x.end) + '</span></div>' +
        (s.place ? '<div class="kv"><span class="k">Place</span><span class="v">' + ui.esc(s.place) + '</span></div>' : "") +
        '<div class="kv"><span class="k">In your name</span><span class="v">' + ui.esc(me.name) + '</span></div>' +
        '</div><p class="hint mt-8">Fr. ' + ui.esc(f.name) + ' will be told at once. You can cancel from My conferences.</p>',
      onOk: () => {
        try {
          const bk = conference.book(slotId, idx, me.id);
          tell(f.id, "New Spiritual Conference Booking",
            me.name + (me.batch ? " (" + me.batch + ")" : "") + " has booked " +
            ui.fmtDateLong(s.date) + " at " + ui.fmtTime(x.start) + ".", "Spiritual Conference", "ok");
          tell(me.id, "Spiritual Conference Booked",
            "With Fr. " + f.name + " on " + ui.fmtDateLong(s.date) + " at " + ui.fmtTime(x.start) + ".",
            "Spiritual Conference", "ok");
          audit.log(me.name, "Booked a spiritual conference with Fr. " + f.name + " on " + s.date);
          ui.closeModal();
          booked(bk, f, s, x);
          if (after) after();
        } catch (e) { ui.toast(e.message, "err"); if (after) after(); }
      }
    });
  }

  /** the confirmation, with a one-tap link into Google Calendar */
  function booked(bk, f, s, x) {
    ui.modal({
      title: "Spiritual Conference confirmed", okText: "Done",
      body: '<div class="conf-ok"><div class="conf-ok-ic">✅</div>' +
        '<div class="kv"><span class="k">Father</span><span class="v">Fr. ' + ui.esc(f.name) + '</span></div>' +
        '<div class="kv"><span class="k">Date</span><span class="v">' + ui.fmtDateLong(s.date) + '</span></div>' +
        '<div class="kv"><span class="k">Time</span><span class="v">' + ui.fmtTime(x.start) + ' – ' + ui.fmtTime(x.end) + '</span></div>' +
        '<div class="kv"><span class="k">Status</span><span class="v">Confirmed</span></div></div>' +
        '<a class="btn btn-block mt-14" target="_blank" rel="noopener" href="' +
        gcal.link({
          title: "Spiritual Conference — Fr. " + f.name, date: s.date, start: x.start, end: x.end,
          place: s.place, details: "Spiritual conference booked through Rooh."
        }) + '">📅 Add to Google Calendar</a>',
      onOk: () => { ui.closeModal(); Rooh.nav("#/conference/mine"); }
    });
  }

  /* ============================================================
     A BROTHER ASKS — Spiritual Conference, Confession, Meeting (Phase 7)
     ============================================================ */
  function requestModal(me, presetFatherId) {
    const fathers = conference.fathers();
    if (!fathers.length) { ui.toast("There are no Fathers on the roster yet.", "err"); return; }
    ui.modal({
      title: "Request Appointment with a Father", okText: "Send Request",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Which Father *</label><select class="input" id="rqF">' +
        fathers.map(f => '<option value="' + f.id + '"' + (presetFatherId === f.id ? " selected" : "") + '>Fr. ' + ui.esc(f.name) + '</option>').join("") +
        '</select></div>' +
        '<div class="field"><label class="lbl">Appointment Category *</label><select class="input" id="rqK">' +
        '<option value="conference">🕯️ Spiritual Conference</option>' +
        '<option value="confession">✝️ Confession</option>' +
        '<option value="meeting">🤝 Meeting with a Father</option>' +
        '</select></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Preferred Day</label>' +
        '<input type="date" class="input" id="rqD" min="' + util.todayStr() + '"></div>' +
        '<div class="field"><label class="lbl">Preferred Time</label>' +
        '<input type="time" class="input" id="rqT" value="16:00"></div>' +
        '</div>' +
        '<div class="field"><label class="lbl" id="rqNoteLbl">Purpose / Topic</label>' +
        '<textarea class="input" id="rqN" placeholder="Describe the general purpose or topic…"></textarea></div>' +
        '<p class="hint" id="rqHint">The Father receives an active notification and replies with a confirmed time and parlour location.</p>' +
        '</div>',
      onMount: (root) => {
        const selKind = root.querySelector("#rqK");
        const noteLbl = root.querySelector("#rqNoteLbl");
        const hint = root.querySelector("#rqHint");
        const txt = root.querySelector("#rqN");
        if (selKind) {
          selKind.addEventListener("change", () => {
            if (selKind.value === "confession") {
              noteLbl.textContent = "Optional note (no personal details needed)";
              txt.placeholder = "e.g. Seeking the Sacrament of Reconciliation";
              hint.textContent = "For Confession, please do not write personal sins or sensitive matters.";
            } else if (selKind.value === "meeting") {
              noteLbl.textContent = "Reason for meeting *";
              txt.placeholder = "Explain the topic or reason for meeting the Father…";
              hint.textContent = "The Father will review your meeting request and allocate parlour time.";
            } else {
              noteLbl.textContent = "Purpose / Topic";
              txt.placeholder = "e.g. Spiritual direction, discernment, prayer life";
              hint.textContent = "The Father sees your request and replies with the day, the time and where to come.";
            }
          });
        }
      },
      onOk: () => {
        try {
          const fid = document.getElementById("rqF").value;
          const kind = document.getElementById("rqK").value;
          const prefDate = document.getElementById("rqD").value;
          const prefTime = document.getElementById("rqT").value;
          const noteVal = document.getElementById("rqN").value.trim();

          const r = conference.request({
            brotherId: me.id, fatherId: fid, kind: kind,
            preferred: prefDate,
            preferredTime: prefTime,
            note: noteVal,
            purpose: noteVal
          });

          const label = conference.KINDS[kind] || "Appointment";

          /* Active notification to selected Father */
          tell(fid, "New " + label + " Request",
            me.name + (me.batch ? " (" + me.batch + ")" : "") + " has requested a " + label.toLowerCase() +
            (prefDate ? " on " + ui.fmtDateLong(prefDate) : "") +
            (prefTime ? " around " + ui.fmtTime(prefTime) : "") +
            (noteVal ? ". Note: “" + noteVal.slice(0, 70) + "”" : "") + ".",
            "Spiritual Conference", "info");

          /* Confirmation to Brother */
          tell(me.id, label + " Request Dispatched",
            "Your request has gone to " + frName(fid) + ". You will be notified as soon as he responds.",
            "Spiritual Conference", "ok");

          /* Log in Audit */
          audit.log(me.name, "Requested a " + label.toLowerCase() + " with " + frName(fid));

          ui.closeModal();
          ui.toast("Request dispatched to Fr. " + nameOf(fid), "ok");
          Rooh.nav("#/conference/mine");
        } catch (e) { ui.toast(e.message, "err"); }
      }
    });
  }

  /* ---------------- FATHER — the requests waiting ---------------- */
  function requestsTab(host, me) {
    function draw() {
      const pending = conference.requestsFor(me.id, "pending");
      const rescheduled = conference.requestsFor(me.id, "rescheduled");
      const answered = conference.requestsFor(me.id).filter(r => r.status !== "pending" && r.status !== "rescheduled").slice(0, 25);

      host.innerHTML =
        ui.sect("Waiting for your answer" + (pending.length ? " · " + pending.length : "")) +
        '<div class="stack" id="rqP">' + (pending.length ? pending.map((r, i) => {
          const u = users.byId(r.brotherId);
          const kindLbl = conference.KINDS[r.kind] || "Meeting";
          return '<div class="glass card conf-req" data-reveal="left" style="--i:' + (i % 10) + '">' +
            '<div class="row-main">' + (u ? ui.avatar(u) : '<div class="avatar">🕊️</div>') +
            '<div style="min-width:0"><div class="nm">' + ui.esc(u ? u.name : "Brother") + '</div>' +
            '<div class="meta">' + (u && u.batch ? ui.esc(u.batch) + ' · ' : "") + ui.relTime(r.createdAt) + '</div></div></div>' +
            '<div class="chips mt-8"><span class="pill sm ' + (r.kind === "confession" ? "rose" : r.kind === "meeting" ? "blue" : "gold") + '">' +
            ui.esc(kindLbl) + '</span>' +
            (r.preferred ? '<span class="pill sm">Preferred ' + ui.fmtDate(r.preferred) + (r.preferredTime ? " " + ui.fmtTime(r.preferredTime) : "") + '</span>' : "") + '</div>' +
            (r.note ? '<p class="muted tiny mt-8" style="line-height:1.6">“' + ui.esc(r.note) + '”</p>' : "") +
            '<div class="row-actions mt-8">' +
            '<button class="btn btn-sm btn-primary" data-ap="' + r.id + '">Give a time</button>' +
            '<button class="btn btn-sm btn-ghost" data-rs="' + r.id + '">Suggest another time</button>' +
            '<button class="btn btn-sm btn-danger" data-dc="' + r.id + '">Not now</button>' +
            '</div></div>';
        }).join("") : ui.empty("✅", "Nothing waiting", "Every request has been answered.")) + '</div>' +

        (rescheduled.length ? ui.sect("Reschedule Proposed") + '<div class="stack">' + rescheduled.map((r, i) => {
          const u = users.byId(r.brotherId);
          return '<div class="glass card" data-reveal="left" style="--i:' + i + '">' +
            '<div class="row-between"><div>' +
            '<div class="kicker">Proposed to ' + ui.esc(u ? u.name : "Brother") + '</div>' +
            '<div class="conf-time">' + ui.fmtDate(r.rescheduledDate || r.date) + ' · ' + ui.fmtTime(r.rescheduledStart || r.start) + '</div>' +
            (r.reply ? '<div class="muted tiny mt-6">“' + ui.esc(r.reply) + '”</div>' : "") +
            '</div><span class="pill sm amber">Waiting for Brother</span></div>' +
            '</div>';
        }).join("") + '</div>' : "") +

        (answered.length ? ui.sect("Handled Appointments") + '<div class="stack">' + answered.map((r, i) => {
          const u = users.byId(r.brotherId);
          const st = r.status;
          const isDone = st === "completed";
          const isOk = st === "approved";
          const isNo = st === "declined" || st === "rejected";
          return '<div class="row" data-reveal="left" style="--i:' + (i % 12) + '">' +
            '<div class="row-main"><div class="avatar">' + (isDone ? "🎓" : isOk ? "✅" : isNo ? "✖️" : "↩️") + '</div>' +
            '<div style="min-width:0"><div class="nm">' + ui.esc(u ? u.name : "Brother") + '</div>' +
            '<div class="meta">' + ui.esc(conference.KINDS[r.kind] || "") +
            (isOk ? ' · ' + ui.fmtDate(r.date) + ' ' + ui.fmtTime(r.start) : "") + '</div></div></div>' +
            '<div class="row-actions">' +
            (isOk ? '<button class="btn btn-sm btn-primary" data-done="' + r.id + '">Mark Completed</button>' : "") +
            '<span class="pill sm ' + (isDone ? "green" : isOk ? "blue" : "rose") + '">' +
            (isDone ? "Completed" : isOk ? "Scheduled" : isNo ? "Not now" : "Withdrawn") + '</span></div></div>';
        }).join("") + '</div>' : "");

      host.querySelectorAll("[data-ap]").forEach(b => b.addEventListener("click", () => approveModal(b.dataset.ap, me, draw)));
      host.querySelectorAll("[data-rs]").forEach(b => b.addEventListener("click", () => rescheduleModal(b.dataset.rs, me, draw)));
      host.querySelectorAll("[data-done]").forEach(b => b.addEventListener("click", () => {
        const r = Rooh.confReq.byId(b.dataset.done);
        if (!r) return;
        conference.complete(r.id);
        tell(r.brotherId, "Appointment Completed",
          "Your appointment with " + frName(me.id) + " on " + ui.fmtDate(r.date) + " has been marked completed.",
          "Spiritual Conference", "ok");
        ui.toast("Marked completed", "ok");
        draw();
      }));

      host.querySelectorAll("[data-dc]").forEach(b => b.addEventListener("click", () => {
        const r = Rooh.confReq.byId(b.dataset.dc);
        ui.modal({
          title: "Decline appointment", subtitle: nameOf(r.brotherId), okText: "Send reply", danger: true,
          body: '<div class="field"><label class="lbl">Reason / Word to the Brother</label>' +
            '<textarea class="input" id="dcR" placeholder="e.g. I am away for seminary duties this week — please request again next week."></textarea></div>',
          onOk: () => {
            const reply = document.getElementById("dcR").value.trim();
            conference.decline(r.id, reply);
            tell(r.brotherId, "Your request could not be taken now",
              frName(me.id) + " cannot take your " + (conference.KINDS[r.kind] || "").toLowerCase() +
              " just now." + (reply ? " “" + reply + "”" : ""), "Spiritual Conference", "err");
            audit.log(me.name, "Declined a request from " + nameOf(r.brotherId));
            ui.closeModal(); ui.toast("The Brother has been informed", "ok"); draw();
          }
        });
      }));
      Motion.mount(host);
    }
    draw();
  }

  /** Father proposes a new date and time */
  function rescheduleModal(reqId, me, after) {
    const r = Rooh.confReq.byId(reqId);
    if (!r) return;
    const u = users.byId(r.brotherId);
    ui.modal({
      title: "Suggest Another Time", subtitle: (u ? u.name : "Brother") + " · " + (conference.KINDS[r.kind] || ""),
      okText: "Send New Time",
      body: '<div class="stack">' +
        '<p class="muted tiny" style="line-height:1.6">Propose an alternative day and parlour time that suits your schedule.</p>' +
        '<div class="field"><label class="lbl">Alternative Day *</label><input type="date" class="input" id="rsD" min="' + util.todayStr() + '" value="' + util.todayStr() + '"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Start Time *</label><input type="time" class="input" id="rsS" value="16:30"></div>' +
        '<div class="field"><label class="lbl">End Time</label><input type="time" class="input" id="rsE" value="17:00"></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Parlour / Meeting Place</label><input class="input" id="rsP" placeholder="e.g. Parlour 1 / Spiritual Direction Room"></div>' +
        '<div class="field"><label class="lbl">Note to Brother</label><input class="input" id="rsR" placeholder="e.g. I was occupied on your preferred day; does this time suit you?"></div>' +
        '</div>',
      onOk: () => {
        try {
          const d = document.getElementById("rsD").value;
          const s = document.getElementById("rsS").value;
          const e = document.getElementById("rsE").value;
          const p = document.getElementById("rsP").value.trim();
          const note = document.getElementById("rsR").value.trim();
          if (!d || !s) { ui.toast("Date and time are required.", "err"); return; }

          conference.reschedule(reqId, { date: d, start: s, end: e, place: p, reply: note });
          tell(r.brotherId, "Alternative Time Suggested by " + frName(me.id),
            frName(me.id) + " suggested meeting on " + ui.fmtDateLong(d) + " at " + ui.fmtTime(s) +
            (p ? " (" + p + ")" : "") + (note ? ". Note: “" + note + "”" : ""),
            "Spiritual Conference", "info");
          audit.log(me.name, "Proposed reschedule for " + nameOf(r.brotherId));
          ui.closeModal(); ui.toast("Reschedule proposed to Brother", "ok");
          if (after) after();
        } catch (err) { ui.toast(err.message, "err"); }
      }
    });
  }

  /** the Father names the day, the time and the place */
  function approveModal(reqId, me, after) {
    const r = Rooh.confReq.byId(reqId);
    if (!r) return;
    const u = users.byId(r.brotherId);
    ui.modal({
      title: "Give a time to come", subtitle: (u ? u.name : "Brother") + " \u00b7 " + (conference.KINDS[r.kind] || ""),
      okText: "Confirm the meeting",
      body: '<div class="stack">' +
        (r.note ? '<p class="muted tiny" style="line-height:1.6">\u201c' + ui.esc(r.note) + '\u201d</p>' : "") +
        '<div class="field"><label class="lbl">Day *</label><input type="date" class="input" id="apD" min="' + util.todayStr() + '" value="' + ui.esc(r.preferred || util.todayStr()) + '"></div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Come at *</label><input type="time" class="input" id="apS" value="' + ui.esc(r.preferredTime || "16:00") + '"></div>' +
        '<div class="field"><label class="lbl">Until</label><input type="time" class="input" id="apE" value="16:30"></div>' +
        '</div>' +
        '<div class="field"><label class="lbl">Where</label><input class="input" id="apP" placeholder="e.g. Parlour 2 / Office"></div>' +
        '<div class="field"><label class="lbl">A word to the Brother</label><input class="input" id="apR" placeholder="optional"></div>' +
        '</div>',
      onOk: () => {
        try {
          const when = {
            date: document.getElementById("apD").value,
            start: document.getElementById("apS").value,
            end: document.getElementById("apE").value,
            place: document.getElementById("apP").value.trim(),
            reply: document.getElementById("apR").value.trim()
          };
          conference.approve(r.id, when);
          tell(r.brotherId, "Your " + (conference.KINDS[r.kind] || "meeting") + " is confirmed",
            frName(me.id) + " has set your time: " + ui.fmtDateLong(when.date) + " at " + ui.fmtTime(when.start) +
            (when.place ? " (" + when.place + ")" : "") + "." + (when.reply ? " \u201c" + when.reply + "\u201d" : ""),
            "Spiritual Conference", "ok");
          audit.log(me.name, "Gave a time to " + nameOf(r.brotherId) + " for " + when.date);
          ui.closeModal(); ui.toast("Confirmed — the Brother has been told", "ok");
          if (after) after();
        } catch (e) { ui.toast(e.message, "err"); }
      }
    });
  }

  /* ============================================================
     MY CONFERENCES  (both sides)
     ============================================================ */
  function myConferences(host, me, asFather) {
    const bookings = asFather ? conference.forFather(me.id, false) : conference.forBrother(me.id, false);
    const approved = conference.approvedUpcoming(me.id, asFather);
    const pending = asFather ? [] : conference.requestsBy(me.id, "pending");
    const rescheduled = asFather ? [] : conference.requestsBy(me.id, "rescheduled");

    const gLink = (title, date, s, e, place) => gcal.link({
      title: title, date: date, start: s, end: e || s, place: place, details: "Booked through Rooh."
    });

    host.innerHTML =
      (asFather ? "" : '<button class="btn btn-primary btn-block" id="cfAsk2">🙏 Ask a Father for a meeting</button>') +

      /* --- Father proposed another time (rescheduled) --- */
      (rescheduled.length ? ui.sect("Alternative Time Suggested by Father") + '<div class="stack">' + rescheduled.map((r, i) =>
        '<div class="glass card conf-wait" data-reveal="left" style="--i:' + i + ';border-left:3px solid var(--gold)">' +
        '<div class="row-between"><div>' +
        '<div class="kicker">' + ui.esc(conference.KINDS[r.kind] || "") + ' · ' + ui.esc(frName(r.fatherId)) + '</div>' +
        '<div class="conf-time" style="color:var(--gold)">' + ui.fmtDateLong(r.rescheduledDate || r.date) + ' at ' + ui.fmtTime(r.rescheduledStart || r.start) + '</div>' +
        '<div class="muted tiny mt-6">' + (r.rescheduledPlace ? '📍 ' + ui.esc(r.rescheduledPlace) + ' · ' : '') + (r.reply ? '“' + ui.esc(r.reply) + '”' : "Please confirm if this time suits you.") + '</div>' +
        '</div><span class="pill amber sm">Action Needed</span></div>' +
        '<div class="row-actions mt-8">' +
        '<button class="btn btn-sm btn-primary" data-accept-rs="' + r.id + '">Accept this time</button>' +
        '<button class="btn btn-sm btn-danger" data-wd="' + r.id + '">Decline / Cancel</button>' +
        '</div></div>').join("") + '</div>' : "") +

      /* --- still waiting for the Father to give a time --- */
      (pending.length ? ui.sect("Waiting for a time") + '<div class="stack">' + pending.map((r, i) =>
        '<div class="glass card conf-wait" data-reveal="left" style="--i:' + (i % 10) + '">' +
        '<div class="row-between"><div>' +
        '<div class="kicker">' + ui.esc(conference.KINDS[r.kind] || "") + '</div>' +
        '<div class="conf-time">' + ui.esc(frName(r.fatherId)) + '</div>' +
        '<div class="muted tiny mt-8">Asked ' + ui.relTime(r.createdAt) +
        (r.preferred ? ' · you suggested ' + ui.fmtDate(r.preferred) : "") + '</div></div>' +
        '<span class="pill amber sm">Waiting</span></div>' +
        '<div class="row-actions mt-8"><button class="btn btn-sm btn-danger" data-wd="' + r.id + '">Withdraw</button></div>' +
        '</div>').join("") + '</div>' : "") +

      /* --- the Father has given a time --- */
      (approved.length ? ui.sect("Confirmed by the Father") + '<div class="stack">' + approved.map((r, i) => {
        const other = asFather ? nameOf(r.brotherId) : frName(r.fatherId);
        return '<div class="glass card conf-mine" data-reveal="left" style="--i:' + (i % 10) + '">' +
          '<div class="row-between"><div>' +
          '<div class="kicker">' + ui.fmtDateLong(r.date) + ' \u00b7 ' + ui.esc(conference.KINDS[r.kind] || "") + '</div>' +
          '<div class="conf-time">' + ui.fmtTime(r.start) + (r.end && r.end !== r.start ? ' \u2013 ' + ui.fmtTime(r.end) : "") + '</div>' +
          '<div class="muted tiny mt-8">' + ui.esc(other) + (r.place ? ' \u00b7 ' + ui.esc(r.place) : "") + '</div>' +
          (r.reply ? '<div class="muted tiny mt-8">\u201c' + ui.esc(r.reply) + '\u201d</div>' : "") +
          '</div><span class="pill green sm">Confirmed</span></div>' +
          '<div class="row-actions mt-8">' +
          '<a class="btn btn-sm" target="_blank" rel="noopener" href="' +
          gLink((conference.KINDS[r.kind] || "Meeting") + " \u2014 " + other, r.date, r.start, r.end, r.place) +
          '">📅 Google Calendar</a>' +
          '<button class="btn btn-sm btn-danger" data-rc="' + r.id + '">Cancel</button></div></div>';
      }).join("") + '</div>' : "") +

      /* --- appointments taken from an open period --- */
      (bookings.length ? ui.sect("Booked appointments") + '<div class="stack">' + bookings.map((b, i) => {
        const tm = T(b);
        const other = asFather ? nameOf(b.brotherId) : frName(b.fatherId);
        return '<div class="glass card conf-mine" data-reveal="left" style="--i:' + (i % 10) + '">' +
          '<div class="row-between"><div>' +
          '<div class="kicker">' + ui.fmtDateLong(b.date) + '</div>' +
          '<div class="conf-time">' + ui.fmtTime(tm.start) + ' \u2013 ' + ui.fmtTime(tm.end) + '</div>' +
          '<div class="muted tiny mt-8">' + ui.esc(other) + (tm.place ? ' \u00b7 ' + ui.esc(tm.place) : "") + '</div>' +
          '</div><span class="pill green sm">Confirmed</span></div>' +
          '<div class="row-actions mt-8">' +
          '<a class="btn btn-sm" target="_blank" rel="noopener" href="' +
          gLink("Spiritual Conference \u2014 " + other, b.date, tm.start, tm.end, tm.place) + '">📅 Google Calendar</a>' +
          '<button class="btn btn-sm btn-danger" data-mc="' + b.id + '">Cancel</button></div></div>';
      }).join("") + '</div>' : "") +

      (!bookings.length && !approved.length && !pending.length
        ? ui.empty("🕯\ufe0f", "Nothing booked",
            asFather ? "Nobody has booked or asked yet." : "Take a free appointment, or ask a Father for a time.")
        : "");

    const ask = document.getElementById("cfAsk2");
    if (ask) ask.addEventListener("click", () => requestModal(me));

    /* withdraw a request that has not been answered */
    host.querySelectorAll("[data-wd]").forEach(btn => btn.addEventListener("click", async () => {
      const r = Rooh.confReq.byId(btn.dataset.wd);
      if (!await ui.confirmBox({ message: "Withdraw this request?", danger: true })) return;
      conference.withdraw(r.id);
      tell(r.fatherId, "A request was withdrawn",
        me.name + " has withdrawn the request for a " + (conference.KINDS[r.kind] || "").toLowerCase() + ".",
        "Spiritual Conference", "info");
      audit.log(me.name, "Withdrew a conference request");
      ui.toast("Withdrawn", "ok"); Rooh.route();
    }));

    /* cancel a meeting the Father had confirmed */
    host.querySelectorAll("[data-rc]").forEach(btn => btn.addEventListener("click", async () => {
      const r = Rooh.confReq.byId(btn.dataset.rc);
      if (!await ui.confirmBox({ message: "Cancel this meeting?", danger: true })) return;
      Rooh.confReq.update(r.id, { status: "cancelled", cancelledBy: asFather ? "father" : "brother", cancelledAt: Date.now() });
      const label = conference.KINDS[r.kind] || "Meeting";
      if (asFather) {
        tell(r.brotherId, "Your " + label + " has been cancelled",
          frName(me.id) + " has cancelled the meeting on " + ui.fmtDateLong(r.date) + " at " + ui.fmtTime(r.start) + ".",
          "Spiritual Conference", "err");
      } else {
        tell(r.fatherId, label + " cancelled",
          me.name + " has cancelled the meeting on " + ui.fmtDateLong(r.date) + " at " + ui.fmtTime(r.start) + ".",
          "Spiritual Conference", "err");
      }
      audit.log(me.name, "Cancelled a confirmed meeting on " + r.date);
      ui.toast("Cancelled", "ok"); Rooh.route();
    }));

    /* cancel an appointment taken from an open period */
    host.querySelectorAll("[data-mc]").forEach(btn => btn.addEventListener("click", async () => {
      const bk = Rooh.confBook.byId(btn.dataset.mc);
      if (!await ui.confirmBox({ message: "Cancel this spiritual conference?", danger: true })) return;
      const tm = T(bk);
      conference.cancel(bk.id, asFather ? "father" : "brother");
      if (asFather) {
        tell(bk.brotherId, "Your Spiritual Conference has been cancelled",
          frName(me.id) + " has cancelled the conference on " + ui.fmtDateLong(bk.date) + " at " + ui.fmtTime(tm.start) + ".",
          "Spiritual Conference", "err");
      } else {
        tell(bk.fatherId, "Spiritual Conference Cancelled",
          me.name + " has cancelled the conference on " + ui.fmtDateLong(bk.date) + " at " + ui.fmtTime(tm.start) + ". The time is free again.",
          "Spiritual Conference", "err");
      }
      audit.log(me.name, "Cancelled a spiritual conference on " + bk.date);
      ui.toast("Cancelled \u2014 the time is free again", "ok");
      Rooh.route();
    }));
  }

  /* ============================================================
     HISTORY
     ============================================================ */
  function pastConferences(host, me, asFather) {
    const t = util.todayStr();
    const reqs = (asFather ? conference.requestsFor(me.id) : conference.requestsBy(me.id))
      .filter(r => r.status !== "pending" && !(r.status === "approved" && r.date >= t))
      .map(r => ({
        date: r.date || util.todayStr(), brotherId: r.brotherId, fatherId: r.fatherId,
        status: r.status === "approved" ? "booked" : "cancelled",
        _req: r, _time: { start: r.start || "", end: r.end || "" }
      }));
    const list = (asFather ? conference.forFather(me.id, true) : conference.forBrother(me.id, true))
      .concat(reqs)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    host.innerHTML = list.length ? '<div class="stack">' + list.map((b, i) => {
      const tm = b._time || T(b);
      const other = asFather ? nameOf(b.brotherId) : "Fr. " + nameOf(b.fatherId);
      return '<div class="row" data-reveal="left" style="--i:' + (i % 12) + '">' +
        '<div class="row-main"><div class="avatar">' + (b.status === "booked" ? "🕯️" : "✖️") + '</div>' +
        '<div style="min-width:0"><div class="nm">' + ui.esc(other) + '</div>' +
        '<div class="meta">' + ui.fmtDate(b.date) + ' · ' + ui.fmtTime(tm.start) + '</div></div></div>' +
        '<span class="pill sm ' + (b.status === "booked" ? "" : "rose") + '">' +
        (b.status === "booked" ? "Held" : "Cancelled") + '</span></div>';
    }).join("") + '</div>' : ui.empty("🗂️", "Nothing in the history yet");
  }

  /* ============================================================
     ADMINISTRATOR — EVERYTHING
     ============================================================ */
  function everything(host) {
    const list = Rooh.confBook.all().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 80);
    host.innerHTML = '<div class="table-wrapper" data-reveal><table class="tbl">' +
      '<tr><th>Date</th><th>Father</th><th>Brother</th><th>Time</th><th>Status</th></tr><tbody>' +
      (list.map(b => {
        const tm = T(b);
        return '<tr><td>' + ui.fmtDate(b.date) + '</td><td>' + ui.esc(nameOf(b.fatherId)) + '</td>' +
          '<td>' + ui.esc(nameOf(b.brotherId)) + '</td><td>' + ui.fmtTime(tm.start) + '</td>' +
          '<td>' + (b.status === "booked" ? '<span class="pill sm green">Booked</span>' : '<span class="pill sm rose">Cancelled</span>') + '</td></tr>';
      }).join("") || '<tr><td colspan="5">No bookings yet</td></tr>') +
      '</tbody></table></div>';
  }

  Rooh.conferenceUI = { tell };
})();
