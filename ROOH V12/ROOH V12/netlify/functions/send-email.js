/* ============================================================
   Rooh — send-email  (Resend)
   ------------------------------------------------------------
   E-mail is the rare case in Rooh: notifications live inside the
   app. When something really must leave the house, it goes through
   here. The Resend key exists ONLY in this function.

   Netlify environment variables used:
     RESEND_API_KEY
     MAIL_FROM
     MAIL_REPLY_TO (optional)
   ============================================================ */

/* ---------- small helpers ---------- */

const crypto = require("crypto");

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
   We do NOT call /auth/v1/user.

   The existing rooh_perms RPC receives the same Bearer token and
   lets PostgreSQL determine which permissions belong to the
   authenticated user.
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
   EMAIL
   ============================================================ */

const MAX_PER_CALL = 50;

/* ============================================================
   HANDLER
   ============================================================ */

exports.handler = async (event) => {

  if (
    event.httpMethod !==
    "POST"
  ) {
    return json(
      405,
      {
        error: "Use POST."
      }
    );
  }

  let body;

  try {
    body =
      JSON.parse(
        event.body || "{}"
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

  const key =
    env("RESEND_API_KEY");

  const from =
    env("MAIL_FROM");

  if (
    !key ||
    !from
  ) {
    return json(
      503,
      {
        error:
          "E-mail is not set up yet: add RESEND_API_KEY and MAIL_FROM in Netlify."
      }
    );
  }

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
      "notify.send",
      "roles.manage",
      "users.manage"
    )
  ) {
    return json(
      403,
      {
        error:
          "You may not send e-mail from Rooh."
      }
    );
  }

  const all =
    (
      Array.isArray(body.to)
        ? body.to
        : [body.to]
    )
      .map(
        a =>
          String(a || "")
            .trim()
      )
      .filter(
        a =>
          /^[^@\s]+@[^@\s]+\.[^@\s]+$/
            .test(a)
      );

  if (!all.length) {
    return json(
      400,
      {
        error:
          "No valid e-mail address was given."
      }
    );
  }

  const subject =
    String(
      body.subject ||
      "Rooh"
    ).slice(
      0,
      180
    );

  const html =
    String(
      body.html || ""
    );

  const text =
    String(
      body.text || ""
    );

  if (
    !html &&
    !text
  ) {
    return json(
      400,
      {
        error:
          "The message is empty."
      }
    );
  }

  const replyTo =
    env("MAIL_REPLY_TO");

  const sent = [];
  const failed = [];

  try {

    for (
      let i = 0;
      i < all.length;
      i += MAX_PER_CALL
    ) {

      const chunk =
        all.slice(
          i,
          i + MAX_PER_CALL
        );

      const payload = {
        from: from,
        to: chunk,
        subject: subject
      };

      if (html) {
        payload.html = html;
      }

      if (text) {
        payload.text = text;
      }

      if (replyTo) {
        payload.reply_to =
          replyTo;
      }

      const res =
        await fetch(
          "https://api.resend.com/emails",
          {
            method: "POST",

            headers: {
              Authorization:
                "Bearer " + key,

              "Content-Type":
                "application/json"
            },

            body:
              JSON.stringify(
                payload
              )
          }
        );

      const out =
        await res
          .json()
          .catch(
            () => ({})
          );

      if (res.ok) {

        sent.push({
          count:
            chunk.length,

          id:
            out.id || null
        });

      } else {

        failed.push({
          count:
            chunk.length,

          error:
            (
              out &&
              (
                out.message ||
                out.name
              )
            ) ||
            (
              "Resend refused the message (" +
              res.status +
              ")"
            )
        });
      }
    }

  } catch (e) {

    return json(
      502,
      {
        error:
          "Resend could not be reached: " +
          e.message
      }
    );
  }

  if (!sent.length) {
    return json(
      502,
      {
        error:
          failed.length
            ? failed[0].error
            : "Nothing was sent."
      }
    );
  }

  return json(
    200,
    {
      ok: true,

      recipients:
        all.length,

      batches:
        sent,

      failed:
        failed
    }
  );
};