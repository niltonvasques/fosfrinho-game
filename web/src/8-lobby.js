/* ---------- Screens, hosting, joining and QR pairing ---------- */
const panels = ['menu', 'levels', 'join', 'lobby', 'over', 'help', 'pause', 'pair', 'reply', 'scan'];
function show(id) { if (id !== 'scan') Scan.close(); for (const p of panels) $(p).hidden = p !== id; $('hud').hidden = G.mode === 'menu'; if (id === 'menu' && Net.kind === 'room') $('how').textContent = 'Friends join with a code while signed in to Claude.'; if (id === 'levels') cards($('cards'), true); }
function portrait(c, k) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.scale(c.width / 62, c.width / 62); g.translate(29, 84); g.scale(1.22, 1.22); drawHero(g, k, { t: 1.3, ground: true }); }
function pickers() { $('heroes').innerHTML = ''; HEROES.forEach((n, i) => { const b = document.createElement('button'), c = canvas(150, 150), s = document.createElement('span'); b.type = 'button'; b.setAttribute('aria-pressed', i === me.hero); s.textContent = n; b.style.setProperty('--c', TEAM[i]); portrait(c, i); b.append(c, s); b.onclick = () => { me.hero = i; store.set('hero', i); Snd.play('ui'); pickers(); }; $('heroes').append(b); }); }
function cards(box, solo) {
  const done = store.get('stars', {}); box.innerHTML = ''; LEVELS.forEach((L, i) => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'), st = document.createElement('i'); b.type = 'button'; b.style.setProperty('--e', THEME[L.theme].edge[0]); n.textContent = L.vs ? 'Versus' : `${i + 1}. ${L.name}`; s.textContent = L.vs ? (solo ? 'You against three bots' : 'First to 10 snuffs') : L.tip; if (!L.vs) for (let q = 0; q < 3; q++) { const c = canvas(30, 44), g = c.getContext('2d'); g.scale(1.7, 1.7); g.globalAlpha = q < (done[i] || 0) ? 1 : .22; flame(g, 9, 23, 5.5, 20, q < (done[i] || 0) ? FLAMES[0] : ['#8b7ba8', '#8b7ba8', '#8b7ba8'], q); st.append(c); } b.append(n, s, st); if (!solo) { b.setAttribute('aria-pressed', i === G.level); b.disabled = !G.isHost; } b.onclick = () => { G.level = i; store.set('level', i); Snd.start(); Snd.play('ui'); if (solo) { G.net = false; startMatch(); } else { drawLobby(); Net.set('h', lobbyState('lobby')); } }; box.append(b); });
}
let pills = [], pillKey = '';
function hud(V) {
  if (G.mode === 'menu') return; const key = V.players.map(p => p.id + ':' + heroOf(p.id)).join() + V.vs; $('pills').hidden = V.players.length < 2;
  if (key !== pillKey) { pillKey = key; $('pills').innerHTML = ''; pills = V.players.map(p => { const d = document.createElement('div'), c = canvas(84, 84), n = document.createElement('b'); d.style.setProperty('--c', colOf(p.id)); d.className = p.id === G.me ? 'mine' : ''; portrait(c, heroOf(p.id)); d.append(c, n); $('pills').append(d); return { d, n, v: '' }; }); }
  V.players.forEach((p, i) => { const q = pills[i], v = p.kos + '/' + Math.round(p.hp) + p.dead; if (q && q.v !== v) { q.v = v; q.n.textContent = p.kos; q.d.style.setProperty('--f', clamp(p.hp, 0, 100) + '%'); q.d.classList.toggle('out', !!p.dead); } });
  const s = V.vs ? Math.ceil(V.left) : Math.floor(V.time || 0), l = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if ($('time').textContent !== l) { $('time').textContent = l; $('time').classList.toggle('late', V.vs && s <= 20); }
  if (V.phase >= 3) { if (!G.overT) G.overT = clock; if (clock - G.overT > 2.4 && $('over').hidden && !G.paused) results(V); } else { G.overT = 0; if (!$('over').hidden) show(null); }
}
function results(V) {
  const list = [...V.players].sort((a, b) => b.kos - a.kos), lost = V.phase === 4, host = G.mode !== 'guest', last = LV.n >= VS - 1; $('ranks').innerHTML = ''; $('stats').hidden = V.vs || lost; let stars = 0;
  if (V.vs) $('overTitle').textContent = V.winner === G.me ? 'You burn brightest!' : `${nameOf(V.winner)} burns brightest`; else if (lost) $('overTitle').textContent = 'Game Over'; else { const tot = LV.items.filter(i => i.k === 1).length; stars = 1 + (V.matches >= tot * .8 ? 1 : 0) + (V.lives >= 2 + V.players.length ? 1 : 0); $('overTitle').textContent = last ? 'The night is over!' : `${LV.L.name}, cleared`; $('stats').textContent = `${$('time').textContent} on the clock, ${V.kills} zombies down, ${V.matches} of ${tot} matches found.`; const d = store.get('stars', {}); d[LV.n] = Math.max(d[LV.n] || 0, stars); store.set('stars', d); }
  $('flames').innerHTML = ''; $('flames').hidden = !stars; for (let q = 0; q < 3 && stars; q++) { const c = canvas(92, 116), g = c.getContext('2d'); g.scale(2, 2); g.globalAlpha = q < stars ? 1 : .22; flame(g, 23, 50, 13, 44, q < stars ? FLAMES[0] : ['#8b7ba8', '#8b7ba8', '#8b7ba8'], q); $('flames').append(c); }
  list.forEach((p, i) => { const li = document.createElement('li'), c = canvas(112, 112), n = document.createElement('b'), s = document.createElement('span'); portrait(c, heroOf(p.id)); n.textContent = nameOf(p.id) + (p.id === G.me ? ' (you)' : ''); s.textContent = V.vs ? `${p.kos} snuffed` : `${p.kos} zombies`; li.style.setProperty('--c', colOf(p.id)); li.append(c, n, s); if (!i) li.className = 'first'; $('ranks').append(li); });
  $('next').hidden = !host || V.vs || lost || last; $('again').hidden = !host; $('again').textContent = lost ? 'Restart' : V.vs ? 'Play again' : 'Replay'; $('again').className = $('next').hidden ? 'go' : ''; $('toLobby').hidden = !host || !G.net; $('toLevels').hidden = G.net; $('waitHost').hidden = host; show('over');
}
function reset() { G.lastEv = 0; G.snaps = []; G.off = null; G.body = null; G.overT = 0; G.paused = false; G.sendT = 0; ban = null; red = 0; parts.length = pops.length = gibs.length = flash.length = 0; rays.clear(); GEN++; worldKey = ''; pillKey = ''; for (const k in RS) delete RS[k]; for (const k in touch) touch[k] = null; $('feed').innerHTML = ''; }
function attract() { reset(); G.mode = 'menu'; G.me = -2; G.slots = []; for (let i = 0; i < 4; i++) G.slots.push({ ...botSlot(G.slots), hero: i }); G.m = new Match(G.slots, VS, true); G.lastEv = G.m.evId; }
function leave(msg) { Pair.stop(); clearTimeout(G.pairT); Net.close(); G.net = false; attract(); show('menu'); $('note').textContent = msg || ''; wake(false); }
let lock = null; async function wake(on) { try { if (on) lock = await navigator.wakeLock.request('screen'); else { lock?.release(); lock = null; } } catch (e) { } }
function pause(on) { if (!$('over').hidden) return; G.paused = on; $('pauseNote').textContent = G.net ? 'The match keeps going while this is open.' : 'The zombies are holding still. For now.'; show(on ? 'pause' : null); }

/* ----- hosting ----- */
const lobbyState = st => ({ st, id: G.id, lv: G.level, bots: G.bots, slots: G.slots.map(s => s && { n: s.name, c: s.hero, b: s.bot ? 1 : 0, u: s.uid }) });
function startMatch() {
  const vs = !!LEVELS[G.level].vs; if (!G.net) { G.slots = [{ ...me }, null, null, null]; if (vs) for (let i = 1; i < 4; i++) G.slots[i] = botSlot(G.slots); } else for (let i = 0; i < 4; i++) { if (G.slots[i]?.bot && (!vs || !G.bots)) G.slots[i] = null; if (!G.slots[i] && vs && G.bots) G.slots[i] = botSlot(G.slots); }
  reset(); G.mode = 'host'; G.me = 0; G.id++; for (const s of G.slots) if (s) s.heard = prev; G.m = new Match(G.slots.map(s => s && { ...s, remote: !!s.peer }), G.level); const p = G.m.players[0]; cam.x = p.x - vw / S / 2; cam.y = p.y - vh / S / 2; if (G.net) Net.set('h', lobbyState('play')); wake(true); show(null);
}
function dropPlayer(i) { const m = G.m, p = m.players.find(p => p.id === i); if (!p) return; if (m.vs) { p.remote = false; p.bot = true; p.input = idle(); } else m.players = m.players.filter(q => q !== p); pillKey = ''; }
function backToLobby() { Pair.stop(); clearTimeout(G.pairT); show('lobby'); }
function openLobby() { attract(); G.slots = G.lobby; drawLobby(); show('lobby'); Net.set('h', lobbyState('lobby')); }
function hostGame(tries = 0) {
  G.code = Array.from({ length: 4 }, () => pick([...'ABCDEFGHJKLMNPQRSTUVWXYZ'])).join(''); G.net = true; G.isHost = true; G.lobby = [{ ...me }, null, null, null]; G.slots = G.lobby; $('code').textContent = '····'; $('codeLabel').textContent = 'Game code'; $('lobbyNote').textContent = 'Opening your game…'; drawLobby(); show('lobby');
  Net.host(G.code, {
    open() { $('code').textContent = G.code; $('lobbyNote').textContent = ''; Net.set('h', lobbyState('lobby')); invite(); },
    fail(m) { if (m === 'taken' && tries < 4) return hostGame(tries + 1); $('code').textContent = 'QR'; $('codeLabel').textContent = 'No internet? Use'; $('lobbyNote').textContent = Net.kind === 'rtc' ? 'No game code right now, but friends can still join with QR pairing.' : m; },
    set(peer, k, v) {
      if (k === 'c' && v && typeof v.u === 'string') {
        let i = G.slots.findIndex(s => s && s.uid === v.u); if (i < 0) i = G.slots.findIndex(s => !s); if (i < 0) i = G.slots.findIndex(s => s && s.bot); if (i <= 0) return; G.slots[i] = null;
        const s = G.slots[i] = { uid: v.u.slice(0, 12), name: cleanName(v.n), hero: freeHero(G.slots, clamp(v.c | 0, 0, 3)), peer, heard: prev };
        if (G.mode === 'host') { const old = G.m.players.find(p => p.id === i), p = old || G.m.addPlayer(i, { ...s, remote: true }); Object.assign(p, { name: s.name, hero: s.hero, bot: false, remote: true, fresh: true, rx: undefined, input: idle() }); if (old) { p.tp++; p.tx = p.x; p.ty = p.y; } pillKey = ''; feed(`${s.name} joined`, TEAM[s.hero]); } else { drawLobby(); Snd.play('item', .7); if (peer.startsWith('qr-')) { Pair.keep(); clearTimeout(G.pairT); show('lobby'); $('lobbyNote').textContent = `${s.name} is in!`; } } Net.set('h', lobbyState(G.mode === 'host' ? 'play' : 'lobby'));
      }
      if (k === 'i' && G.mode === 'host' && Array.isArray(v) && v.length >= 8 && v.every(Number.isFinite)) {
        const s = G.slots.findIndex(s => s && s.peer === peer); if (s < 1) return; G.slots[s].heard = prev; const p = G.m.players.find(p => p.id === s) || Object.assign(G.m.addPlayer(s, { ...G.slots[s], remote: true }), { fresh: true });
        if (!p.remote) { p.remote = true; p.bot = false; p.tp++; p.tx = p.x; p.ty = p.y; p.rx = undefined; p.fresh = true; } p.ack = v[6]; if (p.fresh) { p.fresh = false; p.seenHaz = v[7]; } p.haz = v[7]; p.input = { ...idle(), fire: !!(v[5] & 1), ang: v[4] / 100 }; p.rdash = !!(v[5] & 8);
        if (p.ack === p.tp && !p.dead) { p.rx = clamp(v[0], 0, LV.W); p.ry = clamp(v[1], -400, LV.H + 100); p.vx = clamp(v[2], -1500, 1500); p.vy = clamp(v[3], -1500, 1500); p.ground = !!(v[5] & 2); p.face = v[5] & 4 ? 1 : -1; p.slide = !!(v[5] & 16); }
      }
    },
    leave(peer) { const i = G.slots.findIndex(s => s && s.peer === peer); if (i < 1) return; const n = G.slots[i].name; if (G.mode === 'host') { dropPlayer(i); G.slots[i] = G.m.vs ? { ...G.slots[i], bot: true, peer: null, uid: '' } : null; feed(`${n} left`); Net.set('h', lobbyState('play')); } else { G.slots[i] = null; drawLobby(); Net.set('h', lobbyState('lobby')); } },
  }); Net.set('h', lobbyState('lobby'));            // ready for QR friends even if matchmaking never answers
}
function invite() {
  const web = /^https?:$/.test(location.protocol) && Net.kind === 'rtc', url = web ? location.href.split('#')[0] + '#' + G.code : ''; $('qr').innerHTML = ''; $('invite').hidden = !url; if (url && window.qrcode) drawQR(url, $('qr'), 300);
  $('invite').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'Fosfrinho', text: `Join my game, code ${G.code}`, url }); else if (navigator.clipboard) { await navigator.clipboard.writeText(url); $('lobbyNote').textContent = 'Link copied.'; } else $('lobbyNote').textContent = 'Friends can open ' + url; } catch (e) { } };
}
function drawLobby() {
  const host = G.isHost, vs = !!LEVELS[G.level].vs; $('slots').innerHTML = ''; for (let i = 0; i < 4; i++) { const s = G.slots[i], li = document.createElement('li'), n = document.createElement('span'); li.style.setProperty('--c', s ? TEAM[s.hero] : '#6a34a0'); if (s && !s.bot) { const c = canvas(150, 150); portrait(c, s.hero); n.textContent = s.name + (s.uid === me.uid ? ' (you)' : ''); li.append(c, n); } else { li.className = 'empty'; n.textContent = vs && G.bots ? 'Bot or friend' : 'Open spot'; li.append(n); } $('slots').append(li); }
  cards($('lobbyCards'), false); $('botsRow').hidden = !vs; $('botsOn').checked = G.bots; $('botsOn').disabled = !host; $('start').hidden = !host; $('guestWait').hidden = host; $('pairOpen').hidden = !host || Net.kind !== 'rtc' || G.slots.every(s => s && !s.bot);
}
/* ----- joining ----- */
function joinGame(code) { code = String(code).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (code.length < 4) { $('joinNote').textContent = 'The code is four letters.'; return; } $('joinNote').textContent = 'Looking for the game…'; $('joinGo').disabled = true; enter(cb => Net.join(code, cb), code); }
function enter(connect, code) {
  let from = null, seen = false; const stop = m => { $('joinGo').disabled = false; Net.close(); if (G.net) leave(m); else { show('join'); $('joinNote').textContent = m; } }, wait = setTimeout(() => { if (!seen && Net.live) stop('No game found with that code. Check it with the host.'); }, 16000);
  connect({
    open() { Net.set('c', { u: me.uid, n: me.name, c: me.hero }); }, fail(m) { clearTimeout(wait); stop(m); }, leave(p) { if (p === from) { clearTimeout(wait); stop('The host left the game.'); } },
    set(peer, k, v) {
      if (k === 'h' && v && Array.isArray(v.slots) && (!from || from === peer)) {
        from = peer; seen = true; $('joinGo').disabled = false; const slots = [0, 1, 2, 3].map(i => { const s = v.slots[i]; return s && { name: cleanName(s.n), hero: clamp(s.c | 0, 0, 3), bot: !!s.b, uid: String(s.u) }; }), mine = slots.findIndex(s => s && s.uid === me.uid);
        if (mine < 0) { clearTimeout(G.fullT); G.fullT = setTimeout(() => { if (!G.net) stop('That game is already full.'); }, 5000); return; } clearTimeout(G.fullT); G.net = true; G.isHost = false; G.code = code; G.level = clamp(v.lv | 0, 0, VS); G.bots = !!v.bots;
        if (v.st === 'play') { if (G.mode !== 'guest' || G.id !== v.id) { reset(); loadLevel(G.level); G.mode = 'guest'; G.id = v.id; G.m = null; G.V = null; G.heard = prev; wake(true); show(null); } G.me = mine; G.slots = slots; pillKey = ''; }
        else { if (G.mode === 'guest') attract(); G.slots = slots; $('code').textContent = code; $('codeLabel').textContent = code === 'QR' ? 'Joined by' : 'Game code'; $('lobbyNote').textContent = ''; $('qr').innerHTML = ''; $('invite').hidden = true; drawLobby(); show('lobby'); }
      }
      if (k === 's' && peer === from && G.mode === 'guest' && Array.isArray(v)) { let V; try { V = unpack(v); } catch (e) { return; } G.heard = prev; const now = performance.now() / 1000; if (G.snaps.length && V.t < G.snaps[G.snaps.length - 1].v.t) { if (V.t < 5) { G.snaps = []; G.lastEv = 0; G.off = null; } else return; } const o = now - V.t; G.off = G.off === null || o < G.off || o - G.off > 1 ? o : lerp(G.off, o, .01); G.snaps.push({ v: V }); if (G.snaps.length > 30) G.snaps.shift(); }
    },
  });
}
/* ----- QR pairing screens ----- */
const pageUrl = () => /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : '';
async function pairHost() {
  $('pairQR').innerHTML = ''; $('pairNote').textContent = 'Making a code…'; $('pairScan').disabled = true; show('pair');
  try { const t = await Pair.offer(c => Net.wire(c)); if (!t) return; drawQR(pageUrl() ? pageUrl() + '#o=' + t : 'FSO:' + t, $('pairQR')); $('pairNote').textContent = ''; $('pairScan').disabled = false; } catch (e) { $('pairNote').textContent = e.message === 'no address' ? 'Connect this phone to Wi-Fi or turn on its hotspot, then try again.' : 'This browser could not make a pairing code.'; }
}
function pairScan() {
  show('scan'); G.scanBack = () => show('pair'); let busy = false;
  Scan.open("Scan your friend's reply", async text => {
    const r = readQR(text); if (!r || !r.reply) { $('scanNote').textContent = r ? "That's an invite. Scan the reply on your friend's phone." : 'That QR code is not from this game.'; return; } if (busy) return; busy = true;
    let s; try { s = await Pair.accept(r.reply); } catch (e) { s = 'bad'; } if (s !== 'ok') { busy = false; $('scanNote').textContent = s === 'old' ? 'That reply belongs to an earlier code. Go back and have your friend scan the current one.' : 'That code could not be read. Try again.'; return; }
    buzz(40); show('pair'); $('pairNote').textContent = 'Connecting…'; $('pairScan').disabled = true; clearTimeout(G.pairT); G.pairT = setTimeout(() => { if (!$('pair').hidden) pairHost().then(() => $('pairNote').textContent = "Couldn't connect. Check that both phones are on the same Wi-Fi, then have your friend scan this new code with Join a game inside the game."); }, 16000);
  });
}
function guestScan() { show('scan'); G.scanBack = () => show('join'); let done = false; Scan.open("Scan the host's QR code", text => { const r = readQR(text); if (done) return; if (!r || r.reply) { $('scanNote').textContent = r ? "That's a reply. Scan the code on the host's phone." : 'That QR code is not from this game.'; return; } done = true; buzz(40); if (r.code) { show('join'); $('codeIn').value = r.code.toUpperCase(); joinGame(r.code); } else pairGuest(r.offer); }); }
async function pairGuest(offer) {
  if (G.mode !== 'menu') return; clearInterval(Scan.timer); Scan.cb = null;      // the camera stays on until the reply is ready: it lets the browser share this phone's real address
  try { const t = await Pair.answer(offer, c => { c.on('open', () => Pair.keep()); enter(cb => Net.adopt(cb, c), 'QR'); }); if (!t) return; drawQR('FSA:' + t, $('replyQR')); show('reply'); } catch (e) { show('join'); $('joinNote').textContent = e.message === 'no address' ? "Connect this phone to the host's Wi-Fi or hotspot, then scan again." : 'That pairing code could not be used. Ask the host for a new one.'; }
}

