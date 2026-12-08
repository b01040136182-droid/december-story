export class AudioManager {
  constructor(assets) {
    this.assets = assets;
    this.initialized = false;
    this.muted = false;
    this.currentBgmKey = null;
    this.currentBgm = null;
  }

  initAndPlay(bgmKey = 'bgm_winter') {
    this.initialized = true;
    this.playBgm(bgmKey);
  }

  playBgm(key) {
    if (!this.initialized) return;
    if (this.currentBgmKey === key && this.currentBgm && !this.currentBgm.paused) {
      return;
    }

    if (this.currentBgm) {
      this.currentBgm.pause();
      this.currentBgm.currentTime = 0;
    }

    const audio = this.assets.getAudio(key);
    this.currentBgmKey = key;
    this.currentBgm = audio;

    if (audio && !this.muted) {
      audio.volume = 0.45;
      audio.play().catch(() => {});
    }
  }

  playSfx(key) {
    if (!this.initialized || this.muted) return;
    const base = this.assets.getAudio(key);
    if (!base) return;
    const clone = base.cloneNode();
    clone.volume = 0.65;
    clone.play().catch(() => {});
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
