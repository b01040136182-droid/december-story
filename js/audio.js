export class AudioManager {
  constructor(assets) {
    this.assets = assets;
    this.initialized = false;
    this.muted = false;
    this.currentBgmKey = null;
    this.currentBgm = null;
    this.audioCtx = null;
    this.synthTimer = null;
    this.noteIdx = 0;
  }

  initAndPlay(bgmKey = 'bgm_winter') {
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    this.initialized = true;
    this.playBgm(bgmKey);
  }

  playBgm(key) {
    if (!this.initialized) return;
    if (this.currentBgmKey === key) return;

    this.stopBgm();
    this.currentBgmKey = key;

    const fileAudio = this.assets.getAudio(key);
    if (fileAudio) {
      this.currentBgm = fileAudio;
      if (!this.muted) {
        fileAudio.volume = 0.45;
        fileAudio.play().catch(() => {});
      }
      return;
    }

    // Запасной уютный чиптюн-синтезатор (Web Audio API)
    this.startSynthBgm(key);
  }

  stopBgm() {
    if (this.currentBgm) {
      this.currentBgm.pause();
      this.currentBgm.currentTime = 0;
      this.currentBgm = null;
    }
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  startSynthBgm(key) {
    if (!this.audioCtx) return;
    const winterNotes = [523.25, 659.25, 783.99, 659.25, 493.88, 659.25, 783.99, 587.33, 440.0, 523.25, 659.25, 523.25, 392.0, 493.88, 587.33, 493.88];
    const loveNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 523.25];
    const melody = key === 'bgm_love' ? loveNotes : winterNotes;
    const tempoMs = key === 'bgm_love' ? 460 : 520;

    this.noteIdx = 0;
    this.synthTimer = setInterval(() => {
      if (this.muted || !this.audioCtx || this.audioCtx.state !== 'running') return;
      const freq = melody[this.noteIdx % melody.length];
      this.noteIdx++;
      this.playTone(freq, 'triangle', 0.36, 0.045);
    }, tempoMs);
  }

  playTone(freq, type, duration, gainVal) {
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSfx(key) {
    if (!this.initialized || this.muted) return;
    const base = this.assets.getAudio(key);
    if (base) {
      const clone = base.cloneNode();
      clone.volume = 0.65;
      clone.play().catch(() => {});
      return;
    }

    if (!this.audioCtx) return;
    if (key === 'sfx_blip') {
      this.playTone(620 + Math.random() * 80, 'square', 0.04, 0.025);
    } else if (key === 'sfx_msg') {
      this.playTone(880, 'sine', 0.1, 0.08);
      setTimeout(() => this.playTone(1174.66, 'sine', 0.14, 0.08), 80);
    } else if (key === 'sfx_heart') {
      this.playTone(659.25, 'triangle', 0.12, 0.09);
      setTimeout(() => this.playTone(783.99, 'triangle', 0.12, 0.09), 90);
      setTimeout(() => this.playTone(1046.5, 'triangle', 0.25, 0.1), 180);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.currentBgm) {
      if (this.muted) {
        this.currentBgm.pause();
      } else if (this.initialized) {
        this.currentBgm.play().catch(() => {});
      }
    }
    return this.muted;
  }
}
