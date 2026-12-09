export class AssetLoader {
  constructor() {
    this.images = new Map();
    this.audio = new Map();
    this.missing = [];
  }

  getManifest() {
    return {
      images: [
        { key: 'bg_title', path: 'assets/backgrounds/BG_Title.png', w: 360, h: 640, color: '#10182b' },
        { key: 'bg_ch1_room', path: 'assets/backgrounds/BG_Ch1_BoyHome.png', w: 360, h: 640, color: '#1b2845' },
        { key: 'bg_gf_room', path: 'assets/backgrounds/BG_Ch1_GirlHome.png', w: 360, h: 640, color: '#2b2040' },
        { key: 'bg_telegram', path: 'assets/backgrounds/BG_Ch1_Telegram.png', w: 360, h: 640, color: '#122036' },
        { key: 'bg_ch2_mall', path: 'assets/backgrounds/BG_Ch2_Mall.png?v=9', w: 360, h: 640, color: '#2e3856' },
        { key: 'bg_ch2_park', path: 'assets/backgrounds/BG_Ch2_Park.png', w: 360, h: 640, color: '#101d36' },
        { key: 'bg_ch4_dorm', path: 'assets/backgrounds/BG_Ch4_Dorm.png', w: 360, h: 640, color: '#2c2233' },
        { key: 'bg_ending', path: 'assets/backgrounds/BG_Ending.png', w: 360, h: 640, color: '#1e2742' },
        { key: 'cocoa_caramel', path: 'assets/icons/cocoa_caramel.png?v=9', w: 64, h: 64, color: '#a8642d' },
        { key: 'cocoa_cinnamon', path: 'assets/icons/cocoa_cinnamon.png?v=9', w: 64, h: 64, color: '#8c4b32' },
        { key: 'boy_indoor', path: 'assets/boy/SPR_Boy_Indoor.png', w: 2336, h: 1752, color: '#3b7dd8' },
        { key: 'boy_winter', path: 'assets/boy/SPR_Boy_Winter.png', w: 2336, h: 1752, color: '#2d5a9e' },
        { key: 'girl_indoor', path: 'assets/girl/SPR_Girl_Indoor.png', w: 2336, h: 1752, color: '#d85b8a' },
        { key: 'girl_winter', path: 'assets/girl/SPR_Girl_Winter.png', w: 2336, h: 1752, color: '#a8446c' },
        { key: 'ui_dialogue', path: 'assets/UI_Dialogue_Box.png', w: 2720, h: 1530, color: '#24304d' },
        { key: 'ui_icons', path: 'assets/UI_Interactions.png', w: 2336, h: 1752, color: '#3a4a70' },
        { key: 'avatar_1', path: 'assets/avatars/avatar_1.png', w: 256, h: 256, color: '#355c7d' },
        { key: 'avatar_2', path: 'assets/avatars/avatar_2.png', w: 256, h: 256, color: '#c06c84' },
        { key: 'avatar_3', path: 'assets/avatars/avatar_3.png', w: 256, h: 256, color: '#6c5b7b' }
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
          this.audio.set(item.key, null);
        }
        resolve();
      };

      audio.addEventListener('canplaythrough', () => done(true), { once: true });
      audio.addEventListener('error', () => done(false), { once: true });
      setTimeout(() => done(false), 1200);
      audio.src = item.path;
    });
  }

  createPlaceholder(item) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(item.w, 360);
    canvas.height = Math.min(item.h, 640);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = item.color || '#2b3554';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.path.split('/').pop(), canvas.width / 2, canvas.height / 2);
    return canvas;
  }

  getImage(key) {
    return this.images.get(key) || null;
  }

  getAudio(key) {
    return this.audio.get(key) || null;
  }

  // Вырезка иконки из UI_Interactions.png (сетка 8x7)
  drawIcon(ctx, col, row, dx, dy, dw, dh) {
    const img = this.getImage('ui_icons');
    if (!img) return;
    const cellW = img.width / 8;
    const cellH = img.height / 7;
    ctx.drawImage(
      img,
      col * cellW,
      row * cellH,
      cellW,
      cellH,
      Math.round(dx),
      Math.round(dy),
      Math.round(dw),
      Math.round(dh)
    );
  }

  // Отрисовка персонажа из спрайт-листа 8x5 (2336x1752)
  drawSprite(ctx, sheetKey, col, row, dx, dy, dw, dh, flipX = false) {
    const img = this.getImage(sheetKey);
    if (!img) return;
    const cellW = img.width / 8;
    const cellH = img.height / 5;
    ctx.save();
    if (flipX) {
      ctx.translate(Math.round(dx + dw), Math.round(dy));
      ctx.scale(-1, 1);
      ctx.drawImage(img, col * cellW, row * cellH, cellW, cellH, 0, 0, Math.round(dw), Math.round(dh));
    } else {
      ctx.drawImage(img, col * cellW, row * cellH, cellW, cellH, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
    }
    ctx.restore();
  }

  // Отрисовка портрета (крупный план лица из спрайт-листа)
  drawPortrait(ctx, portraitId, dx, dy, size, isWinter = false) {
    const map = {
      hero_normal: { who: 'boy', row: 0, col: 0 },
      hero_smile: { who: 'boy', row: 2, col: 3 },
      hero_nervous: { who: 'boy', row: 3, col: 1 },
      hero_blush: { who: 'boy', row: 4, col: 2 },
      gf_normal: { who: 'girl', row: 0, col: 0 },
      gf_smile: { who: 'girl', row: 2, col: 3 },
      gf_laugh: { who: 'girl', row: 2, col: 4 },
      gf_surprised: { who: 'girl', row: 3, col: 2 },
      gf_blush: { who: 'girl', row: 4, col: 2 }
    };
    const info = map[portraitId];
    if (!info) return;

    const sheetKey = `${info.who}_${isWinter ? 'winter' : 'indoor'}`;
    const img = this.getImage(sheetKey);
    if (!img) return;

    const cellW = img.width / 8;
    const cellH = img.height / 5;
    // Вырезаем верхнюю часть (голова и плечи)
    const sx = info.col * cellW + cellW * 0.12;
    const sy = info.row * cellH + cellH * 0.02;
    const sw = cellW * 0.76;
    const sh = cellH * 0.56;

    ctx.drawImage(img, sx, sy, sw, sh, Math.round(dx), Math.round(dy), Math.round(size), Math.round(size));
  }
}
