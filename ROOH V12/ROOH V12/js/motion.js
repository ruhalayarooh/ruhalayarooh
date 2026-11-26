/* ============================================================
   Rooh — Motion engine
   One small library that powers every animation in the app:
     • scroll reveal        [data-reveal]
     • scroll-linked fade   [data-fade]      (directory feed)
     • parallax             [data-parallax]
     • lottie stages        [data-lottie]
     • number counters      [data-count]
     • pointer/touch tilt   [data-tilt]
     • flip cards, ripples, swipe, haptics, scroll progress
   All of it is touch-first and respects reduced-motion.
   ============================================================ */
(function () {
  "use strict";

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const anims = [];            // live lottie instances
  let parallaxEls = [];
  let fadeEls = [];
  let ticking = false;
  let lastY = 0;

  /* ---------- lottie ---------- */
  function fallback(el) {
    el.innerHTML = '<div class="lottie-fallback"><i class="lf-ring"></i><i class="lf-ring"></i><i class="lf-ring"></i></div>';
  }

  function mountLottie(el) {
    if (el.dataset.lottieMounted === "1") return;
    el.dataset.lottieMounted = "1";
    const name = el.dataset.lottie;
    const builder = window.ROOH_LOTTIE && window.ROOH_LOTTIE[name];
    if (!builder || !window.lottie || reduce) { fallback(el); return; }
    try {
      const anim = window.lottie.loadAnimation({
        container: el,
        renderer: "svg",
        loop: el.dataset.lottieLoop !== "false",
        autoplay: true,
        animationData: builder(),
        rendererSettings: { preserveAspectRatio: el.dataset.lottieFit || "xMidYMid slice", progressiveLoad: true }
      });
      if (el.dataset.lottieSpeed) anim.setSpeed(parseFloat(el.dataset.lottieSpeed));
      anims.push(anim);
    } catch (e) {
      console.warn("Rooh: lottie fallback for", name, e);
      fallback(el);
    }
  }

  function mountLotties(root) {
    (root || document).querySelectorAll("[data-lottie]").forEach(mountLottie);
  }

  function destroyLotties() {
    while (anims.length) { try { anims.pop().destroy(); } catch (e) {} }
    document.querySelectorAll("#view [data-lottie]").forEach(el => { el.dataset.lottieMounted = ""; });
  }

  /* ---------- scroll reveal ---------- */
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }) : null;

  function reveal(root) {
    const els = (root || document).querySelectorAll("[data-reveal]:not(.in)");
    els.forEach((el, i) => {
      if (!el.style.getPropertyValue("--i")) el.style.setProperty("--i", (i % 12));
      if (io) io.observe(el); else el.classList.add("in");
    });
  }

  /* ---------- scroll-linked fade (directory) ---------- */
  function collectFades(root) {
    fadeEls = Array.from(document.querySelectorAll("[data-fade]"));
    applyFades();
  }

  function applyFades() {
    if (!fadeEls.length || reduce) return;
    const vh = window.innerHeight;
    const mid = vh * 0.5;
    for (let i = 0; i < fadeEls.length; i++) {
      const el = fadeEls[i];
      const r = el.getBoundingClientRect();
      if (r.bottom < -240 || r.top > vh + 240) { el.style.opacity = "0"; continue; }
      const c = r.top + r.height / 2;
      const d = Math.abs(c - mid) / (vh * 0.72);        // 0 at centre → 1 near edges
      const t = clamp(d, 0, 1);
      const op = clamp(1 - Math.pow(t, 1.9), 0.08, 1);
      const dir = c < mid ? -1 : 1;                     // above vs below centre
      const rx = dir * t * 14;                          // 3D tilt away from centre
      const ty = dir * t * 46;                          // drift off vertically
      const sc = 1 - t * 0.12;
      el.style.opacity = op.toFixed(3);
      el.style.transform = "perspective(900px) rotateX(" + rx.toFixed(2) + "deg) translate3d(0," + ty.toFixed(1) + "px,0) scale(" + sc.toFixed(3) + ")";
      el.style.filter = "none";
    }
  }

  /* ---------- parallax ---------- */
  function collectParallax() {
    parallaxEls = Array.from(document.querySelectorAll("[data-parallax]")).map(el => ({
      el, speed: parseFloat(el.dataset.parallax) || 0.1,
      local: el.hasAttribute("data-parallax-local")
    }));
    applyParallax();
  }

  function applyParallax() {
    if (reduce) return;
    const y = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight;
    for (let i = 0; i < parallaxEls.length; i++) {
      const p = parallaxEls[i];
      if (p.local) {
        const r = p.el.parentElement ? p.el.parentElement.getBoundingClientRect() : p.el.getBoundingClientRect();
        const rel = (r.top + r.height / 2 - vh / 2) / vh;      // -1 … 1
        p.el.style.transform = "translate3d(0," + (rel * p.speed * 190).toFixed(1) + "px,0)";
      } else {
        p.el.style.transform = "translate3d(0," + (-y * p.speed).toFixed(1) + "px,0)";
      }
    }
  }

  /* ---------- counters ---------- */
  function counters(root) {
    (root || document).querySelectorAll("[data-count]").forEach(el => {
      const target = parseFloat(el.dataset.count) || 0;
      if (reduce) { el.textContent = target; return; }
      const dur = 900 + Math.min(600, target * 8);
      const t0 = performance.now();
      el.classList.add("pop");
      (function step(now) {
        const k = clamp((now - t0) / dur, 0, 1);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(target * e).toString();
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  /* ---------- tilt ---------- */
  function tilt(root) {
    if (reduce) return;
    (root || document).querySelectorAll("[data-tilt]").forEach(el => {
      if (el.dataset.tiltOn === "1") return;
      el.dataset.tiltOn = "1";
      el.classList.add("tilt");
      const max = parseFloat(el.dataset.tilt) || 9;
      const move = (x, y) => {
        const r = el.getBoundingClientRect();
        const px = (x - r.left) / r.width - 0.5;
        const py = (y - r.top) / r.height - 0.5;
        el.style.transform = "perspective(1000px) rotateY(" + (px * max * 2).toFixed(2) + "deg) rotateX(" +
          (-py * max * 2).toFixed(2) + "deg) translateZ(0)";
      };
      const reset = () => { el.style.transform = "perspective(1000px)"; };
      el.addEventListener("pointermove", e => move(e.clientX, e.clientY));
      el.addEventListener("pointerleave", reset);
      el.addEventListener("touchmove", e => {
        if (e.touches[0]) move(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      el.addEventListener("touchend", reset);
      // device tilt (phones) — subtle
      if (window.DeviceOrientationEvent && el.dataset.tiltGyro === "1") {
        window.addEventListener("deviceorientation", ev => {
          const g = clamp((ev.gamma || 0) / 30, -1, 1), b = clamp(((ev.beta || 0) - 40) / 30, -1, 1);
          el.style.transform = "perspective(1000px) rotateY(" + (g * max).toFixed(2) + "deg) rotateX(" + (-b * max).toFixed(2) + "deg)";
        }, true);
      }
    });
  }

  /* ---------- ripple + press feedback ---------- */
  document.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest(".btn, .tab-btn, .mod-tile, .tab-chip");
    if (!btn || reduce) return;
    const r = btn.getBoundingClientRect();
    const d = Math.max(r.width, r.height);
    const s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = d + "px";
    s.style.left = (e.clientX - r.left - d / 2) + "px";
    s.style.top = (e.clientY - r.top - d / 2) + "px";
    btn.appendChild(s);
    setTimeout(() => s.remove(), 620);
  });

  /* ---------- swipe ---------- */
  function swipe(el, handlers) {
    let x0 = 0, y0 = 0, t0 = 0;
    el.addEventListener("touchstart", e => {
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
    }, { passive: true });
    el.addEventListener("touchend", e => {
      const t = e.changedTouches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0, dt = Date.now() - t0;
      if (dt > 700) return;
      if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0 && handlers.left) handlers.left();
        if (dx > 0 && handlers.right) handlers.right();
      } else if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.4) {
        if (dy < 0 && handlers.up) handlers.up();
        if (dy > 0 && handlers.down) handlers.down();
      }
    }, { passive: true });
  }

  function haptic(ms) { try { navigator.vibrate && navigator.vibrate(ms || 12); } catch (e) {} }

  /* ---------- scroll orchestration ---------- */
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || 0;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const bar = document.getElementById("scrollProgress");
      if (bar) bar.style.width = (h > 0 ? clamp(y / h, 0, 1) * 100 : 0) + "%";

      const top = document.getElementById("topbar");
      const tab = document.getElementById("tabbar");
      if (top && !document.body.classList.contains("no-autohide")) {
        const down = y > lastY + 6 && y > 120;
        const up = y < lastY - 6;
        if (down) { top.classList.add("hidden"); if (window.innerWidth < 1020 && tab) tab.classList.add("hidden"); }
        if (up) { top.classList.remove("hidden"); if (tab) tab.classList.remove("hidden"); }
      }
      lastY = y;
      applyParallax();
      applyFades();
      ticking = false;
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => { applyParallax(); applyFades(); }, { passive: true });

  /* ---------- flip cards ---------- */
  function flips(root) {
    (root || document).querySelectorAll(".flip").forEach(el => {
      if (el.dataset.flipOn === "1") return;
      el.dataset.flipOn = "1";
      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      const toggle = () => { el.classList.toggle("on"); haptic(14); };
      el.addEventListener("click", (e) => {
        if (e.target.closest("a, button:not(.flip-btn)")) return;
        toggle();
      });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });
    });
  }

  /* ============================================================
     LIVE BACKDROP  — the new login / guest animation.
     A real-time canvas: drifting light motes, a slow aurora sweep
     and constellation threads that answer to touch and tilt.
     Nothing is downloaded; it draws itself and pauses when hidden.
     ============================================================ */
  function liveBackdrop(host, opts) {
    if (!host) return { destroy() {} };
    const o = opts || {};
    const cv = document.createElement("canvas");
    cv.className = "live-canvas";
    host.appendChild(cv);
    const ctx = cv.getContext("2d");
    let w = 0, h = 0, raf = 0, t = 0, alive = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pointer = { x: .5, y: .5, on: false };
    const COUNT = reduce ? 18 : (window.innerWidth < 520 ? 44 : 74);
    const dots = [];

    function size() {
      w = host.clientWidth || window.innerWidth;
      h = host.clientHeight || window.innerHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      cv.style.width = w + "px"; cv.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function build() {
      dots.length = 0;
      for (let i = 0; i < COUNT; i++) {
        dots.push({
          x: Math.random(), y: Math.random(),
          r: 0.6 + Math.random() * 2.1,
          vx: (Math.random() - .5) * 0.00035,
          vy: -0.00016 - Math.random() * 0.00042,
          hue: Math.random() < .34 ? 198 : (Math.random() < .5 ? 42 : 214),
          ph: Math.random() * 6.28
        });
      }
    }
    function frame() {
      if (!alive) return;
      t += 0.006;
      ctx.clearRect(0, 0, w, h);

      /* aurora ribbons — two slow, breathing bands of light */
      for (let b = 0; b < 2; b++) {
        const yy = h * (0.34 + b * 0.26) + Math.sin(t * (0.7 + b * .35)) * h * 0.06;
        const g = ctx.createLinearGradient(0, yy - 120, w, yy + 120);
        const a = (b ? 0.055 : 0.085) * (o.strength || 1);
        g.addColorStop(0, "rgba(125,211,252,0)");
        g.addColorStop(0.35, "rgba(125,211,252," + a + ")");
        g.addColorStop(0.6, "rgba(232,198,122," + (a * 0.8) + ")");
        g.addColorStop(1, "rgba(56,189,248,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 26) {
          const y = yy + Math.sin((x / w) * 5.6 + t * (1.1 + b) ) * (26 + b * 16);
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        for (let x = w; x >= 0; x -= 26) {
          const y = yy + 96 + Math.sin((x / w) * 4.2 + t * (0.9 + b)) * (22 + b * 14);
          ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.fill();
      }

      /* motes + the threads between them */
      const px = pointer.x * w, py = pointer.y * h;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        d.x += d.vx + Math.sin(t + d.ph) * 0.00016;
        d.y += d.vy;
        if (d.y < -0.05) { d.y = 1.05; d.x = Math.random(); }
        if (d.x < -0.05) d.x = 1.05; if (d.x > 1.05) d.x = -0.05;
        const X = d.x * w, Y = d.y * h;
        const near = pointer.on ? Math.max(0, 1 - Math.hypot(X - px, Y - py) / 190) : 0;
        const glow = 0.30 + 0.42 * (0.5 + 0.5 * Math.sin(t * 2 + d.ph)) + near * 0.5;
        ctx.beginPath();
        ctx.fillStyle = "hsla(" + d.hue + ",85%,74%," + Math.min(glow, 1) + ")";
        ctx.arc(X, Y, d.r * (1 + near * 1.5), 0, 6.2832);
        ctx.fill();
        for (let j = i + 1; j < dots.length; j++) {
          const e = dots[j];
          const dx = (d.x - e.x) * w, dy = (d.y - e.y) * h;
          const dist = Math.hypot(dx, dy);
          if (dist < 108) {
            ctx.strokeStyle = "rgba(147,197,253," + (0.12 * (1 - dist / 108) + near * 0.10) + ")";
            ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(e.x * w, e.y * h); ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(frame);
    }
    function move(e) {
      const p = e.touches ? e.touches[0] : e;
      const r = host.getBoundingClientRect();
      pointer.x = (p.clientX - r.left) / (r.width || 1);
      pointer.y = (p.clientY - r.top) / (r.height || 1);
      pointer.on = true;
    }
    const leave = () => { pointer.on = false; };
    size(); build(); frame();
    window.addEventListener("resize", size, { passive: true });
    host.addEventListener("pointermove", move, { passive: true });
    host.addEventListener("touchmove", move, { passive: true });
    host.addEventListener("pointerleave", leave, { passive: true });
    host.addEventListener("touchend", leave, { passive: true });
    return {
      destroy() {
        alive = false; cancelAnimationFrame(raf);
        window.removeEventListener("resize", size);
        if (cv.parentNode) cv.parentNode.removeChild(cv);
      }
    };
  }

  /* ---------- touch feel: ripple + press on everything tappable ---------- */
  const TAPPABLE = "button, .row, .mod-tile, .stat, .pcard, .album, .glass.card, .tab-chip, .game-card, .kind-tile, .duty-card, .veh-card, [data-nav], .check";
  function touchify(root) {
    (root || document).querySelectorAll(TAPPABLE).forEach(el => {
      if (el.dataset.tapOn === "1") return;
      el.dataset.tapOn = "1";
      el.classList.add("tapable");
      if (getComputedStyle(el).position === "static") el.classList.add("tapable-rel");
      el.addEventListener("pointerdown", (e) => {
        el.classList.add("tapping");
        if (reduce) return;
        const r = el.getBoundingClientRect();
        const s = document.createElement("span");
        s.className = "tap-ripple";
        const size = Math.max(r.width, r.height) * 1.1;
        s.style.width = s.style.height = size + "px";
        s.style.left = ((e.clientX || r.left + r.width / 2) - r.left - size / 2) + "px";
        s.style.top = ((e.clientY || r.top + r.height / 2) - r.top - size / 2) + "px";
        el.appendChild(s);
        setTimeout(() => s.remove(), 620);
      }, { passive: true });
      ["pointerup", "pointercancel", "pointerleave"].forEach(ev =>
        el.addEventListener(ev, () => el.classList.remove("tapping"), { passive: true }));
    });
  }

  /* ---------- scroll feel: soft depth on every card as it passes ---------- */
  function scrollDepth(root) {
    (root || document).querySelectorAll(".glass, .row, .pcard, .stat, .mod-tile, .album")
      .forEach(el => el.classList.add("scroll-depth"));
  }

  /* ---------- pointer spotlight on premium cards ---------- */
  function spotlight(root) {
    if (reduce) return;
    (root || document).querySelectorAll(".mod-tile, .stat, .duty-card, .lib-portal-card, .about-narrative-card").forEach(el => {
      if (el.dataset.spotOn === "1") return;
      el.dataset.spotOn = "1";
      el.classList.add("spot-card");
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", ((e.clientX - r.left) / (r.width || 1) * 100).toFixed(1) + "%");
        el.style.setProperty("--my", ((e.clientY - r.top) / (r.height || 1) * 100).toFixed(1) + "%");
      }, { passive: true });
    });
  }

  /* ---------- public API ---------- */
  function mount(root) {
    mountLotties(root);
    reveal(root);
    counters(root);
    tilt(root);
    flips(root);
    touchify(root);
    spotlight(root);
    scrollDepth(root);
    collectParallax();
    collectFades();
    // second pass after layout settles (fonts / images)
    setTimeout(() => { collectParallax(); collectFades(); reveal(root); touchify(root); spotlight(root); }, 220);
  }

  window.Motion = {
    mount, reveal, counters, tilt, flips, swipe, haptic, touchify, scrollDepth, liveBackdrop,
    destroyLotties, mountLotties, applyFades, applyParallax, reduce,
    scrollTop() { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); },
    /** count up a single element later (used by live refreshes) */
    count(el, to) { el.dataset.count = to; counters(el.parentElement || document); }
  };
})();
