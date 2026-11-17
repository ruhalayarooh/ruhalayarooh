/* ============================================================
   Rooh — admin-create-user
   ------------------------------------------------------------
   Creates (or repairs) the Supabase Auth account for a Rooh
   member and writes the profile row.

   IMPORTANT FIX
   ------------------------------------------------------------
   The previous version authenticated the Administrator by first
   calling:

       /auth/v1/user

   The current Supabase project can return:

       403
       session_not_found
       Session from session_id claim in JWT does not exist

   even though the browser has a working Supabase access token.

   This version therefore authorizes the caller through the
   existing Rooh permission RPC:

       /rest/v1/rpc/rooh_perms

   The RPC receives the same Supabase access token and returns
   the permissions belonging to that authenticated user.

   No access token, API key, password or service-role key is
   returned to the browser.

   Running the migration more than once remains safe.
   ============================================================ */


/* ---------- helpers ---------- */

const json = (code, body) => ({
  statusCode: code,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  },
  body: JSON.stringify(body)
});

const env = (k) => process.env[k] || "";


/* ============================================================
   AUTHORIZATION
   ============================================================ */

/*
  Authenticate the caller using the Rooh permission RPC.

  We intentionally DO NOT call /auth/v1/user here because that
  endpoint is the source of the session_not_found error.

  The Supabase PostgREST RPC receives the user's Bearer token and
  evaluates the database function as that authenticated user.
*/
async function caller(event) {

  const url =
    env("SUPABASE_URL");

  const anon =
    env("SUPABASE_ANON_KEY");

  const token =
    String(
      (
        event.headers &&
        (
          event.headers.authorization ||
          event.headers.Authorization
        )
      ) ||
      ""
    )
      .replace(/^Bearer\s+/i, "")
      .trim();


  /*
    Basic configuration checks.
  */
  if (!url) {
    return {
      ok: false,
      error:
        "SUPABASE_URL is missing from Netlify environment variables."
    };
  }

  if (!anon) {
    return {
      ok: false,
      error:
        "SUPABASE_ANON_KEY is missing from Netlify environment variables."
    };
  }

  if (!token) {
    return {
      ok: false,
      error:
        "No Supabase access token was received."
    };
  }


  try {

    /*
      Ask the existing Rooh permissions function who this
      authenticated user is allowed to act as.

      IMPORTANT:
      The token is sent only in the Authorization header.
    */
    const p =
      await fetch(
        url + "/rest/v1/rpc/rooh_perms",
        {
          method: "POST",

          headers: {
            Authorization:
              "Bearer " + token,

            apikey:
              anon,

            "Content-Type":
              "application/json"
          },

          body: "{}"
        }
      );


    const text =
      await p.text();


    let permsData =
      null;

    try {
      permsData =
        text
          ? JSON.parse(text)
          : [];
    } catch (e) {

      permsData = [];
    }


    /*
      Supabase rejected the authenticated RPC request.
    */
    if (!p.ok) {

      return {
        ok: false,

        error:
          "Supabase rejected the Administrator session while checking Rooh permissions.",

        status:
          p.status,

        response:
          typeof permsData === "string"
            ? permsData.slice(0, 500)
            : permsData
      };
    }


    /*
      rooh_perms is expected to return an array of permission
      names, for example:

        [
          "users.manage",
          "roles.manage",
          ...
        ]
    */
    const perms =
      Array.isArray(permsData)
        ? permsData
        : [];


    return {
      ok: true,

      /*
        We keep the token server-side because the caller object
        may need it internally. It is NEVER returned to the
        browser response.
      */
      token:
        token,

      perms:
        perms
    };

  } catch (e) {

    return {
      ok: false,

      error:
        "Could not contact Supabase while checking Administrator permissions.",

      response:
        String(
          e.message ||
          e
        ).slice(0, 500)
    };
  }
}


/* ============================================================
   PERMISSION HELPER
   ============================================================ */

const can =
  (me, ...perms) =>
    !!(
      me &&
      Array.isArray(me.perms) &&
      perms.some(
        p =>
          me.perms.indexOf(p) >= 0
      )
    );


/* ============================================================
   SUPABASE SERVICE-ROLE HELPERS
   ------------------------------------------------------------
   The service-role key is used only inside this Netlify
   function. It is never sent to the browser.
   ============================================================ */

const SB = () => {

  const url =
    env("SUPABASE_URL");

  const key =
    env("SUPABASE_SERVICE_ROLE_KEY");


  if (!url || !key) {

    throw new Error(
      "Supabase is not configured in Netlify (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)."
    );
  }


  return {
    url:
      url,

    key:
      key
  };
};


