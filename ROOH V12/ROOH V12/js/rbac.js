/* ============================================================
   Rooh — Roles, Permissions & Authentication  (RBAC core)
   ------------------------------------------------------------
   • One account → one profile → one primary role
     → optional additional management roles → optional custom grants
   • Administrator can preview the app as any role
   • Passwords are reset by the Administrator only; the user must
     then set a new password at first login
   ============================================================ */
(function () {
  "use strict";
  const { users, store, audit, config } = Rooh;

  /* ---------------- permission catalogue ---------------- */
  const PERMS = {
    "users.manage": "Create / edit / disable user accounts",
    "roles.manage": "Assign roles & management roles",
    "perms.manage": "Grant or revoke custom permissions",
    "duty.manage": "Create, edit, publish & delete duties",
    "duty.view": "View the DutyBoard",
    "notice.publish": "Publish and pin notices",
    "notify.send": "Send notifications (in-app / email)",
    "calendar.manage": "Add & edit calendar events",
    "prayer.manage": "Manage prayer schedule & files",
    "gallery.upload": "Upload photos & create albums",
    "library.manage": "Manage the library catalogue",
    "notes.manage": "Upload & manage class notes",
    "docs.upload": "Upload documents & timetables",
    "directory.edit": "Edit member profiles & photos",
    "vehicle.manage": "Manage vehicles, bookings & travel logs",
    "vehicle.book": "Book a vehicle",
    "chronicle.manage": "Write chronicle entries",
    "audit.view": "View the audit log",
    "settings.manage": "Change system configuration",
    "board.view": "Open the projector display board",
    "batch.manage": "Create, rename, delete and promote batches & dioceses",
    "notify.anon": "Send an anonymous message to another member",
    "data.clear": "Clear expired notices, notifications and old records",
    "conference.hold": "Open spiritual conference times and see who has booked",
    "conference.book": "Book a spiritual conference with a Father",
    "timetable.manage": "Create and change the timetable"
  };
  const ALL = Object.keys(PERMS);

  /* ---------------- primary roles ---------------- */
  const ROLES = [
    {
      id: "admin", label: "Administrator", icon: "👑", tone: "gold",
      desc: "Highest authority. Complete control of users, roles, permissions and every module.",
      perms: ALL.slice()
    },
    {
      id: "uploader", label: "Uploader", icon: "📤", tone: "blue",
      desc: "Maintains all application content — photos, videos, PDFs, prayer files, timetables and member profiles. Cannot create logins or reset passwords.",
      perms: ["duty.view", "gallery.upload", "docs.upload", "prayer.manage", "library.manage",
        "chronicle.manage", "directory.edit", "calendar.manage", "vehicle.book", "notes.manage", "users.manage",
        "batch.manage", "notify.anon", "notify.send", "data.clear", "timetable.manage"]
    },
    {
      id: "workmaster", label: "Work Master", icon: "🧭", tone: "amber",
      desc: "Owns the DutyBoard — creates, schedules, publishes and reviews every duty.",
      perms: ["duty.view", "duty.manage", "notify.send", "notify.anon", "board.view", "vehicle.book"]
    },
    {
      id: "vehiclemaster", label: "Vehicle Master", icon: "🚐", tone: "blue",
      desc: "Manages all seminary vehicles, monitors bookings and keeps the complete travel record.",
      perms: ["duty.view", "vehicle.manage", "vehicle.book", "board.view", "notify.send", "notify.anon"]
    },
    {
      id: "father", label: "Father", icon: "✝️", tone: "rose", member: true,
      desc: "Formation staff (a member account under Administration). Reads every module and can send announcements.",
      perms: ["duty.view", "notice.publish", "notify.send", "notify.anon", "calendar.manage", "board.view", "vehicle.book", "audit.view",
        "conference.hold", "conference.book"]
    },
    {
      id: "brother", label: "Brother", icon: "🕊️", tone: "green", member: true,
      desc: "Member account under Administration. Reads content, books vehicles, books spiritual conferences, sends anonymous messages and manages personal settings.",
      perms: ["duty.view", "vehicle.book", "notify.anon", "conference.book"]
    },
    {
      id: "staff", label: "Non-Teaching Staff", icon: "🧰", tone: "blue", member: true,
      desc: "Member account under Administration. Dashboard similar to a Brother.",
      perms: ["duty.view", "vehicle.book", "notify.anon"]
    },
    {
      id: "viewer", label: "Display Board", icon: "📺", tone: "",
      desc: "Read-only projector screen for the common area — shows today's and upcoming works.",
      perms: ["board.view", "duty.view"]
    },
    {
      id: "public", label: "Public User", icon: "🌐", tone: "",
      desc: "No login required. Sees only public information: seminary info, public gallery, programmes, chronicle and contact.",
      perms: []
    }
  ];

  /* ---------------- additional management roles ---------------- */
  const MGMT = [
    { id: "vehiclemaster", label: "Vehicle Master", icon: "🚐", perms: ["vehicle.manage", "vehicle.book"] },
    { id: "librarian", label: "Library Manager", icon: "📚", perms: ["library.manage", "docs.upload"] },
    { id: "academic", label: "Academic Coordinator", icon: "🎓", perms: ["docs.upload", "calendar.manage", "notify.send"] },
    { id: "event", label: "Event Coordinator", icon: "🎪", perms: ["calendar.manage", "notice.publish", "notify.send"] },
    { id: "choir", label: "Choir Coordinator", icon: "🎼", perms: ["prayer.manage", "calendar.manage"] },
    { id: "warden", label: "Hostel Warden", icon: "🏠", perms: ["directory.edit", "notify.send"] },
    { id: "sacristan", label: "Sacristan", icon: "🕯️", perms: ["prayer.manage"] },
    { id: "sports", label: "Sports Coordinator", icon: "⚽", perms: ["notice.publish", "calendar.manage"] },
    { id: "media", label: "Media Coordinator", icon: "🎥", perms: ["gallery.upload", "chronicle.manage"] }
  ];

  /** the four working roles of the system (everything else is a member account) */
  const SYSTEM_ROLES = ["admin", "uploader", "workmaster", "vehiclemaster"];
  const MEMBER_ROLES = ["father", "brother", "staff"];

  /* ------------------------------------------------------------------
     WHO MAY MANAGE WHOM
     The Administrator account is created with the app and is the only
     one that creates or touches the three working roles — Uploader,
     Work Master and Vehicle Master. The Uploader creates and manages
     ordinary accounts only: Brothers, Fathers, Non-Teaching Staff and
     Display Boards. It has no authority over an Administrator, a Work
     Master, a Vehicle Master or another Uploader.
     ------------------------------------------------------------------ */
  const PROTECTED_ROLES = ["admin", "uploader", "workmaster", "vehiclemaster"];
  const UPLOADER_MANAGES = ["father", "brother", "staff", "viewer"];
  const roleById = (id) => ROLES.find(r => r.id === id) || ROLES[ROLES.length - 1];
  const mgmtById = (id) => MGMT.find(m => m.id === id) || null;

  /* ---------------- clean input (phones love invisible characters) ---------------- */
  const clean = (v) => String(v == null ? "" : v).replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\u00A0/g, " ");
  const normUser = (v) => clean(v).trim().toLowerCase().replace(/\s+/g, " ");
  const normPw = (v) => clean(v).replace(/^\s+|\s+$/g, "");

  /* ---------------- auth ---------------- */
  const Auth = {
    ROLES, MGMT, PERMS, roleById, mgmtById,

    session() { return store.getSession(); },

    user() {
      const s = store.getSession();
      if (!s || s.role === "public") return null;
      return users.byId(s.id);
    },

    isPublic() {
      const s = store.getSession();
      return !!s && s.role === "public";
    },

    /** role the interface should behave as (respects Administrator preview) */
    effectiveRole() {
      const s = store.getSession();
      if (!s) return null;
      if (s.previewRole) return s.previewRole;
      if (s.role === "public") return "public";
      const u = users.byId(s.id);
      return u ? u.role : null;
    },

    previewing() {
      const s = store.getSession();
      return s && s.previewRole ? s.previewRole : null;
    },

    permsOf(u, roleOverride) {
      if (!u) return [];
      const role = roleById(roleOverride || u.role);
      const set = new Set(role.perms);
      if (!roleOverride || roleOverride === u.role) {
        (u.extraRoles || []).forEach(id => {
          const m = mgmtById(id);
          if (m) m.perms.forEach(p => set.add(p));
        });
        (u.perms || []).forEach(p => set.add(p));
      }
      return Array.from(set);
    },

    can(perm) {
      const s = store.getSession();
      if (!s) return false;
      if (s.role === "public") return false;
      const u = users.byId(s.id);
      if (!u || u.active === false) return false;
      // While previewing another role the Administrator is limited to that role
      if (s.previewRole) return roleById(s.previewRole).perms.indexOf(perm) >= 0;
      return Auth.permsOf(u).indexOf(perm) >= 0;
    },

    signIn(username, password) {
      const un = normUser(username);
      const pw = normPw(password);
      if (!un || !pw) throw new Error("Enter your username and password.");
      const u = users.byUsername(un);
      if (!u) throw new Error("No account found for “" + clean(username).trim() + "”.");
      if (u.active === false) throw new Error("This account is disabled. Please contact the Administrator.");
      if (normPw(u.password) !== pw) throw new Error("Incorrect password. Contact the Administrator to reset it.");
      const s = { id: u.id, name: u.name, username: u.username, role: u.role, at: Date.now() };
      store.setSession(s);
      audit.log(u.name, "Signed in as " + roleById(u.role).label);
      return s;
    },

    signInPublic() {
      store.setSession({ id: null, name: "Guest", username: "public", role: "public", at: Date.now() });
      return store.getSession();
    },

    signOut() {
      const u = Auth.user();
      if (u) audit.log(u.name, "Signed out");
      store.setSession(null);
    },

    startPreview(role) {
      const s = store.getSession();
      if (!s) return;
      const u = users.byId(s.id);
      if (!u || u.role !== "admin") return;
      s.previewRole = role;
      store.setSession(s);
      audit.log(u.name, "Started role preview: " + roleById(role).label);
    },

    endPreview() {
      const s = store.getSession();
      if (!s) return;
      delete s.previewRole;
      store.setSession(s);
    },

    mustChangePassword() {
      const u = Auth.user();
      return !!(u && u.mustChangePassword);
    },

    changeOwnPassword(current, next) {
      const u = Auth.user();
      if (!u) throw new Error("Not signed in.");
      if (normPw(u.password) !== normPw(current)) throw new Error("Your current password is not correct.");
      const n = normPw(next);
      if (n.length < 6) throw new Error("Choose at least 6 characters.");
      if (n === normPw(current)) throw new Error("Please choose a different password.");
      users.changePassword(u.id, n);
      audit.log(u.name, "Changed own password");
      return true;
    },

    /** every role this account is allowed to give out when creating or editing someone */
    assignableRoles() {
      const rl = Auth.effectiveRole();
      if (rl === "admin") return ["brother", "father", "staff", "workmaster", "uploader", "vehiclemaster", "viewer", "admin"];
      if (rl === "uploader") return UPLOADER_MANAGES.slice();
      return [];
    },

    /** may the signed-in account create / edit / disable this person? */
    canManageUser(target) {
      const rl = Auth.effectiveRole();
      if (rl === "admin") return true;
      if (rl !== "uploader") return false;
      if (!target) return true;                       // creating someone new
      const me = Auth.user();
      if (me && target.id === me.id) return true;     // always your own profile
      return UPLOADER_MANAGES.indexOf(target.role) >= 0;
    },

    /** the Administrator-only ring: roles that only an Administrator may touch */
    isProtectedRole(roleId) { return PROTECTED_ROLES.indexOf(roleId) >= 0; },

    /** does this role see this module at all? */
    moduleAllowed(moduleId, role) {
      const r = role || Auth.effectiveRole();
      if (r === "public") return ["public", "gallery", "chronicle", "about", "directory"].indexOf(moduleId) >= 0;
      if (r === "viewer") return ["board"].indexOf(moduleId) >= 0;
      return true;
    }
  };

  Auth.SYSTEM_ROLES = SYSTEM_ROLES;
  Auth.PROTECTED_ROLES = PROTECTED_ROLES;
  Auth.UPLOADER_MANAGES = UPLOADER_MANAGES;
  Auth.MEMBER_ROLES = MEMBER_ROLES;
  Rooh.auth = Auth;
})();
