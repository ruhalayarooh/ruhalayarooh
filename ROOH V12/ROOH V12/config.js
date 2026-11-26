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
  BACKEND: "supabase",

  /* ---- Supabase (Project Settings → Data API) ---- */
  SUPABASE_URL: "https://dmizvlizzckfaecoxekm.supabase.co",                 /* e.g. https://abcdefgh.supabase.co */
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_85XTM5pUUe5niWT-8wwTmw_U6eiLCPO",     /* the publishable / anon key */

  /* ---- Cloudflare R2 public address ----
     R2 bucket → Settings → Public development URL, or your own
     custom domain. Used only to DISPLAY files. Uploads always go
     through a Netlify Function, so no R2 secret ever reaches the
     browser. Leave empty if your bucket is private. */
  R2_PUBLIC_URL: "https://pub-5d10a5e91a684f6999a16b03deeed898.r2.dev",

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
  EMAIL_ENABLED: true,

  /* Shown in the footer of every e-mail Rooh sends. */
  MAIL_REPLY_TO: "ruhalayarooh@gmail.com",

  /* ---- Seminary Library Website URL ----
     Paste your seminary library website link here (or edit it inside
     Admin Console -> Content -> Seminary Library website URL). */
  LIBRARY_URL: "",

  /* ---- About Seminary Drone Video ----
     Hosted on Cloudflare R2 (can also be edited in-app via About Seminary -> Edit Video). */
  SEMINARY_VIDEO_URL: "https://pub-5d10a5e91a684f6999a16b03deeed898.r2.dev/seminary/Drone%20Video-Ruhalaya%202025%20(Web).mp4"
};
