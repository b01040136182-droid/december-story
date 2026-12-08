import { TelegramBotMinigame, CatchMomentMinigame, OfficialTogetherMinigame } from './minigames.js';

export class SceneManager {
  constructor(assets, audio, dialogue, scenesData) {
    this.assets = assets;
    this.audio = audio;
    this.dialogue = dialogue;
    this.data = scenesData;

    this.mode = 'title'; // 'title' | 'intro' | 'explore' | 'minigame' | 'cutscene' | 'dorm_fade' | 'ending'
    this.currentChapterId = 'ch1';
    this.introTimer = 0;
    this.cutsceneTimer = 0;
    this.dormFadeTimer = 0;
    this.minigame = null;

    this.dormTasks = { clean: false, garland: false, tea: false };
    this.dormDoorReady = false;
    this.sonyaArrived = false;
    this.endingHeartClicks = 0;
    this.showSecretMsg = false;

    this.player = {
      x: 150,
      y: 140,
      w: 24,
      h: 32,
      dir: 0, // 0=down, 1=left, 2=right, 3=up
      frame: 0,
      animTimer: 0,
      speed: 72
    };

    this.follower = {
      active: false,
      x: 120,
      y: 140,
      dir: 0,
      frame: 0,
      animTimer: 0
    };

    this.snowflakes = Array.from({ length: 42 }, () => ({
      x: Math.random() * 320,
      y: Math.random() * 240,
      speed: 14 + Math.random() * 20,
      drift: (Math.random() - 0.5) * 10
    }));

    this.nearbyHotspot = null;
  }

  startChapter(chapterId) {
    this.currentChapterId = chapterId;
    const ch = this.data.chapters[chapterId];
    if (!ch) return;

    this.player.x = ch.spawn.x;
    this.player.y = ch.spawn.y;
    this.player.dir = 0;
    this.player.frame = 0;

    this.follower.active = Boolean(ch.follower);
    this.follower.x = ch.spawn.x - 24;
    this.follower.y = ch.spawn.y;
    this.follower.dir = 2;
    this.follower.frame = 0;

    if (chapterId === 'ch4') {
      this.dormTasks = { clean: false, garland: false, tea: false };
      this.dormDoorReady = false;
      this.sonyaArrived = false;
    }

    this.mode = 'intro';
    this.introTimer = 0;
    this.minigame = null;

    if (ch.bgm) {
      this.audio.playBgm(ch.bgm);
    }
  }

  update(dt, input) {
    if (this.mode === 'title') {
      if (input.justPressed('action')) {
        this.audio.initAndPlay('bgm_winter');
        this.audio.playSfx('sfx_heart');
        this.startChapter('ch1');
      }
      return;
    }

    if (this.mode === 'intro') {
      this.introTimer += dt;
      if (this.introTimer >= 2.6 || (this.introTimer >= 0.4 && input.justPressed('action'))) {
        this.mode = 'explore';
        const ch = this.data.chapters[this.currentChapterId];
        if (ch.introDialogue && ch.introDialogue.length > 0) {
          this.dialogue.start(ch.introDialogue);
        }
      }
      return;
    }

    if (this.mode === 'minigame' && this.minigame) {
      this.minigame.update(dt, input);
      return;
    }

    if (this.mode === 'cutscene') {
      this.cutsceneTimer += dt;
      if (this.cutsceneTimer >= 3.5 && input.justPressed('action')) {
        this.startChapter('ch3');
      }
      return;
    }

    if (this.mode === 'dorm_fade') {
      this.dormFadeTimer += dt;
      this.updateSnow(dt);
      if (this.dormFadeTimer >= 4.0 && input.justPressed('action')) {
        this.openEnding();
      }
      return;
    }

    if (this.mode === 'ending') {
      if (input.justPressed('action')) {
        this.startChapter('ch1');
      }
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.update(dt, input);
      return;
    }

    const ch = this.data.chapters[this.currentChapterId];
    if (ch && ch.snow) {
      this.updateSnow(dt);
    }

    if (this.mode === 'explore') {
      this.updatePlayer(dt, input);
      if (this.follower.active) {
        this.updateFollower(dt);
      }
      this.checkHotspots(input);
    }
  }

