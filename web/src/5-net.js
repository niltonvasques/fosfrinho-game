/* ---------- Networking ----------
   One phone hosts and runs the match; the others send their own hero and receive snapshots.
   Both transports share one idea: set(key, value) replaces what the other side knows about key.
   - 'rtc'  : WebRTC data channels, introduced by a PeerJS signalling server (default 0.peerjs.com,
              your own with ?signal=192.168.0.10:9000 ),
              or by swapping QR codes with no server at all (see Pair)
   - 'room' : used only when the page runs as a Claude artifact, where browsers block WebRTC */
const Net = {
  kind: window.claude?.use ? 'room' : 'rtc', cb: null, live: null, vals: {}, seq: 1,
  get rate() { return this.kind === 'rtc' ? 1 / 30 : 1 / 20; },
  get delay() { return this.kind === 'rtc' ? .075 : .14; },
  set(k, v) { if (!this.live) return; const m = this.vals[k] = [this.seq++, v]; this.live.set(k, m); },
  close() { const l = this.live; this.live = null; this.cb = null; this.vals = {}; try { l && l.close(); } catch (e) { } },
  host(code, cb) { this.close(); this.cb = cb; return this.kind === 'rtc' ? this.rtc(code, cb, true) : this.room(code, cb); },
  join(code, cb) { this.close(); this.cb = cb; return this.kind === 'rtc' ? this.rtc(code, cb, false) : this.room(code, cb); },
  /* Shared by code and QR connections: who is connected, and passing values both ways */
  open(cb, host, onClose) {
    const mine = () => this.cb === cb, conns = new Set();
    const wire = this.wire = c => {
      const last = {};
      c.on('open', () => { if (!mine()) return c.close(); conns.add(c); for (const k in this.vals) c.send([k, this.vals[k]]); if (!host) cb.open(); });
      c.on('data', d => { if (!mine() || !Array.isArray(d) || typeof d[0] !== 'string' || !Array.isArray(d[1])) return; const [k, [n, v]] = d; if (!(n > (last[k] || 0))) return; last[k] = n; cb.set(c.connectionId, k, v); });
      const end = () => { if (conns.delete(c) && mine()) cb.leave(c.connectionId); }; c.on('close', end); c.on('error', end);
    };
    this.live = { set: (k, m) => { for (const c of conns) if (c.open && !(k === 's' && c.dataChannel && c.dataChannel.bufferedAmount > 40000)) c.send([k, m]); }, close: () => { for (const c of conns) c.close(); onClose && onClose(); } };
    return wire;
  },
  adopt(cb, c) { this.close(); this.cb = cb; this.open(cb, false)(c); },     // guest side of a QR pairing
  async rtc(code, cb, host) {
    const mine = () => this.cb === cb; let peer = null; const wire = this.open(cb, host, () => peer && setTimeout(() => peer.destroy(), 150));
    if (!window.Peer) await new Promise(ok => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'; s.onload = s.onerror = ok; document.head.append(s); });
    if (!mine()) return; if (!window.Peer) return cb.fail('Could not load the connection library. Check your internet and try again.');
    const sig = new URLSearchParams(location.search).get('signal'), o = { debug: 0 };
    if (sig) { const [h, p] = sig.split(':'); Object.assign(o, { host: h, port: +p || 9000, path: '/', secure: location.protocol === 'https:', config: { iceServers: [] } }); }
    const id = 'fosfrinho-' + code.toLowerCase(), up = () => { opened = true; }; let opened = false; peer = host ? new Peer(id, o) : new Peer(o);
    peer.on('open', () => { if (!mine()) return peer.destroy(); if (host) { opened = true; cb.open(); } else { const c = peer.connect(id, { reliable: false, serialization: 'json' }); c.on('open', up); wire(c); } });
    peer.on('connection', wire);
    peer.on('disconnected', () => { if (mine() && opened) setTimeout(() => { try { mine() && !peer.destroyed && peer.disconnected && peer.reconnect(); } catch (e) { } }, 1500); });
    peer.on('error', e => {
      if (!mine()) return; if (e.type === 'unavailable-id') return cb.fail('taken'); if (opened) return;
      cb.fail(e.type === 'peer-unavailable' ? 'No game found with that code. Check it with the host.' : e.type === 'browser-incompatible' ? 'This browser does not support WebRTC.' : 'Could not reach the matchmaking server. Check your internet and try again.');
    });
    if (!host) setTimeout(() => { if (mine() && !opened) cb.fail('Could not connect. Make sure both phones are on the same Wi-Fi and the host is still in the lobby.'); }, 14000);
    addEventListener('pagehide', () => peer.destroy(), { once: true });
  },
  async room(code, cb) {
    const mine = () => this.cb === cb, no = 'Live rooms are not available in this view. Open the game on claude.ai while signed in, or play with bots.';
    let done = false; setTimeout(() => { if (mine() && !done) { done = true; cb.fail(no); } }, 15000);
    let r; try { const room = await claude.use('room'); if (!room) throw 0; r = await room.join('fos-' + code.toLowerCase()); } catch (e) { if (mine() && !done) { done = true; cb.fail(no); } return; }
    if (!mine() || done) return r.leave(); done = true; const last = {};
    this.live = { set: (k, m) => r.presence({ [k]: m }).catch(() => { }), close: () => r.leave().catch(() => { }) };
    cb.open();
    r.onPeers(ch => {
      if (!mine()) return;
      for (const p of [...ch.joined, ...ch.updated]) if (!p.sameTab) { const l = last[p.peer] ||= {}; for (const k in p.presence) { const m = p.presence[k]; if (Array.isArray(m) && m[0] !== l[k]) { l[k] = m[0]; cb.set(p.peer, k, m[1]); } } }
      for (const p of ch.left) if (!p.sameTab) cb.leave(p.peer);
    }, () => mine() && cb.fail('The room closed.'));
  },
};
