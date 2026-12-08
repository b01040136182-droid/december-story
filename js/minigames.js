export class TelegramBotMinigame {
  constructor(assets, audio, data, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.data = data;
    this.onComplete = onComplete;

    this.phase = 'profiles'; // 'profiles' | 'pick_msg' | 'time_skip' | 'chat'
    this.profileIndex = 0;
    this.btnIndex = 0; // 0 = Пропустить, 1 = Написать
    this.msgIndex = 0;
    this.timeSkipTimer = 0;
    this.chatIndex = 0;
    this.selectedFirstMsg = '';
    this.chatHistory = [];
  }

  update(dt, input) {
    if (this.phase === 'profiles') {
      const profiles = this.data.profiles;
      const current = profiles[this.profileIndex];

      if (input.justPressed('left') || input.justPressed('up')) {
        this.btnIndex = 0;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('right') || input.justPressed('down')) {
        this.btnIndex = 1;
        this.audio.playSfx('sfx_blip');
      }

      if (input.justPressed('action')) {
        if (current.isSonya) {
          if (this.btnIndex === 1) {
            this.audio.playSfx('sfx_heart');
            this.phase = 'pick_msg';
            this.msgIndex = 0;
          } else {
            // Соню нельзя пропустить :)
            this.btnIndex = 1;
            this.audio.playSfx('sfx_blip');
          }
        } else {
          this.audio.playSfx('sfx_blip');
          this.profileIndex++;
          this.btnIndex = 0;
        }
      }
    } else if (this.phase === 'pick_msg') {
      const options = this.data.firstMessages;
      if (input.justPressed('up')) {
        this.msgIndex = (this.msgIndex - 1 + options.length) % options.length;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('down')) {
        this.msgIndex = (this.msgIndex + 1) % options.length;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('action')) {
        this.selectedFirstMsg = options[this.msgIndex];
        this.chatHistory.push({ from: 'max', text: this.selectedFirstMsg });
        this.audio.playSfx('sfx_msg');
        this.phase = 'time_skip';
        this.timeSkipTimer = 0;
      }
    } else if (this.phase === 'time_skip') {
      this.timeSkipTimer += dt;
      if (this.timeSkipTimer >= 2.6 || (this.timeSkipTimer >= 0.8 && input.justPressed('action'))) {
        this.phase = 'chat';
        this.chatIndex = 0;
        this.pushNextChatLine();
      }
    } else if (this.phase === 'chat') {
      if (input.justPressed('action')) {
        if (this.chatIndex < this.data.chatReplies.length) {
          this.pushNextChatLine();
        } else {
          this.onComplete();
        }
      }
    }
  }

  pushNextChatLine() {
    if (this.chatIndex < this.data.chatReplies.length) {
      const line = this.data.chatReplies[this.chatIndex];
      this.chatHistory.push(line);
      this.chatIndex++;
      this.audio.playSfx('sfx_msg');
    }
  }

  render(ctx) {
    // Рамка телефона
    ctx.fillStyle = '#0e1628';
    ctx.fillRect(24, 12, 272, 216);
    ctx.strokeStyle = '#596c9e';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 12, 272, 216);

    // Шапка Telegram-бота
    ctx.fillStyle = '#1f3354';
    ctx.fillRect(26, 14, 268, 22);
    ctx.fillStyle = '#7dc4ff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('✈ Бот знакомств · Декабрь', 34, 25);

    if (this.phase === 'profiles') {
      this.renderProfile(ctx);
    } else if (this.phase === 'pick_msg') {
      this.renderPickMsg(ctx);
    } else if (this.phase === 'time_skip') {
      this.renderTimeSkip(ctx);
    } else if (this.phase === 'chat') {
      this.renderChat(ctx);
    }
  }

  renderProfile(ctx) {
    const profile = this.data.profiles[this.profileIndex];

    // Аватар / портрет
    ctx.fillStyle = '#17233b';
    ctx.fillRect(36, 46, 68, 68);
    ctx.strokeStyle = '#476191';
    ctx.lineWidth = 1;
    ctx.strokeRect(36, 46, 68, 68);

    if (profile.portrait) {
      const img = this.assets.getImage(profile.portrait);
      if (img) ctx.drawImage(img, 38, 48, 64, 64);
    } else {
      ctx.fillStyle = '#8fa1c7';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(profile.avatarText || '?', 70, 80);
    }

    // Имя и описание
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(profile.name, 114, 48);

    ctx.fillStyle = '#e8ecf5';
    ctx.font = '9px monospace';
    const lines = this.wrapText(ctx, profile.bio, 170);
    lines.forEach((l, i) => {
      ctx.fillText(l, 114, 66 + i * 12);
    });

    // Кнопки
    const btns = [
      { label: 'Пропустить', x: 40, w: 105 },
      { label: 'Написать ❤', x: 175, w: 105 }
    ];
    btns.forEach((b, i) => {
      const selected = this.btnIndex === i;
      ctx.fillStyle = selected ? (i === 1 ? '#b53048' : '#3d4d7a') : '#1c2640';
      ctx.fillRect(b.x, 182, b.w, 28);
      ctx.strokeStyle = selected ? '#ffd580' : '#475985';
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(b.x, 182, b.w, 28);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, 196);
    });
  }

  renderPickMsg(ctx) {
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Выбери первое сообщение для Сони:', 36, 46);

    const options = this.data.firstMessages;
    options.forEach((msg, i) => {
      const y = 68 + i * 48;
      const selected = this.msgIndex === i;
      ctx.fillStyle = selected ? '#273b61' : '#151f36';
      ctx.fillRect(34, y, 252, 40);
      ctx.strokeStyle = selected ? '#ffd580' : '#3a4b73';
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(34, y, 252, 40);

      ctx.fillStyle = '#f4f1ea';
      ctx.font = '9px monospace';
      const lines = this.wrapText(ctx, msg, 236);
      lines.slice(0, 2).forEach((l, li) => {
        ctx.fillText(l, 42, y + 8 + li * 12);
      });
    });
  }

  renderTimeSkip(ctx) {
    const p = Math.min(1, this.timeSkipTimer / 2.4);
    // Плавная смена неба: ночь -> рассвет -> день -> вечер
    const r = Math.floor(15 + Math.sin(p * Math.PI) * 90);
    const g = Math.floor(22 + Math.sin(p * Math.PI) * 70);
    const b = Math.floor(45 + Math.sin(p * Math.PI) * 95);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(26, 36, 268, 190);

    // Солнце/луна по дуге
    const sunX = 40 + p * 240;
    const sunY = 140 - Math.sin(p * Math.PI) * 75;
    ctx.fillStyle = p < 0.25 || p > 0.8 ? '#f4f1ea' : '#ffd580';
    ctx.fillRect(sunX - 6, sunY - 6, 12, 12);

    ctx.fillStyle = 'rgba(11, 16, 33, 0.75)';
    ctx.fillRect(60, 102, 200, 32);
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Прошли сутки…', 160, 118);
  }

  renderChat(ctx) {
    const visible = this.chatHistory.slice(-4);
    let y = 44;
    for (const item of visible) {
      const isMax = item.from === 'max';
      const lines = this.wrapText(ctx, item.text, 190);
      const boxH = 12 + lines.length * 11;
      const boxX = isMax ? 88 : 34;

      ctx.fillStyle = isMax ? '#2b5278' : '#1e2c4a';
      ctx.fillRect(boxX, y, 198, boxH);
      ctx.strokeStyle = isMax ? '#5c93c7' : '#4a6191';
      ctx.lineWidth = 1;
      ctx.strokeRect(boxX, y, 198, boxH);

      ctx.fillStyle = '#f4f1ea';
      ctx.font = '9px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => {
        ctx.fillText(l, boxX + 6, y + 6 + i * 11);
      });

      y += boxH + 6;
    }

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const hint = this.chatIndex < this.data.chatReplies.length ? '[A] Далее' : '[A] Встретиться!';
    ctx.fillText(hint, 160, 222);
  }

  wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
}


