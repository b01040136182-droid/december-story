export class AssetLoader {
  constructor() {
    this.images = new Map();
    this.audio = new Map();
    this.missing = [];
  }

  getManifest() {
    return {
      images: [
        { key: 'bg_ch1_room', path: 'assets/backgrounds/bg_ch1_room.png', w: 320, h: 240, color: '#1b2845' },
        { key: 'bg_gf_room', path: 'assets/backgrounds/bg_gf_room.png', w: 320, h: 240, color: '#2b2040' },
        { key: 'bg_ch2_mall', path: 'assets/backgrounds/bg_ch2_mall.png', w: 320, h: 240, color: '#2e3856' },
        { key: 'bg_ch2_park', path: 'assets/backgrounds/bg_ch2_park.png', w: 320, h: 240, color: '#101d36' },
        { key: 'bg_ch4_dorm', path: 'assets/backgrounds/bg_ch4_dorm.png', w: 320, h: 240, color: '#2c2233' },
        { key: 'bg_ending', path: 'assets/backgrounds/bg_ending.png', w: 320, h: 240, color: '#1e2742' },
        { key: 'kiss_park', path: 'assets/cutscenes/kiss_park.png', w: 240, h: 160, color: '#3b1d36' },
        { key: 'hero_sheet', path: 'assets/sprites/hero_sheet.png', w: 96, h: 128, color: '#3b7dd8', isSheet: true },
        { key: 'gf_sheet', path: 'assets/sprites/gf_sheet.png', w: 96, h: 128, color: '#d85b8a', isSheet: true },
        { key: 'props_dorm', path: 'assets/sprites/props_dorm.png', w: 64, h: 16, color: '#c48b3b' },
        { key: 'hero_normal', path: 'assets/portraits/hero_normal.png', w: 64, h: 64, color: '#315a94' },
        { key: 'hero_smile', path: 'assets/portraits/hero_smile.png', w: 64, h: 64, color: '#3e73bd' },
        { key: 'hero_nervous', path: 'assets/portraits/hero_nervous.png', w: 64, h: 64, color: '#475b78' },
        { key: 'hero_blush', path: 'assets/portraits/hero_blush.png', w: 64, h: 64, color: '#8f4d6d' },
        { key: 'gf_normal', path: 'assets/portraits/gf_normal.png', w: 64, h: 64, color: '#9c4166' },
        { key: 'gf_smile', path: 'assets/portraits/gf_smile.png', w: 64, h: 64, color: '#c75282' },
        { key: 'gf_laugh', path: 'assets/portraits/gf_laugh.png', w: 64, h: 64, color: '#e06999' },
        { key: 'gf_surprised', path: 'assets/portraits/gf_surprised.png', w: 64, h: 64, color: '#b5639c' },
        { key: 'gf_blush', path: 'assets/portraits/gf_blush.png', w: 64, h: 64, color: '#d64f6d' }
      ],
      audio: [
        { key: 'bgm_winter', path: 'assets/audio/bgm_winter.mp3', loop: true },
        { key: 'bgm_love', path: 'assets/audio/bgm_love.mp3', loop: true },
        { key: 'sfx_msg', path: 'assets/audio/sfx_msg.mp3', loop: false },
        { key: 'sfx_blip', path: 'assets/audio/sfx_blip.mp3', loop: false },
        { key: 'sfx_heart', path: 'assets/audio/sfx_heart.mp3', loop: false }
      ]
    };
  }

  async loadAll() {
    const manifest = this.getManifest();
    const imgPromises = manifest.images.map((item) => this.loadImage(item));
    const audioPromises = manifest.audio.map((item) => this.loadAudio(item));
    await Promise.all([...imgPromises, ...audioPromises]);
  }

  loadImage(item) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(item.key, img);
        resolve();
      };
      img.onerror = () => {
        this.missing.push(item.path);
        this.images.set(item.key, this.createPlaceholder(item));
        resolve();
      };
      img.src = item.path;
    });
  }

  loadAudio(item) {
    return new Promise((resolve) => {
      const audio = new Audio();
      audio.loop = Boolean(item.loop);
      audio.preload = 'auto';

      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        if (ok) {
          this.audio.set(item.key, audio);
        } else {
          this.missing.push(item.path);
          this.audio.set(item.key, null);
        }
        resolve();
      };

      audio.addEventListener('canplaythrough', () => done(true), { once: true });
      audio.addEventListener('error', () => done(false), { once: true });
      setTimeout(() => done(false), 2500);
      audio.src = item.path;
    });
  }

  createPlaceholder(item) {
    const canvas = document.createElement('canvas');
    canvas.width = item.w;
    canvas.height = item.h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = item.color || '#2b3554';
    ctx.fillRect(0, 0, item.w, item.h);

    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, item.w - 2, item.h - 2);

    if (item.isSheet) {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      for (let x = 24; x < item.w; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, item.h);
        ctx.stroke();
      }
      for (let y = 32; y < item.h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(item.w, y);
        ctx.stroke();
      }
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const cx = col * 24 + 12;
          const cy = row * 32 + 16;
          ctx.fillStyle = '#f4f1ea';
          ctx.fillRect(cx - 5, cy - 10, 10, 10);
          ctx.fillStyle = item.color;
          ctx.fillRect(cx - 6, cy, 12, 11);
        }
      }
    }

    const fileName = item.path.split('/').pop();
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(2, Math.max(2, item.h / 2 - 8), item.w - 4, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fileName, item.w / 2, item.h / 2);

    return canvas;
  }

  getImage(key) {
    return this.images.get(key) || null;
  }

  getAudio(key) {
    return this.audio.get(key) || null;
  }
}
