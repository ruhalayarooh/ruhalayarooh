/* ============================================================
   Rooh — admin-reset-password

   The Administrator resets a member's password. Rooh then asks
   the member for a new one at the next sign-in.

   Nothing is stored in the database as a password.
   Supabase Auth keeps the password hash.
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

const env = (k) =>
  process.env[k] || "";

/* ============================================================
   AUTHORIZATION

   IMPORTANT:

   Do NOT call /auth/v1/user here.

   That endpoint has been producing session_not_found errors in
   this Supabase project.

   Instead the supplied Bearer token is passed directly to
   rooh_perms and the database determines the user's permissions.
   ============================================================ */

async function caller(event) {

  const url =
    env("SUPABASE_URL");

  const anon =
    env("SUPABASE_ANON_KEY");

  const token =
    String(
      event.headers &&
      (
        event.headers.authorization ||
        event.headers.Authorization
      ) ||
      ""
    )
      .replace(
        /^Bearer\s+/i,
        ""
      )
      .trim();

  if (
    !url ||
    !anon ||
    !token
  ) {
    return null;
  }

  try {

    const p =
      await fetch(
        url +
        "/rest/v1/rpc/rooh_perms",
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

    let permsData = [];

    try {
      permsData =
        text
          ? JSON.parse(text)
          : [];
    } catch (e) {
      permsData = [];
    }

    if (!p.ok) {
      return null;
    }

    return {
      token: token,

      perms:
        Array.isArray(permsData)
          ? permsData
          : []
    };

  } catch (e) {
    return null;
  }
}

const can = (me, ...perms) =>
  !!(
    me &&
    Array.isArray(me.perms) &&
    perms.some(
      p =>
        me.perms.indexOf(p) >= 0
    )
  );

/* ============================================================
   SERVICE-ROLE HELPERS

   This key never reaches the browser.
   ============================================================ */

const SB = () => {

  const url =
    env("SUPABASE_URL");

  const key =
    env(
      "SUPABASE_SERVICE_ROLE_KEY"
    );

  if (
    !url ||
    !key
  ) {
    throw new Error(
      "Supabase is not configured in Netlify (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)."
    );
  }

  return {
    url: url,
    key: key
  };
};

async function svc(
  path,
  opts
) {

  const {
    url,
    key
  } = SB();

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

  let data = null;

  try {
    data =
      text
        ? JSON.parse(text)
        : null;
  } catch (e) {
    data = text;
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
   MAIN NETLIFY FUNCTION
   ============================================================ */

exports.handler =
  async (event) => {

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

    /* Authenticate the Administrator */

    const me =
      await caller(event);

    if (!me) {
      return json(
        401,
        {
          error:
            "Sign in first."
        }
      );
    }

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
            "You may not reset passwords."
        }
      );
    }

    const roohId =
      String(
        body.roohId || ""
      ).trim();

    const password =
      String(
        body.password || ""
      ).trim();

    if (
      !roohId ||
      password.length < 6
    ) {
      return json(
        400,
        {
          error:
            "Give the member id and a password of at least 6 characters."
        }
      );
    }

    try {

      /*
        Find the Supabase Auth account belonging to the
        Rooh profile.
      */

      const found =
        await svc(
          "/rest/v1/profiles?select=auth_id,doc&id=eq." +
          encodeURIComponent(
            roohId
          )
        );

      const row =
        Array.isArray(found.data)
          ? found.data[0]
          : null;

      if (
        !row ||
        !row.auth_id
      ) {
        return json(
          404,
          {
            error:
              "That member has no login on the server yet."
          }
        );
      }

      /*
        Reset the actual Supabase Auth password.
      */

      const put =
        await svc(
          "/auth/v1/admin/users/" +
          row.auth_id,
          {
            method:
              "PUT",

            body: {
              password:
                password
            }
          }
        );

      if (!put.ok) {
        return json(
          502,
          {
            error:
              "Supabase refused the new password: " +
              JSON.stringify(
                put.data
              )
          }
        );
      }

      /*
        Update Rooh's profile document.
      */

      const doc =
        Object.assign(
          {},
          row.doc || {}
        );

      doc.mustChangePassword =
        body.mustChange !== false;

      doc.passwordResetAt =
        Date.now();

      delete doc.password;

      await svc(
        "/rest/v1/profiles?id=eq." +
        encodeURIComponent(
          roohId
        ),
        {
          method:
            "PATCH",

          body: {
            doc: doc
          }
        }
      );

      return json(
        200,
        {
          ok: true,

          id:
            roohId,

          mustChange:
            doc.mustChangePassword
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