export class TelegramBotMinigame {
  constructor(assets, audio, data, onComplete, options = {}) {
    this.assets = assets;
    this.audio = audio;
    this.data = data;
    this.onComplete = onComplete;

    // mode: 'boy_send' (анкеты + выбор сообщения + 24 часа) | 'girl_chat' (переписка за Соню)
    this.mode = options.mode || 'boy_send';
    this.selectedMessage = options.initialMessage || data.firstMessages[0];

    this.phase = this.mode === 'girl_chat' ? 'chat' : 'profiles';
    this.profileIndex = 0;
    this.btnIndex = 0; // 0 = Пропустить, 1 = Написать
    this.msgIndex = 0;
    this.timeSkipTimer = 0;
    this.chatIndex = 0;
    this.chatHistory = [];
    this.noticeText = '';
    this.noticeTimer = 0;

    if (this.mode === 'girl_chat') {
      this.chatHistory = [{ from: 'max', text: this.selectedMessage }];
      this.audio.playSfx('sfx_msg');
    }
  }

  handleTap(cx, cy) {
    if (this.phase === 'profiles') {
      if (cx >= 42 && cx <= 172 && cy >= 492 && cy <= 540) {
        this.btnIndex = 0;
        this.confirmProfileAction();
        return;
      }
      if (cx >= 188 && cx <= 318 && cy >= 492 && cy <= 540) {
        this.btnIndex = 1;
        this.confirmProfileAction();
        return;
      }
    } else if (this.phase === 'pick_msg') {
      const options = this.data.firstMessages;
      for (let i = 0; i < options.length; i++) {
        const y = 186 + i * 96;
        if (cx >= 38 && cx <= 322 && cy >= y && cy <= y + 82) {
          this.msgIndex = i;
          this.sendSelectedMessage();
          return;
        }
      }
    } else if (this.phase === 'time_skip') {
      if (this.timeSkipTimer >= 0.7) {
        this.finishBoySend();
      }
    } else if (this.phase === 'chat') {
      this.advanceChat();
    }
  }

  confirmProfileAction() {
    const current = this.data.profiles[this.profileIndex];
    if (current.isSonya) {
      if (this.btnIndex === 1) {
        this.audio.playSfx('sfx_heart');
        this.phase = 'pick_msg';
        this.msgIndex = 0;
      } else {
        this.audio.playSfx('sfx_blip');
        this.noticeText = 'Не-не, Соню точно нельзя пропускать! ❤';
        this.noticeTimer = 2.0;
        this.btnIndex = 1;
      }
    } else {
      if (this.btnIndex === 1) {
        this.audio.playSfx('sfx_blip');
        this.noticeText = current.rejectHint || 'Хм, кажется, это не совсем то. Листаем дальше!';
        this.noticeTimer = 1.8;
      } else {
        this.audio.playSfx('sfx_blip');
        this.profileIndex++;
        this.noticeText = '';
        this.btnIndex = this.data.profiles[this.profileIndex]?.isSonya ? 1 : 0;
      }
    }
  }

  sendSelectedMessage() {
    this.selectedMessage = this.data.firstMessages[this.msgIndex];
    this.audio.playSfx('sfx_msg');
    this.phase = 'time_skip';
    this.timeSkipTimer = 0;
  }

  finishBoySend() {
    this.audio.playSfx('sfx_msg');
    this.onComplete(this.selectedMessage);
  }

  advanceChat() {
    if (this.chatIndex < this.data.chatReplies.length) {
      const line = this.data.chatReplies[this.chatIndex];
      this.chatHistory.push(line);
      this.chatIndex++;
      this.audio.playSfx('sfx_msg');
    } else {
      this.audio.playSfx('sfx_heart');
      this.onComplete(this.selectedMessage);
    }
  }

  update(dt, input) {
    if (this.noticeTimer > 0) {
      this.noticeTimer = Math.max(0, this.noticeTimer - dt);
      if (this.noticeTimer === 0) this.noticeText = '';
    }

    if (this.phase === 'profiles') {
      if (input.justPressed('left') || input.justPressed('up')) {
        this.btnIndex = 0;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('right') || input.justPressed('down')) {
        this.btnIndex = 1;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('action')) {
        this.confirmProfileAction();
      }
    } else if (this.phase === 'pick_msg') {
      const len = this.data.firstMessages.length;
      if (input.justPressed('up')) {
        this.msgIndex = (this.msgIndex - 1 + len) % len;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('down')) {
        this.msgIndex = (this.msgIndex + 1) % len;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('action')) {
        this.sendSelectedMessage();
      }
    } else if (this.phase === 'time_skip') {
      this.timeSkipTimer += dt;
      if (this.timeSkipTimer >= 2.5 || (this.timeSkipTimer >= 0.7 && input.justPressed('action'))) {
        this.finishBoySend();
      }
    } else if (this.phase === 'chat') {
      if (input.justPressed('action')) {
        this.advanceChat();
      }
    }
  }

