import { TelegramBotMinigame, CatchMomentMinigame } from './minigames.js?v=7';

export class SceneManager {
  constructor(assets, audio, dialogue, scenesData) {
    this.assets = assets;
    this.audio = audio;
    this.dialogue = dialogue;
    this.data = scenesData;

    this.mode = 'title'; // 'title' | 'intro' | 'explore' | 'minigame' | 'kiss_scene'
    this.currentChapterId = 'ch1';
    this.introTimer = 0;
    this.kissTimer = 0;
    this.minigame = null;
    this.minigameOverlay = false; // true = рисовать сцену под мини-игрой
    this.firstMessageText = '';
    this.girlChatDone = false;
    this.girlPrepTasks = { mirror: false, wardrobe: false, perfume: false };

    this.player = {
      x: 146,
      y: 414,
      w: 76,
      h: 92,
      facingLeft: false,
      speed: 115
    };

    this.follower = {
      active: false,
      x: 110,
      y: 470,
      w: 74,
      h: 90,
      facingLeft: false
    };

    this.snowflakes = Array.from({ length: 48 }, () => ({
      x: Math.random() * 360,
      y: Math.random() * 640,
      speed: 22 + Math.random() * 30,
      drift: (Math.random() - 0.5) * 14
    }));

    this.nearbyHotspot = null;
  }

  startChapter(chapterId) {
    this.currentChapterId = chapterId;
    const ch = this.data.chapters[chapterId];
    if (!ch) return;

    this.player.x = ch.spawn.x;
    this.player.y = ch.spawn.y;
    this.player.facingLeft = false;

    this.follower.active = Boolean(ch.follower);
    this.follower.x = Math.max(24, ch.spawn.x - 42);
    this.follower.y = ch.spawn.y;
    this.follower.facingLeft = false;

    this.minigame = null;
    this.minigameOverlay = false;

    if (chapterId === 'ch1_girl_room') {
      this.girlChatDone = false;
      this.girlPrepTasks = { mirror: false, wardrobe: false, perfume: false };
    }

    if (ch.calendarCol !== undefined) {
      this.mode = 'intro';
      this.introTimer = 0;
    } else {
      this.enterExplore(ch);
    }
  }

  enterExplore(ch) {
    this.mode = 'explore';
    if (ch.introDialogue && ch.introDialogue.length > 0) {
      this.dialogue.start(ch.introDialogue, null, Boolean(ch.isWinter));
    }
  }

  openTelegramMinigame() {
    this.mode = 'minigame';
    this.minigameOverlay = false;
    this.minigame = new TelegramBotMinigame(
      this.assets,
      this.audio,
      this.data.minigames.telegramBot,
      (sentMsg) => {
        this.firstMessageText = sentMsg;
        this.minigame = null;
        this.startChapter('ch1_girl_room');
      },
      { mode: 'boy_send' }
    );
  }

  openGirlChatMinigame() {
    this.mode = 'minigame';
    this.minigameOverlay = false;
    this.minigame = new TelegramBotMinigame(
      this.assets,
      this.audio,
      this.data.minigames.telegramBot,
      () => {
        this.minigame = null;
        this.mode = 'explore';
        this.girlChatDone = true;
        this.dialogue.start([
          {
            speaker: 'Соня',
            portrait: 'gf_blush',
            text: 'Ура! Мы договорились встретиться! Надо собраться: заглянуть к зеркалу, выбрать образ в шкафу и надушиться!'
          }
        ]);
      },
      { mode: 'girl_chat', initialMessage: this.firstMessageText }
    );
  }

  getActiveHotspots(ch) {
    if (this.currentChapterId !== 'ch1_girl_room') {
      return ch.hotspots || [];
    }
    if (!this.girlChatDone) {
      return (ch.hotspots || []).filter((hs) => hs.id === 'phone_girl');
    }
    return (ch.hotspots || []).filter((hs) => hs.id !== 'phone_girl');
  }