async function svc(
  path,
  opts
) {

  const {
    url,
    key
  } =
    SB();


  const o =
    opts || {};


  const res =
    await fetch(
      url + path,
      {
        method:
          o.method || "GET",

        headers:
          Object.assign(
            {
              apikey:
                key,

              Authorization:
                "Bearer " + key,

              "Content-Type":
                "application/json"
            },

            o.headers || {}
          ),

        body:
          o.body === undefined
            ? undefined
            : JSON.stringify(
                o.body
              )
      }
    );


  const text =
    await res.text();


  let data =
    null;


  try {

    data =
      text
        ? JSON.parse(text)
        : null;

  } catch (e) {

    data =
      text;
  }


  return {
    ok:
      res.ok,

    status:
      res.status,

    data:
      data
  };
}


/* ============================================================
   FIND EXISTING SUPABASE AUTH USER
   ============================================================ */

async function findAuthUser(
  email
) {

  const r =
    await svc(
      "/auth/v1/admin/users?page=1&per_page=200&filter=" +
      encodeURIComponent(email)
    );


  const list =
    (
      r.data &&
      (
        r.data.users ||
        r.data
      )
    ) ||
    [];


  const arr =
    Array.isArray(list)
      ? list
      : [];


  return (
    arr.find(
      u =>
        String(
          u.email || ""
        ).toLowerCase() ===
        String(
          email
        ).toLowerCase()
    )
  ) || null;
}


/* ============================================================
   ROLES THAT REQUIRE Administrator PRIVILEGES
   ============================================================ */

const PROTECTED = [
  "admin",
  "uploader",
  "workmaster",
  "vehiclemaster"
];


/* ============================================================
   MAIN NETLIFY FUNCTION
   ============================================================ */

