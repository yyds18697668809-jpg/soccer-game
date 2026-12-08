// Floodlight Five — synthesised sound.
// One job: every sound the game makes, built from WebAudio oscillators
// and filtered noise — no audio files, no network.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdSrc = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startCrowdBed();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.crowdGain) this.crowdGain.gain.value = muted ? 0 : 0.05;
  }

  // A low crowd bed that never stops: filtered noise, quiet by default,
  // swelled by the match's excitement level.
  startCrowdBed() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 480; filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.muted ? 0 : 0.05;
    src.connect(filter); filter.connect(this.crowdGain); this.crowdGain.connect(ctx.destination);
    src.start();
    this.crowdSrc = src;
  }

  setCrowd(level) {
    if (!this.crowdGain || this.muted) return;
    const target = 0.04 + level * 0.16;
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  thump(freq, dur, gainVal) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), t + dur);
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  kick(power01) { this.thump(150 + power01 * 60, 0.12, 0.25 + power01 * 0.3); }

  // A referee's whistle: two tones, the second longer.
  whistle(long) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (const [at, dur] of [[0, 0.16], [0.22, long ? 0.7 : 0.16]]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(0.07, t + at + 0.02);
      g.gain.setValueAtTime(0.07, t + at + dur - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t + at); osc.stop(t + at + dur + 0.02);
    }
  }

  // The roar: a swell of noise that rises fast and fades slow.
  cheer() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const len = ctx.sampleRate * 2.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 700; filter.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start(t);
  }

  // A short goal jingle: four bright notes up the scale.
  jingle() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.16, t + i * 0.11 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.4);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.45);
    });
  }
}