export class CatchMomentMinigame {
  constructor(audio, onComplete) {
    this.audio = audio;
    this.onComplete = onComplete;

    this.hits = 0;
    this.targetHits = 3;
    this.pos = 0.1; // 0..1
    this.dir = 1;
    this.speed = 0.85;
    this.feedback = 'Поймай момент — нажми [A] в центре!';
    this.missReplies = [
      'Ой, чуть поспешил… Ещё разок!',
      'Снежинка на нос упала! Пробуем снова.',
      'Почти! Сердце бьётся быстрее…'
    ];
    this.missIdx = 0;
  }

  update(dt, input) {
    this.pos += this.dir * this.speed * dt;
    if (this.pos >= 1) {
      this.pos = 1;
      this.dir = -1;
    } else if (this.pos <= 0) {
      this.pos = 0;
      this.dir = 1;
    }

    if (input.justPressed('action')) {
      if (this.pos >= 0.38 && this.pos <= 0.62) {
        this.hits++;
        this.audio.playSfx('sfx_heart');
        this.feedback = `Есть! (${this.hits}/${this.targetHits})`;
        if (this.hits >= this.targetHits) {
          this.onComplete();
        }
      } else {
        this.audio.playSfx('sfx_blip');
        this.feedback = this.missReplies[this.missIdx % this.missReplies.length];
        this.missIdx++;
      }
    }
  }