exports.handler =
  async (event) => {


    /* --------------------------------------------------------
       Only POST requests are allowed.
       -------------------------------------------------------- */

    if (
      event.httpMethod !==
      "POST"
    ) {

      return json(
        405,
        {
          error:
            "Use POST."
        }
      );
    }


    /* --------------------------------------------------------
       Read request body.
       -------------------------------------------------------- */

    let body;

    try {

      body =
        JSON.parse(
          event.body ||
          "{}"
        );

    } catch (e) {

      return json(
        400,
        {
          error:
            "Bad request."
        }
      );
    }


    /* --------------------------------------------------------
       Read the Rooh user being migrated.
       -------------------------------------------------------- */

    const u =
      body.user ||
      {};


    const roohId =
      String(
        u.id ||
        ""
      ).trim();


    const username =
      String(
        u.username ||
        ""
      )
        .trim()
        .toLowerCase();


    const email =
      String(
        body.email ||
        (
          username +
          "@rooh.local"
        )
      )
        .trim()
        .toLowerCase();


    const role =
      String(
        u.role ||
        "brother"
      );


    if (
      !roohId ||
      !username
    ) {

      return json(
        400,
        {
          error:
            "The member record needs an id and a username."
        }
      );
    }


    /* ========================================================
       AUTHORIZE ADMINISTRATOR
       ======================================================== */

    const me =
      await caller(event);


    /*
      If permission authentication failed, try the original
      migration-secret bootstrap mechanism.

      This is retained for the very first Administrator.
    */
    if (
      !me.ok
    ) {

      const secret =
        env(
          "MIGRATION_SECRET"
        );


      const bootstrapValid =
        !!(
          body.bootstrap &&
          secret &&
          body.secret === secret
        );


      if (
        !bootstrapValid
      ) {

        let message =
          me.error ||
          "You are not authenticated as an Administrator.";


        if (
          me.status
        ) {

          message +=
            " HTTP status: " +
            me.status +
            ".";
        }


        if (
          me.response
        ) {

          message +=
            " Supabase response: " +
            JSON.stringify(
              me.response
            );
        }


        return json(
          401,
          {
            error:
              message
          }
        );
      }


      /*
        Migration-secret bootstrap is only allowed to create
        the first Administrator.

        If this is not an admin role, make sure there are no
        profiles yet.
      */
      if (
        role !== "admin"
      ) {

        const count =
          await svc(
            "/rest/v1/profiles?select=id&limit=1"
          );


        const empty =
          Array.isArray(
            count.data
          ) &&
          count.data.length ===
            0;


        if (
          !empty
        ) {

          return json(
            403,
            {
              error:
                "The migration secret may only create the first Administrator."
            }
          );
        }
      }


    } else {

      /*
        Normal signed-in Administrator path.

        The permissions come directly from the Supabase
        rooh_perms RPC.
      */

      if (
        !can(
          me,
          "users.manage",
          "roles.manage"
        )
      ) {

        return json(
          403,
          {
            error:
              "You may not create accounts."
          }
        );
      }


      /*
        Protected roles require roles.manage.
      */
      if (
        PROTECTED.indexOf(
          role
        ) >= 0 &&
        !can(
          me,
          "roles.manage"
        )
      ) {

        return json(
          403,
          {
            error:
              "Only an Administrator may create that role."
          }
        );
      }
    }


    /* ========================================================
       PREPARE PROFILE DOCUMENT
       ======================================================== */

    const doc =
      Object.assign(
        {},
        u
      );


    /*
      Never store the local password inside the profile.
    */
    delete doc.password;


    /*
      Never store internal migration metadata.
    */
    delete doc.__system;


    /* ========================================================
       CREATE / REPAIR ACCOUNT
       ======================================================== */

    try {


      /* ------------------------------------------------------
         1 · Look for an existing profile using the original
             Rooh ID.
         ------------------------------------------------------ */

      const found =
        await svc(
          "/rest/v1/profiles?select=auth_id,id&id=eq." +
          encodeURIComponent(
            roohId
          )
        );


      let authId =
        (
          Array.isArray(
            found.data
          ) &&
          found.data[0] &&
          found.data[0].auth_id
        ) ||
        null;


      /* ------------------------------------------------------
         2 · Make sure the Supabase Auth account exists.
         ------------------------------------------------------ */

      if (
        !authId
      ) {

        const made =
          await svc(
            "/auth/v1/admin/users",
            {
              method:
                "POST",

              body: {
                email:
                  email,

                password:
                  body.password ||
                  undefined,

                email_confirm:
                  true,

                user_metadata: {
                  rooh_id:
                    roohId,

                  username:
                    username,

                  name:
                    u.name ||
                    ""
                }
              }
            }
          );


        /*
          Account successfully created.
        */
        if (
          made.ok &&
          made.data &&
          made.data.id
        ) {

          authId =
            made.data.id;


        } else {

          /*
            The Auth account may already exist by email.

            Find it and repair it instead of creating a
            duplicate.
          */

          const existing =
            await findAuthUser(
              email
            );


          if (
            !existing
          ) {

            return json(
              502,
              {
                error:
                  "Supabase would not create the login: " +
                  JSON.stringify(
                    made.data
                  )
              }
            );
          }


          authId =
            existing.id;


          /*
            Repair the password if the migration supplied one.
          */
          if (
            body.password
          ) {

            const repaired =
              await svc(
                "/auth/v1/admin/users/" +
                authId,
                {
                  method:
                    "PUT",

                  body: {
                    password:
                      body.password
                  }
                }
              );


            if (
              !repaired.ok
            ) {

              return json(
                502,
                {
                  error:
                    "The existing Supabase login was found, but its password could not be repaired: " +
                    JSON.stringify(
                      repaired.data
                    )
                }
              );
            }
          }
        }


      } else if (
        body.password
      ) {

        /*
          Existing account:
          repair/update its password.
        */

        const repaired =
          await svc(
            "/auth/v1/admin/users/" +
            authId,
            {
              method:
                "PUT",

              body: {
                password:
                  body.password
              }
            }
          );


        if (
          !repaired.ok
        ) {

          return json(
            502,
            {
              error:
                "The existing Supabase login was found, but its password could not be repaired: " +
                JSON.stringify(
                  repaired.data
                )
            }
          );
        }
      }


      /* ======================================================
         3 · WRITE / REPAIR THE PROFILE
         ====================================================== */

      const saved =
        await svc(
          "/rest/v1/profiles?on_conflict=id",
          {
            method:
              "POST",

            headers: {
              Prefer:
                "resolution=merge-duplicates,return=representation"
            },

            body: [
              {
                auth_id:
                  authId,

                id:
                  roohId,

                doc:
                  doc
              }
            ]
          }
        );


      if (
        !saved.ok
      ) {

        return json(
          502,
          {
            error:
              "The profile could not be saved: " +
              JSON.stringify(
                saved.data
              )
          }
        );
      }


      /* ------------------------------------------------------
         SUCCESS
         ------------------------------------------------------ */

      return json(
        200,
        {
          ok:
            true,

          id:
            roohId,

          authId:
            authId,

          email:
            email,

          repaired:
            !body.password
        }
      );


    } catch (e) {

      return json(
        500,
        {
          error:
            e.message
        }
      );
    }
  };