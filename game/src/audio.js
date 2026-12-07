// Every sound in Chalkboard Cup is synthesised with WebAudio: no audio
// files, no network, nothing to load. The context only starts on a real
// user gesture, so a headless screenshot run stays silent and safe.
export class SoundBoard {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.crowdGain = null;
    this.muted = false;
  }

  /** Call from a pointer or key gesture; safe to call any number of times. */
  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startCrowdBed();
    } catch {
      this.ctx = null;
    }
  }

  startCrowdBed() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.028;
    src.connect(filter).connect(this.crowdGain).connect(this.master);
    src.start();
  }

  tone(freq, dur, type, vol, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  noise(dur, vol, freq = 1200) {
    if (!this.ctx || this.muted) return;
    try {
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.value = vol;
      src.connect(filter).connect(gain).connect(this.master);
      src.start();
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  whistle() {
    this.tone(2350, 0.16, 'square', 0.12);
    this.tone(2350, 0.3, 'square', 0.12, 0.2);
  }

  kick(power = 0.5) {
    this.noise(0.09, 0.25 + power * 0.3, 300);
    this.tone(150, 0.08, 'sine', 0.3);
  }

  pass() { this.noise(0.06, 0.12, 900); }

  chalk() { this.noise(0.05, 0.07, 2400); }

  cheer() {
    this.noise(1.4, 0.5, 900);
    if (this.crowdGain) this.crowdGain.gain.linearRampToValueAtTime(0.12, this.ctx.currentTime + 0.1);
    if (this.crowdGain) this.crowdGain.gain.linearRampToValueAtTime(0.028, this.ctx.currentTime + 1.6);
    this.tone(523, 0.5, 'triangle', 0.1, 0.05);
    this.tone(659, 0.5, 'triangle', 0.1, 0.15);
    this.tone(784, 0.7, 'triangle', 0.12, 0.25);
  }

  click() { this.tone(660, 0.05, 'square', 0.06); }
}
