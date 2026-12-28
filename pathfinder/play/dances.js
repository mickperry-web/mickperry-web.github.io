// The win and lose dances of the iPhone game, redrawn for the web page (from HeroDances.swift, the explorer only).
// Everything is a pure function of t (0...1). Units: the hero's design box, 64 x 80, feet at (32, 72). Angles in degrees.
(function () {
  "use strict";
  var PI = Math.PI, INK = 0x2A3550, grey = 0, glum = 0;

  // small maths
  function ramp(t, a, b) { return Math.min(1, Math.max(0, (t - a) / (b - a))); }
  function ease(x) { return x * x * (3 - 2 * x); }
  function smooth(t, a, b) { return ease(ramp(t, a, b)); }
  function back(t, a, b) { var x = ramp(t, a, b) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; }      // overshoots a little, then settles
  function hump(t, a, b) { var x = ramp(t, a, b); return x <= 0 || x >= 1 ? 0 : Math.sin(x * PI); }     // 0 -> 1 -> 0
  function mix(a, b, k) { return a + (b - a) * k; }
  function mixp(a, b, k) { return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; }
  function arc(a, b, k, h) { var p = mixp(a, b, k); return [p[0], p[1] - h * 4 * k * (1 - k)]; }
  function wave(t, n, ph) { return Math.sin((t * n + (ph || 0)) * 2 * PI); }
  function frac(x) { return x - Math.floor(x); }

  // paths and paint
  function col(h, a) {
    var r = h >> 16 & 255, g = h >> 8 & 255, b = h & 255;
    if (grey > 0) { var l = .2126 * r + .7152 * g + .0722 * b, v = 1 - .1 * grey; r = mix(r, l, grey) * v; g = mix(g, l, grey) * v; b = mix(b, l, grey) * v; }
    return "rgba(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(b) + "," + (a === undefined ? 1 : a) + ")"; }
  function Path() { this.s = []; }
  Path.prototype = {
    m: function (x, y) { this.s.push(["m", x, y]); return this; }, l: function (x, y) { this.s.push(["l", x, y]); return this; }, z: function () { this.s.push(["z"]); return this; },
    q: function (cx, cy, x, y) { this.s.push(["q", cx, cy, x, y]); return this; }, c: function (a, b, c, d, x, y) { this.s.push(["c", a, b, c, d, x, y]); return this; },
    put: function (g) { g.beginPath(); this.s.forEach(function (o) {
      if (o[0] === "m") g.moveTo(o[1], o[2]); else if (o[0] === "l") g.lineTo(o[1], o[2]); else if (o[0] === "q") g.quadraticCurveTo(o[1], o[2], o[3], o[4]);
      else if (o[0] === "c") g.bezierCurveTo(o[1], o[2], o[3], o[4], o[5], o[6]); else if (o[0] === "e") g.ellipse(o[1], o[2], Math.max(0, o[3]), Math.max(0, o[4]), 0, 0, 2 * PI); else if (o[0] === "a") g.arc(o[1], o[2], o[3], o[4], o[5]); else g.closePath(); }); return g; },
    box: function () { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, px = 0, py = 0;
      function at(x, y) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      this.s.forEach(function (o) { var i, u, v;
        if (o[0] === "e") { at(o[1] - o[3], o[2] - o[4]); at(o[1] + o[3], o[2] + o[4]); return; }
        if (o[0] === "m" || o[0] === "l") { at(o[1], o[2]); px = o[1]; py = o[2]; }
        if (o[0] === "q") { for (i = 1; i <= 8; i++) { u = i / 8; v = 1 - u; at(v * v * px + 2 * v * u * o[1] + u * u * o[3], v * v * py + 2 * v * u * o[2] + u * u * o[4]); } px = o[3]; py = o[4]; }
        if (o[0] === "c") { for (i = 1; i <= 8; i++) { u = i / 8; v = 1 - u; at(v * v * v * px + 3 * v * v * u * o[1] + 3 * v * u * u * o[3] + u * u * u * o[5], v * v * v * py + 3 * v * v * u * o[2] + 3 * v * u * u * o[4] + u * u * u * o[6]); } px = o[5]; py = o[6]; } });
      return [x0, y0, x1, y1]; } };
  function oval(x, y, rx, ry) { var p = new Path(); p.s.push(["e", x, y, rx, ry]); return p; }
  function seg(a, b) { return new Path().m(a[0], a[1]).l(b[0], b[1]); }
  function line(x0, y0, x1, y1) { return new Path().m(x0, y0).l(x1, y1); }
  function curve(a, c, b) { return new Path().m(a[0], a[1]).q(c[0], c[1], b[0], b[1]); }
  function round(x, y, w, h, r) { var k = r * .5523, R = x + w, B = y + h;
    return new Path().m(x + r, y).l(R - r, y).c(R - r + k, y, R, y + r - k, R, y + r).l(R, B - r).c(R, B - r + k, R - r + k, B, R - r, B).l(x + r, B).c(x + r - k, B, x, B - r + k, x, B - r).l(x, y + r).c(x, y + r - k, x + r - k, y, x + r, y).z(); }
  function fill(g, p, h, a) { p.put(g); g.fillStyle = col(h, a); g.fill(); }
  function stroke(g, p, h, w, a) { p.put(g); g.strokeStyle = col(h, a); g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.stroke(); }
  function shade(g, p, x0, y0, x1, y1, stops) { var d = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (h, i) { d.addColorStop(i / (stops.length - 1), col(h)); }); p.put(g); g.fillStyle = d; g.fill(); }
  function inked(g, p, light, dark, w) { var b = p.box(); shade(g, p, b[0], b[1], b[2], b[3], [light, light, dark]); stroke(g, p, INK, w === undefined ? 1.7 : w); }
  function on(g, f) { g.save(); f(g); g.restore(); }
  function turn(g, deg) { g.rotate(deg * PI / 180); }
  function fade(g, a) { g.globalAlpha *= Math.max(0, Math.min(1, a)); }

  // Draws f as one picture (so a fading cloud does not show its own lines), with the board's white outline if asked.
  var spare = [], depth = 0;
  function group(g, x0, y0, x1, y1, f, glow) {
    var m = g.getTransform(), X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9, pad = glow ? glow * 3 : 1;
    [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(function (p) { var x = m.a * p[0] + m.c * p[1] + m.e, y = m.b * p[0] + m.d * p[1] + m.f; X0 = Math.min(X0, x); X1 = Math.max(X1, x); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y); });
    X0 = Math.max(-pad, Math.floor(X0)); Y0 = Math.max(-pad, Math.floor(Y0)); X1 = Math.min(g.canvas.width + pad, Math.ceil(X1)); Y1 = Math.min(g.canvas.height + pad, Math.ceil(Y1));
    X0 = Math.floor(X0); Y0 = Math.floor(Y0); var w = Math.ceil(X1 - X0), h = Math.ceil(Y1 - Y0); if (w < 1 || h < 1) return;
    var o = spare[depth] || (spare[depth] = document.createElement("canvas")); if (o.width < w || o.height < h) { o.width = Math.max(o.width, w); o.height = Math.max(o.height, h); }
    var c = o.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, w, h);
    c.save(); c.setTransform(m.a, m.b, m.c, m.d, m.e - X0, m.f - Y0); depth++; f(c); depth--; c.restore();
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    if (glow) { g.shadowColor = "#fff"; g.shadowBlur = glow; for (var i = 0; i < 3; i++) g.drawImage(o, 0, 0, w, h, X0, Y0, w, h); g.shadowBlur = 0; g.shadowColor = "transparent"; }
    g.drawImage(o, 0, 0, w, h, X0, Y0, w, h); g.restore(); }
  function px(g) { var m = g.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); }

  // the things around him
  function star(g, c, r, rot, squash, ink, face) {
    if (r <= .2) return; ink = ink || 1.5;
    on(g, function () { g.translate(c[0], c[1]); g.scale(1, squash === undefined ? 1 : squash); turn(g, rot || 0); var p = new Path();
      for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, q = i % 2 ? r * .47 : r; p[i ? "l" : "m"](Math.cos(a) * q, Math.sin(a) * q); } p.z();
      shade(g, p, 0, -r, 0, r, [0xFFE680, 0xF4B021]); stroke(g, p, INK, ink);
      if (face) { [-1, 1].forEach(function (m) { fill(g, oval(m * r * .2, -r * .08, r * .08, r * .12), INK); }); stroke(g, curve([-r * .18, r * .16], [0, r * .38], [r * .18, r * .16]), INK, ink * .7); } }); }
  function ticks(g, c, r0, k, n) { if (k <= 0 || k >= 1) return; n = n || 8;      // a "ta-da"
    for (var i = 0; i < n; i++) { var a = i / n * 2 * PI + .2, x = Math.cos(a), y = Math.sin(a), a0 = r0 + 7 * k, a1 = a0 + 4.5 * (1 - k), l = line(c[0] + x * a0, c[1] + y * a0, c[0] + x * a1, c[1] + y * a1); stroke(g, l, INK, 2.6); stroke(g, l, 0xFFD24A, 1.2); } }
  function cloudlet(g, x, y, r, light, dark, a) { if (r <= .3 || a <= 0) return;
    on(g, function () { fade(g, a === undefined ? 1 : a); group(g, x - r * 1.6 - 2, y - r * 1.1 - 2, x + r * 1.6 + 2, y + r * .9 + 2, function (g) {
      var balls = [oval(x - r * .8, y + r * .2, r * .72, r * .66), oval(x + r * .85, y + r * .25, r * .66, r * .6), oval(x, y - r * .15, r, r * .92)];
      balls.forEach(function (b) { stroke(g, b, INK, 2.4); }); balls.forEach(function (b) { shade(g, b, x, y - r, x, y + r, [light, dark]); }); }); }); }
  function puff(g, x, y, k, o) { if (k <= 0 || k >= 1) return; o = o || {}; var spread = o.spread || 16, size = o.size || 5, rise = o.rise || 5, e = .5 + .5 * (1 - (1 - k) * (1 - k));
    for (var i = 0; i < (o.n || 6); i++) { var m = i % 2 ? 1 : -1, j = i >> 1;
      cloudlet(g, x + m * spread * e * (1 - .3 * j), y - rise * e * [.2, 1.3, .7][j % 3], size * [.75, .6, .45][j % 3] * (1 - .45 * k), o.light || 0xFFF9EC, o.dark || 0xE2D3B0, Math.min(1, (1 - k) * 2)); } }
  function drop(g, x, y, r, a) { on(g, function () { fade(g, a === undefined ? 1 : a); g.translate(x, y); inked(g, new Path().m(0, -r * 1.9).q(r * 2.1, r, 0, r).q(-r * 2.1, r, 0, -r * 1.9), 0xBFE9FF, 0x6EC3EC, 1); }); }
  function wood(g, p, ink, w) { stroke(g, p, INK, ink); stroke(g, p, 0xC0894A, w); }

  // the explorer
  var K = { l: [24, 44], r: [40, 44], len: 20, w: 8, fill: 0xFF7A4D, dark: 0xE85F33, hand: 0xF4C79A, handR: 3.6, top: [32, 11], eyes: [[29, 30, 1.7], [35, 30, 1.7]], lid: 0xF4C79A, foot: 13, half: 4 };
  function reach(side, to, bend) { var a = side < 0 ? K.l : K.r, m = { a: a, c: mixp(a, to, .5), b: to, side: side }, n = up(m, .5); m.c = [m.c[0] + n[0] * (bend || 0) * 2, m.c[1] + n[1] * (bend || 0) * 2]; return m; }
  function up(m, u) { var x = 2 * (1 - u) * (m.c[0] - m.a[0]) + 2 * u * (m.b[0] - m.c[0]), y = 2 * (1 - u) * (m.c[1] - m.a[1]) + 2 * u * (m.b[1] - m.c[1]), n = Math.max(.001, Math.hypot(x, y)); return [m.side * y / n, -m.side * x / n]; }
  function onTop(m, u, off) { var v = 1 - u, n = up(m, u); return [v * v * m.a[0] + 2 * v * u * m.c[0] + u * u * m.b[0] + n[0] * off, v * v * m.a[1] + 2 * v * u * m.c[1] + u * u * m.b[1] + n[1] * off]; }
  // angle: 0 straight out, 90 straight up, -90 straight down. bend: how far the middle bows upward.
  function limb(side, angle, bend, stretch) { var a = side < 0 ? K.l : K.r, r = angle * PI / 180, L = K.len * (stretch || 1); return reach(side, [a[0] + side * L * Math.cos(r), a[1] - L * Math.sin(r)], bend); }
  function hand(g, x, y) { var p = oval(x, y, K.handR, K.handR); fill(g, p, K.hand); stroke(g, p, INK, 1.7); }
  function drawLimb(g, m) { var p = curve(m.a, m.c, m.b); stroke(g, p, INK, K.w); stroke(g, p, m.side < 0 ? K.fill : K.dark, K.w - 3.6); hand(g, m.b[0], m.b[1]); }

  function pose(o) { var p = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, pivot: [32, 72] }; for (var k in o) p[k] = o[k]; return p; }
  function put(p, q) { var x = (q[0] - p.pivot[0]) * p.sx, y = (q[1] - p.pivot[1]) * p.sy, a = p.rot * PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s + p.pivot[0] + p.dx, x * s + y * c + p.pivot[1] + p.dy]; }
  function unput(p, q) { var x = q[0] - p.pivot[0] - p.dx, y = q[1] - p.pivot[1] - p.dy, a = p.rot * PI / 180, c = Math.cos(a), s = Math.sin(a); return [(x * c + y * s) / p.sx + p.pivot[0], (-x * s + y * c) / p.sy + p.pivot[1]]; }

  function solid(g, p, h) { fill(g, p, h); stroke(g, p, INK, 2); }
  function explorer(g) {
    solid(g, round(19, 42, 14, 18, 4), 0x8A5A30);
    solid(g, round(26, 60, 5, 12, 2), 0x6B7280); solid(g, round(33, 60, 5, 12, 2), 0x6B7280);
    solid(g, new Path().m(22, 42).q(32, 36, 42, 42).l(44, 62).q(32, 66, 20, 62).z(), 0xFF7A4D);
    solid(g, oval(32, 30, 10, 10), 0xF4C79A); fill(g, oval(29, 30, 1.5, 1.5), INK); fill(g, oval(35, 30, 1.5, 1.5), INK);
    if (glum > .5) stroke(g, curve([29.2, 36.4], [32, 33], [34.8, 36.4]), INK, 1.5);
    solid(g, new Path().m(16, 22).q(32, 14, 48, 22).q(32, 28, 16, 22), 0xC0894A);
    solid(g, new Path().m(22, 22).q(24, 11, 32, 11).q(40, 11, 42, 22).z(), 0xD89A54); }
  function drawEyes(g, eyes, spin) {
    if (eyes === "open") return;
    K.eyes.forEach(function (e, i) { var x = e[0], y = e[1], r = e[2], w, m;
      if (eyes === "closed" || eyes === "happy" || eyes === "strain") fill(g, oval(x, y, r + 1, r + 1), K.lid);
      if (eyes === "closed") { w = 2.3; stroke(g, curve([x - w, y], [x, y + w], [x + w, y]), INK, 1.6); }
      if (eyes === "happy") { w = 2.3; stroke(g, curve([x - w, y + w * .5], [x, y - w * 1.1], [x + w, y + w * .5]), INK, 1.7); }
      if (eyes === "strain") { w = 2; m = i ? -1 : 1; stroke(g, new Path().m(x - m * w, y - w * .8).l(x + m * w, y).l(x - m * w, y + w * .8), INK, 1.7); }
      if (eyes === "sad") { w = 1.9; m = i ? 1 : -1; y = y - r - 2.2; stroke(g, line(x + m * (w + .5), y + 1.3, x - m * (w - .5), y - 1.1), INK, 1.6); }
      if (eyes === "dizzy") { var R = 3, p = oval(x, y, R, R), s = new Path(); fill(g, p, 0xFFFFFF); stroke(g, p, INK, 1.2);
        for (var k = 0; k <= 22; k++) { var a = k * .55 + spin * 2 * PI, q = R * .82 * k / 22; s[k ? "l" : "m"](x + Math.cos(a) * q, y + Math.sin(a) * q); } stroke(g, s, INK, .9); } }); }
  function hero(g, p, o) { o = o || {}; var sh = o.shadow === undefined ? 1 : o.shadow, glow = 2.2 * px(g);
    if (sh > 0) fill(g, oval(32 + p.dx, 73, K.foot * sh, 3 * Math.min(1, sh)), INK, .2);
    on(g, function () { g.translate(p.pivot[0] + p.dx, p.pivot[1] + p.dy); turn(g, p.rot); g.scale(p.sx, p.sy); g.translate(-p.pivot[0], -p.pivot[1]);
      group(g, -8, -4, 72, 80, function (g) { grey = o.ash || 0; (o.behind || []).forEach(function (a) { drawLimb(g, a); }); explorer(g); drawEyes(g, o.eyes || "open", o.spin || 0); (o.front || []).forEach(function (a) { drawLimb(g, a); }); grey = 0; }, glow); }); }

  // ---- WIN ----

  // Jack's idea: each star rolls up one arm, hops over the head and rolls up the other arm, then they land on hands and head.
  function starRoll(g, n, t) {
    var r = 8.4, dur = .46, out = back(t, .01, .11), end = back(t, .74, .86), lead = 1 - ramp(t, .74, .8), i, press = 0;
    var p = pose({ rot: 5 * wave(t, 3) * lead, dy: -2.6 * Math.abs(wave(t, 3)) * lead - 9 * hump(t, .77, .9), dx: 2.4 * wave(t, 3) * lead });
    function start(i) { return .07 + .11 * i; }
    for (i = 0; i < n; i++) { var hit = start(i) + dur * .6; press = Math.max(press, hump(t, hit - .012, hit + .06)); }
    press = Math.max(press, hump(t, .89, .95) * .6); p.sy = 1 - .09 * press; p.sx = 1 + .06 * press;
    var l = limb(-1, mix(mix(-62, -10 + 7 * wave(t, 3), out), 34, end), 2.4 * wave(t, 3, .2) * lead + 1.5, 1.14), q = limb(1, mix(mix(-62, 13 - 7 * wave(t, 3), out), 34, end), -2.4 * wave(t, 3, .2) * lead - 1 + 2.5 * end, 1.14);
    hero(g, p, { behind: [l, q], eyes: t > .88 ? "happy" : "open", shadow: 1 + p.dy * .02 });
    var off = K.half + r * .74, head = put(p, [K.top[0], K.top[1] - r * .72]);
    function palm(m) { var a = put(p, m.b); return [a[0], a[1] - Math.max(K.handR, K.half) - r * .7]; }
    var ends = n === 1 ? [head] : n === 2 ? [palm(l), palm(q)] : [palm(l), head, palm(q)];
    for (i = 0; i < n; i++) { var s = start(i), f = (t - s) / dur, c; if (f < 0) continue;
      if (f < 1) {
        if (f < .14) c = arc([-18, 66], put(p, onTop(l, .98, off)), ramp(f, 0, .14), 9);
        else if (f < .42) c = put(p, onTop(l, mix(.98, .4, ramp(f, .14, .42)), off));
        else if (f < .6) c = arc(put(p, onTop(l, .4, off)), head, ramp(f, .42, .6), 15);
        else if (f < .76) c = arc(head, put(p, onTop(q, .42, off)), ramp(f, .6, .76), 15);
        else c = put(p, onTop(q, mix(.42, .98, ramp(f, .76, 1)), off));
        star(g, c, r * back(f, 0, .1), f * 1300);
      } else { var k = ramp(t, s + dur, s + dur + .15);
        star(g, arc(put(p, onTop(q, .98, off)), ends[i], ease(k), 25), r * (1 + .16 * hump(t, .9, .98)), 1300 * (1 - k) * .36);
        ticks(g, ends[i], r, ramp(t, s + dur + .15, s + dur + .27)); } } }

  // Juggles the stars, throws them all up, and they land on his head: one, two, three.
  function juggle(g, n, t) {
    var r = 7.8, thrown = .62, ready = back(t, .01, .1), after = ramp(t, thrown, thrown + .05), bonk = 0, i, l, q;
    function land(i) { return .735 + .07 * i; }
    for (i = 0; i < n; i++) bonk = Math.max(bonk, hump(t, land(i) - .005, land(i) + .05));
    var p = pose({ dy: -1.6 * Math.abs(wave(t, 5)) * (1 - after), rot: 2.5 * wave(t, 2.5) * (1 - after) + 3.4 * wave(t, 6) * ramp(t, .72, .8), sy: 1 - .14 * bonk + .04 * hump(t, thrown, .73), sx: 1 + .1 * bonk });
    var bob = 4.5 * wave(t, 5), H = 52, lh = [mix(K.l[0] - 8, 9, ready), mix(58, 49 + bob * ready, ready)], rh = [mix(K.r[0] + 8, 55, ready), mix(58, 49 - bob * ready, ready)], toss = hump(t, thrown - .03, .73), sway = ramp(t, .72, .8), wob = 9 * wave(t, 6);
    if (sway > 0) { l = limb(-1, mix(20, 6 + wob, sway), 1.5); q = limb(1, mix(20, 6 - wob, sway), 1.5); }
    else { l = reach(-1, [lh[0] - 2 * toss, lh[1] - 26 * toss], -3 * (1 - toss)); q = reach(1, [rh[0] + 2 * toss, rh[1] - 26 * toss], -3 * (1 - toss)); }
    hero(g, p, { behind: sway > 0 ? [l, q] : [], front: sway > 0 ? [] : [l, q], eyes: bonk > .25 ? "strain" : t > .93 ? "happy" : "open" });
    var base = put(p, K.top);
    function ball(i, t) { var ph = frac(t * 2.5 * 1.15 + i / n), u = ph < .5 ? ph * 2 : ph * 2 - 1, a = [7, 42], b = [57, 42]; return ph < .5 ? arc(a, b, u, H + 14) : arc(b, a, u, 34); }      // one hand throws high, the other low
    for (i = 0; i < n; i++) {
      if (t < thrown) star(g, mixp([32, 50], ball(i, t), ramp(t, .02, .13)), r * back(t, .02 + .03 * i, .12 + .03 * i), t * 1100 + i * 70);
      else { var L = land(i), u = ramp(t, thrown, L), lean = 2.6 * wave(t, 6, -.08) * i * ramp(t, .8, .86) + p.rot * .2 * i, rest = [base[0] + lean, base[1] - r * .7 - i * r * 1.42];
        star(g, arc(ball(i, thrown), rest, u, 34 + i * 5), r, u < 1 ? (1 - u) * 520 : lean * 2.4, 1 - .25 * hump(t, L, L + .05)); if (u >= 1) ticks(g, rest, r, ramp(t, L, L + .09)); } } }

  // A wave comes in; one star is the surfboard and the others leap out of the water like dolphins.
  function surf(g, n, t) {
    var sea = smooth(t, .03, .17) * (1 - smooth(t, .84, .95)), T = t * 2.5, i;
    function level(x, ph) { var bell = Math.max(0, 1 - Math.pow(Math.abs(x - 32) / 56, 4)); return 76 - sea * bell * (15 + 2.6 * Math.sin(x * .17 - T * 9 + ph)); }
    function water(ph, lift, light, dark) { if (sea <= .02) return; var i, x, p = new Path().m(-24, 77), f = new Path();
      for (i = 0; i <= 28; i++) { x = -24 + i * 4; p.l(x, level(x, ph) - lift * sea); } p.q(32, 82, -24, 77).z(); shade(g, p, 0, 56, 0, 80, [light, dark]); stroke(g, p, INK, 1.7);
      for (i = 3; i <= 25; i++) { x = -24 + i * 4; if (i % 6 === 3) f.m(x, level(x, ph) - lift * sea + 3.2 * sea); else if (i % 6 !== 2) f.l(x, level(x, ph) - lift * sea + 3.2 * sea); } stroke(g, f, 0xFFFFFF, 1.5, .9); }
    if (sea > .02) on(g, function () { g.translate(-4, 74); turn(g, 3 * wave(t, 2)); g.scale(1, sea);      // the curl behind
      inked(g, new Path().m(-18, 0).c(-15, -30, -8, -60, 12, -62).c(22, -63, 27, -50, 23, -42).c(20, -48, 14, -50, 10, -45).c(2, -34, 8, -10, 24, 0).z(), 0x7FCDEE, 0x2F86BE, 1.8);
      [[[-12, -6], [-9, -34], [8, -53]], [[-4, -5], [-4, -26], [6, -40]], [[5, -4], [2, -14], [6, -26]]].forEach(function (c) { stroke(g, curve(c[0], c[1], c[2]), 0xFFFFFF, 1.5, .85); });
      [[4, -62, 3.6], [11, -63.4, 4.2], [18, -59, 4], [23, -52, 3.6], [24, -44, 3]].forEach(function (c) { inked(g, oval(c[0], c[1], c[2], c[2]), 0xFFFFFF, 0xDDF1FA, 1.3); }); });
    water(1.4, 5, 0x7FCDEE, 0x3C93C8);
    var ride = sea * 16, jump = ramp(t, .44, .66), air = 30 * Math.sin(jump * PI), side = 6 * wave(t, 1.6) * sea, tilt = 9 * wave(t, 2.4) * sea, crouch = Math.max(hump(t, .38, .46), hump(t, .65, .73));
    var p = pose({ dx: side, dy: -ride - air - 2 * back(t, .02, .1) + 1.6 * wave(t, 5) * sea, sy: 1 - .13 * crouch, sx: 1 + .08 * crouch }), spinning = jump > 0 && jump < 1, spun = ease(jump) * 360;
    var body = pose(p); if (spinning) { body.pivot = [32, 46]; body.rot = spun; } else body.rot = tilt * .8;
    for (i = 1; i < n; i++) [.18, .5].forEach(function (s, j) { var a = s + .13 * (i - 1), u = ramp(t, a, a + .24); if (u <= 0 || u >= 1) return;      // dolphins
      var m = i === 1 ? 1 : -1, from = [32 + m * (j ? 34 : 26), 66], to = [32 + m * (j ? 24 : 50), 66]; star(g, arc(from, to, u, 44), 8, u * 420 * m);
      [from, to].forEach(function (b, z) { var k = z ? ramp(u, .8, 1) : ramp(u, 0, .4); if (k > 0 && k < 1) [-1, 0, 1].forEach(function (e) { drop(g, b[0] + e * 7 * k, 64 - 12 * Math.sin(k * PI) + Math.abs(e) * 3, 1.6); }); }); });
    water(0, 0, 0x9BDCF5, 0x4FA9D8);
    var flip = spinning ? Math.cos(spun * 2 * PI / 180) : 1;
    on(g, function () { g.translate(32 + p.dx, 75 + p.dy); turn(g, tilt); star(g, [0, 0], 31 * back(t, .01, .1), 0, .4 * (Math.abs(flip) < .18 ? .18 : flip), 2); });
    if (spinning) hero(g, body, { behind: [limb(-1, 42, 2), limb(1, 42, 2)], shadow: 0 });
    else { var e = smooth(t, .86, .94); hero(g, body, { behind: [limb(-1, mix(8 + 15 * wave(t, 4), 40, e), 2), limb(1, mix(8 - 15 * wave(t, 4), 40, e), 2)], eyes: t > .92 ? "happy" : "open", shadow: 0 }); }
    var sp = ramp(t, .66, .8); if (sp > 0 && sp < 1) for (i = 0; i < 7; i++) { var m = i / 3 - 1; drop(g, 32 + m * 34 * (.4 + sp * .6), 60 - 26 * Math.sin(sp * PI) * (1.2 - Math.abs(m) * .6), 2); }
    if (t > .88) [[70, 34], [-6, 34]].forEach(function (c, i) { if (n > i + 1) { star(g, c, 8.4 * back(t, .88, .97)); ticks(g, c, 8.4, ramp(t, .93, 1)); } }); }

  // The stars grow legs and follow him round in a conga line, with maracas.
  var walk = [[0, PI / 2]], lap = 0; (function () { for (var i = 1; i <= 72; i++) { var a = PI / 2 + i / 72 * 2 * PI, b = a - 2 * PI / 144; lap += Math.hypot(37 * Math.sin(b), 12 * Math.cos(b)) * 2 * PI / 72; walk.push([lap, a]); } })();
  function place(s0) { var s = frac(s0 / lap) * lap, i = 1; while (i < 72 && walk[i][0] < s) i++; var a = walk[i - 1][1] + (walk[i][1] - walk[i - 1][1]) * (s - walk[i - 1][0]) / Math.max(.001, walk[i][0] - walk[i - 1][0]), y = Math.sin(a); return [32 + 37 * Math.cos(a), 60 + 12 * y, .76 + .24 * (y + 1) / 2]; }
  function conga(g, n, t) {
    var lead = smooth(t, .06, .86) * (lap + [0, 12, 20, 27][n]), finale = back(t, .86, .93), beat = Math.abs(wave(t, 2.5)), kick = wave(t, 2.5), acts = [], h = place(lead);
    acts.push([h[1], function () { g.translate(h[0], h[1]); g.scale(h[2], h[2]); g.translate(-32, -72); var shake = 12 * wave(t, 11);
      var p = pose({ dy: -4 * beat - 8 * hump(t, .87, .97), rot: 8 * kick * (1 - ramp(t, .86, .9)), sy: 1 + .03 * beat }), a = back(t, 0, .1), l = limb(-1, mix(-50, 30 + shake + 14 * finale, a), -2), q = limb(1, mix(-50, 30 - shake + 14 * finale, a), -2);
      [[l, -28], [q, 28]].forEach(function (z) { on(g, function () { var c = put(p, z[0].b), k = ramp(t, .02, .09); if (!k) return; g.translate(c[0], c[1]); turn(g, z[1] + shake); g.scale(k, k);
        wood(g, line(0, 3, 0, -6), 3.6, 1.6); inked(g, oval(0, -10, 4.6, 5.6), 0xFF7A4D, 0xD9532A, 1.6); stroke(g, curve([-4, -9.6], [0, -7.6], [4, -9.6]), 0xFFF6E0, 1.5); }); });
      hero(g, p, { behind: [l, q], eyes: finale > .5 ? "happy" : "open" }); }]);
    function dancer(i) { var c = place(lead - 27 - 18 * i), pop = Math.max(.01, back(t, .03 + .035 * i, .13 + .035 * i));
      acts.push([c[1], function () { g.translate(c[0], c[1]); g.scale(c[2] * 1.12 * pop, c[2] * 1.12 * pop); var b = Math.abs(wave(t, 2.5, .06 * i)), k = wave(t, 2.5, .06 * i) * (1 - ramp(t, .86, .9)), hop = 4 * b + 8 * hump(t, .87 + .012 * i, .97);
        fill(g, oval(0, 1, 7, 2), INK, .2); g.translate(0, -hop);
        group(g, -16, -32, 16, 6, function (g) { [-1, 1].forEach(function (m) { var lift = Math.max(0, m * k), fx = m * (3 + 6 * lift), fy = -.6 - 5 * lift;
          stroke(g, curve([m * 2.4, -9], [m * 4.4, -5], [fx, fy]), INK, 1.9); fill(g, oval(fx + m, fy, 2.4, 1.5), INK); stroke(g, curve([m * 6, -16], [m * 10, -15 - 5 * b], [m * 11.4, -20 - 5 * b]), INK, 1.9); });
          star(g, [0, -15], 9.4, 8 * k, 1, 1.7, true); }, 1.8 * px(g)); }]); }
    for (var i = 0; i < n; i++) dancer(i);
    acts.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (a) { on(g, a[1]); }); }

  // A very deep, very proud bow. The stars drop on his back one at a time, he goes flat on his face, thumbs up.
  function bow(g, n, t) {
    var r = 7.6, first = .44, gap = n === 3 ? .085 : .12, last = first + gap * (n - 1), i, a, rot = 50 * smooth(t, .2, .38) - 7 * hump(t, .05, .22);
    for (i = 0; i < n; i++) { a = first + gap * i; rot += i === n - 1 ? (40 - (n - 1) * 8) * Math.pow(ramp(t, a, a + .07), 2) : 8 * ramp(t, a, a + .03); }
    var flat = last + .07, thud = hump(t, flat, flat + .08), f = Math.min(1, Math.max(0, rot / 90)), p = pose({ dx: -27 * f, dy: -10 * f - 3 * thud, rot: rot, sy: 1 + .05 * hump(t, .05, .22), sx: 1 - .1 * thud });
    var thumb = back(t, .76, .86), sweep = smooth(t, .1, .34), ang = mix(-55, 20 + 40 * hump(t, .1, .24), back(t, .02, .1)), l = limb(-1, mix(mix(ang, -40, sweep), 4, thumb), 2 * (1 - thumb)), q = limb(1, mix(ang, -20, sweep), -2);
    fill(g, oval(32 + 6 * f, 73, mix(K.foot, 30, f), 3), INK, .2);
    if (t > .7) hero(g, p, { behind: [q], front: [l], eyes: thumb > .4 ? "happy" : "strain", shadow: 0 }); else hero(g, p, { behind: [q, l], eyes: t > first - .03 ? "strain" : "open", shadow: 0 });
    if (thumb > .3) { var h = put(p, l.b), x = h[0], y = h[1], th = curve([x - 2.6, y - 2], [x - 3.4, y - 6], [x - 2.6, y - 9.4]), fist = round(x - 5.4, y - 4.4, 11.4, 9.4, 3.4);
      stroke(g, th, INK, 7); fill(g, fist, K.hand); stroke(g, fist, INK, 1.7); stroke(g, th, K.hand, 3.8); for (i = 0; i < 3; i++) stroke(g, line(x + 1.6, y - 2 + i * 2.5, x + 5.4, y - 2 + i * 2.5), INK, 1);
      ticks(g, [x + 1, y - 5], 8, ramp(t, .84, .96)); }
    puff(g, 40, 70, ramp(t, flat, flat + .2), { spread: 40, size: 6, rise: 8, n: 8 });
    var mid = (n - 1) / 2, fistAt = put(p, limb(-1, 4).b), hit = put(p, [20, 30]); hit[1] -= 4;
    for (i = 0; i < n; i++) { a = first + gap * i; var side = i % 2 ? 1 : -1, floor = [side < 0 ? -14 - i * 2 : 80, 66], hover = [32 + (i - mid) * 15, K.top[1] - 13 - (i === mid && n === 3 ? 4 : 0) + 1.6 * wave(t, 3, i * .2)], rest = [fistAt[0] - 1 + (i - mid) * 19, fistAt[1] - 22 + (i === mid ? -5 : 0)], u;
      if (t < a) star(g, mixp(hover, hit, Math.pow(ramp(t, a - .07, a), 2)), r * back(t, .02 + .03 * i, .12 + .03 * i), 8 * wave(t, 2, i * .3));
      else if (t < .84) { u = ramp(t, a, a + .17); star(g, arc(hit, floor, u, 24), r, u * 432 * side); if (u < .6) ticks(g, hit, 4, ramp(u, 0, .6), 6); }
      else { u = ease(ramp(t, .84 + .02 * i, .94 + .02 * i)); star(g, arc(floor, rest, u, 12), r, u * 360); } } }

  // Strains to lift a bar with the stars on it. Nothing. Gives up... and the stars lift him instead.
  function starLift(g, n, t) {
    var heave = Math.max(hump(t, .12, .28), hump(t, .3, .5)), shake = heave * 1.1 * wave(t, 40), sulk = smooth(t, .5, .54) * (1 - smooth(t, .6, .63)), rise = smooth(t, .62, .75), fly = Math.pow(ramp(t, .73, 1), 1.5);
    var over = Math.min(K.top[1] - 9, 0), swing = 9 * wave(t, 3.2) * ramp(t, .74, .8), bar = [32 + shake * .5 + 3 * wave(t, 1.6) * fly, mix(68, over, rise) - 30 * fly - 1.4 * heave - 2 * hump(t, .565, .6)], pop = back(t, .02, .1), slope = 3 * wave(t, 9) * heave + 4 * wave(t, 2.4) * fly;
    var p = pose({ dx: shake + 3 * wave(t, 1.6) * fly, dy: -30 * fly, sy: 1 - .13 * smooth(t, .06, .12) * (1 - rise) + .1 * heave - .05 * sulk + .05 * fly, sx: 1 + .05 * heave }); if (fly > 0) { p.pivot = [32, over]; p.rot = swing; }
    function at(m) { var a = slope * PI / 180; return unput(p, [bar[0] + m * Math.cos(a), bar[1] + m * Math.sin(a)]); }
    var hold = smooth(t, .07, .12) * (1 - sulk), bend = -2 * (1 - rise) + (sulk > 0 ? 5 * sulk : 0), l = reach(-1, mixp([K.l[0] - 7, K.l[1] + 13], at(-13), hold), bend), q = reach(1, mixp([K.r[0] + 7, K.r[1] + 13], at(13), hold), bend), overhead = rise > .55;
    function barbell() { on(g, function () { g.translate(bar[0], bar[1]); turn(g, slope); g.scale(pop || .001, pop || .001); wood(g, line(-31, 0, 31, 0), 4.6, 2);
      (n === 1 ? [0] : n === 2 ? [-30, 30] : [-30, 0, 30]).forEach(function (x) { star(g, [x, x ? 0 : -4 * rise], 9.6, 10 * wave(t, 2, x) * fly, 1, 1.8);
        if (fly > 0) [0, 1, 2].forEach(function (e) { stroke(g, line(x - 4 + e * 4, 13, x - 4 + e * 4, 18 + 4 * Math.abs(wave(t, 8, e * .3))), 0xF4B021, 1.3); }); }); }); }
    if (overhead) barbell();
    hero(g, p, { behind: overhead ? [l, q] : [], front: overhead ? [] : [l, q], eyes: heave > .2 ? "strain" : sulk > .3 ? "sad" : "open", shadow: 1 - .55 * fly });
    if (!overhead) { barbell(); if (hold > .8) [l, q].forEach(function (m) { var c = put(p, m.b); hand(g, c[0], c[1]); }); }
    if (heave > .35) for (var i = 0; i < 4; i++) { var u = frac(t * 9 + i * .27), m = i % 2 ? 1 : -1, c = arc([K.top[0] + m * 11, K.top[1] + 10], [K.top[0] + m * 26, K.top[1] + 14], u, 9); drop(g, c[0], c[1], 1.7, 1 - u * .6); } }

  // ---- LOSE ----

  // Out of moves: a small cloud finds him. He puts up an umbrella; it blows inside out.
  function rainCloud(g, t) {
    var come = smooth(t, .02, .2), cx = mix(92, K.top[0], come), cy = K.top[1] - 30 + 1.2 * wave(t, 3), rain = ramp(t, .18, .24), open = back(t, .44, .54), broken = back(t, .7, .76), sag = smooth(t, .16, .3) * (1 - .6 * open) + .8 * broken, i;
    var p = pose({ dx: .7 * wave(t, 14) * broken, rot: 1.6 * wave(t, 2) * sag, sx: 1 + .03 * sag, sy: 1 - .07 * Math.min(1.4, sag) }), wet = smooth(t, .25, .9); fill(g, oval(32, 74, 26 * wet, 4 * wet), 0x8FD0EE, .75);
    var top = [K.top[0] + 2, K.top[1] - 3], at = [Math.max(K.r[0] + 13, 57), K.r[1] + 1], has = open > .05, q = has ? reach(1, at, -4) : limb(1, -66, 1), grip = put(p, has ? q.b : at), covered = open > .7 && broken < .4;
    for (i = 0; i < 16; i++) { if (rain <= i % 4 * .2) continue; var x = -13 + (i * 7) % 16 * 1.75, y0 = cy + 7, y = y0 + (72 - y0) * frac(t * 6.4 + i * .37); if (y < (covered ? top[1] - 14 + Math.abs(x) * .4 : 72)) stroke(g, line(cx + x, y, cx + x - .5, y + 3.6), 0x3C93C8, 1.5); }
    hero(g, p, { behind: [limb(-1, -70, 2)], front: has ? [q] : [], eyes: t > .16 ? "sad" : "open" });
    if (has) on(g, function () { g.translate(grip[0], grip[1]); turn(g, -Math.atan2(grip[0] - top[0] - 3, grip[1] - top[1] + 9) * 180 / PI * (1 - .75 * broken) + broken * 9 * (1 + .4 * wave(t, 6)));
      var H = grip[1] - top[1] + 13; wood(g, line(0, 3, 0, -H * open), 3, 1.2); stroke(g, curve([0, 3], [.4, 8], [4, 5.6]), INK, 2.2); g.translate(0, -H * open);
      var w = 23 * open, dome = mix(12, -13, broken) * open, s = broken > .5 ? 1 : -1, c = new Path().m(-w, dome).q(-w * .72, s * dome * .1, 0, 0).q(w * .72, s * dome * .1, w, dome);
      for (var i = 0; i < 4; i++) { var x1 = w - (i + 1) * w / 2, x0 = w - i * w / 2; c.q((x0 + x1) / 2, dome + 4 * s, x1, dome); } inked(g, c.z(), 0xFF7A4D, 0xD9532A, 1.7);
      [-.5, 0, .5].forEach(function (x) { stroke(g, line(0, 0, x * w, dome), INK, 1, .75); }); });
    on(g, function () { g.translate(cx, cy); var gulp = 1 + .06 * hump(t, .68, .76); g.scale(gulp, gulp);
      inked(g, new Path().m(-15, 6).c(-23, 5, -20, -6, -11, -5).c(-10, -14, 0, -15, 3, -9).c(9, -13, 15, -9, 13, -3).c(21, -3, 21, 6, 14, 6).z(), 0xC9D3E2, 0x8593AD, 1.8);
      [-1, 1].forEach(function (m) { fill(g, oval(m * 4.2, -.6, 1.2, 1.7), INK); stroke(g, line(m * 6.6, -4.4, m * 2.6, -3), INK, 1.3); }); stroke(g, curve([-2.4, 3.4], [0, 1.6], [2.4, 3.4]), INK, 1.3); }); }

  // Hand to brow, sways, topples. A small ghost peeps out, sees us and hides again.
  function faint(g, t) {
    var swoon = smooth(t, .02, .12), f = Math.pow(ramp(t, .3, .44), 2), bounce = hump(t, .44, .52), p = pose({ dx: 26 * f, dy: -10 * f - 4 * bounce, rot: 7 * wave(t, 5) * swoon * (1 - ramp(t, .26, .32)) - 90 * f, sx: 1 - .06 * bounce }), brow = swoon * (1 - f);
    var l = reach(-1, mixp([K.l[0] - 7, K.l[1] + 14], [K.eyes[0][0] - 5, K.eyes[0][1] - 9], brow), mix(0, -8, brow)), q = limb(1, mix(-66, mix(4, -72, f), swoon), 1);
    fill(g, oval(32 - 4 * f, 73, mix(K.foot, 31, f), 3), INK, .2);
    var hide = smooth(t, .86, .9), gy = 38 * back(t, .55, .65) * (1 - hide) + 6 * smooth(t, .7, .78) * (1 - hide);
    if (t > .54 && hide < 1) on(g, function () { g.beginPath(); g.rect(-60, -80, 200, 142); g.clip(); fade(g, .93); g.translate(26, 74 - gy); turn(g, 5 * wave(t, 3)); g.scale(1.25, 1.25);      // the ghost, behind him
      inked(g, new Path().m(-9.5, 36).l(-9.5, -4).c(-9.5, -19, 9.5, -19, 9.5, -4).l(9.5, 36).z(), 0xFFFFFF, 0xD9E8F4, 1.7);
      var look = t < .7 ? -2 : t < .78 ? 2.4 : 0, wide = t > .79 ? 1.35 : 1;
      [-1, 1].forEach(function (m) { fill(g, oval(m * 3.4 + look, -5, 1.5 * wide, 2.2 * wide), INK); fill(g, oval(m * 6 + look * .6, -.6, 1.5, .9), 0xFF9C9C, .7); }); fill(g, oval(look, .4, wide > 1 ? 1.7 : 1, wide > 1 ? 2.1 : 1), INK);
      if (t > .7) { var a = curve([9, 4], [15, 3], [15, -4 + 3 * wave(t, 12)]); stroke(g, a, INK, 4.4); stroke(g, a, 0xFFFFFF, 1.8); } });
    hero(g, p, { behind: [q], front: [l], eyes: t > .06 && t < .93 ? "closed" : "open", shadow: 0 });
    puff(g, 26, 70, ramp(t, .43, .62), { spread: 38, size: 6, rise: 8, n: 8 }); }

  // Hides behind a little wall and waves a white flag over the top.
  function whiteFlag(g, t) {
    var jump = hump(t, .01, .16), wall = back(t, .14, .26), hide = 49 - K.top[1], peep = Math.max(4, 39 - K.eyes[0][1]), down = smooth(t, .2, .3), look = back(t, .56, .66), flag = back(t, .38, .5), arms = jump > 0 ? 62 * jump - 60 * (1 - jump) : -60;
    var p = pose({ dx: wave(t, 16) * down * (1 - look), dy: -12 * jump + mix(0, mix(hide, peep, look), down), sx: 1 + .05 * hump(t, .26, .36) });
    on(g, function () { g.beginPath(); g.rect(-60, -90, 200, 163); g.clip();
      hero(g, p, { behind: down < .5 ? [limb(-1, arms), limb(1, arms)] : [], eyes: hump(t, .76, .8) > .1 ? "closed" : look > .5 ? "sad" : "open", shadow: down < .9 ? 1 : 0 });
      if (flag > 0) { g.translate(58, 76); turn(g, 4 + 13 * wave(t, 3.4)); var L = 66 * flag, w = 24, f = new Path().m(0, -L), i, u; wood(g, line(0, 0, 0, -L), 4, 1.8);
        for (i = 1; i <= 6; i++) { u = i / 6; f.l(w * u, -L + 2.2 * u * Math.sin(u * 5 - t * 30)); } for (i = 0; i <= 6; i++) { u = 1 - i / 6; f.l(w * u, -L + 16 + 2.2 * u * Math.sin(u * 5 - t * 30)); }
        inked(g, f.z(), 0xFFFFFF, 0xE4E9F2, 1.7); var k = oval(0, -L - 1.6, 2.2, 2.2), h = oval(0, -Math.min(L, 33), 3.8, 3.6); fill(g, k, 0xFFD24A); stroke(g, k, INK, 1.2); fill(g, h, K.hand); stroke(g, h, INK, 1.6); } });
    if (wall > .02) { fill(g, oval(32, 75, 34 * Math.min(1, wall), 3.4), INK, .22); on(g, function () { g.translate(32, 76); g.scale(1, wall);
      [[[-32, 19], [-12, 23], [12, 20]], [[-31, 27], [-3, 15], [13, 18]], [[-32, 17], [-14, 25], [12, 20]]].forEach(function (row, r) { row.forEach(function (s, i) {
        inked(g, round(s[0] + .6, -10.6 - r * 10.7, s[1] - .6, 10.2, 2.6), (r + i) % 2 ? 0xDDCBA6 : 0xE9DCC0, 0xBFA778, 1.6); stroke(g, line(s[0] + 4, -8 - r * 10.7, s[0] + s[1] * .5, -8 - r * 10.7), 0xFFFFFF, 1.1, .7); }); }); }); }
    puff(g, 32, 73, ramp(t, .15, .34), { spread: 38, size: 4.4, rise: 5 }); }

  // Laser: a flash, then he is ash grey, blinks, coughs a little and shakes the ash off.
  function toasted(g, t) {
    var zap = 1 - ramp(t, .15, .2), jig = zap * wave(t, 26), clean = smooth(t, .78, .86), cough = Math.max(hump(t, .44, .5), hump(t, .54, .6)), off = hump(t, .72, .9), i, u;
    var p = pose({ dx: 1.6 * jig + 2.6 * wave(t, 26) * off, dy: -5 * hump(t, 0, .2), rot: 3 * jig + 5 * wave(t, 13) * off + 5 * cough, sy: 1 - .07 * cough });
    if (zap > 0) on(g, function () { var c = put(p, [32, 40]), z = new Path(); for (var i = 0; i < 24; i++) { var a = i / 24 * 2 * PI, r = i % 2 ? 33 : 48 * back(t, 0, .07); z[i ? "l" : "m"](c[0] + Math.cos(a) * r * .86, c[1] + Math.sin(a) * r); } fade(g, zap * 1.6); inked(g, z.z(), 0xFFE680, 0xFF9A3D, 1.8); });
    var arms = mix(-58, 48, zap) + 16 * wave(t, 13) * off;
    hero(g, p, { behind: [limb(-1, arms), limb(1, arms)], eyes: zap > .5 ? "strain" : hump(t, .27, .31) > 0 || hump(t, .35, .39) > 0 || cough > .3 || off > .3 ? "closed" : "open", ash: ramp(t, .08, .16) * (1 - clean) });
    for (i = 0; i < 6; i++) { u = ramp(t, .2 + .09 * i, .5 + .09 * i); if (u > 0 && u < 1) cloudlet(g, K.top[0] + Math.sin(i * 2.2) * 7 + 3 * Math.sin(u * 6), K.top[1] - 3 - 26 * u, 2.4 + 3.4 * u, 0xE4E8EF, 0xA9B1C2, Math.min(1, (1 - u) * 1.8)); }
    var face = put(p, [K.eyes[0][0] + 6, K.eyes[0][1] + 8]); [.46, .56].forEach(function (s) { var u = ramp(t, s, s + .16); if (u > 0 && u < 1) cloudlet(g, face[0] + 5 + 20 * u, face[1] - 3 * u, 2 + 2.8 * u, 0xC3C9D6, 0x8B93A6, 1 - u); });
    var fl = ramp(t, .74, .96); if (fl > 0 && fl < 1) for (i = 0; i < 14; i++) { var r = 14 + 26 * fl; fill(g, oval(32 + Math.cos(i * .45) * r, 44 + Math.sin(i * .45) * r * .8 + 14 * fl * fl, 1.8, 1.4), 0x8B93A6, 1 - fl); } }

  // Squashed by a door: pressed thin as a card, wobbles about, then springs back like a squeezebox.
  function accordion(g, t, door) {
    var shut = Math.pow(ramp(t, 0, .12), 2), open = smooth(t, .26, .38), thin = Math.max(0, shut * (1 - back(t, .62, .7))), ring = t > .66 ? Math.exp(-(t - .66) * 11) * Math.sin((t - .66) * 62) : 0, flap = ramp(t, .34, .4) * (1 - ramp(t, .6, .63)), after = t > .68, a = after ? -30 + 40 * ring : -50;
    var p = pose({ dx: 5 * wave(t, 3) * flap, dy: -7 * hump(t, .62, .74), rot: 9 * wave(t, 5) * flap + 4 * wave(t, 3) * ramp(t, .78, .84), sx: mix(1, .24, thin) + .34 * ring, sy: mix(1, 1.16, thin) - .2 * ring });
    hero(g, p, { behind: [limb(-1, a), limb(1, a)], eyes: after ? "dizzy" : t > .1 ? "closed" : "open", shadow: mix(1, .4, thin), spin: t * 3 });
    if (open < 1) { [-1, 1].forEach(function (m) { on(g, function () { var w = 19, x = 32 + m * (mix(46, 8, shut) + 44 * open) - (m > 0 ? 0 : w); fade(g, Math.min(1, (1 - open) * 2) * ramp(t, 0, .03)); inked(g, round(x, 0, w, 74, 3), door[0], door[1], 2);
        for (var i = 1; i < 5; i++) { var y = i * 14.8, xx = x + w * (i % 2 ? .65 : .35); stroke(g, line(x + 1, y, x + w - 1, y), INK, 1.2, .65); stroke(g, line(xx, y - 14.8, xx, y), INK, 1.2, .65); } }); });
      if (shut >= 1) ticks(g, [32, 0], 8, ramp(t, .12, .26)); }
    if (after) for (var i = 0; i < 3; i++) { var b = t * 14 + i * 2.094; star(g, [K.top[0] + 17 * Math.cos(b), K.top[1] - 5 + 4.4 * Math.sin(b)], 3.4 * back(t, .7, .78), t * 700, 1, 1.1); } }

  // Falls in a pit: runs on air, stops, looks down, holds up a small sign, and drops.
  function midAir(g, t) {
    var run = 1 - ramp(t, .26, .3), sign = back(t, .44, .52), gone = Math.pow(ramp(t, .7, .88), 1.7), stretch = hump(t, .64, .74), s = Math.max(.001, 1 - gone), up = sign > .02;
    on(g, function () { g.translate(32, 46 + 10 * gone); g.scale(s, s); turn(g, gone * 200); g.translate(-32, -46);
      var p = pose({ dx: 1.5 * wave(t, 12) * run, dy: -5 + 1.4 * wave(t, 3) * (1 - run) - 2 * Math.abs(wave(t, 12)) * run, rot: 7 * run + 5 * hump(t, .32, .44), sy: 1 + .13 * stretch - .05 * hump(t, .3, .42), sx: 1 - .08 * stretch });
      if (run > 0) [24, 40].forEach(function (fx, i) { var x = put(p, [fx, 72]); [0, 1].forEach(function (j) { var a = t * 60 + i + j * PI, c = new Path(); c.s.push(["a", x[0], x[1], 5.4, a, a + 2.1]); stroke(g, c, 0xFFFFFF, 2.6); stroke(g, c, INK, 1.3); }); });
      var q = up ? limb(1, mix(-50, 38, Math.min(1, sign)), -2) : limb(1, mix(-50, 6 * wave(t, 9), run)), l = limb(-1, up ? -35 : mix(-50, -6 * wave(t, 9), run));
      if (up) on(g, function () { var c = put(p, q.b); g.translate(c[0], c[1]); turn(g, 8 + 4 * wave(t, 5)); g.scale(sign, sign); wood(g, line(0, 5, 0, -10), 3.8, 1.6); inked(g, round(-9, -28, 18, 19, 3), 0xFFF6E0, 0xEAD9AE, 1.8); stroke(g, line(0, -24, 0, -17), 0xE0492C, 3.2); fill(g, oval(0, -12.6, 1.9, 1.9), 0xE0492C); });
      hero(g, p, { behind: [l, q], eyes: t > .34 ? "sad" : "open", shadow: 0 });
      if (t > .32 && gone <= 0) [0, 1].forEach(function (i) { var u = frac(t * 4 + i * .5); drop(g, K.top[0] + (i ? 14 : -13), K.top[1] + 8 + 12 * u, 1.7, 1 - u); }); });
    puff(g, 32, 56, ramp(t, .86, 1), { spread: 18, size: 6, rise: 14, light: 0xFFFFFF, dark: 0xD9E0EA }); }

  // ---- what the page uses ----
  var WIN = { starRoll: starRoll, juggle: juggle, surf: surf, conga: conga, bow: bow, starLift: starLift }, LOSE = { rainCloud: rainCloud, faint: faint, whiteFlag: whiteFlag, toasted: toasted, accordion: accordion, midAir: midAir };
  var lastWin = "", out = ["rainCloud", "faint", "whiteFlag"], outAt = Math.floor(Math.random() * 3), top = K.top[1];
  // [highest point, half width] in design units, so the dance can step in from the edge of the board
  var ROOM = { starRoll: [top - 22, 52], juggle: [top - 38, 36], surf: [top - 46, 56], conga: [top - 12, 66], bow: [top - 25, 60], starLift: [-45, 42], rainCloud: [top - 40, 42], faint: [top - 6, 46], whiteFlag: [-3, 52], toasted: [-12, 45], accordion: [top - 14, 50] };
  window.PFDance = {
    wins: Object.keys(WIN), loses: Object.keys(LOSE),
    seconds: function (d) { return WIN[d] ? 2.5 : d === "toasted" || d === "midAir" ? 1.8 : 2; },
    // The star roll comes up most, the surfer only on a perfect. Never the same one twice running.
    win: function (perfect) { var bag = ["starRoll", "starRoll", "starRoll", "juggle", "conga", "bow", "starLift"]; if (perfect) for (var i = 0; i < 9; i++) bag.push("surf"); bag = bag.filter(function (d) { return d !== lastWin; }); return (lastWin = bag[Math.floor(Math.random() * bag.length)]); },
    // Out of moves: they take turns. (The white flag is for robots in the game; there are none here.)
    outOfMoves: function () { outAt = (outAt + 1) % out.length; return out[outAt]; },
    // when a star lands, in the dance's own time
    landings: function (d, n) { var r = [], i; if (d === "surf") return n > 1 ? [.93] : []; if (d === "conga") return [.88]; if (d === "starLift") return [.75];
      for (i = 0; i < n; i++) r.push(d === "starRoll" ? .68 + .11 * i : d === "juggle" ? .735 + .07 * i : .44 + (n === 3 ? .085 : .12) * i); return r; },
    still: function (d) { return WIN[d] ? .97 : d === "rainCloud" || d === "midAir" ? .6 : d === "toasted" ? .4 : .8; },      // for people who ask for less movement
    // how far he steps in from an edge, in tiles
    nudge: function (d, row, column, rows, cols) { var k = ROOM[d]; if (!k) return [0, 0]; var z = WIN[d] ? 2 : 1.8, need = (72 - k[0]) * z / 80, down = Math.min(Math.max(0, need - row - 1.5), rows - 1 - row), half = k[1] * z / 80, l = column + .75, r = cols - column - .25;
      return [l < half ? Math.min(half - l, Math.max(0, r - half)) : r < half ? -Math.min(half - r, Math.max(0, l - half)) : 0, down]; },
    draw: function (g, d, x, y, tile, t, o) { o = o || {}; var win = WIN[d], z = win ? mix(1, 2, back(t, 0, .09)) : mix(1, d === "midAir" ? 1.6 : 1.8, back(t, 0, .1)), s = tile / 80;
      g.save(); g.translate(x + tile / 2, y + 72 * s); g.scale(s * z, s * z); g.translate(-32, -72);
      if (win) { glum = 0; win(g, Math.max(1, Math.min(3, o.stars || 3)), t); }
      else { var sad = d === "rainCloud" ? .16 : d === "midAir" ? .34 : .04; glum = smooth(t, sad, sad + .09); LOSE[d](g, t, o.door || [0xFFCB6E, 0xFF9A1F]); glum = 0; }
      g.restore(); } };
})();
