/* ============================================================
   Rooh — Admin Console
   God-mode tabbed console for Seminary Administrators.
   Manages users, roles, system resets, data export and audit log.
   ============================================================ */
(function () {
  "use strict";
  const { auth, users, duties, audit, settings, ui, config, store, util } = Rooh;

  let tab = "people";

  Rooh.views.admin = function () {
    /* the Admin Console is the Administrator's room only — the Uploader
       manages ordinary accounts from the Directory and Upload Centre */
    if (!auth.can("roles.manage")) { ui.toast("The Admin Console belongs to the Administrator.", "err"); Rooh.nav("#/dashboard"); return; }
    Rooh.live(false);

    Rooh.render(
      '<section class="hero" data-reveal>' +
      '<div class="hero-lottie" data-lottie="spark" data-lottie-speed="0.7"></div>' +
      '<div class="kicker">Admin Console</div><h2>' + ui.esc(Rooh.t("admin.title")) + '</h2>' +
      '<p class="greet-sub">' + ui.esc(Rooh.t("admin.sub")) + '</p>' +
      '</section>' +

      '<div class="tabs mt-20" id="admTabs" data-reveal>' +
      [["people", "Accounts"], ["roles", "Roles"], ["social", "Social Media"], ["content", "Content"], ["messages", "Messages"], ["sys", "System"], ["backend", "Backend"], ["audit", "Audit Log"]].map(t =>
        '<button class="tab-chip ' + (tab === t[0] ? "active" : "") + '" data-t="' + t[0] + '">' + t[1] + '</button>'
      ).join("") + '</div>' +

      '<div id="admBody" class="mt-14"></div>'
    );

    document.querySelectorAll("#admTabs button").forEach(b => b.addEventListener("click", () => {
      tab = b.dataset.t; Rooh.route();
    }));

    const host = document.getElementById("admBody");
    if (tab === "people") renderPeople(host);
    if (tab === "roles") renderRoles(host);
    if (tab === "social") renderSocial(host);
    if (tab === "content") renderContent(host);
    if (tab === "messages") renderMessages(host);
    if (tab === "sys") renderSys(host);
    if (tab === "backend") renderBackend(host);
    if (tab === "audit") renderAudit(host);
  };

  /* ---------------- people / accounts ---------------- */
  function renderPeople(host) {
    const list = users.all().sort((a, b) => a.name.localeCompare(b.name));
    host.innerHTML =
      '<div class="row-between" data-reveal><input class="input f1" id="aSearch" placeholder="🔍 Search accounts">' +
      '<button class="btn btn-primary" id="aAdd">＋ New</button></div>' +
      '<div class="table-wrapper mt-14" data-reveal><table class="tbl">' +
      '<tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th></th></tr>' +
      '<tbody id="aList"></tbody></table></div>';

    function draw() {
      const q = (document.getElementById("aSearch").value || "").trim().toLowerCase();
      document.getElementById("aList").innerHTML = list.filter(u => !q || u.name.toLowerCase().includes(q) || u.username.includes(q))
        .map(u => '<tr>' +
          '<td><div class="row-main">' + ui.avatar(u) + '<div style="font-weight:700">' + ui.esc(u.name) + '</div></div></td>' +
          '<td>' + ui.esc(u.username) + '</td>' +
          '<td>' + ui.roleChip(u.role) + '</td>' +
          '<td>' + (u.active === false ? '<span class="pill sm rose">Disabled</span>' : '<span class="pill sm green">Active</span>') + '</td>' +
          '<td style="text-align:right"><button class="btn btn-sm" data-u="' + u.id + '">Manage</button></td>' +
          '</tr>').join("");
      document.querySelectorAll("[data-u]").forEach(b => b.addEventListener("click", () => userModal(users.byId(b.dataset.u))));
    }
    document.getElementById("aSearch").addEventListener("input", draw);
    document.getElementById("aAdd").addEventListener("click", () => userModal(null));
    draw();
  }

  function userModal(u) {
    if (!auth.canManageUser(u)) { ui.toast("You do not have authority over that account.", "err"); return; }
    ui.modal({
      title: u ? "Manage Account" : "New Account",
      body: '<div class="stack">' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Full Name *</label><input class="input" id="uN" value="' + ui.esc(u ? u.name : "") + '"></div>' +
        '<div class="field"><label class="lbl">Username *</label><input class="input" id="uU" value="' + ui.esc(u ? u.username : "") + '" autocapitalize="none"></div>' +
        '</div>' +
        '<div class="grid grid-2">' +
        '<div class="field"><label class="lbl">Primary Role</label><select class="input" id="uR">' +
        auth.ROLES.filter(r => auth.assignableRoles().indexOf(r.id) >= 0)
          .map(r => '<option value="' + r.id + '" ' + (u && u.role === r.id ? "selected" : "") + '>' + r.icon + " " + ui.esc(r.label) + '</option>').join("") +
        '</select></div>' +
        '<div class="field"><label class="lbl">Batch (Brothers)</label><select class="input" id="uB"><option value="">—</option>' +
        config.BATCHES.map(b => '<option ' + (u && u.batch === b ? "selected" : "") + '>' + ui.esc(b) + '</option>').join("") +
        '<option value="' + config.ALUMNI + '" ' + (u && (u.alumni || u.batch === config.ALUMNI) ? "selected" : "") + '>' + config.ALUMNI + ' (passed out)</option>' +
        (auth.can("batch.manage") ? '<option value="__new">＋ Add a new batch…</option>' : "") + '</select></div>' +
        '</div>' +
        (u ? '<div class="gold-line"></div>' +
          '<button class="btn btn-ghost btn-block" id="uPw" style="color:var(--gold)">Reset password to default</button>' +
          '<button class="btn btn-ghost btn-block mt-8" id="uTog">' + (u.active === false ? "Enable account" : "Disable account") + '</button>' +
          (u.source !== "system" ? '<button class="btn btn-danger btn-block mt-8" id="uDel">Delete account</button>' : "")
          : '<p class="hint mt-8">The new user will sign in with the username and the default password (<b>' + ui.esc(config.DEFAULT_PASSWORD) + '</b>). They will be forced to change it immediately.</p>') +
        '</div>',
      onMount: (r) => {
        ui.wireAddOption(r.querySelector("#uB"), "batch");
        if (!u) return;
        r.querySelector("#uPw").addEventListener("click", async () => {
          if (!await ui.confirmBox({ message: "Reset " + u.name + "'s password to the default (" + config.DEFAULT_PASSWORD + ")? They will be forced to pick a new one at their next login." })) return;
          users.resetPassword(u.id); ui.toast("Password reset", "ok"); ui.closeModal(); audit.log(auth.user().name, "Reset password for " + u.name);
        });
        r.querySelector("#uTog").addEventListener("click", () => {
          users.update(u.id, { active: u.active === false }); ui.toast(u.active === false ? "Account enabled" : "Account disabled", "ok"); ui.closeModal(); Rooh.route();
        });
        const del = r.querySelector("#uDel");
        if (del) del.addEventListener("click", async () => {
          if (!await ui.confirmBox({ message: "Permanently delete " + u.name + " and remove them from all works? This cannot be undone." })) return;
          users.remove(u.id); ui.toast("Deleted", "ok"); ui.closeModal(); Rooh.route(); audit.log(auth.user().name, "Deleted account: " + u.name);
        });
      },
      onOk: () => {
        const p = { name: document.getElementById("uN").value.trim(), username: document.getElementById("uU").value.trim(), role: document.getElementById("uR").value, batch: document.getElementById("uB").value };
        if (!p.name || !p.username) { ui.toast("Name and username required", "err"); return; }
        if (u) { users.update(u.id, p); audit.log(auth.user().name, "Updated account: " + p.name); }
        else {
          if (users.byUsername(p.username)) { ui.toast("Username already taken", "err"); return; }
          users.add(p); audit.log(auth.user().name, "Created account: " + p.name);
        }
        ui.closeModal(); ui.toast("Saved", "ok"); Rooh.route();
      }
    });
  }

  /* ---------------- roles & permissions ---------------- */
  function renderRoles(host) {
    const list = users.active().filter(u => u.role !== "public" && u.role !== "viewer").sort((a, b) => a.name.localeCompare(b.name));
    host.innerHTML =
      '<div class="row-between" data-reveal><input class="input f1" id="rSearch" placeholder="🔍 Search by name or extra role"></div>' +
      '<div class="table-wrapper mt-14" data-reveal><table class="tbl">' +
      '<tr><th>Name</th><th>Primary Role</th><th>Extra Management Roles</th><th>Custom Perms</th><th></th></tr>' +
      '<tbody id="rList"></tbody></table></div>' +
      '<div class="glass card-lg mt-20" data-reveal><div class="kicker">Role preview</div>' +
      '<p class="muted mt-8">As Administrator, you can temporarily switch your view to any role to see exactly what they see.</p>' +
      '<div class="chips mt-14">' +
      auth.ROLES.filter(r => r.id !== "admin").map(r => '<button class="pill btn-like ' + r.tone + '" data-prev="' + r.id + '">' + r.icon + " " + ui.esc(r.label) + '</button>').join("") +
      '</div></div>';

    function draw() {
      const q = (document.getElementById("rSearch").value || "").trim().toLowerCase();
      document.getElementById("rList").innerHTML = list.filter(u => !q || u.name.toLowerCase().includes(q) || (u.extraRoles || []).join(" ").includes(q))
        .map(u => '<tr>' +
          '<td><div class="row-main">' + ui.avatar(u) + '<div style="font-weight:700">' + ui.esc(u.name) + '</div></div></td>' +
          '<td>' + ui.roleChip(u.role) + '</td>' +
          '<td>' + ui.mgmtChips(u) + '</td>' +
          '<td>' + (u.perms && u.perms.length ? '<span class="pill sm amber">' + u.perms.length + ' custom</span>' : '<span class="faint tiny">—</span>') + '</td>' +
          '<td style="text-align:right"><button class="btn btn-sm" data-r="' + u.id + '">Edit access</button></td>' +
          '</tr>').join("");
      document.querySelectorAll("[data-r]").forEach(b => b.addEventListener("click", () => accessModal(users.byId(b.dataset.r))));
    }
    document.getElementById("rSearch").addEventListener("input", draw);
    document.querySelectorAll("[data-prev]").forEach(b => b.addEventListener("click", () => {
      auth.startPreview(b.dataset.prev);
      Rooh.nav("#/dashboard"); Rooh.route();
    }));
    draw();
  }

  function accessModal(u) {
    const pSet = new Set(u.perms || []);
    const mSet = new Set(u.extraRoles || []);
    ui.modal({
      title: "Access Control", subtitle: u.name,
      body: '<div class="kicker mb-8">Additional Management Roles</div>' +
        '<div class="perm-grid">' +
        auth.MGMT.map(m => '<label class="check"><input type="checkbox" data-m="' + m.id + '" ' + (mSet.has(m.id) ? "checked" : "") + '><span>' + m.icon + " " + ui.esc(m.label) + '</span></label>').join("") +
        '</div>' +
        '<div class="kicker mt-14 mb-8">Custom Permissions</div>' +
        '<p class="hint" style="margin-bottom:12px">Grant individual permissions beyond what the primary role allows.</p>' +
        '<div class="perm-grid">' +
        Object.keys(auth.PERMS).map(k => '<label class="check"><input type="checkbox" data-p="' + k + '" ' + (pSet.has(k) ? "checked" : "") + '><span>' + k + '</span></label>').join("") +
        '</div>',
      onOk: (r) => {
        const m = [], p = [];
        r.querySelectorAll("[data-m]:checked").forEach(i => m.push(i.dataset.m));
        r.querySelectorAll("[data-p]:checked").forEach(i => p.push(i.dataset.p));
        users.update(u.id, { extraRoles: m, perms: p });
        audit.log(auth.user().name, "Updated access control for " + u.name);
        ui.toast("Access saved", "ok"); ui.closeModal(); Rooh.route();
      }
    });
  }

  /* ---------------- social media channels ---------------- */
  function renderSocial(host) {
    const list = (Rooh.social ? Rooh.social.all() : []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));

    host.innerHTML =
      '<div class="glass card-lg" data-reveal><div class="row-between">' +
      '<div><div class="kicker">Seminary Social Channels</div>' +
      '<p class="muted mt-8" style="line-height:1.7">Manage public links and channels shown on the login screen, about seminary page and visitor view. Administrators can add, edit, reorder, toggle or remove any channel.</p></div>' +
      '<button class="btn btn-primary" id="socAdd">＋ Add Platform</button>' +
      '</div>' +
      '<div class="mt-14 p-12 glass round" style="background:rgba(255,255,255,0.02)">' +
      '<div class="tiny faint mb-8">Live preview (how buttons appear to visitors):</div>' +
      (ui.socialBar ? ui.socialBar() : '<div class="faint tiny">No active links</div>') +
      '</div>' +
      '</div>' +
      '<div class="table-wrapper mt-14" data-reveal><table class="tbl">' +
      '<tr><th style="width:70px">Icon</th><th>Platform & Label</th><th>Destination URL</th><th style="width:90px">Order</th><th style="width:100px">Visible</th><th style="text-align:right">Actions</th></tr>' +
      '<tbody id="socList"></tbody></table></div>';

    function draw() {
      const tbody = document.getElementById("socList");
      if (!tbody) return;
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center p-20 faint">No social media links configured yet. Click "＋ Add Platform" to create one.</td></tr>';
        return;
      }
      tbody.innerHTML = list.map((s, idx) => {
        const iconSvg = ui.svg ? (ui.svg[s.platform] || ui.svg.website) : "🔗";
        return '<tr data-sid="' + s.id + '">' +
          '<td><div class="social-icon-btn active" data-platform="' + ui.esc(s.platform || "website") + '" style="width:36px;height:36px;margin:0 auto">' + iconSvg + '</div></td>' +
          '<td><div style="font-weight:700">' + ui.esc(s.label || s.platform) + '</div><div class="tiny faint">' + ui.esc(s.platform || "custom") + '</div></td>' +
          '<td><a href="' + ui.esc(s.url) + '" target="_blank" rel="noopener noreferrer" class="clip muted tiny" style="max-width:260px;display:inline-block">' + ui.esc(s.url || "—") + '</a></td>' +
          '<td><div class="row gap-4"><button class="btn btn-sm btn-ghost soc-up" data-id="' + s.id + '" ' + (idx === 0 ? "disabled" : "") + ' title="Move Up">▲</button><span class="tiny">' + (s.order || (idx + 1)) + '</span><button class="btn btn-sm btn-ghost soc-down" data-id="' + s.id + '" ' + (idx === list.length - 1 ? "disabled" : "") + ' title="Move Down">▼</button></div></td>' +
          '<td>' + (ui.toggleSwitch ? ui.toggleSwitch(s.id + "_vis", s.enabled !== false, { class: "soc-tog", dataId: s.id }) : '<input type="checkbox" ' + (s.enabled !== false ? "checked" : "") + ' class="soc-tog" data-id="' + s.id + '">') + '</td>' +
          '<td style="text-align:right"><button class="btn btn-sm soc-edit" data-id="' + s.id + '">Edit</button> <button class="btn btn-sm btn-danger soc-del" data-id="' + s.id + '">Delete</button></td>' +
          '</tr>';
      }).join("");

      // Toggle switches
      tbody.querySelectorAll(".soc-tog input, input.soc-tog").forEach(inp => {
        inp.addEventListener("change", () => {
          const sid = inp.dataset.id || (inp.closest(".soc-tog") ? inp.closest(".soc-tog").dataset.id : null);
          if (!sid) return;
          const val = inp.checked;
          Rooh.social.update(sid, { enabled: val });
          audit.log(auth.user().name, "Toggled social link visibility: " + sid + " -> " + val);
          ui.toast("Visibility updated", "ok");
          renderSocial(host);
        });
      });

      // Move Up
      tbody.querySelectorAll(".soc-up").forEach(b => b.addEventListener("click", () => {
        const sid = b.dataset.id;
        const i = list.findIndex(x => x.id === sid);
        if (i > 0) {
          const temp = list[i].order || (i + 1);
          list[i].order = list[i - 1].order || i;
          list[i - 1].order = temp;
          const swap = list[i]; list[i] = list[i - 1]; list[i - 1] = swap;
          Rooh.social.save(list);
          audit.log(auth.user().name, "Reordered social media links");
          renderSocial(host);
        }
      }));

      // Move Down
      tbody.querySelectorAll(".soc-down").forEach(b => b.addEventListener("click", () => {
        const sid = b.dataset.id;
        const i = list.findIndex(x => x.id === sid);
        if (i < list.length - 1) {
          const temp = list[i].order || (i + 1);
          list[i].order = list[i + 1].order || (i + 2);
          list[i + 1].order = temp;
          const swap = list[i]; list[i] = list[i + 1]; list[i + 1] = swap;
          Rooh.social.save(list);
          audit.log(auth.user().name, "Reordered social media links");
          renderSocial(host);
        }
      }));

      // Edit
      tbody.querySelectorAll(".soc-edit").forEach(b => b.addEventListener("click", () => {
        const item = list.find(x => x.id === b.dataset.id);
        if (item) socialModal(item);
      }));

      // Delete
      tbody.querySelectorAll(".soc-del").forEach(b => b.addEventListener("click", async () => {
        const item = list.find(x => x.id === b.dataset.id);
        if (!item) return;
        if (!await ui.confirmBox({ title: "Remove social link?", message: "Remove " + (item.label || item.platform) + " from public display?", danger: true })) return;
        Rooh.social.remove(item.id);
        audit.log(auth.user().name, "Removed social link: " + (item.label || item.platform));
        ui.toast("Social link removed", "ok");
        renderSocial(host);
      }));
    }

    document.getElementById("socAdd").addEventListener("click", () => socialModal(null));
    draw();
  }

  function socialModal(item) {
    const isEdit = !!item;
    const platforms = [
      { id: "youtube", label: "YouTube" },
      { id: "instagram", label: "Instagram" },
      { id: "facebook", label: "Facebook" },
      { id: "whatsapp", label: "WhatsApp" },
      { id: "telegram", label: "Telegram" },
      { id: "website", label: "Website / Webpage" },
      { id: "custom", label: "Custom Link" }
    ];

    ui.modal({
      title: isEdit ? "Edit Social Media Channel" : "Add Social Media Channel",
      subtitle: "Seminary Public Presence",
      body: '<div class="stack">' +
        '<div class="field"><label class="lbl">Platform *</label>' +
        '<select class="input" id="smPlatform">' +
        platforms.map(p => '<option value="' + p.id + '" ' + (item && item.platform === p.id ? "selected" : "") + '>' + p.label + '</option>').join("") +
        '</select></div>' +
        '<div class="field"><label class="lbl">Display Label *</label>' +
        '<input class="input" id="smLabel" value="' + ui.esc(item ? item.label : "YouTube") + '" placeholder="e.g. Ruhalaya Official"></div>' +
        '<div class="field"><label class="lbl">URL *</label>' +
        '<input class="input" id="smUrl" value="' + ui.esc(item ? item.url : "") + '" placeholder="https://..." autocapitalize="none">' +
        '<p class="tiny faint mt-4">Must start with https://, http://, or https://wa.me/</p></div>' +
        '<div class="field"><label class="lbl">Display Order</label>' +
        '<input class="input" type="number" id="smOrder" value="' + (item ? (item.order || 1) : 10) + '" min="1" max="99"></div>' +
        '<div class="field mt-8"><label class="check"><input type="checkbox" id="smEnabled" ' + (!item || item.enabled !== false ? "checked" : "") + '><span>Show publicly on login, about & guest pages</span></label></div>' +
        '</div>',
      onMount: (r) => {
        const platSelect = r.querySelector("#smPlatform");
        const labelInp = r.querySelector("#smLabel");
        platSelect.addEventListener("change", () => {
          if (!isEdit && (!labelInp.value || platforms.some(p => p.label === labelInp.value))) {
            const found = platforms.find(p => p.id === platSelect.value);
            if (found) labelInp.value = found.label;
          }
        });
      },
      onOk: () => {
        const platform = document.getElementById("smPlatform").value;
        const label = document.getElementById("smLabel").value.trim();
        const url = document.getElementById("smUrl").value.trim();
        const order = parseInt(document.getElementById("smOrder").value, 10) || 1;
        const enabled = document.getElementById("smEnabled").checked;

        if (!label) { ui.toast("Please enter a display label", "err"); return; }
        if (!url) { ui.toast("Please enter a destination URL", "err"); return; }
        if (!/^https?:\/\//i.test(url) && !url.startsWith("mailto:") && !url.startsWith("tel:") && !url.startsWith("https://wa.me/")) {
          ui.toast("URL must start with http://, https://, or https://wa.me/", "err");
          return;
        }

        if (isEdit) {
          Rooh.social.update(item.id, { platform, label, url, order, enabled });
          audit.log(auth.user().name, "Updated social link: " + label + " (" + platform + ")");
          ui.toast("Social channel updated", "ok");
        } else {
          Rooh.social.add({ platform, label, url, order, enabled });
          audit.log(auth.user().name, "Added social link: " + label + " (" + platform + ")");
          ui.toast("Social channel added", "ok");
        }
        ui.closeModal();
        const host = document.getElementById("admBody");
        if (host) renderSocial(host);
      }
    });
  }

  /* ---------------- content / every word in the app ----------------
     The welcome message, the seminary details, phone numbers, e-mail
     addresses, page headings, descriptions and the greeting lines are
     all typed here. Nothing is fixed inside the code.
     ------------------------------------------------------------------ */
  function renderContent(host) {
    const T = Rooh.texts;
    let open = T.groups[0].id;
    let q = "";

    host.innerHTML =
      '<div class="glass card-lg" data-reveal><div class="kicker">✍️ App content</div>' +
      '<p class="muted mt-8" style="line-height:1.7">Every word the app shows can be changed here — the welcome message, what the seminary is called, the phone numbers and e-mail addresses, every heading and description, and the lines that greet people. Leave a box empty to fall back to the original wording.</p>' +
      '<input class="input mt-14" id="cQ" placeholder="🔍 Search any word or heading">' +
      '<div class="row-between mt-8"><button class="btn btn-sm" id="cExport">⬇︎ Save a copy</button>' +
      '<button class="btn btn-sm btn-danger" id="cResetAll">↺ Restore all original wording</button></div></div>' +
      '<div id="cBody" class="mt-14"></div>';

    function fieldHtml(it) {
      const k = it[0], label = it[1], area = it[3] === "area";
      const val = T.get(k);
      const custom = T.isCustom(k);
      return '<div class="field content-field" data-k="' + k + '">' +
        '<label class="lbl">' + ui.esc(label) + (custom ? ' <span class="pill sm green">edited</span>' : "") + '</label>' +
        (area
          ? '<textarea class="input" data-c="' + k + '" style="min-height:92px">' + ui.esc(val) + '</textarea>'
          : '<input class="input" data-c="' + k + '" value="' + ui.esc(val) + '">') +
        '<div class="row-between mt-8"><span class="tiny faint clip">' + ui.esc(k) + '</span>' +
        (custom ? '<button class="btn btn-sm" data-creset="' + k + '">↺ Original</button>' : "") + '</div></div>';
    }

    function draw() {
      const term = q.trim().toLowerCase();
      document.getElementById("cBody").innerHTML = T.groups.map(g => {
        const items = g.items.filter(it => !term ||
          it[1].toLowerCase().includes(term) || it[0].toLowerCase().includes(term) ||
          String(T.get(it[0])).toLowerCase().includes(term));
        if (!items.length) return "";
        const isOpen = term ? true : open === g.id;
        return '<div class="glass card-lg mt-14 content-group" data-reveal>' +
          '<button class="row-between content-head" data-g="' + g.id + '" style="width:100%;background:none;border:none;color:inherit">' +
          '<span class="kicker">' + g.icon + ' ' + ui.esc(g.label) + '</span>' +
          '<span class="pill sm">' + items.length + (isOpen ? " ▾" : " ▸") + '</span></button>' +
          (isOpen ? '<div class="stack mt-14">' + items.map(fieldHtml).join("") +
            '<button class="btn btn-primary" data-save="' + g.id + '">Save ' + ui.esc(g.label.toLowerCase()) + '</button></div>' : "") +
          '</div>';
      }).join("") || ui.empty("🔍", "Nothing matches that word");

      document.querySelectorAll("[data-g]").forEach(b => b.addEventListener("click", () => {
        open = (open === b.dataset.g) ? "" : b.dataset.g; draw();
      }));
      document.querySelectorAll("[data-save]").forEach(b => b.addEventListener("click", () => {
        const patch = {};
        document.querySelectorAll("[data-c]").forEach(i => { patch[i.dataset.c] = i.value; });
        Rooh.texts.setMany(patch);
        if (Rooh.applyBrand) Rooh.applyBrand();
        audit.log(auth.user().name, "Updated the app content (" + b.dataset.save + ")");
        ui.toast("Saved — the whole app now uses your wording", "ok");
        draw();
        ui.topbar();
      }));
      document.querySelectorAll("[data-creset]").forEach(b => b.addEventListener("click", () => {
        Rooh.texts.reset(b.dataset.creset);
        ui.toast("Original wording restored", "ok");
        draw();
      }));
      Motion.mount(document.getElementById("cBody"));
    }

    document.getElementById("cQ").addEventListener("input", (e) => { q = e.target.value; draw(); });
    document.getElementById("cExport").addEventListener("click", () => {
      ui.download("rooh-content.json", JSON.stringify(Rooh.texts.export(), null, 2), "application/json");
    });
    document.getElementById("cResetAll").addEventListener("click", async () => {
      if (!await ui.confirmBox({ title: "Restore all original wording?", message: "Every word you have typed here goes back to the wording Rooh came with.", danger: true })) return;
      Rooh.texts.resetAll();
      if (Rooh.applyBrand) Rooh.applyBrand();
      audit.log(auth.user().name, "Restored all original app wording");
      ui.toast("Original wording restored", "ok");
      draw();
    });
    draw();
  }

  /* ---------------- anonymous message trace ----------------
     Members can write to one another without their name being
     shown to recipients. Every message carries a three-tier linked
     reference:
       SND-XXXXXX: Sender's private receipt (held only by the author)
       RCV-XXXXXX: Recipient's delivery code (shown in notifications)
       ADM-XXXXXX: Admin master trace ID (recorded in system audit)
     This administrator view correlates all codes, preserves accountability,
     and allows tracking status & follow-up notes.
     ---------------------------------------------------------- */
  function renderMessages(host) {
    let filterStatus = "all";
    const all = audit.all().filter(a =>
      a.kind === "anon" ||
      a.kind === "anon_trace" ||
      (a.code && (a.code.startsWith("ADM-") || a.code.startsWith("SND-") || a.code.startsWith("RCV-") || a.code.startsWith("RM-")))
    );

    host.innerHTML =
      '<div class="glass card-lg" data-reveal><div class="kicker">Three-Tier Anonymous Message Trace</div>' +
      '<p class="muted mt-8" style="line-height:1.7">Recipients only see their delivery reference (<span class="code tiny">RCV-</span>). Senders receive a private submission receipt (<span class="code tiny">SND-</span>). The Administrator can search any reference code to look up the true author, update case status, and maintain administrative follow-up notes.</p>' +
      '<div class="row-between mt-14"><input class="input f1" id="mCode" placeholder="🔍 Search by Code (ADM-, SND-, RCV-, RM-), sender, recipient or keyword..."></div>' +
      '<div class="chips mt-10" id="mFilters">' +
      [['all', 'All Messages'], ['delivered', 'Delivered'], ['acknowledged', 'Acknowledged'], ['under_review', 'Under Review'], ['resolved', 'Resolved']].map(f =>
        '<button class="tab-chip ' + (filterStatus === f[0] ? 'active' : '') + '" data-st="' + f[0] + '">' + f[1] + '</button>'
      ).join("") +
      '</div>' +
      '<div class="tiny faint mt-8">' + all.length + ' anonymous message(s) recorded in audit history</div></div>' +
      '<div class="stack mt-14" id="mList"></div>';

    document.querySelectorAll("#mFilters button").forEach(b => b.addEventListener("click", () => {
      filterStatus = b.dataset.st;
      document.querySelectorAll("#mFilters button").forEach(x => x.classList.toggle("active", x.dataset.st === filterStatus));
      draw();
    }));

    function draw() {
      const q = (document.getElementById("mCode").value || "").trim().toLowerCase();
      const list = all.filter(a => {
        const curStatus = a.status || "delivered";
        if (filterStatus !== "all" && curStatus !== filterStatus) return false;
        if (!q) return true;
        return (a.code || "").toLowerCase().includes(q) ||
          (a.admCode || "").toLowerCase().includes(q) ||
          (a.sndCode || "").toLowerCase().includes(q) ||
          (a.rcvCode || "").toLowerCase().includes(q) ||
          (a.senderName || "").toLowerCase().includes(q) ||
          (a.title || "").toLowerCase().includes(q) ||
          (a.message || "").toLowerCase().includes(q) ||
          (a.recipientNames || []).join(" ").toLowerCase().includes(q) ||
          curStatus.toLowerCase().includes(q);
      });

      const stPills = {
        delivered: '<span class="pill sm">Delivered</span>',
        received: '<span class="pill sm">Received</span>',
        acknowledged: '<span class="pill sm blue">Acknowledged</span>',
        under_review: '<span class="pill sm amber">Under Review</span>',
        resolved: '<span class="pill sm green">Resolved</span>'
      };

      document.getElementById("mList").innerHTML = list.slice(0, 80).map((a, i) => {
        const admCode = a.admCode || a.code || "—";
        const sndCode = a.sndCode || "—";
        const rcvCode = a.rcvCode || "—";
        const curStatus = a.status || "delivered";
        const notes = Array.isArray(a.notes) ? a.notes : [];

        return '<div class="glass card anon-trace" data-reveal="left" style="--i:' + (i % 12) + ';border-left:3px solid var(--gold)">' +
          '<div class="row-between flex-wrap gap-8">' +
          '<div class="row gap-8 flex-wrap">' +
          '<span class="pill sm gold">Admin Trace: <b>' + ui.esc(admCode) + '</b></span>' +
          (rcvCode !== "—" ? '<span class="pill sm">Recipient: ' + ui.esc(rcvCode) + '</span>' : '') +
          (sndCode !== "—" ? '<span class="pill sm">Sender Receipt: ' + ui.esc(sndCode) + '</span>' : '') +
          '</div>' +
          '<div class="row gap-8">' +
          (stPills[curStatus] || '<span class="pill sm">' + ui.esc(curStatus) + '</span>') +
          '<span class="when tiny faint">' + ui.relTime(a.at) + '</span>' +
          '</div>' +
          '</div>' +

          '<div style="font-weight:700;font-size:16px;margin-top:10px">' + ui.esc(a.title || "(no title)") + '</div>' +
          '<div class="mt-8 p-12 glass round text-preview" style="background:rgba(255,255,255,0.03);white-space:pre-wrap;line-height:1.6">' + ui.esc(a.message || "") + '</div>' +

          '<div class="gold-line" style="margin:12px 0"></div>' +
          '<div class="grid grid-2 gap-10">' +
          '<div class="kv"><span class="k">True Sender</span><span class="v" style="font-weight:700;color:var(--gold)">' + ui.esc(a.senderName || "Unknown") + '</span></div>' +
          '<div class="kv"><span class="k">Sent To</span><span class="v clip">' + ui.esc((a.recipientNames || []).join(", ") || (a.recipients || []).length + " member(s)") + '</span></div>' +
          '<div class="kv"><span class="k">Dispatched At</span><span class="v">' + new Date(a.at).toLocaleString() + '</span></div>' +
          '<div class="kv"><span class="k">Case Status</span><span class="v font-bold">' + ui.esc(curStatus.replace("_", " ")) + '</span></div>' +
          '</div>' +

          // Admin action buttons
          '<div class="row-between mt-12 pt-8" style="border-top:1px dashed rgba(255,255,255,0.08);gap:8px;flex-wrap:wrap">' +
          '<div class="row gap-6 flex-wrap">' +
          (curStatus !== "acknowledged" ? '<button class="btn btn-sm m-st-btn" data-id="' + a.id + '" data-st="acknowledged">Mark Acknowledged</button>' : '') +
          (curStatus !== "under_review" ? '<button class="btn btn-sm m-st-btn" data-id="' + a.id + '" data-st="under_review">Mark Under Review</button>' : '') +
          (curStatus !== "resolved" ? '<button class="btn btn-sm btn-primary m-st-btn" data-id="' + a.id + '" data-st="resolved">Mark Resolved</button>' : '') +
          '</div>' +
          '<div class="row gap-6">' +
          '<button class="btn btn-sm m-add-note" data-id="' + a.id + '">＋ Add Case Note</button>' +
          (a.senderId ? '<button class="btn btn-sm btn-ghost" data-nav="#/directory/' + a.senderId + '">Sender Profile →</button>' : "") +
          '</div>' +
          '</div>' +

          // Admin notes thread if present
          (notes.length ? '<div class="mt-10 p-10 glass round" style="background:rgba(212,175,55,0.05);border:1px solid rgba(212,175,55,0.15)">' +
            '<div class="tiny kicker mb-6">Administrative Case Notes (' + notes.length + ')</div>' +
            notes.map(n => '<div class="tiny mt-4 pb-4" style="border-bottom:1px solid rgba(255,255,255,0.05)">' +
              '<span class="faint">' + new Date(n.at).toLocaleString() + ' by <b>' + ui.esc(n.who || "Admin") + '</b>:</span> ' +
              '<span>' + ui.esc(n.text || "") + '</span>' +
              '</div>').join("") +
            '</div>' : '') +

          '</div>';
      }).join("") || ui.empty("🎭", "No anonymous messages", "No messages match your search criteria.");

      // Wire status transitions
      document.querySelectorAll(".m-st-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.id;
          const newStatus = btn.dataset.st;
          const item = all.find(x => x.id === id);
          if (!item) return;
          item.status = newStatus;
          audit.update(id, { status: newStatus });
          audit.log(auth.user().name, "Updated anonymous message " + (item.admCode || item.code) + " status to " + newStatus);
          ui.toast("Case status updated to " + newStatus.replace("_", " "), "ok");
          draw();
        });
      });

      // Wire add case note
      document.querySelectorAll(".m-add-note").forEach(btn => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.id;
          const item = all.find(x => x.id === id);
          if (!item) return;
          ui.modal({
            title: "Add Case Note",
            subtitle: "Case " + (item.admCode || item.code),
            body: '<div class="field"><label class="lbl">Administrative Note</label>' +
              '<textarea class="input" id="mNoteText" style="min-height:90px" placeholder="Enter confidential follow-up observations or resolution details..."></textarea></div>',
            onOk: () => {
              const text = (document.getElementById("mNoteText").value || "").trim();
              if (!text) return;
              const notes = Array.isArray(item.notes) ? item.notes.slice() : [];
              notes.push({ who: auth.user().name, at: Date.now(), text: text });
              item.notes = notes;
              audit.update(id, { notes: notes });
              audit.log(auth.user().name, "Added note to anonymous case " + (item.admCode || item.code));
              ui.toast("Note recorded", "ok");
              ui.closeModal();
              draw();
            }
          });
        });
      });

      // Wire sender profile navigation
      document.querySelectorAll("[data-nav]").forEach(b => b.addEventListener("click", () => {
        Rooh.nav(b.dataset.nav); Rooh.route();
      }));

      Motion.mount(document.getElementById("mList"));
    }

    document.getElementById("mCode").addEventListener("input", draw);
    draw();
  }

  /* ---------------- system ---------------- */
  function renderSys(host) {
    host.innerHTML =
      '<div class="glass card-lg" data-reveal><div class="kicker">Roster sync</div>' +
      '<p class="muted mt-8">Safely add anyone new from the master roster file. Passwords, works and — most importantly — every profile you have edited inside the app are left exactly as they are.</p>' +
      '<button class="btn btn-primary mt-14" id="sSync">Sync roster now</button></div>' +
      '<div class="glass card-lg mt-14" data-reveal><div class="kicker">Data & Export</div>' +
      '<div class="grid grid-2 mt-8"><button class="btn" id="sExRoster">⬇︎ Export live roster (CSV)</button>' +
      '<button class="btn" id="sExAll">⬇︎ Backup everything (JSON)</button></div>' +
      '<div class="grid grid-2 mt-8"><button class="btn btn-primary" id="sExEvery">⬇︎ Download everything (roster + files)</button>' +
      '<button class="btn" id="sExJson">⬇︎ Full member details (JSON)</button></div>' +
      '<button class="btn btn-block mt-8" id="sImport">⬆︎ Restore from a backup file</button>' +
      '<p class="hint mt-8">Every work, booking, notice and profile is saved the moment it is created, and a second mirror copy is kept so a redeploy never loses anything. The roster file is rebuilt after each change, so what you download is always current.</p></div>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="kicker">Sample data</div>' +
      '<p class="muted mt-8">Rooh now starts empty — no sample duties, notices, events, albums, books or vehicles. The people from the roster are always kept.</p>' +
      '<div class="grid grid-2 mt-14"><button class="btn" id="sClearDemo">🧽 Clear sample content again</button>' +
      '<button class="btn" id="sUndoDemo">↺ Put the cleared items back</button></div></div>' +

      '<div class="glass card-lg mt-14" data-reveal><div class="kicker">Housekeeping</div>' +
      '<p class="muted mt-8">Clear notices that have expired, events already past, notifications already read and old records. Members, duties, photos and the chronicle are never touched.</p>' +
      '<div class="grid grid-2 mt-14"><button class="btn" id="sClean">🧹 Clear expired items…</button>' +
      '<button class="btn" id="sCleanAll">🧽 Clear everything older than 30 days</button></div></div>' +
      '<div class="glass card-lg mt-14" style="border-color:rgba(232, 143, 160, 0.4)" data-reveal><div class="kicker" style="color:var(--rose)">Danger Zone</div>' +
      '<button class="btn btn-danger mt-14" id="sReset">Factory reset system</button>' +
      '<p class="hint mt-8">Wipes all data, users, works and photos. Returns to the original seed state.</p></div>';

    document.getElementById("sSync").addEventListener("click", () => {
      const r = util.syncRoster();
      ui.toast("Sync complete: " + r.added + " added, " + r.updated + " updated, " + (r.skipped || 0) + " edited profiles protected", "ok");
      audit.log(auth.user().name, "Ran roster sync");
    });
    document.getElementById("sExRoster").addEventListener("click", () => {
      ui.download("roster.csv", util.rosterCSV(), "text/csv");
      audit.log(auth.user().name, "Exported the live roster file");
    });
    document.getElementById("sExAll").addEventListener("click", () => {
      const db = { _exported: new Date().toISOString(), _app: "Rooh" };
      ["users", "duties", "notices", "events", "albums", "photos", "prayers", "library", "notes",
       "docs", "vehicles", "bookings", "notifs", "audit", "chronicle", "settings"].forEach(c => db[c] = store.get(c));
      ui.download("rooh-backup.json", JSON.stringify(db, null, 2), "application/json");
      audit.log(auth.user().name, "Exported full database backup");
    });
    document.getElementById("sImport").addEventListener("click", () => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = "application/json,.json";
      inp.addEventListener("change", () => {
        const f = inp.files[0]; if (!f) return;
        const fr = new FileReader();
        fr.onload = async () => {
          let db;
          try { db = JSON.parse(fr.result); } catch (e) { ui.toast("That file is not a Rooh backup.", "err"); return; }
          if (!db || !db.users) { ui.toast("That file is not a Rooh backup.", "err"); return; }
          if (!await ui.confirmBox({ title: "Restore this backup?", message: "Everything currently in the app will be replaced by the contents of this file.", danger: true })) return;
          Object.keys(db).forEach(c => { if (Array.isArray(db[c])) store.set(c, db[c]); });
          util.refreshRosterFile();
          audit.log(auth.user().name, "Restored the system from a backup file");
          ui.toast("Backup restored", "ok");
          setTimeout(() => location.reload(), 700);
        };
        fr.readAsText(f);
      });
      inp.click();
    });
    document.getElementById("sClearDemo").addEventListener("click", async () => {
      if (!await ui.confirmBox({ title: "Clear all content?", message: "Duties, notices, events, albums, photos, prayers, library, documents, notes, vehicles and bookings are emptied. Members, roles and settings are kept, and a copy is stored so it can be put back.", danger: true })) return;
      const n = util.clearDemoContent(true);
      audit.log(auth.user().name, "Cleared " + n + " content item(s)");
      ui.toast("Cleared " + n + " item(s)", "ok");
      Rooh.route();
    });
    document.getElementById("sUndoDemo").addEventListener("click", async () => {
      if (!await ui.confirmBox({ title: "Put the cleared items back?", message: "The last cleared set of content is written back into the app." })) return;
      const n = util.restoreDemoContent();
      audit.log(auth.user().name, "Restored " + n + " previously cleared item(s)");
      ui.toast(n ? "Restored " + n + " item(s)" : "Nothing stored to restore", n ? "ok" : "err");
      Rooh.route();
    });
    document.getElementById("sExEvery").addEventListener("click", () => Rooh.downloadEverything());
    document.getElementById("sExJson").addEventListener("click", () => {
      ui.download("rooh-members-" + util.todayStr() + ".json", util.rosterJSON(), "application/json");
      audit.log(auth.user().name, "Downloaded the full member details file");
    });
    document.getElementById("sClean").addEventListener("click", () => Rooh.cleanupSheet());
    document.getElementById("sCleanAll").addEventListener("click", async () => {
      const total = Rooh.maintain.total(30);
      if (!total) { ui.toast("Nothing has expired yet.", "ok"); return; }
      if (!await ui.confirmBox({ title: "Clear " + total + " old item(s)?", message: "Expired notices, past events, read notifications, finished bookings and audit lines over 90 days will be removed.", danger: true })) return;
      const out = Rooh.maintain.purge(null, 30);
      audit.log(auth.user().name, "Cleared expired data: " + JSON.stringify(out));
      ui.toast("Cleared " + total + " item(s)", "ok");
      Rooh.route();
    });
    document.getElementById("sReset").addEventListener("click", async () => {
      /* with a real backend the house data is on the server: a factory
         reset here would only wipe this device's copy, so it is refused */
      if (store.remote) {
        ui.toast("Factory Reset is switched off while Supabase is the backend.", "err");
        return;
      }
      if (!await ui.confirmBox({ title: "Factory Reset?", message: "This will destroy all live data and restore the demo seed. Are you absolutely sure?", danger: true })) return;
      store.reset();
      auth.signOut();
      location.hash = "#/";
      location.reload();
    });
  }

  /* ---------------- backend (Supabase · Cloudflare R2 · Resend) ----------------
     The console itself lives in js/migrate.js so this file stays as it
     was; the tab simply opens it. */
  function renderBackend(host) {
    if (Rooh.backendPanel) Rooh.backendPanel(host);
    else host.innerHTML = '<div class="glass card">js/migrate.js is not loaded, so the Backend console is unavailable.</div>';
  }

  /* ---------------- audit ---------------- */
  function renderAudit(host) {
    const list = audit.all().slice(0, 100);
    host.innerHTML = '<div class="stack" data-reveal>' +
      (list.map((a, i) => '<div class="audit-row" data-reveal="left" style="--i:' + (i % 15) + '"><div class="row-between"><b>' + ui.esc(a.who) + '</b><span class="when">' + ui.relTime(a.at) + '</span></div>' +
        '<div class="muted mt-8">' + ui.esc(a.action) + '</div></div>').join("") || ui.empty("🗂️", "No audit logs")) +
      '</div>';
  }

})();
