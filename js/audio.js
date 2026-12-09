export class AudioManager {
  constructor(assets) {
    this.assets = assets;
    this.initialized = false;
    this.muted = false;
    this.currentBgmKey = null;
    this.currentBgm = null;
    this.customAudio = null;
    this.customTrackName = '';
    this.audioCtx = null;
    this.synthTimer = null;
    this.stepIdx = 0;

    this.tracks = [
      {
        id: 'winter_pop',
        label: '1. Зимний вечер (Поп-баллада)',
        tempoMs: 360,
        // Am - F - C - G (уютная минорная поп-прогрессия)
        chords: [
          [220.0, 261.63, 329.63],
          [174.61, 220.0, 261.63],
          [261.63, 329.63, 392.0],
          [196.0, 246.94, 293.66]
        ],
        bass: [110.0, 87.31, 130.81, 98.0],
        melody: [
          659.25, 587.33, 523.25, 0, 523.25, 587.33, 659.25, 783.99,
          659.25, 587.33, 523.25, 440.0, 523.25, 587.33, 493.88, 0
        ]
      },
      {
        id: 'love_ballad',
        label: '2. Мы — пара (Романтика)',
        tempoMs: 340,
        // C - G - Am - F (тёплая лиричная баллада)
        chords: [
          [261.63, 329.63, 392.0],
          [196.0, 246.94, 293.66],
          [220.0, 261.63, 329.63],
          [174.61, 220.0, 261.63]
        ],
        bass: [130.81, 98.0, 110.0, 87.31],
        melody: [
          523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 783.99, 880.0,
          783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 523.25, 0
        ]
      },
      {
        id: 'newyear_vibe',
        label: '3. Новогодний вайб (ТЦ)',
        tempoMs: 290,
        // Dm - Bb - C - Am (бодрый зимний синт-поп)
        chords: [
          [293.66, 349.23, 440.0],
          [233.08, 293.66, 349.23],
          [261.63, 329.63, 392.0],
          [220.0, 261.63, 329.63]
        ],
        bass: [146.83, 116.54, 130.81, 110.0],
        melody: [
          587.33, 659.25, 698.46, 880.0, 783.99, 698.46, 659.25, 587.33,
          523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0
        ]
      },
      {
        id: 'lofi_snow',
        label: '4. Январский снег (Lo-Fi)',
        tempoMs: 420,
        // Fmaj7 - Em7 - Dm7 - Cmaj7
        chords: [
          [174.61, 220.0, 261.63, 329.63],
          [164.81, 196.0, 246.94, 293.66],
          [146.83, 174.61, 220.0, 261.63],
          [130.81, 164.81, 196.0, 246.94]
        ],
        bass: [87.31, 82.41, 73.42, 65.41],
        melody: [
          659.25, 0, 523.25, 587.33, 493.88, 0, 440.0, 392.0,
          440.0, 523.25, 587.33, 0, 659.25, 587.33, 523.25, 0
        ]
      }
    ];
    this.selectedTrackId = 'winter_pop';
  }

  ensureCtx() {
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    this.initialized = true;
  }

  initAndPlay(bgmKey = 'bgm_winter') {
    this.ensureCtx();
    this.playBgm(bgmKey);
  }

  getTracks() {
    return this.tracks;
  }

  getCurrentTrackLabel() {
    if (this.customTrackName) {
      return `MP3: ${this.customTrackName}`;
    }
    const found = this.tracks.find((t) => t.id === this.selectedTrackId);
    return found ? found.label : this.tracks[0].label;
  }

  selectTrack(trackId) {
    this.ensureCtx();
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
      this.customTrackName = '';
    }
    this.selectedTrackId = trackId;
    this.currentBgmKey = trackId;
    this.stopBgm();
    this.startSynthBgm(trackId);
  }

  loadCustomTrack(file) {
    if (!file) return;
    this.ensureCtx();
    this.stopBgm();
    if (this.customAudio) {
      this.customAudio.pause();
      if (this.customAudio._objUrl) {
        URL.revokeObjectURL(this.customAudio._objUrl);
      }
      this.customAudio = null;
    }

    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio._objUrl = url;
    audio.loop = true;
    audio.volume = 0.5;
    this.customAudio = audio;
    this.customTrackName = file.name.replace(/\.[^.]+$/, '');
    this.currentBgmKey = 'custom';
    this.currentBgm = audio;

    if (!this.muted) {
      audio.play().catch(() => {});
    }
  }

  playBgm(key) {
    if (!this.initialized) return;
    if (this.customAudio) return; // Пользователь включил свой трек — не перебиваем!

    const mappedTrack = key === 'bgm_love' ? 'love_ballad' : key === 'bgm_winter' ? 'winter_pop' : key;
    if (this.currentBgmKey === key || this.currentBgmKey === mappedTrack) return;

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

    this.selectedTrackId = mappedTrack;
    this.startSynthBgm(mappedTrack);
  }

  stopBgm() {
    if (this.currentBgm) {
      this.currentBgm.pause();
      if (this.currentBgm !== this.customAudio) {
        this.currentBgm.currentTime = 0;
        this.currentBgm = null;
      }
    }
    if (this.synthTimer) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  startSynthBgm(trackId) {
    if (!this.audioCtx) return;
    const track = this.tracks.find((t) => t.id === trackId) || this.tracks[0];
    this.stepIdx = 0;

    this.synthTimer = setInterval(() => {
      if (this.muted || !this.audioCtx || this.audioCtx.state !== 'running') return;
      const step = this.stepIdx % 16;
      const bar = Math.floor(step / 4);

      // На начале каждого такта — мягкий тёплый аккорд-пэд и бас
      if (step % 4 === 0) {
        const chord = track.chords[bar % track.chords.length];
        chord.forEach((f) => this.playTone(f, 'sine', (track.tempoMs * 3.8) / 1000, 0.018));
        const bassFreq = track.bass[bar % track.bass.length];
        this.playTone(bassFreq, 'triangle', (track.tempoMs * 3.2) / 1000, 0.045);
      }

      // Лёгкая пульсация баса на слабую долю
      if (step % 4 === 2) {
        const bassFreq = track.bass[bar % track.bass.length];
        this.playTone(bassFreq * 1.5, 'triangle', 0.16, 0.02);
      }

      // Ведущая поп-мелодия
      const melFreq = track.melody[step % track.melody.length];
      if (melFreq > 0) {
        this.playTone(melFreq, 'triangle', (track.tempoMs * 1.15) / 1000, 0.042);
      }

      this.stepIdx++;
    }, track.tempoMs);
  }

  playTone(freq, type, duration, gainVal) {
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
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
    const activeAudio = this.customAudio || this.currentBgm;
    if (activeAudio) {
      if (this.muted) {
        activeAudio.pause();
      } else if (this.initialized) {
        activeAudio.play().catch(() => {});
      }
    }
    return this.muted;
  }
}