  updatePlayer(dt, input) {
    let dx = 0;
    let dy = 0;
    if (input.isHeld('left')) {
      dx = -1;
      this.player.dir = 1;
    } else if (input.isHeld('right')) {
      dx = 1;
      this.player.dir = 2;
    } else if (input.isHeld('up')) {
      dy = -1;
      this.player.dir = 3;
    } else if (input.isHeld('down')) {
      dy = 1;
      this.player.dir = 0;
    }

    if (dx !== 0 || dy !== 0) {
      const ch = this.data.chapters[this.currentChapterId];
      const nextX = this.player.x + dx * this.player.speed * dt;
      const nextY = this.player.y + dy * this.player.speed * dt;

      if (!this.collides(nextX, this.player.y, ch.bounds, ch.colliders)) {
        this.player.x = nextX;
      }
      if (!this.collides(this.player.x, nextY, ch.bounds, ch.colliders)) {
        this.player.y = nextY;
      }

      this.player.animTimer += dt;
      if (this.player.animTimer >= 0.16) {
        this.player.animTimer = 0;
        this.player.frame = (this.player.frame + 1) % 4;
      }
    } else {
      this.player.frame = 0;
      this.player.animTimer = 0;
    }
  }

  collides(x, y, bounds, colliders = []) {
    const footBox = {
      x: x + 5,
      y: y + 20,
      w: 14,
      h: 10
    };

    if (
      footBox.x < bounds.x ||
      footBox.y < bounds.y ||
      footBox.x + footBox.w > bounds.x + bounds.w ||
      footBox.y + footBox.h > bounds.y + bounds.h
    ) {
      return true;
    }

    for (const c of colliders) {
      if (
        footBox.x < c.x + c.w &&
        footBox.x + footBox.w > c.x &&
        footBox.y < c.y + c.h &&
        footBox.y + footBox.h > c.y
      ) {
        return true;
      }
    }
    return false;
  }

  checkHotspots(input) {
    const ch = this.data.chapters[this.currentChapterId];
    const px = this.player.x + 12;
    const py = this.player.y + 24;

    this.nearbyHotspot = null;
    for (const hs of ch.hotspots) {
      const hx = hs.x + hs.w / 2;
      const hy = hs.y + hs.h / 2;
      const dist = Math.hypot(px - hx, py - hy);
      if (dist <= (hs.radius || 28)) {
        this.nearbyHotspot = hs;
        break;
      }
    }

    if (this.nearbyHotspot && input.justPressed('action')) {
      const hs = this.nearbyHotspot;
      if (hs.action === 'telegram_minigame') {
        this.dialogue.start(hs.dialogue, () => {
          this.mode = 'minigame';
          this.minigame = new TelegramBotMinigame(
            this.assets,
            this.audio,
            this.data.minigames.telegramBot,
            () => {
              this.minigame = null;
              this.startChapter('ch2_mall');
            }
          );
        });
      } else if (hs.action === 'goto_park') {
        this.dialogue.start(hs.dialogue, () => {
          this.startChapter('ch2_park');
        });
      } else if (hs.action === 'catch_moment_minigame') {
        this.dialogue.start(hs.dialogue, () => {
          this.mode = 'minigame';
          this.minigame = new CatchMomentMinigame(this.audio, () => {
            this.minigame = null;
            this.mode = 'cutscene';
            this.cutsceneTimer = 0;
            this.audio.playSfx('sfx_heart');
          });
        });
      } else if (hs.action === 'official_minigame') {
        this.dialogue.start(hs.dialogue, () => {
          this.mode = 'minigame';
          this.minigame = new OfficialTogetherMinigame(this.assets, this.audio, () => {
            this.minigame = null;
            this.startChapter('ch4');
          });
        });
      } else if (hs.dormTask) {
        if (!this.dormTasks[hs.dormTask]) {
          this.dormTasks[hs.dormTask] = true;
          this.audio.playSfx('sfx_blip');
          this.dialogue.start(hs.dialogue, () => {
            if (this.dormTasks.clean && this.dormTasks.garland && this.dormTasks.tea && !this.dormDoorReady) {
              this.dormDoorReady = true;
              this.audio.playSfx('sfx_msg');
              this.dialogue.start([
                {
                  speaker: 'Максим',
                  portrait: 'hero_smile',
                  text: 'Тук-тук! О, это Соня пришла! Пойду открою дверь.'
                }
              ]);
            }
          });
        }
      } else if (hs.action === 'dorm_door') {
        if (!this.dormDoorReady) {
          this.dialogue.start([
            {
              speaker: 'Максим',
              portrait: 'hero_normal',
              text: 'Сначала нужно убрать вещи, включить гирлянду и поставить чай.'
            }
          ]);
        } else if (!this.sonyaArrived) {
          this.sonyaArrived = true;
          this.follower.active = true;
          this.follower.x = 148;
          this.follower.y = 178;
          this.follower.dir = 3;
          this.audio.playSfx('sfx_heart');
          this.dialogue.start(
            [
              {
                speaker: 'Соня',
                portrait: 'gf_smile',
                text: 'Привет! Как тут у тебя тепло и красиво... Гирлянда просто чудо.'
              },
              {
                speaker: 'Максим',
                portrait: 'hero_blush',
                text: 'Проходи скорее, я как раз поставил чай. Очень рад, что ты приехала.'
              },
              {
                speaker: 'Соня',
                portrait: 'gf_blush',
                text: 'Я тоже. Это наш самый уютный вечер.'
              }
            ],
            () => {
              this.mode = 'dorm_fade';
              this.dormFadeTimer = 0;
            }
          );
        }
      } else if (hs.dialogue) {
        this.dialogue.start(hs.dialogue);
      }
    }
  }

