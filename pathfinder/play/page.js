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

  // ---- an anonymous count ----
  // Five things only: opened, first move, solved, perfect, tapped "Get the game"; each with the puzzle's name and the site
  // the visitor came from. No cookies, nothing saved on the phone, no names. (Opening the page once with #mine leaves the maker's own phone out.)
  var COUNTER = "https://pathfinderpuzzle.goatcounter.com/count", SENT = {}, FROM = cameFrom();
  function cameFrom() {
    var q = location.search || "", s = (q.match(/[?&]s=(fb|ig|yt|tt|rd|x)(?:&|$)/) || [])[1]; if (s) return s;
    var ua = navigator.userAgent || "", h = ((document.referrer || "").match(/^[a-z-]+:\/\/([^\/]+)/i) || [])[1] || "", w = h + " " + ua;
    return /instagram/i.test(w) ? "ig" : /tiktok|musical_ly|bytedance/i.test(w) ? "tt" : /facebook|FBAN|FBAV/i.test(w) || /[?&]fbclid=/.test(q) ? "fb" :
      /youtube/i.test(w) ? "yt" : /reddit/i.test(w) ? "rd" : /^(www\.|mobile\.)?(t\.co|x\.com|twitter\.com)$/i.test(h) || /twitter/i.test(ua) ? "x" : /google|bing|duckduckgo/i.test(h) ? "search" : "direct";
  }
  function count(what) {
    var name = String((lv && lv.name) || "none").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), p = [what, name, FROM].join(".");
    if (SENT[p] || (route && what !== "watched" && what !== "store")) return; SENT[p] = 1; if (window.PFCOUNT) window.PFCOUNT.push(p);
    try {
      if (location.hash === "#mine") localStorage.setItem("pf-mine", "1");
      if (location.hostname !== "mickperry-web.github.io" || localStorage.getItem("pf-mine")) return;
    } catch (e) { if (location.hostname !== "mickperry-web.github.io") return; }
    var u = COUNTER + "?p=" + encodeURIComponent(p) + "&e=true&rnd=" + Math.random().toString(36).slice(2);
    try { if (!navigator.sendBeacon || !navigator.sendBeacon(u)) new Image().src = u; } catch (e) {}
  }

  // ---- the game's own sounds, all in one file ----
  var SFX = {"move_wood1":[0.5,0.12],"move_wood2":[0.74,0.117],"move_wood3":[0.9766,0.124],"blocked_A":[1.2201,0.17],"push_stone1":[1.5101,0.659],"push_stone2":[2.2887,0.697],"ice_slide":[3.106,1.72],"ice_knock1":[4.946,0.42],"ice_knock2":[5.486,0.42],"ice_clack1":[6.026,0.46],"ice_clack2":[6.606,0.46],"destroy_B":[7.186,1.085],"button_on_A":[8.391,0.529],"button_off_A":[9.0395,0.42],"door_open_A":[9.5791,1.612],"door_close_A":[11.3111,1.11],"timed_tick_A":[12.5407,0.404],"timed_last_A":[13.065,1.254],"teleport_B":[14.4395,0.85],"crumble_A":[15.4095,0.658],"star_twinkle1":[16.1872,1.701],"star_twinkle2":[18.008,1.35],"star_twinkle3":[19.4779,1.135],"stars_finish":[20.7331,1.42],"goal_celesta":[22.2735,2.0],"perfect_harp":[24.3935,2.9],"out_of_moves_A":[27.4135,2.629],"sting_zap":[30.1622,1.237],"sting_fall":[31.5188,1.3],"sting_squash":[32.9388,0.796],"death_A":[33.8551,1.399],"moves_low1":[35.3742,0.757],"moves_low2":[36.2515,0.693],"moves_low3":[37.0646,0.772],"moves_low4":[37.9563,0.717],"moves_last":[38.7929,0.894],"tap_soft":[39.8068,0.1]}, ac = null, tape = null, out = null, lag = 0, glide = null, turn = {}, quiet = false, tune = null, tuneOn = false, TUNE = .28;
  try { quiet = localStorage.getItem("pf-quiet") === "1"; } catch (e) {}
  function loadSound() {
    var A = window.AudioContext || window.webkitAudioContext; if (!A || ac) return;
    try { ac = new A(); out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination); } catch (e) { ac = null; return; }
    fetch(BASE + "sounds.m4a?v=1").then(function (r) { return r.arrayBuffer(); }).then(function (b) { ac.decodeAudioData(b, function (t) {
      var d = t.getChannelData(0), n = Math.floor(t.sampleRate * .48), i = 0; while (i < n && Math.abs(d[i]) < .1) i++; lag = i < n ? i / t.sampleRate - .3 : 0; tape = t; }, function () {}); }).catch(function () {}).then(loadTune);
    ac.onstatechange = function () { showQuiet(); startTune(); };
    ["pointerdown", "keydown"].forEach(function (n) { $("sound").addEventListener(n, function () { wasSilent = quiet || ac.state !== "running"; }, true); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) ac.suspend(); else if (!quiet && tuneOn) ac.resume(); });
    ["pointerdown", "pointerup", "touchend", "click", "keydown"].forEach(function (n) { document.addEventListener(n, function () { if (!quiet && ac.state !== "running") ac.resume(); }, true); });
  }
  // The theme tune, quietly under the game. It is fetched and unpacked while the page waits, so it starts on the first tap.
  var tuneTape = null, tuneAsked = false;
  function loadTune() {
    if (tuneAsked || quiet || !ac) return; tuneAsked = true;
    fetch(BASE + "theme.m4a?v=7").then(function (r) { return r.arrayBuffer(); }).then(function (b) { ac.decodeAudioData(b, function (t) { tuneTape = t; startTune(); }, function () {}); }).catch(function () { tuneAsked = false; });
  }
  function startTune() {
    if (tuneOn || quiet || !ac || ac.state !== "running") return; if (!tuneTape) return loadTune(); tuneOn = true;
    var n = ac.createBufferSource(); tune = ac.createGain(); tune.gain.value = 0; n.buffer = tuneTape; n.loop = true; n.loopStart = .2; n.loopEnd = 49.02; n.connect(tune); tune.connect(ac.destination); n.start(); tune.gain.setTargetAtTime(TUNE, ac.currentTime, .05);
  }
  function dipTune() { if (!tune) return; tune.gain.setTargetAtTime(TUNE * .25, ac.currentTime, .1); tune.gain.setTargetAtTime(TUNE, ac.currentTime + 2.6, .8); }
  function snd(name) {
    if (Array.isArray(name)) { var k = turn[name[0]] = ((turn[name[0]] || 0) + 1) % name.length; name = name[k]; }
    if (window.PFHEAR) window.PFHEAR.push(name); if (quiet || !ac || !tape) return;
    if (ac.state === "running") return play(name); var asked = now(); ac.resume().then(function () { if (now() - asked < .3) play(name); }).catch(function () {});
  }
  function play(name) { var m = SFX[name], n = ac.createBufferSource(), g = ac.createGain(); n.buffer = tape; n.connect(g); g.connect(out); n.start(0, Math.max(0, m[0] + lag), m[1]); if (name === "ice_slide") glide = g; }
  function hushGlide() { if (glide && ac) { glide.gain.setTargetAtTime(0, ac.currentTime, .03); glide = null; } }
  // iPhone Safari only allows sound after a tap, not a swipe. Until then the speaker shows as off and pulses, and tapping it turns the sound on.
  var wasSilent = null;
  function showQuiet() { var b = $("sound"), wait = !quiet && !!ac && ac.state !== "running"; b.classList.toggle("off", quiet || wait); b.classList.toggle("wait", wait); b.setAttribute("aria-label", quiet || wait ? "Turn sound on" : "Turn sound off"); }
  function flipQuiet() { var on = wasSilent === null ? quiet : wasSilent; wasSilent = null; quiet = !on; try { localStorage.setItem("pf-quiet", quiet ? "1" : "0"); } catch (e) {} if (on) { if (ac && ac.state !== "running") ac.resume(); snd("tap_soft"); } else if (ac) ac.suspend(); showQuiet(); }

  // ---- the board and its animations: the same shapes and timings as the game ----
  var GLIDE = 0.225, STEP = 0.07, ICE = 0.105, FLASH = 0.39, INK = "#2b334d";
  var pics = {};
  function pic(n) { if (!pics[n]) { var im = new Image(); im.onload = function () { heroCut = null; wake(); }; im.src = BASE + "tiles/" + n + ".png"; pics[n] = im; } return pics[n]; }
  function ok(im) { return im.complete && im.naturalWidth; }

  var lv = null, game = null, moves = 0, got = 0, shown = 0, over = false, busy = false, queue = [], code = "", T = 128, runId = 0;
  var cv, ctx, sky, sctx, view = null, movers = [], fx = [], later = [], doors = {}, bumps = {}, hero = "stand", heroT = 0, dance = 0, heroCut = null, intro = -9, moment = null;
  var DOOR = { door: "d1", door2: "d2", timedDoor: "tdoor" };
  function now() { return performance.now() / 1000; }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function at(s, fn) { later.push({ t: now() + s, fn: fn, run: runId }); wake(); }
  function add(o) { o.t0 = now() + (o.wait || 0); fx.push(o); wake(); }
  function X(p) { return (p % game.w) * T; }
  function Y(p) { return Math.floor(p / game.w) * T; }

  function snap() { return { player: game.player, blocks: new Set(game.blocks), ice: new Set(game.ice), stars: new Set(game.stars), pits: new Set(game.pits),
    timers: Object.assign({}, game.timers), d1: game.d1, d2: game.d2, tdoor: game.tdoor, beams: game.beams(), hero: true }; }

  // One clock drives everything. A hidden page gets no animation frames, so a slow timer keeps moves finishing.
  var asleep = true, tick1 = 0, tick2 = 0;
  function wake() { if (asleep && game) { asleep = false; next(); } }
  function next() { tick1 = requestAnimationFrame(frame); tick2 = setTimeout(frame, 250); }
  function frame() {
    cancelAnimationFrame(tick1); clearTimeout(tick2);
    var t = now(), due = later.filter(function (l) { return l.t <= t; }).sort(function (a, b) { return a.t - b.t; });
    later = later.filter(function (l) { return l.t > t; });
    due.forEach(function (l) { if (l.run === runId) l.fn(); });
    fx = fx.filter(function (f) { return t < f.t0 + f.dur; });
    draw();
    var moving = later.length || fx.length || movers.length || (moment ? t < moment.t0 + moment.sec + .4 : hero !== "stand") || view.pits.size || Object.keys(view.timers).length || t < intro + 1.6 ||
      Object.keys(doors).some(function (k) { return doors[k].v !== doors[k].to; }) || Object.keys(caps).some(function (k) { return caps[k].v !== caps[k].to; });
    if (moving) next(); else asleep = true;
  }

  function img(c, name, x, y, sx, sy, rot, a) {     // centred on the tile at x,y
    var im = typeof name === "string" ? pic(name) : name; if (im.tagName === "IMG" && !ok(im)) return;
    c.save(); c.translate(x + T / 2, y + T / 2); if (rot) c.rotate(rot); if (sx !== undefined) c.scale(sx, sy === undefined ? sx : sy);
    if (a !== undefined) c.globalAlpha = a; c.drawImage(im, -T / 2, -T / 2, T, T); c.restore(); }
  function outlinedHero() {
    if (heroCut) return heroCut; var im = pic("hero"); if (!ok(im)) return im;
    var o = document.createElement("canvas"); o.width = o.height = T; var c = o.getContext("2d");
    c.shadowColor = "#fff"; c.shadowBlur = T * 0.05; for (var i = 0; i < 3; i++) c.drawImage(im, 0, 0, T, T); c.shadowBlur = 0; c.drawImage(im, 0, 0, T, T);
    return (heroCut = o); }
  function halo(c, x, y, k) { c.save(); c.globalAlpha = k; var g = c.createRadialGradient(x + T / 2, y + T * .52, T * .12, x + T / 2, y + T * .52, T * .48);
    g.addColorStop(0, "rgba(255,213,74,.8)"); g.addColorStop(.6, "rgba(255,213,74,.5)"); g.addColorStop(1, "rgba(255,213,74,0)"); c.fillStyle = g; c.fillRect(x, y, T, T);
    c.fillStyle = "rgba(242,167,27,.55)"; oval(c, x + T / 2, y + T * .88, T * .34, T * .08); c.fill(); c.restore(); }
  function oval(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); }
  function star(c, x, y, s, rot, a) { c.save(); c.translate(x, y); c.rotate(rot || 0); c.globalAlpha = a === undefined ? 1 : a; c.beginPath();
    for (var i = 0; i < 10; i++) { var q = i * Math.PI / 5 - Math.PI / 2, r = s / 2 * (i % 2 ? .45 : 1); c.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
    c.closePath(); var g = c.createLinearGradient(0, -s / 2, 0, s / 2); g.addColorStop(0, "#ffe79a"); g.addColorStop(1, "#ffc42e"); c.fillStyle = g; c.fill();
    c.lineWidth = Math.max(1, s * .09); c.lineJoin = "round"; c.strokeStyle = "#a8700e"; c.stroke(); c.restore(); }

  // effects -------------------------------------------------------------
  function bolt(from, to, wait, fromSky) { at(wait || 0, function () { snd("teleport_B"); }); add({ wait: wait, dur: .35, z: 2, draw: function (c, t) {
    var x0 = X(from) + T / 2, y0 = fromSky ? -T : Y(from) + T / 2, x1 = X(to) + T / 2, y1 = Y(to) + T / 2;
    function jag(ax, ay, bx, by, n, j) { var L = Math.max(1, Math.hypot(bx - ax, by - ay)), nx = -(by - ay) / L, ny = (bx - ax) / L; c.beginPath(); c.moveTo(ax, ay);
      for (var i = 1; i < n; i++) { var k = i / n, o = (Math.random() * 2 - 1) * j; c.lineTo(ax + (bx - ax) * k + nx * o, ay + (by - ay) * k + ny * o); } c.lineTo(bx, by); }
    var a = t < .03 ? 1 : Math.pow(1 - (t - .03) / .32, 2); c.save(); c.globalAlpha = clamp(a); c.lineCap = c.lineJoin = "round";
    jag(x0, y0, x1, y1, 14, T * .22); c.strokeStyle = "rgba(60,90,255,.55)"; c.lineWidth = T * .13; c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = T * .05; c.stroke();
    c.strokeStyle = "rgba(60,90,255,.75)"; c.lineWidth = T * .03; var mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    for (var f = 0; f < 2; f++) { jag(mx, my, mx + (Math.random() * 2 - 1) * T * .8, my + (Math.random() * 2 - 1) * T * .8, 6, T * .2); c.stroke(); } c.restore(); } }); }

  var SH = [[[.42,.55],[0,.25],[0,0],[.3,0]],[[.42,.55],[.3,0],[.78,0]],[[.42,.55],[.78,0],[1,0],[1,.42]],[[.42,.55],[1,.42],[1,1],[.7,1]],[[.42,.55],[.7,1],[.22,1]],[[.42,.55],[.22,1],[0,1],[0,.25]]],
      TONE = ["#f3e4bc","#e6ce97","#efdcac","#e2c88e","#ecd7a4","#e0c588"], SPIN = [-24, 18, -14, 22, -20, 16];
  function crumble(p) { view.pits.add(p); snd("crumble_A"); add({ dur: .6, z: 0, draw: function (c, t) { var x = X(p), y = Y(p); c.save(); c.beginPath(); c.rect(x, y, T, T); c.clip(); c.fillStyle = "#000"; c.fillRect(x, y, T, T);
    SH.forEach(function (s, i) { var q = clamp((t - i * .045) / .38); if (q >= 1) return; var cx = 0, cy = 0; s.forEach(function (v) { cx += v[0] / s.length; cy += v[1] / s.length; });
      c.save(); c.globalAlpha = q < .55 ? 1 : 1 - (q - .55) / .45; c.translate(x + (cx + (cx - .42) * .25 * q) * T, y + (cy + q * q * .9) * T); c.rotate(SPIN[i] * q * Math.PI / 180); c.scale(1 - .35 * q, 1 - .35 * q);
      c.beginPath(); s.forEach(function (v) { c.lineTo((v[0] - cx) * T, (v[1] - cy) * T); }); c.closePath(); c.fillStyle = TONE[i]; c.fill(); c.strokeStyle = "#8a7043"; c.lineWidth = T * .02; c.lineJoin = "round"; c.stroke(); c.restore(); });
    var d = t / .45; if (d < 1) for (var k = 0; k < 5; k++) { var a = k / 5 * 6.283 + .6, m = d * T * (.18 + .06 * (k % 3)); c.fillStyle = "rgba(255,243,214," + .5 * (1 - d) + ")";
      oval(c, x + .42 * T + Math.cos(a) * m, y + .55 * T + Math.sin(a) * m - d * T * .08, T * (.05 + .1 * d), T * (.05 + .1 * d)); c.fill(); }
    c.restore(); } }); }
  function fall(p, what) { add({ dur: .8, z: 1, draw: function (c, t, q) { var k = 1 - q * q; img(c, what === "hero" ? outlinedHero() : what, X(p), Y(p), Math.max(.01, k), undefined, q * q * 12.566); } }); }
  function skid(p, horiz, wait) { add({ wait: wait, dur: .4, z: 0, draw: function (c, t, q) { [.32, .68].forEach(function (l) { [["rgba(143,203,234,", .75, .09], ["rgba(255,255,255,", .9, .03]].forEach(function (s) {
    c.strokeStyle = s[0] + s[1] * (1 - q) + ")"; c.lineWidth = T * s[2]; c.lineCap = "round"; c.beginPath();
    if (horiz) { c.moveTo(X(p) + T * .08, Y(p) + T * l); c.lineTo(X(p) + T * .92, Y(p) + T * l); } else { c.moveTo(X(p) + T * l, Y(p) + T * .08); c.lineTo(X(p) + T * l, Y(p) + T * .92); } c.stroke(); }); }); } }); }
  function impact(p, d, wait) { var rnd = []; for (var i = 0; i < 6; i++) rnd.push([Math.random() * 2 - 1, .15 + Math.random() * .35]); at(wait, function () { bumps[p] = { t: now(), d: d }; });
    add({ wait: wait, dur: .32, z: 2, draw: function (c, t, q) { var fx0 = X(p) + T / 2 + d[1] * T / 2, fy0 = Y(p) + T / 2 + d[0] * T / 2, m = T * (1 - (1 - q) * (1 - q)) * .55, r = Math.max(1, T * .05 * (1 - q));
      rnd.forEach(function (v) { var x = fx0 + (-d[1] * v[1] + d[0] * v[0]) * m, y = fy0 + (-d[0] * v[1] + d[1] * v[0]) * m; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath();
        c.fillStyle = "rgba(207,239,255," + (1 - q) + ")"; c.fill(); c.strokeStyle = "rgba(90,169,214," + .8 * (1 - q) + ")"; c.lineWidth = 1.5; c.stroke(); }); } }); }
  function collect(p) {
    view.stars.delete(p); var slot = shownNext++; snd("star_twinkle" + Math.min(3, slot + 1)); if (slot === 2) snd("stars_finish");
    add({ dur: .7, z: 2, draw: function (c, t) { var b = clamp((t - .14) / .55), e = 1 - (1 - b) * (1 - b), x = X(p) + T / 2, y = Y(p) + T / 2; c.save();
      c.globalAlpha = .9 * (1 - e); c.strokeStyle = "#ffc42e"; c.lineWidth = T * .05 * (.4 + 2.3 * e); oval(c, x, y, T * .21 * (.4 + 2.3 * e), T * .21 * (.4 + 2.3 * e)); c.stroke();
      c.globalAlpha = 1 - e; c.fillStyle = "#ffe79a"; for (var i = 0; i < 8; i++) { var a = i / 8 * 6.283, r = T * .08 * (1 - .6 * e), sx = x + Math.cos(a) * T * .72 * e, sy = y + Math.sin(a) * T * .72 * e;
        c.beginPath(); for (var k = 0; k < 8; k++) { var h = k * Math.PI / 4, rr = k % 2 ? r * .35 : r; c.lineTo(sx + Math.cos(h) * rr, sy + Math.sin(h) * rr); } c.closePath(); c.fill(); }
      c.font = "900 " + T * .3 + "px ui-rounded, system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.globalAlpha = Math.min(1, 2.2 * (1 - e)); c.lineJoin = "round"; c.lineWidth = T * .06; c.strokeStyle = "#a8700e"; c.fillStyle = "#ffe79a"; x += T * .3; y -= T * (.1 + .65 * e); c.strokeText("+1", x, y); c.fillText("+1", x, y); c.restore(); } });
    // then the star itself is sucked into its empty slot
    add({ dur: .7, z: 3, draw: function (c, t) { var o = sky.getBoundingClientRect(), b = cv.getBoundingClientRect(), s = $("stars").children[slot].getBoundingClientRect(), ts = b.width / game.w;
      var ax = b.left - o.left + (p % game.w + .5) * ts, ay = b.top - o.top + (Math.floor(p / game.w) + .5) * ts, bx = s.left + s.width / 2 - o.left, by = s.top + s.height / 2 - o.top, kx = ax + (bx - ax) * .1, ky = by + (ay - by) * .3;
      var q = clamp((t - .08) / .62); for (var k = 4; k >= 0; k--) { var qk = q - k * .055; if (k && qk <= 0) continue; var e = Math.max(0, qk) * Math.max(0, qk), u = 1 - e, z = ts * .62 + (s.width - ts * .62) * Math.min(1, e * 1.1);
        star(c, u * u * ax + 2 * u * e * kx + e * e * bx, u * u * ay + 2 * u * e * ky + e * e * by, z * (k ? 1 - k * .14 : 1), 5.236 * e, k ? .32 * (1 - k / 5) : 1); } } });
    at(.7, function () { shown = Math.max(shown, slot + 1); hud(); var i = $("stars").children[slot]; if (i) i.classList.add("pop"); });
  }
  var shownNext = 0;

  function ash(p) { var P = []; for (var a = 0; a < 12; a++) P.push([.5 + Math.cos(a * .5236) * .1, .3 + Math.sin(a * .5236) * .1, 1, 0]); for (a = 0; a < 15; a++) P.push([.3 + Math.random() * .4, .4 + Math.random() * .2, .8 + Math.random() * .6, Math.random() * .04]);
    add({ dur: 60, z: 1, draw: function (c, t) { var x = X(p), y = Y(p); P.forEach(function (v, i) { var q = clamp((t - i * .01) / .6), r = T * .04 * v[2] * (1 - .5 * q * q); c.fillStyle = "#333"; oval(c, x + v[0] * T, y + (v[1] + (.85 + v[3] - v[1]) * q * q) * T, r, r); c.fill(); });
      var h = clamp((t - .2) / .5); h = 1 - (1 - h) * (1 - h); if (h > 0) { var by = y + T * .85, H = T * .25 * h; c.beginPath(); c.moveTo(x + T * .2, by); c.quadraticCurveTo(x + T * .41, by - H * .2, x + T / 2, by - H); c.quadraticCurveTo(x + T * .59, by - H * .2, x + T * .8, by); c.closePath();
        var g = c.createRadialGradient(x + T / 2, y + T / 2, 0, x + T / 2, y + T / 2, T * .6); g.addColorStop(0, "#666"); g.addColorStop(1, "#333"); c.fillStyle = g; c.fill(); } } }); }
  // An ice block caught by the closing door: it is pinched along the way it was going, then only splinters are left.
  function crush(p, d) { var bits = []; for (var i = 0; i < 9; i++) bits.push([Math.random() * 6.283, .25 + Math.random() * .4, .05 + Math.random() * .06]);
    add({ dur: .5, z: 1, draw: function (c, t) { var x = X(p), y = Y(p), k = clamp(t / .14), q = clamp((t - .1) / .4);
      if (k < 1) img(c, "iceBlock", x, y, d[0] ? 1 : 1 - .9 * k, d[0] ? 1 - .9 * k : 1);
      if (q > 0) { c.save(); c.globalAlpha = 1 - q * q; c.fillStyle = "#cfeaf8"; c.strokeStyle = INK; c.lineWidth = Math.max(1, T * .015);
        bits.forEach(function (b) { var r = b[1] * T * (1 - (1 - q) * (1 - q)), z = b[2] * T; c.beginPath(); c.rect(x + T / 2 + Math.cos(b[0]) * r - z / 2, y + T / 2 + Math.sin(b[0]) * r + q * q * T * .15 - z / 2, z, z); c.fill(); c.stroke(); }); c.restore(); } } }); }
  function squash(p) { var col = { door: "#2f7de1", door2: "#4caf50", timedDoor: "#f39a2d" }[game.base[p]] || "#2f7de1", tile = game.base[p]; add({ dur: 60, z: 1, draw: function (c, t) { var q = clamp(t / .8), e = q * q * (3 - 2 * q), x = X(p), y = Y(p), w = 1 - .85 * e;
    img(c, tile, x, y); img(c, outlinedHero(), x, y, w, 1 + .08 * e); [-1, 1].forEach(function (s) { var px = x + T / 2 + s * T * (.5 - .4 * e) - (s < 0 ? T * .25 : 0); var g = c.createLinearGradient(px, 0, px + T * .25, 0);
      g.addColorStop(0, col); g.addColorStop(.5, "#fff"); g.addColorStop(1, col); c.save(); c.beginPath(); c.rect(x, y, T, T); c.clip(); c.fillStyle = g; c.fillRect(px, y + T * .25, T * .25, T * .5); c.strokeStyle = "rgba(0,0,0,.5)"; c.lineWidth = 3; c.strokeRect(px, y + T * .25, T * .25, T * .5); c.restore(); }); } }); }

  function doorOpen(k, open) { var d = doors[k], t = now(); if (d.to !== (open ? 1 : 0)) { d.from = d.v; d.to = open ? 1 : 0; d.t = t; d.dur = open ? .18 : .13; }
    if (d.v !== d.to) { var q = clamp((t - d.t) / d.dur); d.v = q >= 1 ? d.to : d.from + (d.to - d.from) * (d.to ? 1 - (1 - q) * (1 - q) : q * q); } return d.v; }

  function draw() {
    if (!game || !view) return;
    var t = now(), g = lv.grid, H = game.h, W = game.w, r, c, p;
    function wall(r, c) { return r >= 0 && r < H && c >= 0 && c < W && g[r][c] === "wall"; }
    ctx.clearRect(0, 0, cv.width, cv.height);
    var sr = Math.floor(game.start.player / W), sc = game.start.player % W, far = Math.max(sr, H - 1 - sr) + Math.max(sc, W - 1 - sc);
    for (r = 0; r < H; r++) for (c = 0; c < W; c++) {
      p = r * W + c; var tile = game.base[p], x = c * T, y = r * T, dist = Math.abs(r - sr) + Math.abs(c - sc);
      ctx.save(); var rq = (t - intro - .45 - dist * Math.min(.06, .5 / far)) / .2;      // the ring of tiles that jumps as the explorer lands
      if (dist && rq > 0 && rq < 1) { var z = 1 + .14 * Math.sin(Math.PI * rq); ctx.translate(x + T / 2, y + T / 2); ctx.scale(z, z); ctx.translate(-x - T / 2, -y - T / 2); }
      if (tile === "wall") img(ctx, "wall_j" + ((wall(r - 1, c) ? 1 : 0) | (wall(r, c + 1) ? 2 : 0) | (wall(r + 1, c) ? 4 : 0) | (wall(r, c - 1) ? 8 : 0)) + "_o" + (r % 2), x, y);
      else {
        img(ctx, "floor_s" + ((wall(r - 1, c) ? 1 : 0) | (wall(r, c - 1) ? 2 : 0)), x, y);
        if (view.pits.has(p)) pit(p, x, y, t);
        else if (tile === "star") { if (view.stars.has(p)) img(ctx, "star", x, y); }
        else if (tile === "timedSwitch") { button(tile, p, x, y, t, view.timers[p] > 0, view.timers[p] || lv.timers[r + "," + c] || 1);
          if (view.timers[p]) { ctx.lineWidth = T * .09; ctx.strokeStyle = "rgba(0,0,0,.22)"; oval(ctx, x + T / 2, y + T / 2, T * .4, T * .4); ctx.stroke(); ctx.lineCap = "round"; ctx.strokeStyle = view.timers[p] <= 1 ? "#e8402a" : "#fff";
            ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, T * .4, -Math.PI / 2, -Math.PI / 2 + 6.283 * view.timers[p] / (lv.timers[r + "," + c] || 1)); ctx.stroke(); } }
        else if (tile === "button" || tile === "button2") button(tile, p, x, y, t, view.player === p || view.blocks.has(p) || view.ice.has(p));
        else if (DOOR[tile]) slide(tile, x, y, doorOpen(DOOR[tile], view[DOOR[tile]]), t);
        else if (PAIR2[tile] && shutGate(p)) img(ctx, "wall_j0_o" + (r % 2), x, y);
        else if (tile !== "empty") img(ctx, tile, x, y);
      }
      ctx.restore();
    }
    layer(0, t);
    view.beams.forEach(function (ds, p) { ds.forEach(function (d) { var hz = d[0] === 0, w = T * .24; [[1.7, "rgba(255,43,43,.22)"], [1.35, "rgba(255,43,43,.3)"], [1, "rgba(140,11,11,.9)"], [.72, "#ff2b2b"], [.28, "rgba(255,255,255,.95)"]].forEach(function (s) {
      ctx.fillStyle = s[1]; if (hz) ctx.fillRect(X(p), Y(p) + (T - w * s[0]) / 2, T, w * s[0]); else ctx.fillRect(X(p) + (T - w * s[0]) / 2, Y(p), w * s[0], T); }); }); });
    if (hero === "dance") { ctx.fillStyle = "#ffcc00"; ctx.globalAlpha = clamp((t - heroT) / .2); ctx.fillRect(X(view.player), Y(view.player), T, T); ctx.globalAlpha = 1; }
    view.blocks.forEach(function (p) { img(ctx, "block", X(p), Y(p)); });
    view.ice.forEach(function (p) { var b = bumps[p], ox = 0, oy = 0, sx = 1, sy = 1; if (b) { var k = t - b.t, v = k < .05 ? .08 * k / .05 : k < .12 ? .08 - .115 * (k - .05) / .07 : k < .2 ? -.035 * (1 - (k - .12) / .08) : 0;
        if (k >= .2) delete bumps[p]; else wake(); ox = b.d[1] * v * T; oy = b.d[0] * v * T; var sq = 1 - 1.4 * Math.max(0, v), bu = 1 + .7 * Math.max(0, v); sx = b.d[0] ? bu : sq; sy = b.d[0] ? sq : bu; } img(ctx, "iceBlock", X(p) + ox, Y(p) + oy, sx, sy); });
    movers = movers.filter(function (m) { return !m.done; });
    movers.forEach(function (m) { var q = clamp((t - m.t0) / m.dur); if (t < m.t0) q = 0; var e = m.ease === "out" ? 1 - (1 - q) * (1 - q) : m.ease === "io" ? (q < .5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2) : q;
      var x = X(m.from) + (X(m.to) - X(m.from)) * e, y = Y(m.from) + (Y(m.to) - Y(m.from)) * e;
      if (m.name !== "hero") img(ctx, m.name, x, y);
      else { halo(ctx, x, y, 1); var lean = m.push ? m.side * .16 * Math.sin(Math.PI * q) : 0, lift = m.push ? T * .05 * Math.abs(Math.sin(2 * Math.PI * q)) : 0;
        ctx.save(); ctx.translate(x + T / 2, y + T - lift); ctx.rotate(lean); ctx.drawImage(outlinedHero().tagName === "IMG" && !ok(pic("hero")) ? cvBlank : outlinedHero(), -T / 2, -T, T, T); ctx.restore(); } });
    if (view.hero) drawHero(t);
    layer(1, t); layer(2, t);
    var box = sky.getBoundingClientRect(), k = Math.min(3, window.devicePixelRatio || 1);
    if (sky.width !== Math.round(box.width * k) || sky.height !== Math.round(box.height * k)) { sky.width = Math.round(box.width * k); sky.height = Math.round(box.height * k); }
    sctx.setTransform(k, 0, 0, k, 0, 0); sctx.clearRect(0, 0, box.width, box.height); if (moment) drawMoment(t, box); layer(3, t);
  }
  // The win or lose dance (dances.js), about twice his size and over the edges of the board. Its last frame stays under
  // the result card; what sticks out past the board fades away as the card comes in.
  var CALM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)");
  function drawMoment(t, box) {
    var m = moment, b = cv.getBoundingClientRect(), ts = cv.clientWidth / game.w, x0 = b.left + cv.clientLeft - box.left, y0 = b.top + cv.clientTop - box.top, q = CALM && CALM.matches ? window.PFDance.still(m.d) : clamp((t - m.t0) / m.sec), e = Math.min(1, q / .09); e = e * e * (3 - 2 * e);
    var x = x0 + (m.p % game.w + m.off[0] * e) * ts, y = y0 + (Math.floor(m.p / game.w) + m.off[1] * e) * ts, gone = clamp((t - m.t0 - m.sec) / .3);
    function put() { window.PFDance.draw(sctx, m.d, x, y, ts, q, m); }
    if (gone < 1) { sctx.save(); sctx.globalAlpha = 1 - gone; put(); sctx.restore(); }
    if (gone > 0) { sctx.save(); sctx.beginPath(); sctx.rect(x0, y0, cv.clientWidth, cv.clientHeight); sctx.clip(); if (gone < 1) sctx.clearRect(x0, y0, cv.clientWidth, cv.clientHeight); put(); sctx.restore(); }
  }
  function startMoment(d, o) {
    var D = window.PFDance, p = game.player; moment = { d: d, t0: now(), sec: D.seconds(d), p: p, stars: got, off: D.nudge(d, Math.floor(p / game.w), p % game.w, game.h, game.w), door: o }; hero = "moment"; view.hero = false;
    if (D.wins.indexOf(d) >= 0) D.landings(d, got).forEach(function (t, i) { at(t * moment.sec, function () { snd("star_twinkle" + Math.min(3, i + 1)); }); });
    if (d === "faint") at(.44 * moment.sec, function () { snd("move_wood1"); });       // he lands flat out
    if (d === "midAir") at(.7 * moment.sec, function () { snd("sting_fall"); });        // the drop itself, not the running on air
    return moment.sec; }
  var PAIR2 = { teleporterA1: "teleporterB1", teleporterB1: "teleporterA1", teleporterA2: "teleporterB2", teleporterB2: "teleporterA2" }, cvBlank = document.createElement("canvas"); cvBlank.width = cvBlank.height = 1;
  function shutGate(p) { var want = PAIR2[game.base[p]], ex = []; game.base.forEach(function (t, i) { if (t === want) ex.push(i); }); return ex.length && ex.every(function (q) { return view.blocks.has(q) || view.ice.has(q); }); }
  function layer(z, t) { fx.forEach(function (f) { if (f.z === z && t >= f.t0) f.draw(z === 3 ? sctx : ctx, t - f.t0, clamp((t - f.t0) / f.dur)); }); }
  // A button: the coloured cap sinks onto its dark base, and darkens, while anything stands on it.
  var CAP = { button: ["#79aff5", "#2f78e0", "#17428a"], button2: ["#7bd88e", "#37a852", "#1f6b33"], timedSwitch: ["#ffcb6e", "#ff9a1f", "#c4620a"] }, caps = {};
  function mix(a, b, k) { function n(h, i) { return parseInt(h.substr(1 + i * 2, 2), 16); } return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(n(a, i) + (n(b, i) - n(a, i)) * k); }) + ")"; }
  function rr(x, y, w, h, q) { ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q); ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath(); }
  function button(tile, p, x, y, t, down, n) {
    var s = caps[p] || (caps[p] = { v: down ? 1 : 0, to: down ? 1 : 0, from: 0, t: 0 }), to = down ? 1 : 0; if (s.to !== to) { s.from = s.v; s.to = to; s.t = t; }
    if (s.v !== s.to) { var q = clamp((t - s.t) / .1); s.v = q >= 1 ? s.to : s.from + (s.to - s.from) * (1 - (1 - q) * (1 - q)); }
    var k = s.v, c = CAP[tile], w = T * .66, h = T * .56, bx = x + T * .17, by = y + T * (.185 + .06 * k);
    ctx.save(); ctx.fillStyle = "rgba(43,51,77,.85)"; rr(x + T * .17, y + T * .22, T * .66, T * .62, T * .16); ctx.fill();
    var g = ctx.createLinearGradient(0, by, 0, by + h); g.addColorStop(0, mix(c[0], c[1], k)); g.addColorStop(1, mix(c[1], c[2], k)); rr(bx, by, w, h, T * .15); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = T * .04; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = "rgba(255,255,255," + .55 * (1 - k) + ")"; oval(ctx, bx + w * .33, by + h * .21, w * .17, h * .09); ctx.fill();
    if (n) { ctx.font = "900 " + T * (n >= 10 ? .34 : .4) + "px ui-rounded, 'SF Pro Rounded', system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = T * .055; ctx.strokeStyle = INK; ctx.strokeText(n, x + T / 2, by + h * .53); ctx.fillStyle = "#fff"; ctx.fillText(n, x + T / 2, by + h * .53); }
    ctx.restore(); }
  var dots = {};
  function pit(p, x, y, t) { ctx.fillStyle = "#000"; ctx.fillRect(x, y, T, T); var D = dots[p] || (dots[p] = [0, 1, 2].map(function () { return [Math.random(), Math.random(), Math.random() * 6.283]; })); ctx.fillStyle = "#fff";
    D.forEach(function (d) { function tri(v) { v = ((v % 2) + 2) % 2; return v > 1 ? 2 - v : v; } var s = t / 1.5; ctx.fillRect(x + 2 + tri(d[0] + Math.cos(d[2]) * s) * (T - 6), y + 2 + tri(d[1] + Math.sin(d[2]) * s) * (T - 6), 4, 4); }); }
  function slide(tile, x, y, k, t) { var im = pic(tile), col = { door: "47,125,225", door2: "76,175,80", timedDoor: "243,154,45" }[tile]; if (!ok(im)) return; if (k <= 0) { ctx.drawImage(im, x, y, T, T); return; }
    var j = T * .14, tr = (T / 2 - j) * k, n = im.naturalWidth, m = im.naturalHeight; ctx.save(); ctx.beginPath(); ctx.rect(x, y, T, T); ctx.clip();
    var g = ctx.createLinearGradient(0, y, 0, y + T); g.addColorStop(0, "rgba(" + col + ",.32)"); g.addColorStop(1, "rgba(" + col + ",.1)"); ctx.fillStyle = g; ctx.fillRect(x + j, y, T - 2 * j, T);
    ctx.strokeStyle = "rgba(43,51,77,.35)"; ctx.lineWidth = T * .025; ctx.setLineDash([T * .06, T * .05]); ctx.beginPath(); ctx.moveTo(x + j, y + T / 2); ctx.lineTo(x + T - j, y + T / 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.drawImage(im, 0, 0, n / 2, m, x - tr, y, T / 2, T); ctx.drawImage(im, n / 2, 0, n / 2, m, x + T / 2 + tr, y, T / 2, T); ctx.strokeStyle = INK; ctx.lineWidth = T * .032; ctx.strokeRect(x - tr, y + 2, T / 2, T - 4); ctx.strokeRect(x + T / 2 + tr, y + 2, T / 2, T - 4);
    if (tile === "timedDoor") { var left = 0; for (var q in view.timers) { if (view.player === +q || view.blocks.has(+q) || view.ice.has(+q)) { left = 9; break; } left = Math.max(left, view.timers[q]); }
      if (left && left <= 2) { var u = left <= 1, a = .35 + .6 * (.5 + .5 * Math.sin(t * 6.283 / (u ? .45 : .9))), lw = T * (u ? .12 : .09); ctx.strokeStyle = (u ? "rgba(232,64,42," : "rgba(255,149,0,") + a + ")"; ctx.lineWidth = lw; ctx.strokeRect(x + lw / 2, y + lw / 2, T - lw, T - lw); } }
    ctx.restore(); }

  var CONF = ["#ff7a4d", "#ffd24a", "#2fb6b0", "#5fc06a", "#ffffff"];
  function drawHero(t) {
    var x = X(view.player), y = Y(view.player), im = outlinedHero(), k = t - heroT; if (im.tagName === "IMG" && !ok(im)) return;
    if (hero === "stand") { var a = clamp((t - intro - .42) / .15); if (!a) return; halo(ctx, x, y, CAP[game.base[view.player]] ? a * .4 : a); img(ctx, im, x, y, 1, 1, 0, a); return; }
    if (hero === "slump") { halo(ctx, x, y, 1); ctx.save(); ctx.translate(x + T / 2, y + T * 1.05); ctx.rotate(Math.sin(k * 2.2) * 5 * Math.PI / 180); ctx.scale(1.04, .92); ctx.drawImage(im, -T / 2, -T, T, T); ctx.restore(); return; }
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, T, T); ctx.clip();
    for (var i = 0; i < 14; i++) { var h = Math.sin(i * 12.9898) * 43758.5453, f = h - Math.floor(h), sp = .35 + .4 * (Math.sin(i * 4.7) * .5 + .5), fl = (k * sp + i * .19) % 1;
      ctx.save(); ctx.translate(x + f * T + Math.sin(k * 2 + i) * T * .06, y + fl * T); ctx.rotate((k * 240 + i * 40) * Math.PI / 180); ctx.globalAlpha = .9; ctx.fillStyle = CONF[i % 5]; ctx.fillRect(-3.5, -5, 7, 10); ctx.restore(); }
    ctx.restore(); ctx.save(); im = pic("hero"); var cx = x + T / 2;
    if (dance === 0) { var u = (k % 1.1) / 1.1, s = u < .1 || u > .9 ? .88 : 1; ctx.translate(cx, y + T / 2 - Math.sin(Math.PI * u) * T * .38); ctx.rotate(-6.283 * u); ctx.scale(2 - s, s); ctx.drawImage(im, -T / 2, -T / 2, T, T); }
    else if (dance === 1) { var dr = Math.cos(k * 3) >= 0 ? -1 : 1; ctx.translate(cx + Math.sin(k * 3) * T * .2, y + T - Math.abs(Math.sin(k * 13)) * T * .035); ctx.rotate(-9 * dr * Math.PI / 180); ctx.scale(dr, 1); ctx.drawImage(im, -T / 2, -T, T, T); }
    else if (dance === 2) { ctx.translate(cx, y + T * .56); ctx.rotate(k * 430 * Math.PI / 180); ctx.scale(.92, .92); ctx.drawImage(im, -T / 2, -T / 2, T, T); }
    else { var z = Math.cos(k * 9), fl2 = Math.max(.22, Math.abs(z)) * (z < 0 ? -1 : 1); ctx.translate(cx, y + T - Math.abs(Math.sin(k * 4.5)) * T * .12); ctx.scale(fl2, 1 + (1 - Math.abs(fl2)) * .08); ctx.drawImage(im, -T / 2, -T, T, T); }
    ctx.restore();
  }

  function hud() {
    $("moves").innerHTML = "<b>" + moves + "</b> / " + lv.limit;
    $("stars").setAttribute("aria-label", got + " of 3 stars");
    [0, 1, 2].forEach(function (i) { $("stars").children[i].classList.toggle("on", i < shown); });
  }

  // a swipe ---------------------------------------------------------------
  function swipe(d, auto) {
    if (!game || over || (watching && !auto)) return;
    if (busy) { if (queue.length < 2) queue.push(d); return; }
    var was = snap(), was0 = snap(), res = game.step(d); if (!res) { nudge(d); snd("blocked_A"); return; }
    moves++; count("moved"); busy = true; got = game.start.stars.length - game.stars.size; hud();
    var delta = { U: -game.w, D: game.w, L: -1, R: 1 }[d], dir = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] }[d], target = was.player + delta, t0 = now(), iceT = 0;
    var push = res.fx.some(function (f) { return f.k !== "tele"; }), walk = push ? GLIDE : STEP, fresh = Array.from(game.pits).filter(function (p) { return !was.pits.has(p); });
    view = was; view.hero = false; wake();
    function mover(o) { o.t0 = t0 + (o.wait || 0); movers.push(o); return o; }
    if (!push) snd(["move_wood1", "move_wood2", "move_wood3"]);
    var me = mover({ name: "hero", from: was.player, to: target, dur: walk, ease: "io", push: push, side: dir[1] });
    res.fx.forEach(function (f) {
      if (f.k === "block") { snd(["push_stone1", "push_stone2"]); view.blocks.delete(f.from); var b = mover({ name: "block", from: f.from, to: f.to, dur: GLIDE, ease: "out" });
        at(GLIDE, function () { b.done = true; if (f.fell) fall(f.to, "block"); else if (f.tele !== undefined) { bolt(f.to, f.tele, 0); view.blocks.add(f.tele); } else view.blocks.add(f.to); }); }
      if (f.k === "ice") { var n = Math.max(1, Math.round((f.to - f.from) / delta)), start = iceT; iceT += n * ICE;
        at(start, function () { view.ice.delete(f.from); snd("ice_slide"); }); var m = mover({ name: "iceBlock", from: f.from, to: f.to, dur: n * ICE, wait: start });
        for (var i = 0; i < n; i++) { var p = f.from + i * delta; skid(p, dir[0] === 0, start + i * ICE + .05); if (fresh.indexOf(p) >= 0) (function (p, w) { at(w, function () { crumble(p); }); fresh.splice(fresh.indexOf(p), 1); })(p, start + (i + 1) * ICE); }
        at(iceT, function () { m.done = true; hushGlide(); if (f.crushed) snd("destroy_B"); else if (!f.fell && f.tele === undefined) snd(f.hit ? ["ice_clack1", "ice_clack2"] : ["ice_knock1", "ice_knock2"]); if (f.fell) fall(f.to, "iceBlock"); else if (f.crushed) crush(f.to, dir); else if (f.tele !== undefined) { bolt(f.to, f.tele, 0); view.ice.add(f.tele); } else view.ice.add(f.to); });
        if (!f.fell && !f.crushed && f.tele === undefined) impact(f.to, dir, iceT); }
    });
    var objTele = res.fx.some(function (f) { return f.k !== "tele" && f.tele !== undefined; }), mine = res.fx.filter(function (f) { return f.k === "tele"; });
    var landed = Math.max(walk, iceT), done = landed + (mine.length || objTele ? FLASH : 0);
    at(walk, function () { me.done = true; view.hero = true; view.player = target; if (was.stars.has(target)) collect(target); fresh.forEach(crumble); });
    at(landed, function () {
      var held = function (v) { return game.base.reduce(function (n, t, i) { return n + ((t === "button" || t === "button2") && (v.player === i || v.blocks.has(i) || v.ice.has(i)) ? 1 : 0); }, 0); };
      var b0 = held(was0), b1 = held(game); if (b1 !== b0) snd(b1 > b0 ? "button_on_A" : "button_off_A");
      ["d1", "d2", "tdoor"].forEach(function (k) { var t = { d1: "door", d2: "door2", tdoor: "timedDoor" }[k]; if (!!was0[k] !== !!game[k] && game.base.indexOf(t) >= 0) snd(game[k] ? "door_open_A" : "door_close_A"); });
      var low = Infinity, fresh2 = false; for (var q in game.timers) { if (game.timers[q] > 0) low = Math.min(low, game.timers[q]); if (!was0.timers[q] || game.timers[q] > was0.timers[q]) fresh2 = true; }
      if (fresh2) snd("button_on_A"); else if (low === 1) snd("timed_last_A"); else if (low < Infinity) snd("timed_tick_A");
      view.beams = game.beams(); view.d1 = game.d1; view.d2 = game.d2; view.tdoor = game.tdoor; view.timers = Object.assign({}, game.timers);
      mine.forEach(function (f, i) { bolt(f.from, f.to, i * .1); view.player = f.to; if (view.stars.has(f.to)) collect(f.to); }); });
    at(done, function () { view = snap(); if (res.end) finish(res.end); else if (moves >= lv.limit) finish("limit"); else { var left = lv.limit - moves, mv = moves; if (left <= 5) at(.1, function () { if (!over && moves === mv) snd(left === 1 ? "moves_last" : "moves_low" + (6 - left)); }); } busy = false; if (queue.length && !over) swipe(queue.shift()); });
  }
  function nudge(d) { cv.className = ""; void cv.offsetWidth; cv.className = "no" + d; }

  function finish(why) {
    over = why; queue = []; var win = why === "win", full = win && got === 3, perfect = full && moves <= lv.perfect, wait = 2.5; if (win) count("solved"); if (perfect) count("perfect");
    heroT = now(); dipTune(); if (why !== "fall" || !window.PFDance) snd(win ? (perfect ? "perfect_harp" : "goal_celesta") : { limit: "out_of_moves_A", laser: "teleport_B", fall: "sting_fall", squashed: "sting_squash" }[why]);
    var D = window.PFDance, shut = { door: [0x7DB6F5, 0x2F73D9], door2: [0x9BDB8A, 0x3F9E4A] }[game.base[game.player]];
    if (D && (!win || got)) wait = startMoment(win ? D.win(perfect) : why === "limit" ? D.outOfMoves() : { laser: "toasted", fall: "midAir", squashed: "accordion" }[why], shut);
    else if (win) { hero = "dance"; dance = Math.floor(Math.random() * 4); }      // no stars: one of the four plain dances
    else if (why === "limit") { hero = "slump"; wait = 2; }
    else { view.hero = false; if (why === "laser") { ash(game.player); wait = 1.5; } else if (why === "fall") { fall(game.player, "hero"); wait = .9; } else { squash(game.player); wait = 1.3; } }
    if (perfect) { var low = Math.floor(game.player / game.w) + .5 > game.h / 2; $("stamp").style.top = low ? "24%" : "70%"; $("stamp").hidden = false; }
    $("rtitle").textContent = perfect ? "Perfect!" : full ? "All three stars!" : win ? "You made it!" :
      why === "limit" ? "Out of moves" : why === "laser" ? "Zapped by the laser" : why === "fall" ? "The floor gave way" : "Caught in the door";
    $("rtext").textContent = perfect ? "You found the shortest route there is: " + moves + " moves." :
      full ? moves + " moves. The perfect route takes " + lv.perfect + ". Can you find it?" :
      win ? "You got " + got + " of the 3 stars in " + moves + " moves. Now try for all three." : "Have another go. The perfect route takes " + lv.perfect + " moves.";
    $("again").textContent = perfect ? "Play it again" : "Try again";
    $("result").className = win ? "win" : "lose"; $("dare").hidden = !win; $("rget").hidden = !win;
    if (watching) { $("rtitle").textContent = "The perfect route!"; $("rtext").textContent = moves + " moves and all 3 stars. Now you know the trick."; $("again").textContent = "Watch it again"; $("dare").textContent = "Let me try it"; }
    at(wait, function () { if (!win && why !== "limit") snd("death_A"); $("result").hidden = false; $("stamp").hidden = true; });
  }
  function restart(first) { runId++; hushGlide(); game.reset(); moves = got = shown = shownNext = 0; over = busy = false; queue = []; movers = []; fx = []; later = []; bumps = {}; caps = {}; hero = "stand"; moment = null; view = snap();
    doors = { d1: { v: view.d1 ? 1 : 0, to: view.d1 ? 1 : 0 }, d2: { v: view.d2 ? 1 : 0, to: view.d2 ? 1 : 0 }, tdoor: { v: 0, to: 0 } };
    $("result").hidden = true; $("stamp").hidden = true; $("stars").innerHTML = "<i>★</i><i>★</i><i>★</i>"; hud();
    if (first === true) { intro = now(); busy = true; bolt(game.player, game.player, .4, true); at(.75, function () { busy = false; if (queue.length) swipe(queue.shift()); }); } else intro = -9;
    asleep = false; next(); }

  // ---- fit a phone's screen ----
  // Apple's App Store banner (iPhone Safari only) covers about 75 points and is not counted in the height Safari reports,
  // and Safari's floating buttons sit about 23 points lower than that height. So with the banner there are 52 fewer.
  var UA = navigator.userAgent || "", SAFARI = /iPhone/.test(UA) && /Version\/[\d.]+.*Safari/.test(UA) && !/CriOS|FxiOS|EdgiOS|GSA|Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance/i.test(UA), bannerGone = false;
  function fitPhone() {
    if (!lv || !game) return; var room = window.innerHeight - (SAFARI && !bannerGone ? 52 : 0), high = Math.min(window.innerWidth - 26, 430) * game.h / game.w;
    document.documentElement.style.setProperty("--room", room + "px");
    document.body.classList.toggle("tight", window.innerWidth < 820 && high + 269 > room); wake();
  }
  window.addEventListener("resize", function () { if (window.scrollY < 2) fitPhone(); });
  // ?measure shows the numbers the page can see, to find out what changes when the banner is closed
  if (/[?&]measure/.test(location.search)) document.addEventListener("DOMContentLoaded", function () {
    var box = document.createElement("pre"), last = "", rows = []; box.style.cssText = "position:fixed;left:14px;top:150px;margin:0;padding:6px;font:700 11px/1.3 Menlo,monospace;text-align:left;background:rgba(255,255,255,.93);color:#000;z-index:99;pointer-events:none"; document.body.appendChild(box);
    function unit(u) { var d = document.createElement("div"); d.style.cssText = "position:fixed;visibility:hidden;top:0;height:100" + u; document.body.appendChild(d); var h = Math.round(d.getBoundingClientRect().height); d.remove(); return h; }
    function show(x) { rows.push(x); rows = rows.slice(-12); box.textContent = rows.join("\n"); }
    setInterval(function () { var v = window.visualViewport || {}, t = "in " + innerHeight + " vv " + Math.round(v.height) + "/" + Math.round(v.offsetTop) + " out " + outerHeight + " s" + unit("svh") + " d" + unit("dvh") + " l" + unit("lvh") + " y" + Math.round(scrollY) + " sy" + screenY; if (t !== last) { last = t; show(t); } }, 400);
    document.addEventListener("touchend", function (e) { var t = e.changedTouches[0]; show("touch page " + Math.round(t.clientY) + " screen " + Math.round(t.screenY)); }, { passive: true, capture: true });
  });

  // ---- a solution link: ?c=<level>&w=<moves> plays the perfect route on the board ----
  // The moves are packed two bits each. It only works if they really solve this level with all 3 stars in the perfect number of moves.
  var route = "", watching = false, step = 0, turnId = 0, paused = false;
  function unpack(w, n) { var v = [], s = ""; w = look(String(w || "").toUpperCase()); for (var i = 0; i < w.length; i++) { var x = B32.indexOf(w[i]); if (x < 0) return ""; for (var b = 4; b >= 0; b--) v.push((x >> b) & 1); }
    if (v.length < 2 * n || v.length > 2 * n + 4) return ""; for (i = 0; i < n; i++) s += "UDLR"[v[2 * i] * 2 + v[2 * i + 1]]; return s; }
  function solves(l, r) { var g = new window.PathfinderGame(l.grid, l.timers), z = null; for (var i = 0; i < r.length; i++) { z = g.step(r[i]); if (!z || (z.end && i < r.length - 1)) return false; } return !!z && z.end === "win" && g.stars.size === 0; }
  function offer() { watching = true; document.body.classList.add("watching"); $("goalline").textContent = "The perfect solution: " + lv.perfect + " moves"; $("result").className = "win"; $("rget").hidden = true; $("dare").hidden = false;
    $("rtitle").textContent = "Watch the solution?"; $("rtext").textContent = "This shows all " + lv.perfect + " moves of the perfect route."; $("again").textContent = "Show me"; $("dare").textContent = "One more try first"; $("result").hidden = false; }
  function showAll() { restart(); step = 0; paused = false; $("wplay").textContent = "Pause"; count("watched"); var id = ++turnId; at(.7, function () { nextTurn(id); }); }
  function nextTurn(id) { if (id !== turnId || !watching || paused || over) return; if (busy) return at(.08, function () { nextTurn(id); });
    if (step >= route.length) return; var had = got; swipe(route[step++], true); at(got > had ? .95 : .5, function () { nextTurn(id); }); }
  function pauseIt(on) { paused = on; $("wplay").textContent = on ? "Play" : "Pause"; var id = ++turnId; if (!on) nextTurn(id); }
  function tryIt() { watching = false; turnId++; document.body.classList.remove("watching"); if (!step) route = ""; $("dare").textContent = "Challenge a friend"; try { history.replaceState(null, "", location.pathname + "?c=" + code.replace(/^PF1-/, "").replace(/-/g, "") + location.hash); } catch (e) {}
    $("goalline").textContent = goal(lv); restart(true); if (!route) count("opened"); }
  function goal(l) { return "3 stars, then the finish. Perfect: " + l.perfect + " moves"; }

  window.PFLoad = function (text, w) {
    var c = tidy(text), l = c ? decodeLevel(c) : null; if (!l) return false;
    code = c; lv = l; game = new window.PathfinderGame(l.grid, l.timers); cv = $("board"); ctx = cv.getContext("2d"); sky = $("sky"); sctx = sky.getContext("2d"); loadSound(); showQuiet(); $("sound").onclick = flipQuiet;
    cv.width = game.w * T; cv.height = game.h * T; cv.style.aspectRatio = game.w + " / " + game.h;
    document.documentElement.style.setProperty("--ratio", game.w / game.h);
    $("title").textContent = l.name || "Can you beat it?"; $("goalline").textContent = goal(l); route = w ? unpack(w, l.perfect) : ""; if (route && !solves(l, route)) route = "";
    $("play").hidden = false; document.body.classList.add("ready"); fitPhone(); restart(true); if (route) offer(); else count("opened"); return true;
  };
  window.PFLink = function () { return PLAY + "?c=" + code.replace(/^PF1-/, "").replace(/-/g, ""); };

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-store]").forEach(function (a) { a.href = STORE; a.addEventListener("click", function () { count("store"); }); });
    document.querySelectorAll("[data-google]").forEach(function (a) { if (GOOGLE_PLAY) { a.href = GOOGLE_PLAY; a.hidden = false; } });
    $("again").onclick = function () { if (watching) showAll(); else restart(); }; $("restart").onclick = function () { restart(); };
    if ($("wplay")) { $("wplay").onclick = function () { if (!over && $("result").hidden) pauseIt(!paused); }; $("wnext").onclick = function () { if (over || busy || !$("result").hidden) return; if (!paused) pauseIt(true); if (step < route.length) swipe(route[step++], true); };
      $("restart").addEventListener("click", function () { if (watching) { if (step || paused) showAll(); else offer(); } }); }
    $("dare").onclick = function () { if (watching) return tryIt(); var u = window.PFLink(), b = $("dare"), t = "Can you beat this Pathfinder level? I did it in " + moves + " moves.";
      if (navigator.share) navigator.share({ text: t, url: u }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + u).then(function () { b.textContent = "Link copied"; }); };
    ["U", "D", "L", "R"].forEach(function (d) { $("b" + d).onclick = function () { swipe(d); }; });
    addEventListener("keydown", function (e) { var d = { ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R" }[e.key]; if (d && game) { e.preventDefault(); swipe(d); } });
    // Swipe anywhere on the screen, as in the game. Only the box of other puzzles below still scrolls.
    var s = null, swiped = false, free = function (t) { return !game || !t.closest || !!t.closest("#pick,.others,.card,.muted,#result") || (window.scrollY > 4 && t.id !== "board"); };
    document.addEventListener("pointerdown", function (e) { swiped = false; s = e.isPrimary === false || free(e.target) ? null : [e.clientX, e.clientY]; });
    document.addEventListener("pointermove", function (e) { if (!s || e.isPrimary === false) return; var dx = e.clientX - s[0], dy = e.clientY - s[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; s = null; swiped = true; swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : (dy > 0 ? "D" : "U")); });
    ["pointerup", "pointercancel"].forEach(function (n) { document.addEventListener(n, function () { s = null; }); });
    var held = false; document.addEventListener("touchstart", function (e) { held = !free(e.target); }, { passive: true });
    document.addEventListener("touchmove", function (e) { if (held && e.touches.length === 1 && e.cancelable) e.preventDefault(); }, { passive: false });
    // a swipe that starts and ends on a button is a move, not a press
    document.addEventListener("click", function (e) { if (swiped) { swiped = false; e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener("dragstart", function (e) { e.preventDefault(); });
    var mb = $("morebtn"); if (mb) mb.onclick = function () { $("morecard").scrollIntoView({ behavior: "smooth", block: "end" }); };
  });
})();
