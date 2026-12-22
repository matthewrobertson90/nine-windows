// All sound is synthesised, so there are no audio files. Each awake window adds one voice to the choir.
const SCALE = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440, 523.25];  // D minor pentatonic, one step per card number
const CHOIR = [73.42, 110, 146.83, 174.61, 220, 261.63, 293.66, 329.63, 440];
export class Sound {
  constructor() { this.music = .7; this.fx = .9; this.voices = []; }
  start() {
    if (this.c) { if (this.c.state === 'suspended' && !document.hidden) this.c.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(c.destination);
    this.mus = c.createGain(); this.sfx = c.createGain(); this.wet = c.createConvolver(); const wg = c.createGain(); wg.gain.value = .5; this.wet.connect(wg); wg.connect(comp);
    const L = Math.floor(c.sampleRate * 3.8), ir = c.createBuffer(2, L, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const t = i / L, n = (Math.random() * 2 - 1) * (1 - t) ** 3.2 * (i < 400 ? i / 400 : 1); lp += (n - lp) * (.65 - .55 * t); d[i] = lp; } }
    this.wet.buffer = ir; for (const g of [this.mus, this.sfx]) { g.connect(comp); g.connect(this.wet); }
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = (b + .03 * (Math.random() * 2 - 1)) / 1.03; nd[i] = b * 3.2; }
    // Water lapping under everything
    const w = c.createBufferSource(); w.buffer = nb; w.loop = true; const wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 420; const wv = c.createGain(); wv.gain.value = .10; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .13; lg.gain.value = .05; lfo.connect(lg); lg.connect(wv.gain); lfo.start(); w.connect(wf); wf.connect(wv); wv.connect(this.mus); w.start();
    CHOIR.forEach((f, i) => {
      const g = c.createGain(), lp = c.createBiquadFilter(), pan = c.createStereoPanner(); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = .8; pan.pan.value = (i - 4) / 6;
      for (const d of [-4, 3.5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d + (i % 3); const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = .11 + i * .017; vg.gain.value = 3; v.connect(vg); vg.connect(o.detune); v.start(); o.connect(lp); o.start(); }
      lp.connect(g); g.connect(pan); pan.connect(this.mus); this.voices.push({ g, lp });
    });
    this.setLevels(this.music, this.fx); this.choir(this.want || []); this.wander();
  }
  setLevels(m, f) { this.music = m; this.fx = f; if (this.c) { this.mus.gain.setTargetAtTime(m * .8, this.c.currentTime, .1); this.sfx.gain.setTargetAtTime(f * .8, this.c.currentTime, .05); } }
  choir(list) { this.want = list; if (!this.c) return; const t = this.c.currentTime; this.voices.forEach((v, i) => { const a = list[i]; v.g.gain.setTargetAtTime(a ? (a.mend ? .034 : .02) * (i < 3 ? 1.3 : i > 6 ? .55 : .85) : i === 0 ? .016 : 0, t, 1.6); v.lp.frequency.setTargetAtTime(a?.mend ? 1500 : 420, t, 1.8); }); }
  wander() { clearTimeout(this.wt); this.wt = setTimeout(() => { if (!document.hidden && this.c?.state === 'running' && this.music > 0) { const n = 1 + Math.floor(Math.random() * 7); this.glass(n, .10, this.mus, 1); if (Math.random() < .45) this.glass(n + 2, .07, this.mus, 1, .55); } this.wander(); }, 4500 + Math.random() * 6500); }
  tone(f, t, dur, vol, type = 'sine', out = this.sfx) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05); return o; }
  glass(n = 1, vol = .3, out = this.sfx, oct = 2, delay = 0) { if (!this.c) return; const t = this.c.currentTime + delay, f = SCALE[Math.min(9, Math.max(0, n - 1))] * oct; for (const [r, v, d] of [[1, 1, 1.8], [2.76, .35, .9], [5.4, .16, .45], [8.93, .07, .22]]) this.tone(f * r, t, d, vol * v, 'sine', out); }
  hiss(t, dur, vol, f0, f1, type = 'bandpass') { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = 1.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur + .05); }
  toll(f = 146.83, vol = .3, delay = 0) { const t = this.c.currentTime + delay; for (const [r, v, d] of [[.5, .7, 5], [1, 1, 4], [1.19, .5, 2.6], [1.56, .35, 2], [2, .4, 1.6], [2.74, .22, 1], [4.1, .12, .5]]) this.tone(f * r, t, d, vol * v); }
  play(name, a) {
    if (!this.c || this.c.state !== 'running') return; const t = this.c.currentTime;
    ({
      pick: () => this.glass(a || 5, .10, this.sfx, 4), drop: () => this.tone(180, t, .1, .1, 'triangle'),
      place: () => { this.hiss(t, .09, .5, 2600, 1200); this.glass(a || 5, .32); }, wild: () => [1, 4, 6, 9].forEach((n, i) => this.glass(n, .16, this.sfx, 2, i * .06)),
      deal: () => this.hiss(t, .12, .35, 1800, 3600), no: () => { this.tone(110, t, .18, .2, 'triangle'); this.tone(104, t + .05, .2, .16, 'triangle'); },
      font: () => { this.hiss(t, .5, .8, 700, 260, 'lowpass'); const o = this.tone(520, t, .22, .22); o.frequency.exponentialRampToValueAtTime(1250, t + .14); }, flood: () => { this.hiss(t, 1.8, 2, 260, 1500, 'lowpass'); [9, 6, 4, 1].forEach((n, i) => this.glass(n, .13, this.sfx, 2, i * .1)); },
      bell: () => this.toll(293.66, .22), give: () => { this.glass(3, .16); this.glass(6, .16, this.sfx, 2, .12); },
      full: () => [1, 3, 5, 6, 8].forEach((n, i) => this.glass(n, .2, this.sfx, 2, i * .075)),
      wake: () => { this.hiss(t, 2.2, .9, 200, 3200); this.toll(73.42 * (a ? 1.5 : 1), .3); [1, 4, 6, 9].forEach((n, i) => this.glass(n, .18, this.sfx, 2, .5 + i * .16)); },
      mend: () => { this.hiss(t, .5, .5, 900, 5200); [4, 6, 9].forEach((n, i) => this.glass(n, .24, this.sfx, 2, i * .1)); this.tone(1174.7, t + .3, 2.4, .1); },
      candle: () => { this.hiss(t, .45, 1.1, 300, 2400); this.toll(220, .2, .12); [6, 9].forEach((n, i) => this.glass(n, .22, this.sfx, 2, .3 + i * .2)); },
      bless: () => [6, 8, 9, 10].forEach((n, i) => this.glass(n, .16, this.sfx, 2, i * .09)),
      win: () => { [0, .7, 1.4].forEach((d, i) => this.toll([146.83, 174.61, 220][i], .28, d)); for (let i = 0; i < 16; i++) this.glass(1 + (i * 3) % 10, .15, this.sfx, 2, 1.2 + i * .13); },
      lose: () => { this.toll(73.42, .4); this.toll(69.3, .3, 1.5); this.hiss(t, 3, 1.4, 900, 90, 'lowpass'); }, tap: () => this.tone(660, t, .06, .06, 'triangle'),
    })[name]?.();
  }
}