  updateFollower(dt) {
    const dx = this.player.x - this.follower.x;
    const dy = this.player.y - this.follower.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 26) {
      const speed = 64;
      this.follower.x += (dx / dist) * speed * dt;
      this.follower.y += (dy / dist) * speed * dt;

      if (Math.abs(dx) > Math.abs(dy)) {
        this.follower.dir = dx < 0 ? 1 : 2;
      } else {
        this.follower.dir = dy < 0 ? 3 : 0;
      }

      this.follower.animTimer += dt;
      if (this.follower.animTimer >= 0.16) {
        this.follower.animTimer = 0;
        this.follower.frame = (this.follower.frame + 1) % 4;
      }
    } else {
      this.follower.frame = 0;
      this.follower.animTimer = 0;
    }
  }

  updateSnow(dt) {
    for (const s of this.snowflakes) {
      s.y += s.speed * dt;
      s.x += s.drift * dt;
      if (s.y > 240) {
        s.y = -2;
        s.x = Math.random() * 320;
      }
      if (s.x < 0) s.x = 320;
      if (s.x > 320) s.x = 0;
    }
  }

  render(ctx) {
    ctx.imageSmoothingEnabled = false;

    if (this.mode === 'title') {
      this.renderTitle(ctx);
      return;
    }

    if (this.mode === 'intro') {
      this.renderIntro(ctx);
      return;
    }

    if (this.mode === 'cutscene') {
      this.renderCutscene(ctx);
      return;
    }

    if (this.mode === 'dorm_fade') {
      this.renderDormFade(ctx);
      return;
    }

    if (this.mode === 'ending') {
      this.renderEnding(ctx);
      return;
    }

    const ch = this.data.chapters[this.currentChapterId];
    const bg = this.assets.getImage(ch.bg);
    if (bg) {
      ctx.drawImage(bg, 0, 0, 320, 240);
    }

    // Отрисовка персонажей с учётом Y-глубины
    if (this.follower.active) {
      if (this.follower.y < this.player.y) {
        this.renderCharacter(ctx, 'gf_sheet', this.follower);
        this.renderCharacter(ctx, 'hero_sheet', this.player);
      } else {
        this.renderCharacter(ctx, 'hero_sheet', this.player);
        this.renderCharacter(ctx, 'gf_sheet', this.follower);
      }
    } else {
      this.renderCharacter(ctx, 'hero_sheet', this.player);
    }

    if (ch.snow) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (const s of this.snowflakes) {
        ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
      }
    }

    if (this.currentChapterId === 'ch4' && this.dormTasks.garland) {
      ctx.fillStyle = 'rgba(255, 190, 90, 0.14)';
      ctx.fillRect(0, 0, 320, 240);
    }

    // Подсказка взаимодействия [A]
    if (this.mode === 'explore' && !this.dialogue.active && this.nearbyHotspot) {
      const hs = this.nearbyHotspot;
      const label = `[A] ${hs.label}`;
      ctx.font = 'bold 9px monospace';
      const w = ctx.measureText(label).width + 10;
      const bx = Math.max(4, Math.min(316 - w, this.player.x + 12 - w / 2));
      const by = Math.max(4, this.player.y - 16);

      ctx.fillStyle = 'rgba(13, 18, 36, 0.9)';
      ctx.fillRect(bx, by, w, 14);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, w, 14);

      ctx.fillStyle = '#ffd580';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + w / 2, by + 7);
    }

    if (this.mode === 'minigame' && this.minigame) {
      this.minigame.render(ctx);
    }

    this.dialogue.render(ctx);
  }

  renderCharacter(ctx, sheetKey, char) {
    const sheet = this.assets.getImage(sheetKey);
    if (!sheet) return;
    const sx = char.frame * 24;
    const sy = char.dir * 32;
    ctx.drawImage(sheet, sx, sy, 24, 32, Math.round(char.x), Math.round(char.y), 24, 32);
  }

  renderTitle(ctx) {
    ctx.fillStyle = '#0b1021';
    ctx.fillRect(0, 0, 320, 240);

    // Звёзды
    ctx.fillStyle = '#8fa1c7';
    const stars = [[30, 24], [75, 42], [140, 18], [210, 35], [275, 22], [295, 58], [50, 70]];
    stars.forEach(([x, y]) => ctx.fillRect(x, y, 2, 2));

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('Тот самый декабрь', 160, 82);

    ctx.fillStyle = '#f29ca9';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('Максим & Соня', 160, 106);

    if (Math.floor(Date.now() / 450) % 2 === 0) {
      ctx.fillStyle = '#2b3759';
      ctx.fillRect(78, 152, 164, 28);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(78, 152, 164, 28);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('Начать историю [A]', 160, 166);
    }
  }

  renderIntro(ctx) {
    const ch = this.data.chapters[this.currentChapterId];
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, 320, 240);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#8fa1c7';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(ch.date, 160, 100);

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(ch.title, 160, 126);
  }

  renderCutscene(ctx) {
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, 320, 240);

    const img = this.assets.getImage('kiss_park');
    if (img) {
      ctx.drawImage(img, 40, 22, 240, 160);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 22, 240, 160);
    }

    // Парящие сердечки
    ctx.fillStyle = '#ff5e7e';
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    const offset = Math.sin(this.cutsceneTimer * 3) * 4;
    ctx.fillText('♥', 60, 40 + offset);
    ctx.fillText('♥', 260, 44 - offset);

    ctx.fillStyle = '#f4f1ea';
    ctx.font = '10px monospace';
    ctx.fillText('18 декабря · Первый поцелуй под снегом', 160, 200);

    if (this.cutsceneTimer >= 3.5) {
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('[A] Продолжить', 160, 222);
    }
  }

  openEnding() {
    this.mode = 'ending';
    this.endingHeartClicks = 0;
    this.showSecretMsg = false;
    this.audio.playBgm('bgm_love');
  }

  handleCanvasTap(x, y) {
    if (this.mode === 'ending') {
      // Область сердечка на открытке (центр ~160, 40)
      if (x >= 136 && x <= 184 && y >= 20 && y <= 60) {
        this.endingHeartClicks++;
        this.audio.playSfx('sfx_heart');
        if (this.endingHeartClicks >= 5) {
          this.showSecretMsg = true;
        }
      }
    }
  }

  renderDormFade(ctx) {
    const ch = this.data.chapters.ch4;
    const bg = this.assets.getImage(ch.bg);
    if (bg) ctx.drawImage(bg, 0, 0, 320, 240);

    // Снегопад за окном / поверх
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    for (const s of this.snowflakes) {
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }

    // Мягкое затемнение
    const alpha = Math.min(0.82, this.dormFadeTimer / 3.0);
    ctx.fillStyle = `rgba(10, 8, 20, ${alpha})`;
    ctx.fillRect(0, 0, 320, 240);

    // Тёплое свечение гирлянды сверху
    for (let x = 24; x < 300; x += 28) {
      ctx.fillStyle = x % 56 === 24 ? '#ffd580' : '#ff9e7d';
      ctx.fillRect(x, 12, 4, 4);
    }

    // Парящие сердечки
    ctx.fillStyle = '#ff5e7e';
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    const dy = (this.dormFadeTimer * 12) % 40;
    ctx.fillText('♥', 120, 140 - dy);
    ctx.fillText('♥', 200, 155 - dy);

    if (this.dormFadeTimer >= 4.0) {
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('[A] Открыть финальную открытку', 160, 218);
    }
  }

  renderEnding(ctx) {
    const bg = this.assets.getImage('bg_ending');
    if (bg) {
      ctx.drawImage(bg, 0, 0, 320, 240);
    } else {
      ctx.fillStyle = '#141c33';
      ctx.fillRect(0, 0, 320, 240);
    }

    ctx.fillStyle = 'rgba(11, 16, 33, 0.72)';
    ctx.fillRect(14, 14, 292, 212);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 292, 212);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Кликабельное сердечко (пасхалка)
    ctx.fillStyle = '#ff5e7e';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('♥', 160, 36);

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('Наша открытка', 160, 58);

    ctx.fillStyle = '#7dc4ff';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('03.12 · 18.12 · 28.12 · 06.01', 160, 78);

    // Послание Максима из data/scenes.json
    const msg = this.showSecretMsg
      ? this.data.ending.secretMessage
      : this.data.ending.message;
    ctx.fillStyle = this.showSecretMsg ? '#f29ca9' : '#f4f1ea';
    ctx.font = '9px monospace';
    const lines = this.dialogue.wrapText(ctx, msg, 260);
    lines.forEach((l, i) => {
      ctx.fillText(l, 160, 106 + i * 13);
    });

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('[A] Переиграть с начала', 160, 206);
  }
}
