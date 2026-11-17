/* ============================================================
   Rooh — Migration & Backend console
   ------------------------------------------------------------
   A one-time, repeatable, non-destructive move of the data that
   is already inside this browser into Supabase and Cloudflare R2.

   RULES THIS FILE OBEYS
     • it never writes to, clears or resets the local data;
       the original rooh_v2:* keys and the rooh_mirror:v1 backup
       are only ever READ;

     • every record keeps its existing id, so relationships stay
       intact;

     • normal records use upsert, so running the migration again
       does not create duplicate records;

     • audit records are handled separately through the
       rooh_migrate_audit Supabase RPC because the audit table
       is INSERT-ONLY and must not be rewritten;

     • it is only reachable by an Administrator (roles.manage);

     • each stage reports success and failure per collection;

     • it finishes with a verification summary you can read.

   Open it at Admin Console -> Backend, or #/migrate
   ============================================================ */

(function () {
  "use strict";

  const { ui, auth, audit } = Rooh;
  const CFG = window.ROOH_CONFIG || {};
  const CHUNK = 200;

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

  /*
    Users first because everything else can refer to them.
  */
  const ORDER = [
    "users",
    "settings",
    "vehicles",
    "albums",
    "ttgroups",
    "duties",
    "notices",
    "events",
    "photos",
    "prayers",
    "library",
    "notes",
    "docs",
    "bookings",
    "chronicle",
    "confslots",
    "confbook",
    "confreq",
    "classgrid",
    "ttweekly",
    "ttspecial",
    "ttmods",
    "notifs",
    "audit"
  ];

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
      "photo",
      "logo",
      "brandLogo",
      "cover"
    ]
  };

  let client = null;
  let runId = null;
  let lines = [];
  let busy = false;


  /* ============================================================
     THE UNTOUCHED LOCAL DATA
     ============================================================ */

  function legacy() {

    if (Rooh.store.legacy) {
      return Rooh.store.legacy.snapshot();
    }

    const out = {};

    Object.keys(TABLE).forEach(function (c) {

      let v = [];

      try {
        v = JSON.parse(
          localStorage.getItem(
            "rooh_v2:" + c
          ) || "[]"
        );
      } catch (e) {
        v = [];
      }

      out[c] =
        Array.isArray(v)
          ? v
          : [];
    });

    return out;
  }


  function mediaScan(db) {

    const items = [];

    Object.keys(MEDIA).forEach(function (col) {

      (db[col] || []).forEach(function (rec) {

        MEDIA[col].forEach(function (f) {

          const v = rec[f];

          if (
            typeof v === "string" &&
            v.slice(0, 5) === "data:"
          ) {

            items.push({
              col: col,
              id: rec.id,
              field: f,
              bytes: Math.round(
                v.length * 0.75
              ),
              rec: rec
            });
          }
        });


        if (col === "settings") {

          Object.keys(rec).forEach(function (k) {

            if (
              MEDIA.settings.indexOf(k) >= 0
            ) {
              return;
            }

            const v = rec[k];

            if (
              typeof v === "string" &&
              v.slice(0, 5) === "data:" &&
              v.length > 2048
            ) {

              items.push({
                col: col,
                id: rec.id,
                field: k,
                bytes: Math.round(
                  v.length * 0.75
                ),
                rec: rec
              });
            }
          });
        }
      });
    });

    return items;
  }


  const mb = function (n) {
    return (
      (n / 1048576).toFixed(2) +
      " MB"
    );
  };


  /* ============================================================
     LOG
     ============================================================ */

  function log(msg, tone) {

    lines.unshift({
      msg: msg,
      tone: tone || "",
      at: new Date()
    });

    const host =
      document.getElementById(
        "mgLog"
      );

    if (!host) {
      return;
    }

    host.innerHTML =
      lines
        .slice(0, 200)
        .map(function (l) {

          return (
            '<div class="audit-row">' +
              '<div class="row-between">' +

                '<b style="color:' +
                  (
                    l.tone === "err"
                      ? "var(--rose)"
                      : l.tone === "ok"
                        ? "var(--sage)"
                        : "var(--cream)"
                  ) +
                '">' +

                  ui.esc(l.msg) +

                '</b>' +

                '<span class="when">' +
                  l.at.toLocaleTimeString() +
                '</span>' +

              '</div>' +
            '</div>'
          );
        })
        .join("");
  }


  async function record(
    collection,
    attempted,
    written,
    ok,
    error
  ) {

    try {

      await client
        .from("migrations_log")
        .upsert(
          [{
            id:
              runId +
              ":" +
              collection,

            run_id:
              runId,

            collection:
              collection,

            attempted:
              attempted,

            written:
              written,

            ok:
              !!ok,

            error:
              error || null,

            run_by:
              (auth.user() || {}).name ||
              "Administrator"
          }],
          "id"
        );

    } catch (e) {

      /*
        Migration logging is only a convenience.
        It must never block the real migration.
      */
    }
  }


  /* ============================================================
     CONNECTION
     ============================================================ */

  function connect() {

    if (client) {
      return client;
    }

    if (Rooh.remote) {
      client = Rooh.remote;
      return client;
    }

    if (
      !CFG.SUPABASE_URL ||
      !CFG.SUPABASE_PUBLISHABLE_KEY
    ) {

      throw new Error(
        "Fill SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in config.js first."
      );
    }

    client =
      window.SupaLite.create(
        CFG.SUPABASE_URL,
        CFG.SUPABASE_PUBLISHABLE_KEY
      );

    /*
      The migration runs while BACKEND is still local.
      Give Rooh.remote this connection so R2 uploads can
      authenticate as well.
    */

    if (!Rooh.remote) {
      Rooh.remote = client;
    }

    return client;
  }


  const emailOf = function (username) {

    return (
      String(username || "")
        .trim()
        .toLowerCase() +
      "@" +
      (
        CFG.AUTH_EMAIL_DOMAIN ||
        "rooh.local"
      )
    );
  };


  async function fn(
    name,
    body,
    token
  ) {

    const h = {
      "Content-Type":
        "application/json"
    };

    const t =
      token ||
      (
        client &&
        client.auth.hasSession()
          ? await client.auth.token()
          : null
      );

    if (t) {
      h.Authorization =
        "Bearer " + t;
    }

    const res =
      await fetch(
        "/.netlify/functions/" +
        name,
        {
          method:
            "POST",

          headers:
            h,

          body:
            JSON.stringify(
              body || {}
            )
        }
      );

    const text =
      await res.text();

    let data = null;

    try {

      data =
        text
          ? JSON.parse(text)
          : null;

    } catch (e) {

      data = {
        error: text
      };
    }

    if (!res.ok) {

      throw new Error(
        (
          data &&
          data.error
        ) ||
        (
          "The server refused the request (" +
          res.status +
          ")"
        )
      );
    }

    return data;
  }


  /* ============================================================
     STAGE 0 — SNAPSHOT
     ============================================================ */

  function downloadSnapshot() {

    const db =
      legacy();

    db._app =
      "Rooh";

    db._at =
      Date.now();

    db._kind =
      "pre-migration snapshot";

    const name =
      "rooh-snapshot-" +
      new Date()
        .toISOString()
        .slice(0, 19)
        .replace(/[:T]/g, "-") +
      ".json";

    ui.download(
      name,
      JSON.stringify(db),
      "application/json;charset=utf-8"
    );

    log(
      "Snapshot downloaded: " +
      name,
      "ok"
    );
  }


  /* ============================================================
     STAGE 1 — ACCOUNTS
     ============================================================ */

  async function migrateAccounts(
    keepPasswords
  ) {

    const db =
      legacy();

    const list =
      (db.users || [])
        .filter(function (u) {
          return (
            u &&
            u.id &&
            u.username
          );
        });

    log(
      "Accounts: " +
      list.length +
      " to create or repair…"
    );

    let ok = 0;
    let failed = 0;

    for (
      let i = 0;
      i < list.length;
      i++
    ) {

      const u =
        list[i];

      try {

        await fn(
          "admin-create-user",
          {
            user:
              u,

            email:
              emailOf(
                u.username
              ),

            password:
              keepPasswords
                ? (
                    u.password ||
                    null
                  )
                : null,

            quiet:
              true
          }
        );

        ok++;

      } catch (e) {

        failed++;

        log(
          "Account failed — " +
          u.username +
          ": " +
          e.message,
          "err"
        );
      }

      if (
        i % 10 === 0
      ) {

        log(
          "Accounts: " +
          (i + 1) +
          " / " +
          list.length
        );
      }
    }

    await record(
      "users",
      list.length,
      ok,
      failed === 0,
      failed
        ? failed +
          " account(s) failed"
        : null
    );

    log(
      "Accounts finished: " +
      ok +
      " ready, " +
      failed +
      " failed",
      failed
        ? "err"
        : "ok"
    );

    return {
      ok: ok,
      failed: failed,
      total: list.length
    };
  }


  /* ============================================================
     STAGE 2 — EVERY OTHER COLLECTION
     ============================================================ */

  async function migrateRecords() {

    const db =
      legacy();

    const report = [];

    for (
      let c = 0;
      c < ORDER.length;
      c++
    ) {

      const col =
        ORDER[c];

      /*
        Users are handled by Stage 1.
      */

      if (
        col === "users"
      ) {
        continue;
      }

      const rows =
        (db[col] || [])
          .filter(function (r) {
            return (
              r &&
              r.id
            );
          });

      if (
        !rows.length
      ) {

        report.push({
          col: col,
          total: 0,
          written: 0,
          ok: true
        });

        continue;
      }

      let written = 0;
      let error = null;

      for (
        let i = 0;
        i < rows.length;
        i += CHUNK
      ) {

        const slice =
          rows
            .slice(
              i,
              i + CHUNK
            )
            .map(function (r) {

              return {
                id:
                  r.id,

                doc:
                  r
              };
            });

        try {

          /*
           * ====================================================
           * AUDIT
           * ====================================================
           *
           * The audit table intentionally has no UPDATE policy.
           *
           * Do NOT use:
           *
           *   client.from("audit").upsert(...)
           *
           * because an upsert can require UPDATE permission when
           * an ID already exists.
           *
           * Do NOT use:
           *
           *   .select().in()
           *
           * because the application's SupaLite client does not
           * implement the normal Supabase query-builder API.
           *
           * Instead, use the SECURITY DEFINER RPC created in
           * Supabase:
           *
           *   rooh_migrate_audit(jsonb)
           *
           * That function inserts new audit rows and ignores
           * existing IDs.
           */

          if (
            col === "audit"
          ) {

            const result =
              await client.rpc(
                "rooh_migrate_audit",
                {
                  p_rows:
                    slice
                }
              );

            const count =
              Number(
                result || 0
              );

            written +=
              count;

          } else {

            /*
             * ==================================================
             * NORMAL COLLECTIONS
             * ==================================================
             *
             * Keep the existing upsert behaviour for every
             * collection other than audit.
             */

            await client
              .from(
                TABLE[col]
              )
              .upsert(
                slice,
                "id"
              );

            written +=
              slice.length;
          }

        } catch (e) {

          error =
            e && e.message
              ? e.message
              : String(e);

          log(
            col +
            " chunk failed: " +
            error,
            "err"
          );

          break;
        }
      }

      await record(
        col,
        rows.length,
        written,
        !error,
        error
      );

      report.push({
        col:
          col,

        total:
          rows.length,

        written:
          written,

        ok:
          !error,

        error:
          error
      });

      log(
        col +
        ": " +
        written +
        " / " +
        rows.length +
        (
          error
            ? " — " +
              error
            : ""
        ),
        error
          ? "err"
          : "ok"
      );
    }

    return report;
  }


  /* ============================================================
     STAGE 3 — FILES INTO CLOUDFLARE R2
     ============================================================ */

  async function migrateMedia(
    onProgress
  ) {

    const db =
      legacy();

    const items =
      mediaScan(db);

    log(
      "Files: " +
      items.length +
      " to move (" +
      mb(
        items.reduce(
          function (s, i) {
            return s + i.bytes;
          },
          0
        )
      ) +
      ")"
    );

    let done = 0;
    let failed = 0;

    const byRecord = {};

    for (
      let i = 0;
      i < items.length;
      i++
    ) {

      const it =
        items[i];

      const key =
        it.col +
        "|" +
        it.id;

      try {

        const up =
          await Rooh.files.upload(
            it.rec[it.field],
            {
              folder:
                Rooh.files.folderFor(
                  it.col,
                  it.rec
                ),

              name:
                it.field
            }
          );

        byRecord[key] =
          byRecord[key] ||
          Object.assign(
            {},
            it.rec
          );

        byRecord[key][
          it.field
        ] =
          up.url;

        byRecord[key][
          it.field + "Key"
        ] =
          up.key;

        byRecord[key][
          it.field + "Bytes"
        ] =
          up.bytes;

        byRecord[key][
          it.field + "Mime"
        ] =
          up.mime;

        done++;

      } catch (e) {

        failed++;

        log(
          "File failed (" +
          it.col +
          " " +
          it.id +
          "." +
          it.field +
          "): " +
          e.message,
          "err"
        );
      }

      if (
        onProgress
      ) {

        onProgress(
          i + 1,
          items.length
        );
      }

      if (
        (i + 1) % 10 === 0
      ) {

        log(
          "Files: " +
          (i + 1) +
          " / " +
          items.length
        );
      }
    }

    /*
      Save the R2 addresses to the remote records.
      Never write them back to localStorage.
    */

    const keys =
      Object.keys(
        byRecord
      );

    for (
      let k = 0;
      k < keys.length;
      k++
    ) {

      const parts =
        keys[k].split("|");

      const col =
        parts[0];

      const id =
        parts[1];

      const doc =
        byRecord[
          keys[k]
        ];

      delete doc.password;

      try {

        if (
          col === "users"
        ) {

          await client
            .from("profiles")
            .patch(
              {
                id:
                  "eq." + id
              },
              {
                doc:
                  doc
              }
            );

        } else {

          await client
            .from(
              TABLE[col]
            )
            .upsert(
              [{
                id:
                  id,

                doc:
                  doc
              }],
              "id"
            );
        }

      } catch (e) {

        log(
          "Could not save the new file address for " +
          col +
          " " +
          id +
          ": " +
          e.message,
          "err"
        );
      }
    }

    await record(
      "__files",
      items.length,
      done,
      failed === 0,
      failed
        ? failed +
          " file(s) failed"
        : null
    );

    log(
      "Files finished: " +
      done +
      " stored, " +
      failed +
      " failed",
      failed
        ? "err"
        : "ok"
    );

    return {
      total:
        items.length,

      done:
        done,

      failed:
        failed
    };
  }


  /* ============================================================
     STAGE 4 — VERIFICATION
     ============================================================ */

  async function verify() {

    const db =
      legacy();

    const remote =
      await client.rpc(
        "rooh_verify",
        {}
      );

    const rows =
      ORDER.map(function (col) {

        const local =
          (db[col] || [])
            .length;

        const server =
          remote &&
          remote.counts
            ? Number(
                remote.counts[col] ||
                0
              )
            : null;

        return {
          col:
            col,

          local:
            local,

          server:
            server,

          ok:
            server !== null &&
            server >= local
        };
      });

    const bad =
      rows.filter(function (r) {

        return (
          !r.ok &&
          r.local > 0
        );
      });

    log(
      "Verification: " +
      (
        rows.length -
        bad.length
      ) +
      " of " +
      rows.length +
      " collections match",
      bad.length
        ? "err"
        : "ok"
    );

    return {
      rows:
        rows,

      links:
        (
          remote &&
          remote.links
        ) ||
        {},

      ok:
        !bad.length
    };
  }


  /* ============================================================
     THE SCREEN
     ============================================================ */

  function panel(host) {

    if (
      !auth.can(
        "roles.manage"
      )
    ) {

      host.innerHTML =
        ui.empty(
          "🔒",
          "The Backend console belongs to the Administrator."
        );

      return;
    }

    runId =
      runId ||
      (
        Date.now().toString(36) +
        "-" +
        Math.random()
          .toString(36)
          .slice(2, 6)
      );

    const db =
      legacy();

    const media =
      mediaScan(db);

    const mode =
      CFG.BACKEND === "supabase"
        ? "Supabase"
        : "On this device (localStorage)";

    const st =
      (
        Rooh.backend &&
        Rooh.backend.status
      )
        ? Rooh.backend.status()
        : {
            queued: 0
          };

    const configured =
      !!(
        CFG.SUPABASE_URL &&
        CFG.SUPABASE_PUBLISHABLE_KEY
      );

    const signedIn =
      !!(
        Rooh.remote &&
        Rooh.remote.auth.hasSession()
      ) ||
      !!(
        client &&
        client.auth.hasSession()
      );

    host.innerHTML =

      '<div class="glass card" data-reveal>' +

        '<div class="kicker">' +
          'Where Rooh keeps its data right now' +
        '</div>' +

        '<div class="row-between mt-8">' +

          '<b style="font-size:18px">' +
            mode +
          '</b>' +

          '<span class="pill sm ' +
            (
              CFG.BACKEND === "supabase"
                ? "green"
                : "amber"
            ) +
          '">' +

            ui.esc(
              CFG.BACKEND ||
              "local"
            ) +

          '</span>' +

        '</div>' +

        '<p class="hint mt-8">' +

          'Supabase URL: <b>' +
            (
              configured
                ? ui.esc(
                    CFG.SUPABASE_URL
                  )
                : "not set in config.js"
            ) +
          '</b><br>' +

          'Files (R2): <b>' +
            (
              CFG.R2_PUBLIC_URL
                ? ui.esc(
                    CFG.R2_PUBLIC_URL
                  )
                : "not set"
            ) +
          '</b><br>' +

          'E-mail (Resend): <b>' +
            (
              CFG.EMAIL_ENABLED
                ? "on"
                : "off"
            ) +
          '</b>' +

          (
            st.queued
              ? '<br>Waiting to be saved to the server: <b>' +
                st.queued +
                '</b>'
              : ""
          ) +

        '</p>' +

      '</div>' +


      '<div class="glass card mt-14" data-reveal>' +

        '<div class="kicker">' +
          'What is on this device' +
        '</div>' +

        '<div class="table-wrapper mt-8">' +

          '<table class="tbl">' +

            '<tr>' +
              '<th>Collection</th>' +
              '<th>Records</th>' +
            '</tr>' +

            '<tbody>' +

              ORDER
                .map(function (c) {

                  return (
                    '<tr>' +
                      '<td>' +
                        c +
                      '</td>' +
                      '<td><b>' +
                        (
                          db[c] || []
                        ).length +
                      '</b></td>' +
                    '</tr>'
                  );
                })
                .join("") +

              '<tr>' +

                '<td>' +
                  '<b>Files stored inside the browser</b>' +
                '</td>' +

                '<td><b>' +
                  media.length +
                '</b> · ' +

                  mb(
                    media.reduce(
                      function (s, i) {
                        return s + i.bytes;
                      },
                      0
                    )
                  ) +

                '</td>' +

              '</tr>' +

            '</tbody>' +

          '</table>' +

        '</div>' +

        '<button class="btn btn-ghost btn-block mt-14" id="mgSnap">' +
          '⬇ Download a snapshot of this data (do this first)' +
        '</button>' +

      '</div>' +


      (
        CFG.BACKEND === "supabase"
          ? ""

          :

          '<div class="glass card mt-14" data-reveal>' +

            '<div class="kicker">' +
              'Step 1 · The Administrator account on the server' +
            '</div>' +

            '<p class="hint mt-8">' +
              'The very first account has to be created with the migration secret you put in Netlify (MIGRATION_SECRET). After that everything is done with your normal Rooh login.' +
            '</p>' +

            '<div class="stack mt-8">' +

              '<div class="field">' +
                '<label class="lbl">Migration secret</label>' +
                '<input class="input" id="mgSecret" type="password" placeholder="from Netlify environment variables">' +
              '</div>' +

              '<div class="field">' +
                '<label class="lbl">Administrator username</label>' +
                '<input class="input" id="mgAdminU" value="' +
                  ui.esc(
                    (
                      (auth.user() || {})
                        .username
                    ) ||
                    "admin"
                  ) +
                '" autocapitalize="none">' +
              '</div>' +

              '<div class="field">' +
                '<label class="lbl">Password for the server login</label>' +
                '<input class="input" id="mgAdminP" type="password" placeholder="use your current Rooh password">' +
              '</div>' +

              '<button class="btn btn-primary btn-block" id="mgBoot">' +
                'Create the Administrator on the server' +
              '</button>' +

            '</div>' +

          '</div>'
      ) +


      '<div class="glass card mt-14" data-reveal>' +

        '<div class="kicker">' +
          'Step 2 · Sign in to the server' +
        '</div>' +

        '<p class="hint mt-8">' +
          (
            signedIn
              ? "You are signed in to Supabase."
              : "Needed before anything can be written."
          ) +
        '</p>' +

        '<div class="stack mt-8">' +

          '<div class="field">' +
            '<label class="lbl">Username</label>' +
            '<input class="input" id="mgU" value="' +
              ui.esc(
                (
                  (auth.user() || {})
                    .username
                ) ||
                ""
              ) +
            '" autocapitalize="none">' +
          '</div>' +

          '<div class="field">' +
            '<label class="lbl">Password</label>' +
            '<input class="input" id="mgP" type="password">' +
          '</div>' +

          '<button class="btn btn-block" id="mgLogin">' +
            'Sign in to Supabase' +
          '</button>' +

        '</div>' +

      '</div>' +


      '<div class="glass card mt-14" data-reveal>' +

        '<div class="kicker">' +
          'Step 3 · Move the data (safe to run more than once)' +
        '</div>' +

        '<label class="row-between mt-8" style="cursor:pointer">' +

          '<span>' +
            'Keep everybody\'s current password' +
          '</span>' +

          '<input type="checkbox" id="mgKeepPw" checked>' +

        '</label>' +

        '<div class="stack mt-8">' +

          '<button class="btn btn-block" id="mgAcc">' +
            '① Accounts &amp; profiles → Supabase' +
          '</button>' +

          '<button class="btn btn-block" id="mgRec">' +
            '② All other records → Supabase' +
          '</button>' +

          '<button class="btn btn-block" id="mgMed">' +
            '③ Photos, PDFs &amp; files → Cloudflare R2' +
          '</button>' +

          '<button class="btn btn-primary btn-block" id="mgAll">' +
            '▶ Run ①②③ one after the other' +
          '</button>' +

        '</div>' +

      '</div>' +


      '<div class="glass card mt-14" data-reveal>' +

        '<div class="kicker">' +
          'Step 4 · Check that everything arrived' +
        '</div>' +

        '<div class="stack mt-8">' +

          '<button class="btn btn-block" id="mgVer">' +
            'Verify record counts &amp; relationships' +
          '</button>' +

          '<button class="btn btn-ghost btn-block" id="mgHealth">' +
            'Check the server settings (Supabase · R2 · Resend)' +
          '</button>' +

          (
            CFG.EMAIL_ENABLED
              ? '<button class="btn btn-ghost btn-block" id="mgMail">' +
                  'Send myself a test e-mail' +
                '</button>'
              : ""
          ) +

        '</div>' +

        '<div id="mgVerOut" class="mt-14"></div>' +

      '</div>' +


      '<div class="glass card mt-14" data-reveal>' +

        '<div class="kicker">' +
          'Step 5 · Make Supabase the normal backend' +
        '</div>' +

        '<p class="hint mt-8">' +
          'Only after Step 4 is clean: open <b>config.js</b>, change <b>BACKEND: "local"</b> to <b>BACKEND: "supabase"</b> and deploy. Nothing is deleted from this device — putting the word back to "local" is a complete rollback.' +
        '</p>' +

      '</div>' +


      '<div class="glass card mt-14" data-reveal>' +

        '<div class="kicker">' +
          'Progress' +
        '</div>' +

        '<div id="mgLog" class="stack mt-8"></div>' +

      '</div>';


    const $ =
      function (id) {
        return document.getElementById(id);
      };


    const guard =
      function (fn2) {

        return async function () {

          if (busy) {

            ui.toast(
              "One step is already running.",
              "err"
            );

            return;
          }

          busy = true;

          try {

            await fn2();

          } catch (e) {

            log(
              e.message,
              "err"
            );

            ui.toast(
              e.message,
              "err"
            );
          }

          busy = false;
        };
      };


    $("mgSnap")
      .addEventListener(
        "click",
        downloadSnapshot
      );


    if (
      $("mgBoot")
    ) {

      $("mgBoot")
        .addEventListener(
          "click",

          guard(
            async function () {

              connect();

              const secret =
                $("mgSecret")
                  .value
                  .trim();

              const un =
                $("mgAdminU")
                  .value
                  .trim()
                  .toLowerCase();

              const pw =
                $("mgAdminP")
                  .value;

              if (
                !secret ||
                !un ||
                !pw
              ) {

                throw new Error(
                  "Fill the secret, the username and a password."
                );
              }

              const me =
                (
                  legacy().users ||
                  []
                ).find(
                  function (u) {

                    return (
                      (
                        u.username ||
                        ""
                      ).toLowerCase() ===
                      un
                    );
                  }
                );

              if (!me) {

                throw new Error(
                  "No local account with that username."
                );
              }

              await fn(
                "admin-create-user",
                {
                  user:
                    me,

                  email:
                    emailOf(un),

                  password:
                    pw,

                  bootstrap:
                    true,

                  secret:
                    secret
                }
              );

              log(
                "Administrator created on the server: " +
                un,
                "ok"
              );

              ui.toast(
                "Administrator created — now sign in below",
                "ok"
              );
            }
          )
        );
    }


    $("mgLogin")
      .addEventListener(
        "click",

        guard(
          async function () {

            connect();

            const un =
              $("mgU")
                .value
                .trim()
                .toLowerCase();

            const pw =
              $("mgP")
                .value;

            if (
              !un ||
              !pw
            ) {

              throw new Error(
                "Enter the username and password."
              );
            }

            await client.auth.signIn(
              emailOf(un),
              pw
            );

            const who =
              await client.rpc(
                "rooh_whoami",
                {}
              );

            const w =
              Array.isArray(who)
                ? who[0]
                : who;

            log(
              "Signed in to Supabase as " +
              (
                (w && w.name) ||
                un
              ) +
              " (" +
              (
                (w && w.role) ||
                "?"
              ) +
              ")",
              "ok"
            );

            ui.toast(
              "Signed in to Supabase",
              "ok"
            );

            Rooh.route();
          }
        )
      );


    const needSession =
      function () {

        connect();

        if (
          !client.auth.hasSession()
        ) {

          throw new Error(
            "Sign in to Supabase first (Step 2)."
          );
        }
      };


    $("mgAcc")
      .addEventListener(
        "click",

        guard(
          async function () {

            needSession();

            await migrateAccounts(
              $("mgKeepPw").checked
            );
          }
        )
      );


    $("mgRec")
      .addEventListener(
        "click",

        guard(
          async function () {

            needSession();

            await migrateRecords();
          }
        )
      );


    $("mgMed")
      .addEventListener(
        "click",

        guard(
          async function () {

            needSession();

            await migrateMedia();
          }
        )
      );


    $("mgAll")
      .addEventListener(
        "click",

        guard(
          async function () {

            needSession();

            log(
              "Full migration started (run " +
              runId +
              ")"
            );

            await migrateAccounts(
              $("mgKeepPw").checked
            );

            await migrateRecords();

            await migrateMedia();

            const v =
              await verify();

            showVerify(v);

            try {

              audit.log(
                (
                  auth.user() || {}
                ).name ||
                "Administrator",

                "Ran the Supabase migration"
              );

            } catch (e) {}
          }
        )
      );


    $("mgVer")
      .addEventListener(
        "click",

        guard(
          async function () {

            needSession();

            showVerify(
              await verify()
            );
          }
        )
      );


    $("mgHealth")
      .addEventListener(
        "click",

        guard(
          async function () {

            const h =
              await fn(
                "health",
                {}
              );

            $("mgVerOut").innerHTML =

              '<div class="glass card">' +

                '<div class="kicker">' +
                  'Server settings' +
                '</div>' +

                '<div class="stack mt-8">' +

                  Object.keys(
                    h.checks || {}
                  )
                  .map(
                    function (k) {

                      return (

                        '<div class="row-between">' +

                          '<span>' +
                            ui.esc(k) +
                          '</span>' +

                          '<span class="pill sm ' +
                            (
                              h.checks[k]
                                ? "green"
                                : "rose"
                            ) +
                          '">' +

                            (
                              h.checks[k]
                                ? "ready"
                                : "missing"
                            ) +

                          '</span>' +

                        '</div>'
                      );
                    }
                  )
                  .join("") +

                '</div>' +

              '</div>';

            log(
              "Server settings checked",
              "ok"
            );
          }
        )
      );


    if (
      $("mgMail")
    ) {

      $("mgMail")
        .addEventListener(
          "click",

          guard(
            async function () {

              const me =
                auth.user() ||
                {};

              const addr =
                prompt(
                  "Send the test e-mail to which address?",
                  me.email || ""
                );

              if (!addr) {
                return;
              }

              await Rooh.mail.test(
                addr
              );

              log(
                "Test e-mail sent to " +
                addr,
                "ok"
              );

              ui.toast(
                "Test e-mail sent",
                "ok"
              );
            }
          )
        );
    }


    if (
      window.Motion
    ) {

      Motion.mount(
        host
      );
    }
  }


  function showVerify(v) {

    const host =
      document.getElementById(
        "mgVerOut"
      );

    if (!host) {
      return;
    }

    host.innerHTML =

      '<div class="table-wrapper">' +

        '<table class="tbl">' +

          '<tr>' +
            '<th>Collection</th>' +
            '<th>This device</th>' +
            '<th>Supabase</th>' +
            '<th></th>' +
          '</tr>' +

          '<tbody>' +

            v.rows
              .map(
                function (r) {

                  return (

                    '<tr>' +

                      '<td>' +
                        r.col +
                      '</td>' +

                      '<td>' +
                        r.local +
                      '</td>' +

                      '<td>' +
                        (
                          r.server == null
                            ? "—"
                            : r.server
                        ) +
                      '</td>' +

                      '<td>' +

                        (
                          r.local === 0

                            ?

                            '<span class="pill sm">' +
                              'empty' +
                            '</span>'

                            :

                            r.ok

                              ?

                              '<span class="pill sm green">' +
                                'ok' +
                              '</span>'

                              :

                              '<span class="pill sm rose">' +
                                'check' +
                              '</span>'
                        ) +

                      '</td>' +

                    '</tr>'
                  );
                }
              )
              .join("") +

          '</tbody>' +

        '</table>' +

      '</div>' +


      '<div class="glass card mt-14">' +

        '<div class="kicker">' +
          'Relationships' +
        '</div>' +

        '<div class="stack mt-8">' +

          Object.keys(
            v.links || {}
          )
          .map(
            function (k) {

              return (

                '<div class="row-between">' +

                  '<span>' +
                    ui.esc(k) +
                  '</span>' +

                  '<b>' +
                    ui.esc(
                      String(
                        v.links[k]
                      )
                    ) +
                  '</b>' +

                '</div>'
              );
            }
          )
          .join("") +

        '</div>' +

      '</div>' +


      '<p class="hint mt-8">' +

        (
          v.ok

            ?

            "Everything on this device is present on the server."

            :

            "Some collections do not match yet — run the step again; normal upserts never duplicate."
        ) +

      '</p>';
  }


  /* ============================================================
     ADMIN CONSOLE / MIGRATION ROUTE
     ============================================================ */

  Rooh.backendPanel =
    panel;


  Rooh.views.migrate =
    function () {

      if (
        !auth.can(
          "roles.manage"
        )
      ) {

        ui.toast(
          "The Backend console belongs to the Administrator.",
          "err"
        );

        Rooh.nav(
          "#/dashboard"
        );

        return;
      }

      Rooh.live(
        false
      );

      Rooh.render(

        '<section class="hero" data-reveal>' +

          '<div class="hero-lottie" data-lottie="spark" data-lottie-speed="0.7"></div>' +

          '<div class="kicker">' +
            'Backend' +
          '</div>' +

          '<h2>' +
            'Supabase &amp; Cloudflare' +
          '</h2>' +

          '<p class="greet-sub">' +
            'Move this device\'s data to the server, then check it arrived.' +
          '</p>' +

        '</section>' +

        '<div id="mgHost" class="mt-20"></div>'
      );

      panel(
        document.getElementById(
          "mgHost"
        )
      );
    };


  Rooh.migration = {

    legacy:
      legacy,

    mediaScan:
      mediaScan,

    snapshot:
      downloadSnapshot,

    accounts:
      migrateAccounts,

    records:
      migrateRecords,

    media:
      migrateMedia,

    verify:
      verify
  };

})();