  handleCanvasTap(cx, cy) {
    if (this.mode === 'title') {
      this.audio.initAndPlay('bgm_winter');
      this.startChapter('ch1');
      return;
    }

    if (this.mode === 'intro') {
      const ch = this.data.chapters[this.currentChapterId];
      if (this.introTimer >= 0.35) this.enterExplore(ch);
      return;
    }

    if (this.mode === 'kiss_scene') {
      if (this.kissTimer >= 2.2) {
        this.startChapter('ch1');
      }
      return;
    }

    if (this.mode === 'minigame' && this.minigame) {
      this.minigame.handleTap(cx, cy);
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.advance();
      return;
    }

    // Тап прямо по иконке интерактивной точки или по подсказке [A]
    if (this.mode === 'explore' && typeof cx === 'number' && typeof cy === 'number') {
      const ch = this.data.chapters[this.currentChapterId];
      for (const hs of this.getActiveHotspots(ch)) {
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
        this.openTelegramMinigame();
      }, Boolean(ch.isWinter));
      return;
    }
    if (hs.action === 'girl_open_chat') {
      this.dialogue.start(hs.dialogue, () => {
        this.openGirlChatMinigame();
      }, Boolean(ch.isWinter));
      return;
    }
    if (hs.prepTask) {
      if (!this.girlPrepTasks[hs.prepTask]) {
        this.girlPrepTasks[hs.prepTask] = true;
        this.audio.playSfx('sfx_heart');
      }
      this.dialogue.start(hs.dialogue, null, Boolean(ch.isWinter));
      return;
    }
    if (hs.action === 'girl_finish_prep') {
      const doneCount = Object.values(this.girlPrepTasks).filter(Boolean).length;
      if (doneCount < 3) {
        this.dialogue.start([
          {
            speaker: 'Соня',
            portrait: 'gf_normal',
            text: `Сначала нужно полностью собраться! Готово ${doneCount} из 3 (зеркало, шкаф, духи).`
          }
        ]);
      } else {
        this.audio.playSfx('sfx_heart');
        this.dialogue.start(
          [
            {
              speaker: 'Соня',
              portrait: 'gf_laugh',
              text: 'Я готова! Пора ехать в ТЦ на встречу с Максимом!'
            }
          ],
          () => {
            this.startChapter('ch2_mall');
          }
        );
      }
      return;
    }
    if (hs.action === 'goto_park') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.startChapter('ch2_park');
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'catch_moment_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          // Ставим Максима и Соню напротив друг друга у лавочки под фонарём
          this.player.x = 104;
          this.player.y = 432;
          this.player.facingLeft = false;
          this.follower.x = 188;
          this.follower.y = 434;
          this.follower.facingLeft = true;

          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new CatchMomentMinigame(
            this.assets,
            this.audio,
            () => {
              // Сближаем героев при каждом удачном попадании
              this.player.x += 12;
              this.follower.x -= 12;
            },
            () => {
              this.minigame = null;
              this.minigameOverlay = false;
              this.mode = 'kiss_scene';
              this.kissTimer = 0;
              this.audio.playSfx('sfx_heart');
            }
          );
        },
        Boolean(ch.isWinter)
      );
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

    const ch = this.data.chapters[this.currentChapterId];

    if (this.mode === 'intro') {
      this.introTimer += dt;
      if (this.introTimer >= 2.2 || (this.introTimer >= 0.35 && input.justPressed('action'))) {
        this.enterExplore(ch);
      }
      return;
    }

    if (ch && ch.snow) {
      this.updateSnow(dt);
    }

    if (this.mode === 'kiss_scene') {
      this.kissTimer += dt;
      if (this.kissTimer >= 2.2 && input.justPressed('action')) {
        this.startChapter('ch1');
      }
      return;
    }

    if (this.mode === 'minigame' && this.minigame) {
      this.minigame.update(dt, input);
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.update(dt, input);
      return;
    }

    if (this.mode === 'explore') {
      this.updatePlayer(dt, input);
      if (this.follower.active) {
        this.updateFollower(dt);
      }
      this.checkHotspots(input);
    }
  }

  updateFollower(dt) {
    const dx = this.player.x - this.follower.x;
    const dy = this.player.y - this.follower.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 44) {
      const speed = 102;
      this.follower.x += (dx / dist) * speed * dt;
      this.follower.y += (dy / dist) * speed * dt;
      if (Math.abs(dx) > 4) {
        this.follower.facingLeft = dx < 0;
      }
    }
  }

  updateSnow(dt) {
    for (const s of this.snowflakes) {
      s.y += s.speed * dt;
      s.x += s.drift * dt;
      if (s.y > 640) {
        s.y = -4;
        s.x = Math.random() * 360;
      }
      if (s.x < 0) s.x = 360;
      if (s.x > 360) s.x = 0;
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

    for (const hs of this.getActiveHotspots(ch)) {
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

    if (this.mode === 'intro') {
      this.renderIntro(ctx);
      return;
    }

    if (this.mode === 'minigame' && this.minigame && !this.minigameOverlay) {
      this.minigame.render(ctx);
      return;
    }

    const ch = this.data.chapters[this.currentChapterId];
    const bg = this.assets.getImage(ch.bg);
    if (bg) {
      ctx.drawImage(bg, 0, 0, 360, 640);
    }

    // Иконки интерактивных точек (только в режиме explore)
    if (this.mode === 'explore') {
      for (const hs of this.getActiveHotspots(ch)) {
        if (hs.icon) {
          if (hs.prepTask && this.girlPrepTasks[hs.prepTask]) continue;
          const ix = hs.iconX ?? hs.x;
          const iy = hs.iconY ?? hs.y - 46;
          const isNear = this.nearbyHotspot && this.nearbyHotspot.id === hs.id;
          const size = isNear ? 34 : 28;
          this.assets.drawIcon(ctx, hs.icon.col, hs.icon.row, ix - size / 2, iy - size / 2, size, size);
        }
      }
    }

    // Плашка прогресса сборов в комнате Сони
    if (this.currentChapterId === 'ch1_girl_room' && this.girlChatDone && this.mode === 'explore') {
      const done = Object.values(this.girlPrepTasks).filter(Boolean).length;
      ctx.fillStyle = 'rgba(13, 18, 36, 0.88)';
      ctx.fillRect(14, 14, 210, 26);
      ctx.strokeStyle = done === 3 ? '#7dff9b' : '#ffd580';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(14, 14, 210, 26);
      ctx.fillStyle = done === 3 ? '#7dff9b' : '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(done === 3 ? 'Сборы: 3/3 — можно выходить!' : `Сборы на встречу: ${done}/3`, 22, 27);
    }

    // Отрисовка персонажей (с Y-сортировкой, если есть спутник Соня)
    const sheetKey = ch.playerSheet || (ch.isWinter ? 'boy_winter' : 'boy_indoor');
    const followerSheet = ch.followerSheet || 'girl_winter';
    const emotionRow = this.mode === 'kiss_scene' ? 4 : 0;

    if (this.follower.active) {
      if (this.follower.y < this.player.y) {
        this.assets.drawSprite(ctx, followerSheet, 0, emotionRow, this.follower.x, this.follower.y, this.follower.w, this.follower.h, this.follower.facingLeft);
        this.assets.drawSprite(ctx, sheetKey, 0, emotionRow, this.player.x, this.player.y, this.player.w, this.player.h, this.player.facingLeft);
      } else {
        this.assets.drawSprite(ctx, sheetKey, 0, emotionRow, this.player.x, this.player.y, this.player.w, this.player.h, this.player.facingLeft);
        this.assets.drawSprite(ctx, followerSheet, 0, emotionRow, this.follower.x, this.follower.y, this.follower.w, this.follower.h, this.follower.facingLeft);
      }
    } else {
      this.assets.drawSprite(ctx, sheetKey, 0, 0, this.player.x, this.player.y, this.player.w, this.player.h, this.player.facingLeft);
    }

    // Процедурный мягкий снегопад поверх уличных сцен
    if (ch.snow) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (const s of this.snowflakes) {
        ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
      }
    }

    // Подсказка [A] над головой персонажа
    if (this.mode === 'explore' && !this.dialogue.active && this.nearbyHotspot) {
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

    if (this.mode === 'minigame' && this.minigame && this.minigameOverlay) {
      this.minigame.render(ctx);
    }

    if (this.mode === 'kiss_scene') {
      this.renderKissOverlay(ctx);
    }

    this.dialogue.render(ctx);
  }

  renderIntro(ctx) {
    const ch = this.data.chapters[this.currentChapterId];
    ctx.fillStyle = '#0b1021';
    ctx.fillRect(0, 0, 360, 640);

    if (ch.calendarCol !== undefined) {
      this.assets.drawIcon(ctx, ch.calendarCol, 6, 144, 210, 72, 72);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8fa1c7';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(ch.date, 180, 308);

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(ch.title, 180, 340);
  }

  renderKissOverlay(ctx) {
    // Парящие пиксельные сердечки над Максимом и Соней
    const dy = Math.sin(this.kissTimer * 3) * 6;
    const midX = (this.player.x + this.follower.x) / 2 + 24;
    const topY = this.player.y - 24;
    this.assets.drawIcon(ctx, 1, 0, midX - 18, topY + dy, 36, 36);
    this.assets.drawIcon(ctx, 2, 0, midX - 50, topY + 14 - dy, 26, 26);
    this.assets.drawIcon(ctx, 2, 0, midX + 26, topY + 14 - dy, 26, 26);

    ctx.fillStyle = 'rgba(13, 18, 36, 0.9)';
    ctx.fillRect(20, 520, 320, 76);
    ctx.strokeStyle = '#ff7b9c';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 520, 320, 76);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('18 декабря · Первый поцелуй ♥', 180, 546);

    ctx.fillStyle = '#f4f1ea';
    ctx.font = '11px monospace';
    ctx.fillText(
      this.kissTimer >= 2.2 ? '[A] Глава 2 пройдена! (Глава 3 — в Части 4)' : 'Тот самый зимний вечер под фонарём...',
      180,
      574
    );
  }
}
