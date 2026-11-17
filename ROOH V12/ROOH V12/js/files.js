/* ============================================================
   Rooh — Files (Cloudflare R2 through Netlify Functions)
   ------------------------------------------------------------
   The browser NEVER holds an R2 key. To store a file Rooh asks a
   Netlify Function for a one-time presigned address, then uploads
   straight to R2 and keeps only the address in the database.

       Rooh.files.upload(dataUrlOrBlob, { folder, name })
            -> { url, key, bytes, mime }
       Rooh.files.remove(key)
       Rooh.files.signedUrl(key)        (private files)
       Rooh.files.isData(value)         (is this an old data: URL?)
   ============================================================ */
(function () {
  "use strict";
  window.Rooh = window.Rooh || {};
  const CFG = window.ROOH_CONFIG || {};
  const FN = "/.netlify/functions/";

  function isData(v) { return typeof v === "string" && v.slice(0, 5) === "data:"; }

  /** "data:image/jpeg;base64,AAA" -> { blob, mime, ext, bytes } */
  function fromDataUrl(dataUrl) {
    const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(String(dataUrl || ""));
    if (!m) throw new Error("That file could not be read.");
    const mime = m[1] || "application/octet-stream";
    const isB64 = !!m[2];
    let bytes;
    if (isB64) {
      const bin = atob(m[3]);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(m[3]));
    }
    return { blob: new Blob([bytes], { type: mime }), mime: mime, bytes: bytes.length, ext: extOf(mime) };
  }

  function extOf(mime) {
    const map = {
      "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp",
      "image/gif": "gif", "image/svg+xml": "svg", "application/pdf": "pdf",
      "video/mp4": "mp4", "video/quicktime": "mov", "audio/mpeg": "mp3",
      "application/msword": "doc", "text/plain": "txt",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx"
    };
    return map[String(mime || "").toLowerCase()] || "bin";
  }

  function safe(s) {
    return String(s || "file").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  }

  async function authHeader() {
    const h = { "Content-Type": "application/json" };
    if (Rooh.remote && Rooh.remote.auth) {
      const t = await Rooh.remote.auth.token();
      if (t) h.Authorization = "Bearer " + t;
    }
    return h;
  }

  async function callFn(name, body) {
    const res = await fetch(FN + name, { method: "POST", headers: await authHeader(), body: JSON.stringify(body || {}) });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = { error: text }; }
    if (!res.ok) throw new Error((data && data.error) || ("The server refused the request (" + res.status + ")"));
    return data;
  }

  /**
   * Store a file in R2.
   * source : a data: URL (what Rooh's pickers produce today), a Blob or a File
   * opts   : { folder: "profiles/u_x", name: "photo", key: "exact/key.jpg" }
   */
  async function upload(source, opts) {
    const o = opts || {};
    let blob, mime, bytes, ext;
    if (isData(source)) { const p = fromDataUrl(source); blob = p.blob; mime = p.mime; bytes = p.bytes; ext = p.ext; }
    else if (source instanceof Blob) { blob = source; mime = source.type || "application/octet-stream"; bytes = source.size; ext = (source.name && source.name.split(".").pop()) || extOf(mime); }
    else throw new Error("Rooh.files.upload needs a data URL, a Blob or a File.");

    /* each part of the folder is cleaned separately so the agreed layout
       (profiles/{id}/… · albums/{albumId}/… · documents/…) is preserved */
    const folder = String(o.folder || "misc").split("/").map(safe).filter(Boolean).join("/");
    const key = o.key || (folder + "/" + safe(o.name || "file") + "-" +
      Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6) + "." + safe(ext));

    const signed = await callFn("r2-sign-upload", { key: key, contentType: mime, bytes: bytes });
    const put = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": mime }, body: blob });
    if (!put.ok) throw new Error("Cloudflare R2 refused the upload (" + put.status + ").");

    return {
      url: signed.publicUrl || (CFG.R2_PUBLIC_URL ? String(CFG.R2_PUBLIC_URL).replace(/\/+$/, "") + "/" + key : ""),
      key: key, bytes: bytes, mime: mime
    };
  }

  async function remove(key) { if (!key) return false; await callFn("r2-delete", { key: key }); return true; }

  async function signedUrl(key) { return (await callFn("r2-sign-download", { key: key })).url; }

  /** Folder for a record, following the agreed layout. */
  function folderFor(col, rec) {
    const id = (rec && rec.id) || "misc";
    if (col === "users") return "profiles/" + id;
    if (col === "photos") return "albums/" + ((rec && rec.albumId) || "gallery");
    if (col === "albums") return "albums/" + id;
    if (col === "events") return "events/" + id;
    if (col === "docs") return "documents";
    if (col === "notes") return "notes";
    if (col === "library") return "library";
    if (col === "prayers") return "prayers";
    if (col === "chronicle") return "chronicle";
    if (col === "settings") return "seminary";
    return col;
  }

  Rooh.files = {
    isData: isData, upload: upload, remove: remove, signedUrl: signedUrl,
    folderFor: folderFor, fromDataUrl: fromDataUrl, extOf: extOf, safe: safe,
    enabled() { return (window.ROOH_CONFIG || {}).BACKEND === "supabase"; }
  };
})();
