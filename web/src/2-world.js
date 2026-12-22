/* ---------- World, movement and match rules (no drawing in here) ---------- */
const T = 64, HW = 14, PH = 48, GRAV = 1750;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* Tiles: 0 air, 1 rock, 2 plank, 3 spikes, 4 door, 5 crate, 6 slope up to the right, 7 slope down to the right */
const CODE = { '#': 1, '-': 2, '^': 3, D: 4, X: 5, '/': 6, '\\': 7 };
let LV = null;
const GUN_ITEM = k => k > 10 ? k - 10 : 0;       // item kinds 11..14 are guns 1..4
function loadLevel(n) {
  const L = LEVELS[n], h = L.map.length, w = L.map[0].length;
  LV = { n, L, w, h, W: w * T, H: h * T, cell: new Uint8Array(w * h), broken: new Uint8Array(w * h), open: false, starts: [], items: [], foes: [], torches: [], lamps: [], springs: [], crates: [], door: null, gate: null, key: null, boss: null, movers: [] };
  L.map.forEach((row, y) => [...row].forEach((ch, x) => {
    const i = y * w + x, px = (x + .5) * T, py = (y + 1) * T; LV.cell[i] = CODE[ch] || 0;
    if (ch === 'D') { LV.door ||= { x: px, y0: y * T, y1: y * T }; LV.door.y1 = py; } if (ch === 'X') LV.crates.push(i); if (ch === 'S') LV.starts.push({ x: px, y: py }); if (ch === 'K') LV.key = { x: px, y: py - 30 }; if (ch === 'G') LV.gate = { x: px, y: py }; if (ch === 'T') LV.torches.push({ x: px, y: py }); if (ch === 'o') LV.lamps.push({ x: px, y: py - T }); if (ch === 'J') LV.springs.push({ x: px, y: py }); if (ch === 'B') LV.boss = { x: px, y: py };
    const it = { m: 1, h: 2, M: 3, a: 4, 1: 11, 2: 12, 3: 13, 4: 14, g: 15 }[ch]; if (it) LV.items.push({ k: it, x: px, y: py - 26 });
    if ('zrcbw'.includes(ch)) LV.foes.push({ k: 'zrcbw'.indexOf(ch), x: px, y: py });
  }));
  LV.movers = (L.movers || []).map(([x, y, w, ax, ay, per]) => ({ bx: x * T, by: y * T, w: w * T, ax: ax * T, ay: ay * T, per, x: x * T, y: y * T, dx: 0, dy: 0 }));
  surfaces(); return LV;
}
function setMovers(t) { for (const m of LV.movers) { const s = Math.sin(t / m.per * Math.PI * 2), nx = m.bx + m.ax * s, ny = m.by + m.ay * s; m.dx = nx - m.x; m.dy = ny - m.y; m.x = nx; m.y = ny; if (Math.abs(m.dx) + Math.abs(m.dy) > 30) m.dx = m.dy = 0; } }
const at = (cx, cy) => cx < 0 || cx >= LV.w ? 1 : cy < 0 || cy >= LV.h ? 0 : LV.cell[cy * LV.w + cx];
const solid = (cx, cy) => { const v = at(cx, cy); return v === 1 || (v === 4 && !LV.open) || (v === 5 && !LV.broken[cy * LV.w + cx]); };
const slopeY = (x, y, range) => { const cx = Math.floor(x / T), c0 = Math.floor(y / T); let best = null; for (let cy = c0 - 1; cy <= c0 + 1; cy++) { const v = at(cx, cy); if (v === 6 || v === 7) { const fx = x - cx * T, f = cy * T + (v === 6 ? T - fx : fx); if (Math.abs(f - y) <= range && (best === null || Math.abs(f - y) < Math.abs(best - y))) best = f; } } return best; };
const inRock = (x, y) => { const cx = Math.floor(x / T), cy = Math.floor(y / T); if (solid(cx, cy)) return true; const v = at(cx, cy); return (v === 6 || v === 7) && y > cy * T + (v === 6 ? T - (x - cx * T) : x - cx * T); };
function ray(ax, ay, bx, by) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 16); for (let i = 1; i < n; i++) if (inRock(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; }
/* One mover for heroes and zombies alike. b.x is the middle, b.y the feet. */
function moveBody(b, hw, ph, dt, drop) {
  const was = b.ground, wasSlope = b.slope; b.wall = 0; b.bump = false; b.landed = false;
  if (b.on) { b.x += b.on.dx; b.y = b.on.y; }
  let nx = b.x + b.vx * dt;
  if (b.vx) {
    const s = Math.sign(b.vx), cx = Math.floor((nx + s * hw) / T);
    for (let cy = Math.floor((b.y - ph + 2) / T); cy <= Math.floor((b.y - 1) / T); cy++) if (solid(cx, cy)) { if ((wasSlope || slopeY(b.x, b.y, 24) !== null) && b.y - cy * T <= hw + 8 && !solid(cx, cy - 1)) continue; nx = s > 0 ? cx * T - hw - .01 : (cx + 1) * T + hw + .01; b.wall = s; b.vx = 0; break; }
  }
  b.x = nx; const oy = b.y; b.y += b.vy * dt; b.ground = false; b.on = null; b.slope = false;
  if (b.vy >= 0) {
    const f = slopeY(b.x, b.y, was ? 30 : 30 + b.vy * dt); if (f !== null && (was || (b.y >= f && oy <= f + 24))) { b.y = f; b.vy = 0; b.ground = b.slope = true; b.landed = !was; return; }
    const x0 = Math.floor((b.x - hw + 2) / T), x1 = Math.floor((b.x + hw - 2) / T);
    for (let cy = Math.floor((oy - 1) / T); cy <= Math.floor(b.y / T); cy++) for (let cx = x0; cx <= x1; cx++) { const top = cy * T; if (oy > top + 5 || b.y < top) continue; if (solid(cx, cy) || (at(cx, cy) === 2 && !drop)) { b.y = top; b.vy = 0; b.ground = true; b.landed = !was; b.plank = !solid(cx, cy); return; } }
    if (!drop) for (const m of LV.movers) if (b.x + 10 > m.x && b.x - 10 < m.x + m.w && oy <= m.y + 8 + Math.abs(m.dy) && b.y >= m.y - 3) { b.y = m.y; b.vy = 0; b.ground = true; b.on = m; b.landed = !was; b.plank = true; return; }
  } else {
    const cy = Math.floor((b.y - ph) / T); for (let cx = Math.floor((b.x - hw + 3) / T); cx <= Math.floor((b.x + hw - 3) / T); cx++) if (solid(cx, cy)) { b.y = (cy + 1) * T + ph; b.vy = 0; b.bump = true; }
  }
}

/* ---------- Tables ---------- */
const HEROES = ['Fosfrinho', 'Faísca', 'Brasa', 'Pavio'], TEAM = ['#ff5a36', '#35d08a', '#4cc4ff', '#e07bff'];
const GUNS = [
  { n: 'Pistol', cd: .27, dmg: 12, sp: 1050, g: 0, life: .62, kick: 90, r: 4 },
  { n: 'Shotgun', cd: .68, dmg: 11, sp: 980, g: 0, life: .3, kick: 170, r: 4, count: 6, spread: .34, ammo: 14, recoil: 210 },
  { n: 'Rattler', cd: .075, dmg: 7, sp: 1100, g: 0, life: .55, kick: 40, r: 4, spread: .12, ammo: 90 },
  { n: 'Big match', cd: .8, dmg: 70, sp: 760, g: 160, life: 1.5, kick: 460, r: 9, boom: 135, ammo: 9, recoil: 120 },
  { n: 'Blowtorch', cd: .05, dmg: 4, sp: 470, g: -120, life: .42, kick: 8, r: 15, spread: .3, pierce: true, burn: 2, ammo: 150 },
  null,
  { n: 'Skull', dmg: 18, sp: 420, g: 1150, life: 3, kick: 200, r: 11 },
  { n: 'Shockwave', dmg: 24, sp: 460, g: 0, life: .9, kick: 360, r: 20, pierce: true },
];
const FOES = [
  { n: 'Zombie', hp: 42, w: 14, h: 58, touch: 18 }, { n: 'Runner', hp: 26, w: 13, h: 52, touch: 16 }, { n: 'Catazombie', hp: 48, w: 15, h: 58, touch: 14 },
  { n: 'Bloater', hp: 64, w: 22, h: 56, touch: 0 }, { n: 'Bat', hp: 14, w: 13, h: 22, touch: 14 }, { n: 'Zumbizão', hp: 1200, w: 44, h: 172, touch: 26 },
];
const ITEM_NAMES = { 2: 'Heart', 3: 'Spare match', 4: 'Ammo' }, itemName = k => k > 10 ? GUNS[k - 10].n : ITEM_NAMES[k] || '';
const VS_GOAL = 10, VS_TIME = 240;
const E = { SHOT: 1, HIT: 2, KO: 3, ITEM: 4, MATCH: 5, BOOM: 6, FOE: 7, HURT: 8, BOSS: 9, POOF: 10, TORCH: 11, STOMP: 12, GO: 13, WIN: 14, TICK: 15, KEY: 16, DOOR: 17, CRATE: 18, LOSE: 19, THUD: 20, GATE: 21, WAVE: 22, DRY: 23 };

/* ---------- Hero movement: each phone runs this for its own hero ---------- */
const newBody = id => ({ id, x: 0, y: 0, vx: 0, vy: 0, ang: 0, face: 1, ground: false, on: null, wall: 0, slope: false, coy: 0, buf: 0, jumps: 0, pj: false, pd: false, dashT: 0, dashCd: 0, dashDir: 1, drop: 0, launched: 0, haz: 0, hazT: 0, wallT: 0, wallS: 0, slide: false, sx: 0, sy: 0, safeT: 0, sfx: '' });
const idle = () => ({ mx: 0, my: 0, jump: false, dash: false, fire: false, ang: 0 });
function stepHero(p, i, dt) {
  p.sfx = ''; const top = 305; p.dashCd -= dt; p.coy -= dt; p.buf -= dt; p.drop -= dt; p.launched -= dt; p.hazT -= dt; p.wallT -= dt;
  if (i.jump && !p.pj) p.buf = .13;
  if (i.dash && !p.pd && p.dashCd <= 0) { p.dashT = .24; p.dashCd = .9; p.dashDir = Math.abs(i.mx) > .2 ? Math.sign(i.mx) : p.face; p.sfx = 'dash'; }
  p.pj = i.jump; p.pd = i.dash; p.slide = false;
  if (p.dashT > 0) { p.dashT -= dt; p.vx = p.dashDir * 560; p.vy += GRAV * dt * .7; if (p.dashT <= 0) p.vx = p.dashDir * top; }
  else {
    const want = i.mx * top, over = Math.abs(p.vx) > top + 10 && Math.sign(want || p.vx) === Math.sign(p.vx), acc = (p.ground ? (over ? 1700 : 3300) : p.launched > 0 ? 900 : over ? 500 : 2100) * dt;
    p.vx += clamp(want - p.vx, -acc, acc); p.vy = Math.min(900, p.vy + GRAV * dt * (p.vy < 0 && !i.jump && p.launched <= 0 ? 1.9 : 1));
    if (p.wallT > .05 && !p.ground && p.vy > 0 && Math.sign(i.mx) === p.wallS) { p.vy = Math.min(p.vy, 130); p.slide = true; }
  }
  if (Math.abs(i.mx) > .15) p.face = Math.sign(i.mx); if (i.fire) p.face = Math.cos(i.ang) >= 0 ? 1 : -1;
  if (p.buf > 0) {
    if (p.coy > 0) { p.vy = -760; p.jumps = 1; p.buf = p.coy = 0; p.dashT = 0; p.sfx = 'jump'; p.on = null; p.ground = false; }
    else if (p.wallT > 0) { p.vy = -700; p.vx = -p.wallS * 340; p.launched = .16; p.buf = p.wallT = 0; p.jumps = 1; p.dashT = 0; p.face = -p.wallS; p.sfx = 'jump'; }
    else if (p.jumps < 2) { p.jumps = 2; p.vy = -670; p.buf = 0; p.dashT = 0; p.sfx = 'jump2'; p.launched = 0; }
  }
  if (i.my > .62 && p.ground && p.plank) { p.drop = .2; p.y += 7; p.on = null; p.ground = false; }
  const vx = p.vx, was = p.ground; p.plank = false; if (p.vy < 0) p.ground = false; moveBody(p, HW, PH, dt, p.drop > 0);
  if (p.wall && !p.ground && Math.sign(i.mx) === p.wall && vx) { p.wallT = .13; p.wallS = p.wall; }
  if (p.ground) { p.coy = .1; p.jumps = 0; if (!was) p.sfx ||= 'land'; const cy = Math.floor((p.y + 4) / T), cx = Math.floor(p.x / T); p.safeT = !p.plank && [-1, 0, 1].every(d => at(cx + d, cy - 1) !== 3) ? p.safeT + dt : 0; if (p.safeT > .15) { p.sx = p.x; p.sy = p.y; } } else if (!p.jumps) p.jumps = p.coy > 0 ? 0 : 1;
  for (const s of LV.springs) if (p.vy >= 0 && Math.abs(p.x - s.x) < 36 && p.y > s.y - 24 && p.y <= s.y + 2) { p.y = s.y - 26; p.vy = -1240; p.launched = 1; p.ground = false; p.coy = 0; p.jumps = 1; p.sfx = 'boing'; }
  const c = at(Math.floor(p.x / T), Math.floor((p.y - 6) / T));
  if (c === 3 && p.hazT <= 0 && p.y % T > 26) { p.haz++; p.hazT = .7; p.vy = -720; p.launched = .5; p.jumps = 1; p.ground = false; }
  if (p.y > LV.H + 90) { p.haz++; p.x = p.sx; p.y = p.sy - 4; p.vx = p.vy = 0; }
}
function aimAt(fx, fy, t, w) { let k = Math.hypot(t.x - fx, t.y - fy) / w.sp; const tx = t.x + (t.vx || 0) * k * .8, ty = t.y + clamp((t.vy || 0) * k * .4, -60, 60); k = Math.hypot(tx - fx, ty - fy) / w.sp; return Math.atan2(ty - .5 * w.g * k * k - fy, tx - fx); }
function nearestTarget(id, x, y, players, foes, range, vs) {
  let best = null, bd = range; const c = (tx, ty, vx, vy) => { const d = Math.hypot(tx - x, ty - y); if (d < bd && ray(x, y, tx, ty)) { bd = d; best = { x: tx, y: ty, vx, vy, d }; } };
  if (vs) for (const q of players) if (q.id !== id && !q.dead && !(q.inv > 0)) c(q.x, q.y - 26, q.vx, q.vy);
  for (const f of foes) c(f.x, f.y - FOES[f.k].h * .6, f.vx || 0, 0); return best;
}

/* ---------- Route finding for versus bots ---------- */
let SURF = [], NEXT = [];
function surfaces() {
  SURF = []; for (let y = 1; y < LV.h; y++) for (let x = 0; x < LV.w; x++) { const v = at(x, y); if ((v === 1 || v === 2) && at(x, y - 1) !== 1) { const a = x; while (x + 1 < LV.w && at(x + 1, y) === v && at(x + 1, y - 1) !== 1) x++; SURF.push({ x: a * T, w: (x - a + 1) * T, y: y * T, solid: v === 1 }); } }
  NEXT = []; if (!LV.L.vs) return; const n = SURF.length, gap = (a, b) => Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
  const adj = SURF.map((a, i) => SURF.map((b, j) => j).filter(j => { const b = SURF[j]; if (i === j) return false; const up = a.y - b.y, g = gap(a, b); if (up > 0 && b.solid && g === 0 && a.x >= b.x && a.x + a.w <= b.x + b.w) return false; return up > 250 ? false : up > 0 ? g < 150 : g < 220 && up > -520; }));
  NEXT = SURF.map((_, goal) => { const nx = Array(n).fill(-1), d = Array(n).fill(1e9); d[goal] = 0; const q = [goal]; while (q.length) { const c = q.shift(); for (let i = 0; i < n; i++) if (adj[i].includes(c) && d[i] > d[c] + 1) { d[i] = d[c] + 1; nx[i] = c; q.push(i); } } return nx; });
}
function surfaceUnder(x, y) { let b = -1, by = 1e9; SURF.forEach((s, i) => { if (x > s.x - 16 && x < s.x + s.w + 16 && s.y >= y - 12 && s.y < by) { by = s.y; b = i; } }); return b; }

/* ---------- The match, run on the host's phone ---------- */
class Match {
  constructor(slots, level, attract) {
    loadLevel(level); const vs = !!LV.L.vs;
    Object.assign(this, { level, vs, attract, t: 0, left: VS_TIME, phase: attract ? 1 : 0, count: 2.6, foes: [], shots: [], ev: [], evId: 1, uid: 1, winner: -1, lastTick: 3, lives: 3, key: LV.key ? -1 : 9, matches: 0, kills: 0, lit: 0, cp: -1, gateT: 0, endT: 0, wave: 0, waveT: 5, bossUp: false, bossDead: false });
    this.items = LV.items.map(i => ({ ...i, on: true, t: 0 })); this.total = LV.items.filter(i => i.k === 1).length; this.players = [];
    slots.forEach((s, i) => s && this.addPlayer(i, s)); this.lives = 2 + this.players.length;
    if (!vs) for (const f of LV.foes) this.addFoe(f.k, f.x, f.y, true); for (const i of this.items) if (i.k === 15) this.reroll(i);
  }
  reroll(i) { const r = Math.random(); i.k = r < .3 ? 11 : r < .6 ? 12 : r < .8 ? 13 : 14; i.g = true; }
  addPlayer(id, s) {
    const p = { ...newBody(id), name: s.name, hero: s.hero, bot: !!s.bot, remote: !!s.remote, hp: 100, wp: 0, am: 0, kos: 0, dead: false, resp: 0, inv: 2, cd: 0, tp: 0, tx: 0, ty: 0, ack: 0, ks: 0, kx: 0, ky: 0, ax: 0, ay: 0, seenHaz: 0, input: idle(), ai: { t: 0, stuck: 0, lx: 0, ly: 0 }, touch: 0 };
    this.players = this.players.filter(q => q.id !== id).concat(p).sort((a, b) => a.id - b.id); this.place(p); return p;
  }
  say(type, x, y, a = 0, b = 0) { this.ev.push([this.evId++, type, Math.round(x), Math.round(y), a, b, this.t]); if (this.ev.length > 70) this.ev.shift(); }
  place(p) {
    let s; if (this.vs) { let bs = -1; for (const q of LV.starts) { let d = 900; for (const o of this.players) if (o !== p && !o.dead) d = Math.min(d, dist(q, o)); d += rnd(0, 260); if (d > bs) { bs = d; s = q; } } } else { s = this.cp >= 0 ? LV.torches[this.cp] : LV.starts[0]; s = { x: s.x + (this.t < .1 ? 0 : 0) + [0, -9, 9, 5][p.id], y: s.y }; }
    p.x = p.tx = p.sx = s.x; p.y = p.ty = p.sy = s.y; p.vx = p.vy = 0; p.tp++; p.dead = false; p.hp = 100; p.inv = 2.2; p.wp = 0; p.am = 0; p.ax = p.ay = 0; p.ground = false; p.on = null; this.say(E.POOF, p.x, p.y - 24);
  }
  push(p, x, y) { if (p.remote) { p.ax += x; p.ay += y; } else { p.vx += x; p.vy += y; if (y < -120) { p.launched = .4; p.on = null; p.ground = false; } } }
  addFoe(k, x, y, asleep) { const f = { id: this.uid++, k, x, y, vx: 0, vy: 0, hp: FOES[k].hp, dir: pick([-1, 1]), t: rnd(0, 3), wind: rnd(0, 1), hurt: 0, burn: 0, up: !asleep, hx: x, hy: y, touch: 0, st: 0 }; if (k === 5) f.hp *= .65 + .35 * this.players.length; f.max = f.hp; if (k === 4) f.y -= 30; this.foes.push(f); return f; }
  hurt(p, dmg, by, kx, ky) {
    if (p.dead || p.inv > 0 || p.dashT > 0 || this.phase !== 1 || this.endT) return false; p.hp -= dmg; if (by < 0) p.inv = 1; this.push(p, kx, ky); this.say(E.HURT, p.x, p.y - 30, Math.round(dmg), p.id);
    if (p.hp <= 0) {
      p.hp = 0; p.dead = true; const k = this.players.find(q => q.id === by && q !== p); if (k) k.kos++; this.say(E.KO, p.x, p.y - 24, p.id, k ? k.id : -1);
      if (this.vs) p.resp = 2.5; else if (this.lives > 0) { this.lives--; p.resp = 2.6; } else p.resp = 1e9; if (this.vs && k && k.kos >= VS_GOAL && !this.attract) this.finish(k);
    } return true;
  }
  hurtFoe(f, dmg, kx, by, fire) {
    if (f.gone) return; f.hp -= dmg; f.up = true; f.by = by; if (!fire) f.hurt = .1; if (f.k < 5) f.vx += kx * [.8, 1, .7, .4, 1][f.k]; if (!fire) this.say(E.HIT, f.x, f.y - FOES[f.k].h * .6, Math.round(dmg), f.k);
    if (f.hp <= 0) { f.gone = true; const p = this.players.find(q => q.id === by); if (p && !this.vs) p.kos++; this.kills++; this.say(E.FOE, f.x, f.y, f.k, f.dir); if (f.k === 3) this.boom(f.x, f.y - 30, 130, 45, -2); if (f.k === 5) { this.bossDead = true; for (const q of this.foes) if (q !== f) { q.gone = true; this.say(E.FOE, q.x, q.y, q.k, q.dir); } } else if (!this.vs && Math.random() < .13) this.drop(f.x, f.y - 26); }
  }
  drop(x, y) { const k = pick([2, 4, 4]); if (this.items.length < LV.items.length + 24) this.items.push({ k, x: Math.round(x), y: Math.round(y), on: true, t: 0, loot: true }); }
  shoot(k, by, x, y, ang, sp) {
    const w = GUNS[k]; for (let i = 0; i < (w.count || 1); i++) { if (this.shots.length > 44) this.shots.shift(); const a = ang + (w.count ? (i / (w.count - 1) - .5) * w.spread : rnd(-.5, .5) * (w.spread || 0)), v = (sp || w.sp) * (w.count ? rnd(.88, 1.1) : 1); this.shots.push({ id: this.uid++, k, by, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: w.life, hit: [] }); }
  }
  boom(x, y, r, dmg, by) {
    this.say(E.BOOM, x, y, 3); for (const p of this.players) { const dx = p.x - x, dy = p.y - 24 - y, d = Math.hypot(dx, dy); if (p.dead || d > r + 14) continue; const f = 1 - .5 * d / r, n = Math.max(d, 1); if (p.id === by || (by >= 0 && !this.vs)) { if (p.id === by) this.push(p, dx / n * 280, -520 * f); } else this.hurt(p, (by === -2 ? 24 : dmg * .8) * f, by, dx / n * 420 * f, -300 * f); }
    for (const f of this.foes) if (!f.gone && Math.hypot(f.x - x, f.y - FOES[f.k].h / 2 - y) < r + FOES[f.k].w) this.hurtFoe(f, dmg, Math.sign(f.x - x) * 260, by);
    for (const i of LV.crates) if (!LV.broken[i]) { const cx = (i % LV.w + .5) * T, cy = ((i / LV.w | 0) + .5) * T; if (Math.hypot(cx - x, cy - y) < r + 30) this.crack(i); }
  }
  crack(i) { if (LV.broken[i]) return; LV.broken[i] = 1; const x = (i % LV.w + .5) * T, y = ((i / LV.w | 0) + .5) * T; this.say(E.CRATE, x, y); if (Math.random() < .3) this.drop(x, y + 6); }
  step(dt) {
    this.t += dt; setMovers(this.t);
    if (this.phase === 0) { this.count -= dt; const n = Math.ceil(this.count); if (n < this.lastTick && n > 0) { this.lastTick = n; this.say(E.TICK, 0, 0, n); } if (this.count <= 0) { this.phase = 1; this.say(E.GO, 0, 0); } }
    const live = this.phase === 1; for (const p of this.players) this.stepPlayer(p, dt, live); this.stepFoes(dt, live); this.stepShots(dt);
    if (!live) return;
    for (const i of this.items) if (!i.on && this.vs) { i.t -= dt; if (i.t <= 0) { i.on = true; if (i.g) this.reroll(i); } }
    if (this.vs) { if (this.attract) return; if ((this.left -= dt) <= 0) { this.left = 0; this.finish(this.rank()[0]); } return; }
    if (!this.attract) this.left += 0; this.time = (this.time || 0) + dt; this.story(dt);
  }
  story(dt) {
    const up = this.players.filter(p => !p.dead);
    if (!up.length && this.lives <= 0 && this.players.every(p => p.resp > 1e6)) { this.phase = 4; this.say(E.LOSE, 0, 0); return; }
    LV.torches.forEach((q, i) => { if (!(this.lit >> i & 1) && up.some(p => Math.abs(p.x - q.x) < 46 && Math.abs(p.y - q.y) < 50)) { this.lit |= 1 << i; this.cp = i; this.say(E.TORCH, q.x, q.y - 60); for (const p of up) p.hp = Math.min(100, p.hp + 20); for (const p of this.players) if (p.dead && p.resp > 1e6) p.resp = 1; } });
    if (this.key === -1) { const p = up.find(p => Math.abs(p.x - LV.key.x) < 36 && Math.abs(p.y - 24 - LV.key.y) < 44); if (p) { this.key = p.id; this.say(E.KEY, LV.key.x, LV.key.y, p.id); } }
    if (this.key >= 0 && this.key < 9 && !this.players.some(p => p.id === this.key && !p.dead) && up[0]) this.key = up[0].id;
    if (!LV.open && LV.door && this.key >= 0 && this.key < 9) { const p = up.find(p => p.id === this.key && Math.abs(p.x - LV.door.x) < 86 && p.y > LV.door.y0 - 20 && p.y < LV.door.y1 + 20); if (p) { LV.open = true; this.key = 9; this.say(E.DOOR, LV.door.x, (LV.door.y0 + LV.door.y1) / 2); } }
    if (LV.boss) this.swarm(dt, up);
    if (LV.gate && LV.open) { const inn = up.filter(p => Math.abs(p.x - LV.gate.x) < 44 && Math.abs(p.y - LV.gate.y) < 90).length; if (inn) { if (!this.gateT) { this.gateT = 9; if (inn < up.length) this.say(E.GATE, LV.gate.x, LV.gate.y); } this.gateT -= dt; if (inn === up.length || this.gateT <= 0) this.finish(up[0]); } }
  }
  swarm(dt, up) {
    const alive = this.foes.length, n = this.players.length; this.waveT -= dt;
    if (!this.bossUp && this.wave < 4 && (this.waveT <= 0 || (this.wave && alive === 0 && this.waveT < 14))) {
      this.wave++; this.waveT = 24; this.say(E.WAVE, 0, 0, this.wave); const list = [[0, 0, 0, 0, 1], [0, 0, 1, 1, 2, 4, 4], [0, 0, 1, 1, 1, 3, 2, 4], null][this.wave - 1];
      if (list) { for (let c = 0; c < 1 + (n - 1) * .5; c++) for (const k of list) this.rise(k); } else { this.bossUp = true; this.addFoe(5, 29.5 * T, 3 * T).vy = 200; this.say(E.BOSS, 29.5 * T, 10 * T); }
    }
    if (this.bossUp && !this.bossDead && alive < 3 + n && (this.minT = (this.minT || 6) - dt) < 0) { this.minT = 7; this.rise(pick([0, 1, 4])); }
    if (this.bossDead && this.key === 9 && !LV.open) { this.key = -1; LV.key = { x: 24 * T, y: 16 * T - 34 }; this.say(E.POOF, LV.key.x, LV.key.y); }
  }
  rise(k) { let x; for (let i = 0; i < 9; i++) { x = rnd(11.5, 48) * T; if (this.players.every(p => p.dead || Math.abs(p.x - x) > 260)) break; } if (Math.abs(x - 29.5 * T) < 2 * T) x += 3 * T; this.addFoe(k, x, k === 4 ? 2 * T : 16 * T); this.say(E.POOF, x, 16 * T - 20); }
  rank() { return [...this.players].sort((a, b) => b.kos - a.kos); }
  finish(p) { if (this.phase > 1) return; this.phase = 3; this.winner = p.id; this.say(E.WIN, p.x, p.y, p.id); }
  stepPlayer(p, dt, live) {
    if (p.dead) { p.resp -= dt; if (p.resp <= 0) this.place(p); return; } p.inv -= dt; p.cd -= dt; p.touch -= dt; if (p.bot && this.vs) this.think(p, dt); else if (p.bot) p.input = idle();
    const i = live ? p.input : { ...idle(), ang: p.input.ang };
    if (p.remote) { p.dashT = p.rdash ? .05 : 0; if (p.ack === p.tp && p.rx !== undefined) { p.rx += p.vx * dt; p.ry += p.ground ? 0 : p.vy * dt; const k = 1 - Math.pow(.0000005, dt); if (Math.abs(p.rx - p.x) + Math.abs(p.ry - p.y) > 220) { p.x = p.rx; p.y = p.ry; } p.x = lerp(p.x, p.rx, k); p.y = lerp(p.y, p.ry, k); } p.ang = i.ang; if (i.fire) p.face = Math.cos(i.ang) >= 0 ? 1 : -1; }
    else { p.ang = i.ang; stepHero(p, i, dt); }
    if (p.haz !== p.seenHaz) { p.seenHaz = p.haz; p.inv = Math.min(p.inv, 0); this.hurt(p, 20, -1, 0, 0); if (p.dead) return; } if (!live) return;
    if (i.fire && p.cd <= 0) {
      const w = GUNS[p.wp], c = Math.cos(p.ang), s = Math.sin(p.ang); let ox = p.x + c * 30, oy = p.y - 27 + s * 30; if (inRock(ox, oy)) { ox = p.x; oy = p.y - 27; } p.cd = w.cd; this.shoot(p.wp, p.id, ox, oy, p.ang); this.say(E.SHOT, ox, oy, p.wp, p.id);
      if (w.recoil) this.push(p, -c * w.recoil, -s * w.recoil * .8); if (w.ammo && --p.am <= 0) { p.wp = 0; p.am = 0; p.cd = .3; this.say(E.DRY, p.x, p.y, 0, p.id); } if (p.inv > 1) p.inv = Math.min(p.inv, .2);
    }
    for (const it of this.items) if (it.on && Math.abs(p.x - it.x) < 32 && Math.abs(p.y - 24 - it.y) < 42) {
      if (it.k === 2 && p.hp >= 100) continue; if (it.k === 4 && !p.wp && this.vs) continue; it.on = false; it.t = it.g ? 9 : 14;
      if (it.k === 1) { this.matches++; this.say(E.MATCH, it.x, it.y, p.id, this.matches); continue; } this.say(E.ITEM, it.x, it.y, it.k, p.id);
      if (it.k === 2) p.hp = Math.min(100, p.hp + 40); else if (it.k === 3) this.lives++; else { const g = it.k > 10 ? it.k - 10 : p.wp || pick([1, 2, 2, 4]); p.am = Math.min(GUNS[g].ammo * 2, (p.wp === g ? p.am : 0) + GUNS[g].ammo); p.wp = g; p.cd = .15; }
    }
  }
  stepFoes(dt, live) {
    for (const f of this.foes) {
      const d = FOES[f.k]; f.t += dt; f.hurt -= dt; f.touch -= dt; let near = null, nd = 1e9; for (const p of this.players) if (!p.dead) { const q = Math.hypot(p.x - f.x, p.y - f.y); if (q < nd) { nd = q; near = p; } }
      if (!f.up) { if (nd < (f.k === 4 ? 330 : 820)) f.up = true; else continue; } if (f.burn > 0) { f.burn -= dt; if (live) this.hurtFoe(f, 14 * dt, 0, f.by, true); if (f.gone) continue; }
      const see = near && nd < 560 && (f.sawT = (f.sawT || 0) - dt) < 0 ? (f.sawT = .25, f.see = ray(f.x, f.y - d.h * .8, near.x, near.y - 26)) : f.see && nd < 700;
      if (f.k === 4) {
        if (!near) continue; f.shy = (f.shy || 0) - dt; const tx = near.x + (f.shy > 0 ? Math.sign(f.x - near.x) * 260 : Math.sin(f.t * 1.7) * 40), ty = near.y - (f.shy > 0 ? 210 : 26 + Math.max(0, Math.sin(f.t * 2.1)) * 130), l = Math.hypot(tx - f.x, ty - f.y) || 1; f.vx = lerp(f.vx, (tx - f.x) / l * 200, dt * 2.6); f.vy = lerp(f.vy, (ty - f.y) / l * 200, dt * 2.6); f.x += f.vx * dt; f.y += f.vy * dt; if (Math.abs(f.vx) > 8) f.dir = Math.sign(f.vx);
      } else if (f.k === 5) this.boss(f, dt, near, live);
      else {
        const lvl = near && Math.abs(near.y - f.y) < 190, hunt = see && lvl; let v = [58, 62, 34, 36][f.k]; if (hunt) { v = [104, 218, 34, 88][f.k]; if (f.k !== 2 || nd < 200) f.dir = Math.sign(near.x - f.x) || f.dir; if (f.k === 2) f.dir = Math.sign(near.x - f.x) || 1; }
        if (f.k === 2 && see && near) { v = 0; f.wind += dt; if (f.wind > 2.1) { f.wind = 0; const dx = near.x - f.x, dy = near.y - 30 - (f.y - 56), k = clamp(Math.abs(dx) / 380, .62, 1.25), vx = dx / k, vy = (dy - .5 * 1150 * k * k) / k; if (live) this.shoot(6, -1, f.x, f.y - 60, Math.atan2(vy, vx), Math.hypot(vx, vy)); this.say(E.SHOT, f.x, f.y - 60, 6, -1); } } else if (f.k === 2) f.wind = Math.max(0, f.wind - dt);
        if (f.k === 3) { if (near && nd < 84) f.wind += dt; else f.wind = Math.max(0, f.wind - dt * .5); if (f.wind > .1) v = 0; if (f.wind > .75) { f.wind = 0; this.hurtFoe(f, 999, 0, -1); continue; } }
        f.vx = lerp(f.vx, f.dir * v, Math.min(1, dt * 7)); f.vy = Math.min(900, f.vy + GRAV * dt); const ox = f.x; moveBody(f, d.w, d.h, dt, false);
        if (f.ground) { const ax = Math.floor((f.x + f.dir * (d.w + 8)) / T), ay = Math.floor((f.y + 8) / T), floor = solid(ax, ay) || at(ax, ay) === 2 || [6, 7].includes(at(ax, ay)) || [6, 7].includes(at(ax, ay - 1)) || at(ax, ay) === 7; if (f.wall) { if (hunt && !solid(f.wall > 0 ? ax : ax, Math.floor((f.y - 8) / T) - 1) && f.k < 2) { f.vy = -560; f.vx = f.dir * 130; } else if (f.k < 2 && hunt && near.y < f.y - 40) { f.vy = -640; } else { f.dir = -f.wall; f.sawT = .6; f.see = false; } } else if (!floor && !(hunt && near.y > f.y - 40 && at(ax, ay) !== 3)) { f.dir *= -1; f.x = ox; f.vx = 0; } if (f.k === 1 && hunt && near.y < f.y - 60 && nd < 190 && Math.random() < dt * 2) f.vy = -690; }
        else if (f.wall === 0 && Math.abs(f.vx) < 60 && f.vy < 0 && f.k < 2) f.vx = f.dir * 120; if (at(Math.floor(f.x / T), Math.floor((f.y - 6) / T)) === 3) this.hurtFoe(f, 999, 0, -1); if (f.y > LV.H + 100) f.gone = true;
      }
      if (live && !f.gone && f.touch <= 0) for (const p of this.players) if (!p.dead && Math.abs(p.x - f.x) < d.w + 13 && p.y > f.y - d.h && p.y - PH < f.y) {
        if (p.vy > 150 && p.y < f.y - d.h * .5 && f.k !== 5) { if (p.touch > 0) continue; p.touch = .25; this.push(p, 0, -p.vy - 620); this.hurtFoe(f, 26, 0, p.id); this.say(E.STOMP, p.x, p.y); } else if (d.touch && p.touch <= 0) { if (this.hurt(p, d.touch, -1, Math.sign(p.x - f.x || 1) * 330, -240)) { p.touch = .5; if (f.k === 4) { f.shy = 2.2; f.vy = -240; } } }
      }
    }
    this.foes = this.foes.filter(f => !f.gone);
  }
  boss(f, dt, near, live) {                        // st: 0 walk, 1 wind up, 2 charge, 3 dizzy, 4 leap
    const mad = f.hp < f.max * .5 ? 1.35 : 1; f.wind -= dt * mad; f.vy += GRAV * dt; const d = FOES[5]; let v = 0;
    if (near && f.st < 2) f.dir = Math.sign(near.x - f.x) || 1;
    if (f.st === 0) { v = 70 * mad; if (f.wind < 0 && f.ground && near) { const r = Math.random(); if (r < .4) { f.st = 1; f.wind = .8; } else if (r < .75) { f.st = 4; f.vy = -980; f.jx = clamp(near.x - f.x, -420, 420) * 1.05; f.ground = false; } else { f.wind = 1.7; for (let i = 0; i < (mad > 1 ? 5 : 3); i++) live && this.shoot(6, -1, f.x, f.y - 160, -Math.PI / 2 + f.dir * (.25 + i * .2), 560 + i * 70); this.say(E.SHOT, f.x, f.y - 160, 6, -1); } } }
    else if (f.st === 1) { if (f.wind < 0) { f.st = 2; f.wind = 2; this.say(E.THUD, f.x, f.y); } }
    else if (f.st === 2) { v = 460 * mad; if (f.wall || f.wind < 0) { f.wind = f.wall ? 1.6 : .8; f.st = 3; if (f.wall) this.say(E.THUD, f.x + f.dir * 40, f.y, 1); } }
    else if (f.st === 3) { if (f.wind < 0) { f.st = 0; f.wind = .8; } } else v = f.jx;
    f.vx = f.st === 4 ? f.jx : lerp(f.vx, f.dir * v, Math.min(1, dt * 6)); const air = !f.ground; moveBody(f, d.w, d.h, dt, false); f.x = clamp(f.x, 11.2 * T, LV.W - 1.9 * T);
    if (air && f.ground) { this.say(E.THUD, f.x, f.y, 1); if (live && this.t > 2) { this.shoot(7, -1, f.x - 50, f.y - 20, Math.PI); this.shoot(7, -1, f.x + 50, f.y - 20, 0); } f.st = 0; f.wind = 1.1; f.vx = 0; }
  }
  stepShots(dt) {
    for (const s of this.shots) {
      const w = GUNS[s.k]; s.t -= dt; s.vy += w.g * dt; const n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) * dt / 14)); let end = s.t <= 0, wall = false;
      for (let q = 0; q < n && !end && !s.dead; q++) {
        s.x += s.vx * dt / n; s.y += s.vy * dt / n;
        if (s.k !== 7 ? inRock(s.x, s.y) : inRock(s.x, s.y) || !inRock(s.x, s.y + 40)) { end = wall = true; const i = Math.floor(s.y / T) * LV.w + Math.floor(s.x / T); if (LV.cell[i] === 5 && !LV.broken[i] && s.by >= 0) { const c = this.crk ||= {}; c[i] = (c[i] || 0) + w.dmg; if (c[i] > 34) this.crack(i); } break; }
        for (const p of this.players) if (p.id !== s.by && !p.dead && !s.hit.includes(p.id) && (s.by < 0 || this.vs) && Math.abs(p.x - s.x) < HW + w.r && s.y > p.y - PH - w.r && s.y < p.y + w.r) { if (w.boom) { end = true; break; } const v = Math.hypot(s.vx, s.vy) || 1; if (this.hurt(p, w.dmg, s.by, s.vx / v * w.kick, s.vy / v * w.kick * .4 - w.kick * .3)) { s.hit.push(p.id); if (!w.pierce) s.dead = true; } }
        if (s.by >= 0 && !end && !s.dead) for (const f of this.foes) { const d = FOES[f.k]; if (!f.gone && !s.hit.includes('f' + f.id) && Math.abs(f.x - s.x) < d.w + w.r && s.y > f.y - d.h - w.r && s.y < f.y + w.r) { if (w.boom) { end = true; break; } s.hit.push('f' + f.id); if (w.burn) f.burn = w.burn; this.hurtFoe(f, w.dmg, Math.sign(s.vx) * w.kick, s.by); if (!w.pierce) { s.dead = true; break; } } }
      }
      if (end) { s.dead = true; if (w.boom) this.boom(s.x - s.vx * .012, s.y - s.vy * .012, w.boom, w.dmg, s.by); else if (wall && s.k !== 4) this.say(E.BOOM, s.x, s.y, s.k); }
    }
    this.shots = this.shots.filter(s => !s.dead); this.foes = this.foes.filter(f => !f.gone);
  }
  think(p, dt) {
    const a = p.ai, i = p.input; a.t -= dt;
    if (a.t <= 0) {
      a.t = rnd(.35, .6); let best = null, bs = 0; const c = (x, y, v) => { const s = v / (Math.hypot(x - p.x, (y - p.y) * 1.3) + 180) * rnd(.85, 1.15); if (s > bs) { bs = s; best = { x, y }; } };
      for (const t of this.items) if (t.on) c(t.x, t.y, t.k === 2 ? (p.hp < 60 ? 5 : 0) : t.k > 10 ? (p.wp ? .5 : 3.4) : 0); for (const q of this.players) if (q !== p && !q.dead) c(q.x + (q.x > p.x ? -190 : 190), q.y, 2);
      a.goal = best || { x: LV.W / 2, y: LV.H / 2 }; a.stuck = Math.hypot(p.x - a.lx, p.y - a.ly) < 26 ? a.stuck + 1 : 0; a.lx = p.x; a.ly = p.y; if (a.stuck > 3) { a.goal = pick(LV.starts); a.t = 1.4; a.stuck = 0; a.hop = true; }
      const w = GUNS[p.wp], t = nearestTarget(p.id, p.x, p.y - 27, this.players, this.foes, Math.min(540, w.sp * w.life), true); a.fire = !!t && Math.random() < .7; i.ang = t ? aimAt(p.x, p.y - 27, t, w) + rnd(-.17, .17) : p.face > 0 ? 0 : Math.PI;
    }
    i.fire = a.fire; i.jump = false; i.dash = false; i.my = 0; const g = a.goal; let tx = g.x; if (p.ground) a.cur = surfaceUnder(p.x, p.y); const cur = SURF[a.cur], to = surfaceUnder(clamp(g.x, T + 20, LV.W - T - 20), g.y - 8);
    if (cur && to >= 0 && to !== a.cur && NEXT[to][a.cur] >= 0) {
      const n = SURF[NEXT[to][a.cur]]; tx = clamp(p.x, n.x + 26, n.x + n.w - 26);
      if (n.y < cur.y - 10) { if (Math.abs(tx - p.x) < 140) i.jump = p.ground ? true : p.vy > -120 && p.y > n.y - 6 && p.jumps < 2 ? !p.pj : p.vy < 0; }
      else if (p.ground) { const over = p.x > n.x + 14 && p.x < n.x + n.w - 14; if (over && !cur.solid) i.my = 1; else if (over) tx = p.x - cur.x < cur.x + cur.w - p.x ? cur.x - 40 : cur.x + cur.w + 40; else if ((tx > p.x ? cur.x + cur.w - p.x : p.x - cur.x) < 26 && Math.max(n.x - cur.x - cur.w, cur.x - n.x - n.w) > 40) i.jump = true; }
      else i.jump = p.y > n.y - 4 && p.vy > 0 && p.jumps < 2 ? !p.pj : p.vy < 0;
    } else if (g.y < p.y - 90 && Math.abs(g.x - p.x) < 60) i.jump = p.ground || p.vy < 0 || !p.pj;
    if (a.hop || (p.wall && p.ground)) { i.jump = true; a.hop = false; } const d = tx - p.x; i.mx = Math.abs(d) < 12 ? 0 : clamp(d / 40, -1, 1) * .92; if (Math.abs(d) > 260 && p.ground && Math.random() < dt * .5) i.dash = true;
  }
  /* Compact snapshot for guests: whole numbers only, kept under 4 KB */
  pack() {
    const r = Math.round, off = []; this.items.forEach((i, n) => { if (!i.on && !i.loot) off[n / 30 | 0] |= 1 << n % 30; }); for (let i = 0; i <= LV.items.length / 30; i++) off[i] ||= 0;
    for (const p of this.players) if (p.remote && (p.ax || p.ay)) { p.ks++; p.kx = r(p.ax); p.ky = r(p.ay); p.ax = p.ay = 0; } const near = o => this.players.some(p => Math.abs(p.x - o.x) < 1000 && Math.abs(p.y - o.y) < 800);
    return [r(this.t * 1000), this.phase, r((this.vs ? this.left : this.time || 0) * 10), r(this.count * 10), this.winner,
      this.players.map(p => [p.id, r(p.x), r(p.y), r(p.vx), r(p.vy), r(p.ang * 100), Math.ceil(p.hp), p.wp, p.am, p.kos, (p.ground ? 1 : 0) | (p.face > 0 ? 2 : 0) | (p.inv > 0 ? 4 : 0) | (p.dead ? 8 : 0) | (p.dashT > 0 ? 16 : 0) | (p.input.fire ? 32 : 0) | (p.slide ? 64 : 0), p.tp, r(p.tx), r(p.ty), p.ks, p.kx, p.ky, r(clamp(p.resp, 0, 99) * 10)]),
      this.foes.filter(near).slice(0, 26).map(f => [f.id, f.k, r(f.x), r(f.y), r(f.vx), f.dir, r(f.hp / f.max * 100), (f.hurt > 0 ? 1 : 0) | (f.burn > 0 ? 2 : 0) | (f.up ? 4 : 0), r(f.wind * 10), f.st]),
      this.shots.map(s => [s.id, s.k, r(s.x), r(s.y), r(Math.atan2(s.vy, s.vx) * 100), s.by]), off, this.items.filter(i => i.loot && i.on).slice(-14).map(i => [i.k, i.x, i.y]),
      [this.lives, this.key, this.matches, this.lit, LV.open ? 1 : 0, this.kills, r(this.gateT * 10), this.wave, this.key === -1 ? r(LV.key.x) : 0, this.key === -1 ? r(LV.key.y) : 0], LV.crates.map(i => LV.broken[i]).join(''), this.vs ? this.items.filter(i => i.g).map(i => i.k - 10).join('') : '',
      this.ev.filter(e => this.t - e[6] < .5).slice(-22).map(e => e.slice(0, 6))];
  }
}
function unpack(s) {
  const st = s[10], guns = s[12]; let g = 0;
  return {
    t: s[0] / 1000, phase: s[1], left: s[2] / 10, time: s[2] / 10, count: s[3] / 10, winner: s[4], vs: !!LV.L.vs,
    players: s[5].map(p => ({ id: p[0], x: p[1], y: p[2], vx: p[3], vy: p[4], ang: p[5] / 100, hp: p[6], wp: p[7], am: p[8], kos: p[9], ground: !!(p[10] & 1), face: p[10] & 2 ? 1 : -1, inv: p[10] & 4, dead: !!(p[10] & 8), dash: !!(p[10] & 16), fire: !!(p[10] & 32), slide: !!(p[10] & 64), tp: p[11], tx: p[12], ty: p[13], ks: p[14], kx: p[15], ky: p[16], resp: p[17] / 10 })),
    foes: s[6].map(f => ({ id: f[0], k: f[1], x: f[2], y: f[3], vx: f[4], dir: f[5], hp: f[6], max: 100, hurt: f[7] & 1, burn: f[7] & 2, up: !!(f[7] & 4), wind: f[8] / 10, st: f[9] })),
    shots: s[7].map(b => ({ id: b[0], k: b[1], x: b[2], y: b[3], a: b[4] / 100, by: b[5] })),
    items: LV.items.map((i, n) => ({ ...i, k: i.k === 15 ? 10 + +guns[g++] : i.k, on: !(s[8][n / 30 | 0] >> n % 30 & 1) })).concat(s[9].map(i => ({ k: i[0], x: i[1], y: i[2], on: true }))),
    lives: st[0], key: st[1], matches: st[2], lit: st[3], open: !!st[4], kills: st[5], gateT: st[6] / 10, wave: st[7], keyAt: st[1] === -1 ? { x: st[8], y: st[9] } : null, broken: s[11], ev: s[13],
  };
}
