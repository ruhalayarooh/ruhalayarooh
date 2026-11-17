/* ============================================================
   Rooh — health
   Answers one question for the Admin Console: "is the server side
   wired up?" It reports only YES or NO for each setting and never
   reveals a value.
   ============================================================ */


/* ---------- small helpers (each function is self-contained on purpose:
     no shared file, no npm package, nothing to install) ---------- */
const crypto = require("crypto");

const json = (code, body) => ({
  statusCode: code,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(body)
});

const env = (k) => process.env[k] || "";

/** who is calling, and what may they do?  (null = not signed in) */
async function caller(event) {
  const url = env("SUPABASE_URL");
  const anon = env("SUPABASE_ANON_KEY");
  const token = String((event.headers && (event.headers.authorization || event.headers.Authorization)) || "")
    .replace(/^Bearer\s+/i, "").trim();
  if (!url || !token) return null;
  try {
    const u = await fetch(url + "/auth/v1/user", { headers: { Authorization: "Bearer " + token, apikey: anon } });
    if (!u.ok) return null;
    const user = await u.json();
    const p = await fetch(url + "/rest/v1/rpc/rooh_perms", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, apikey: anon, "Content-Type": "application/json" },
      body: "{}"
    });
    const perms = p.ok ? await p.json() : [];
    return { user: user, token: token, perms: Array.isArray(perms) ? perms : [] };
  } catch (e) { return null; }
}

const can = (me, ...perms) => !!(me && perms.some(p => me.perms.indexOf(p) >= 0));


exports.handler = async (event) => {
  const checks = {
    "Supabase URL": !!env("SUPABASE_URL"),
    "Supabase publishable key (functions)": !!env("SUPABASE_ANON_KEY"),
    "Supabase service role key": !!env("SUPABASE_SERVICE_ROLE_KEY"),
    "R2 account id": !!env("R2_ACCOUNT_ID"),
    "R2 access key id": !!env("R2_ACCESS_KEY_ID"),
    "R2 secret access key": !!env("R2_SECRET_ACCESS_KEY"),
    "R2 bucket name": !!env("R2_BUCKET_NAME"),
    "R2 public address": !!env("R2_PUBLIC_URL"),
    "Resend API key": !!env("RESEND_API_KEY"),
    "E-mail from address": !!env("MAIL_FROM"),
    "Migration secret": !!env("MIGRATION_SECRET")
  };

  /* can this server actually reach the database? */
  let database = false;
  try {
    if (env("SUPABASE_URL") && env("SUPABASE_ANON_KEY")) {
      const r = await fetch(env("SUPABASE_URL") + "/rest/v1/roles?select=id&limit=1", {
        headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: "Bearer " + env("SUPABASE_ANON_KEY") }
      });
      database = r.status !== 404 && r.status < 500;
    }
  } catch (e) { database = false; }
  checks["Database reachable"] = database;

  const missing = Object.keys(checks).filter(k => !checks[k]);
  return json(200, { ok: missing.length === 0, checks: checks, missing: missing, at: new Date().toISOString() });
};
