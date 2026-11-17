/* ============================================================
   Rooh — E-mail notifications (Resend, through Netlify)
   ------------------------------------------------------------
   Rooh is an in-app notification system first. E-mail is used
   only where it really matters, and only when EMAIL_ENABLED is
   true in config.js and RESEND_API_KEY is set in Netlify.

       Rooh.mail.send({ to, subject, html, text })
       Rooh.mail.notify(userIds, title, message)
       Rooh.mail.test(address)

   The Resend key lives ONLY in the Netlify Function.
   ============================================================ */
(function () {
  "use strict";
  window.Rooh = window.Rooh || {};
  const CFG = window.ROOH_CONFIG || {};

  function enabled() { return CFG.BACKEND === "supabase" && CFG.EMAIL_ENABLED === true; }

  async function post(body) {
    const h = { "Content-Type": "application/json" };
    if (Rooh.remote && Rooh.remote.auth) {
      const t = await Rooh.remote.auth.token();
      if (t) h.Authorization = "Bearer " + t;
    }
    const res = await fetch("/.netlify/functions/send-email", { method: "POST", headers: h, body: JSON.stringify(body) });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = { error: text }; }
    if (!res.ok) throw new Error((data && data.error) || ("E-mail could not be sent (" + res.status + ")"));
    return data;
  }

  /** the Rooh house style, so every message looks like the app */
  function wrap(title, bodyHtml) {
    const S = (Rooh.config && Rooh.config.SEMINARY) || {};
    return '<div style="margin:0;padding:24px;background:#050810;font-family:Inter,Segoe UI,Arial,sans-serif">' +
      '<div style="max-width:560px;margin:0 auto;background:#0a1020;border:1px solid #16233f;border-radius:18px;overflow:hidden">' +
      '<div style="padding:22px 24px;border-bottom:1px solid #16233f">' +
      '<div style="font-size:22px;font-weight:700;color:#eef4ff;letter-spacing:.3px">Rooh</div>' +
      '<div style="font-size:12px;color:#7dd3fc;margin-top:2px">' + esc(S.name || "Ruhalaya Major Seminary") + '</div></div>' +
      '<div style="padding:24px">' +
      '<h1 style="margin:0 0 12px;font-size:19px;color:#eef4ff;font-weight:700">' + esc(title) + '</h1>' +
      '<div style="font-size:15px;line-height:1.7;color:#c8d6f0">' + bodyHtml + '</div></div>' +
      '<div style="padding:16px 24px;border-top:1px solid #16233f;font-size:11px;color:#6b7fa3">' +
      'Sent by Rooh' + (S.name ? " · " + esc(S.name) : "") + '. You can turn e-mail off under Account &amp; Settings.' +
      '</div></div></div>';
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  const Mail = {
    enabled: enabled,

    /** low level: send to one or more addresses */
    async send(opts) {
      if (!enabled()) return { skipped: "E-mail is switched off in config.js" };
      const to = (Array.isArray(opts.to) ? opts.to : [opts.to]).filter(Boolean);
      if (!to.length) return { skipped: "no address" };
      return post({
        to: to,
        subject: opts.subject || "Rooh",
        html: opts.html || wrap(opts.subject || "Rooh", "<p>" + esc(opts.text || "") + "</p>"),
        text: opts.text || ""
      });
    },

    /** send a Rooh notification by e-mail to member ids that allow it */
    async notify(userIds, title, message) {
      if (!enabled()) return { skipped: true, sent: 0 };
      const ids = Array.isArray(userIds) ? userIds : [userIds];
      const to = [];
      ids.forEach(id => {
        const u = Rooh.users.byId(id);
        if (!u || u.active === false) return;
        if (!u.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u.email)) return;      /* skip placeholder addresses */
        if (u.notify && u.notify.email === false) return;                          /* respect the member's choice */
        to.push(u.email);
      });
      if (!to.length) return { skipped: "nobody has an e-mail address that accepts notices", sent: 0 };
      const out = await post({
        to: to, subject: title || "Rooh",
        html: wrap(title || "Rooh", "<p>" + esc(message || "") + "</p>" +
          '<p style="margin-top:18px"><a href="' + location.origin + '" style="background:#38bdf8;color:#04121f;text-decoration:none;padding:11px 18px;border-radius:10px;font-weight:700;display:inline-block">Open Rooh</a></p>'),
        text: (title || "Rooh") + "\n\n" + (message || "")
      });
      return Object.assign({ sent: to.length }, out || {});
    },

    async test(address) {
      return Mail.send({
        to: address, subject: "Rooh — e-mail is working",
        html: wrap("E-mail is working", "<p>This is a test message from Rooh. Resend is connected correctly.</p>"),
        text: "This is a test message from Rooh. Resend is connected correctly."
      });
    },

    wrap: wrap
  };

  Rooh.mail = Mail;
})();
