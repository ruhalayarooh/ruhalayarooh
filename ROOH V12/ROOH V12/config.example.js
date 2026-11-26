/* ============================================================
   Rooh — CONFIGURATION  (the ONLY file you edit by hand)
   ------------------------------------------------------------
   PUBLIC VALUES ONLY. Everything here is visible to the browser,
   which is fine — these keys are designed to be public and are
   protected by Supabase Row Level Security.

   NEVER put any of these here:
     • Supabase service-role / secret key
     • Cloudflare R2 secret access key
     • Resend API key
   Those live in Netlify → Site configuration → Environment
   variables. See README-BACKEND.md.
   ============================================================ */
window.ROOH_CONFIG = {

  /* ---- THE MAIN SWITCH ------------------------------------
     "local"    = exactly how Rooh works today (localStorage).
     "supabase" = Supabase is the authoritative backend.
     Leave this on "local" until the migration has been run
     and verified. Changing it back is a complete rollback. */
  BACKEND: "local",

  /* ---- Supabase (Project Settings → Data API) ---- */
  SUPABASE_URL: "",                 /* e.g. https://abcdefgh.supabase.co */
  SUPABASE_PUBLISHABLE_KEY: "",     /* the publishable / anon key */

  /* ---- Cloudflare R2 public address ----
     R2 bucket → Settings → Public development URL, or your own
     custom domain. Used only to DISPLAY files. Uploads always go
     through a Netlify Function, so no R2 secret ever reaches the
     browser. Leave empty if your bucket is private. */
  R2_PUBLIC_URL: "",

  /* ---- Login e-mail domain ----
     Rooh signs people in with a username. Supabase Auth needs an
     e-mail, so Rooh builds one: username + "@" + this domain.
     Nobody ever types or receives mail at this address; the real
     e-mail stays on the member profile. Do not change it after
     the migration has run. */
  AUTH_EMAIL_DOMAIN: "rooh.local",

  /* ---- How often Rooh asks the server for changes (seconds) ----
     20 is a good balance. Set 0 to refresh only on navigation. */
  SYNC_SECONDS: 20,

  /* ---- E-mail notifications (Resend) ----
     false = Rooh never sends e-mail (in-app notifications only).
     true  = the Send-Email function is used when a notification
             is marked for e-mail. Needs RESEND_API_KEY and
             MAIL_FROM in Netlify. */
  EMAIL_ENABLED: false,

  /* Shown in the footer of every e-mail Rooh sends. */
  MAIL_REPLY_TO: "",

  /* ---- Seminary Library Website URL ---- */
  LIBRARY_URL: "",

  /* ---- About Seminary Drone Video ---- */
  SEMINARY_VIDEO_URL: "assets/ruhalaya-drone-2025.mp4"
};
