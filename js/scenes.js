export class SceneManager {
  constructor(assets, audio, dialogue, scenesData) {
    this.assets = assets;
    this.audio = audio;
    this.dialogue = dialogue;
    this.data = scenesData;

    this.mode = 'title'; // 'title' | 'explore'
    this.currentChapterId = 'ch1';

    this.player = {
      x: 150,
      y: 420,
      w: 68,
      h: 82,
      facingLeft: false,
      speed: 110
    };

    this.nearbyHotspot = null;
  }

  startChapter(chapterId) {
    this.currentChapterId = chapterId;
    const ch = this.data.chapters[chapterId];
    if (!ch) return;

    this.player.x = ch.spawn.x;
    this.player.y = ch.spawn.y;
    this.player.facingLeft = false;
    this.mode = 'explore';

    if (ch.introDialogue && ch.introDialogue.length > 0) {
      this.dialogue.start(ch.introDialogue, null, Boolean(ch.isWinter));
    }
  }

  handleCanvasTap() {
    if (this.mode === 'title') {
      this.audio.initAndPlay('bgm_winter');
      this.startChapter('ch1');
      return;
    }
    if (this.dialogue.active) {
      this.dialogue.advance();
    }
  }

  update(dt, input) {
    if (this.mode === 'title') {
      if (input.justPressed('action')) {
        this.audio.initAndPlay('bgm_winter');
        this.startChapter('ch1');
      }
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.update(dt, input);
      return;
    }

    if (this.mode === 'explore') {
      this.updatePlayer(dt, input);
      this.checkHotspots(input);
    }
  }

  updatePlayer(dt, input) {
    let dx = 0;
    let dy = 0;
    if (input.isHeld('left')) {
      dx = -1;
      this.player.facingLeft = true;
    } else if (input.isHeld('right')) {
      dx = 1;
      this.player.facingLeft = false;
    }
    if (input.isHeld('up')) dy = -1;
    if (input.isHeld('down')) dy = 1;

    if (dx !== 0 || dy !== 0) {
      const ch = this.data.chapters[this.currentChapterId];
      const b = ch.bounds;
      const nx = Math.max(b.x, Math.min(b.x + b.w - this.player.w, this.player.x + dx * this.player.speed * dt));
      const ny = Math.max(b.y, Math.min(b.y + b.h - this.player.h, this.player.y + dy * this.player.speed * dt));
      this.player.x = nx;
      this.player.y = ny;
    }
  }

  checkHotspots(input) {
    const ch = this.data.chapters[this.currentChapterId];
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h - 10;

    this.nearbyHotspot = null;
    for (const hs of ch.hotspots || []) {
      const dist = Math.hypot(px - hs.x, py - hs.y);
      if (dist <= (hs.radius || 44)) {
        this.nearbyHotspot = hs;
        break;
      }
    }

    if (this.nearbyHotspot && input.justPressed('action')) {
      if (this.nearbyHotspot.dialogue) {
        this.dialogue.start(this.nearbyHotspot.dialogue, null, Boolean(ch.isWinter));
      }
    }
  }

  render(ctx) {
    ctx.imageSmoothingEnabled = false;

    if (this.mode === 'title') {
      const titleBg = this.assets.getImage('bg_title');
      if (titleBg) ctx.drawImage(titleBg, 0, 0, 360, 640);
      return;
    }

    const ch = this.data.chapters[this.currentChapterId];
    const bg = this.assets.getImage(ch.bg);
    if (bg) {
      ctx.drawImage(bg, 0, 0, 360, 640);
    }

    // Иконки интерактивных точек из UI_Interactions.png (статично)
    for (const hs of ch.hotspots || []) {
      if (hs.icon) {
        this.assets.drawIcon(ctx, hs.icon.col, hs.icon.row, hs.x - 14, hs.y - 46, 28, 28);
      }
    }

    // Статичный спрайт Максима (кадр 0, строка 0 — без анимации)
    const sheetKey = ch.isWinter ? 'boy_winter' : 'boy_indoor';
    this.assets.drawSprite(
      ctx,
      sheetKey,
      0,
      0,
      this.player.x,
      this.player.y,
      this.player.w,
      this.player.h,
      this.player.facingLeft
    );

    // Подсказка [A] при приближении к точке
    if (!this.dialogue.active && this.nearbyHotspot) {
      const label = `[A] ${this.nearbyHotspot.label}`;
      ctx.font = 'bold 11px monospace';
      const w = ctx.measureText(label).width + 14;
      const bx = Math.max(8, Math.min(352 - w, this.player.x + this.player.w / 2 - w / 2));
      const by = Math.max(8, this.player.y - 24);

      ctx.fillStyle = 'rgba(13, 18, 36, 0.9)';
      ctx.fillRect(bx, by, w, 20);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, w, 20);

      ctx.fillStyle = '#ffd580';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + w / 2, by + 10);
    }

    this.dialogue.render(ctx);
  }
}