  render(ctx) {
    const bg = this.assets.getImage('bg_telegram');
    if (bg) {
      ctx.drawImage(bg, 0, 0, 360, 640);
    } else {
      ctx.fillStyle = '#0e1628';
      ctx.fillRect(0, 0, 360, 640);
    }

    ctx.fillStyle = '#142033';
    ctx.fillRect(26, 106, 308, 470);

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
    const total = this.data.profiles.length;

    ctx.fillStyle = '#7dc4ff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Анкета ${this.profileIndex + 1} из ${total}`, 180, 124);

    ctx.fillStyle = '#1b2b44';
    ctx.fillRect(38, 140, 284, 332);
    ctx.strokeStyle = profile.isSonya ? '#ff7b9c' : '#43608a';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 140, 284, 332);

    const avX = 100;
    const avY = 156;
    const avSize = 160;
    ctx.fillStyle = '#101a2b';
    ctx.fillRect(avX, avY, avSize, avSize);

    if (profile.isSonya) {
      this.assets.drawPortrait(ctx, 'gf_smile', avX, avY, avSize, false);
    } else if (profile.avatarKey) {
      const avImg = this.assets.getImage(profile.avatarKey);
      if (avImg) ctx.drawImage(avImg, avX, avY, avSize, avSize);
    }

    ctx.strokeStyle = profile.isSonya ? '#ffd580' : '#5878a8';
    ctx.lineWidth = 2;
    ctx.strokeRect(avX, avY, avSize, avSize);

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(profile.name, 180, 328);

    ctx.fillStyle = '#eaf0fa';
    ctx.font = '11px monospace';
    const bioLines = this.wrapText(ctx, profile.bio, 256);
    bioLines.slice(0, 4).forEach((l, i) => {
      ctx.fillText(l, 180, 354 + i * 16);
    });

    if (this.noticeText) {
      ctx.fillStyle = '#ff9eb5';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(this.noticeText, 180, 444);
    }