  render(ctx) {
    // Полупрозрачная плашка снизу экрана
    ctx.fillStyle = 'rgba(11, 16, 33, 0.9)';
    ctx.fillRect(24, 148, 272, 74);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 148, 272, 74);

    // Счётчик сердечек
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#f29ca9';
    let hearts = '';
    for (let i = 0; i < this.targetHits; i++) {
      hearts += i < this.hits ? '♥ ' : '♡ ';
    }
    ctx.fillText(`Поймать момент: ${hearts.trim()}`, 160, 163);

    // Горизонтальная полоса
    const barX = 48;
    const barY = 178;
    const barW = 224;
    const barH = 14;

    ctx.fillStyle = '#1b2642';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#596c9e';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);

    // Подсвеченная зона в центре (0.38..0.62)
    const zoneX = barX + barW * 0.38;
    const zoneW = barW * 0.24;
    ctx.fillStyle = 'rgba(242, 156, 169, 0.35)';
    ctx.fillRect(zoneX, barY + 1, zoneW, barH - 2);
    ctx.strokeStyle = '#ffd580';
    ctx.strokeRect(zoneX, barY + 1, zoneW, barH - 2);

    // Движущееся сердечко
    const hx = barX + this.pos * barW;
    ctx.fillStyle = '#ff5e7e';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('♥', hx, barY + barH / 2 + 1);

    // Реплика / подсказка
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '9px monospace';
    ctx.fillText(this.feedback, 160, 207);
  }
}


