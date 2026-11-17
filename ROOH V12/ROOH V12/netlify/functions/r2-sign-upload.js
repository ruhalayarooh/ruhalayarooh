/* ============================================================
   Rooh — r2-sign-upload
   Gives the browser a one-time address to upload ONE file to
   Cloudflare R2. The R2 keys never leave this function.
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

const env = (k) => process.env[k] || "";

/* ============================================================
   AUTHORIZATION

   IMPORTANT:
   We intentionally do NOT call /auth/v1/user here.

   That endpoint has produced session_not_found errors in this
   Supabase project even when the browser has a valid access token.

   The authenticated user's Bearer token is sent directly to the
   rooh_perms RPC. PostgreSQL evaluates the request as that user.
   ============================================================ */

async function caller(event) {
  const url = env("SUPABASE_URL");
  const anon = env("SUPABASE_ANON_KEY");

  const token = String(
    event.headers &&
    (
      event.headers.authorization ||
      event.headers.Authorization
    ) ||
    ""
  )
    .replace(/^Bearer\s+/i, "")
    .trim();

  if (!url || !anon || !token) {
    return null;
  }

  try {
    const p = await fetch(
      url + "/rest/v1/rpc/rooh_perms",
      {
        method: "POST",

        headers: {
          Authorization: "Bearer " + token,
          apikey: anon,
          "Content-Type": "application/json"
        },

        body: "{}"
      }
    );

    const text = await p.text();

    let permsData = [];

    try {
      permsData = text
        ? JSON.parse(text)
        : [];
    } catch (e) {
      permsData = [];
    }

    if (!p.ok) {
      return null;
    }

    const perms =
      Array.isArray(permsData)
        ? permsData
        : [];

    return {
      token: token,
      perms: perms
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
      p => me.perms.indexOf(p) >= 0
    )
  );

/* ============================================================
   R2 SIGNING
   ============================================================ */

function presign(
  method,
  key,
  expires,
  contentType
) {
  const acct =
    env("R2_ACCOUNT_ID");

  const bucket =
    env("R2_BUCKET_NAME");

  const ak =
    env("R2_ACCESS_KEY_ID");

  const sk =
    env("R2_SECRET_ACCESS_KEY");

  if (
    !acct ||
    !bucket ||
    !ak ||
    !sk
  ) {
    throw new Error(
      "Cloudflare R2 is not configured in Netlify (R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)."
    );
  }

  const host =
    acct +
    ".r2.cloudflarestorage.com";

  const amzDate =
    new Date()
      .toISOString()
      .replace(
        /[:\-]|\.\d{3}/g,
        ""
      );

  const dateStamp =
    amzDate.slice(0, 8);

  const scope =
    dateStamp +
    "/auto/s3/aws4_request";

  const uri =
    "/" +
    bucket +
    "/" +
    String(key)
      .split("/")
      .map(encodeURIComponent)
      .join("/");

  const q = {
    "X-Amz-Algorithm":
      "AWS4-HMAC-SHA256",

    "X-Amz-Credential":
      ak + "/" + scope,

    "X-Amz-Date":
      amzDate,

    "X-Amz-Expires":
      String(expires || 900),

    "X-Amz-SignedHeaders":
      "host"
  };

  const query =
    Object.keys(q)
      .sort()
      .map(
        k =>
          encodeURIComponent(k) +
          "=" +
          encodeURIComponent(q[k])
      )
      .join("&");

  const canonical = [
    method,
    uri,
    query,
    "host:" + host + "\n",
    "host",
    "UNSIGNED-PAYLOAD"
  ].join("\n");

  const sha = (s) =>
    crypto
      .createHash("sha256")
      .update(s, "utf8")
      .digest("hex");

  const hmac = (k, s) =>
    crypto
      .createHmac("sha256", k)
      .update(s, "utf8")
      .digest();

  const toSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha(canonical)
  ].join("\n");

  let k =
    hmac(
      "AWS4" + sk,
      dateStamp
    );

  k =
    hmac(
      k,
      "auto"
    );

  k =
    hmac(
      k,
      "s3"
    );

  k =
    hmac(
      k,
      "aws4_request"
    );

  const sig =
    crypto
      .createHmac("sha256", k)
      .update(toSign, "utf8")
      .digest("hex");

  return (
    "https://" +
    host +
    uri +
    "?" +
    query +
    "&X-Amz-Signature=" +
    sig
  );
}

const publicUrl = (key) => {
  const base =
    env("R2_PUBLIC_URL")
      .replace(/\/+$/, "");

  return base
    ? base + "/" + key
    : "";
};

/* folders Rooh is allowed to write into */

const FOLDERS = [
  "profiles/",
  "albums/",
  "events/",
  "gallery/",
  "videos/",
  "documents/",
  "library/",
  "notes/",
  "prayers/",
  "chronicle/",
  "seminary/",
  "notices/",
  "backups/",
  "misc/"
];

const folderOk = (key) =>
  FOLDERS.some(
    f =>
      String(key).indexOf(f) === 0
  );

const CONTENT_PERMS = [
  "gallery.upload",
  "docs.upload",
  "notes.manage",
  "library.manage",
  "prayer.manage",
  "chronicle.manage",
  "directory.edit",
  "notice.publish",
  "calendar.manage",
  "settings.manage",
  "users.manage",
  "roles.manage"
];

const MAX_BYTES =
  60 * 1024 * 1024;

/* ============================================================
   HANDLER
   ============================================================ */

exports.handler = async (event) => {

  if (event.httpMethod !== "POST") {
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
        error: "Bad request."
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
          "Sign in to Rooh before uploading."
      }
    );
  }

  const key =
    String(body.key || "")
      .replace(/^\/+/, "");

  if (
    !key ||
    key.indexOf("..") >= 0 ||
    !folderOk(key)
  ) {
    return json(
      400,
      {
        error:
          "That file location is not allowed."
      }
    );
  }

  if (
    Number(body.bytes || 0) >
    MAX_BYTES
  ) {
    return json(
      413,
      {
        error:
          "That file is larger than 60 MB."
      }
    );
  }

  /*
    Your own photograph is always allowed;
    everything else needs a content permission.
  */

  const own =
    key.indexOf("profiles/") === 0;

  if (
    !own &&
    !can(me, ...CONTENT_PERMS)
  ) {
    return json(
      403,
      {
        error:
          "You do not have permission to upload that."
      }
    );
  }

  try {
    return json(
      200,
      {
        uploadUrl:
          presign(
            "PUT",
            key,
            900,
            body.contentType ||
              "application/octet-stream"
          ),

        key: key,

        publicUrl:
          publicUrl(key),

        expiresIn: 900
      }
    );

  } catch (e) {
    return json(
      500,
      {
        error: e.message
      }
    );
  }
};