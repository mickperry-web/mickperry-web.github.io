// Pathfinder level page: reads a level code, draws the board with the game's own tiles and lets you play it.
(function () {
  "use strict";
  var STORE = "https://apps.apple.com/app/id6850434167";
  var PLAY = "https://mickperry-web.github.io/pathfinder/play/";
  var GOOGLE_PLAY = "";            // fill in when the Android version is out: a second button then appears
  var BASE = window.PF_BASE || ""; // where tiles/ lives, seen from the page
  var $ = function (id) { return document.getElementById(id); };

  // The game's fixed level-name words (CreatorNames.swift, frozen as part of the PF1 format).
  var ADJ = ["Golden","Windy","Silent","Ancient","Hidden","Misty","Sunny","Frozen","Crystal","Emerald","Ruby","Sapphire",
    "Copper","Silver","Marble","Jade","Dusty","Stormy","Mighty","Gentle","Secret","Lucky","Brave","Clever","Sleepy",
    "Whispering","Shining","Twisting","Floating","Painted","Royal","Wild","Starry","Moonlit","Blazing","Echoing","Tiny",
    "Giant","Lost","Lonely","Rocky","Sandy","Leafy","Icy","Rainy","Breezy","Glowing","Humming","Dancing","Puzzling",
    "Winding","Crooked","Narrow","Endless","Sacred","Mossy","Coral","Amber","Velvet","Thunder","Sunset","Morning",
    "Clockwork","Merry"];
  var NOUN = ["Sphinx","Canyon","Lagoon","Pyramid","Temple","Tower","Garden","Wall","Colossus","Lighthouse","Oasis","Dune",
    "Citadel","Bridge","Palace","Maze","Harbor","Statue","Gate","Courtyard","Fountain","Obelisk","Terrace","Vault","Arena",
    "Market","Desert","Valley","Summit","Glacier","Jungle","Reef","Volcano","Waterfall","River","Island","Cavern","Tunnel",
    "Fortress","Ruins","Monument","Dome","Archway","Staircase","Pagoda","Mesa","Plateau","Meadow","Forest","Cliff","Bay",
    "Peak","Spire","Sanctuary","Library","Observatory","Amphitheater","Aqueduct","Pavilion","Bazaar","Crossing",
    "Labyrinth","Hideout","Kingdom"];
  // ---- PF1 level code -> board (a JavaScript twin of the game's CreatorShareCode decoder) ----
  var PALETTE = ["empty","wall","playerStart","goal","star","block","iceBlock","laserTurretUp","laserTurretDown",
    "laserTurretLeft","laserTurretRight","button","door","button2","door2","timedSwitch","timedDoor",
    "teleporterA1","teleporterB1","teleporterA2","teleporterB2","crumblingFloor"];
  var B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ", SALT = [1,0,1,0,0,0,0,0,0,0,0,1];
  function crc16(bits) { var c = 0xFFFF; for (var i = 0; i < bits.length; i++) { var top = (c >> 15) & 1;
    c = (c << 1) & 0xFFFF; if (top ^ bits[i]) c ^= 0x1021; } return c; }
  function look(x) { return x.replace(/O/g, "0").replace(/[IL]/g, "1"); }
  function decodeLevel(text) {
    var t = text.toUpperCase(), re = /\bPF\s*-?\s*([0-9ILO])\s*-?\s*([0-9A-Z][0-9A-Z\-\s]*)/g, m, cands = [];
    while ((m = re.exec(t))) { if (look(m[1]) !== "1") continue;
      var toks = m[2].trim().split(/\s+/).map(function (x) { return look(x.replace(/-/g, "")); });
      for (var k = toks.length; k > 0; k--) cands.push(toks.slice(0, k).join("")); }
    for (var ci = 0; ci < cands.length; ci++) {
      var body = cands[ci], bits = [], ok = true;
      for (var j = 0; j < body.length; j++) { var v = B32.indexOf(body[j]); if (v < 0) { ok = false; break; }
        for (var b = 4; b >= 0; b--) bits.push((v >> b) & 1); }
      if (!ok || bits.length < 40) continue;
      var pay = bits.slice(0, -16), sum = 0; bits.slice(-16).forEach(function (x) { sum = sum * 2 + x; });
      if (crc16(SALT.concat(pay)) !== sum) continue;
      try { return readPayload(pay); } catch (e) { return null; }
    }
    return null;
  }
  function readPayload(bits) {
    var p = 0; function get(n) { if (p + n > bits.length) throw 1; var v = 0; for (var i = 0; i < n; i++) v = v * 2 + bits[p++]; return v; }
    var rows = get(4) + 3, cols = get(4) + 3, perfect = get(7), limit = perfect + get(7); var flags = get(4);
    if (flags & 8) throw 1; var fixed = !!(flags & 4); var adj = -1, noun = -1; if (flags & 2) { adj = get(6); noun = get(6); }
    var grid = [];
    for (var r = 0; r < rows; r++) { var row = []; for (var c = 0; c < cols; c++) { var i;
      if (fixed) i = get(5); else if (get(1) === 0) i = 0; else if (get(1) === 0) i = 1; else { i = get(5); if (i < 2) throw 1; }
      if (i >= PALETTE.length) throw 1; row.push(PALETTE[i]); } grid.push(row); }
    var timers = {};
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) if (grid[r][c] === "timedSwitch") timers[r + "," + c] = get(5);
    return { grid: grid, timers: timers, perfect: perfect, limit: limit,
      name: (ADJ[adj] && NOUN[noun]) ? ADJ[adj] + " " + NOUN[noun] : "" };
  }


  window.PFDecode = function (code) { code = tidy(code); return code ? decodeLevel(code) : null; };
  function tidy(c) { c = (c || "").replace(/[\s+]/g, "").toUpperCase();
    if (c && !/^PF/.test(c)) c = "PF1-" + (c.replace(/-/g, "").match(/.{1,5}/g) || []).join("-");
    return c; }

  var pics = {};
  function pic(n) { if (!pics[n]) { var im = new Image(); im.onload = function () { draw(); }; im.src = BASE + "tiles/" + n + ".png"; pics[n] = im; } return pics[n]; }

  var lv = null, game = null, moves = 0, got = 0, over = false, busy = false, queue = [], anim = null, code = "", T = 96;
  var cv, ctx;
  var OPENS = { door: "d1", door2: "d2", timedDoor: "tdoor" };

  function xy(p) { return [(p % game.w) * T, Math.floor(p / game.w) * T]; }
  function put(name, x, y, s, alpha) { var im = pic(name); if (!im.complete || !im.naturalWidth) return; s = s === undefined ? 1 : s;
    ctx.globalAlpha = alpha === undefined ? 1 : alpha; ctx.drawImage(im, x + T * (1 - s) / 2, y + T * (1 - s) / 2, T * s, T * s); ctx.globalAlpha = 1; }

  function draw() {
    if (!game) return;
    var g = lv.grid, H = game.h, W = game.w, r, c, p, q;
    function wall(r, c) { return r >= 0 && r < H && c >= 0 && c < W && g[r][c] === "wall"; }
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (r = 0; r < H; r++) for (c = 0; c < W; c++) {
      p = r * W + c; var t = game.base[p], x = c * T, y = r * T;
      if (t === "wall") { put("wall_j" + ((wall(r - 1, c) ? 1 : 0) | (wall(r, c + 1) ? 2 : 0) | (wall(r + 1, c) ? 4 : 0) | (wall(r, c - 1) ? 8 : 0)) + "_o" + (r % 2), x, y); continue; }
      put("floor_s" + ((wall(r - 1, c) ? 1 : 0) | (wall(r, c - 1) ? 2 : 0)), x, y);
      if (game.pits.has(p)) { ctx.fillStyle = "#2b334d"; ctx.beginPath(); ctx.rect(x + 3, y + 3, T - 6, T - 6); ctx.fill();
        ctx.fillStyle = "#151a2b"; ctx.fillRect(x + 3, y + 3, T - 6, 14); }
      else if (t === "star") { if (game.stars.has(p) || (anim && anim.stars.has(p))) put("star", x, y); }
      else if (t === "timedSwitch") put("timedSwitch_" + Math.max(1, Math.min(20, game.timers[p] || lv.timers[r + "," + c] || 1)), x, y);
      else if (OPENS[t]) put(t, x, y, 1, game[OPENS[t]] ? 0.22 : 1);
      else if (t !== "empty") put(t, x, y);
    }
    var bm = anim ? anim.beams : game.beams();
    bm.forEach(function (ds, p) { q = xy(p); ds.forEach(function (d) {
      var hz = d[0] === 0; [[22, "rgba(255,60,50,.22)"], [10, "#ff3b30"], [3, "#fff"]].forEach(function (s) { ctx.fillStyle = s[1];
        if (hz) ctx.fillRect(q[0], q[1] + (T - s[0]) / 2, T, s[0]); else ctx.fillRect(q[0] + (T - s[0]) / 2, q[1], s[0], T); }); }); });
    if (anim) { anim.items.forEach(function (i) { var a = xy(i.from), b = xy(i.to), k = Math.min(1, anim.k * anim.span / i.len);
        put(i.name, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, i.shrink && k === 1 ? 0.5 : 1); });
    } else {
      game.blocks.forEach(function (p) { q = xy(p); put("block", q[0], q[1]); });
      game.ice.forEach(function (p) { q = xy(p); put("iceBlock", q[0], q[1]); });
      q = xy(game.player); put("hero", q[0], q[1], over === "fall" ? 0.5 : 1);
    }
  }

  function hud() {
    $("moves").innerHTML = "<b>" + moves + "</b> / " + lv.limit;
    got = game.start.stars.length - game.stars.size;
    $("stars").innerHTML = [0, 1, 2].map(function (i) { return '<i class="' + (i < got ? "on" : "") + '">★</i>'; }).join("");
    $("stars").setAttribute("aria-label", got + " of 3 stars");
  }

  function swipe(d) {
    if (!game || over) return;
    if (busy) { if (queue.length < 2) queue.push(d); return; }
    var was = { player: game.player, blocks: new Set(game.blocks), ice: new Set(game.ice), stars: new Set(game.stars), beams: game.beams() };
    var res = game.step(d);
    if (!res) { nudge(d); return; }
    moves++;
    var delta = { U: -game.w, D: game.w, L: -1, R: 1 }[d], items = [], span = 1;
    res.fx.forEach(function (f) {
      if (f.k !== "block" && f.k !== "ice") return;
      var len = Math.max(1, Math.round(Math.abs(f.to - f.from) / Math.abs(delta))); span = Math.max(span, len * 0.6);
      (f.k === "ice" ? was.ice : was.blocks).delete(f.from);
      items.push({ name: f.k === "ice" ? "iceBlock" : "block", from: f.from, to: f.to, len: f.k === "ice" ? len * 0.6 : 1, shrink: !!f.fell });
    });
    was.blocks.forEach(function (p) { items.push({ name: "block", from: p, to: p, len: 1 }); });
    was.ice.forEach(function (p) { items.push({ name: "iceBlock", from: p, to: p, len: 1 }); });
    items.push({ name: "hero", from: was.player, to: was.player + delta, len: 1 });
    anim = { items: items, span: span, stars: was.stars, beams: was.beams, k: 0 }; busy = true;
    var t0 = performance.now(), ms = 120 * span;
    var finished = false;
    function end() { if (finished) return; finished = true; anim = null; busy = false; hud();
      if (res.end) finish(res.end); else if (moves >= lv.limit) finish("limit");
      draw(); if (queue.length && !over) swipe(queue.shift()); }
    (function tick(now) { if (finished) return; anim.k = Math.max(0, Math.min(1, (now - t0) / ms)); draw(); if (anim.k < 1) requestAnimationFrame(tick); else end(); })(t0);
    setTimeout(end, ms + 400);   // a hidden page gets no animation frames: finish the move anyway
  }
  function nudge(d) { cv.className = ""; void cv.offsetWidth; cv.className = "no" + d; }

  function finish(why) {
    over = why; queue = []; var win = why === "win", full = win && got === 3, perfect = full && moves <= lv.perfect;
    $("rtitle").textContent = perfect ? "Perfect!" : full ? "All three stars!" : win ? "You made it!" :
      why === "limit" ? "Out of moves" : why === "laser" ? "Zapped by the laser" : why === "fall" ? "The floor gave way" : "Caught in the door";
    $("rtext").textContent = perfect ? "You found the shortest route there is: " + moves + " moves." :
      full ? moves + " moves. The perfect route takes " + lv.perfect + ". Can you find it?" :
      win ? "You got " + got + " of the 3 stars in " + moves + " moves. Now try for all three." : "Have another go. The perfect route takes " + lv.perfect + " moves.";
    $("again").textContent = perfect ? "Play it again" : "Try again";
    $("result").className = win ? "win" : "lose"; $("dare").hidden = !win; $("rget").hidden = !win;
    setTimeout(function () { if (over) $("result").hidden = false; }, win ? 350 : 600);
  }
  function restart() { game.reset(); moves = 0; over = false; queue = []; anim = null; $("result").hidden = true; hud(); draw(); }

  window.PFLoad = function (text) {
    var c = tidy(text), l = c ? decodeLevel(c) : null; if (!l) return false;
    code = c; lv = l; game = new window.PathfinderGame(l.grid, l.timers); cv = $("board"); ctx = cv.getContext("2d");
    cv.width = game.w * T; cv.height = game.h * T; cv.style.aspectRatio = game.w + " / " + game.h;
    document.documentElement.style.setProperty("--ratio", game.w / game.h);
    $("title").textContent = l.name || "Can you beat it?"; $("goalline").textContent = "3 stars, then the finish. Perfect: " + l.perfect + " moves";
    $("play").hidden = false; document.body.classList.add("ready"); restart(); return true;
  };
  window.PFLink = function () { return PLAY + "?c=" + code.replace(/^PF1-/, "").replace(/-/g, ""); };

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-store]").forEach(function (a) { a.href = STORE; });
    document.querySelectorAll("[data-google]").forEach(function (a) { if (GOOGLE_PLAY) { a.href = GOOGLE_PLAY; a.hidden = false; } });
    $("again").onclick = restart; $("restart").onclick = restart;
    $("dare").onclick = function () { var u = window.PFLink(), b = $("dare"), t = "Can you beat this Pathfinder level? I did it in " + moves + " moves.";
      if (navigator.share) navigator.share({ text: t, url: u }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + u).then(function () { b.textContent = "Link copied"; }); };
    ["U", "D", "L", "R"].forEach(function (d) { $("b" + d).onclick = function () { swipe(d); }; });
    addEventListener("keydown", function (e) { var d = { ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R" }[e.key]; if (d && game) { e.preventDefault(); swipe(d); } });
    var b = $("board"), s = null;
    b.addEventListener("pointerdown", function (e) { s = [e.clientX, e.clientY]; try { b.setPointerCapture(e.pointerId); } catch (x) {} });
    b.addEventListener("pointermove", function (e) { if (!s) return; var dx = e.clientX - s[0], dy = e.clientY - s[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; s = null; swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : (dy > 0 ? "D" : "U")); });
    ["pointerup", "pointercancel"].forEach(function (n) { b.addEventListener(n, function () { s = null; }); });
  });
})();
