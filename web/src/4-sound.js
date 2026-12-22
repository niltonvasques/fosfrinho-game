/* ---------- Sound: everything is synthesised, there are no audio files ---------- */
const Snd = {
  ctx: null, on: true, bar: 0, next: 0,
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const a = this.ctx = new AC(); this.out = a.createGain(); this.out.gain.value = this.on ? .8 : 0;
      const l = a.createDynamicsCompressor(); this.out.connect(l); l.connect(a.destination);
      this.fx = a.createGain(); this.fx.gain.value = .5; this.fx.connect(this.out); this.mus = a.createGain(); this.mus.gain.value = .2; this.mus.connect(this.out);
      const d = a.createDelay(1), f = a.createGain(); d.delayTime.value = .31; f.gain.value = .32; this.mus.connect(d); d.connect(f); f.connect(d); f.connect(this.out);
      const n = this.noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate), q = n.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1;
      this.next = a.currentTime + .2; setInterval(() => this.music(), 200);
    } catch (e) { this.ctx = null; }
  },
  toggle() { this.on = !this.on; if (this.out) this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.ctx.currentTime, .05); return this.on; },
  tone(f, d, o = {}) {
    if (!this.ctx) return; const a = this.ctx, t = (o.at || a.currentTime) + (o.wait || 0), s = a.createOscillator(), g = a.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.v || .3, t + (o.a || .006)); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(g); g.connect(o.bus || this.fx); s.start(t); s.stop(t + d + .03);
  },
  noise(d, f, o = {}) {
    if (!this.ctx) return; const a = this.ctx, t = a.currentTime, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noiseBuf; b.type = o.type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = o.q || .8;
    g.gain.setValueAtTime(o.v || .3, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(this.fx); s.start(t, Math.random() * .5, d + .02);
  },
  play(n, v = 1) {
    if (!this.ctx || !this.on || v < .06) return; const T = (f, d, o) => this.tone(f, d, { ...o, v: (o.v || .3) * v }), N = (d, f, o) => this.noise(d, f, { ...o, v: (o.v || .3) * v });
    switch (n) {
      case 'shot0': N(.07, 1900, { v: .32, to: 500 }); T(420, .07, { to: 120, type: 'square', v: .13 }); break;
      case 'shot1': N(.22, 1100, { v: .75, to: 180 }); T(170, .18, { to: 55, type: 'triangle', v: .6 }); N(.05, 2600, { v: .12 }); T(900, .04, { wait: .3, v: .08, type: 'square' }); T(700, .04, { wait: .38, v: .08, type: 'square' }); break;
      case 'shot2': N(.045, rnd(1700, 2300), { v: .26, to: 700 }); T(300, .04, { to: 140, type: 'square', v: .08 }); break;
      case 'shot3': N(.4, 600, { v: .4, to: 2200 }); T(190, .25, { to: 80, v: .5 }); break;
      case 'shot4': N(.09, rnd(700, 1100), { v: .2, type: 'lowpass' }); break;
      case 'shot6': T(300, .22, { to: 520, v: .16, type: 'triangle' }); N(.1, 700, { v: .12 }); break;
      case 'hit': N(.06, 700, { v: .26, to: 260 }); T(170, .07, { to: 80, type: 'square', v: .08 }); break;
      case 'hurt': T(330, .16, { to: 130, type: 'sawtooth', v: .16 }); N(.08, 900, { v: .2 }); break;
      case 'boom': N(.55, 500, { v: .95, to: 60, type: 'lowpass' }); T(110, .4, { to: 34, v: .8 }); break;
      case 'thud': N(.3, 260, { v: .7, to: 60, type: 'lowpass' }); T(80, .3, { to: 34, v: .8 }); break;
      case 'crate': N(.16, 900, { v: .45, to: 300 }); T(210, .08, { to: 90, type: 'square', v: .12 }); break;
      case 'jump': T(230, .12, { to: 430, type: 'triangle', v: .15 }); break;
      case 'jump2': N(.22, 500, { v: .3, to: 1700 }); T(300, .16, { to: 620, type: 'triangle', v: .15 }); break;
      case 'boing': T(150, .34, { to: 680, v: .35 }); break;
      case 'dash': N(.18, 700, { v: .26, to: 2400 }); break;
      case 'land': N(.05, 260, { v: .18, type: 'lowpass' }); break;
      case 'item': N(.05, 2600, { v: .14 }); T(700, .05, { type: 'square', v: .08, wait: .06 }); [440, 660, 880].forEach((f, i) => T(f, .16, { wait: .1 + i * .05, v: .16, type: 'triangle' })); break;
      case 'key': [659, 880, 1109, 1319].forEach((f, i) => T(f, .35, { wait: i * .08, v: .2, type: 'triangle' })); break;
      case 'door': N(.5, 300, { v: .4, to: 900 }); T(98, .5, { to: 60, type: 'sawtooth', v: .2 }); T(660, .3, { wait: .35, v: .2, type: 'triangle' }); break;
      case 'torch': N(.45, 500, { v: .4, to: 1900 }); [330, 494, 659].forEach((f, i) => T(f, .4, { wait: .08 + i * .07, v: .16, type: 'triangle' })); break;
      case 'ko': N(.6, 2400, { v: .4, to: 300 }); [392, 330, 262, 165].forEach((f, i) => T(f, .22, { wait: i * .09, v: .2, type: 'triangle' })); break;
      case 'foe': T(150, .26, { to: 60, type: 'sawtooth', v: .2 }); N(.14, 500, { v: .3, to: 200 }); break;
      case 'groan': T(rnd(85, 120), .7, { to: rnd(60, 80), type: 'sawtooth', v: .11, a: .12 }); break;
      case 'stomp': T(300, .12, { to: 90, type: 'square', v: .14 }); N(.08, 500, { v: .25 }); break;
      case 'tick': T(440, .18, { v: .3, type: 'triangle' }); break;
      case 'go': [440, 880].forEach((f, i) => T(f, .3, { wait: i * .09, v: .28, type: 'square' })); break;
      case 'boss': [73, 69, 55].forEach((f, i) => T(f, .7, { wait: i * .3, v: .45, type: 'sawtooth' })); N(1, 200, { v: .5, type: 'lowpass' }); break;
      case 'win': [440, 554, 659, 880, 1109].forEach((f, i) => T(f, .5, { wait: i * .11, v: .22, type: 'triangle' })); break;
      case 'lose': [330, 311, 294, 220].forEach((f, i) => T(f, .6, { wait: i * .22, v: .22, type: 'triangle' })); break;
      case 'dry': T(900, .03, { type: 'square', v: .1 }); T(600, .03, { wait: .08, type: 'square', v: .1 }); break;
      case 'ui': T(520, .06, { v: .14, type: 'square' }); break;
    }
  },
  match(n, v) { const k = n % 15; this.tone(440 * Math.pow(2, ([0, 3, 5, 7, 10][k % 5] + 12 * (k / 5 | 0)) / 12), .22, { v: .17 * v, type: 'triangle' }); this.noise(.05, 3000, { v: .1 * v }); },
  tense: 0,
  music() {                                    // a stalking bass line in A minor; it leans in when the boss is up
    const a = this.ctx; if (!a || a.state !== 'running') return; if (this.next < a.currentTime - 1) this.next = a.currentTime + .1; const hz = m => 440 * Math.pow(2, (m - 69) / 12), M = this.mus;
    while (this.next < a.currentTime + .7) {
      const b = this.bar % 16, sec = (this.bar >> 4) % 8, root = [33, 33, 36, 31, 33, 33, 29, 28][sec], at = this.next, hot = this.tense, bass = [0, null, 0, 12, null, 0, 7, null, 0, null, 10, 12, null, 7, 3, null][b];
      if (bass !== null) this.tone(hz(root + bass), .22, { at, type: 'sawtooth', v: hot ? .34 : .24, bus: M }); if (b % 8 === 0) this.tone(120, .16, { at, to: 40, v: .9, bus: M }); if (b % 8 === 4) { this.tone(210, .1, { at, to: 120, type: 'triangle', v: .5, bus: M }); this.hat(at, .1, .3); } if (b % 2 === 0 || hot) this.hat(at, .03, b % 4 === 2 ? .2 : .1);
      const sc = [57, 60, 62, 64, 67, 69, 72, 76]; if (sec > 1 && [0, 3, 6, 10, 12].includes(b) && Math.random() < .75) this.tone(hz(pick(sc) + (sec > 5 ? 12 : 0)), .32, { at, type: 'square', v: .09, bus: M }); if (b === 0) for (const m of [24, 27, 31]) this.tone(hz(root + m), 2.6, { at, a: .7, v: .07, type: 'triangle', bus: M }); this.bar++; this.next += hot ? .115 : .138;
    }
  },
  hat(at, d, v) { const a = this.ctx, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.value = 6000; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0001, at + d); s.connect(f); f.connect(g); g.connect(this.mus); s.start(at, Math.random() * .5, d + .02); },
};
