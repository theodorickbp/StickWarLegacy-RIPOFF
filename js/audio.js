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

  playBrassNote(freq, startOffset, duration, volume = 0.09, endFreq = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 0.5, now); // warm sub-octave brass body
    if (endFreq !== null) {
      osc1.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      osc2.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq * 0.5), now + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3.8, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 2.1, now + duration);
    filter.Q.value = 2.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.035);
    gain.gain.setValueAtTime(volume * 0.85, now + Math.max(0.05, duration - 0.08));
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.02);
    osc2.stop(now + duration + 0.02);
  }

  speakCommand(text, pitch = 0.85, rate = 1.1) {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = 0.65;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      // Non-blocking fallback when speech synthesis is unavailable
    }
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

  // Authentic Stick War: Legacy Stance Command Sounds (Attack / Defend / Garrison-Retreat)
  horn(stance) {
    if (stance === 'attack') {
      // Rising 3-note battle charge war horn + drum thump + command call
      this.playTone(90, 0.18, 'sine', 0.12, 42);
      this.playBrassNote(261.6, 0.0, 0.15, 0.09);   // C4
      this.playBrassNote(329.6, 0.14, 0.15, 0.10);  // E4
      this.playBrassNote(392.0, 0.28, 0.42, 0.11, 415); // G4 battle swell
      this.speakCommand('Attack!', 0.78, 1.15);
    } else if (stance === 'defend') {
      // Steady shield-wall formation horn + metallic shield clank + command call
      this.playNoise(0.11, 0.09, 2600);
      this.playTone(540, 0.09, 'square', 0.045, 340);
      this.playBrassNote(293.7, 0.03, 0.20, 0.09);  // D4
      this.playBrassNote(293.7, 0.24, 0.32, 0.09);  // D4 steady hold
      this.speakCommand('Defend!', 0.82, 1.05);
    } else {
      // Classic descending retreat / garrison bugle call + command call
      this.playBrassNote(392.0, 0.0, 0.14, 0.085);  // G4
      this.playBrassNote(329.6, 0.14, 0.14, 0.085); // E4
      this.playBrassNote(261.6, 0.28, 0.34, 0.085, 220); // C4 -> fall
      this.speakCommand('Retreat!', 0.85, 1.1);
    }
  }

  reinforcements() {
    this.playBrassNote(220, 0.0, 0.22, 0.10);
    this.playBrassNote(330, 0.20, 0.22, 0.10);
    this.playBrassNote(440, 0.40, 0.50, 0.11);
  }

  spell() {
    this.playTone(520, 0.15, 'sine', 0.08, 920);
    setTimeout(() => this.playTone(740, 0.25, 'triangle', 0.07, 1180), 110);
  }

  victory() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, i) => {
      setTimeout(() => this.playBrassNote(n, 0, 0.32, 0.09), i * 130);
    });
  }

  defeat() {
    const notes = [330, 294, 247, 196];
    notes.forEach((n, i) => {
      setTimeout(() => this.playBrassNote(n, 0, 0.34, 0.07, n * 0.92), i * 160);
    });
  }
}

const SFX = new SoundFX();