export class OfficialTogetherMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.phase = 'choose'; // 'choose' | 'typing' | 'reply1' | 'reply2' | 'badge'
    this.choiceIdx = 0;
    this.timer = 0;
    this.options = [
      'Слушай, кажется, пора назвать вещи своими именами: я твой парень, а ты моя девушка ♥',
      'Официальное заявление! С сегодняшнего дня я твой парень, а ты моя девушка :)'
    ];
    this.sentText = '';
  }

  update(dt, input) {
    if (this.phase === 'choose') {
      if (input.justPressed('up') || input.justPressed('down')) {
        this.choiceIdx = 1 - this.choiceIdx;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('action')) {
        this.sentText = this.options[this.choiceIdx];
        this.audio.playSfx('sfx_msg');
        this.phase = 'typing';
        this.timer = 0;
      }
    } else if (this.phase === 'typing') {
      this.timer += dt;
      if (this.timer >= 2.0 || (this.timer >= 0.6 && input.justPressed('action'))) {
        this.audio.playSfx('sfx_msg');
        this.phase = 'reply1';
      }
    } else if (this.phase === 'reply1') {
      if (input.justPressed('action')) {
        this.audio.playSfx('sfx_msg');
        this.phase = 'reply2';
      }
    } else if (this.phase === 'reply2') {
      if (input.justPressed('action')) {
        this.audio.playSfx('sfx_heart');
        this.audio.playBgm('bgm_love');
        this.phase = 'badge';
      }
    } else if (this.phase === 'badge') {
      if (input.justPressed('action')) {
        this.onComplete();
      }
    }
  }

  render(ctx) {
    if (this.phase === 'choose') {
      ctx.fillStyle = 'rgba(14, 22, 40, 0.96)';
      ctx.fillRect(20, 26, 280, 188);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 26, 280, 188);

      ctx.fillStyle = '#7dc4ff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('✈ Написать Соне:', 32, 38);

      this.options.forEach((opt, i) => {
        const y = 62 + i * 64;
        const sel = this.choiceIdx === i;
        ctx.fillStyle = sel ? '#273b61' : '#151f36';
        ctx.fillRect(30, y, 260, 52);
        ctx.strokeStyle = sel ? '#ffd580' : '#3a4b73';
        ctx.lineWidth = sel ? 2 : 1;
        ctx.strokeRect(30, y, 260, 52);

        ctx.fillStyle = '#f4f1ea';
        ctx.font = '9px monospace';
        const lines = this.wrapText(ctx, opt, 244);
        lines.slice(0, 3).forEach((l, li) => {
          ctx.fillText(l, 38, y + 8 + li * 13);
        });
      });

      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[A] Отправить', 160, 198);
      return;
    }

    // Комната Сони на фоне
    const gfBg = this.assets.getImage('bg_gf_room');
    if (gfBg) {
      ctx.drawImage(gfBg, 0, 0, 320, 240);
    }

    if (this.phase === 'typing') {
      ctx.fillStyle = 'rgba(13, 18, 36, 0.9)';
      ctx.fillRect(50, 96, 220, 44);
      ctx.strokeStyle = '#7dc4ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(50, 96, 220, 44);
      ctx.fillStyle = '#f4f1ea';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Соня печатает…', 160, 118);
      return;
    }

    if (this.phase === 'reply1' || this.phase === 'reply2') {
      const portraitKey = this.phase === 'reply1' ? 'gf_surprised' : 'gf_blush';
      const text =
        this.phase === 'reply1'
          ? 'Ого!! Максим, ты серьёзно?! У меня аж сердце ёкнуло!'
          : 'Я так рада это слышать! Конечно да! ♥';

      ctx.fillStyle = 'rgba(13, 18, 36, 0.94)';
      ctx.fillRect(8, 164, 304, 68);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 164, 304, 68);

      const img = this.assets.getImage(portraitKey);
      if (img) {
        ctx.drawImage(img, 16, 174, 48, 48);
        ctx.strokeStyle = '#596c9e';
        ctx.lineWidth = 1;
        ctx.strokeRect(16, 174, 48, 48);
      }

      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Соня', 72, 172);

      ctx.fillStyle = '#f4f1ea';
      ctx.font = '10px monospace';
      const lines = this.wrapText(ctx, text, 230);
      lines.forEach((l, i) => {
        ctx.fillText(l, 72, 186 + i * 13);
      });
      return;
    }

    if (this.phase === 'badge') {
      ctx.fillStyle = 'rgba(11, 16, 33, 0.85)';
      ctx.fillRect(0, 0, 320, 240);

      ctx.fillStyle = '#1b2642';
      ctx.fillRect(36, 76, 248, 84);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 76, 248, 84);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ff5e7e';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('♥ Вместе с 28 декабря ♥', 160, 108);

      ctx.fillStyle = '#f4f1ea';
      ctx.font = '9px monospace';
      ctx.fillText('[A] Продолжить к Главе 4', 160, 138);
    }
  }

  wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
}
