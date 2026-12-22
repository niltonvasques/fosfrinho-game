/* ---------- QR pairing: two phones swap WebRTC details on screen, with no server at all ----------
   Host shows an offer QR -> guest scans it and shows a reply QR -> host scans that -> connected.
   A full SDP makes a huge QR, so only the parts that vary are packed (about 100 bytes) and the rest is rebuilt. */
const Pair = {
  pc: null, tag: 0,
  stop() { const pc = this.pc; this.pc = null; clearInterval(this.again); if (pc) pc.close(); },
  keep() { this.pc = null; clearInterval(this.again); },          // connected: the game owns the connection now
  pack(sdp, tag) {
    const get = r => (sdp.match(r) || [])[1] || '', out = [1, tag >> 8, tag & 255, get(/a=setup:(\w+)/) === 'passive' ? 1 : 0], text = s => { out.push(s.length); for (const ch of s) out.push(ch.charCodeAt(0)); };
    text(get(/a=ice-ufrag:(\S+)/)); text(get(/a=ice-pwd:(\S+)/)); const fp = get(/a=fingerprint:sha-256 (\S+)/i).split(':').map(h => parseInt(h, 16)); if (fp.length !== 32) throw Error('fingerprint'); out.push(...fp);
    let n = 0;
    for (const m of sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gi)) {
      const port = [m[2] >> 8, m[2] & 255], v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(m[1]), id = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.local$/i.exec(m[1]); if (n > 3) break;
      if (v4) { out.push(4, ...v4.slice(1).map(Number), ...port); n++; } else if (id) { out.push(16, ...id[1].replace(/-/g, '').match(/../g).map(h => parseInt(h, 16)), ...port); n++; }
    }
    if (!n) throw Error('no address'); return btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  unpack(s, offer) {
    const b = Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); let i = 4; const take = n => { if (i + n > b.length) throw Error('short'); return b.slice(i, i += n); }, text = () => { const t = String.fromCharCode(...take(take(1)[0])); if (!/^[\w+/-]{4,}$/.test(t)) throw Error('text'); return t; }, hex = n => n.toString(16).padStart(2, '0');
    if (b[0] !== 1) throw Error('version'); const ufrag = text(), pwd = text(), fp = take(32).map(hex).join(':').toUpperCase(), cands = [];
    while (i < b.length) { const t = take(1)[0]; let ip; if (t === 4) ip = take(4).join('.'); else if (t === 16) ip = take(16).map(hex).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-') + '.local'; else throw Error('address'); const [p, q] = take(2); cands.push(`candidate:${cands.length + 1} 1 udp ${2122260223 - cands.length * 256} ${ip} ${p << 8 | q} typ host`); }
    return { tag: b[1] << 8 | b[2], cands, sdp: ['v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=ice-ufrag:' + ufrag, 'a=ice-pwd:' + pwd, 'a=ice-options:trickle', 'a=fingerprint:sha-256 ' + fp, 'a=setup:' + (offer ? 'actpass' : b[3] ? 'passive' : 'active'), 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n') };
  },
  gathered(pc) { return new Promise(ok => { const t = setTimeout(ok, 3000), f = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; pc.addEventListener('icegatheringstatechange', f); f(); }); },
  /* The scan can take a while, longer than WebRTC keeps trying an address, so offer the addresses again until it connects */
  feed(pc, cands) { const add = () => { if (pc.signalingState !== 'closed') for (const c of cands) pc.addIceCandidate({ candidate: c, sdpMid: '0', sdpMLineIndex: 0 }).catch(() => { }); }; add(); clearInterval(this.again); this.again = setInterval(add, 4000); },
  async offer(onChannel) {
    this.stop(); const pc = this.pc = new RTCPeerConnection({ iceServers: [] }), tag = this.tag = Math.random() * 65536 | 0; onChannel(wrapChannel(pc, pc.createDataChannel('game', { ordered: false })));
    await pc.setLocalDescription(await pc.createOffer()); await this.gathered(pc); if (this.pc !== pc) return null; return this.pack(pc.localDescription.sdp, tag);
  },
  async accept(text) {
    const pc = this.pc, r = this.unpack(text, false); if (!pc || r.tag !== this.tag) return 'old'; if (pc.signalingState !== 'have-local-offer') return 'busy'; await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp }); this.feed(pc, r.cands); return 'ok';
  },
  async answer(text, onChannel) {
    this.stop(); const r = this.unpack(text, true), pc = this.pc = new RTCPeerConnection({ iceServers: [] }); pc.ondatachannel = e => onChannel(wrapChannel(pc, e.channel));
    await pc.setRemoteDescription({ type: 'offer', sdp: r.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await this.gathered(pc); if (this.pc !== pc) return null; this.feed(pc, r.cands); return this.pack(pc.localDescription.sdp, r.tag);
  },
};
/* Gives a plain data channel the same few methods as a PeerJS connection, so Net treats both alike */
function wrapChannel(pc, dc) {
  const on = {}; let opened = false, ended = false; const emit = (e, v) => (on[e] || []).forEach(f => f(v)), open = () => { if (!opened) { opened = true; emit('open'); } }, end = () => { if (!ended) { ended = true; emit('close'); pc.close(); } };
  dc.onopen = open; dc.onclose = end; dc.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch (_) { return; } emit('data', d); }; pc.addEventListener('connectionstatechange', () => { if (opened && pc.connectionState === 'failed') end(); });
  return { connectionId: 'qr-' + Math.random().toString(36).slice(2), dataChannel: dc, get open() { return dc.readyState === 'open'; }, on(e, f) { (on[e] ||= []).push(f); if (e === 'open' && dc.readyState === 'open') setTimeout(open, 0); }, send(m) { try { dc.send(JSON.stringify(m)); } catch (e) { } }, close() { try { dc.close(); } catch (e) { } setTimeout(end, 150); } };
}
function drawQR(text, box, px) {
  const q = qrcode(0, 'L'); q.addData(text); q.make(); const n = q.getModuleCount(), k = Math.max(3, Math.round((px || 700) / (n + 8))), c = canvas((n + 8) * k, (n + 8) * k), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#24122f';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * k, (y + 4) * k, k, k); box.innerHTML = ''; box.append(c);
}
/* Camera scanner, with "take a photo" for pages where the browser blocks live video (plain http, a local file) */
const Scan = {
  cb: null, stream: null, timer: 0,
  async open(title, cb) {
    this.close(); this.cb = cb; $('scanTitle').textContent = title; $('scanNote').textContent = ''; $('cam').hidden = true; if (!navigator.mediaDevices?.getUserMedia) return this.photoOnly(); let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }); } catch (e) { if (this.cb === cb) this.photoOnly(); return; }
    if (this.cb !== cb) return s.getTracks().forEach(t => t.stop()); this.stream = s; const v = $('cam'); v.hidden = false; v.srcObject = s; v.play().catch(() => { }); this.timer = setInterval(() => { if (v.videoWidth) this.look(v, v.videoWidth, v.videoHeight, 640, true); }, 130);
  },
  photoOnly() { $('scanNote').textContent = 'Live camera is blocked here. Take a photo of the QR code instead.'; },
  look(src, w, h, max, crop) {
    const side = Math.min(w, h), cw = crop ? side : w, ch = crop ? side : h, k = Math.min(1, max / Math.max(cw, ch)), c = this.c ||= canvas(1, 1); c.width = Math.round(cw * k); c.height = Math.round(ch * k); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), r = jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' }); if (r && r.data && this.cb) { this.cb(r.data); return true; } return false;
  },
  async photo(file) {
    const url = URL.createObjectURL(file), im = new Image(); im.src = url; try { await im.decode(); if (![1000, 1600, 600].some(m => this.look(im, im.naturalWidth, im.naturalHeight, m, false))) $('scanNote').textContent = 'No QR code found in that photo. Get closer, keep it sharp and try again.'; } catch (e) { $('scanNote').textContent = 'That photo could not be read. Try again.'; } URL.revokeObjectURL(url);
  },
  close() { clearInterval(this.timer); this.cb = null; const s = this.stream; this.stream = null; if (s) s.getTracks().forEach(t => t.stop()); $('cam').srcObject = null; },
};
const readQR = t => { let m; if (m = /(?:#o=|^FSO:)([\w-]{60,400})$/.exec(t)) return { offer: m[1] }; if (m = /^FSA:([\w-]{60,400})$/.exec(t)) return { reply: m[1] }; if (m = /#([A-Za-z]{4})$/.exec(t)) return { code: m[1] }; return null; };
