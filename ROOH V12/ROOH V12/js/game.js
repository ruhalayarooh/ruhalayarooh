/* ============================================================
   DutyBoard — Mini-game arcade (no dependencies, touch + keyboard).
   Three self-contained games for free time / offline use:
     • sky      — "Sky Dash"      arcade flyer-shooter
     • brick     — "Brick Breaker" paddle / physics breakout
     • memory    — "Memory Match"  flip-card memory puzzle
   Each game exposes mount(container) -> { destroy() }.
   Backwards compatible: window.DutyBoardGame.mount(container) still
   mounts Sky Dash (used by offline.html).
   ============================================================ */
(function () {
  const PALETTE = {
    bg0: "#0a0613", bg1: "#1b1140", text: "#f3f0ff", dim: "#b8b0d6",
    purple: "#a78bfa", blue: "#60a5fa", pink: "#fb7185", gold: "#fbbf24",
    green: "#34d399"
  };

  /* ---------- small helpers ---------- */
  function el(tag, css, html) {
    const e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function bestKey(id) { return "dutyboard_game_best_" + id; }
  function getBest(id) { return +(localStorage.getItem(bestKey(id)) || 0); }
  function setBest(id, v) { try { localStorage.setItem(bestKey(id), v); } catch (e) {} }

  /* ============================================================
     GAME 1 — SKY DASH (arcade flyer + shooter)
     ============================================================ */
  function mountSky(container) {
    container.innerHTML = "";
    const wrap = el("div", "position:relative;width:100%;max-width:540px;margin:0 auto;");
    const canvas = el("canvas", "width:100%;display:block;border-radius:18px;background:linear-gradient(180deg,#1b1140,#0a0613);touch-action:manipulation;box-shadow:0 18px 50px rgba(0,0,0,.45);");
    const hud = el("div", "position:absolute;top:10px;left:14px;right:14px;display:flex;justify-content:space-between;font-weight:800;color:#f3f0ff;font-size:14px;text-shadow:0 2px 6px rgba(0,0,0,.5);pointer-events:none;",
      `<span id="gScore">0</span><span id="gBest"></span>`);
    const hint = el("div", "text-align:center;color:#b8b0d6;font-size:13px;margin-top:10px;",
      "Tap / click / Space to fly &amp; shoot · dodge the birds");
    wrap.appendChild(canvas); wrap.appendChild(hud); container.appendChild(wrap); container.appendChild(hint);

    const ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) { hint.textContent = "Game needs a modern browser."; return { destroy() {} }; }
    let W = 480, H = 320;
    function resize() {
      const cssW = Math.min(wrap.clientWidth || 480, 540);
      W = cssW; H = Math.round(cssW * 0.66);
      canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio;
      canvas.style.height = H + "px";
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    }
    resize(); window.addEventListener("resize", resize);

    let best = getBest("sky");
    const bestEl = hud.querySelector("#gBest"), scoreEl = hud.querySelector("#gScore");
    bestEl.textContent = "Best " + best;

    let player, bullets, foes, stars, score, alive, t, spawn;
    function reset() {
      player = { x: 70, y: H / 2, vy: 0, r: 13 };
      bullets = []; foes = []; stars = [];
      for (let i = 0; i < 30; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.4 });
      score = 0; alive = true; t = 0; spawn = 0;
      scoreEl.textContent = "0";
    }
    reset();

    function flap() {
      if (!alive) { reset(); return; }
      player.vy = -4.4;
      bullets.push({ x: player.x + 14, y: player.y, v: 7 });
    }
    canvas.addEventListener("pointerdown", flap);
    function keyf(e) { if (e.code === "Space" || e.key === " ") { e.preventDefault(); flap(); } }
    document.addEventListener("keydown", keyf);

    function circHit(a, b, rr) { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy < rr * rr; }

    function step() {
      t++;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,.5)";
      stars.forEach(s => { s.x -= s.s; if (s.x < 0) { s.x = W; s.y = Math.random() * H; } ctx.fillRect(s.x, s.y, s.s, s.s); });

      player.vy += 0.22; player.y += player.vy;
      if (player.y > H - player.r) { player.y = H - player.r; if (alive) die(); }
      if (player.y < player.r) { player.y = player.r; player.vy = 0; }

      spawn--;
      if (spawn <= 0 && alive) { foes.push({ x: W + 20, y: 30 + Math.random() * (H - 60), r: 14, v: 2 + Math.random() * 1.5 + score * 0.02 }); spawn = Math.max(36 - score, 16); }

      bullets.forEach(b => b.x += b.v);
      bullets = bullets.filter(b => b.x < W + 10);

      foes.forEach(f => { f.x -= f.v; });
      foes.forEach(f => {
        bullets.forEach(b => { if (!f.dead && circHit(f, b, f.r + 3)) { f.dead = true; b.dead = true; score++; scoreEl.textContent = score; } });
        if (alive && !f.dead && circHit(f, player, f.r + player.r - 4)) die();
      });
      bullets = bullets.filter(b => !b.dead);
      foes = foes.filter(f => !f.dead && f.x > -30);

      ctx.fillStyle = PALETTE.gold;
      bullets.forEach(b => { ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 7); ctx.fill(); });
      foes.forEach(f => {
        ctx.fillStyle = PALETTE.pink;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
        ctx.fillStyle = PALETTE.bg0;
        const w = Math.sin(t * 0.3) * 6;
        ctx.fillRect(f.x - 2, f.y - f.r - 2 + w, 4, 6);
      });
      ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(Math.max(-0.5, Math.min(0.6, player.vy * 0.06)));
      ctx.fillStyle = PALETTE.purple; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-12, -10); ctx.lineTo(-7, 0); ctx.lineTo(-12, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.blue; ctx.beginPath(); ctx.arc(2, 0, 4, 0, 7); ctx.fill();
      ctx.restore();

      if (!alive) {
        ctx.fillStyle = "rgba(10,6,19,.6)"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PALETTE.text; ctx.textAlign = "center";
        ctx.font = "800 24px system-ui,sans-serif"; ctx.fillText("Game Over", W / 2, H / 2 - 8);
        ctx.font = "600 14px system-ui,sans-serif"; ctx.fillText("Score " + score + " · tap to play again", W / 2, H / 2 + 18);
      }
      raf = requestAnimationFrame(step);
    }
    function die() {
      alive = false;
      if (score > best) { best = score; setBest("sky", best); bestEl.textContent = "Best " + best; }
    }
    let raf = requestAnimationFrame(step);
    return { destroy() { cancelAnimationFrame(raf); document.removeEventListener("keydown", keyf); window.removeEventListener("resize", resize); } };
  }

  /* ============================================================
     GAME 2 — BRICK BREAKER (paddle physics breakout)
     ============================================================ */
  function mountBrick(container) {
    container.innerHTML = "";
    const wrap = el("div", "position:relative;width:100%;max-width:540px;margin:0 auto;");
    const canvas = el("canvas", "width:100%;display:block;border-radius:18px;background:linear-gradient(180deg,#160d33,#0a0613);touch-action:none;box-shadow:0 18px 50px rgba(0,0,0,.45);cursor:pointer;");
    const hud = el("div", "position:absolute;top:10px;left:14px;right:14px;display:flex;justify-content:space-between;font-weight:800;color:#f3f0ff;font-size:14px;text-shadow:0 2px 6px rgba(0,0,0,.5);pointer-events:none;",
      `<span id="bScore">Score 0</span><span id="bLevel">Level 1</span><span id="bBest"></span>`);
    const hint = el("div", "text-align:center;color:#b8b0d6;font-size:13px;margin-top:10px;",
      "Move mouse / drag to steer the paddle · clear every brick");
    wrap.appendChild(canvas); wrap.appendChild(hud); container.appendChild(wrap); container.appendChild(hint);

    const ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) { hint.textContent = "Game needs a modern browser."; return { destroy() {} }; }

    let W = 480, H = 360;
    function resize() {
      const cssW = Math.min(wrap.clientWidth || 480, 540);
      W = cssW; H = Math.round(cssW * 0.75);
      canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio;
      canvas.style.height = H + "px";
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      if (paddle) paddle.y = H - 26;
    }
    const COLORS = [PALETTE.pink, PALETTE.gold, PALETTE.green, PALETTE.blue, PALETTE.purple];
    let paddle, ball, bricks, score, level, lives, running, launched;
    const scoreEl = hud.querySelector("#bScore"), levelEl = hud.querySelector("#bLevel"), bestEl = hud.querySelector("#bBest");
    let best = getBest("brick"); bestEl.textContent = "Best " + best;

    function buildBricks(lv) {
      const cols = 7, rows = Math.min(3 + lv, 6);
      const pad = 8, top = 46;
      const bw = (W - pad * (cols + 1)) / cols, bh = 18;
      const arr = [];
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++)
          arr.push({ x: pad + c * (bw + pad), y: top + r * (bh + pad), w: bw, h: bh, c: COLORS[r % COLORS.length], alive: true });
      return arr;
    }
    function resetBall() {
      launched = false;
      ball = { x: W / 2, y: H - 40, r: 7, vx: 0, vy: 0, sp: 4.4 + level * 0.5 };
    }
    function startLevel() {
      paddle = { x: W / 2 - 42, y: H - 26, w: 84, h: 12 };
      bricks = buildBricks(level);
      resetBall();
    }
    function fullReset() {
      score = 0; level = 1; lives = 3; running = true;
      scoreEl.textContent = "Score 0"; levelEl.textContent = "Level 1";
      startLevel();
    }
    resize(); window.addEventListener("resize", resize);
    fullReset();

    function launch() {
      if (!running) { fullReset(); return; }
      if (!launched) { launched = true; ball.vx = (Math.random() < 0.5 ? -1 : 1) * ball.sp * 0.6; ball.vy = -ball.sp; }
    }
    function movePaddle(clientX) {
      const r = canvas.getBoundingClientRect();
      const x = (clientX - r.left);
      paddle.x = Math.max(0, Math.min(W - paddle.w, x - paddle.w / 2));
      if (!launched) ball.x = paddle.x + paddle.w / 2;
    }
    function onMove(e) { const t = e.touches ? e.touches[0] : e; if (t) movePaddle(t.clientX); }
    function onDown(e) { const t = e.touches ? e.touches[0] : e; if (t) movePaddle(t.clientX); launch(); }
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("touchmove", onMove, { passive: true });
    canvas.addEventListener("mousedown", onDown);
    canvas.addEventListener("touchstart", onDown, { passive: true });
    function keyf(e) {
      if (e.code === "Space") { e.preventDefault(); launch(); }
      else if (e.key === "ArrowLeft") { paddle.x = Math.max(0, paddle.x - 28); if (!launched) ball.x = paddle.x + paddle.w / 2; }
      else if (e.key === "ArrowRight") { paddle.x = Math.min(W - paddle.w, paddle.x + 28); if (!launched) ball.x = paddle.x + paddle.w / 2; }
    }
    document.addEventListener("keydown", keyf);

    function step() {
      ctx.clearRect(0, 0, W, H);

      if (launched && running) {
        ball.x += ball.vx; ball.y += ball.vy;
        if (ball.x < ball.r) { ball.x = ball.r; ball.vx *= -1; }
        if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx *= -1; }
        if (ball.y < ball.r) { ball.y = ball.r; ball.vy *= -1; }
        // paddle
        if (ball.vy > 0 && ball.y + ball.r >= paddle.y && ball.y < paddle.y + paddle.h &&
            ball.x >= paddle.x - 4 && ball.x <= paddle.x + paddle.w + 4) {
          const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
          const ang = hit * 1.05;
          ball.vx = ball.sp * Math.sin(ang); ball.vy = -Math.abs(ball.sp * Math.cos(ang));
          ball.y = paddle.y - ball.r - 1;
        }
        // bricks
        bricks.forEach(b => {
          if (!b.alive) return;
          if (ball.x > b.x - ball.r && ball.x < b.x + b.w + ball.r && ball.y > b.y - ball.r && ball.y < b.y + b.h + ball.r) {
            b.alive = false; score += 10; scoreEl.textContent = "Score " + score;
            const overlapX = Math.min(ball.x - b.x, b.x + b.w - ball.x);
            const overlapY = Math.min(ball.y - b.y, b.y + b.h - ball.y);
            if (overlapX < overlapY) ball.vx *= -1; else ball.vy *= -1;
          }
        });
        // level cleared
        if (bricks.every(b => !b.alive)) { level++; levelEl.textContent = "Level " + level; startLevel(); }
        // missed
        if (ball.y > H + 20) {
          lives--;
          if (lives <= 0) { running = false; if (score > best) { best = score; setBest("brick", best); bestEl.textContent = "Best " + best; } }
          else resetBall();
        }
      }

      // draw bricks
      bricks.forEach(b => {
        if (!b.alive) return;
        ctx.fillStyle = b.c;
        roundRect(b.x, b.y, b.w, b.h, 5); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.18)"; roundRect(b.x, b.y, b.w, b.h / 2, 5); ctx.fill();
      });
      // paddle
      ctx.fillStyle = PALETTE.purple; roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6); ctx.fill();
      // ball
      ctx.fillStyle = PALETTE.text; ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, 7); ctx.fill();
      // lives
      ctx.fillStyle = PALETTE.pink;
      for (let i = 0; i < lives; i++) { ctx.beginPath(); ctx.arc(16 + i * 16, H - 12, 5, 0, 7); ctx.fill(); }

      if (!launched && running) {
        ctx.fillStyle = PALETTE.dim; ctx.textAlign = "center"; ctx.font = "600 14px system-ui,sans-serif";
        ctx.fillText("Tap / Space to launch", W / 2, H / 2);
      }
      if (!running) {
        ctx.fillStyle = "rgba(10,6,19,.62)"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PALETTE.text; ctx.textAlign = "center";
        ctx.font = "800 24px system-ui,sans-serif"; ctx.fillText("Game Over", W / 2, H / 2 - 8);
        ctx.font = "600 14px system-ui,sans-serif"; ctx.fillText("Score " + score + " · tap to play again", W / 2, H / 2 + 18);
      }
      raf = requestAnimationFrame(step);
    }
    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    let raf = requestAnimationFrame(step);
    return { destroy() { cancelAnimationFrame(raf); document.removeEventListener("keydown", keyf); window.removeEventListener("resize", resize); } };
  }

  /* ============================================================
     GAME 3 — MEMORY MATCH (flip-card memory puzzle, DOM based)
     ============================================================ */
  function mountMemory(container) {
    container.innerHTML = "";
    const ICONS = ["✝️", "📖", "🕊️", "🔔", "🕯️", "⛪", "🌿", "⭐"];
    const wrap = el("div", "width:100%;max-width:480px;margin:0 auto;");
    const bar = el("div", "display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font-weight:800;color:#f3f0ff;font-size:14px;",
      `<span id="mMoves">Moves 0</span><span id="mPairs">0 / 8</span><span id="mBest"></span>`);
    const grid = el("div", "display:grid;grid-template-columns:repeat(4,1fr);gap:10px;");
    const hint = el("div", "text-align:center;color:#b8b0d6;font-size:13px;margin-top:14px;",
      "Flip two cards · match all pairs in the fewest moves");
    const again = el("button", "display:none;margin:14px auto 0;padding:10px 20px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(167,139,250,.18);color:#f3f0ff;font-weight:700;cursor:pointer;font-size:14px;", "↻ New game");
    wrap.appendChild(bar); wrap.appendChild(grid); wrap.appendChild(again); container.appendChild(wrap); container.appendChild(hint);

    const movesEl = bar.querySelector("#mMoves"), pairsEl = bar.querySelector("#mPairs"), bestEl = bar.querySelector("#mBest");
    let best = getBest("memory"); // best = fewest moves (lower is better)
    bestEl.textContent = best ? "Best " + best : "";

    let deck, first, lock, moves, matched;
    function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

    function build() {
      deck = shuffle(ICONS.concat(ICONS).map((ic, i) => ({ id: i, ic, up: false, done: false })));
      first = null; lock = false; moves = 0; matched = 0;
      movesEl.textContent = "Moves 0"; pairsEl.textContent = "0 / 8"; again.style.display = "none";
      grid.innerHTML = "";
      deck.forEach(card => {
        const c = el("button",
          "aspect-ratio:1/1;border-radius:14px;border:1px solid rgba(255,255,255,.14);" +
          "background:linear-gradient(135deg,#7c3aed,#2563eb);font-size:26px;cursor:pointer;" +
          "display:grid;place-items:center;color:transparent;transition:transform .18s ease,background .2s;",
          "");
        c.dataset.id = card.id;
        c.addEventListener("click", () => flip(card, c));
        card.node = c;
        grid.appendChild(c);
      });
    }
    function paint(card) {
      const c = card.node;
      if (card.done) { c.style.background = "rgba(52,211,153,.22)"; c.style.color = "#fff"; c.textContent = card.ic; c.style.cursor = "default"; }
      else if (card.up) { c.style.background = "rgba(255,255,255,.10)"; c.style.color = "#fff"; c.textContent = card.ic; }
      else { c.style.background = "linear-gradient(135deg,#7c3aed,#2563eb)"; c.style.color = "transparent"; c.textContent = ""; }
    }
    function flip(card, node) {
      if (lock || card.up || card.done) return;
      card.up = true; node.style.transform = "scale(1.05)"; setTimeout(() => node.style.transform = "", 160); paint(card);
      if (!first) { first = card; return; }
      moves++; movesEl.textContent = "Moves " + moves;
      if (first.ic === card.ic) {
        first.done = card.done = true; paint(first); paint(card);
        matched++; pairsEl.textContent = matched + " / 8";
        first = null;
        if (matched === 8) win();
      } else {
        lock = true; const a = first, b = card; first = null;
        setTimeout(() => { a.up = b.up = false; paint(a); paint(b); lock = false; }, 720);
      }
    }
    function win() {
      hint.textContent = "🎉 Solved in " + moves + " moves!";
      again.style.display = "block";
      if (!best || moves < best) { best = moves; setBest("memory", best); bestEl.textContent = "Best " + best; }
    }
    again.addEventListener("click", () => { hint.textContent = "Flip two cards · match all pairs in the fewest moves"; build(); });
    build();
    return { destroy() {} };
  }

  /* ============================================================
     ARENA DUEL 3D — person-to-person shooter
     A real first-person arena: raycast 3D world, human opponents
     that hunt you through the corridors, hit-scan gunfire, cover,
     health, ammo, reloading and a round score. Touch joysticks on
     a phone, WASD + mouse on a computer. No downloads, no engine.
     ============================================================ */
  /* ---------- registry ---------- */
  const GAMES = [
    { id: "sky",    name: "Sky Dash",      emoji: "🚀", tag: "Arcade flyer",  desc: "Tap to fly and shoot — dodge the birds and beat your best score.", mount: mountSky },
    { id: "brick",  name: "Brick Breaker", emoji: "🧱", tag: "Paddle physics", desc: "Steer the paddle, bounce the ball and clear every brick across levels.", mount: mountBrick },
    { id: "memory", name: "Memory Match",  emoji: "🧠", tag: "Memory puzzle",  desc: "Flip the cards and match all eight pairs in the fewest moves.", mount: mountMemory }
  ];

  window.DutyBoardGames = {
    list: GAMES.map(g => ({ id: g.id, name: g.name, emoji: g.emoji, tag: g.tag, desc: g.desc })),
    mount(id, container) {
      const g = GAMES.find(x => x.id === id) || GAMES[0];
      return g.mount(container);
    }
  };
  // Backwards-compatible single-game entry (offline page).
  window.DutyBoardGame = { mount(container, opts) { return mountSky(container, opts); } };
})();
