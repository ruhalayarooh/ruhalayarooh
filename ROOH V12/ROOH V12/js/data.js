/* ============================================================
   Rooh — Data layer  (offline-first store + seminary seed data)
   ------------------------------------------------------------
   Everything the app shows lives in ONE store. It is backed by
   localStorage so the whole app is fully usable as a live demo
   with no server. The API mirrors Firestore semantics
   (get / upsert / delete / onChange) so switching the seminary
   over to the real Firebase project is a drop-in change:

       Rooh.store.backend = "firestore"   // + paste config below

   ⭐ THE MEMBER ROSTER IS THE ONE THING YOU EDIT FOR REAL PEOPLE.
   Scroll to Rooh.ROSTER and add / edit / remove lines:
        Name, Username, Batch, Role, House
   ============================================================ */
window.Rooh = window.Rooh || {};
/* view registry — created here because data.js loads before the module files */
window.Rooh.views = window.Rooh.views || {};

(function () {
  "use strict";

  /* ---------------- seminary configuration ---------------- */
  const SEMINARY = {
    name: "Ruhalaya Major Seminary",
    long: "Ruhalaya Major Seminary — Theologate",
    place: "Ujjain, Madhya Pradesh",
    motto: "Rooh — one spirit, one house, one mission.",
    email: "office@ruhalaya.example",
    phone: "+91 00000 00000",
    established: "1980"
  };

  /* Batches and dioceses are only DEFAULTS. Once the app has run,
     the live lists live in settings, so the Uploader can create,
     rename, delete and promote them and nothing is lost on redeploy. */
  const DEFAULT_BATCHES = ["First Year", "Second Year", "Third Year", "Deacons"];
  const DEFAULT_DIOCESES = ["Ujjain", "Jhabua", "Indore", "Sagar", "Satna", "Gwalior", "Bhopal", "Jagdalpur", "Raipur"];
  const ALUMNI = "Alumni";
  /* BATCH NAMES — the named groups a member belongs to (formerly "houses").
     Only a DEFAULT: once the app has run the live list lives in settings so
     the Uploader can add, rename and delete them and nothing is lost. */
  const DEFAULT_BATCHNAMES = ["Benjamins", "Christons", "Seraphos", "Elyonites", "Faculty", "Administration"];
  const HOUSES = DEFAULT_BATCHNAMES;
  const DIOCESES = DEFAULT_DIOCESES;
  const DEFAULT_PASSWORD = "Rooh@2026";

  const firebaseConfig = {
    apiKey: "AIzaSyCx8FRJ2Xg_r6jqT1dfH9UVLFrb2gHi3es",
    authDomain: "dutyboard-adb82.firebaseapp.com",
    projectId: "dutyboard-adb82",
    storageBucket: "dutyboard-adb82.firebasestorage.app",
    messagingSenderId: "1057402071324",
    appId: "1:1057402071324:web:cd07bc89013c677689f2d9"
  };

  /* ---------------- ⭐ MEMBER ROSTER ⭐ ----------------
     Name, Username, Batch, Role, House
     Roles here:  brother | workmaster | father | staff | uploader
     (administrator accounts are created in the Admin Console)   */
  Rooh.ROSTER = `
Name, Username, Batch, Role, House
# ---- Work Masters & Heads ----
Savio Choorapuzhayil, savio.thomas, —, workmaster, Faculty
Johnson Vanchipurackal, johnson.jose, —, workmaster, Faculty
Austin Vadakkeorath, austin.thampy, —, workmaster, Faculty
Fr. Procurator, procurator, —, father, Administration
Fr. Vice Rector, vrector, —, father, Administration
# ---- First Year ----
Sebin Koickakudiyil, sebin.sojan, First Year, brother, Benjamins
Mathew Arimattomvayalil, mathew.john, First Year, brother, Benjamins
Immanuel Chackiath, immanuel.varghese, First Year, brother, Benjamins
Jithin Thekkumkattil, jithin.sunny, First Year, brother, Benjamins
Pramodith Rodda, pramodith.kumar, First Year, brother, Benjamins
Deepak Manimalayil, deepak.binoy, First Year, brother, Benjamins
Jason Attokaran, jason.jose, First Year, brother, Benjamins
Joby Perumbrayil, joby.mathew, First Year, brother, Benjamins
Ajith Palakattu, ajith.jose, First Year, brother, Benjamins
Alwin Nandhiyatt, alwin.antony, First Year, brother, Benjamins
James Vadakkekara, james.jees, First Year, brother, Benjamins
Thomas Vilayanickal, thomas.raju, First Year, brother, Benjamins
Shalbin Panamthanath, shalbin.shibu, First Year, brother, Benjamins
Aivin Kunnath, aivin.thomas, First Year, brother, Benjamins
Justin Kurishummoottil, justin.thomas, First Year, brother, Benjamins
Joel Thonakkara, joel.joseph, First Year, brother, Benjamins
# ---- Second Year ----
Atttuchalil Abraham, jison.sebastian, Second Year, brother, Christons
Chakkalayil Joseph, dominic.shaji, Second Year, brother, Christons
Linto Kakkaniyil, linto.charly, Second Year, brother, Christons
Edison Kallikadan, edison.sebastian, Second Year, brother, Christons
Anson  Kollannur, anson.martin, Second Year, brother, Christons
Adarsh Komath, adarsh.francis, Second Year, brother, Christons
Toms Komparanirapel, toms.joseph, Second Year, brother, Christons
Abin Manayathukudy, abin.biju, Second Year, brother, Christons
Biljo Parakkattu, biljo.mathew, Second Year, brother, Christons
Shibi Parambil, shibi.kunjumon, Second Year, brother, Christons
Amal Parayil, amal.pm, Second Year, brother, Christons
Sibin C.K, sibin.ck, Second Year, brother, Christons
Johncy Thundiparampil, john.chacko, Second Year, brother, Christons
Blesson Thuruthel, blesson.jacob, Second Year, brother, Christons
Alex Vadayanezhath, alex.mathew, Second Year, brother, Christons
# ---- Third Year ----
Nirmal Alackal, nirmal.martin, Third Year, brother, Seraphos
Justin Arikuzhuppil, justin.jose, Third Year, brother, Seraphos
Sibin Chethalil, sibin.james, Third Year, brother, Seraphos
Justin Eakkalayil, justin.manoj, Third Year, brother, Seraphos
Manu Kaithakulathuputhenpurayil, manu.george, Third Year, brother, Seraphos
Skaria Kavalan, skaria.joseph, Third Year, brother, Seraphos
Jinto Kollannur, jinto.kt, Third Year, brother, Seraphos
Joyal Kuriyalapuzha, joyal.thomas, Third Year, brother, Seraphos
Stains Kuttikkat, stains.kv, Third Year, brother, Seraphos
Sajith Mannoor, sajith.chandy, Third Year, brother, Seraphos
Jilson Mulamoottil, jilson.thomas, Third Year, brother, Seraphos
Jeswin Orappuzhikkal, jeswin.chandy, Third Year, brother, Seraphos
Bibin Paradiyil, bibin.roy, Third Year, brother, Seraphos
Bonny Puthenkalam, bonny.baiju, Third Year, brother, Seraphos
Milan Srampickal, milan.jose, Third Year, brother, Seraphos
Jibin Thattil, jibin.jaison, Third Year, brother, Seraphos
Sobin Thuruthel, sobin.jose, Third Year, brother, Seraphos
Georgilin Pottananiyil, georgilin.thomas, Third Year, brother, Seraphos
# ---- Deacons ----
Ambattu Sebastian, ambattu.sebastian, Deacons, brother, Elyonites
Kaithickathadathil Sebastian, jobit.michael, Deacons, brother, Elyonites
Kalarickaparambil Mathew, ashwin.saby, Deacons, brother, Elyonites
Kalathil Sebastian, denny.tomy, Deacons, brother, Elyonites
Karukayil Lukochan, robin.joseph, Deacons, brother, Elyonites
Kathullil Clement, don.scariya, Deacons, brother, Elyonites
Kochilathu Francis, romio.paul, Deacons, brother, Elyonites
Kochumannoor Tom, jestin.james, Deacons, brother, Elyonites
Kottakkattu Joseph, ebin.varghese, Deacons, brother, Elyonites
Kuttipuzha Varghese, athul.tom, Deacons, brother, Elyonites
Mqdigampelly Michael, harish.kumar, Deacons, brother, Elyonites
Nelluvelil Xavier, georgekutty.xavier, Deacons, brother, Elyonites
Parachalil Thomas, shinto.thomas, Deacons, brother, Elyonites
Pullukalayil Thomas, jibin.binoy, Deacons, brother, Elyonites
Thaliyachirayil Kuriakose, joies.joy, Deacons, brother, Elyonites
Uruppankattil Philip, philip.george, Deacons, brother, Elyonites
Valiyaplackil Kurian, stalvin.john, Deacons, brother, Elyonites
Valliparambil Joseph, jomin.antony, Deacons, brother, Elyonites
Vattapparambil John, cris.james, Deacons, brother, Elyonites`;

  /* ---------------- tiny helpers ---------------- */
  const pad = (n) => String(n).padStart(2, "0");
  const todayStr = () => {
    const d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };
  const shift = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };
  const uid = (p) => (p || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  function hash(s) {
    let h = 2166136261;
    s = String(s || "");
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  const pick = (arr, seed) => arr[hash(seed) % arr.length];

  /* ---------------- portrait generator ----------------
     Members without an uploaded photo still get a real image:
     a deterministic "stained glass" portrait plate built from
     their name (monogram + halo + colour pair).               */
  const PLATES = [
    ["#3b2a55", "#7a5cae"], ["#26374f", "#4f7fb5"], ["#4a2f2a", "#b0764a"],
    ["#2c3f37", "#5f9c7c"], ["#432a3a", "#a76384"], ["#3a3524", "#a08a4a"],
    ["#2a2f4a", "#5d6bb0"], ["#402c22", "#c08b52"]
  ];
  function initials(name) {
    return String(name || "?").replace(/^(Fr\.|Rev\.|Dn\.)\s*/i, "").trim()
      .split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  }
  function portrait(name) {
    const p = PLATES[hash(name) % PLATES.length];
    const ini = initials(name);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + p[0] + '"/><stop offset="1" stop-color="' + p[1] + '"/></linearGradient>' +
      '<radialGradient id="h" cx="50%" cy="34%" r="42%"><stop offset="0" stop-color="#f3ddaa" stop-opacity=".55"/>' +
      '<stop offset="1" stop-color="#f3ddaa" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="400" height="400" fill="url(#g)"/>' +
      '<circle cx="200" cy="140" r="120" fill="url(#h)"/>' +
      '<circle cx="200" cy="150" r="62" fill="#f7f1e4" opacity=".92"/>' +
      '<path d="M200 224c-62 0-108 40-116 96h232c-8-56-54-96-116-96z" fill="#f7f1e4" opacity=".92"/>' +
      '<circle cx="200" cy="150" r="78" fill="none" stroke="#e8c67a" stroke-opacity=".55" stroke-width="2"/>' +
      '<text x="200" y="168" font-family="Georgia,serif" font-size="58" font-weight="700" text-anchor="middle" fill="' + p[0] + '">' + ini + '</text>' +
      '</svg>';
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }

  /* ---------------- store ---------------- */
  /* Where the live copy is kept.

     BACKEND: "local"     — exactly as before: rooh_v2:*  is the data.
     BACKEND: "supabase"  — Supabase is the authority. The live copy is
       cached under its own key so the ORIGINAL rooh_v2:* data and the
       rooh_mirror:v1 backup are never written to again. They stay on
       the device as an untouched backup and as the source for the
       one-time migration. Nothing is ever deleted. */
  const ROOH_BACKEND = (window.ROOH_CONFIG && window.ROOH_CONFIG.BACKEND) || "local";
  const REMOTE = ROOH_BACKEND === "supabase";
  const SRC_KEY = "rooh_v2:";
  const KEY = REMOTE ? "rooh_cache:v1:" : SRC_KEY;
  const COLS = ["users", "duties", "notices", "events", "albums", "photos", "prayers",
    "library", "docs", "vehicles", "bookings", "notifs", "audit", "chronicle", "settings", "notes",
    /* spiritual conference booking */
    "confslots", "confbook", "confreq",
    /* class hours */
    "classgrid",
    /* timetable */
    "ttgroups", "ttweekly", "ttspecial", "ttmods"];
  const listeners = [];
  const cache = {};

  function read(col) {
    if (cache[col]) return cache[col];
    let v = [];
    try { v = JSON.parse(localStorage.getItem(KEY + col) || "[]"); } catch (e) { v = []; }
    cache[col] = Array.isArray(v) ? v : [];
    return cache[col];
  }
  function write(col, arr) {
    cache[col] = arr;
    try { localStorage.setItem(KEY + col, JSON.stringify(arr)); }
    catch (e) { console.warn("Rooh: storage full — trimming", col, e); }
    if (col === "users") { try { refreshRosterFile(); } catch (e) {} }
    mirrorSoon();
    emit(col);
  }

  /* ---------------- deploy-proof mirror ----------------
     A second copy of everything is kept under its own key. If a new
     deploy ever starts with an empty store (new key, cleared cache,
     changed folder) the mirror is restored automatically, so every
     member, photo, duty and edit the house has made stays exactly
     as it was. Only the app FILES change on redeploy — never data. */
  const MIRROR = "rooh_mirror:v1";
  let mirrorTimer = null;
  function snapshot() {
    const snap = { _app: "Rooh", _at: Date.now() };
    COLS.forEach(c => snap[c] = read(c));
    return snap;
  }
  function mirrorNow() {
    /* the mirror is the pre-migration backup: once Supabase is the
       backend it is frozen and never overwritten */
    if (REMOTE) return;
    try { localStorage.setItem(MIRROR, JSON.stringify(snapshot())); } catch (e) {}
  }
  function mirrorSoon() { clearTimeout(mirrorTimer); mirrorTimer = setTimeout(mirrorNow, 900); }
  function restoreIfEmpty() {
    if (read("users").length) return false;
    let m = null;
    try { m = JSON.parse(localStorage.getItem(MIRROR) || "null"); } catch (e) { m = null; }
    if (!m || !Array.isArray(m.users) || !m.users.length) return false;
    COLS.forEach(c => { if (Array.isArray(m[c])) { cache[c] = m[c]; try { localStorage.setItem(KEY + c, JSON.stringify(m[c])); } catch (e) {} } });
    return true;
  }
  function emit(col) { listeners.forEach(fn => { try { fn(col); } catch (e) {} }); }

  /* ---------------- backend sink ----------------
     js/backend.js registers itself here with store.attach(). Every
     change made anywhere in Rooh passes through this one point on its
     way to Supabase, which is why no module had to be rewritten. */
  let sink = null;
  function tell(op, col, payload) {
    if (!sink) return;
    try { sink(op, col, payload); } catch (e) { console.warn("Rooh: backend refused a change", e); }
  }
  /* write without telling the backend (used when the server is the one
     that told US about the change, so it is never echoed back) */
  function silent(col, arr) {
    cache[col] = arr;
    try { localStorage.setItem(KEY + col, JSON.stringify(arr)); } catch (e) {}
    emit(col);
  }

  const store = {
    backend: REMOTE ? "supabase" : "local",
    remote: REMOTE,
    firebaseConfig,
    get(col) { return read(col).slice(); },
    set(col, arr) { write(col, arr); tell("set", col, arr); },
    byId(col, id) { return read(col).find(r => r.id === id) || null; },
    upsert(col, rec) {
      const arr = read(col).slice();
      const i = arr.findIndex(r => r.id === rec.id);
      if (i >= 0) arr[i] = rec; else arr.push(rec);
      write(col, arr);
      tell("upsert", col, rec);
      return rec;
    },
    remove(col, id) { write(col, read(col).filter(r => r.id !== id)); tell("remove", col, id); },
    onChange(fn) { listeners.push(fn); },
    reset() {
      if (REMOTE) throw new Error("Factory Reset is switched off while Supabase is the backend.");
      COLS.forEach(c => { localStorage.removeItem(KEY + c); delete cache[c]; });
      try { localStorage.removeItem(MIRROR); } catch (e) {}
      seed(); mirrorNow(); emit("*");
    },
    snapshot, mirrorNow,
    restore(db) {
      COLS.forEach(c => { if (Array.isArray(db[c])) write(c, db[c]); });
      mirrorNow();
      return true;
    },

    /* ---------------- backend adapter interface ----------------
       Used only by js/backend.js. */
    attach(fn) { sink = fn; },
    /** put a record into the live copy without sending it back */
    silentUpsert(col, rec) {
      if (!rec || !rec.id) return null;
      const arr = read(col).slice();
      const i = arr.findIndex(r => r.id === rec.id);
      if (i >= 0) arr[i] = rec; else arr.push(rec);
      silent(col, arr);
      return rec;
    },
    /** fill the live copy from the server: replace everything (first
        load) or patch in what changed, then tell every screen */
    hydrate(map, opts) {
      const o = opts || {};
      const touched = {};
      Object.keys(map || {}).forEach(col => {
        if (COLS.indexOf(col) < 0 || !Array.isArray(map[col])) return;
        if (o.replace) { cache[col] = map[col].slice(); touched[col] = true; return; }
        const arr = read(col).slice();
        map[col].forEach(rec => {
          if (!rec || !rec.id) return;
          const i = arr.findIndex(r => r.id === rec.id);
          if (i >= 0) arr[i] = rec; else arr.push(rec);
        });
        cache[col] = arr;
        touched[col] = true;
      });
      const gone = o.removed || {};
      Object.keys(gone).forEach(col => {
        if (COLS.indexOf(col) < 0 || !Array.isArray(gone[col]) || !gone[col].length) return;
        cache[col] = read(col).filter(r => gone[col].indexOf(r.id) < 0);
        touched[col] = true;
      });
      if (o.replace) COLS.forEach(c => { if (!touched[c] && map && Object.prototype.hasOwnProperty.call(map, c)) { cache[c] = []; touched[c] = true; } });
      Object.keys(touched).forEach(col => {
        try { localStorage.setItem(KEY + col, JSON.stringify(cache[col])); } catch (e) {}
        emit(col);
      });
      return Object.keys(touched).length;
    },
    /** the untouched pre-migration data — READ ONLY */
    legacy: {
      KEY: SRC_KEY, MIRROR: MIRROR,
      read(col) {
        let v = [];
        try { v = JSON.parse(localStorage.getItem(SRC_KEY + col) || "[]"); } catch (e) { v = []; }
        if (!Array.isArray(v)) v = [];
        return v;
      },
      snapshot() {
        const out = {};
        COLS.forEach(c => out[c] = store.legacy.read(c));
        if (!out.users.length) {
          let m = null;
          try { m = JSON.parse(localStorage.getItem(MIRROR) || "null"); } catch (e) { m = null; }
          if (m) COLS.forEach(c => { if (Array.isArray(m[c]) && !out[c].length) out[c] = m[c]; });
        }
        return out;
      }
    },
    /* session (kept separately so a reset doesn't sign you out mid-demo) */
    getSession() { try { return JSON.parse(localStorage.getItem(KEY + "session") || "null"); } catch (e) { return null; } },
    setSession(s) { s ? localStorage.setItem(KEY + "session", JSON.stringify(s)) : localStorage.removeItem(KEY + "session"); }
  };

  /* ---------------- seed ---------------- */
  function parseRoster() {
    const out = [];
    String(Rooh.ROSTER || "").split("\n").forEach(line => {
      const t = line.trim();
      if (!t || t.startsWith("#")) return;
      const p = t.split(",").map(x => x.trim());
      if (p.length < 4 || /^name$/i.test(p[0])) return;
      out.push({ name: p[0], username: p[1], batch: p[2], role: p[3], house: p[4] || "—" });
    });
    return out;
  }

  const RESP_POOL = [
    "Sacristan", "Choir Coordinator", "Refectory In-charge", "Library Assistant",
    "Garden In-charge", "Sports Coordinator", "Media Team", "Infirmarian",
    "Chronicle Writer", "Liturgy Assistant", "Guest Room In-charge", "Store In-charge"
  ];
  const TERMS = ["Annual Duty Office", "Semester Duty Office", "Weekly Duty Office", "Daily Duty Office"];

  function buildUser(r, i) {
    const seed = r.username || r.name;
    const h = hash(seed);
    const roleMap = { student: "brother", brother: "brother", workmaster: "workmaster", head: "father", father: "father", staff: "staff", uploader: "uploader", admin: "admin" };
    const role = roleMap[r.role] || "brother";
    const bd = new Date(2000, h % 12, (h % 27) + 1);
    const fd = new Date(2000, (h >> 3) % 12, ((h >> 5) % 27) + 1);
    const resp = [];
    if (role === "brother") {
      resp.push({ title: RESP_POOL[h % RESP_POOL.length], term: TERMS[h % TERMS.length], current: true });
      if (h % 3 === 0) resp.push({ title: RESP_POOL[(h + 5) % RESP_POOL.length], term: "Previous Responsibility", current: false });
    } else if (role === "workmaster") {
      resp.push({ title: "Work Master", term: "Annual Duty Office", current: true });
    } else if (role === "father") {
      resp.push({ title: r.name.indexOf("Rector") >= 0 ? "Formation Staff" : "Seminary Administration", term: "Annual Duty Office", current: true });
    }
    return {
      id: "u_" + (r.username || i).replace(/[^a-z0-9._-]/gi, "") ,
      name: r.name,
      username: (r.username || "").toLowerCase(),
      password: DEFAULT_PASSWORD,
      mustChangePassword: false,
      role,
      extraRoles: [],
      perms: [],
      batch: r.batch && r.batch !== "—" ? r.batch : "",
      house: r.house || "—",
      houseName: r.name.split(" ").slice(-1)[0],
      seminaryId: "RMS-" + (2400 + (i + 1)),
      diocese: DIOCESES[h % DIOCESES.length],
      birthday: pad(bd.getMonth() + 1) + "-" + pad(bd.getDate()),
      birthDate: "",
      alumni: false,
      feastDay: pad(fd.getMonth() + 1) + "-" + pad(fd.getDate()),
      phone: "+91 9" + String(100000000 + (h % 899999999)).slice(0, 9),
      email: (r.username || "member") + "@ruhalaya.example",
      bio: "",
      photo: "",
      responsibilities: resp,
      notify: { inApp: true, email: role !== "brother" },
      active: true,
      source: "roster",
      createdAt: Date.now() - (i * 60000)
    };
  }

  function seedUsers() {
    const roster = parseRoster();
    const users = roster.map(buildUser);
    // system accounts
    users.unshift({
      id: "u_admin", name: "Seminary Administrator", username: "admin", password: "Admin@2026",
      mustChangePassword: false, role: "admin", extraRoles: [], perms: [], batch: "", house: "Administration",
      houseName: "Administrator", seminaryId: "RMS-0001", diocese: "Ujjain", birthday: "01-01", feastDay: "06-29",
      phone: SEMINARY.phone, email: SEMINARY.email, bio: "Full control of accounts, roles and permissions.",
      photo: "", responsibilities: [{ title: "Seminary Administrator", term: "Annual Duty Office", current: true }],
      notify: { inApp: true, email: true }, active: true, source: "system", createdAt: Date.now()
    });
    users.push({
      id: "u_uploader", name: "Media & Content Team", username: "uploader", password: "Upload@2026",
      mustChangePassword: false, role: "uploader", extraRoles: ["media"], perms: [], batch: "", house: "Administration",
      houseName: "Media", seminaryId: "RMS-0002", diocese: "Ujjain", birthday: "05-15", feastDay: "09-29",
      phone: SEMINARY.phone, email: "media@ruhalaya.example", bio: "Keeps the gallery, library and member profiles up to date.",
      photo: "", responsibilities: [{ title: "Media Coordinator", term: "Annual Duty Office", current: true }],
      notify: { inApp: true, email: true }, active: true, source: "system", createdAt: Date.now()
    });
    users.push({
      id: "u_vmaster", name: "Vehicle Master", username: "vehiclemaster", password: "Vehicle@2026",
      mustChangePassword: false, role: "vehiclemaster", extraRoles: [], perms: [], batch: "", house: "Administration",
      houseName: "Transport", seminaryId: "RMS-0004", diocese: "Ujjain", birthday: "07-25", feastDay: "07-25",
      phone: "+91 90000 00004", email: "transport@ruhalaya.example", bio: "Manages every seminary vehicle, booking and travel record.",
      photo: "", responsibilities: [{ title: "Vehicle Master", term: "Annual Duty Office", current: true }],
      notify: { inApp: true, email: true }, active: true, source: "system", createdAt: Date.now()
    });
    users.push({
      id: "u_staff", name: "Joseph Devassy", username: "staff", password: DEFAULT_PASSWORD,
      mustChangePassword: false, role: "staff", extraRoles: [], perms: [], batch: "", house: "Administration",
      houseName: "Devassy", seminaryId: "RMS-0003", diocese: "Ujjain", birthday: "03-19", feastDay: "03-19",
      phone: "+91 90000 00003", email: "office@ruhalaya.example", bio: "Office & maintenance staff.",
      photo: "", responsibilities: [{ title: "Office Assistant", term: "Annual Duty Office", current: true }],
      notify: { inApp: true, email: false }, active: true, source: "system", createdAt: Date.now()
    });
    users.push({
      id: "u_viewer", name: "Display Board", username: "viewer", password: "view123",
      mustChangePassword: false, role: "viewer", extraRoles: [], perms: [], batch: "", house: "Administration",
      houseName: "Board", seminaryId: "RMS-0000", diocese: "—", birthday: "01-01", feastDay: "01-01",
      phone: "", email: "", bio: "Read-only projector screen for the common area.",
      photo: "", responsibilities: [], notify: { inApp: false, email: false }, active: true, source: "system", createdAt: Date.now()
    });
    // one father gets the vehicle-master management role, one brother is librarian
    const father = users.find(u => u.role === "father");
    if (father) father.extraRoles = [];
    const wm = users.find(u => u.role === "workmaster");
    if (wm) wm.extraRoles = ["event"];
    const lib = users.find(u => u.role === "brother" && u.batch === "Third Year");
    if (lib) { lib.extraRoles = ["librarian"]; lib.responsibilities.unshift({ title: "Library Manager", term: "Annual Duty Office", current: true }); }
    write("users", users);
    return users;
  }

  function seedDuties(users) {
    const brothers = users.filter(u => u.role === "brother");
    const byBatch = (b) => brothers.filter(u => u.batch === b);
    const wmName = (users.find(u => u.role === "workmaster") || {}).name || "Work Master";
    const mk = (n, title, desc, date, time, batches, extraIds, leaderId) => ({
      id: "d_" + n, num: n, title, description: desc, date, time,
      selectedBatches: batches, additionalStudents: extraIds || [], leader: leaderId || null,
      assignedBy: wmName, status: "published", createdAt: Date.now() - n * 3600000
    });
    const first = byBatch("First Year"), second = byBatch("Second Year"),
      third = byBatch("Third Year"), dea = byBatch("Deacons");
    const duties = [
      mk(1, "Chapel & Sanctuary Cleaning", "Full cleaning of the chapel, sacristy and sanctuary before the evening adoration.", todayStr(), "16:30", ["First Year"], [], (first[0] || {}).id),
      mk(2, "Refectory Service", "Serving and clearing for lunch and supper. Kitchen team assists.", todayStr(), "12:15", ["Second Year"], [], (second[0] || {}).id),
      mk(3, "Campus Garden Work", "Trimming, watering and clearing the front garden and grotto area.", shift(1), "07:00", ["Third Year"], (first.slice(1, 4)).map(u => u.id), (third[0] || {}).id),
      mk(4, "Library Shelving", "Return, sort and shelve all books; update the register.", shift(2), "17:00", [], (dea.slice(0, 5)).map(u => u.id), (dea[0] || {}).id),
      mk(5, "Feast Day Stage Setup", "Stage, sound and decoration setup for the patronal feast programme.", shift(3), "15:00", ["First Year", "Second Year"], [], (second[1] || {}).id),
      mk(6, "Guest Reception Duty", "Receive and assist guests arriving for the recollection.", shift(-2), "09:00", ["Deacons"], [], (dea[1] || {}).id),
      mk(7, "Sunday Liturgy Team", "Readings, offertory and choir coordination for the Sunday Eucharist.", shift(5), "06:30", ["Third Year"], (second.slice(2, 5)).map(u => u.id), (third[1] || {}).id)
    ];
    write("duties", duties);
  }

  /* A fresh install starts CLEAN: the real people from the roster, the
     settings record, and nothing else. No sample notices, events,
     albums, books, vehicles, notes or duties — the house adds its own. */
  function seedRest(users) {
    ["notices", "events", "albums", "photos", "prayers", "library",
     "docs", "vehicles", "bookings", "notes", "chronicle", "notifs"].forEach(c => write(c, []));
    write("audit", [{ id: uid("a"), who: "System", action: "Started Rooh with the seminary roster.", at: Date.now() }]);
    write("settings", [{
      id: "s_main", theme: "dark", calendarUrl: "", allowPublic: true,
      defaultPassword: DEFAULT_PASSWORD, appName: "Rooh",
      demoCleared: true, content: {}, updatedAt: Date.now()
    }]);
  }

  /** One-time clear-out for installs that still hold the old sample
      data. Profiles, passwords and settings are kept; a safety copy of
      what was removed is stored so it can be put back if ever needed. */
  function clearDemoContent(force) {
    if (REMOTE) return 0;                 /* never touch data the server owns */
    const st = store.get("settings")[0] || {};
    if (!force && st.demoCleared === true) return 0;
    const cols = ["duties", "notices", "events", "albums", "photos", "prayers",
      "library", "docs", "vehicles", "bookings", "notes", "chronicle"];
    let n = 0;
    const keep = {};
    cols.forEach(c => { const cur = read(c); n += cur.length; keep[c] = cur; });
    if (n) { try { localStorage.setItem(KEY + "predemo", JSON.stringify(keep)); } catch (e) {} }
    cols.forEach(c => write(c, []));
    const rec = Object.assign({ id: "s_main" }, st, { demoCleared: true, demoClearedAt: Date.now() });
    store.upsert("settings", rec);
    return n;
  }
  /** put the cleared items back (Admin Console → System) */
  function restoreDemoContent() {
    let keep = null;
    try { keep = JSON.parse(localStorage.getItem(KEY + "predemo") || "null"); } catch (e) { keep = null; }
    if (!keep) return 0;
    let n = 0;
    Object.keys(keep).forEach(c => { if (Array.isArray(keep[c])) { write(c, keep[c]); n += keep[c].length; } });
    return n;
  }

  /** decorative "photo" plate used for gallery seed images */
  function plate(c1, c2, label, i) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">' +
      '<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/>' +
      '<stop offset="1" stop-color="' + c2 + '"/></linearGradient>' +
      '<radialGradient id="b" cx="50%" cy="18%" r="60%"><stop offset="0" stop-color="#f3ddaa" stop-opacity=".55"/>' +
      '<stop offset="1" stop-color="#f3ddaa" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="640" height="480" fill="url(#a)"/><rect width="640" height="480" fill="url(#b)"/>' +
      '<g fill="none" stroke="#f7f1e4" stroke-opacity=".35" stroke-width="3">' +
      '<circle cx="' + (120 + i * 60) + '" cy="150" r="' + (60 + i * 12) + '"/>' +
      '<path d="M0 ' + (360 + i * 8) + ' Q160 ' + (300 - i * 10) + ' 320 ' + (356 + i * 6) + ' T640 ' + (330 + i * 4) + '"/></g>' +
      '<path d="M300 96h16v40h30v16h-30v96h-16v-96h-30v-16h30z" fill="#f7f1e4" fill-opacity=".8"/>' +
      '<text x="320" y="438" font-family="Georgia,serif" font-size="26" text-anchor="middle" fill="#f7f1e4" fill-opacity=".82">' +
      String(label).replace(/[<>&]/g, "") + '</text></svg>';
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }

  function seed() {
    const users = seedUsers();
    seedRest(users);
  }

  /** Non-destructive roster sync: adds new roster members, updates
      names/batches/houses, never touches passwords or admin accounts. */

  /* ---------------- birthdays (now with the year) ---------------- */
  /** "1999-07-14" -> "07-14"  ·  passes "07-14" straight through */
  function mdOf(v) {
    const s = String(v || "").trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return m[2] + "-" + m[3];
    m = s.match(/^(\d{2})-(\d{2})$/);
    return m ? s : "";
  }
  const yearOf = (v) => { const m = String(v || "").match(/^(\d{4})-/); return m ? Number(m[1]) : null; };
  function ageOf(u) {
    const y = yearOf(u && u.birthDate);
    if (!y) return null;
    const b = new Date(u.birthDate), n = new Date();
    let a = n.getFullYear() - y;
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return a >= 0 && a < 130 ? a : null;
  }

  /** The roster file, regenerated from live app data (always current). */
  function rosterCSV() {
    const rows = read("users").filter(u => u.role !== "viewer")
      .sort((a, b) => (a.role || "").localeCompare(b.role) || a.name.localeCompare(b.name));
    const esc = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const head = "Name,Username,Batch,Standing,Role,ExtraRoles,BatchName,FamilyName,BaptismName,Address,Diocese,RollNo,Phone,Email," +
      "DateOfBirth,Birthday,Age,FeastDay,SemesterDuty,YearlyDuty,Responsibilities,Bio,Photo,Active,LastUpdated";
    return [head].concat(rows.map(u => [
      u.name, u.username, u.batch, (u.alumni ? "Alumni" + (u.alumniYear ? " " + u.alumniYear : "") : "Present"),
      u.role, (u.extraRoles || []).join(" "), u.house, u.houseName, u.baptismName || "", u.address || "", u.diocese, u.seminaryId, u.phone, u.email,
      u.birthDate || "", u.birthday, (ageOf(u) == null ? "" : ageOf(u)), u.feastDay,
      u.semesterDuty || "", u.yearlyDuty || "",
      (u.responsibilities || []).filter(r => r.current).map(r => r.title + " (" + r.term + ")").join(" | "),
      (u.bio || "").replace(/\s+/g, " "), (u.photo ? "yes" : "no"),
      u.active === false ? "no" : "yes",
      u.updatedAt ? new Date(u.updatedAt).toISOString().slice(0, 10) : ""
    ].map(esc).join(","))).join("\n");
  }
  /** Every detail of every member, as JSON, for a complete off-line copy. */
  function rosterJSON() {
    return JSON.stringify({
      seminary: Texts.get("seminary.name"), generated: new Date().toISOString(),
      batches: Batches.all(), dioceses: Dioceses.all(),
      members: read("users").filter(u => u.role !== "viewer")
    }, null, 2);
  }
  /** Every uploaded file in the app, ready to be saved in one click. */
  function safeName(t, ext) {
    const base = String(t || "file").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 70);
    const e = String(ext || "").replace(/[^a-z0-9]/gi, "").toLowerCase();
    return base + (e && base.toLowerCase().slice(-e.length) !== e ? "." + e : "");
  }
  function allFiles() {
    const out = [];
    read("docs").forEach(d => { if (d.src) out.push({ name: safeName(d.title, d.ext || "pdf"), src: d.src, kind: "Document" }); });
    read("notes").forEach(d => { if (d.src) out.push({ name: safeName((d.subject ? d.subject + " — " : "") + (d.title || "note"), d.ext || "pdf"), src: d.src, kind: "Class note" }); });
    read("library").forEach(d => { if (d.src) out.push({ name: safeName(d.title, d.ext || "pdf"), src: d.src, kind: "Library" }); });
    read("prayers").forEach(d => { if (d.src) out.push({ name: safeName(d.title || d.name || "prayer", d.ext || "pdf"), src: d.src, kind: "Prayer" }); });
    read("photos").forEach((p, i) => {
      const s = String(p.src || "");
      if (!s) return;
      if (s.slice(0, 10) === "data:image")
        out.push({ name: safeName((p.title || "photo") + "-" + (i + 1), "jpg"), src: s, kind: "Photo" });
      else if (s.slice(0, 10) === "data:video" || p.kind === "video")
        out.push({ name: safeName((p.title || "video") + "-" + (i + 1), String(p.ext || "mp4").toLowerCase()), src: s, kind: "Video" });
    });
    return out;
  }
  /** Keep a live copy of the roster in storage so it is never stale. */
  function refreshRosterFile() {
    try { localStorage.setItem(KEY + "rosterFile", rosterCSV()); } catch (e) {}
  }

  function syncRoster() {
    const roster = parseRoster();
    const users = read("users").slice();
    let added = 0, updated = 0, skipped = 0;
    roster.forEach((r, i) => {
      const un = (r.username || "").toLowerCase();
      const ex = users.find(u => u.username === un);
      if (!ex) { users.push(buildUser(r, users.length + i)); added++; return; }
      if (ex.source === "system") return;
      /* never undo a real edit or a batch promotion made inside the app */
      if (ex.edited === true || ex.alumni === true) { skipped++; return; }
      const before = ex.name + ex.batch + ex.house;
      ex.name = r.name;
      ex.batch = r.batch && r.batch !== "—" ? r.batch : "";
      ex.house = r.house || ex.house;
      if (before !== ex.name + ex.batch + ex.house) updated++;
    });
    write("users", users);
    return { added, updated, skipped };
  }


  /** Adds any system account that is missing (runs on every boot, so
      existing installs get new roles like the Vehicle Master automatically). */
  function ensureSystemAccounts() {
    const users = read("users").slice();
    if (!users.length) return;
    const need = [
      { id: "u_vmaster", name: "Vehicle Master", username: "vehiclemaster", password: "Vehicle@2026",
        role: "vehiclemaster", houseName: "Transport", seminaryId: "RMS-0004", birthday: "07-25", feastDay: "07-25",
        phone: "+91 90000 00004", email: "transport@ruhalaya.example",
        bio: "Manages every seminary vehicle, booking and travel record.",
        responsibilities: [{ title: "Vehicle Master", term: "Annual Duty Office", current: true }] }
    ];
    let added = 0;
    need.forEach(n => {
      if (users.some(u => (u.username || "").toLowerCase() === n.username)) return;
      users.push(Object.assign({
        mustChangePassword: false, extraRoles: [], perms: [], batch: "", house: "Administration",
        diocese: "Ujjain", photo: "", notify: { inApp: true, email: true },
        active: true, source: "system", createdAt: Date.now()
      }, n));
      added++;
    });
    if (added) write("users", users);
  }

  /* ---------------- first-run behaviour ----------------
     LOCAL MODE: unchanged — restore the mirror, seed only if the house
     has no data at all, add any missing system account.

     SUPABASE MODE: none of this may run. Seeding, mirror-restoring or
     roster-syncing an empty cache would put demo records in front of
     the real ones, so Rooh simply waits for js/backend.js to bring the
     real data down from the server. */
  if (!REMOTE) {
    const restored = restoreIfEmpty();
    if (!read("users").length) seed();
    if (!read("settings").length) seedRest(read("users"));
    clearDemoContent(false);
    if (restored) { try { console.info("Rooh: data restored from the on-device mirror."); } catch (e) {} }
    ensureSystemAccounts();
    try { refreshRosterFile(); } catch (e) {}
  } else {
    try { console.info("Rooh: Supabase is the backend — no seeding, no mirror restore."); } catch (e) {}
  }

  /* ---------------- collection APIs ---------------- */
  const Users = {
    all() { return store.get("users"); },
    active() { return Users.all().filter(u => u.active !== false); },
    byId(id) { return store.byId("users", id); },
    byUsername(u) {
      const n = String(u || "").trim().toLowerCase();
      return Users.all().find(x => (x.username || "").toLowerCase() === n) || null;
    },
    byRole(r) { return Users.all().filter(u => u.role === r); },
    brothers() { return Users.byRole("brother"); },
    fathers() { return Users.byRole("father"); },
    staff() { return Users.byRole("staff"); },
    workmasters() { return Users.byRole("workmaster"); },
    uploaders() { return Users.byRole("uploader"); },
    admins() { return Users.byRole("admin"); },
    byBatch(b) { return Users.all().filter(u => u.role === "brother" && u.batch === b); },
    namesByIds(ids) { return (ids || []).map(id => (Users.byId(id) || {}).name).filter(Boolean); },
    withExtraRole(r) { return Users.all().filter(u => (u.extraRoles || []).indexOf(r) >= 0); },
    photoOf(u) { return (u && u.photo) ? u.photo : portrait(u ? u.name : "?"); },
    add(u) {
      const rec = Object.assign(buildUser({
        name: u.name, username: (u.username || "").toLowerCase(),
        batch: u.batch || "—", role: u.role || "brother", house: u.house || "—"
      }, Users.all().length), {
        id: uid("u"),
        password: u.password || DEFAULT_PASSWORD,
        mustChangePassword: u.mustChangePassword !== false,
        extraRoles: u.extraRoles || [],
        perms: u.perms || [],
        diocese: u.diocese || "Ujjain",
        source: "admin", createdAt: Date.now()
      });
      if (u.birthday) rec.birthday = u.birthday;
      if (u.feastDay) rec.feastDay = u.feastDay;
      if (u.phone) rec.phone = u.phone;
      if (u.seminaryId) rec.seminaryId = u.seminaryId;
      store.upsert("users", rec);
      return rec;
    },
    update(id, patch) {
      const cur = Users.byId(id);
      if (!cur) return null;
      const p = Object.assign({}, patch);
      const sys = p.__system === true; delete p.__system;
      /* Anything a human edits is marked, and a roster sync will never
         overwrite it again — your edits always win over the seed file. */
      if (!sys) p.edited = true;
      p.updatedAt = Date.now();
      if (p.birthDate) p.birthday = mdOf(p.birthDate) || cur.birthday;
      return store.upsert("users", Object.assign({}, cur, p));
    },
    /** move one member on to another batch (Alumni marks them passed out) */
    setBatch(id, batch) {
      const patch = { batch: batch || "" };
      if (batch === ALUMNI) { patch.alumni = true; patch.alumniYear = new Date().getFullYear(); }
      else patch.alumni = false;
      return Users.update(id, patch);
    },
    alumni() { return Users.all().filter(u => u.alumni === true || u.batch === ALUMNI); },
    remove(id) {
      store.remove("users", id);
      Duties.removeUserRefs(id);
    },
    changePassword(id, pw) { return Users.update(id, { password: pw, mustChangePassword: false, passwordChangedAt: Date.now() }); },
    resetPassword(id, pw) { return Users.update(id, { password: pw || DEFAULT_PASSWORD, mustChangePassword: true, passwordResetAt: Date.now() }); },
    /** upcoming birthdays / feast days within N days */
    celebrations(days) {
      const out = [];
      const now = new Date();
      for (let d = 0; d < (days || 14); d++) {
        const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
        const key = pad(dt.getMonth() + 1) + "-" + pad(dt.getDate());
        Users.active().forEach(u => {
          if (u.role === "viewer") return;
          if (u.birthday === key) out.push({ user: u, kind: "Birthday", date: new Date(dt), days: d });
          if (u.feastDay === key) out.push({ user: u, kind: "Feast Day", date: new Date(dt), days: d });
        });
      }
      return out;
    }
  };

  const Duties = {
    all() { return store.get("duties").sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); },
    byId(id) { return store.byId("duties", id); },
    today() { return Duties.all().filter(d => d.date === todayStr()); },
    upcoming() { return Duties.all().filter(d => d.date > todayStr()).sort((a, b) => a.date.localeCompare(b.date)); },
    past() { return Duties.all().filter(d => d.date < todayStr()).sort((a, b) => b.date.localeCompare(a.date)); },
    nextNumber() { return store.get("duties").reduce((m, d) => Math.max(m, Number(d.num) || 0), 0) + 1; },
    create(d) {
      const rec = {
        id: uid("d"), num: Duties.nextNumber(), title: d.title, description: d.description || "",
        date: d.date, time: d.time || "", selectedBatches: d.selectedBatches || [],
        additionalStudents: d.additionalStudents || [], leader: d.leader || null,
        kind: d.kind || "special", seriesId: d.seriesId || null, priority: d.priority || false,
        showOnBoard: d.showOnBoard !== false,
        assignedBy: d.assignedBy || "", status: d.status || "published", createdAt: Date.now()
      };
      store.upsert("duties", rec);
      return rec;
    },
    update(id, patch) {
      const cur = Duties.byId(id);
      if (!cur) return null;
      return store.upsert("duties", Object.assign({}, cur, patch));
    },
    remove(id) { store.remove("duties", id); },
    byKind(k) { return Duties.all().filter(d => (d.kind || "special") === k); },
    removeSeries(sid) { Duties.all().filter(d => d.seriesId && d.seriesId === sid).forEach(d => store.remove("duties", d.id)); },
    assignedIds(d) {
      const set = new Set();
      (d.selectedBatches || []).forEach(b => Users.byBatch(b).forEach(u => set.add(u.id)));
      (d.additionalStudents || []).forEach(id => set.add(id));
      if (d.leader) set.add(d.leader);
      return Array.from(set);
    },
    /** who is already booked on a date (to stop double booking) */
    assignedOnDate(date, exceptId) {
      const set = new Set();
      if (!date) return set;
      Duties.all().forEach(d => {
        if (d.date !== date || (exceptId && d.id === exceptId)) return;
        Duties.assignedIds(d).forEach(id => set.add(id));
      });
      return set;
    },
    forUser(userId) {
      const u = Users.byId(userId);
      if (!u) return [];
      return Duties.all().filter(d => {
        if ((d.selectedBatches || []).includes(u.batch)) return true;
        if ((d.additionalStudents || []).includes(userId)) return true;
        return d.leader === userId;
      });
    },
    removeUserRefs(userId) {
      let n = 0;
      store.get("duties").forEach(d => {
        const inAdd = (d.additionalStudents || []).includes(userId);
        const isLead = d.leader === userId;
        if (!inAdd && !isLead) return;
        Duties.update(d.id, {
          additionalStudents: (d.additionalStudents || []).filter(x => x !== userId),
          leader: isLead ? null : d.leader
        });
        n++;
      });
      return n;
    }
  };

  function simpleCol(col, prefix, defaults) {
    return {
      all() { return store.get(col).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); },
      byId(id) { return store.byId(col, id); },
      add(rec) {
        const r = Object.assign({ id: uid(prefix), createdAt: Date.now() }, defaults || {}, rec);
        store.upsert(col, r);
        return r;
      },
      update(id, patch) {
        const cur = store.byId(col, id);
        if (!cur) return null;
        return store.upsert(col, Object.assign({}, cur, patch));
      },
      remove(id) { store.remove(col, id); }
    };
  }

  const Notices = simpleCol("notices", "n", { pinned: false, reads: [] });
  Notices.markRead = function (id, userId) {
    const n = Notices.byId(id);
    if (!n || !userId) return;
    const reads = (n.reads || []).slice();
    if (reads.indexOf(userId) < 0) { reads.push(userId); Notices.update(id, { reads }); }
  };

  const Events = simpleCol("events", "e");
  Events.onDate = (d) => Events.all().filter(e => e.date === d);
  Events.upcoming = (n) => Events.all().filter(e => e.date >= todayStr())
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, n || 50);

  const Albums = simpleCol("albums", "al");
  const Photos = simpleCol("photos", "p");
  const BOARD_ALBUM_ID = "__display_board__";
  Photos.inAlbum = (id) => Photos.all().filter(p => p.albumId === id).reverse();
  Photos.galleryCount = () => Photos.all().filter(p => !p.boardItem && p.albumId !== BOARD_ALBUM_ID).length;

  const BoardMedia = {
    ALBUM_ID: BOARD_ALBUM_ID,
    all() {
      return store.get("photos")
        .filter(p => p.boardItem || p.albumId === BOARD_ALBUM_ID)
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0));
    },
    active() { return BoardMedia.all().filter(p => p.active !== false); },
    byId(id) { return Photos.byId(id); },
    add(rec) {
      return Photos.add(Object.assign({
        albumId: BOARD_ALBUM_ID,
        boardItem: true,
        active: true,
        pinned: false,
        kind: "wish",
        tone: "gold",
        date: todayStr()
      }, rec));
    },
    update(id, patch) { return Photos.update(id, patch); },
    remove(id) { return Photos.remove(id); },
    hasGalleryRef(photoId) {
      return BoardMedia.all().some(b => b.galleryRefId === photoId);
    },
    toggleFromGallery(p, byName) {
      if (!p) return null;
      const existing = BoardMedia.all().find(b => b.galleryRefId === p.id);
      if (existing) {
        BoardMedia.remove(existing.id);
        return { added: false, item: existing };
      }
      const isVid = !!(p.kind === "video" || String(p.srcMime || "").indexOf("video/") === 0 ||
        /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(String(p.src || "")) || /^data:video\//i.test(String(p.src || "")));
      const isGif = !isVid && (/\.gif(\?|#|$)/i.test(String(p.src || "")) || /^data:image\/gif/i.test(String(p.src || "")) || p.srcMime === "image/gif");
      const item = BoardMedia.add({
        galleryRefId: p.id,
        kind: isVid ? "video" : isGif ? "gif" : "image",
        title: (p.title && p.title !== "Photo") ? p.title : "Seminary Highlight",
        message: p.caption || "",
        src: p.src || "",
        srcMime: p.srcMime || "",
        ext: p.ext || "",
        by: byName || "Media Team"
      });
      return { added: true, item };
    }
  };

  const Prayers = simpleCol("prayers", "pr");
  Prayers.ordered = () => Prayers.all().sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  const Library = simpleCol("library", "b");
  const Notes = simpleCol("notes", "cn");
  const Docs = simpleCol("docs", "dc");
  const Vehicles = simpleCol("vehicles", "v");
  const Bookings = simpleCol("bookings", "bk");
  Bookings.forVehicle = (id) => Bookings.all().filter(b => b.vehicleId === id);
  Bookings.active = () => Bookings.all().filter(b => b.status === "booked");
  Bookings.forUser = (id) => Bookings.all().filter(b => b.byId === id);
  const Chronicle = simpleCol("chronicle", "ch");
  const Audit = simpleCol("audit", "a");
  Audit.log = function (who, action, extra) { return Audit.add(Object.assign({ who, action, at: Date.now() }, extra || {})); };

  const Notifs = simpleCol("notifs", "nt");
  Notifs.forUser = (id) => Notifs.all().filter(n => n.userId === id);
  Notifs.unread = (id) => Notifs.forUser(id).filter(n => !n.read);
  Notifs.markAllRead = function (id) {
    Notifs.forUser(id).forEach(n => { if (!n.read) Notifs.update(n.id, { read: true }); });
  };
  /** Clear my own tray (everything, or only what I have already read) */
  Notifs.clear = function (id, onlyRead) {
    const gone = Notifs.forUser(id).filter(n => !onlyRead || n.read);
    gone.forEach(n => Notifs.remove(n.id));
    return gone.length;
  };
  /* ---------- anonymous reference codes (three-tier linked privacy) ---------- */
  function genAnonRefs() {
    const ts = Date.now().toString(36).toUpperCase().slice(-4);
    const rand = () => Math.random().toString(36).substring(2, 6).toUpperCase();
    return {
      snd: "SND-" + ts + "-" + rand(),
      adm: "ADM-" + ts + "-" + rand(),
      rcv: "RCV-" + ts + "-" + rand()
    };
  }

  /** Every message carries a reference number. The receiver sees the
      number but never the sender; the Administrator can look the
      number up in the Admin Console and see exactly who wrote it. */
  function msgCode() {
    const a = Date.now().toString(36).toUpperCase().slice(-5);
    const b = Math.random().toString(36).slice(2, 6).toUpperCase();
    return "RM-" + a + "-" + b;
  }
  Notifs.send = function (opts) {
    // opts: {recipients:[userId], title, message, by, via, type, anon, senderId, senderName}
    const anon = opts.anon === true;
    let refs = null;
    let code = opts.code;

    if (anon) {
      refs = opts.refs || genAnonRefs();
      code = refs.rcv; // The recipient ONLY sees the RCV code, never SND or senderId
    } else {
      code = opts.code || msgCode();
    }

    let count = 0;
    (opts.recipients || []).forEach(uidv => {
      Notifs.add({
        /* nothing that identifies an anonymous sender is written on the
           receiver's copy — only the safe recipient reference number */
        userId: uidv, title: opts.title || "Notification", message: opts.message || "",
        by: anon ? "Anonymous member" : (opts.by || "Administration"),
        type: anon ? "anon" : (opts.type || "info"), via: opts.via || "inapp",
        read: false, dutyId: opts.dutyId || null, code: code, anon: anon,
        status: "delivered", deliveredAt: Date.now()
      });
      count++;
    });

    if (anon && refs) {
      /* the private trace record — only readable inside the Admin Console */
      Audit.add({
        kind: "anon_trace",
        code: refs.adm,
        admCode: refs.adm,
        sndCode: refs.snd,
        rcvCode: refs.rcv,
        at: Date.now(),
        senderId: opts.senderId || null,
        senderName: opts.senderName || "",
        who: opts.senderName || "Member",
        title: opts.title || "",
        message: opts.message || "",
        status: "delivered",
        recipients: (opts.recipients || []).slice(),
        recipientNames: Users.namesByIds(opts.recipients || []),
        action: "Sent anonymous message " + refs.adm + " to " + (opts.recipients || []).length + " member(s)",
        notes: []
      });

      /* store sender's private submission receipt locally so the sender can reference their submission */
      try {
        const rcKey = "rooh_anon_receipts:v1";
        const curRcs = JSON.parse(localStorage.getItem(rcKey) || "[]");
        curRcs.unshift({
          sndCode: refs.snd,
          at: Date.now(),
          title: opts.title || "Anonymous Message",
          recipientCount: (opts.recipients || []).length,
          status: "delivered"
        });
        localStorage.setItem(rcKey, JSON.stringify(curRcs.slice(0, 50)));
      } catch (e) {}

      Notifs.lastCodes = refs;
      Notifs.lastCode = refs.snd;
    } else {
      Notifs.lastCode = code;
    }

    /* Show it in the phone's own notification tray for the signed-in user. */
    try {
      const me = Rooh.auth && Rooh.auth.user && Rooh.auth.user();
      if (me && (opts.recipients || []).indexOf(me.id) >= 0 && window.RoohPush) {
        RoohPush.show(opts.title || "Rooh", opts.message || "", opts.type || "info");
      }
    } catch (e) {}
    return count;
  };
  Notifs.byCode = (c) => Notifs.all().filter(n => n.code === c);
  Notifs.genAnonRefs = genAnonRefs;

  const DEFAULT_SOCIAL = [
    { id: "youtube", platform: "youtube", label: "YouTube", url: "https://www.youtube.com/@ruhalayamajorseminary", enabled: true, order: 1 },
    { id: "instagram", platform: "instagram", label: "Instagram", url: "", enabled: false, order: 2 },
    { id: "facebook", platform: "facebook", label: "Facebook", url: "", enabled: false, order: 3 },
    { id: "whatsapp", platform: "whatsapp", label: "WhatsApp", url: "", enabled: false, order: 4 },
    { id: "telegram", platform: "telegram", label: "Telegram", url: "", enabled: false, order: 5 },
    { id: "website", platform: "website", label: "Website", url: "https://ruhalaya.org", enabled: false, order: 6 }
  ];

  const Settings = {
    get() { return store.get("settings")[0] || {}; },
    save(patch) {
      const cur = Settings.get();
      const rec = Object.assign({ id: "s_main" }, cur, patch, { updatedAt: Date.now() });
      store.upsert("settings", rec);
      return rec;
    }
  };

  const Social = {
    all() {
      const s = Settings.get();
      return Array.isArray(s.social) && s.social.length ? s.social : DEFAULT_SOCIAL;
    },
    active() {
      return Social.all().filter(x => x.enabled && x.url && x.url.trim().length > 0).sort((a,b) => (a.order || 0) - (b.order || 0));
    },
    save(list) {
      Settings.save({ social: list });
      return list;
    },
    add(item) {
      const list = Social.all().slice();
      const id = "soc_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      list.push(Object.assign({ id: id, order: list.length + 1, enabled: true }, item));
      Social.save(list);
      return list;
    },
    update(id, patch) {
      const list = Social.all().map(x => x.id === id ? Object.assign({}, x, patch) : x);
      Social.save(list);
      return list;
    },
    remove(id) {
      const list = Social.all().filter(x => x.id !== id);
      Social.save(list);
      return list;
    }
  };
  Rooh.social = Social;

  /* ============================================================
     EDITABLE TEXT — every word the app says
     ------------------------------------------------------------
     Nothing the seminary reads is locked inside the code any more.
     The Administrator opens Admin Console → Content and edits the
     welcome message, the seminary details, every heading, every
     description, the phone numbers, the e-mail addresses and the
     lines that greet people. What is not edited falls back to the
     default written here.
     ============================================================ */
  const TEXTS = [
    { id: "seminary", label: "Seminary details", icon: "⛪", items: [
      ["seminary.name", "Seminary name", SEMINARY.name],
      ["seminary.long", "Full name", SEMINARY.long],
      ["seminary.place", "Place", SEMINARY.place],
      ["seminary.motto", "Motto", SEMINARY.motto],
      ["seminary.email", "E-mail address", SEMINARY.email],
      ["seminary.phone", "Phone number", SEMINARY.phone],
      ["seminary.established", "Established", SEMINARY.established],
      ["seminary.address", "Postal address", "Ruhalaya Major Seminary, Ujjain, Madhya Pradesh, India", "area"],
      ["seminary.website", "Website", ""],
      ["seminary.libraryTitle", "Seminary Library heading", "Seminary Library"],
      ["seminary.libraryDesc", "Seminary Library description", "Access the Ruhalaya Major Seminary library portal, digital catalogue, e-books and research resources.", "area"],
      ["seminary.libraryUrl", "Seminary Library website URL", ""],
      ["seminary.videoTitle", "Seminary aerial video title", "Ruhalaya Campus — Aerial View 2025"],
      ["word.verse", "Word of God (featured verse)", "Whatever your task, put yourselves into it, as done for the Lord and not for your Masters.", "area"],
      ["word.ref", "Word of God (scripture reference)", "Colossians 3:23"],
      ["about.intro", "Seminary introduction", "Ruhalaya Major Seminary is the theologate of the Missionary Society of St Thomas the Apostle (MST), dedicated to the spiritual, intellectual and pastoral formation of future priests.", "area"],
      ["about.history", "History of Ruhalaya", "Established in Ujjain, Ruhalaya has been a sacred hearth of theological study, missionary zeal and pastoral communion, forming faithful priests for the Church.", "area"],
      ["about.mission", "Mission and Vision", "To form dedicated, compassionate and intellectually sound priests steeped in the Spirit of Christ, ready to serve across diverse mission fields.", "area"],
      ["about.identity", "Seminary identity", "Ruhalaya — 'Abode of the Holy Spirit' (Ruha) — embodies community life, prayerful silence, joyful work and fraternal communion.", "area"],
      ["about.rectorMessage", "Rector / Superior's Message", "Welcome to Ruhalaya Major Seminary. Under the guidance of the Holy Spirit, we strive to walk together in faith, learning to offer our lives in generous service to God and His people.", "area"],
      ["about.rectorName", "Rector / Superior Name", "Fr. Rector"]
    ]},
    { id: "login", label: "Login screen", icon: "🔑", items: [
      ["login.title", "App name", "Rooh"],
      ["login.sub", "Line under the name", "One Spirit · One House"],
      ["login.line1", "Seminary line 1", SEMINARY.name],
      ["login.line2", "Seminary line 2", "Theologate"],
      ["login.tag", "Invitation line", "Sign in to continue"],
      ["login.submit", "Sign-in button", "Enter Rooh →"],
      ["login.guest", "Guest button", "Continue as guest →"],
      ["login.forgotTitle", "Forgotten-password title", "Forgotten password"],
      ["login.forgot", "Forgotten-password message", "For security, passwords cannot be reset from this screen. Contact the Seminary Administrator, who will reset it to the default. Rooh will then ask you to create a new password.", "area"],
      ["login.verses", "Rotating lines (one per line)",
        "Whatever your task, put yourselves into it, as done for the Lord and not for your Masters. — Colossians 3:23\nThe Spirit of the Lord fills the whole world.\nHere I am, Lord — I come to do your will.\nOne spirit · one house · one mission.\nSpeak, Lord, your servant is listening.\nLet all that you do be done in love.\nBlessed are the pure of heart.", "area"]
    ]},
    { id: "guest", label: "Guest / public page", icon: "🌐", items: [
      ["guest.sub", "Line under the title", "Major Seminary Theologate"],
      ["guest.community.title", "Community section heading", "Our community"],
      ["guest.community.body", "Community section text", "Meet the house — fathers, brothers and staff. Names and roles are open to everyone; the personal details behind each card are kept for members.", "area"],
      ["guest.community.cta", "Directory button", "🕊️ Open the directory"],
      ["guest.about.title", "About section heading", "Who we are"],
      ["guest.about.body", "About section text", "Ruhalaya is the major seminary theologate serving the mission dioceses.", "area"],
      ["guest.events.title", "Recent events heading", "Recent events"],
      ["guest.contact.title", "Contact heading", "Contact"],
      ["guest.scroll", "Scroll hint", "Scroll to explore"]
    ]},
    { id: "welcome", label: "Welcome & greetings", icon: "👋", items: [
      ["dash.welcome", "Dashboard welcome message", "Welcome home. Everything the house is doing today is on this screen."],
      ["dash.brother", "Line for a Brother", "Here is your day — works, prayer and community life."],
      ["dash.workmaster", "Line for the Work Master", "The DutyBoard is yours — schedule, publish and track every work."],
      ["dash.admin", "Line for the Administrator", "Full control of accounts, roles, permissions, content and modules."],
      ["dash.uploader", "Line for the Uploader", "Keep the seminary\u2019s memory alive — upload, organise and describe."],
      ["dash.other", "Line for everyone else", "Everything happening in the seminary today."],
      ["dash.blessing", "Line under the greeting", "May your work today be a prayer."],
      ["greet.morning", "Morning greeting", "Good morning"],
      ["greet.afternoon", "Afternoon greeting", "Good afternoon"],
      ["greet.evening", "Evening greeting", "Good evening"],
      ["greet.night", "Night greeting", "Blessed night"],
      ["thanks.message", "Thank-you message", "Thank you — it is saved."]
    ]},
    { id: "pages", label: "Page headings & descriptions", icon: "📄", items: [
      ["directory.title", "Directory heading", "Our Community"],
      ["directory.sub", "Directory description", "members — divided by role."],
      ["upload.title", "Upload Centre heading", "Content & Profiles"],
      ["upload.sub", "Upload Centre description", "Everything the seminary sees is maintained here — photos, files, prayer, class notes, chronicle and member profiles.", "area"],
      ["batches.title", "Batches page heading", "Batches, Names & Dioceses"],
      ["batches.sub", "Batches page description", "Create the year batches, rename them, remove them, and move the whole house up one year when the new academic year begins.", "area"],
      ["admin.title", "Admin Console heading", "System Control"],
      ["admin.sub", "Admin Console description", "Accounts, passwords, roles, permissions, content and logs."],
      ["about.title", "About page heading", "About"]
    ]},
    { id: "messages", label: "Messages & notes", icon: "💬", items: [
      ["anon.title", "Anonymous message heading", "Say it without your name"],
      ["anon.intro", "Anonymous message explanation", "The person you write to will see the message and a reference number — but not your name. Every message carries its own number, so the Administrator can always find out who wrote it. Write with respect.", "area"],
      ["anon.warning", "Anonymous warning line", "Misuse is traceable. Abusive messages can be traced to your account by the Administrator."],
      ["notif.empty", "Empty notifications message", "No notifications yet"],
      ["notif.emptySub", "Empty notifications note", "Duty assignments and announcements will appear here."]
    ]},
    { id: "credits", label: "Footer & credits", icon: "✍️", items: [
      ["credits.designer", "Designer name", "Ruha Media"],
      ["credits.line", "Footer line", "Designed by"]
    ]}
  ];
  const TEXT_DEFAULTS = {};
  TEXTS.forEach(g => g.items.forEach(it => { TEXT_DEFAULTS[it[0]] = it[2]; }));

  const Texts = {
    groups: TEXTS,
    defaults() { return Object.assign({}, TEXT_DEFAULTS); },
    saved() { return Settings.get().content || {}; },
    get(k, fb) {
      const v = Texts.saved()[k];
      if (v != null && String(v).trim() !== "") return v;
      return TEXT_DEFAULTS[k] != null ? TEXT_DEFAULTS[k] : (fb == null ? "" : fb);
    },
    isCustom(k) {
      const v = Texts.saved()[k];
      return v != null && String(v).trim() !== "" && v !== TEXT_DEFAULTS[k];
    },
    set(k, v) {
      const c = Object.assign({}, Texts.saved());
      if (v == null || String(v).trim() === "") delete c[k]; else c[k] = v;
      Settings.save({ content: c });
      return Texts.get(k);
    },
    setMany(obj) {
      const c = Object.assign({}, Texts.saved());
      Object.keys(obj || {}).forEach(k => {
        const v = obj[k];
        if (v == null || String(v).trim() === "") delete c[k]; else c[k] = v;
      });
      Settings.save({ content: c });
      return Object.keys(obj || {}).length;
    },
    reset(k) { return Texts.set(k, ""); },
    resetAll() { Settings.save({ content: {} }); },
    /** a multi-line text read as a list (the login verses) */
    list(k) { return String(Texts.get(k)).split("\n").map(s => s.trim()).filter(Boolean); },
    /** everything, for backup / review */
    export() { return Object.assign({}, TEXT_DEFAULTS, Texts.saved()); }
  };

  /* ============================================================
     BATCHES — the Uploader owns these: create, rename, delete,
     reorder and promote the whole house one year forward.
     ============================================================ */
  const Batches = {
    all() {
      const s = Settings.get();
      const list = Array.isArray(s.batches) ? s.batches.filter(Boolean) : null;
      return (list && list.length) ? list.slice() : DEFAULT_BATCHES.slice();
    },
    set(list) { Settings.save({ batches: (list || []).filter(Boolean) }); return Batches.all(); },
    count(b) { return read("users").filter(u => u.batch === b && u.active !== false).length; },
    add(name) {
      const n = String(name || "").trim();
      if (!n) throw new Error("Give the batch a name.");
      if (n.toLowerCase() === ALUMNI.toLowerCase()) throw new Error("Alumni is created automatically when a batch passes out.");
      const list = Batches.all();
      if (list.some(b => b.toLowerCase() === n.toLowerCase())) throw new Error("That batch already exists.");
      list.push(n); Batches.set(list);
      return n;
    },
    rename(oldName, newName) {
      const n = String(newName || "").trim();
      if (!n) throw new Error("Give the batch a name.");
      if (Batches.all().some(b => b.toLowerCase() === n.toLowerCase() && b !== oldName)) throw new Error("That batch already exists.");
      Batches.set(Batches.all().map(b => (b === oldName ? n : b)));
      let moved = 0;
      read("users").slice().forEach(u => { if (u.batch === oldName) { Users.update(u.id, { batch: n }); moved++; } });
      return moved;
    },
    remove(name, moveTo) {
      Batches.set(Batches.all().filter(b => b !== name));
      let moved = 0;
      read("users").slice().forEach(u => {
        if (u.batch !== name) return;
        Users.setBatch(u.id, moveTo || "");
        moved++;
      });
      return moved;
    },
    reorder(list) { return Batches.set(list); },
    next(name) {
      const l = Batches.all(), i = l.indexOf(name);
      if (i < 0) return null;
      return i === l.length - 1 ? ALUMNI : l[i + 1];
    },
    /** move one whole batch on to another (or to Alumni) */
    move(from, to) {
      let n = 0;
      read("users").slice().forEach(u => { if (u.batch === from) { Users.setBatch(u.id, to); n++; } });
      if (n) Audit.add({ who: "System", at: Date.now(), action: "Moved batch " + from + " → " + to + " (" + n + " members)" });
      return n;
    },
    /** one tap at the start of the year: everybody moves up, the last
        batch passes out and is shown as Alumni from then on */
    promoteAll() {
      const list = Batches.all();
      const year = new Date().getFullYear();
      const res = { promoted: 0, alumni: 0, steps: [] };
      for (let i = list.length - 1; i >= 0; i--) {
        const from = list[i];
        const to = (i === list.length - 1) ? ALUMNI : list[i + 1];
        const people = read("users").filter(u => u.batch === from && u.alumni !== true);
        people.forEach(u => Users.setBatch(u.id, to));
        if (people.length) res.steps.push(from + " → " + to + " (" + people.length + ")");
        if (to === ALUMNI) res.alumni += people.length; else res.promoted += people.length;
      }
      Settings.save({ lastPromotion: { at: Date.now(), year: year, steps: res.steps } });
      Audit.add({ who: "System", at: Date.now(), action: "Promoted the whole house for " + year + ": " + (res.steps.join(", ") || "nothing to move") });
      return res;
    },
    lastPromotion() { return Settings.get().lastPromotion || null; }
  };

  /* ============================================================
     GOOGLE CALENDAR
     ------------------------------------------------------------
     Rooh needs no server and no sign-in for this. Every event can be
     opened straight in Google Calendar with one tap, and the whole
     calendar can be saved as a .ics file, which Google Calendar,
     Apple Calendar and Outlook all import.
     ============================================================ */
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function stamp(date, time, addMin) {
    const p = String(date || todayStr()).split("-");
    const t = String(time || "09:00").split(":");
    const dt = new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1, +t[0] || 0, +t[1] || 0);
    if (addMin) dt.setMinutes(dt.getMinutes() + addMin);
    return dt.getFullYear() + two(dt.getMonth() + 1) + two(dt.getDate()) +
      "T" + two(dt.getHours()) + two(dt.getMinutes()) + "00";
  }
  const GCal = {
    /** one event \u2014 the official Google "add to calendar" address */
    link(ev) {
      const s = stamp(ev.date, ev.time || ev.start);
      const e = ev.end ? stamp(ev.date, ev.end) : stamp(ev.date, ev.time || ev.start, ev.minutes || 60);
      const q = [
        "action=TEMPLATE",
        "text=" + encodeURIComponent(ev.title || "Rooh event"),
        "dates=" + s + "/" + e,
        "details=" + encodeURIComponent((ev.details || "") + "\n\nAdded from Rooh \u2014 " + SEMINARY.name),
        "location=" + encodeURIComponent(ev.place || SEMINARY.place || "")
      ].join("&");
      return "https://calendar.google.com/calendar/render?" + q;
    },
    /** a whole list of events as a calendar file */
    ics(list, name) {
      const now = stamp(todayStr(), "00:00");
      const body = (list || []).map((ev, i) => [
        "BEGIN:VEVENT",
        "UID:rooh-" + (ev.id || i) + "@ruhalaya",
        "DTSTAMP:" + now,
        "DTSTART:" + stamp(ev.date, ev.time || ev.start),
        "DTEND:" + (ev.end ? stamp(ev.date, ev.end) : stamp(ev.date, ev.time || ev.start, ev.minutes || 60)),
        "SUMMARY:" + String(ev.title || "Rooh event").replace(/[\n,;]/g, " "),
        "LOCATION:" + String(ev.place || "").replace(/[\n,;]/g, " "),
        "DESCRIPTION:" + String(ev.details || "").replace(/[\n,;]/g, " "),
        "END:VEVENT"
      ].join("\r\n")).join("\r\n");
      return ["BEGIN:VCALENDAR", "VERSION:2.0", "CALSCALE:GREGORIAN",
        "PRODID:-//Rooh//" + (name || SEMINARY.name) + "//EN",
        "X-WR-CALNAME:" + (name || SEMINARY.name),
        body, "END:VCALENDAR"].join("\r\n");
    },
    /** the seminary's own Google Calendar address, if one has been saved */
    saved() { return Settings.get().googleCalendar || ""; },
    save(url) { Settings.save({ googleCalendar: String(url || "").trim() }); return GCal.saved(); },
    /** turn any saved Google address into one that opens in the app */
    openUrl() {
      const u = GCal.saved();
      if (!u) return "https://calendar.google.com/";
      return u;
    }
  };

  /* ============================================================
     SPIRITUAL CONFERENCE BOOKING
     ------------------------------------------------------------
     A Father opens a period on a date and says how many Brothers he
     can see in it. Rooh divides that period into equal appointments.
     A Brother takes one. Nobody can take the same one twice, and a
     Brother never learns who else has booked.
     ============================================================ */
  const ConfSlots = simpleCol("confslots", "cs");
  const ConfBook = simpleCol("confbook", "cb");
  /* a Brother may also simply ASK, without waiting for an open period.
     The Father then answers with a time to come and meet him. */
  const ConfReq = simpleCol("confreq", "cr");

  const Conference = {
    /* ---- the Fathers a Brother may approach ---- */
    fathers() {
      return read("users").filter(u => u.role === "father" && u.active !== false)
        .sort((a, b) => a.name.localeCompare(b.name));
    },

    /* ---- a Father's open periods ---- */
    slotsOf(fatherId) {
      return ConfSlots.all().filter(s => s.fatherId === fatherId)
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    },
    upcomingOf(fatherId) {
      const t = todayStr();
      return Conference.slotsOf(fatherId).filter(s => s.date >= t);
    },
    openSlot(rec) {
      const count = Math.max(1, Math.min(20, parseInt(rec.count, 10) || 1));
      if (!rec.date) throw new Error("Choose a date.");
      if (!rec.start || !rec.end) throw new Error("Give a start and an end time.");
      if (rec.end <= rec.start) throw new Error("The period must end after it begins.");
      return ConfSlots.add({
        fatherId: rec.fatherId, date: rec.date, start: rec.start, end: rec.end,
        count: count, place: rec.place || "", note: rec.note || ""
      });
    },
    removeSlot(id) {
      Conference.bookingsFor(id).filter(b => b.status === "booked")
        .forEach(b => ConfBook.update(b.id, { status: "cancelled", cancelledBy: "father", cancelledAt: Date.now() }));
      ConfSlots.remove(id);
    },

    /* ---- the individual appointments inside a period ---- */
    minutes(hhmm) { const p = String(hhmm || "0:0").split(":"); return (+p[0] || 0) * 60 + (+p[1] || 0); },
    hhmm(mins) { return pad(Math.floor(mins / 60) % 24) + ":" + pad(Math.round(mins) % 60); },
    subSlots(slot) {
      if (!slot) return [];
      const a = Conference.minutes(slot.start), b = Conference.minutes(slot.end);
      const step = (b - a) / slot.count;
      const booked = Conference.bookingsFor(slot.id).filter(x => x.status === "booked");
      const out = [];
      for (let i = 0; i < slot.count; i++) {
        out.push({
          i: i,
          start: Conference.hhmm(a + step * i),
          end: Conference.hhmm(a + step * (i + 1)),
          booking: booked.find(x => x.idx === i) || null
        });
      }
      return out;
    },

    bookingsFor(slotId) { return ConfBook.all().filter(b => b.slotId === slotId); },

    /* ---- booking ---- */
    book(slotId, idx, brotherId) {
      const slot = ConfSlots.byId(slotId);
      if (!slot) throw new Error("That period is no longer open.");
      const taken = Conference.bookingsFor(slotId)
        .some(b => b.status === "booked" && b.idx === idx);
      if (taken) throw new Error("Somebody has just taken that appointment. Please choose another.");
      const already = ConfBook.all().find(b =>
        b.status === "booked" && b.brotherId === brotherId && b.slotId === slotId);
      if (already) throw new Error("You already have an appointment in this period.");
      return ConfBook.add({
        slotId: slotId, fatherId: slot.fatherId, brotherId: brotherId, idx: idx,
        date: slot.date, status: "booked"
      });
    },
    cancel(bookingId, byRole) {
      const b = ConfBook.byId(bookingId);
      if (!b) return null;
      return ConfBook.update(bookingId, {
        status: "cancelled", cancelledBy: byRole || "brother", cancelledAt: Date.now()
      });
    },

    /* ---- what each person sees ---- */
    forBrother(id, past) {
      const t = todayStr();
      return ConfBook.all().filter(b => b.brotherId === id &&
        (past ? (b.status !== "booked" || b.date < t) : (b.status === "booked" && b.date >= t)))
        .sort((a, b2) => (a.date).localeCompare(b2.date));
    },
    forFather(id, past) {
      const t = todayStr();
      return ConfBook.all().filter(b => b.fatherId === id &&
        (past ? (b.status !== "booked" || b.date < t) : (b.status === "booked" && b.date >= t)))
        .sort((a, b2) => (a.date).localeCompare(b2.date));
    },
    /* ---- requests: a Brother asks, the Father answers with a time ---- */
    KINDS: {
      conference: "Spiritual Conference",
      confession: "Confession",
      meeting: "Meeting with a Father"
    },

    request(rec) {
      if (!rec.fatherId) throw new Error("Choose a Father.");
      if (!rec.brotherId) throw new Error("Who is asking?");
      const open = ConfReq.all().find(r => r.brotherId === rec.brotherId &&
        r.fatherId === rec.fatherId && r.status === "pending");
      if (open) throw new Error("You already have a request waiting with this Father.");
      const validKinds = ["conference", "confession", "meeting"];
      const kind = validKinds.indexOf(rec.kind) >= 0 ? rec.kind : "conference";
      return ConfReq.add({
        brotherId: rec.brotherId, fatherId: rec.fatherId,
        kind: kind,
        note: rec.note || "", preferred: rec.preferred || "",
        preferredTime: rec.preferredTime || "",
        purpose: rec.purpose || rec.note || "",
        status: "pending"
      });
    },
    /** the Father names the day, the time and the place */
    approve(reqId, when) {
      const r = ConfReq.byId(reqId);
      if (!r) throw new Error("That request is gone.");
      if (!when.date) throw new Error("Give the day to come.");
      if (!when.start) throw new Error("Give the time to come.");
      if (when.end && when.end <= when.start) throw new Error("The meeting must end after it begins.");
      return ConfReq.update(reqId, {
        status: "approved", date: when.date, start: when.start,
        end: when.end || when.start, place: when.place || "", reply: when.reply || "",
        approvedAt: Date.now()
      });
    },
    reschedule(reqId, when) {
      const r = ConfReq.byId(reqId);
      if (!r) throw new Error("That request is gone.");
      return ConfReq.update(reqId, {
        status: "rescheduled",
        rescheduledDate: when.date || r.date || "",
        rescheduledStart: when.start || r.start || "",
        rescheduledEnd: when.end || when.start || r.end || "",
        rescheduledPlace: when.place || r.place || "",
        reply: when.reply || "",
        rescheduledAt: Date.now()
      });
    },
    complete(reqId) {
      const r = ConfReq.byId(reqId);
      if (!r) throw new Error("That request is gone.");
      return ConfReq.update(reqId, {
        status: "completed",
        completedAt: Date.now()
      });
    },
    decline(reqId, reply) {
      return ConfReq.update(reqId, { status: "declined", reply: reply || "", approvedAt: Date.now() });
    },
    withdraw(reqId) { return ConfReq.update(reqId, { status: "cancelled", approvedAt: Date.now() }); },

    requestsFor(fatherId, status) {
      return ConfReq.all().filter(r => r.fatherId === fatherId && (!status || r.status === status))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    },
    requestsBy(brotherId, status) {
      return ConfReq.all().filter(r => r.brotherId === brotherId && (!status || r.status === status))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    },
    pendingCount(fatherId) { return Conference.requestsFor(fatherId, "pending").length; },

    /** approved requests that are still to come, shown beside slot bookings */
    approvedUpcoming(userId, asFather) {
      const t = todayStr();
      return ConfReq.all().filter(r => r.status === "approved" && r.date >= t &&
        (asFather ? r.fatherId === userId : r.brotherId === userId))
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    },

    /** the exact clock time of a booking, for lists and reminders */
    timeOf(bk) {
      const slot = ConfSlots.byId(bk.slotId);
      if (!slot) return { start: "", end: "", place: "" };
      const s = Conference.subSlots(slot)[bk.idx];
      return { start: s ? s.start : slot.start, end: s ? s.end : slot.end, place: slot.place || "" };
    }
  };

  /* ============================================================
     TIMETABLE
     ------------------------------------------------------------
     Three levels, in order of authority:
        Special timetable  \u2192  replaces the whole day
        Date modification  \u2192  changes, cancels or adds single periods
        Weekly timetable   \u2192  the normal repeating week
     A user never chooses any of this. Rooh works out what applies to
     their group on the day and simply shows it.
     ============================================================ */
  const ClassGrid = simpleCol("classgrid", "cg");
  const TTGroups = simpleCol("ttgroups", "tg");
  const TTWeekly = simpleCol("ttweekly", "tw");
  const TTSpecial = simpleCol("ttspecial", "ts");
  const TTMods = simpleCol("ttmods", "tm");

  const DEFAULT_TTGROUPS = [
    { name: "Whole Seminary", everyone: true, batches: [], roles: [] },
    { name: "First Year", everyone: false, batches: ["First Year"], roles: [] },
    { name: "Second Year", everyone: false, batches: ["Second Year"], roles: [] },
    { name: "Third Year", everyone: false, batches: ["Third Year"], roles: [] },
    { name: "Deacons", everyone: false, batches: ["Deacons"], roles: [] },
    { name: "Fathers", everyone: false, batches: [], roles: ["father"] },
    { name: "Non-Teaching Staff", everyone: false, batches: [], roles: ["staff"] }
  ];
  const CLASS_BATCHES = DEFAULT_BATCHES.slice();

  const ACTIVITY_TYPES = ["Prayer", "Holy Mass", "Class", "Study", "Meal", "Recreation",
    "Work", "Meeting", "Event", "Break", "Retreat", "Sports", "Other"];
  const ACTIVITY_ICON = {
    "Prayer": "\ud83d\udd6f\ufe0f", "Holy Mass": "\u271d\ufe0f", "Class": "\ud83c\udf93", "Study": "\ud83d\udcd6", "Meal": "\ud83c\udf7d\ufe0f",
    "Recreation": "\u26bd", "Work": "\ud83d\udee0\ufe0f", "Meeting": "\ud83d\udde3\ufe0f", "Event": "\ud83c\udf89", "Break": "\u2615",
    "Retreat": "\ud83d\udd4a\ufe0f", "Sports": "\ud83c\udfc3", "Other": "\u2022"
  };

  /* ------------------------------------------------------------
     CLASS HOURS
     The house keeps ONE daily shape — the same five periods and the
     same breaks every day, set up once by hand. After that only the
     subjects change, and those are edited on a weekly grid.
     ------------------------------------------------------------ */
  const DEFAULT_CLASS_PERIODS = [];
  const ClassHours = {
    /** the daily shape: periods and the breaks between them */
    batches() { return CLASS_BATCHES.slice(); },
    batchOfGroup(groupId) {
      const g = TTGroups.byId(groupId);
      if (!g) return CLASS_BATCHES[0];
      const hit = (g.batches || []).find(b => CLASS_BATCHES.indexOf(b) >= 0);
      if (hit) return hit;
      if (CLASS_BATCHES.indexOf(g.name) >= 0) return g.name;
      return CLASS_BATCHES[0];
    },
    _pack() {
      const s = Settings.get();
      return (s.classByBatch && typeof s.classByBatch === "object") ? s.classByBatch : {};
    },
    _legacy() {
      const s = Settings.get();
      const l = Array.isArray(s.classPeriods) ? s.classPeriods : null;
      return (l && l.length) ? l.slice() : DEFAULT_CLASS_PERIODS.slice();
    },
    packOf(batch) {
      const key = CLASS_BATCHES.indexOf(batch) >= 0 ? batch : CLASS_BATCHES[0];
      const cur = ClassHours._pack()[key];
      if (cur && Array.isArray(cur.periods)) {
        return { periods: cur.periods.slice(), special: Array.isArray(cur.special) ? cur.special.slice() : [] };
      }
      return { periods: ClassHours._legacy(), special: [] };
    },
    savePack(batch, pack) {
      const key = CLASS_BATCHES.indexOf(batch) >= 0 ? batch : CLASS_BATCHES[0];
      const cleanP = (pack.periods || []).filter(p => p && p.start && p.end)
        .sort((a, b) => String(a.start).localeCompare(String(b.start)));
      const cleanS = (pack.special || []).filter(p => p && p.start && p.end)
        .sort((a, b) => String(a.start).localeCompare(String(b.start)));
      const all = Object.assign({}, ClassHours._pack());
      all[key] = { periods: cleanP, special: cleanS };
      Settings.save({ classByBatch: all });
      return ClassHours.packOf(key);
    },
    structure(batch) {
      if (batch) return ClassHours.packOf(batch).periods;
      const s = Settings.get();
      const l = Array.isArray(s.classPeriods) ? s.classPeriods : null;
      return (l && l.length) ? l.slice() : DEFAULT_CLASS_PERIODS.slice();
    },
    saveStructure(list, batch) {
      const clean = (list || []).filter(p => p && p.start && p.end)
        .sort((a, b) => a.start.localeCompare(b.start));
      if (batch) {
        const pack = ClassHours.packOf(batch);
        pack.periods = clean;
        ClassHours.savePack(batch, pack);
        return ClassHours.structure(batch);
      }
      Settings.save({ classPeriods: clean });
      return ClassHours.structure();
    },
    addPeriod(rec, batch) {
      if (!rec.start || !rec.end) throw new Error("Give a start and an end time.");
      if (rec.end <= rec.start) throw new Error("It must end after it begins.");
      const kind = rec.kind === "special" ? "special" : rec.kind === "break" ? "break" : "period";
      const row = {
        id: rec.id || uid("cp"), kind: kind,
        label: String(rec.label || "").trim(), start: rec.start, end: rec.end
      };
      if (batch) {
        const pack = ClassHours.packOf(batch);
        if (kind === "special") pack.special.push(row);
        else pack.periods.push(row);
        return ClassHours.savePack(batch, pack);
      }
      const l = ClassHours.structure();
      l.push(row);
      return ClassHours.saveStructure(l);
    },
    updatePeriod(id, patch, batch) {
      if (batch) {
        const pack = ClassHours.packOf(batch);
        const bump = (arr) => arr.map(p => p.id === id ? Object.assign({}, p, patch) : p);
        pack.periods = bump(pack.periods);
        pack.special = bump(pack.special);
        return ClassHours.savePack(batch, pack);
      }
      return ClassHours.saveStructure(ClassHours.structure().map(p => p.id === id ? Object.assign({}, p, patch) : p));
    },
    removePeriod(id, batch) {
      read("classgrid").slice().forEach(g => { if (g.periodId === id) ClassGrid.remove(g.id); });
      if (batch) {
        const pack = ClassHours.packOf(batch);
        pack.periods = pack.periods.filter(p => p.id !== id);
        pack.special = pack.special.filter(p => p.id !== id);
        return ClassHours.savePack(batch, pack);
      }
      return ClassHours.saveStructure(ClassHours.structure().filter(p => p.id !== id));
    },
    specialOf(batch) { return ClassHours.packOf(batch).special; },
    teaching(batch) { return ClassHours.structure(batch).filter(p => p.kind !== "break"); },

    /* ---- the weekly subject grid ---- */
    cell(groupId, day, periodId) {
      return read("classgrid").find(g => g.groupId === groupId && g.day === day && g.periodId === periodId) || null;
    },
    setCell(groupId, day, periodId, rec) {
      const cur = ClassHours.cell(groupId, day, periodId);
      const subject = String(rec.subject || "").trim();
      if (!subject && !rec.teacher && !rec.room) {
        if (cur) ClassGrid.remove(cur.id);
        return null;
      }
      if (cur) return ClassGrid.update(cur.id, { subject: subject, teacher: rec.teacher || "", room: rec.room || "" });
      return ClassGrid.add({ groupId: groupId, day: day, periodId: periodId, subject: subject, teacher: rec.teacher || "", room: rec.room || "" });
    },
    /** copy one day's subjects across to other days */
    copyDay(groupId, fromDay, toDays) {
      let n = 0;
      ClassHours.teaching(ClassHours.batchOfGroup(groupId)).forEach(p => {
        const c = ClassHours.cell(groupId, fromDay, p.id);
        (toDays || []).forEach(dv => {
          if (dv === fromDay) return;
          ClassHours.setCell(groupId, dv, p.id, c ? { subject: c.subject, teacher: c.teacher, room: c.room } : {});
          n++;
        });
      });
      return n;
    },
    clearDay(groupId, day) {
      let n = 0;
      read("classgrid").slice().forEach(g => {
        if (g.groupId === groupId && g.day === day) { ClassGrid.remove(g.id); n++; }
      });
      return n;
    },
    /** the day's class hours, ready to sit inside the timetable */
    entriesFor(groupId, day) {
      const batch = ClassHours.batchOfGroup(groupId);
      const pack = ClassHours.packOf(batch);
      const st = (pack.periods || []).concat(pack.special || []);
      if (!st.length) return [];
      let n = 0;
      return st.map(p => {
        if (p.kind === "break") {
          return {
            id: "cb_" + day + "_" + p.id, source: "class", klass: true, isBreak: true,
            activity: p.label || "Break", type: "Break",
            start: p.start, end: p.end
          };
        }
        n++;
        const c = ClassHours.cell(groupId, day, p.id);
        const special = p.kind === "special";
        return {
          id: "ch_" + day + "_" + p.id, source: "class", klass: true,
          periodNo: n, periodLabel: p.label || (special ? ("Special " + n) : ("Period " + n)),
          activity: c && c.subject ? c.subject : (special ? (p.label || "Special class") : "Free period"),
          free: !(c && c.subject) && !special,
          type: special ? "Event" : "Class", location: (c && c.room) || "", person: (c && c.teacher) || "",
          start: p.start, end: p.end, afterHours: special
        };
      });
    }
  };

  const Timetable = {
    TYPES: ACTIVITY_TYPES,
    classHours: ClassHours,
    icon(t) { return ACTIVITY_ICON[t] || "\u2022"; },
    DAYS: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],

    /* ---- groups ---- */
    groups() {
      let g = TTGroups.all();
      if (!g.length) { DEFAULT_TTGROUPS.forEach(x => TTGroups.add(x)); g = TTGroups.all(); }
      CLASS_BATCHES.forEach(name => {
        if (!g.some(x => x.name === name || (x.batches || []).indexOf(name) >= 0)) {
          TTGroups.add({ name: name, everyone: false, batches: [name], roles: [] });
        }
      });
      g = TTGroups.all();
      return g.sort((a, b) => (b.everyone ? 1 : 0) - (a.everyone ? 1 : 0) || a.name.localeCompare(b.name));
    },
    groupById(id) { return TTGroups.byId(id); },
    addGroup(rec) {
      const n = String(rec.name || "").trim();
      if (!n) throw new Error("Give the group a name.");
      if (Timetable.groups().some(g => g.name.toLowerCase() === n.toLowerCase())) throw new Error("That group already exists.");
      return TTGroups.add({ name: n, everyone: !!rec.everyone, batches: rec.batches || [], roles: rec.roles || [] });
    },
    /** the group whose timetable this person should be shown */
    groupFor(u) {
      if (!u) return null;
      const gs = Timetable.groups();
      const byBatch = gs.find(g => !g.everyone && (g.batches || []).indexOf(u.batch) >= 0);
      if (byBatch) return byBatch;
      const byRole = gs.find(g => !g.everyone && (g.roles || []).indexOf(u.role) >= 0);
      if (byRole) return byRole;
      return gs.find(g => g.everyone) || gs[0] || null;
    },
    /** every member the given group covers \u2014 used when notifying a change */
    membersOf(groupId) {
      const g = TTGroups.byId(groupId);
      if (!g) return [];
      return read("users").filter(u => u.active !== false && u.role !== "viewer" &&
        (g.everyone || (g.batches || []).indexOf(u.batch) >= 0 || (g.roles || []).indexOf(u.role) >= 0));
    },

    /* ---- the normal week ---- */
    weeklyOf(groupId, day) {
      return TTWeekly.all().filter(e => e.groupId === groupId && (day == null || e.day === day))
        .sort((a, b) => (a.day - b.day) || a.start.localeCompare(b.start));
    },
    addWeekly(rec) {
      if (!rec.activity) throw new Error("Give the period a name.");
      if (!rec.start || !rec.end) throw new Error("Give a start and an end time.");
      if (rec.end <= rec.start) throw new Error("The period must end after it begins.");
      return TTWeekly.add(rec);
    },

    /* ---- special days ---- */
    specialFor(date, groupId) {
      return TTSpecial.all().find(s => s.date === date &&
        (!s.groups || !s.groups.length || s.groups.indexOf(groupId) >= 0)) || null;
    },
    specialsUpcoming() {
      const t = todayStr();
      return TTSpecial.all().filter(s => s.date >= t).sort((a, b) => a.date.localeCompare(b.date));
    },

    /* ---- one-date modifications ---- */
    modsFor(date, groupId) {
      return TTMods.all().filter(m => m.date === date && m.groupId === groupId);
    },

    /** THE ANSWER: what is this group actually doing on this date? */
    forDate(date, groupId) {
      if (!groupId) return { entries: [], changed: false, special: null, mods: [] };
      const special = Timetable.specialFor(date, groupId);
      const mods = Timetable.modsFor(date, groupId);
      let entries;

      const house = Timetable.routine();
      if (special) {
        entries = (special.entries || []).map((e, i) =>
          Object.assign({ id: special.id + "_" + i, source: "special" }, e));
      } else {
        const day = new Date(date + "T00:00:00").getDay();
        entries = Timetable.weeklyOf(groupId, day).map(e => Object.assign({ source: "weekly" }, e));
        /* the class hours slot straight into the same day, so the
           dashboard can say which class is running and which is next */
        entries = entries.concat(ClassHours.entriesFor(groupId, day));
      }

      const half = mods.find(m => m.kind === "halfday");
      if (half) {
        if (house.halfEnabled && (half.section === "morning" || half.section === "afternoon")) {
          const src = half.section === "afternoon" ? house.halfAfternoon : house.halfMorning;
          if (src && src.length) {
            entries = src.map((e, i) => Object.assign({ id: "hrhalf_" + i, source: "halfday", changed: true }, e));
          }
        } else if (half.keep) {
          entries = entries.filter(e => (half.keep || []).indexOf(e.id) >= 0);
        } else {
          const toM = (tm) => { const p = String(tm || "0:0").split(":"); return (+p[0] || 0) * 60 + (+p[1] || 0); };
          entries = half.section === "afternoon"
            ? entries.filter(e => toM(e.start) >= 13 * 60)
            : entries.filter(e => toM(e.end) <= 13 * 60);
        }
      }

      mods.forEach(m => {
        if (m.kind === "cancel") {
          const t = entries.find(e => e.id === m.entryId);
          if (t) { t.cancelled = true; t.changed = true; }
        }
        if (m.kind === "edit") {
          const t = entries.find(e => e.id === m.entryId);
          if (t) { Object.assign(t, m.entry || {}); t.changed = true; }
        }
        if (m.kind === "add") {
          entries.push(Object.assign({ id: m.id, source: "added", added: true, changed: true }, m.entry || {}));
        }
      });

      entries.sort((a, b) => String(a.start).localeCompare(String(b.start)));
      return { entries: entries, changed: !!special || mods.length > 0, special: special, mods: mods };
    },

    /* ---- NOW \u00b7 NEXT \u00b7 LATER, worked out from the clock ---- */
    routine() {
      const s = Settings.get();
      const r = s.houseRoutine || {};
      return {
        specialEnabled: !!r.specialEnabled,
        special: Array.isArray(r.special) ? r.special.slice() : [],
        halfEnabled: !!r.halfEnabled,
        halfSection: r.halfSection === "afternoon" ? "afternoon" : "morning",
        halfMorning: Array.isArray(r.halfMorning) ? r.halfMorning.slice() : [],
        halfAfternoon: Array.isArray(r.halfAfternoon) ? r.halfAfternoon.slice() : []
      };
    },
    saveRoutine(patch) {
      const cur = Timetable.routine();
      Settings.save({ houseRoutine: Object.assign({}, cur, patch || {}) });
      return Timetable.routine();
    },

    nowNext(date, groupId, atMinutes) {
      const day = Timetable.forDate(date, groupId);
      const live = day.entries.filter(e => !e.cancelled);
      const m = atMinutes == null
        ? (new Date().getHours() * 60 + new Date().getMinutes())
        : atMinutes;
      const mins = (t) => { const p = String(t || "0:0").split(":"); return (+p[0] || 0) * 60 + (+p[1] || 0); };
      let now = null, next = null;
      for (let i = 0; i < live.length; i++) {
        const e = live[i];
        if (mins(e.start) <= m && m < mins(e.end)) { now = e; next = live[i + 1] || null; break; }
      }
      if (!now) next = live.find(e => mins(e.start) > m) || null;
      const later = live.filter(e => mins(e.start) > mins((next && next.start) || "99:99"));
      return { now: now, next: next, later: later, day: day };
    }
  };

  /* ---------------- BATCH NAMES (owned by the Uploader) ----------------
     The named group on every profile. Add / rename / delete exactly the
     way the diocese list works — renaming carries every member with it. */
  const BatchNames = {
    all() {
      const s = Settings.get();
      const list = Array.isArray(s.batchNames) ? s.batchNames.filter(Boolean) : null;
      return (list && list.length) ? list.slice() : DEFAULT_BATCHNAMES.slice();
    },
    set(list) { Settings.save({ batchNames: (list || []).filter(Boolean) }); return BatchNames.all(); },
    count(n) { return read("users").filter(u => u.house === n && u.active !== false).length; },
    add(name) {
      const n = String(name || "").trim();
      if (!n) throw new Error("Give the batch name a name.");
      const list = BatchNames.all();
      if (list.some(b => b.toLowerCase() === n.toLowerCase())) throw new Error("That batch name is already on the list.");
      list.push(n);
      BatchNames.set(list);
      return n;
    },
    rename(oldName, newName) {
      const n = String(newName || "").trim();
      if (!n) throw new Error("Give the batch name a name.");
      if (BatchNames.all().some(b => b.toLowerCase() === n.toLowerCase() && b !== oldName)) throw new Error("That batch name already exists.");
      BatchNames.set(BatchNames.all().map(b => (b === oldName ? n : b)));
      let moved = 0;
      read("users").slice().forEach(u => { if (u.house === oldName) { Users.update(u.id, { house: n }); moved++; } });
      return moved;
    },
    remove(name, moveTo) {
      BatchNames.set(BatchNames.all().filter(b => b !== name));
      let moved = 0;
      read("users").slice().forEach(u => {
        if (u.house !== name) return;
        Users.update(u.id, { house: moveTo || "\u2014" });
        moved++;
      });
      return moved;
    },
    reorder(list) { return BatchNames.set(list); }
  };

  /* ---------------- DIOCESES (also owned by the Uploader) ---------------- */
  const Dioceses = {
    all() {
      const s = Settings.get();
      const list = Array.isArray(s.dioceses) ? s.dioceses.filter(Boolean) : null;
      return (list && list.length) ? list.slice() : DEFAULT_DIOCESES.slice();
    },
    set(list) { Settings.save({ dioceses: (list || []).filter(Boolean) }); return Dioceses.all(); },
    count(d) { return read("users").filter(u => u.diocese === d).length; },
    add(name) {
      const n = String(name || "").trim();
      if (!n) throw new Error("Give the diocese a name.");
      const list = Dioceses.all();
      if (list.some(d => d.toLowerCase() === n.toLowerCase())) throw new Error("That diocese is already on the list.");
      list.push(n); list.sort((a, b) => a.localeCompare(b));
      Dioceses.set(list);
      return n;
    },
    rename(oldName, newName) {
      const n = String(newName || "").trim();
      if (!n) throw new Error("Give the diocese a name.");
      Dioceses.set(Dioceses.all().map(d => (d === oldName ? n : d)));
      let moved = 0;
      read("users").slice().forEach(u => { if (u.diocese === oldName) { Users.update(u.id, { diocese: n }); moved++; } });
      return moved;
    },
    remove(name) {
      Dioceses.set(Dioceses.all().filter(d => d !== name));
      return Dioceses.count(name);
    }
  };

  /* ============================================================
     HOUSEKEEPING — clearing out everything that has expired
     ============================================================ */
  const DAY = 86400000;
  const Maintain = {
    /** what is old / finished right now */
    scan(days) {
      const d = days == null ? 30 : days;
      const cut = Date.now() - d * DAY;
      const today = todayStr();
      return {
        days: d,
        notices: read("notices").filter(n => !n.pinned && ((n.until && n.until < today) || (n.createdAt || 0) < cut)),
        events: read("events").filter(e => e.date && e.date < today),
        notifs: read("notifs").filter(n => n.read && (n.createdAt || 0) < cut),
        bookings: read("bookings").filter(b => b.status && b.status !== "booked" && (b.createdAt || 0) < cut),
        audit: read("audit").filter(a => a.kind !== "anon" && (a.at || a.createdAt || 0) < Date.now() - 90 * DAY)
      };
    },
    /** clear the chosen kinds — returns how many of each went */
    purge(kinds, days) {
      const s = Maintain.scan(days);
      const out = {};
      (kinds || ["notices", "events", "notifs", "bookings", "audit"]).forEach(k => {
        const list = s[k] || [];
        list.forEach(r => store.remove(k, r.id));
        out[k] = list.length;
      });
      return out;
    },
    /** total count so a button can say how much it will clear */
    total(days) {
      const s = Maintain.scan(days);
      return s.notices.length + s.events.length + s.notifs.length + s.bookings.length + s.audit.length;
    }
  };

  /* ---------------- expose ---------------- */
  Rooh.config = { DEFAULT_PASSWORD, firebaseConfig, ALUMNI, DEFAULT_BATCHES, DEFAULT_DIOCESES, DEFAULT_BATCHNAMES };
  /* the seminary details are editable text too — every screen that reads
     config.SEMINARY picks up whatever the Administrator has typed */
  Object.defineProperty(Rooh.config, "SEMINARY", { enumerable: true, get: () => ({
    name: Texts.get("seminary.name"), long: Texts.get("seminary.long"),
    place: Texts.get("seminary.place"), motto: Texts.get("seminary.motto"),
    email: Texts.get("seminary.email"), phone: Texts.get("seminary.phone"),
    established: Texts.get("seminary.established"),
    address: Texts.get("seminary.address"), website: Texts.get("seminary.website")
  }) });
  Rooh.texts = Texts;
  /** shorthand used all over the app: Rooh.t("login.tag") */
  Rooh.t = (k, fb) => Texts.get(k, fb);
  /* live lists — every screen that reads config.BATCHES / config.DIOCESES
     now sees exactly what the Uploader has set up */
  Object.defineProperty(Rooh.config, "BATCHES", { enumerable: true, get: () => Batches.all() });
  Object.defineProperty(Rooh.config, "DIOCESES", { enumerable: true, get: () => Dioceses.all() });
  Object.defineProperty(Rooh.config, "BATCHNAMES", { enumerable: true, get: () => BatchNames.all() });
  /* older code still says config.HOUSES — it now reads the live batch-name list */
  Object.defineProperty(Rooh.config, "HOUSES", { enumerable: true, get: () => BatchNames.all() });
  Rooh.batches = Batches;
  Rooh.dioceses = Dioceses;
  Rooh.batchNames = BatchNames;
  Rooh.gcal = GCal;
  Rooh.conference = Conference;
  Rooh.confSlots = ConfSlots;
  Rooh.confBook = ConfBook;
  Rooh.timetable = Timetable;
  Rooh.classHours = ClassHours;
  Rooh.classGrid = ClassGrid;
  Rooh.confReq = ConfReq;
  Rooh.ttGroups = TTGroups;
  Rooh.ttWeekly = TTWeekly;
  Rooh.ttSpecial = TTSpecial;
  Rooh.ttMods = TTMods;
  Rooh.maintain = Maintain;
  Rooh.store = store;
  Rooh.users = Users;
  Rooh.duties = Duties;
  Rooh.notices = Notices;
  Rooh.events = Events;
  Rooh.albums = Albums;
  Rooh.photos = Photos;
  Rooh.boardMedia = BoardMedia;
  Rooh.prayers = Prayers;
  Rooh.library = Library;
  Rooh.notes = Notes;
  Rooh.docs = Docs;
  Rooh.vehicles = Vehicles;
  Rooh.bookings = Bookings;
  Rooh.chronicle = Chronicle;
  Rooh.notifs = Notifs;
  Rooh.audit = Audit;
  Rooh.settings = Settings;
  Rooh.util = {
    uid, hash, pick, todayStr, shift, pad, portrait, initials, plate, syncRoster, seed,
    rosterCSV, rosterJSON, refreshRosterFile, allFiles, safeName, mdOf, yearOf, ageOf, ALUMNI,
    clearDemoContent, restoreDemoContent
  };
})();