    const btns = [
      { label: '👎 Пропустить', x: 42, w: 130 },
      { label: '❤ Написать', x: 188, w: 130 }
    ];
    btns.forEach((b, i) => {
      const sel = this.btnIndex === i;
      ctx.fillStyle = sel ? (i === 1 ? '#c43b57' : '#3a5178') : '#1c2a42';
      ctx.fillRect(b.x, 492, b.w, 46);
      ctx.strokeStyle = sel ? '#ffd580' : '#4a628a';
      ctx.lineWidth = sel ? 2.5 : 1.5;
      ctx.strokeRect(b.x, 492, b.w, 46);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, 515);
    });
  }

  renderPickMsg(ctx) {
    ctx.fillStyle = '#1b2b44';
    ctx.fillRect(38, 118, 284, 54);
    ctx.strokeStyle = '#ff7b9c';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 118, 284, 54);

    this.assets.drawPortrait(ctx, 'gf_smile', 46, 123, 44, false);
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Соня, 19 ❤', 100, 126);
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '10px monospace';
    ctx.fillText('Выбери первое сообщение:', 100, 146);

    const options = this.data.firstMessages;
    options.forEach((msg, i) => {
      const y = 186 + i * 96;
      const sel = this.msgIndex === i;
      ctx.fillStyle = sel ? '#28456e' : '#19273d';
      ctx.fillRect(38, y, 284, 82);
      ctx.strokeStyle = sel ? '#ffd580' : '#3e577d';
      ctx.lineWidth = sel ? 2.5 : 1.5;
      ctx.strokeRect(38, y, 284, 82);

      ctx.fillStyle = '#ffffff';
      ctx.font = '11px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = this.wrapText(ctx, msg, 260);
      lines.slice(0, 4).forEach((l, li) => {
        ctx.fillText(l, 50, y + 12 + li * 16);
      });
    });

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('[A] или тап — Отправить', 180, 520);
  }

  renderTimeSkip(ctx) {
    const p = Math.min(1, this.timeSkipTimer / 2.2);
    const r = Math.floor(16 + Math.sin(p * Math.PI) * 75);
    const g = Math.floor(24 + Math.sin(p * Math.PI) * 65);
    const b = Math.floor(48 + Math.sin(p * Math.PI) * 90);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(26, 106, 308, 470);

    const cx = 56 + p * 248;
    const cy = 280 - Math.sin(p * Math.PI) * 110;
    ctx.fillStyle = p < 0.25 || p > 0.78 ? '#f4f1ea' : '#ffd580';
    ctx.fillRect(cx - 12, cy - 12, 24, 24);

    ctx.fillStyle = 'rgba(13, 18, 36, 0.85)';
    ctx.fillRect(46, 310, 268, 72);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(46, 310, 268, 72);

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Прошло 24 часа…', 180, 336);

    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText('Тем временем у Сони дома…', 180, 362);
  }

  renderChat(ctx) {
    // Заголовок чата с Максимом (смотрим глазами Сони!)
    ctx.fillStyle = '#1b2b44';
    ctx.fillRect(26, 106, 308, 42);
    this.assets.drawPortrait(ctx, 'hero_smile', 36, 111, 32, false);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Максим', 78, 121);
    ctx.fillStyle = '#7dc4ff';
    ctx.font = '10px monospace';
    ctx.fillText('в сети', 78, 136);

    const visible = this.chatHistory.slice(-5);
    let y = 160;
    for (const item of visible) {
      // Глазами Сони: сообщения Сони справа, сообщения Максима слева!
      const isGirl = item.from === 'gf';
      ctx.font = '11px monospace';
      const lines = this.wrapText(ctx, item.text, 210);
      const boxH = 16 + lines.length * 15;
      const boxW = 228;
      const boxX = isGirl ? 96 : 36;

      ctx.fillStyle = isGirl ? '#2b5278' : '#1f2e47';
      ctx.fillRect(boxX, y, boxW, boxH);
      ctx.strokeStyle = isGirl ? '#5d95cc' : '#4a648f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, y, boxW, boxH);

      ctx.fillStyle = '#f4f1ea';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => {
        ctx.fillText(l, boxX + 9, y + 8 + i * 15);
      });

      y += boxH + 10;
    }

    ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
    ctx.fillRect(36, 526, 288, 38);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 526, 288, 38);

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const hint = this.chatIndex < this.data.chatReplies.length ? '[A] или тап — Ответить' : '[A] Пора собираться на встречу! ♥';
    ctx.fillText(hint, 180, 545);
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
  constructor(assets, audio, onHit, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onHit = onHit;
    this.onComplete = onComplete;

    this.hits = 0;
    this.targetHits = 3;
    this.pos = 0.12;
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

  handleTap() {
    this.tryHit();
  }

  tryHit() {
    if (this.pos >= 0.37 && this.pos <= 0.63) {
      this.hits++;
      this.audio.playSfx('sfx_heart');
      this.feedback = `Есть! (${this.hits}/${this.targetHits})`;
      if (this.onHit) this.onHit(this.hits);
      if (this.hits >= this.targetHits) {
        this.onComplete();
      }
    } else {
      this.audio.playSfx('sfx_blip');
      this.feedback = this.missReplies[this.missIdx % this.missReplies.length];
      this.missIdx++;
    }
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
      this.tryHit();
    }
  }

  render(ctx) {
    const boxX = 18;
    const boxY = 492;
    const boxW = 324;
    const boxH = 114;

    ctx.fillStyle = 'rgba(13, 18, 36, 0.93)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // Счётчик сердечек
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#ff9eb5';
    let hearts = '';
    for (let i = 0; i < this.targetHits; i++) {
      hearts += i < this.hits ? '♥ ' : '♡ ';
    }
    ctx.fillText(`Поймать момент: ${hearts.trim()}`, 180, boxY + 22);

    // Горизонтальная полоса
    const barX = 42;
    const barY = boxY + 46;
    const barW = 276;
    const barH = 22;

    ctx.fillStyle = '#1b2642';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#596c9e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    // Подсвеченная зона в центре (0.37..0.63)
    const zoneX = barX + barW * 0.37;
    const zoneW = barW * 0.26;
    ctx.fillStyle = 'rgba(255, 123, 156, 0.35)';
    ctx.fillRect(zoneX, barY + 1, zoneW, barH - 2);
    ctx.strokeStyle = '#ffd580';
    ctx.strokeRect(zoneX, barY + 1, zoneW, barH - 2);

    // Движущееся пиксельное сердечко из UI_Interactions.png
    const hx = barX + this.pos * barW;
    this.assets.drawIcon(ctx, 0, 0, hx - 14, barY - 3, 28, 28);

    // Подсказка
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '11px monospace';
    ctx.fillText(this.feedback, 180, boxY + 90);
  }
}
