/* ============================================================
   Rooh — Backend adapter  (Supabase behind Rooh.store)
   ------------------------------------------------------------
   Existing modules  ->  Rooh.store  ->  THIS FILE  ->  Supabase
                                                     -> Cloudflare R2

   Nothing in the application had to be rewritten. Rooh.store is
   still synchronous and still answers from memory, exactly as it
   did with localStorage:

     • on sign-in every collection is loaded in ONE request
       (the rooh_pull database function) into the same in-memory
       cache that Rooh.store already used, so store.get() and
       store.byId() stay instant;

     • writes update memory first (the screen reacts at once, as
       today) and are then pushed to Supabase through a queue that
       survives a refresh and retries on failure;

     • every few seconds Rooh asks for what changed and patches
       the cache, firing the store.onChange listeners the app
       already has, so screens refresh by themselves;

     • any file still arriving as a data: URL (member photos,
       gallery photos, PDFs) is quietly moved to Cloudflare R2
       before the record is saved, so the database never holds
       binary data.

   If config.js says BACKEND: "local", this file does nothing at
   all and Rooh behaves exactly as it does today.
   ============================================================ */

(function () {
  "use strict";

  window.Rooh = window.Rooh || {};

  const CFG = window.ROOH_CONFIG || {};
  const REMOTE = CFG.BACKEND === "supabase";

  /* ---------- local mode: stand aside completely ---------- */

  if (!REMOTE) {
    Rooh.backend = {
      mode: "local",
      ready: true,
      online: true,

      start() {
        return Promise.resolve();
      },

      status() {
        return {
          mode: "local",
          queued: 0,
          lastSync: null
        };
      },

      pull() {
        return Promise.resolve(0);
      },

      flush() {
        return Promise.resolve(0);
      }
    };

    return;
  }

  /* ============================================================
     wiring
     ============================================================ */

  const store = Rooh.store;

  /*
    If the switch has been thrown before config.js was filled in,
    say so plainly instead of failing in silence.
  */

  let client = null;

  try {
    client = window.SupaLite.create(
      CFG.SUPABASE_URL,
      CFG.SUPABASE_PUBLISHABLE_KEY
    );
  } catch (e) {
    const why =
      "Rooh is set to use Supabase, but config.js is not complete: " +
      e.message;

    try {
      console.error("Rooh:", why);
    } catch (x) {}

    Rooh.auth.signIn = function () {
      throw new Error(why);
    };

    Rooh.backend = {
      mode: "unconfigured",
      ready: true,
      error: e.message,

      start() {
        setTimeout(() => {
          try {
            Rooh.ui.toast(why, "err");
          } catch (x) {}
        }, 800);

        return Promise.resolve();
      },

      status() {
        return {
          mode: "unconfigured",
          error: e.message,
          queued: 0,
          lastSync: null
        };
      },

      pull() {
        return Promise.resolve(0);
      },

      flush() {
        return Promise.resolve(0);
      }
    };

    return;
  }

  Rooh.remote = client;

  /* collection -> table */

  const TABLE = {
    users: "profiles",
    duties: "duties",
    notices: "notices",
    events: "events",
    albums: "albums",
    photos: "photos",
    prayers: "prayers",
    library: "library",
    docs: "docs",
    vehicles: "vehicles",
    bookings: "bookings",
    notifs: "notifs",
    audit: "audit",
    chronicle: "chronicle",
    settings: "settings",
    notes: "notes",
    confslots: "conf_slots",
    confbook: "conf_bookings",
    confreq: "conf_requests",
    classgrid: "class_grid",
    ttgroups: "tt_groups",
    ttweekly: "tt_weekly",
    ttspecial: "tt_special",
    ttmods: "tt_mods"
  };

  const COLS = Object.keys(TABLE);

  /* fields that may hold a file */

  const MEDIA = {
    users: ["photo"],
    photos: ["src", "thumb"],
    albums: ["cover", "src"],
    docs: ["src"],
    notes: ["src"],
    library: ["src", "cover"],
    prayers: ["src"],
    events: ["src", "photo"],
    chronicle: ["photo", "src"],
    notices: ["src"],
    settings: [
      "seminaryPhoto",
      "aboutPhoto",
      "aboutVideo",
      "photo",
      "logo",
      "brandLogo",
      "cover"
    ]
  };

  const QUEUE_KEY = "rooh_queue:v1";
  const SYNC_MS =
    Math.max(0, Number(CFG.SYNC_SECONDS || 0)) * 1000;

  const FN = "/.netlify/functions/";

  let queue = [];

  try {
    queue =
      JSON.parse(
        localStorage.getItem(QUEUE_KEY) || "[]"
      ) || [];
  } catch (e) {
    queue = [];
  }

  let draining = false;
  let lastSync = null;
  let timer = null;
  let pulling = false;
  let hydrated = false;
  let publicMode = false;

  const saveQueue = () => {
    try {
      localStorage.setItem(
        QUEUE_KEY,
        JSON.stringify(queue.slice(0, 500))
      );
    } catch (e) {}
  };

  const toast = (m, t) => {
    try {
      Rooh.ui.toast(m, t || "err");
    } catch (e) {
      console.warn("Rooh:", m);
    }
  };

  const strip = (doc) => {
    const d = Object.assign({}, doc);

    delete d.password;
    delete d.__system;

    return d;
  };

  /* ============================================================
     files: move any data: URL to Cloudflare R2 before saving
     ============================================================ */

  async function offload(col, rec) {
    const fields = MEDIA[col] || [];

    let touched = false;

    const out = Object.assign({}, rec);

    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];

      if (!Rooh.files.isData(out[f])) {
        continue;
      }

      try {
        const up = await Rooh.files.upload(
          out[f],
          {
            folder: Rooh.files.folderFor(col, out),
            name: f
          }
        );

        out[f] = up.url || out[f];
        out[f + "Key"] = up.key;
        out[f + "Bytes"] = up.bytes;
        out[f + "Mime"] = up.mime;

        touched = true;
      } catch (e) {
        throw new Error(
          "The file could not be stored in Cloudflare R2: " +
          e.message
        );
      }
    }

    /* the settings record can carry pictures inside itself */

    if (col === "settings") {
      const keys = Object.keys(out);

      for (let k = 0; k < keys.length; k++) {
        const key = keys[k];

        if (fields.indexOf(key) >= 0) {
          continue;
        }

        if (
          !Rooh.files.isData(out[key]) ||
          String(out[key]).length < 2048
        ) {
          continue;
        }

        try {
          const up = await Rooh.files.upload(
            out[key],
            {
              folder: "seminary",
              name: key
            }
          );

          out[key] = up.url;
          out[key + "Key"] = up.key;

          touched = true;
        } catch (e) {
          /* leave it as it is rather than lose it */
        }
      }
    }

    if (touched && store.silentUpsert) {
      store.silentUpsert(col, out);
    }

    return out;
  }

  /* ============================================================
     the write queue
     ============================================================ */

  function enqueue(task) {
    task.n = 0;

    queue.push(task);

    saveQueue();

    drain();
  }

  async function push(task) {
    const table = TABLE[task.col];

    if (!table) {
      return;
    }

    if (task.op === "remove") {
      await client
        .from(table)
        .remove({
          id: "eq." + task.id
        });

      return;
    }

    const rec = await offload(
      task.col,
      task.rec || {}
    );

    const doc = strip(rec);

    if (task.col === "users") {
      /*
        A profile is tied to a Supabase Auth account, so it is only
        ever updated here — new accounts are created by the
        admin-create-user function.
      */

      const rows = await client
        .from("profiles")
        .patch(
          {
            id: "eq." + doc.id
          },
          {
            doc: doc
          }
        );

      if (!rows.length) {
        await Rooh.accounts.create({
          user: doc,
          password: null,
          quiet: true
        });
      }

      return;
    }

    await client
      .from(table)
      .upsert(
        [
          {
            id: doc.id,
            doc: doc
          }
        ],
        "id"
      );
  }

  async function drain() {
    if (
      draining ||
      !queue.length ||
      publicMode
    ) {
      return;
    }

    draining = true;

    while (queue.length) {
      const task = queue[0];

      try {
        await push(task);

        queue.shift();

        saveQueue();
      } catch (e) {
        task.n = (task.n || 0) + 1;

        saveQueue();

        if (task.n >= 5) {
          queue.shift();

          saveQueue();

          toast(
            "Rooh could not save one change to the server: " +
            e.message
          );
        } else {
          draining = false;

          setTimeout(
            drain,
            Math.min(
              30000,
              1500 * task.n * task.n
            )
          );

          return;
        }
      }
    }

    draining = false;
  }

  /* every change made through Rooh.store arrives here */

  function sink(op, col, payload) {
    if (!TABLE[col] || publicMode) {
      return;
    }

    if (op === "upsert") {
      enqueue({
        op: "upsert",
        col: col,
        id: payload.id,
        rec: payload
      });
    } else if (op === "remove") {
      enqueue({
        op: "remove",
        col: col,
        id: payload
      });
    } else if (op === "set") {
      (payload || []).forEach((r) => {
        if (r && r.id) {
          enqueue({
            op: "upsert",
            col: col,
            id: r.id,
            rec: r
          });
        }
      });
    }
  }

  /* ============================================================
     reading: one request brings everything, then only changes
     ============================================================ */

  function apply(map, full) {
    const patchOnly = {};

    COLS.forEach((col) => {
      const rows = map[col];

      if (!Array.isArray(rows)) {
        return;
      }

      if (full) {
        patchOnly[col] = rows;
        return;
      }

      if (rows.length) {
        patchOnly[col] = rows;
      }
    });

    store.hydrate(
      patchOnly,
      {
        replace: !!full,
        removed: map.removed || {}
      }
    );
  }

  async function hydrate() {
    const map = await client.rpc(
      "rooh_pull",
      {
        p_since: null
      }
    );

    apply(
      map || {},
      true
    );

    lastSync =
      (map && map.at) ||
      new Date().toISOString();

    hydrated = true;

    return map;
  }

  async function hydratePublic() {
    publicMode = true;

    const map = await client.rpc(
      "rooh_pull_public",
      {}
    );

    apply(
      map || {},
      true
    );

    hydrated = true;

    return map;
  }

  async function pull() {
    if (
      !hydrated ||
      pulling ||
      publicMode ||
      !client.auth.hasSession()
    ) {
      return 0;
    }

    pulling = true;

    try {
      const map = await client.rpc(
        "rooh_pull",
        {
          p_since: lastSync
        }
      );

      let n = 0;

      COLS.forEach((c) => {
        if (Array.isArray(map[c])) {
          n += map[c].length;
        }
      });

      if (
        n ||
        (
          map.removed &&
          Object.keys(map.removed).length
        )
      ) {
        apply(
          map,
          false
        );
      }

      lastSync =
        map.at ||
        lastSync;

      return n;
    } catch (e) {
      return 0;
    } finally {
      pulling = false;
    }
  }

  function startTimer() {
    if (!SYNC_MS || timer) {
      return;
    }

    timer = setInterval(
      () => {
        if (!document.hidden) {
          pull();
          drain();
        }
      },
      SYNC_MS
    );

    window.addEventListener(
      "online",
      () => {
        pull();
        drain();
      }
    );

    document.addEventListener(
      "visibilitychange",
      () => {
        if (!document.hidden) {
          pull();
          drain();
        }
      }
    );
  }

  /* ============================================================
     accounts: Supabase Auth, through the Netlify Functions
     ============================================================ */

  async function fn(name, body) {
    const h = {
      "Content-Type": "application/json"
    };

    const t = await client.auth.token();

    if (t) {
      h.Authorization = "Bearer " + t;
    }

    const res = await fetch(
      FN + name,
      {
        method: "POST",
        headers: h,
        body: JSON.stringify(body || {})
      }
    );

    const text = await res.text();

    let data = null;

    try {
      data = text
        ? JSON.parse(text)
        : null;
    } catch (e) {
      data = {
        error: text
      };
    }

    if (!res.ok) {
      throw new Error(
        (data && data.error) ||
        (
          "The server refused the request (" +
          res.status +
          ")"
        )
      );
    }

    return data;
  }

  const emailOf = (username) =>
    String(username || "")
      .trim()
      .toLowerCase() +
    "@" +
    (
      CFG.AUTH_EMAIL_DOMAIN ||
      "rooh.local"
    );

  Rooh.accounts = {
    emailOf: emailOf,

    create(opts) {
      const u = strip(
        opts.user || {}
      );

      return fn(
        "admin-create-user",
        {
          user: u,
          password: opts.password || null,
          email: emailOf(u.username),
          quiet: !!opts.quiet
        }
      );
    },

    resetPassword(
      roohId,
      password
    ) {
      return fn(
        "admin-reset-password",
        {
          roohId: roohId,
          password: password,
          mustChange: true
        }
      );
    },

    setPassword(
      roohId,
      password
    ) {
      return fn(
        "admin-reset-password",
        {
          roohId: roohId,
          password: password,
          mustChange: false
        }
      );
    },

    health() {
      return fn(
        "health",
        {}
      );
    }
  };

  /* ============================================================
     authentication — Supabase Auth, same login screen
     ============================================================ */

  const auth = Rooh.auth;
  const users = Rooh.users;

  async function sessionFromProfile() {
    const list = await client.rpc(
      "rooh_whoami",
      {}
    );

    const me =
      Array.isArray(list)
        ? list[0]
        : list;

    if (!me || !me.id) {
      throw new Error(
        "This login has no Rooh profile yet. Ask the Administrator."
      );
    }

    const s = {
      id: me.id,
      name: me.name,
      username: me.username,
      role: me.role,
      at: Date.now()
    };

    store.setSession(s);

    return s;
  }

  auth.signIn = async function (
    username,
    password
  ) {
    const un =
      String(username || "")
        .trim()
        .toLowerCase();

    const pw =
      String(
        password == null
          ? ""
          : password
      ).replace(
        /^\s+|\s+$/g,
        ""
      );

    if (!un || !pw) {
      throw new Error(
        "Enter your username and password."
      );
    }

    try {
      await client.auth.signIn(
        emailOf(un),
        pw
      );
    } catch (e) {
      if (e.offline) {
        throw e;
      }

      throw new Error(
        "Incorrect username or password. Contact the Administrator to reset it."
      );
    }

    const s =
      await sessionFromProfile();

    await hydrate();

    const u =
      users.byId(s.id);

    if (
      u &&
      u.active === false
    ) {
      await auth.signOut();

      throw new Error(
        "This account is disabled. Please contact the Administrator."
      );
    }

    startTimer();

    try {
      Rooh.audit.log(
        s.name,
        "Signed in as " +
        auth.roleById(s.role).label
      );
    } catch (e) {}

    return s;
  };

  auth.signInPublic =
    function () {
      store.setSession({
        id: null,
        name: "Guest",
        username: "public",
        role: "public",
        at: Date.now()
      });

      return hydratePublic()
        .then(
          () => store.getSession()
        )
        .catch(
          () => store.getSession()
        );
    };

  auth.signOut =
    function () {
      const u =
        auth.user();

      if (u) {
        try {
          Rooh.audit.log(
            u.name,
            "Signed out"
          );
        } catch (e) {}
      }

      store.setSession(null);

      hydrated = false;

      client.auth.forget();

      try {
        client.auth.signOut();
      } catch (e) {}
    };

  auth.changeOwnPassword =
    async function (
      current,
      next
    ) {
      const u =
        auth.user();

      if (!u) {
        throw new Error(
          "Not signed in."
        );
      }

      const n =
        String(next || "")
          .trim();

      if (n.length < 6) {
        throw new Error(
          "Choose at least 6 characters."
        );
      }

      if (
        n ===
        String(current || "")
          .trim()
      ) {
        throw new Error(
          "Please choose a different password."
        );
      }

      try {
        await client.auth.signIn(
          emailOf(u.username),
          String(current || "")
            .trim()
        );
      } catch (e) {
        throw new Error(
          "Your current password is not correct."
        );
      }

      await client.auth.updatePassword(n);

      users.update(
        u.id,
        {
          mustChangePassword: false,
          passwordChangedAt: Date.now()
        }
      );

      try {
        Rooh.audit.log(
          u.name,
          "Changed own password"
        );
      } catch (e) {}

      return true;
    };

  /* passwords never touch the database again */

  const origAdd =
    users.add;

  users.add =
    function (u) {
      const password =
        u.password ||
        (
          Rooh.config &&
          Rooh.config.DEFAULT_PASSWORD
        ) ||
        "Rooh@2026";

      const rec =
        origAdd(
          Object.assign(
            {},
            u,
            {
              password: password
            }
          )
        );

      if (store.silentUpsert) {
        store.silentUpsert(
          "users",
          strip(rec)
        );
      }

      Rooh.accounts
        .create({
          user: rec,
          password: password
        })
        .then(
          () => {
            try {
              Rooh.ui.toast(
                "Account created on the server",
                "ok"
              );
            } catch (e) {}
          }
        )
        .catch(
          (err) =>
            toast(
              "The account was not created on the server: " +
              err.message
            )
        );

      return rec;
    };

  users.resetPassword =
    function (
      id,
      pw
    ) {
      const password =
        pw ||
        (
          Rooh.config &&
          Rooh.config.DEFAULT_PASSWORD
        ) ||
        "Rooh@2026";

      const rec =
        users.update(
          id,
          {
            mustChangePassword: true,
            passwordResetAt: Date.now()
          }
        );

      Rooh.accounts
        .resetPassword(
          id,
          password
        )
        .catch(
          (err) =>
            toast(
              "The password was not reset on the server: " +
              err.message
            )
        );

      return rec;
    };

  users.changePassword =
    function (
      id,
      pw
    ) {
      const rec =
        users.update(
          id,
          {
            mustChangePassword: false,
            passwordChangedAt: Date.now()
          }
        );

      Rooh.accounts
        .setPassword(
          id,
          pw
        )
        .catch(
          (err) =>
            toast(
              "The password was not changed on the server: " +
              err.message
            )
        );

      return rec;
    };

  /* ============================================================
     e-mail notifications (Resend) — in-app first, e-mail if asked
     ============================================================ */

  if (
    Rooh.notifs &&
    Rooh.notifs.send
  ) {
    const origSend =
      Rooh.notifs.send;

    Rooh.notifs.send =
      function (opts) {
        const out =
          origSend.call(
            Rooh.notifs,
            opts
          );

        try {
          const wantsMail =
            opts &&
            (
              opts.via === "email" ||
              opts.via === "both" ||
              opts.email === true
            );

          if (
            wantsMail &&
            !(opts && opts.anon) &&
            Rooh.mail &&
            Rooh.mail.enabled()
          ) {
            Rooh.mail
              .notify(
                opts.recipients || [],
                opts.title || "Rooh",
                opts.message || ""
              )
              .then(
                (r) => {
                  if (r && r.sent) {
                    try {
                      Rooh.ui.toast(
                        "E-mail sent to " +
                        r.sent +
                        " member" +
                        (
                          r.sent === 1
                            ? ""
                            : "s"
                        ),
                        "ok"
                      );
                    } catch (e) {}
                  }
                }
              )
              .catch(
                (err) =>
                  toast(
                    "E-mail could not be sent: " +
                    err.message
                  )
              );
          }
        } catch (e) {}

        return out;
      };
  }

  /* ============================================================
     boot
     ============================================================ */

  let starting = null;

  function start() {
    if (starting) {
      return starting;
    }

    starting =
      (async function () {

        store.attach(sink);

        const s =
          store.getSession();

        if (
          s &&
          s.role === "public"
        ) {
          try {
            await hydratePublic();
          } catch (e) {}

          Rooh.backend.ready = true;

          return;
        }

        /*
          No Supabase Auth session means there is nothing to restore.
          Open the normal sign-in page immediately.

          IMPORTANT:
          We intentionally do NOT call client.auth.user() here.

          The old /auth/v1/user request was causing the
          session_not_found problem in this project.

          Instead, if an Auth session exists, rooh_whoami is used
          to validate the session and recover the Rooh profile.
        */

        if (!client.auth.hasSession()) {
          store.setSession(null);

          Rooh.backend.ready = true;

          return;
        }

        try {

          /*
            Restore the Rooh application session directly from the
            existing Supabase-authenticated database session.

            This avoids the problematic /auth/v1/user request.
          */

          await sessionFromProfile();

          /*
            Load all Rooh data only after the profile is known.
          */

          await hydrate();

          startTimer();

          drain();

        } catch (e) {

          /*
            If the access token is no longer usable, clear it and
            return to the normal sign-in screen.
          */

          client.auth.forget();

          store.setSession(null);

          toast(
            "Rooh could not restore your session, so it opened the sign-in screen. (" +
            e.message +
            ")"
          );
        }

        Rooh.backend.ready = true;
      })();

    return starting;
  }

  Rooh.backend = {
    mode: "supabase",

    ready: false,

    start: start,

    pull: pull,

    flush: drain,

    hydrate: hydrate,

    table: TABLE,

    media: MEDIA,

    columns: COLS,

    fn: fn,

    client: client,

    status() {
      return {
        mode: "supabase",
        queued: queue.length,
        lastSync: lastSync,
        signedIn: client.auth.hasSession(),
        hydrated: hydrated,
        publicMode: publicMode
      };
    },

    /*
      Used by the migration screen.
    */
    async verify() {
      return client.rpc(
        "rooh_verify",
        {}
      );
    }
  };

})();