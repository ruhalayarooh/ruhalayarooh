/* ============================================================
   Rooh — Lottie animation data (generated in-code)
   ------------------------------------------------------------
   Real Lottie/Bodymovin compositions are BUILT HERE as JSON so
   the app never has to download animation files (works offline,
   inside iframes, and on slow seminary wifi).
   Every composition is themed on the Rooh mark:
        dove • flame • cross • rings • open book
   ============================================================ */
(function () {
  "use strict";

  /* ---------- tiny helpers ---------- */
  const GOLD = [0.910, 0.776, 0.478];
  const GOLD_D = [0.776, 0.608, 0.306];
  const CREAM = [0.969, 0.945, 0.894];
  const VIOLET = [0.478, 0.373, 0.678];
  const BLUE = [0.400, 0.560, 0.800];

  /** animated keyframe list */
  function kfs(list) {
    const out = list.map((k, i) => {
      const o = { t: k[0], s: Array.isArray(k[1]) ? k[1] : [k[1]] };
      if (i < list.length - 1) {
        o.i = { x: [0.42], y: [1] };
        o.o = { x: [0.58], y: [0] };
      }
      return o;
    });
    return { a: 1, k: out };
  }
  const st = (v) => ({ a: 0, k: v });

  function fill(color, opacity) {
    return { ty: "fl", c: st(color.concat([1])), o: st(opacity == null ? 100 : opacity), r: 1, bm: 0, nm: "fill" };
  }
  function stroke(color, w, opacity) {
    return { ty: "st", c: st(color.concat([1])), o: st(opacity == null ? 100 : opacity), w: st(w), lc: 2, lj: 2, bm: 0, nm: "stroke" };
  }
  function tr(extra) {
    return Object.assign({
      ty: "tr", p: st([0, 0]), a: st([0, 0]), s: st([100, 100]), r: st(0), o: st(100), sk: st(0), sa: st(0), nm: "tr"
    }, extra || {});
  }
  function ellipse(w, h) {
    return { ty: "el", d: 1, p: st([0, 0]), s: st([w, h]), nm: "el" };
  }
  function rect(w, h, r) {
    return { ty: "rc", d: 1, p: st([0, 0]), s: st([w, h]), r: st(r || 0), nm: "rc" };
  }
  /** closed bezier path from [x,y,inX,inY,outX,outY] tuples */
  function path(points, closed) {
    return {
      ty: "sh", d: 1, nm: "path",
      ks: st({
        c: closed !== false,
        v: points.map(p => [p[0], p[1]]),
        i: points.map(p => [p[2] || 0, p[3] || 0]),
        o: points.map(p => [p[4] || 0, p[5] || 0])
      })
    };
  }
  function group(items, name) {
    return { ty: "gr", nm: name || "g", np: items.length + 1, cix: 2, bm: 0, ix: 1, it: items.concat([tr()]) };
  }
  function layer(o) {
    return {
      ddd: 0, ind: o.ind, ty: 4, nm: o.nm || ("l" + o.ind), sr: 1, ao: 0, bm: 0,
      ks: {
        o: o.o || st(100),
        r: o.r || st(0),
        p: o.p || st([0, 0, 0]),
        a: o.a || st([0, 0, 0]),
        s: o.s || st([100, 100, 100])
      },
      shapes: o.shapes,
      ip: o.ip == null ? 0 : o.ip,
      op: o.op == null ? 180 : o.op,
      st: o.st || 0
    };
  }
  function comp(o) {
    return {
      v: "5.9.6", fr: 60, ip: 0, op: o.op, w: o.w, h: o.h, nm: o.nm,
      ddd: 0, assets: [], markers: [], layers: o.layers
    };
  }
  // deterministic pseudo random so every render is identical
  function rnd(seed) {
    let s = seed || 1;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  /* ============================================================
     1. SPIRIT — wide ambient composition: rising embers + soft
        halos. Used for the app background parallax layer.
     ============================================================ */
  function spirit() {
    const W = 900, H = 620, OP = 420;
    const layers = [];
    const r = rnd(7);
    let ind = 1;
    // rising embers
    for (let i = 0; i < 26; i++) {
      const x = 40 + r() * (W - 80);
      const size = 5 + r() * 13;
      const dur = 220 + r() * 190;
      const start = Math.floor(r() * OP);
      const drift = (r() - 0.5) * 120;
      const col = i % 5 === 0 ? CREAM : i % 3 === 0 ? GOLD_D : GOLD;
      layers.push(layer({
        ind: ind++, nm: "ember" + i,
        o: kfs([[start, 0], [start + dur * 0.25, 55 + r() * 35], [start + dur * 0.8, 30], [start + dur, 0]]),
        p: { a: 1, k: [
          { t: start, s: [x, H + 20, 0], i: { x: 0.4, y: 1 }, o: { x: 0.6, y: 0 }, ti: [0, 0], to: [0, 0] },
          { t: start + dur, s: [x + drift, -40, 0] }
        ] },
        s: kfs([[start, [60, 60, 100]], [start + dur * 0.6, [110, 110, 100]], [start + dur, [40, 40, 100]]]),
        shapes: [group([ellipse(size, size), fill(col, 100)])],
        op: OP
      }));
    }
    // soft halos
    [[W * 0.22, H * 0.34, 300, VIOLET], [W * 0.78, H * 0.28, 340, BLUE], [W * 0.5, H * 0.72, 380, GOLD_D]].forEach((h, i) => {
      layers.push(layer({
        ind: ind++, nm: "halo" + i,
        o: kfs([[0, 12], [OP / 2, 24], [OP, 12]]),
        p: st([h[0], h[1], 0]),
        s: kfs([[0, [82, 82, 100]], [OP / 2, [108, 108, 100]], [OP, [82, 82, 100]]]),
        shapes: [group([ellipse(h[2], h[2]), fill(h[3], 100)])],
        op: OP
      }));
    });
    return comp({ w: W, h: H, op: OP, nm: "spirit", layers });
  }

  /* ============================================================
     2. FLAME — the Rooh flame with a halo of rings and a cross
        glow. Used on the login card and dashboards.
     ============================================================ */
  function flame() {
    const W = 400, H = 400, OP = 260;
    const layers = [];
    let ind = 1;

    // expanding rings (halo)
    for (let i = 0; i < 3; i++) {
      const off = i * 70;
      layers.push(layer({
        ind: ind++, nm: "ring" + i,
        o: kfs([[off, 0], [off + 40, 42], [off + 200, 0]]),
        p: st([200, 210, 0]),
        s: kfs([[off, [42, 42, 100]], [off + 200, [128, 128, 100]]]),
        shapes: [group([ellipse(210, 210), stroke(GOLD, 3, 100)])],
        op: OP
      }));
    }
    // outer flame body
    layers.push(layer({
      ind: ind++, nm: "flameOuter",
      p: st([200, 236, 0]),
      a: st([0, 60, 0]),
      s: kfs([[0, [96, 92, 100]], [70, [104, 108, 100]], [140, [94, 100, 100]], [200, [102, 106, 100]], [260, [96, 92, 100]]]),
      o: st(88),
      shapes: [group([
        path([
          [0, 60, 0, 0, 0, 0],
          [52, 4, 18, 26, -12, -28],
          [10, -104, 22, 30, -16, -30],
          [-46, 2, -8, -34, 16, 28]
        ]),
        fill(GOLD_D, 100)
      ])],
      op: OP
    }));
    // inner flame
    layers.push(layer({
      ind: ind++, nm: "flameInner",
      p: st([200, 232, 0]),
      a: st([0, 40, 0]),
      s: kfs([[0, [100, 104, 100]], [80, [92, 94, 100]], [170, [104, 110, 100]], [260, [100, 104, 100]]]),
      shapes: [group([
        path([
          [0, 40, 0, 0, 0, 0],
          [30, 0, 10, 16, -8, -18],
          [4, -66, 14, 20, -10, -20],
          [-26, 0, -6, -20, 10, 18]
        ]),
        fill(CREAM, 100)
      ])],
      op: OP
    }));
    // cross glow above
    layers.push(layer({
      ind: ind++, nm: "cross",
      p: st([200, 96, 0]),
      o: kfs([[0, 40], [90, 96], [180, 46], [260, 40]]),
      s: kfs([[0, [92, 92, 100]], [90, [106, 106, 100]], [260, [92, 92, 100]]]),
      shapes: [
        group([rect(9, 74, 4), fill(GOLD, 100)]),
        group([rect(46, 9, 4), fill(GOLD, 100), tr({ p: st([0, -12]) })])
      ],
      op: OP
    }));
    return comp({ w: W, h: H, op: OP, nm: "flame", layers });
  }

  /* ============================================================
     3. DOVE — wing arcs beating over a rising glow.
        Used on the public hero and directory header.
     ============================================================ */
  function dove() {
    const W = 420, H = 300, OP = 200;
    const layers = [];
    let ind = 1;
    layers.push(layer({
      ind: ind++, nm: "glow",
      p: st([210, 170, 0]),
      o: kfs([[0, 18], [100, 34], [200, 18]]),
      s: kfs([[0, [90, 90, 100]], [100, [112, 112, 100]], [200, [90, 90, 100]]]),
      shapes: [group([ellipse(250, 250), fill(GOLD_D, 100)])],
      op: OP
    }));
    // body
    layers.push(layer({
      ind: ind++, nm: "body",
      p: kfs([[0, [210, 168, 0]], [100, [210, 156, 0]], [200, [210, 168, 0]]]),
      shapes: [group([
        path([
          [-40, 10, -10, 16, 12, -18],
          [10, -34, -14, -6, 20, 8],
          [58, 6, 8, -14, -6, 16],
          [4, 44, 16, -6, -18, 4]
        ]),
        fill(CREAM, 100)
      ])],
      op: OP
    }));
    // wings
    [-1, 1].forEach((dir, i) => {
      layers.push(layer({
        ind: ind++, nm: "wing" + i,
        p: st([210, 150, 0]),
        a: st([0, 0, 0]),
        r: kfs([[0, -8 * dir], [100, 16 * dir], [200, -8 * dir]]),
        s: st([100 * dir, 100, 100]),
        shapes: [group([
          path([
            [0, 0, 0, 0, 0, 0],
            [86, -46, -24, 4, 26, -6],
            [120, -6, 4, -22, 2, 14],
            [24, 22, 18, -12, -14, 8]
          ]),
          fill(GOLD, 92)
        ])],
        op: OP
      }));
    });
    return comp({ w: W, h: H, op: OP, nm: "dove", layers });
  }

  /* ============================================================
     4. RINGS — meditative concentric pulse (prayer module).
     ============================================================ */
  function rings() {
    const W = 320, H = 320, OP = 300;
    const layers = [];
    let ind = 1;
    for (let i = 0; i < 5; i++) {
      const off = i * 58;
      layers.push(layer({
        ind: ind++, nm: "r" + i,
        o: kfs([[off, 0], [off + 46, 56], [off + 230, 0]]),
        p: st([160, 160, 0]),
        s: kfs([[off, [16, 16, 100]], [off + 230, [124, 124, 100]]]),
        shapes: [group([ellipse(230, 230), stroke(i % 2 ? CREAM : GOLD, 2.4, 100)])],
        op: OP
      }));
    }
    layers.push(layer({
      ind: ind++, nm: "core",
      p: st([160, 160, 0]),
      o: kfs([[0, 70], [150, 100], [300, 70]]),
      s: kfs([[0, [86, 86, 100]], [150, [104, 104, 100]], [300, [86, 86, 100]]]),
      shapes: [group([ellipse(40, 40), fill(GOLD, 100)])],
      op: OP
    }));
    return comp({ w: W, h: H, op: OP, nm: "rings", layers });
  }

  /* ============================================================
     5. SPARK — small badge burst (success / empty states).
     ============================================================ */
  function spark() {
    const W = 160, H = 160, OP = 150;
    const layers = [];
    let ind = 1;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      const x = 80 + Math.cos(ang) * 46;
      const y = 80 + Math.sin(ang) * 46;
      layers.push(layer({
        ind: ind++, nm: "s" + i,
        o: kfs([[i * 6, 0], [i * 6 + 30, 90], [i * 6 + 90, 0]]),
        p: kfs([[i * 6, [80, 80, 0]], [i * 6 + 90, [x, y, 0]]]),
        s: kfs([[i * 6, [110, 110, 100]], [i * 6 + 90, [30, 30, 100]]]),
        shapes: [group([ellipse(12, 12), fill(i % 2 ? CREAM : GOLD, 100)])],
        op: OP
      }));
    }
    layers.push(layer({
      ind: ind++, nm: "core",
      p: st([80, 80, 0]),
      s: kfs([[0, [40, 40, 100]], [40, [116, 116, 100]], [150, [70, 70, 100]]]),
      o: kfs([[0, 100], [150, 40]]),
      shapes: [group([ellipse(34, 34), fill(GOLD, 100)])],
      op: OP
    }));
    return comp({ w: W, h: H, op: OP, nm: "spark", layers });
  }

  /* ============================================================
     6. BOOK — open book pages turning (library / chronicle).
     ============================================================ */
  function book() {
    const W = 300, H = 220, OP = 220;
    const layers = [];
    let ind = 1;
    // pages
    for (let i = 0; i < 4; i++) {
      const off = i * 52;
      layers.push(layer({
        ind: ind++, nm: "page" + i,
        p: st([150, 130, 0]),
        a: st([-2, 0, 0]),
        o: kfs([[off, 0], [off + 20, 80], [off + 120, 80], [off + 150, 0]]),
        s: kfs([[off, [4, 96, 100]], [off + 150, [-92, 96, 100]]]),
        shapes: [group([rect(112, 132, 6), fill(CREAM, 70)])],
        op: OP
      }));
    }
    // covers
    layers.push(layer({
      ind: ind++, nm: "coverL", p: st([92, 132, 0]),
      r: kfs([[0, -4], [110, -8], [220, -4]]),
      shapes: [group([rect(116, 140, 8), fill(GOLD_D, 100)])], op: OP
    }));
    layers.push(layer({
      ind: ind++, nm: "coverR", p: st([208, 132, 0]),
      r: kfs([[0, 4], [110, 8], [220, 4]]),
      shapes: [group([rect(116, 140, 8), fill(GOLD_D, 100)])], op: OP
    }));
    return comp({ w: W, h: H, op: OP, nm: "book", layers });
  }

  /* ============================================================
     7. CALENDAR PULSE — ticking day squares (calendar module).
     ============================================================ */
  function pulseGrid() {
    const W = 260, H = 200, OP = 240;
    const layers = [];
    let ind = 1;
    for (let r0 = 0; r0 < 3; r0++) {
      for (let c = 0; c < 4; c++) {
        const i = r0 * 4 + c;
        const off = i * 14;
        layers.push(layer({
          ind: ind++, nm: "cell" + i,
          p: st([50 + c * 55, 50 + r0 * 55, 0]),
          o: kfs([[off, 14], [off + 60, 74], [off + 160, 14]]),
          s: kfs([[off, [82, 82, 100]], [off + 60, [104, 104, 100]], [off + 160, [82, 82, 100]]]),
          shapes: [group([rect(40, 40, 10), fill(i % 5 === 0 ? GOLD : GOLD_D, 100)])],
          op: OP
        }));
      }
    }
    return comp({ w: W, h: H, op: OP, nm: "pulseGrid", layers });
  }

  window.ROOH_LOTTIE = { spirit, flame, dove, rings, spark, book, pulseGrid };
})();
