// Every sound in SKYFLIP is synthesized here with the Web Audio API: no audio
// files, no samples. Digs and places get pitched noise thuds, the flip is a
// rising/falling sweep, and shards ring as small bell chords.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.ambience = null;
    this.muted = false;
  }

  /** Browsers only allow audio after a gesture; call this from the start click. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.42;
    this.master.connect(this.ctx.destination);

    const length = this.ctx.sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = 0.97 * last + 0.03 * white;
      data[i] = white * 0.7 + last * 2.2;
    }
    this.noise = buffer;
    this.startWind();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.42;
  }

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  tone({ freq = 440, to = null, type = 'sine', gain = 0.2, attack = 0.005, decay = 0.25, delay = 0 }) {
    if (!this.ctx) return;
    const t = this.now() + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + decay);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(env).connect(this.master);
    osc.start(t);
    osc.stop(t + decay + 0.03);
  }

  burst({ gain = 0.3, freq = 900, q = 1.2, decay = 0.16, delay = 0, type = 'bandpass' }) {
    if (!this.ctx) return;
    const t = this.now() + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.5;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.4), t + decay);
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t);
    src.stop(t + decay + 0.02);
  }

  dig(blockId = 1) {
    const base = 520 + ((blockId * 97) % 380);
    this.burst({ gain: 0.32, freq: base, decay: 0.14, q: 0.9 });
    this.tone({ freq: 150 + blockId * 8, to: 70, type: 'triangle', gain: 0.12, decay: 0.1 });
  }

  place(blockId = 1) {
    this.burst({ gain: 0.22, freq: 260 + blockId * 22, decay: 0.08, q: 1.4, type: 'lowpass' });
    this.tone({ freq: 190 + blockId * 10, to: 120, type: 'sine', gain: 0.16, decay: 0.12 });
  }

  jump() {
    this.tone({ freq: 300, to: 460, type: 'triangle', gain: 0.08, decay: 0.1 });
  }

  land() {
    this.burst({ gain: 0.16, freq: 220, decay: 0.1, type: 'lowpass' });
  }

  flip(toUp) {
    const start = toUp ? 170 : 620;
    const end = toUp ? 640 : 170;
    this.tone({ freq: start, to: end, type: 'sawtooth', gain: 0.1, decay: 0.42, attack: 0.02 });
    this.tone({ freq: start * 1.5, to: end * 1.5, type: 'sine', gain: 0.07, decay: 0.38, delay: 0.03 });
    this.burst({ gain: 0.1, freq: toUp ? 400 : 1400, decay: 0.3, q: 0.6 });
  }

  shard(index = 0) {
    const base = 660 * Math.pow(2, index / 12);
    [1, 1.5, 2].forEach((ratio, i) => {
      this.tone({ freq: base * ratio, type: 'sine', gain: 0.12, decay: 0.5, delay: i * 0.07 });
    });
    this.burst({ gain: 0.08, freq: 3600, decay: 0.25, q: 2 });
  }

  hurt() {
    this.tone({ freq: 150, to: 52, type: 'square', gain: 0.18, decay: 0.45 });
    this.burst({ gain: 0.24, freq: 380, decay: 0.3, type: 'lowpass' });
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone({ freq: f, type: 'triangle', gain: 0.13, decay: 0.9, delay: i * 0.13 }));
    notes.forEach((f, i) => this.tone({ freq: f * 2, type: 'sine', gain: 0.05, decay: 0.7, delay: i * 0.13 + 0.02 }));
  }

  lose() {
    [330, 262, 196, 130].forEach((f, i) => this.tone({ freq: f, to: f * 0.94, type: 'sawtooth', gain: 0.09, decay: 0.55, delay: i * 0.16 }));
  }

  click() {
    this.tone({ freq: 720, to: 980, type: 'sine', gain: 0.08, decay: 0.07 });
  }

  /** A low, slowly-breathing wind bed, so the empty sky never feels silent. */
  startWind() {
    if (!this.ctx || this.ambience) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 0.55;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    lfo.start();
    this.ambience = { src, gain, lfo };
  }
}