/* ----- wire up the buttons ----- */
function logo() { const c = $('logo'), g = c.getContext('2d'), k = c.width / 460; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 460, 150); g.font = `400 92px ${FONT}`; const word = 'Fosfr\u0131nho', w = g.measureText(word).width, z = Math.min(1, 420 / w); g.translate(230, 122); g.scale(z, z); g.textAlign = 'left'; g.lineJoin = 'round'; const x = -w / 2, ix = x + g.measureText('Fosfr').width + g.measureText('\u0131').width / 2; g.strokeStyle = INK; g.lineWidth = 20; g.strokeText(word, x, 5); g.strokeStyle = '#c9651b'; g.lineWidth = 9; g.strokeText(word, x, 5); g.fillStyle = grad(g, -66, 4, '#fff0a0', '#ffc629', '#ff9a2b'); g.fillText(word, x, 0); flame(g, ix, -52, 13, 58, [INK, INK, INK], clock, 3); flame(g, ix, -54, 10, 48, FLAMES[0], clock, 3); if (!$('menu').hidden) setTimeout(logo, 60); else setTimeout(logo, 400); }
$('name').value = me.name; $('name').oninput = e => { me.name = cleanName(e.target.value); store.set('name', me.name); }; const on = (id, f) => $(id).addEventListener('click', () => { Snd.start(); Snd.play('ui'); f(); });
on('solo', () => show('levels')); on('levelsBack', () => show('menu')); on('host', () => { $('note').textContent = ''; hostGame(); }); on('joinOpen', () => { $('joinNote').textContent = ''; show('join'); if (!touchy) $('codeIn').focus(); });
on('pairOpen', pairHost); on('pairBack', backToLobby); on('pairScan', pairScan); on('scanOpen', guestScan); on('scanBack', () => G.scanBack()); on('replyBack', () => { Pair.stop(); Net.close(); show('join'); }); $('photo').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) Scan.photo(f); };
on('joinBack', () => { Net.close(); $('joinGo').disabled = false; show('menu'); }); $('joinForm').onsubmit = e => { e.preventDefault(); Snd.start(); $('codeIn').blur(); joinGame($('codeIn').value); };
on('start', () => { G.lobby = G.slots; startMatch(); }); on('lobbyBack', () => leave()); on('again', () => startMatch()); on('next', () => { G.level = Math.min(VS - 1, G.level + 1); store.set('level', G.level); startMatch(); }); on('toLobby', () => { G.lobby = G.slots.map(s => s && !s.bot ? s : null); openLobby(); }); on('toLevels', () => { leave(); show('levels'); }); on('overBack', () => leave());
on('helpOpen', () => show('help')); on('helpBack', () => show('menu')); on('pauseBtn', () => pause(true)); on('resume', () => pause(false)); on('retry', () => startMatch()); on('quit', () => leave()); $('full').hidden = !document.fullscreenEnabled; on('full', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); });
new MutationObserver(() => $('retry').hidden = G.mode !== 'host').observe($('pause'), { attributes: true, attributeFilter: ['hidden'] });
for (const b of document.querySelectorAll('.mute')) b.onclick = () => { Snd.start(); store.set('sound', Snd.toggle()); sayMute(); }; const sayMute = () => { for (const b of document.querySelectorAll('.mute')) b.textContent = Snd.on ? 'Sound on' : 'Sound off'; }; $('botsOn').onchange = e => { G.bots = e.target.checked; drawLobby(); Net.set('h', lobbyState('lobby')); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'host' && !G.net && G.m.phase < 3) pause(true); Snd.ctx?.suspend?.().catch(() => { }); } else { Snd.ctx?.resume?.().catch(() => { }); if (G.mode !== 'menu') wake(true); } });
{ const row = (k, n, d, f) => { const li = document.createElement('li'), c = canvas(104, 104), g = c.getContext('2d'), p = document.createElement('p'), b = document.createElement('b'); g.scale(1.6, 1.6); g.translate(32, 33); f(g); b.textContent = n; p.append(b, d); li.append(c, p); return li; }; $('arms').append(...[[11, 'Close range, big push'], [12, 'Fast and light'], [13, 'Explodes, and breaks crates'], [14, 'Short range, sets zombies alight'], [2, 'Heals two of your five hearts'], [3, 'One more life for the team'], [4, 'Refills your gun, or finds you one']].map(([k, d]) => row(k, itemName(k), d, g => drawItem(g, k, 0)))); $('foes').append(...[[0, 'Slow until it sees you'], [1, 'Sprints and jumps'], [2, 'Throws skulls in an arc'], [3, 'Blows up. Keep away, or use it'], [4, 'Sleeps on the ceiling'], [5, 'Waits in The Swarm']].map(([k, d]) => row(k, FOES[k].n, d, g => { const f = { k, id: 1, dir: 1, vx: 40, wind: 1.4, st: 0, hp: 1, max: 1, up: true, see: true }; if (k === 4) { g.translate(0, 10); drawBat(g, f, .05); } else { g.translate(-5, 26); const z = k === 5 ? .29 : .86; g.scale(z, z); drawZombie(g, f, 1); } }))); }
Snd.on = store.get('sound', true); sayMute(); pickers(); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); }); resize(); attract(); show('menu'); logo(); document.fonts?.ready.then(() => worldKey = '');
function openedFromLink() { if (Net.kind !== 'rtc' || G.net) return; const r = readQR('#' + location.hash.slice(1)); if (!r) return; if (r.code) { $('codeIn').value = r.code.toUpperCase(); show('join'); } else { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } pairGuest(r.offer); } }
openedFromLink(); addEventListener('hashchange', openedFromLink); $('scanOpen').hidden = Net.kind !== 'rtc'; if (Net.kind === 'rtc' && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker?.register('sw.js').catch(() => { });   // keeps a copy for playing offline
requestAnimationFrame(frame);
