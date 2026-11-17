/* ============================================================
   Rooh — Supabase client (small, dependency-free)
   ------------------------------------------------------------
   Rooh has no build step and its Content-Security-Policy only
   allows scripts from its own folder, so instead of shipping the
   large official SDK this file speaks to Supabase directly with
   fetch(). It covers exactly what Rooh needs:

     auth  : sign in with password, refresh, sign out,
             change own password, current user
     data  : select / upsert / patch / delete  (PostgREST)
     rpc   : call a database function

   Nothing here is Rooh-specific — it is a tiny library.
   ============================================================ */
(function () {
  "use strict";

  const TOKEN_KEY = "rooh_auth:v1";

  function create(baseUrl, publishableKey) {
    const url = String(baseUrl || "").replace(/\/+$/, "");
    if (!url) throw new Error("SUPABASE_URL is empty in config.js");
    if (!publishableKey) throw new Error("SUPABASE_PUBLISHABLE_KEY is empty in config.js");

    let session = null;
    try { session = JSON.parse(localStorage.getItem(TOKEN_KEY) || "null"); } catch (e) { session = null; }

    function saveSession(s) {
      session = s || null;
      try {
        if (session) localStorage.setItem(TOKEN_KEY, JSON.stringify(session));
        else localStorage.removeItem(TOKEN_KEY);
      } catch (e) {}
    }

    function stamp(tok) {
      const s = Object.assign({}, tok);
      s.expires_at = Date.now() + ((Number(tok.expires_in) || 3600) * 1000);
      return s;
    }

    function accessToken() { return (session && session.access_token) || null; }

    function headers(extra) {
      const h = Object.assign({ apikey: publishableKey, "Content-Type": "application/json" }, extra || {});
      h.Authorization = "Bearer " + (accessToken() || publishableKey);
      return h;
    }

    async function raw(path, opts) {
      const o = opts || {};
      let res;
      try {
        res = await fetch(url + path, {
          method: o.method || "GET",
          headers: headers(o.headers),
          body: o.body === undefined ? undefined : JSON.stringify(o.body),
          cache: "no-store"
        });
      } catch (e) {
        const err = new Error("Cannot reach Supabase. Check your connection and SUPABASE_URL.");
        err.offline = true;
        throw err;
      }
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!res.ok) {
        const msg = (data && (data.msg || data.message || data.error_description || data.error || data.hint)) ||
          ("Supabase request failed (" + res.status + ")");
        const err = new Error(msg);
        err.status = res.status;
        err.body = data;
        throw err;
      }
      return { data: data, res: res };
    }

    /* refresh the token when it is close to expiring */
    async function ensureFresh() {
      if (!session) return null;
      if (session.expires_at && session.expires_at - Date.now() > 60000) return session;
      if (!session.refresh_token) return session;
      try {
        const out = await raw("/auth/v1/token?grant_type=refresh_token", {
          method: "POST", body: { refresh_token: session.refresh_token }
        });
        saveSession(stamp(out.data));
      } catch (e) {
        if (e.status === 400 || e.status === 401) saveSession(null);
      }
      return session;
    }

    async function api(path, opts) { await ensureFresh(); return raw(path, opts); }

    const auth = {
      session() { return session; },
      hasSession() { return !!(session && session.access_token); },
      async token() { await ensureFresh(); return accessToken(); },

      async signIn(email, password) {
        const out = await raw("/auth/v1/token?grant_type=password", {
          method: "POST", body: { email: email, password: password }
        });
        saveSession(stamp(out.data));
        return session;
      },

      async user() {
        if (!session) return null;
        try { return (await api("/auth/v1/user")).data; }
        catch (e) { if (e.status === 401) saveSession(null); return null; }
      },

      async updatePassword(next) {
        const out = await api("/auth/v1/user", { method: "PUT", body: { password: next } });
        return out.data;
      },

      async signOut() {
        try { if (session) await api("/auth/v1/logout", { method: "POST", body: {} }); } catch (e) {}
        saveSession(null);
      },

      forget() { saveSession(null); }
    };

    function qs(obj) {
      const parts = [];
      Object.keys(obj || {}).forEach(k => {
        if (obj[k] === undefined || obj[k] === null) return;
        parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(obj[k]));
      });
      return parts.length ? "?" + parts.join("&") : "";
    }

    function from(table) {
      const base = "/rest/v1/" + encodeURIComponent(table);
      return {
        /** rows = array of objects; conflict = column name (default "id") */
        async upsert(rows, conflict) {
          const list = Array.isArray(rows) ? rows : [rows];
          if (!list.length) return [];
          const out = await api(base + qs({ on_conflict: conflict || "id" }), {
            method: "POST", body: list,
            headers: { Prefer: "resolution=merge-duplicates,return=representation" }
          });
          return out.data || [];
        },
        async patch(match, patch) {
          const out = await api(base + qs(match), {
            method: "PATCH", body: patch, headers: { Prefer: "return=representation" }
          });
          return out.data || [];
        },
        async select(match, select) {
          const q = Object.assign({ select: select || "*" }, match || {});
          const out = await api(base + qs(q));
          return out.data || [];
        },
        async remove(match) {
          await api(base + qs(match), { method: "DELETE", headers: { Prefer: "return=minimal" } });
          return true;
        },
        /** exact row count without downloading the rows */
        async count(match) {
          await ensureFresh();
          const res = await fetch(url + base + qs(Object.assign({ select: "id" }, match || {})), {
            method: "GET",
            headers: headers({ Prefer: "count=exact", Range: "0-0", "Range-Unit": "items" }),
            cache: "no-store"
          });
          const cr = res.headers.get("content-range") || "";
          const n = Number(String(cr).split("/")[1]);
          return isNaN(n) ? null : n;
        }
      };
    }

    async function rpc(fn, args) {
      const out = await api("/rest/v1/rpc/" + encodeURIComponent(fn), { method: "POST", body: args || {} });
      return out.data;
    }

    return { url: url, key: publishableKey, auth: auth, from: from, rpc: rpc, request: api };
  }

  window.SupaLite = { create: create, TOKEN_KEY: TOKEN_KEY };
})();
