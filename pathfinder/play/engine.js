// Pathfinder's movement rules for the web page: a JavaScript twin of the game (checked move by move against the
// level designer's solver). Covers every tile a shared level can hold. Positions are numbers: row * cols + col.
(function (root) {
  "use strict";
  var DIRS = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
  var TURRET = { laserTurretUp: [-1, 0], laserTurretDown: [1, 0], laserTurretLeft: [0, -1], laserTurretRight: [0, 1] };
  var PAIR = { teleporterA1: "teleporterB1", teleporterB1: "teleporterA1", teleporterA2: "teleporterB2", teleporterB2: "teleporterA2" };

  function Game(grid, timers) {
    this.h = grid.length; this.w = grid[0].length; this.base = []; this.turrets = []; this.timerLen = {};
    this.start = { player: 0, blocks: [], ice: [], stars: [] };
    for (var r = 0; r < this.h; r++) for (var c = 0; c < this.w; c++) {
      var t = grid[r][c], p = r * this.w + c;
      if (t === "block") { this.start.blocks.push(p); t = "empty"; }
      else if (t === "iceBlock") { this.start.ice.push(p); t = "empty"; }
      else if (t === "playerStart") { this.start.player = p; t = "empty"; }
      else if (t === "star") this.start.stars.push(p);
      else if (TURRET[t]) this.turrets.push([p, TURRET[t]]);
      else if (t === "timedSwitch") this.timerLen[p] = timers[r + "," + c] || 1;
      this.base.push(t);
    }
    this.reset();
  }
  var G = Game.prototype;
  G.reset = function () {
    this.player = this.start.player; this.blocks = new Set(this.start.blocks); this.ice = new Set(this.start.ice);
    this.stars = new Set(this.start.stars); this.timers = {}; this.lastTele = -1; this.tdoor = false; this.pits = new Set();
    this.d1 = this.held("button"); this.d2 = this.held("button2");
  };
  G.go = function (p, d) { if (p < 0) return -1; var r = Math.floor(p / this.w) + d[0], c = p % this.w + d[1];
    return r < 0 || r >= this.h || c < 0 || c >= this.w ? -1 : r * this.w + c; };
  G.solid = function (p) { return this.blocks.has(p) || this.ice.has(p); };
  // Is any button of this kind held? noPlayer: only blocks and ice count.
  G.held = function (kind, noPlayer) { for (var i = 0; i < this.base.length; i++)
    if (this.base[i] === kind && (this.solid(i) || (!noPlayer && this.player === i))) return true; return false; };
  G.exits = function (p) { var want = PAIR[this.base[p]], out = [];
    for (var i = 0; i < this.base.length; i++) if (this.base[i] === want) out.push(i); return out; };
  G.sealed = function (p) { if (!PAIR[this.base[p]]) return false; var ex = this.exits(p), me = this;
    return ex.length > 0 && ex.every(function (q) { return me.solid(q); }); };
  G.shut = function (p) { var t = this.base[p];
    return t === "wall" || (t === "door" && !this.d1) || (t === "door2" && !this.d2) || (t === "timedDoor" && !this.tdoor); };
  G.obstructed = function (p, sliding) {
    return p < 0 || this.solid(p) || !!TURRET[this.base[p]] || (!sliding && p === this.player) || this.shut(p) || this.sealed(p); };
  G.beams = function () { var out = new Map(), me = this;     // tile -> list of directions
    this.turrets.forEach(function (t) { var p = me.go(t[0], t[1]);
      while (p >= 0 && !me.shut(p) && !me.solid(p) && !me.sealed(p)) {
        if (!out.has(p)) out.set(p, []); out.get(p).push(t[1]); p = me.go(p, t[1]); } });
    return out; };
  G.crumble = function (p) { if (this.base[p] === "crumblingFloor" && p !== this.player) this.pits.add(p); };
  G.clearDoor = function (kind) { for (var i = 0; i < this.base.length; i++) if (this.base[i] === kind) { this.blocks.delete(i); this.ice.delete(i); } };
  // Doors and timed switches after something moved. true = the explorer was squashed.
  G.updateDoors = function () {
    for (var k in this.timerLen) { var p = +k; if ((this.solid(p) || this.player === p) && !(p in this.timers)) this.timers[p] = this.timerLen[p]; }
    var a = this.held("button");
    if (a !== this.d1) { this.d1 = a; if (!a) { if (this.base[this.player] === "door") return true; this.clearDoor("door"); } }
    // (door 2 reads its buttons as they were before door 1 closed, like the game)
    return this.updateDoors2();
  };
  G.updateDoors2 = function () {
    var b = this._held2; if (b !== this.d2) { this.d2 = b; if (!b) { if (this.base[this.player] === "door2") return true; this.clearDoor("door2"); } }
    var on = false; for (var k in this.timers) if (this.timers[k] > 0) on = true;
    if (this.tdoor && !on) { this.tdoor = false; this.clearDoor("timedDoor"); if (this.base[this.player] === "timedDoor") return true; }
    else if (!this.tdoor && on) this.tdoor = true;
    return false;
  };
  var _upd = G.updateDoors; G.updateDoors = function () { this._held2 = this.held("button2"); return _upd.call(this); };
  G.land = function () {
    for (;;) {
      var p = this.player; this.stars.delete(p);
      if (PAIR[this.base[p]]) {
        var dest = this.exits(p)[0];
        if (dest !== undefined && !this.obstructed(dest) && p !== this.lastTele) {
          if (this.beams().has(p)) return true;
          this.player = dest; this.lastTele = dest; this.fx.push({ k: "tele", from: p, to: dest });
          if (this.beams().has(dest)) return true;
          continue;
        }
      }
      this.lastTele = -1; return this.updateDoors();
    }
  };
  // One swipe. Returns null (not allowed: no move used) or {end: "" | "win" | "laser" | "fall" | "squashed", fx: [...]}.
  G.step = function (dir) {
    var d = DIRS[dir], old = this.player, t = this.go(old, d), me = this; if (t < 0) return null;
    this.fx = [];
    if (this.base[old] === "button" && this.base[t] === "door" && !this.held("button", true)) return null;
    if (this.base[old] === "button2" && this.base[t] === "door2" && !this.held("button2", true)) return null;
    function free(q) { return !me.solid(q) && q !== me.player; }
    if (this.ice.has(t)) {
      var by = this.go(t, d); if (this.obstructed(by, true)) return null;
      this.player = t; this.crumble(old);
      var active = t, used = new Set();
      for (;;) {
        var cur = active, nxt = this.go(cur, d), stop = false, from = cur;
        while (nxt >= 0 && !this.obstructed(nxt, true)) {
          this.ice.delete(cur); this.ice.add(nxt); this.crumble(cur); cur = nxt;
          if (this.updateDoors()) { this.fx.push({ k: "ice", from: from, to: cur }); return this.over("squashed"); }
          if (!this.ice.has(cur)) { this.fx.push({ k: "ice", from: from, to: cur, crushed: true }); from = cur; stop = true; break; }   // crushed by the door it was entering
          if (PAIR[this.base[cur]] && !used.has(cur)) {
            var ds = this.exits(cur).filter(free)[0];
            if (ds !== undefined) { this.fx.push({ k: "ice", from: from, to: cur, tele: ds });
              this.ice.delete(cur); this.ice.add(ds); used.add(cur); used.add(ds); cur = from = ds;
              if (this.updateDoors()) return this.over("squashed"); stop = true; break; }
          }
          if (this.pits.has(cur)) { this.ice.delete(cur); this.fx.push({ k: "ice", from: from, to: cur, fell: true }); from = cur; stop = true; break; }
          nxt = this.go(cur, d);
        }
        if (cur !== from) this.fx.push({ k: "ice", from: from, to: cur, hit: nxt >= 0 && this.ice.has(nxt) });
        if (cur !== old) this.crumble(cur);
        if (stop) break;
        if (nxt >= 0 && this.ice.has(nxt)) active = nxt; else break;
      }
      return this.finish();
    }
    if (this.blocks.has(t)) {
      var b = this.go(t, d); if (this.obstructed(b)) return null;
      this.blocks.delete(t); this.blocks.add(b);
      if ((this.base[t] === "door" && !this.held("button", true)) || (this.base[t] === "door2" && !this.held("button2", true))) {
        this.blocks.delete(b); this.blocks.add(t); return null; }
      this.player = t; var f = { k: "block", from: t, to: b }; this.fx.push(f);
      if (this.pits.has(b)) { this.blocks.delete(b); f.fell = true; }
      else if (PAIR[this.base[b]]) { var e = this.exits(b).filter(free)[0]; if (e !== undefined) { this.blocks.delete(b); this.blocks.add(e); f.tele = e; } }
      if (this.beams().has(this.player)) return this.over("laser");
      this.crumble(old); return this.finish();
    }
    if (this.obstructed(t)) return null;
    this.player = t; this.crumble(old); return this.finish();
  };
  G.over = function (why) { return { end: why, fx: this.fx }; };
  G.finish = function () {
    if (this.pits.has(this.player)) return this.over("fall");
    if (this.land()) return this.over(this.beams().has(this.player) ? "laser" : "squashed");
    if (this.beams().has(this.player)) return this.over("laser");
    for (var k in this.timers) { var p = +k; if (this.solid(p) || this.player === p) continue;
      if (this.timers[k] > 1) this.timers[k]--; else delete this.timers[k]; }
    return this.over(this.base[this.player] === "goal" ? "win" : "");
  };
  G.key = function () { var s = function (x) { return Array.from(x).sort(function (a, b) { return a - b; }).join("."); }, tm = this.timers;
    return [this.player, s(this.blocks), s(this.ice), s(this.stars), Object.keys(tm).map(function (k) { return k + "=" + tm[k]; }).join("."),
      this.lastTele, this.tdoor ? 1 : 0, s(this.pits)].join("|"); };
  root.PathfinderGame = Game;
})(typeof window !== "undefined" ? window : this);
