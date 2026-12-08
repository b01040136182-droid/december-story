export class SceneManager {
  constructor(assets, audio, dialogue, scenesData) {
    this.assets = assets;
    this.audio = audio;
    this.dialogue = dialogue;
    this.data = scenesData;

    this.mode = 'title'; // 'title' | 'explore' | 'telegram_preview'
    this.currentChapterId = 'ch1';

    this.player = {
      x: 146,
      y: 414,
      w: 76,
      h: 92,
      facingLeft: false,
      speed: 115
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

  openTelegramPreview() {
    this.mode = 'telegram_preview';
  }

  handleCanvasTap(cx, cy) {
    if (this.mode === 'title') {
      this.audio.initAndPlay('bgm_winter');
      this.startChapter('ch1');
      return;
    }

    if (this.mode === 'telegram_preview') {
      this.audio.playSfx('sfx_msg');
      this.startChapter('ch1_girl_room');
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.advance();
      return;
    }

    // Тап прямо по иконке интерактивной точки или по подсказке [A]
    if (this.mode === 'explore' && typeof cx === 'number' && typeof cy === 'number') {
      const ch = this.data.chapters[this.currentChapterId];
      for (const hs of ch.hotspots || []) {
        const ix = hs.iconX ?? hs.x;
        const iy = hs.iconY ?? hs.y - 46;
        if (Math.hypot(cx - ix, cy - iy) <= 32) {
          this.triggerHotspot(hs, ch);
          return;
        }
      }
      if (this.nearbyHotspot) {
        const bx = this.player.x + this.player.w / 2;
        const by = this.player.y - 14;
        if (Math.abs(cx - bx) <= 60 && Math.abs(cy - by) <= 24) {
          this.triggerHotspot(this.nearbyHotspot, ch);
        }
      }
    }
  }

  triggerHotspot(hs, ch) {
    this.audio.playSfx('sfx_blip');
    if (hs.action === 'open_telegram') {
      this.dialogue.start(hs.dialogue, () => {
        this.openTelegramPreview();
      }, Boolean(ch.isWinter));
      return;
    }
    if (hs.dialogue) {
      this.dialogue.start(hs.dialogue, null, Boolean(ch.isWinter));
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

    if (this.mode === 'telegram_preview') {
      if (input.justPressed('action')) {
        this.audio.playSfx('sfx_msg');
        this.startChapter('ch1_girl_room');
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
      if (dx !== 0 && dy !== 0) {
        dx *= 0.7071;
        dy *= 0.7071;
      }
      const ch = this.data.chapters[this.currentChapterId];
      const nextX = this.player.x + dx * this.player.speed * dt;
      const nextY = this.player.y + dy * this.player.speed * dt;

      if (this.canStandAt(nextX, this.player.y, ch)) {
        this.player.x = nextX;
      }
      if (this.canStandAt(this.player.x, nextY, ch)) {
        this.player.y = nextY;
      }
    }
  }

  canStandAt(px, py, ch) {
    // Точка ног персонажа (по центру ступней)
    const footX = px + this.player.w / 2;
    const footY = py + this.player.h - 4;
    const fb = ch.floorBounds;

    if (fb) {
      if (footX < fb.minX || footX > fb.maxX || footY < fb.minY || footY > fb.maxY) {
        return false;
      }
    }

    const footW = 26;
    const footH = 10;
    const fx = footX - footW / 2;
    const fy = footY - footH / 2;

    for (const c of ch.colliders || []) {
      if (fx < c.x + c.w && fx + footW > c.x && fy < c.y + c.h && fy + footH > c.y) {
        return false;
      }
    }
    return true;
  }

  checkHotspots(input) {
    const ch = this.data.chapters[this.currentChapterId];
    const footX = this.player.x + this.player.w / 2;
    const footY = this.player.y + this.player.h - 4;

    this.nearbyHotspot = null;
    let bestDist = Infinity;

    for (const hs of ch.hotspots || []) {
      const dist = Math.hypot(footX - hs.x, footY - hs.y);
      if (dist <= (hs.radius || 52) && dist < bestDist) {
        bestDist = dist;
        this.nearbyHotspot = hs;
      }
    }

    if (this.nearbyHotspot && input.justPressed('action')) {
      this.triggerHotspot(this.nearbyHotspot, ch);
    }
  }

  render(ctx) {
    ctx.imageSmoothingEnabled = false;

    if (this.mode === 'title') {
      const titleBg = this.assets.getImage('bg_title');
      if (titleBg) ctx.drawImage(titleBg, 0, 0, 360, 640);
      return;
    }

    if (this.mode === 'telegram_preview') {
      const tgBg = this.assets.getImage('bg_telegram');
      if (tgBg) ctx.drawImage(tgBg, 0, 0, 360, 640);

      // Аккуратная плашка перехода к комнате Сони
      ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
      ctx.fillRect(28, 584, 304, 38);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 584, 304, 38);

      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('[A] Отправить -> Комната Сони', 180, 603);
      return;
    }

    const ch = this.data.chapters[this.currentChapterId];
    const bg = this.assets.getImage(ch.bg);
    if (bg) {
      ctx.drawImage(bg, 0, 0, 360, 640);
    }

    // Иконки интерактивных точек из UI_Interactions.png
    for (const hs of ch.hotspots || []) {
      if (hs.icon) {
        const ix = hs.iconX ?? hs.x;
        const iy = hs.iconY ?? hs.y - 46;
        const isNear = this.nearbyHotspot && this.nearbyHotspot.id === hs.id;
        const size = isNear ? 34 : 28;
        this.assets.drawIcon(ctx, hs.icon.col, hs.icon.row, ix - size / 2, iy - size / 2, size, size);
      }
    }

    // Статичный спрайт персонажа (Максим или Соня, кадр 0, строка 0 — без анимации)
    const sheetKey = ch.playerSheet || (ch.isWinter ? 'boy_winter' : 'boy_indoor');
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

    // Подсказка [A] над головой Максима при приближении к точке
    if (!this.dialogue.active && this.nearbyHotspot) {
      const label = `[A] ${this.nearbyHotspot.label}`;
      ctx.font = 'bold 11px monospace';
      const w = ctx.measureText(label).width + 16;
      const bx = Math.max(8, Math.min(352 - w, this.player.x + this.player.w / 2 - w / 2));
      const by = Math.max(12, this.player.y - 24);

      ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
      ctx.fillRect(bx, by, w, 22);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, w, 22);

      ctx.fillStyle = '#ffd580';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + w / 2, by + 11);
    }

    this.dialogue.render(ctx);
  }
}
