class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = 'triangle', volume = 0.08, endFreq = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration, volume = 0.08, filterFreq = 1200) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  sword() {
    this.playNoise(0.09, 0.06, 2200);
    this.playTone(420, 0.07, 'sawtooth', 0.04, 180);
  }

  bow() {
    this.playTone(320, 0.09, 'triangle', 0.06, 120);
  }

  hit() {
    this.playNoise(0.06, 0.05, 800);
  }

  mine() {
    this.playTone(760 + Math.random() * 140, 0.06, 'sine', 0.035, 520);
  }

  gold() {
    this.playTone(880, 0.08, 'sine', 0.05, 1320);
  }

  magic() {
    this.playTone(260, 0.35, 'sawtooth', 0.07, 680);
    this.playNoise(0.25, 0.07, 900);
  }

  giantSmash() {
    this.playTone(95, 0.3, 'sine', 0.14, 35);
    this.playNoise(0.22, 0.1, 320);
  }

  horn(stance) {
    if (stance === 'attack') {
      this.playTone(220, 0.18, 'sawtooth', 0.07, 220);
      setTimeout(() => this.playTone(330, 0.32, 'sawtooth', 0.08, 330), 150);
    } else if (stance === 'defend') {
      this.playTone(260, 0.25, 'triangle', 0.07, 260);
    } else {
      this.playTone(310, 0.16, 'triangle', 0.06, 200);
    }
  }

  spell() {
    this.playTone(520, 0.15, 'sine', 0.08, 920);
    setTimeout(() => this.playTone(740, 0.25, 'triangle', 0.07, 1180), 110);
  }

  victory() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.28, 'triangle', 0.09, n), i * 130);
    });
  }

  defeat() {
    const notes = [330, 294, 247, 196];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.32, 'sawtooth', 0.06, n * 0.92), i * 160);
    });
  }
}

const SFX = new SoundFX();
