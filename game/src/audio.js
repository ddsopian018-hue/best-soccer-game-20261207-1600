// All sound is synthesised with WebAudio: no audio files, no network. Every method
// is a no-op until ensure() has built an AudioContext (first key or pointer press),
// so the screenshot scenes, which never get a gesture, stay silent.
export function createSound() {
  let ctx = null;
  let crowdGain = null;
  let crowdSrc = null;
  let muted = false;
  let excitement = 0.25;

  function ensure() {
    if (ctx !== null) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      // Crowd bed: looped brown noise through a low-pass, its gain following the match.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      }
      crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = buf;
      crowdSrc.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      crowdSrc.connect(filter).connect(crowdGain).connect(ctx.destination);
      crowdSrc.start();
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (ctx === null || muted) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(dur, gain, freq, type = 'bandpass') {
    if (ctx === null || muted) return;
    try {
      const t = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(g).connect(ctx.destination);
      src.start(t);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    ensure,
    setMuted(value) {
      muted = value;
      if (crowdGain && ctx) crowdGain.gain.setTargetAtTime(value ? 0 : 0.05 + excitement * 0.1, ctx.currentTime, 0.3);
    },
    isMuted() {
      return muted;
    },
    /** Crowd excitement 0..1: lifts the bed and swells after a goal. */
    setExcitement(value) {
      excitement = Math.max(0, Math.min(1, value));
      if (crowdGain && ctx && !muted) {
        crowdGain.gain.setTargetAtTime(0.04 + excitement * 0.09, ctx.currentTime, 0.4);
      }
    },
    kick(power) {
      tone(150, 0.09, 'sine', 0.25 + power * 0.35, 55);
      noise(0.06, 0.12 + power * 0.15, 900);
    },
    pass() {
      tone(190, 0.06, 'sine', 0.16, 90);
    },
    tackle() {
      noise(0.12, 0.14, 500);
    },
    pickup() {
      tone(660, 0.08, 'triangle', 0.2);
      tone(990, 0.12, 'triangle', 0.18);
    },
    click() {
      tone(880, 0.05, 'triangle', 0.12);
    },
    bounce() {
      tone(120, 0.05, 'sine', 0.1, 70);
    },
    whistle(blasts) {
      if (ctx === null || muted) return;
      for (let i = 0; i < blasts; i += 1) {
        const start = i * 0.45;
        setTimeout(() => tone(2350, 0.35, 'square', 0.08), start * 1000);
      }
    },
    goalCheer() {
      noise(2.2, 0.5, 1000, 'highpass');
      tone(523, 0.18, 'triangle', 0.2);
      setTimeout(() => tone(659, 0.18, 'triangle', 0.2), 140);
      setTimeout(() => tone(784, 0.35, 'triangle', 0.22), 280);
      if (crowdGain && ctx) {
        crowdGain.gain.setTargetAtTime(0.22, ctx.currentTime, 0.05);
        setTimeout(() => this.setExcitement(0.9), 300);
      }
    },
  };
}
