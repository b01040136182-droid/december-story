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


export class CocoaMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.flavors = [
      { id: 'classic', title: 'Классический какао', desc: 'Тёплый, густой, как в детстве', color: '#7a4526', mugColor: '#b8324f', mugShade: '#871f37', iconKey: null },
      { id: 'caramel', title: 'С солёной карамелью', desc: 'Нежный и сладкий зимний вкус', color: '#a8642d', mugColor: '#e6d3b3', mugShade: '#bfa682', iconKey: 'cocoa_caramel' },
      { id: 'cinnamon', title: 'С корицей и ванилью', desc: 'Пряный аромат новогодней ярмарки', color: '#8c4b32', mugColor: '#256147', mugShade: '#17402e', iconKey: 'cocoa_cinnamon' }
    ];
    this.flavorIndex = 0;
    this.phase = 'flavor'; // 'flavor' | 'marshmallow' | 'done'
    this.chosenFlavor = this.flavors[0];

    // Мини-игра ловли маршмеллоу в кружку
    this.mugX = 180;
    this.mugY = 420;
    this.mugW = 78;
    this.caught = 0;
    this.targetCaught = 3;

    this.marshX = 180;
    this.marshY = 224;
    this.marshDir = 1;
    this.marshSpeed = 165;
    this.dropping = false;
    this.dropVy = 0;

    this.feedback = 'Нажми [A] или тапни — брось маршмеллоу!';
    this.particles = [];
    this.hearts = [];
    this.doneTimer = 0;
    this.animTime = 0;
  }

  handleTap(cx, cy) {
    if (this.phase === 'flavor') {
      for (let i = 0; i < this.flavors.length; i++) {
        const y = 196 + i * 98;
        if (cx >= 32 && cx <= 328 && cy >= y && cy <= y + 82) {
          this.flavorIndex = i;
          this.confirmFlavor();
          return;
        }
      }
    } else if (this.phase === 'marshmallow') {
      this.dropMarshmallow();
    } else if (this.phase === 'done' && this.doneTimer >= 0.4) {
      this.onComplete(this.chosenFlavor.title);
    }
  }

  confirmFlavor() {
    this.chosenFlavor = this.flavors[this.flavorIndex];
    this.audio.playSfx('sfx_blip');
    this.phase = 'marshmallow';
  }

  dropMarshmallow() {
    if (this.dropping || this.phase !== 'marshmallow') return;
    this.dropping = true;
    this.dropVy = 60;
    this.audio.playSfx('sfx_blip');
  }

  spawnParticles(x, y, liquidColor) {
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - 4,
        vy: -35 - Math.random() * 45,
        vx: (Math.random() - 0.5) * 54,
        color: i % 2 === 0 ? '#ffd580' : liquidColor || '#fff5f8',
        size: i % 3 === 0 ? 4 : 3,
        life: 0.65 + Math.random() * 0.35
      });
    }
    this.hearts.push({ x: x - 11, y: y - 16, vy: -26, life: 1.0 });
  }

  update(dt, input) {
    this.animTime += dt;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i];
      h.y += h.vy * dt;
      h.life -= dt;
      if (h.life <= 0) this.hearts.splice(i, 1);
    }

    if (this.phase === 'flavor') {
      if (input.justPressed('up')) {
        this.flavorIndex = (this.flavorIndex - 1 + this.flavors.length) % this.flavors.length;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('down')) {
        this.flavorIndex = (this.flavorIndex + 1) % this.flavors.length;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('action')) {
        this.confirmFlavor();
      }
      return;
    }

    if (this.phase === 'marshmallow') {
      if (!this.dropping) {
        this.marshX += this.marshDir * this.marshSpeed * dt;
        if (this.marshX >= 292) {
          this.marshX = 292;
          this.marshDir = -1;
        } else if (this.marshX <= 68) {
          this.marshX = 68;
          this.marshDir = 1;
        }
        if (input.justPressed('action')) {
          this.dropMarshmallow();
        }
      } else {
        this.dropVy += 680 * dt;
        this.marshY += this.dropVy * dt;

        // Проверка попадания в кружку
        if (this.marshY >= this.mugY - 10 && this.marshY <= this.mugY + 22) {
          if (Math.abs(this.marshX - this.mugX) <= this.mugW / 2 - 4) {
            this.caught++;
            this.dropping = false;
            this.marshY = 224;
            this.audio.playSfx('sfx_heart');
            this.spawnParticles(this.mugX, this.mugY - 6, this.chosenFlavor.color);
            if (this.caught >= this.targetCaught) {
              this.phase = 'done';
              this.doneTimer = 0;
              this.feedback = 'Идеальный горячий шоколад готов! ♥';
            } else {
              this.feedback = `Бульк! Отлично (${this.caught}/${this.targetCaught})`;
            }
            return;
          }
        }

        if (this.marshY > 474) {
          this.dropping = false;
          this.marshY = 224;
          this.audio.playSfx('sfx_blip');
          this.feedback = 'Ой, мимо! Пробуем ещё разок :)';
        }
      }
      return;
    }

    if (this.phase === 'done') {
      this.doneTimer += dt;
      if (this.doneTimer >= 1.5 || (this.doneTimer >= 0.4 && input.justPressed('action'))) {
        this.onComplete(this.chosenFlavor.title);
      }
    }
  }

  drawClassicCocoaIcon(ctx, x, y, size) {
    // Тёплый деревянный и боке-фон в точности в стиле остальных иконок
    ctx.fillStyle = '#2d1c16';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#4a2b1d';
    ctx.fillRect(x, y + Math.round(size * 0.65), size, Math.round(size * 0.35));

    // Огоньки боке
    const lights = [
      [0.2, 0.22], [0.46, 0.14], [0.78, 0.2], [0.85, 0.42]
    ];
    lights.forEach(([lx, ly]) => {
      ctx.fillStyle = 'rgba(255, 200, 95, 0.35)';
      ctx.fillRect(x + Math.round(lx * size) - 3, y + Math.round(ly * size) - 3, 7, 7);
      ctx.fillStyle = '#ffe28a';
      ctx.fillRect(x + Math.round(lx * size) - 1, y + Math.round(ly * size) - 1, 3, 3);
    });

    // Пар
    ctx.fillStyle = 'rgba(255, 245, 235, 0.55)';
    ctx.fillRect(x + Math.round(size * 0.42), y + Math.round(size * 0.14), 3, 8);
    ctx.fillRect(x + Math.round(size * 0.56), y + Math.round(size * 0.18), 3, 7);

    // Красная кружка
    const mx = x + Math.round(size * 0.22);
    const my = y + Math.round(size * 0.40);
    const mw = Math.round(size * 0.48);
    const mh = Math.round(size * 0.44);
    ctx.fillStyle = '#b8324f';
    ctx.fillRect(mx, my, mw, mh);
    ctx.fillStyle = '#871f37';
    ctx.fillRect(mx + Math.round(mw * 0.68), my, Math.round(mw * 0.32), mh);
    ctx.fillStyle = '#de5b76';
    ctx.fillRect(mx + 3, my + 4, 4, mh - 8);
    // Ручка
    ctx.strokeStyle = '#b8324f';
    ctx.lineWidth = 3;
    ctx.strokeRect(mx + mw, my + 5, 7, mh - 12);
    // Ободок и какао
    ctx.fillStyle = '#f5ebd9';
    ctx.fillRect(mx - 1, my - 2, mw + 2, 4);
    ctx.fillStyle = '#5c2e14';
    ctx.fillRect(mx + 2, my + 2, mw - 4, 5);
    // Маршмеллоу сверху
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx + 5, my - 5, 7, 6);
    ctx.fillRect(mx + 14, my - 6, 7, 7);
    ctx.fillStyle = '#ffd1dc';
    ctx.fillRect(mx + 5, my, 7, 1);
    ctx.fillRect(mx + 14, my, 7, 1);
  }

  drawPixelMarshmallow(ctx, cx, cy, w = 22, h = 16) {
    const x = Math.round(cx - w / 2);
    const y = Math.round(cy - h / 2);
    // Мягкая обводка
    ctx.fillStyle = '#3b2436';
    ctx.fillRect(x + 2, y - 1, w - 4, 1);
    ctx.fillRect(x + 2, y + h, w - 4, 1);
    ctx.fillRect(x - 1, y + 2, 1, h - 4);
    ctx.fillRect(x + w, y + 2, 1, h - 4);
    // Основа
    ctx.fillStyle = '#fff9fb';
    ctx.fillRect(x, y, w, h);
    // Верхний блик
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 3, y + 2, w - 6, 4);
    // Нижняя розовато-кремовая тень
    ctx.fillStyle = '#f5d0dc';
    ctx.fillRect(x + 1, y + h - 4, w - 2, 4);
    ctx.fillStyle = '#e3b1c3';
    ctx.fillRect(x + w - 4, y + 3, 3, h - 6);
  }

  drawKioskBackdrop(ctx, bx, by, bw, bh) {
    // Уютный тёмно-синий + янтарный фон вечернего киоска
    const grad = ctx.createLinearGradient(0, by, 0, by + bh);
    grad.addColorStop(0, '#121933');
    grad.addColorStop(0.58, '#262038');
    grad.addColorStop(1, '#3b261d');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bw, bh);

    // Огоньки боке на фоне
    const bokeh = [
      [34, 48, 9, 0.16], [92, 72, 12, 0.14], [210, 56, 10, 0.16],
      [252, 88, 8, 0.18], [58, 146, 11, 0.12], [234, 158, 12, 0.13]
    ];
    bokeh.forEach(([ox, oy, r, a]) => {
      ctx.fillStyle = `rgba(255, 198, 92, ${a})`;
      ctx.fillRect(bx + ox - r, by + oy - r, r * 2, r * 2);
      ctx.fillStyle = `rgba(255, 232, 168, ${a * 1.4})`;
      ctx.fillRect(bx + ox - 3, by + oy - 3, 6, 6);
    });

    // Еловая гирлянда сверху с лампочками
    ctx.fillStyle = '#1b4730';
    ctx.fillRect(bx, by, bw, 12);
    ctx.fillStyle = '#256142';
    for (let gx = bx + 4; gx < bx + bw - 8; gx += 16) {
      ctx.fillRect(gx, by + 10, 12, 5);
    }
    for (let lx = bx + 12; lx < bx + bw - 8; lx += 28) {
      const pulse = 0.65 + 0.35 * Math.sin(this.animTime * 3.5 + lx);
      ctx.fillStyle = `rgba(255, 213, 128, ${pulse})`;
      ctx.fillRect(lx, by + 12, 5, 5);
    }

    // Деревянный прилавок снизу
    const counterY = by + bh - 38;
    ctx.fillStyle = '#6b3e24';
    ctx.fillRect(bx, counterY, bw, 38);
    ctx.fillStyle = '#8c5432';
    ctx.fillRect(bx, counterY, bw, 6);
    ctx.fillStyle = '#4a2917';
    ctx.fillRect(bx, counterY + 18, bw, 2);
    ctx.fillRect(bx, counterY + 30, bw, 2);
  }

  drawPixelMug(ctx, cx, my, mw, aligned) {
    const mx = Math.round(cx - mw / 2);
    const mh = 46;
    const fl = this.chosenFlavor;

    // Тень на деревянной стойке
    ctx.fillStyle = 'rgba(20, 10, 8, 0.45)';
    ctx.fillRect(mx + 4, my + mh - 2, mw + 6, 6);

    // Изогнутая ручка
    ctx.fillStyle = fl.mugShade;
    ctx.fillRect(mx + mw, my + 11, 13, 24);
    ctx.fillStyle = fl.mugColor;
    ctx.fillRect(mx + mw, my + 12, 11, 20);
    ctx.fillStyle = '#3b261d';
    ctx.fillRect(mx + mw + 2, my + 17, 5, 10);

    // Основное тело кружки
    ctx.fillStyle = fl.mugColor;
    ctx.fillRect(mx, my + 2, mw, mh - 4);
    ctx.fillRect(mx + 3, my + mh - 2, mw - 6, 2);

    // Тень справа и блик слева
    ctx.fillStyle = fl.mugShade;
    ctx.fillRect(mx + mw - 14, my + 2, 14, mh - 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(mx + 6, my + 12, 5, mh - 20);

    // Слой какао + пенка на ободке
    ctx.fillStyle = aligned ? '#ffd580' : '#f5ebd9';
    ctx.fillRect(mx - 1, my, mw + 2, 4);
    ctx.fillStyle = fl.color;
    ctx.fillRect(mx + 4, my + 4, mw - 8, 8);
    ctx.fillStyle = 'rgba(255, 245, 232, 0.45)';
    ctx.fillRect(mx + 10, my + 6, 18, 2);

    // Маленькое сердечко на кружке
    ctx.fillStyle = '#ffd580';
    ctx.fillRect(mx + Math.round(mw / 2) - 4, my + 23, 3, 3);
    ctx.fillRect(mx + Math.round(mw / 2) + 1, my + 23, 3, 3);
    ctx.fillRect(mx + Math.round(mw / 2) - 3, my + 26, 6, 3);
    ctx.fillRect(mx + Math.round(mw / 2) - 1, my + 29, 2, 2);

    // Пойманные маршмеллоу в кружке
    for (let i = 0; i < this.caught; i++) {
      this.drawPixelMarshmallow(ctx, mx + 17 + i * 21, my + 2, 16, 11);
    }

    // Лёгкий поднимающийся пар
    for (let s = 0; s < 3; s++) {
      const phase = (this.animTime * 1.4 + s * 0.35) % 1;
      const sx = mx + 16 + s * 22 + Math.sin(this.animTime * 3 + s) * 3;
      const sy = my - 8 - phase * 22;
      const alpha = (1 - phase) * 0.42;
      ctx.fillStyle = `rgba(255, 248, 240, ${alpha})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), 4, 6);
    }
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.88)';
    ctx.fillRect(0, 0, 360, 640);

    // Внешняя праздничная панель
    ctx.fillStyle = '#151d36';
    ctx.fillRect(18, 84, 324, 472);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 84, 324, 472);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1;
    ctx.strokeRect(23, 89, 314, 462);

    // Шапка с иконкой кружки вместо эмодзи
    this.drawClassicCocoaIcon(ctx, 36, 102, 24);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('Горячий шоколад для Сони', 68, 114);

    if (this.phase === 'flavor') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cfe2ff';
      ctx.font = '11px monospace';
      ctx.fillText('Выбери вкус напитка:', 180, 152);

      this.flavors.forEach((fl, i) => {
        const y = 196 + i * 98;
        const sel = this.flavorIndex === i;
        ctx.fillStyle = sel ? '#243a63' : '#1a2542';
        ctx.fillRect(32, y, 296, 82);
        ctx.strokeStyle = sel ? '#ffd580' : '#435a85';
        ctx.lineWidth = sel ? 2.5 : 1.5;
        ctx.strokeRect(32, y, 296, 82);

        // Рамка иконки 56x56
        const ix = 44;
        const iy = y + 13;
        const isize = 56;
        const iconImg = fl.iconKey ? this.assets.getImage(fl.iconKey) : null;
        if (iconImg) {
          ctx.drawImage(iconImg, ix, iy, isize, isize);
        } else {
          this.drawClassicCocoaIcon(ctx, ix, iy, isize);
        }
        ctx.strokeStyle = sel ? '#ffd580' : '#738cb8';
        ctx.lineWidth = 2;
        ctx.strokeRect(ix, iy, isize, isize);

        ctx.textAlign = 'left';
        ctx.fillStyle = sel ? '#ffd580' : '#f4e3b8';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`${sel ? '▶ ' : ''}${fl.title}`, 112, y + 30);

        ctx.fillStyle = '#dce6f7';
        ctx.font = '10px monospace';
        ctx.fillText(fl.desc, 112, y + 52);
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('[A] или тап — Выбрать', 180, 522);
      return;
    }

    // Фаза ловли маршмеллоу
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`Вкус: ${this.chosenFlavor.title}`, 180, 144);

    // Прогресс-иконки маршмеллоу вместо ○ ○ ○
    ctx.fillStyle = '#ff9eb5';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('Маршмеллоу:', 170, 172);
    for (let i = 0; i < this.targetCaught; i++) {
      const mx = 188 + i * 24;
      if (i < this.caught) {
        this.drawPixelMarshmallow(ctx, mx, 172, 16, 12);
      } else {
        ctx.strokeStyle = '#6f85b0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mx - 8, 166, 16, 12);
      }
    }

    // Уютный фон киоска
    const bx = 38;
    const by = 194;
    const bw = 284;
    const bh = 290;
    this.drawKioskBackdrop(ctx, bx, by, bw, bh);
    ctx.strokeStyle = '#4f6999';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    // Тонкая пунктирная линия сброса прямо под маршмеллоу
    const aligned = Math.abs(this.marshX - this.mugX) <= this.mugW / 2 - 4;
    if (this.phase === 'marshmallow') {
      ctx.fillStyle = aligned ? 'rgba(255, 213, 128, 0.55)' : 'rgba(255, 236, 200, 0.22)';
      for (let dy = Math.round(this.marshY + 14); dy < this.mugY - 4; dy += 12) {
        ctx.fillRect(Math.round(this.marshX - 1), dy, 2, 5);
      }
    }

    // Детальная кружка на прилавке
    this.drawPixelMug(ctx, this.mugX, this.mugY, this.mugW, aligned);

    // Движущийся/падающий маршмеллоу
    if (this.phase === 'marshmallow') {
      const bob = this.dropping ? 0 : Math.sin(this.animTime * 5) * 2;
      this.drawPixelMarshmallow(ctx, this.marshX, this.marshY + bob, 22, 16);
    }

    // Частицы и всплывающие сердечки
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    for (const h of this.hearts) {
      this.assets.drawIcon(ctx, 1, 0, h.x, h.y, 22, 22);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = this.phase === 'done' ? '#7dff9b' : '#f4f1ea';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.feedback, 180, 518);
  }
}


export class GiftMemoryMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    const types = [
      { id: 'snowglobe', label: 'Шар', color: '#7dc4ff', icon: '❄' },
      { id: 'mittens', label: 'Варежки', color: '#ff7b9c', icon: '🧤' },
      { id: 'ornament', label: 'Игрушка', color: '#ffd580', icon: '★' }
    ];
    const deck = [...types, ...types].map((t, idx) => ({ ...t, uid: idx, flipped: false, matched: false }));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.cards = deck;
    this.cursor = 0;
    this.opened = [];
    this.lockTimer = 0;
    this.matchedPairs = 0;
    this.done = false;
    this.doneTimer = 0;
    this.feedback = 'Найди 3 пары сувениров для Сони!';
  }

  getCardRect(i) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const w = 84;
    const h = 104;
    const x = 42 + col * 96;
    const y = 204 + row * 122;
    return { x, y, w, h };
  }

  handleTap(cx, cy) {
    if (this.done) {
      if (this.doneTimer >= 0.4) this.onComplete();
      return;
    }
    if (this.lockTimer > 0) return;

    for (let i = 0; i < this.cards.length; i++) {
      const r = this.getCardRect(i);
      if (cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h) {
        this.cursor = i;
        this.flipCard(i);
        return;
      }
    }
  }

  flipCard(idx) {
    const card = this.cards[idx];
    if (!card || card.flipped || card.matched || this.lockTimer > 0) return;

    card.flipped = true;
    this.opened.push(idx);
    this.audio.playSfx('sfx_blip');

    if (this.opened.length === 2) {
      const [aIdx, bIdx] = this.opened;
      const a = this.cards[aIdx];
      const b = this.cards[bIdx];
      if (a.id === b.id) {
        a.matched = true;
        b.matched = true;
        this.opened = [];
        this.matchedPairs++;
        this.audio.playSfx('sfx_heart');
        if (this.matchedPairs >= 3) {
          this.done = true;
          this.doneTimer = 0;
          this.feedback = 'Вы выиграли снежный шар для Сони! ♥';
        } else {
          this.feedback = `Пара найдена! (${this.matchedPairs}/3)`;
        }
      } else {
        this.lockTimer = 0.75;
        this.feedback = 'Не совпало — запоминаем и пробуем ещё!';
      }
    }
  }

  update(dt, input) {
    if (this.done) {
      this.doneTimer += dt;
      if (this.doneTimer >= 1.6 || (this.doneTimer >= 0.4 && input.justPressed('action'))) {
        this.onComplete();
      }
      return;
    }

    if (this.lockTimer > 0) {
      this.lockTimer -= dt;
      if (this.lockTimer <= 0) {
        this.lockTimer = 0;
        for (const idx of this.opened) {
          this.cards[idx].flipped = false;
        }
        this.opened = [];
      }
      return;
    }

    if (input.justPressed('left')) {
      this.cursor = (this.cursor + 5) % 6;
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('right')) {
      this.cursor = (this.cursor + 1) % 6;
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('up') || input.justPressed('down')) {
      this.cursor = (this.cursor + 3) % 6;
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('action')) {
      this.flipCard(this.cursor);
    }
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.86)';
    ctx.fillRect(0, 0, 360, 640);

    ctx.fillStyle = '#182442';
    ctx.fillRect(20, 96, 320, 446);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 96, 320, 446);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('🎁 Лавка сувениров · Память', 180, 128);

    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`Найдено пар: ${this.matchedPairs} / 3`, 180, 158);

    this.cards.forEach((card, i) => {
      const r = this.getCardRect(i);
      const sel = !this.done && this.cursor === i;
      const open = card.flipped || card.matched;

      ctx.fillStyle = open ? '#273a61' : '#1b2744';
      ctx.fillRect(r.x, r.y, r.w, r.h);

      ctx.strokeStyle = card.matched ? '#7dff9b' : sel ? '#ffd580' : '#4a628a';
      ctx.lineWidth = sel || card.matched ? 2.5 : 1.5;
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      if (open) {
        ctx.fillStyle = card.color;
        ctx.font = 'bold 26px monospace';
        ctx.fillText(card.icon, r.x + r.w / 2, r.y + 42);
        ctx.fillStyle = '#f4f1ea';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(card.label, r.x + r.w / 2, r.y + 82);
      } else {
        ctx.fillStyle = '#486296';
        ctx.font = 'bold 22px monospace';
        ctx.fillText('?', r.x + r.w / 2, r.y + r.h / 2);
      }
    });

    ctx.fillStyle = this.done ? '#7dff9b' : '#f4f1ea';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.feedback, 180, 504);
  }
}


export class ConfessionChatMinigame {
  constructor(assets, audio, data, onComplete, options = {}) {
    this.assets = assets;
    this.audio = audio;
    this.data = data;
    this.onComplete = onComplete;

    this.mode = options.mode || 'boy_confess'; // 'boy_confess' | 'girl_react'
    this.boyPhase = 'quiz'; // 'quiz' -> 'confess'
    this.quizIndex = 0;
    this.quizOptionIndex = 0;
    this.quizQuestions = [
      {
        q: 'Проверочка! Какого числа ты мне написал в боте? :)',
        options: ['3 декабря', '18 декабря', 'Кажется, вечность назад ♥']
      },
      {
        q: 'Что тебе больше всего запомнилось в ТЦ?',
        options: ['Горячий шоколад с маршмеллоу', 'Фото у огромной ёлки', 'Твоя улыбка ♥']
      },
      {
        q: 'И главный вопрос перед Новым годом… кто мы друг другу?',
        options: ['Ответить честно… ♥']
      }
    ];
    this.quizHistory = [...(data.history || [])];

    this.courageStep = 0; // 0 = проверить, 1 = отправить, 2 = отправлено
    this.transitionTimer = 0;

    this.girlPhase = 'typing'; // 'typing' | 'pick_reply' | 'sent'
    this.typingTimer = 0;
    this.replyIndex = 0;
    this.chosenReply = '';

    if (this.mode === 'girl_react') {
      this.audio.playSfx('sfx_msg');
    }
  }

  handleTap(cx, cy) {
    if (this.mode === 'boy_confess') {
      if (this.boyPhase === 'quiz') {
        const curQ = this.quizQuestions[this.quizIndex];
        for (let i = 0; i < curQ.options.length; i++) {
          const y = 342 + i * 54;
          if (cx >= 36 && cx <= 324 && cy >= y && cy <= y + 44) {
            this.quizOptionIndex = i;
            this.confirmQuizAnswer();
            return;
          }
        }
        return;
      }
      if (this.courageStep < 2) {
        this.advanceBoyConfess();
      } else if (this.transitionTimer >= 0.6) {
        this.onComplete();
      }
      return;
    }

    if (this.girlPhase === 'typing') {
      if (this.typingTimer >= 0.5) {
        this.girlPhase = 'pick_reply';
        this.audio.playSfx('sfx_blip');
      }
    } else if (this.girlPhase === 'pick_reply') {
      const replies = this.data.girlReplies;
      for (let i = 0; i < replies.length; i++) {
        const y = 304 + i * 70;
        if (cx >= 36 && cx <= 324 && cy >= y && cy <= y + 58) {
          this.replyIndex = i;
          this.sendGirlReply();
          return;
        }
      }
    } else if (this.girlPhase === 'sent') {
      this.audio.playSfx('sfx_heart');
      this.onComplete(this.chosenReply);
    }
  }

  confirmQuizAnswer() {
    const curQ = this.quizQuestions[this.quizIndex];
    const chosen = curQ.options[this.quizOptionIndex];
    if (this.quizIndex < this.quizQuestions.length - 1) {
      this.quizHistory.push({ from: 'gf', text: curQ.q });
      this.quizHistory.push({ from: 'max', text: chosen });
      this.quizIndex++;
      this.quizOptionIndex = 0;
      this.audio.playSfx('sfx_msg');
    } else {
      this.audio.playSfx('sfx_heart');
      this.boyPhase = 'confess';
    }
  }

  advanceBoyConfess() {
    if (this.courageStep === 0) {
      this.courageStep = 1;
      this.audio.playSfx('sfx_blip');
    } else if (this.courageStep === 1) {
      this.courageStep = 2;
      this.transitionTimer = 0;
      this.audio.playSfx('sfx_msg');
    }
  }

  sendGirlReply() {
    this.chosenReply = this.data.girlReplies[this.replyIndex];
    this.girlPhase = 'sent';
    this.audio.playSfx('sfx_msg');
  }

  update(dt, input) {
    if (this.mode === 'boy_confess') {
      if (this.boyPhase === 'quiz') {
        const len = this.quizQuestions[this.quizIndex].options.length;
        if (input.justPressed('up')) {
          this.quizOptionIndex = (this.quizOptionIndex - 1 + len) % len;
          this.audio.playSfx('sfx_blip');
        } else if (input.justPressed('down')) {
          this.quizOptionIndex = (this.quizOptionIndex + 1) % len;
          this.audio.playSfx('sfx_blip');
        } else if (input.justPressed('action')) {
          this.confirmQuizAnswer();
        }
        return;
      }
      if (this.courageStep < 2) {
        if (input.justPressed('action')) {
          this.advanceBoyConfess();
        }
      } else {
        this.transitionTimer += dt;
        if (this.transitionTimer >= 2.1 || (this.transitionTimer >= 0.6 && input.justPressed('action'))) {
          this.onComplete();
        }
      }
      return;
    }

    if (this.girlPhase === 'typing') {
      this.typingTimer += dt;
      if (this.typingTimer >= 1.5 || (this.typingTimer >= 0.5 && input.justPressed('action'))) {
        this.girlPhase = 'pick_reply';
        this.audio.playSfx('sfx_blip');
      }
    } else if (this.girlPhase === 'pick_reply') {
      const len = this.data.girlReplies.length;
      if (input.justPressed('up')) {
        this.replyIndex = (this.replyIndex - 1 + len) % len;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('down')) {
        this.replyIndex = (this.replyIndex + 1) % len;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('action')) {
        this.sendGirlReply();
      }
    } else if (this.girlPhase === 'sent') {
      if (input.justPressed('action')) {
        this.audio.playSfx('sfx_heart');
        this.onComplete(this.chosenReply);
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

    if (this.mode === 'boy_confess') {
      this.renderBoyConfess(ctx);
    } else {
      this.renderGirlReact(ctx);
    }
  }

  renderHeader(ctx, portraitId, title, subtitle) {
    ctx.fillStyle = '#1b2b44';
    ctx.fillRect(26, 106, 308, 42);
    this.assets.drawPortrait(ctx, portraitId, 36, 111, 32, false);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 78, 121);
    ctx.fillStyle = '#7dc4ff';
    ctx.font = '10px monospace';
    ctx.fillText(subtitle, 78, 136);
  }

  drawBubble(ctx, x, y, w, text, isRight) {
    ctx.font = '11px monospace';
    const lines = this.wrapText(ctx, text, w - 18);
    const h = 16 + lines.length * 15;
    ctx.fillStyle = isRight ? '#2b5278' : '#1f2e47';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = isRight ? '#5d95cc' : '#4a648f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#f4f1ea';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, x + 9, y + 8 + i * 15));
    return h;
  }

  renderBoyConfess(ctx) {
    this.renderHeader(ctx, 'gf_smile', 'Соня ❤', 'в сети');

    if (this.boyPhase === 'quiz') {
      const curQ = this.quizQuestions[this.quizIndex];
      const recent = this.quizHistory.slice(-2);
      let y = 160;
      for (const item of recent) {
        const isBoy = item.from === 'max';
        y += this.drawBubble(ctx, isBoy ? 96 : 36, y, 228, item.text, isBoy) + 8;
      }
      this.drawBubble(ctx, 36, y, 228, curQ.q, false);

      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Мини-викторина (${this.quizIndex + 1}/${this.quizQuestions.length})`, 180, 326);

      curQ.options.forEach((opt, i) => {
        const oy = 342 + i * 54;
        const sel = this.quizOptionIndex === i;
        ctx.fillStyle = sel ? '#2b5278' : '#1b2b44';
        ctx.fillRect(36, oy, 288, 44);
        ctx.strokeStyle = sel ? '#ffd580' : '#4a648f';
        ctx.lineWidth = sel ? 2 : 1.5;
        ctx.strokeRect(36, oy, 288, 44);

        ctx.fillStyle = sel ? '#ffd580' : '#f4f1ea';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(`${sel ? '▶ ' : ''}${opt}`, 180, oy + 22);
      });
      return;
    }

    let y = 162;
    for (const item of this.data.history) {
      const isBoy = item.from === 'max';
      const x = isBoy ? 96 : 36;
      y += this.drawBubble(ctx, x, y, 228, item.text, isBoy) + 10;
    }

    if (this.courageStep < 2) {
      ctx.fillStyle = '#19273d';
      ctx.fillRect(36, 354, 288, 96);
      ctx.strokeStyle = this.courageStep === 1 ? '#ff7b9c' : '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 354, 288, 96);

      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(this.courageStep === 0 ? 'Черновик сообщения:' : 'Сердце колотится… отправляем?', 46, 366);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      const lines = this.wrapText(ctx, this.data.confessionText, 268);
      lines.forEach((l, i) => ctx.fillText(l, 46, 388 + i * 16));

      ctx.fillStyle = this.courageStep === 1 ? '#c43b57' : '#28456e';
      ctx.fillRect(36, 514, 288, 42);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 514, 288, 42);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        this.courageStep === 0 ? '[A] Набраться смелости' : '[A] Отправить Соне! ♥',
        180,
        535
      );
    } else {
      ctx.fillStyle = '#2b5278';
      this.drawBubble(ctx, 96, y, 228, this.data.confessionText, true);

      ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
      ctx.fillRect(36, 504, 288, 52);
      ctx.strokeStyle = '#7dc4ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 504, 288, 52);
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Доставлено! Тем временем у Сони…', 180, 530);
    }
  }

  renderGirlReact(ctx) {
    const status = this.girlPhase === 'typing' ? 'печатает…' : 'в сети';
    this.renderHeader(ctx, 'hero_blush', 'Максим', status);

    let y = 162;
    y += this.drawBubble(ctx, 36, y, 228, this.data.confessionText, false) + 12;

    if (this.girlPhase === 'typing') {
      const dots = '.'.repeat(1 + (Math.floor(this.typingTimer * 4) % 3));
      ctx.fillStyle = '#7dc4ff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Соня печатает${dots}`, 180, 340);
      return;
    }

    if (this.girlPhase === 'pick_reply') {
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Выбери ответ для Максима:', 180, 284);

      this.data.girlReplies.forEach((reply, i) => {
        const ry = 304 + i * 70;
        const sel = this.replyIndex === i;
        ctx.fillStyle = sel ? '#2b5278' : '#1b2b44';
        ctx.fillRect(36, ry, 288, 58);
        ctx.strokeStyle = sel ? '#ffd580' : '#4a648f';
        ctx.lineWidth = sel ? 2.5 : 1.5;
        ctx.strokeRect(36, ry, 288, 58);

        ctx.fillStyle = '#ffffff';
        ctx.font = '11px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const lines = this.wrapText(ctx, reply, 266);
        lines.slice(0, 2).forEach((l, li) => ctx.fillText(l, 46, ry + 12 + li * 16));
      });

      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[A] или тап — Отправить ответ', 180, 536);
      return;
    }

    // Фаза sent
    y += this.drawBubble(ctx, 96, y, 228, this.chosenReply, true) + 12;
    this.drawBubble(ctx, 36, y, 228, this.data.boyFinalReply, false);

    ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
    ctx.fillRect(36, 522, 288, 40);
    ctx.strokeStyle = '#ff7b9c';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 522, 288, 40);
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('[A] Теперь мы официально пара ♥', 180, 542);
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


export class TidyRoomMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.items = [
      { id: 'bed', label: 'Заправить кровать', x: 176, y: 278, done: false },
      { id: 'backpack', label: 'Поставить рюкзак', x: 112, y: 344, done: false },
      { id: 'clothes', label: 'Собрать вещи с пола', x: 152, y: 368, done: false },
      { id: 'bottles', label: 'Выкинуть бутылки', x: 222, y: 360, done: false },
      { id: 'shoes', label: 'Расставить обувь', x: 68, y: 404, done: false }
    ];
    this.cursor = 0;
    this.tidiedCount = 0;
    this.sparkles = [];
    this.animTime = 0;
    this.done = false;
    this.doneTimer = 0;
    this.feedback = 'Нажми на вещи или выбери D-pad + [A]!';
  }

  getRemainingIndices() {
    const res = [];
    this.items.forEach((it, i) => {
      if (!it.done) res.push(i);
    });
    return res;
  }

  handleTap(cx, cy) {
    if (this.done) {
      if (this.doneTimer >= 0.4) this.onComplete();
      return;
    }

    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (it.done) continue;
      if (Math.hypot(cx - it.x, cy - it.y) <= 28) {
        this.cursor = i;
        this.tidyItem(i);
        return;
      }
    }
  }

  tidyItem(idx) {
    const it = this.items[idx];
    if (!it || it.done) return;

    it.done = true;
    this.tidiedCount++;
    for (let s = 0; s < 10; s++) {
      this.sparkles.push({
        x: it.x + (Math.random() - 0.5) * 30,
        y: it.y + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 44,
        vy: -20 - Math.random() * 40,
        life: 0.7 + Math.random() * 0.3
      });
    }

    if (this.tidiedCount >= this.items.length) {
      this.done = true;
      this.doneTimer = 0;
      this.audio.playSfx('sfx_heart');
      this.feedback = 'Комната сияет чистотой! ✨';
    } else {
      this.audio.playSfx('sfx_blip');
      this.feedback = `Готово: ${it.label} (${this.tidiedCount}/5)`;
      const rem = this.getRemainingIndices();
      if (rem.length > 0) {
        this.cursor = rem[0];
      }
    }
  }

  update(dt, input) {
    this.animTime += dt;

    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) this.sparkles.splice(i, 1);
    }

    if (this.done) {
      this.doneTimer += dt;
      if (this.doneTimer >= 1.25 || (this.doneTimer >= 0.4 && input.justPressed('action'))) {
        this.onComplete();
      }
      return;
    }

    const rem = this.getRemainingIndices();
    if (rem.length === 0) return;

    if (input.justPressed('left') || input.justPressed('up')) {
      const pos = rem.indexOf(this.cursor);
      const nextPos = pos <= 0 ? rem.length - 1 : pos - 1;
      this.cursor = rem[nextPos];
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('right') || input.justPressed('down')) {
      const pos = rem.indexOf(this.cursor);
      const nextPos = pos === -1 || pos >= rem.length - 1 ? 0 : pos + 1;
      this.cursor = rem[nextPos];
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('action')) {
      this.tidyItem(this.cursor);
    }
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.88)';
    ctx.fillRect(0, 0, 360, 640);

    // Модальное окно
    ctx.fillStyle = '#151d36';
    ctx.fillRect(18, 84, 324, 472);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 84, 324, 472);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1;
    ctx.strokeRect(23, 89, 314, 462);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('✨ Уборка перед приходом Сони', 180, 114);

    // Прогресс-бар чистоты
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`Чистота: ${this.tidiedCount} / ${this.items.length}`, 180, 140);

    const barX = 64;
    const barY = 156;
    const barW = 232;
    ctx.fillStyle = '#0e1529';
    ctx.fillRect(barX, barY, barW, 12);
    ctx.fillStyle = this.done ? '#7dff9b' : '#ffd580';
    ctx.fillRect(barX + 2, barY + 2, Math.round(((barW - 4) * this.tidiedCount) / this.items.length), 8);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, 12);

    // Арена с приближённым фрагментом комнаты общежития
    const bx = 34;
    const by = 186;
    const bw = 292;
    const bh = 292;
    const bg = this.assets.getImage('bg_ch4_dorm');
    if (bg) {
      const sx = Math.round(bg.width * 0.04);
      const sy = Math.round(bg.height * 0.56);
      const sw = Math.round(bg.width * 0.88);
      const sh = Math.round(bg.height * 0.34);
      ctx.drawImage(bg, sx, sy, sw, sh, bx, by, bw, bh);
    } else {
      ctx.fillStyle = '#2c2233';
      ctx.fillRect(bx, by, bw, bh);
    }
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    // Пиксельные маркеры на реальных предметах в комнате
    this.items.forEach((it, i) => {
      if (it.done) {
        this.assets.drawIcon(ctx, 1, 0, it.x - 10, it.y - 10, 20, 20);
      } else if (!this.done && this.cursor === i) {
        const pulse = Math.sin(this.animTime * 6) * 2;
        const size = Math.round(36 + pulse);
        this.assets.drawIcon(ctx, 6, 3, it.x - size / 2, it.y - size / 2, size, size);
      } else {
        this.assets.drawIcon(ctx, 2, 3, it.x - 14, it.y - 14, 28, 28);
      }
    });

    // Подпись выбранного предмета
    const activeItem = !this.done ? this.items[this.cursor] : null;
    if (activeItem && !activeItem.done) {
      ctx.fillStyle = 'rgba(13, 18, 36, 0.9)';
      ctx.fillRect(68, 444, 224, 24);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(68, 444, 224, 24);
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`[A] ${activeItem.label}`, 180, 456);
    }

    // Искорки чистоты
    for (const sp of this.sparkles) {
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('✦', Math.round(sp.x), Math.round(sp.y));
    }

    ctx.fillStyle = this.done ? '#7dff9b' : '#f4f1ea';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.feedback, 180, 518);
  }
}


export class SnowmanMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.styles = [
      { id: 'scarf', title: 'Красный шарфик и морковка', desc: 'Классический зимний образ' },
      { id: 'ushanka', title: 'Тёплая шапка-ушанка', desc: 'Точно не замёрзнет в январе' },
      { id: 'sonya_scarf', title: 'Шарфик Сони и улыбка', desc: 'Самый милый снеговик в парке' }
    ];
    this.phase = 'stack'; // 'stack' | 'style' | 'done'
    this.placed = 0; // 0..3
    this.radii = [34, 25, 18];
    this.ballX = 180;
    this.ballY = 228;
    this.ballDir = 1;
    this.ballSpeed = 150;
    this.dropping = false;
    this.dropVy = 0;

    this.styleIndex = 0;
    this.chosenStyle = this.styles[0];
    this.puffs = [];
    this.animTime = 0;
    this.doneTimer = 0;
    this.feedback = 'Нажми [A] или тапни — поставь снежный ком!';
  }

  getTargetY(level) {
    if (level === 0) return 426;
    if (level === 1) return 376;
    return 338;
  }

  handleTap(cx, cy) {
    if (this.phase === 'stack') {
      this.dropSnowball();
    } else if (this.phase === 'style') {
      for (let i = 0; i < this.styles.length; i++) {
        const y = 204 + i * 86;
        if (cx >= 34 && cx <= 326 && cy >= y && cy <= y + 72) {
          this.styleIndex = i;
          this.confirmStyle();
          return;
        }
      }
    } else if (this.phase === 'done' && this.doneTimer >= 0.4) {
      this.onComplete(this.chosenStyle);
    }
  }

  dropSnowball() {
    if (this.dropping || this.phase !== 'stack') return;
    this.dropping = true;
    this.dropVy = 80;
    this.audio.playSfx('sfx_blip');
  }

  confirmStyle() {
    this.chosenStyle = this.styles[this.styleIndex];
    this.phase = 'done';
    this.doneTimer = 0;
    this.audio.playSfx('sfx_heart');
    this.feedback = 'Снеговик готов! Соня в восторге ♥';
  }

  spawnPuff(x, y) {
    for (let i = 0; i < 10; i++) {
      this.puffs.push({
        x: x + (Math.random() - 0.5) * 32,
        y,
        vx: (Math.random() - 0.5) * 50,
        vy: -20 - Math.random() * 35,
        life: 0.65 + Math.random() * 0.25
      });
    }
  }

  update(dt, input) {
    this.animTime += dt;

    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.puffs.splice(i, 1);
    }

    if (this.phase === 'stack') {
      if (!this.dropping) {
        this.ballX += this.ballDir * this.ballSpeed * dt;
        if (this.ballX >= 280) {
          this.ballX = 280;
          this.ballDir = -1;
        } else if (this.ballX <= 80) {
          this.ballX = 80;
          this.ballDir = 1;
        }
        if (input.justPressed('action')) {
          this.dropSnowball();
        }
      } else {
        this.dropVy += 680 * dt;
        this.ballY += this.dropVy * dt;
        const targetY = this.getTargetY(this.placed);
        if (this.ballY >= targetY) {
          if (Math.abs(this.ballX - 180) <= 34) {
            this.placed++;
            this.dropping = false;
            this.ballY = 228;
            this.spawnPuff(180, targetY);
            this.audio.playSfx('sfx_heart');
            if (this.placed >= 3) {
              this.phase = 'style';
              this.feedback = 'Теперь выбери наряд для снеговика!';
            } else {
              this.feedback = `Отлично! Ком ${this.placed}/3 поставлен`;
            }
          } else {
            this.dropping = false;
            this.ballY = 228;
            this.audio.playSfx('sfx_blip');
            this.feedback = 'Ой, скатился в сугроб! Попробуй по центру :)';
          }
        }
      }
      return;
    }

    if (this.phase === 'style') {
      if (input.justPressed('up')) {
        this.styleIndex = (this.styleIndex - 1 + this.styles.length) % this.styles.length;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('down')) {
        this.styleIndex = (this.styleIndex + 1) % this.styles.length;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('action')) {
        this.confirmStyle();
      }
      return;
    }

    if (this.phase === 'done') {
      this.doneTimer += dt;
      if (this.doneTimer >= 1.5 || (this.doneTimer >= 0.4 && input.justPressed('action'))) {
        this.onComplete(this.chosenStyle);
      }
    }
  }

  drawSnowball(ctx, cx, cy, r) {
    const x = Math.round(cx - r);
    const y = Math.round(cy - r);
    const d = r * 2;
    ctx.fillStyle = '#d8e4f5';
    ctx.fillRect(x + 4, y + 4, d - 8, d - 8);
    ctx.fillStyle = '#eef5ff';
    ctx.fillRect(x + 2, y + 6, d - 4, d - 12);
    ctx.fillRect(x + 6, y + 2, d - 12, d - 4);
    // Тень справа-снизу
    ctx.fillStyle = '#b9cce8';
    ctx.fillRect(x + d - 10, y + 8, 6, d - 16);
    ctx.fillRect(x + 8, y + d - 8, d - 16, 5);
    // Блик слева-сверху
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 6, y + 5, Math.max(4, Math.round(r * 0.45)), Math.max(4, Math.round(r * 0.35)));
  }

  drawFinishedSnowman(ctx, styleId) {
    this.drawSnowball(ctx, 180, 426, 34);
    this.drawSnowball(ctx, 180, 376, 25);
    this.drawSnowball(ctx, 180, 338, 18);

    // Глазки и пуговки
    ctx.fillStyle = '#1d243b';
    ctx.fillRect(173, 332, 3, 4);
    ctx.fillRect(184, 332, 3, 4);
    ctx.fillRect(178, 370, 4, 4);
    ctx.fillRect(178, 382, 4, 4);

    // Нос-морковка
    ctx.fillStyle = '#f57c2c';
    ctx.fillRect(179, 337, 9, 4);

    if (styleId === 'scarf' || styleId === 'sonya_scarf') {
      ctx.fillStyle = styleId === 'sonya_scarf' ? '#f5ebd6' : '#d1384f';
      ctx.fillRect(162, 353, 36, 7);
      ctx.fillRect(186, 360, 8, 18);
    }
    if (styleId === 'ushanka') {
      ctx.fillStyle = '#5c3c28';
      ctx.fillRect(162, 314, 36, 12);
      ctx.fillRect(158, 322, 7, 14);
      ctx.fillRect(195, 322, 7, 14);
    }
    if (styleId === 'sonya_scarf') {
      // Улыбка и румянец
      ctx.fillStyle = '#ff9eb5';
      ctx.fillRect(168, 338, 4, 3);
      ctx.fillRect(188, 338, 4, 3);
    }
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.88)';
    ctx.fillRect(0, 0, 360, 640);

    ctx.fillStyle = '#151d36';
    ctx.fillRect(18, 84, 324, 472);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 84, 324, 472);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1;
    ctx.strokeRect(23, 89, 314, 462);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('⛄ Лепим мини-снеговика', 180, 114);

    if (this.phase === 'style') {
      ctx.fillStyle = '#cfe2ff';
      ctx.font = '11px monospace';
      ctx.fillText('Выбери наряд для снеговика:', 180, 152);

      this.styles.forEach((st, i) => {
        const y = 204 + i * 86;
        const sel = this.styleIndex === i;
        ctx.fillStyle = sel ? '#243a63' : '#1a2542';
        ctx.fillRect(34, y, 292, 72);
        ctx.strokeStyle = sel ? '#ffd580' : '#435a85';
        ctx.lineWidth = sel ? 2.5 : 1.5;
        ctx.strokeRect(34, y, 292, 72);

        ctx.textAlign = 'left';
        ctx.fillStyle = sel ? '#ffd580' : '#f4e3b8';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`${sel ? '▶ ' : ''}${st.title}`, 48, y + 26);

        ctx.fillStyle = '#dce6f7';
        ctx.font = '10px monospace';
        ctx.fillText(st.desc, 48, y + 48);
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('[A] или тап — Надеть', 180, 514);
      return;
    }

    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(this.phase === 'done' ? this.chosenStyle.title : `Снежных комов: ${this.placed} / 3`, 180, 148);

    // Зимняя арена парка
    const bx = 38;
    const by = 186;
    const bw = 284;
    const bh = 296;
    const grad = ctx.createLinearGradient(0, by, 0, by + bh);
    grad.addColorStop(0, '#0f1833');
    grad.addColorStop(1, '#1f2f54');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bw, bh);

    // Сугроб снизу
    ctx.fillStyle = '#dce8f8';
    ctx.fillRect(bx, by + bh - 46, bw, 46);
    ctx.fillStyle = '#eef5ff';
    ctx.fillRect(bx, by + bh - 46, bw, 10);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    if (this.phase === 'done') {
      this.drawFinishedSnowman(ctx, this.chosenStyle.id);
    } else {
      for (let i = 0; i < this.placed; i++) {
        this.drawSnowball(ctx, 180, this.getTargetY(i), this.radii[i]);
      }
      if (this.placed < 3) {
        const r = this.radii[this.placed];
        // Тонкая пунктирная направляющая под комом
        ctx.fillStyle = Math.abs(this.ballX - 180) <= 34 ? 'rgba(255, 213, 128, 0.45)' : 'rgba(255, 255, 255, 0.18)';
        for (let dy = Math.round(this.ballY + r + 4); dy < this.getTargetY(this.placed); dy += 12) {
          ctx.fillRect(Math.round(this.ballX - 1), dy, 2, 5);
        }
        this.drawSnowball(ctx, this.ballX, this.ballY, r);
      }
    }

    for (const p of this.puffs) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = this.phase === 'done' ? '#7dff9b' : '#f4f1ea';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.feedback, 180, 518);
  }
}


export class SnowflakeCatchMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.mittenX = 180;
    this.targetX = null;
    this.mittenY = 442;
    this.mittenW = 46;
    this.caught = 0;
    this.targetCaught = 8;

    this.flakes = [];
    this.spawnTimer = 0.25;
    this.sparkles = [];
    this.animTime = 0;
    this.done = false;
    this.doneTimer = 0;
    this.feedback = 'Лови снежинки варежкой! (D-pad или тап)';
  }

  handleTap(cx, cy) {
    if (this.done) {
      if (this.doneTimer >= 0.4) this.onComplete();
      return;
    }
    if (cx >= 34 && cx <= 326 && cy >= 186 && cy <= 486) {
      this.targetX = Math.max(62, Math.min(298, cx));
    }
  }

  update(dt, input) {
    this.animTime += dt;

    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) this.sparkles.splice(i, 1);
    }

    if (this.done) {
      this.doneTimer += dt;
      if (this.doneTimer >= 1.35 || (this.doneTimer >= 0.4 && input.justPressed('action'))) {
        this.onComplete();
      }
      return;
    }

    const moveSpeed = 230;
    if (input.isHeld('left')) {
      this.mittenX -= moveSpeed * dt;
      this.targetX = null;
    } else if (input.isHeld('right')) {
      this.mittenX += moveSpeed * dt;
      this.targetX = null;
    } else if (this.targetX !== null) {
      const dx = this.targetX - this.mittenX;
      if (Math.abs(dx) <= 4) {
        this.mittenX = this.targetX;
        this.targetX = null;
      } else {
        this.mittenX += Math.sign(dx) * Math.min(Math.abs(dx), moveSpeed * 1.25 * dt);
      }
    }
    this.mittenX = Math.max(62, Math.min(298, this.mittenX));

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.62;
      this.flakes.push({
        x: 56 + Math.random() * 248,
        y: 196,
        vy: 78 + Math.random() * 38,
        sway: Math.random() * Math.PI * 2
      });
    }

    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i];
      f.y += f.vy * dt;
      f.x += Math.sin(this.animTime * 3 + f.sway) * 20 * dt;

      if (f.y >= this.mittenY - 12 && f.y <= this.mittenY + 14 && Math.abs(f.x - this.mittenX) <= this.mittenW / 2 + 4) {
        this.flakes.splice(i, 1);
        this.caught++;
        this.audio.playSfx('sfx_heart');
        for (let k = 0; k < 6; k++) {
          this.sparkles.push({
            x: this.mittenX + (Math.random() - 0.5) * 22,
            y: this.mittenY - 8,
            vx: (Math.random() - 0.5) * 44,
            vy: -25 - Math.random() * 35,
            life: 0.55
          });
        }
        if (this.caught >= this.targetCaught) {
          this.done = true;
          this.doneTimer = 0;
          this.feedback = 'Поймали целую горсть снежинок! ♥';
        } else {
          this.feedback = `Поймано: ${this.caught} из ${this.targetCaught} ❄`;
        }
        continue;
      }

      if (f.y > 472) {
        this.flakes.splice(i, 1);
      }
    }
  }

  drawMitten(ctx, cx, cy) {
    const x = Math.round(cx - 18);
    const y = Math.round(cy - 14);
    // Вязаная красная варежка с белым манжетом
    ctx.fillStyle = '#c43b57';
    ctx.fillRect(x, y, 30, 26);
    ctx.fillRect(x + 4, y - 4, 22, 6);
    // Большой палец
    ctx.fillRect(x + 28, y + 6, 9, 12);
    // Светлый блик
    ctx.fillStyle = '#de5b76';
    ctx.fillRect(x + 4, y + 2, 8, 12);
    // Белый пушистый манжет
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(x - 2, y + 20, 34, 8);
    ctx.fillStyle = '#ffd580';
    ctx.fillRect(x + 11, y + 8, 6, 6);
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.88)';
    ctx.fillRect(0, 0, 360, 640);

    ctx.fillStyle = '#151d36';
    ctx.fillRect(18, 84, 324, 472);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 84, 324, 472);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1;
    ctx.strokeRect(23, 89, 314, 462);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('❄ Поймай снежинки на варежку', 180, 114);

    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`Снежинки: ${this.caught} / ${this.targetCaught}`, 180, 140);

    const barX = 64;
    const barY = 156;
    const barW = 232;
    ctx.fillStyle = '#0e1529';
    ctx.fillRect(barX, barY, barW, 12);
    ctx.fillStyle = this.done ? '#7dff9b' : '#7dc4ff';
    ctx.fillRect(barX + 2, barY + 2, Math.round(((barW - 4) * this.caught) / this.targetCaught), 8);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, 12);

    const bx = 34;
    const by = 186;
    const bw = 292;
    const bh = 292;
    const grad = ctx.createLinearGradient(0, by, 0, by + bh);
    grad.addColorStop(0, '#0d152e');
    grad.addColorStop(1, '#1e2c52');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    // Звёзды на небе
    const stars = [
      [56, 212], [112, 232], [178, 206], [244, 224], [296, 210], [88, 274], [268, 286]
    ];
    stars.forEach(([sx, sy], idx) => {
      const a = 0.4 + 0.5 * Math.sin(this.animTime * 3 + idx);
      ctx.fillStyle = `rgba(255, 226, 153, ${a})`;
      ctx.fillRect(sx, sy, 2, 2);
    });

    // Снежинки
    for (const f of this.flakes) {
      const fx = Math.round(f.x);
      const fy = Math.round(f.y);
      ctx.fillStyle = '#eef7ff';
      ctx.fillRect(fx - 4, fy - 1, 8, 2);
      ctx.fillRect(fx - 1, fy - 4, 2, 8);
      ctx.fillStyle = '#9ed5ff';
      ctx.fillRect(fx - 2, fy - 2, 4, 4);
    }

    this.drawMitten(ctx, this.mittenX, this.mittenY);

    for (const s of this.sparkles) {
      ctx.fillStyle = '#ffd580';
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 3, 3);
    }

    ctx.fillStyle = this.done ? '#7dff9b' : '#f4f1ea';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.feedback, 180, 518);
  }
}


export class DormFeastMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.phase = 'olivier'; // 'olivier' | 'bananas' | 'done'
    this.olivierStep = 0; // 0..3
    this.bananaStep = 0; // 0..3
    this.hearts = [];
    this.animTime = 0;
    this.doneTimer = 0;
  }

  handleTap() {
    this.advanceStep();
  }

  advanceStep() {
    if (this.phase === 'olivier') {
      this.olivierStep++;
      this.audio.playSfx(this.olivierStep >= 3 ? 'sfx_heart' : 'sfx_blip');
      if (this.olivierStep >= 3) {
        this.phase = 'bananas';
      }
      return;
    }

    if (this.phase === 'bananas') {
      this.bananaStep++;
      this.audio.playSfx('sfx_heart');
      for (let i = 0; i < 4; i++) {
        this.hearts.push({
          x: 150 + Math.random() * 60,
          y: 265 + Math.random() * 20,
          vy: -28 - Math.random() * 24,
          life: 0.9
        });
      }
      if (this.bananaStep >= 3) {
        this.phase = 'done';
        this.doneTimer = 0;
      }
      return;
    }

    if (this.phase === 'done' && this.doneTimer >= 0.4) {
      this.onComplete();
    }
  }

  update(dt, input) {
    this.animTime += dt;

    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i];
      h.y += h.vy * dt;
      h.life -= dt;
      if (h.life <= 0) this.hearts.splice(i, 1);
    }

    if (this.phase === 'done') {
      this.doneTimer += dt;
      if (this.doneTimer >= 1.4 || (this.doneTimer >= 0.4 && input.justPressed('action'))) {
        this.onComplete();
      }
      return;
    }

    if (input.justPressed('action')) {
      this.advanceStep();
    }
  }

  drawBowl(ctx, cx, cy, step) {
    // Тень под тарелкой
    ctx.fillStyle = 'rgba(25, 12, 8, 0.45)';
    ctx.fillRect(cx - 32, cy + 22, 64, 5);

    // Глубокая керамическая тарелка с ободком
    ctx.fillStyle = '#c8d6eb';
    ctx.fillRect(cx - 30, cy + 12, 60, 12);
    ctx.fillRect(cx - 22, cy + 22, 44, 4);
    ctx.fillStyle = '#eef5ff';
    ctx.fillRect(cx - 34, cy + 3, 68, 10);
    ctx.fillStyle = '#9db3d4';
    ctx.fillRect(cx - 28, cy + 6, 56, 5);

    if (step >= 1) {
      // Салат оливье с тенью и бликами
      ctx.fillStyle = '#e8d7ad';
      ctx.fillRect(cx - 26, cy - 2, 52, 10);
      ctx.fillStyle = '#f7ebc8';
      ctx.fillRect(cx - 22, cy - 8, 44, 9);
      ctx.fillRect(cx - 14, cy - 12, 28, 5);
      // Кубики морковки и колбасы
      ctx.fillStyle = '#f08b46';
      ctx.fillRect(cx - 16, cy - 5, 5, 4);
      ctx.fillRect(cx + 6, cy - 3, 5, 4);
      ctx.fillRect(cx - 2, cy - 10, 4, 3);
      ctx.fillStyle = '#d97b84';
      ctx.fillRect(cx - 6, cy - 6, 6, 4);
      ctx.fillRect(cx + 12, cy - 4, 5, 4);
    }
    if (step >= 2) {
      // Зелёный горошек и веточки укропа
      ctx.fillStyle = '#5bb35b';
      ctx.fillRect(cx - 20, cy - 2, 4, 4);
      ctx.fillRect(cx - 8, cy - 9, 4, 4);
      ctx.fillRect(cx + 2, cy - 6, 4, 4);
      ctx.fillRect(cx + 14, cy - 2, 4, 4);
      ctx.fillStyle = '#3c8c42';
      ctx.fillRect(cx - 12, cy - 8, 7, 2);
      ctx.fillRect(cx + 4, cy - 9, 7, 2);
    }
  }

  drawTeaMug(ctx, cx, cy, filled) {
    // Тень под кружкой
    ctx.fillStyle = 'rgba(25, 12, 8, 0.42)';
    ctx.fillRect(cx - 14, cy + 23, 32, 4);
    // Ручка и кружка с тенью
    ctx.fillStyle = '#871f37';
    ctx.fillRect(cx + 14, cy + 6, 7, 13);
    ctx.fillStyle = '#c43b57';
    ctx.fillRect(cx + 14, cy + 7, 5, 10);
    ctx.fillRect(cx - 14, cy, 28, 24);
    ctx.fillStyle = '#871f37';
    ctx.fillRect(cx + 6, cy, 8, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(cx - 11, cy + 5, 3, 14);
    ctx.fillStyle = '#f5ebd9';
    ctx.fillRect(cx - 15, cy - 2, 30, 4);
    if (filled) {
      ctx.fillStyle = '#9c4e1c';
      ctx.fillRect(cx - 11, cy + 1, 22, 5);
      for (let s = 0; s < 2; s++) {
        const p = (this.animTime * 1.3 + s * 0.45) % 1;
        ctx.fillStyle = `rgba(255, 248, 240, ${(1 - p) * 0.55})`;
        ctx.fillRect(cx - 5 + s * 9, Math.round(cy - 8 - p * 14), 3, 6);
      }
    }
  }

  drawBananaCandy(ctx, cx, cy) {
    ctx.fillStyle = 'rgba(25, 12, 8, 0.35)';
    ctx.fillRect(cx - 11, cy + 4, 22, 3);
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(cx - 10, cy - 4, 20, 8);
    ctx.fillRect(cx - 6, cy - 7, 12, 4);
    ctx.fillStyle = '#fff3a6';
    ctx.fillRect(cx - 5, cy - 5, 10, 3);
    ctx.fillStyle = '#d49a1a';
    ctx.fillRect(cx - 12, cy - 2, 4, 4);
    ctx.fillRect(cx + 8, cy - 2, 4, 4);
  }

  drawFeastSceneBackdrop(ctx, bx, by, bw, bh) {
    const bg = this.assets.getImage('bg_ch4_dorm');
    if (bg) {
      // Верхняя уютная часть комнаты (окно со снегом, стена и гирлянда)
      const sx = Math.round(bg.width * 0.06);
      const sy = Math.round(bg.height * 0.24);
      const sw = Math.round(bg.width * 0.88);
      const sh = Math.round(bg.height * 0.34);
      ctx.drawImage(bg, sx, sy, sw, sh, bx, by, bw, bh - 92);
      ctx.fillStyle = 'rgba(18, 16, 36, 0.32)';
      ctx.fillRect(bx, by, bw, bh - 92);
    } else {
      ctx.fillStyle = '#241b2e';
      ctx.fillRect(bx, by, bw, bh - 92);
    }

    // Мерцающие огоньки гирлянды на фоне
    for (let i = 0; i < 8; i++) {
      const lx = bx + 20 + i * 36;
      const ly = by + 16 + (i % 2) * 8;
      const a = 0.4 + 0.55 * Math.max(0, Math.sin(this.animTime * 3.2 + i));
      ctx.fillStyle = `rgba(255, 220, 120, ${a})`;
      ctx.fillRect(lx - 2, ly - 2, 5, 5);
    }

    // Сидящие за столом Максим и Соня
    const boyCol = 3 + (Math.floor(this.animTime * 3) % 2);
    const girlRow = this.phase === 'bananas'
      ? (this.bananaStep === 1 ? 3 : this.bananaStep >= 2 ? 4 : 2)
      : 2;
    const girlCol = this.phase === 'bananas'
      ? (this.bananaStep === 1 ? 2 : this.bananaStep >= 2 ? 2 + (Math.floor(this.animTime * 3) % 2) : 3)
      : 3;

    this.assets.drawSprite(ctx, 'boy_indoor', boyCol, 2, bx + 44, by + 126, 74, 90, false);
    this.assets.drawSprite(ctx, 'girl_indoor', girlCol, girlRow, bx + 174, by + 128, 72, 88, true);

    // Деревянный стол с дощечками и праздничной дорожкой
    const ty = by + bh - 104;
    ctx.fillStyle = '#6b3e24';
    ctx.fillRect(bx, ty, bw, 104);
    ctx.fillStyle = '#8c5432';
    ctx.fillRect(bx, ty, bw, 9);
    ctx.fillStyle = '#522d18';
    ctx.fillRect(bx, ty + 34, bw, 2);
    ctx.fillRect(bx, ty + 70, bw, 2);

    // Бордово-золотая праздничная скатерть-дорожка по центру стола
    ctx.fillStyle = '#7d2438';
    ctx.fillRect(bx + 96, ty + 6, 100, 98);
    ctx.fillStyle = '#ffd580';
    ctx.fillRect(bx + 96, ty + 6, 3, 98);
    ctx.fillRect(bx + 193, ty + 6, 3, 98);
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.88)';
    ctx.fillRect(0, 0, 360, 640);

    ctx.fillStyle = '#151d36';
    ctx.fillRect(18, 84, 324, 472);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 84, 324, 472);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1;
    ctx.strokeRect(23, 89, 314, 462);

    this.assets.drawIcon(ctx, 1, 0, 34, 102, 22, 22);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('Ужин: оливье, чай и конфетки', 62, 114);

    const bx = 34;
    const by = 166;
    const bw = 292;
    const bh = 312;
    this.drawFeastSceneBackdrop(ctx, bx, by, bw, bh);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.textAlign = 'center';
    if (this.phase === 'olivier') {
      ctx.fillStyle = '#cfe2ff';
      ctx.font = '11px monospace';
      ctx.fillText(`Накрываем стол (${this.olivierStep}/3)`, 180, 144);

      this.drawBowl(ctx, 104, 424, this.olivierStep);
      this.drawBowl(ctx, 256, 424, this.olivierStep);
      this.drawTeaMug(ctx, 126, 378, this.olivierStep >= 3);
      this.drawTeaMug(ctx, 234, 378, this.olivierStep >= 3);

      const prompts = [
        '[A] или тап — Положить оливье',
        '[A] или тап — Добавить горошек и зелень',
        '[A] или тап — Налить горячий чай'
      ];
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(prompts[this.olivierStep] || '', 180, 514);
      return;
    }

    // Фаза банановых конфеток и реакции Сони
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`Банановые конфетки для Сони: ${this.bananaStep}/3`, 180, 144);

    // Реплика Сони сверху над героями
    const lines = [
      'Оливье супер! Ой, а что это за жёлтая пачка?',
      'Ого, банановые конфетки?! Дай попробовать!',
      'Ммм, какие вкусные!! Невозможно оторваться!',
      'Они просто божественные, спасибо, Максим ♥'
    ];
    ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
    ctx.fillRect(46, 180, 268, 42);
    ctx.strokeStyle = '#ff7b9c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 180, 268, 42);
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '10px monospace';
    ctx.fillText(lines[Math.min(3, this.bananaStep)], 180, 201);

    // Готовые тарелки, чай и пачка банановых конфеток на столе
    this.drawBowl(ctx, 96, 424, 3);
    this.drawTeaMug(ctx, 260, 382, true);
    ctx.fillStyle = '#f5c427';
    ctx.fillRect(158, 388, 44, 28);
    ctx.fillStyle = '#fff3a6';
    ctx.fillRect(162, 392, 36, 6);
    ctx.strokeStyle = '#9c6e0c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(158, 388, 44, 28);

    for (let i = 0; i < this.bananaStep; i++) {
      this.drawBananaCandy(ctx, 146 + i * 34, 446);
    }

    for (const h of this.hearts) {
      this.assets.drawIcon(ctx, 1, 0, h.x, h.y, 20, 20);
    }

    ctx.fillStyle = this.phase === 'done' ? '#7dff9b' : '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(
      this.phase === 'done' ? 'Ужин удался на 100%! ♥' : '[A] или тап — Угостить конфеткой',
      180,
      514
    );
  }
}


export class MoviePickerMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.movies = [
      { title: 'Один дома', desc: 'Новогодняя классика и смех под пледом' },
      { title: 'Гарри Поттер', desc: 'Зимний Хогвартс, магия и горячий чай' },
      { title: 'Уютная романтика', desc: 'Тёплое кино про зимние чудеса' }
    ];
    this.index = 0;
  }

  handleTap(cx, cy) {
    for (let i = 0; i < this.movies.length; i++) {
      const y = 204 + i * 92;
      if (cx >= 34 && cx <= 326 && cy >= y && cy <= y + 76) {
        this.index = i;
        this.confirm();
        return;
      }
    }
  }

  confirm() {
    this.audio.playSfx('sfx_heart');
    this.onComplete(this.movies[this.index].title);
  }

  update(dt, input) {
    if (input.justPressed('up')) {
      this.index = (this.index - 1 + this.movies.length) % this.movies.length;
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('down')) {
      this.index = (this.index + 1) % this.movies.length;
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('action')) {
      this.confirm();
    }
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.88)';
    ctx.fillRect(0, 0, 360, 640);

    ctx.fillStyle = '#151d36';
    ctx.fillRect(18, 96, 324, 448);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 96, 324, 448);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1;
    ctx.strokeRect(23, 101, 314, 438);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('🎬 Что посмотрим на ноутбуке?', 180, 130);

    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText('Выбери фильм для рождественского вечера:', 180, 162);

    this.movies.forEach((mv, i) => {
      const y = 204 + i * 92;
      const sel = this.index === i;
      ctx.fillStyle = sel ? '#243a63' : '#1a2542';
      ctx.fillRect(34, y, 292, 76);
      ctx.strokeStyle = sel ? '#ffd580' : '#435a85';
      ctx.lineWidth = sel ? 2.5 : 1.5;
      ctx.strokeRect(34, y, 292, 76);

      ctx.textAlign = 'left';
      ctx.fillStyle = sel ? '#ffd580' : '#f4e3b8';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`${sel ? '▶ ' : ''}${mv.title}`, 48, y + 26);

      ctx.fillStyle = '#dce6f7';
      ctx.font = '10px monospace';
      ctx.fillText(mv.desc, 48, y + 50);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('[A] или тап — Включить фильм', 180, 512);
  }
}


export class PackBagMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.items = [
      { id: 'phone', label: 'Телефон', need: true, picked: false },
      { id: 'keys', label: 'Ключи', need: true, picked: false },
      { id: 'book', label: 'Учебник', need: false, hint: 'Учебник оставим дома — сегодня свидание! :)' },
      { id: 'lipgloss', label: 'Блеск для губ', need: true, picked: false },
      { id: 'pan', label: 'Сковородка', need: false, hint: 'Ха-ха, сковородка в ТЦ точно не пригодится!' },
      { id: 'headphones', label: 'Наушники', need: true, picked: false }
    ];
    this.cursor = 0;
    this.packed = 0;
    this.targetPacked = 4;
    this.portrait = 'gf_smile';
    this.feedback = 'Выбери 4 нужные вещи в сумочку!';
    this.done = false;
    this.doneTimer = 0;
    this.animTime = 0;
    this.sparkles = [];
  }

  getCardRect(i) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const w = 88;
    const h = 98;
    const x = 40 + col * 96;
    const y = 266 + row * 108;
    return { x, y, w, h };
  }

  handleTap(cx, cy) {
    if (this.done) {
      if (this.doneTimer >= 0.4) this.onComplete();
      return;
    }
    for (let i = 0; i < this.items.length; i++) {
      const r = this.getCardRect(i);
      if (cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h) {
        this.cursor = i;
        this.pickItem(i);
        return;
      }
    }
  }

  pickItem(idx) {
    const it = this.items[idx];
    if (!it || it.picked || this.done) return;

    if (it.need) {
      it.picked = true;
      this.packed++;
      this.portrait = this.packed >= 4 ? 'gf_blush' : 'gf_laugh';
      this.audio.playSfx('sfx_heart');
      const r = this.getCardRect(idx);
      for (let s = 0; s < 8; s++) {
        this.sparkles.push({
          x: r.x + r.w / 2 + (Math.random() - 0.5) * 30,
          y: r.y + r.h / 2,
          vx: (Math.random() - 0.5) * 44,
          vy: -20 - Math.random() * 34,
          life: 0.65
        });
      }
      if (this.packed >= this.targetPacked) {
        this.done = true;
        this.doneTimer = 0;
        this.feedback = 'Сумочка собрана! Бегу на встречу ♥';
      } else {
        this.feedback = `Взяли: ${it.label} (${this.packed}/${this.targetPacked})`;
      }
    } else {
      this.portrait = 'gf_surprised';
      this.audio.playSfx('sfx_blip');
      this.feedback = it.hint;
    }
  }

  update(dt, input) {
    this.animTime += dt;
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const sp = this.sparkles[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) this.sparkles.splice(i, 1);
    }

    if (this.done) {
      this.doneTimer += dt;
      if (this.doneTimer >= 1.25 || (this.doneTimer >= 0.4 && input.justPressed('action'))) {
        this.onComplete();
      }
      return;
    }

    if (input.justPressed('left')) {
      this.cursor = (this.cursor + 5) % 6;
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('right')) {
      this.cursor = (this.cursor + 1) % 6;
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('up') || input.justPressed('down')) {
      this.cursor = (this.cursor + 3) % 6;
      this.audio.playSfx('sfx_blip');
    } else if (input.justPressed('action')) {
      this.pickItem(this.cursor);
    }
  }

  drawItemIcon(ctx, id, cx, cy) {
    if (id === 'phone') {
      this.assets.drawIcon(ctx, 0, 2, cx - 16, cy - 16, 32, 32);
    } else if (id === 'keys') {
      ctx.fillStyle = '#ffd580';
      ctx.fillRect(cx - 12, cy - 8, 12, 12);
      ctx.fillStyle = '#1b2744';
      ctx.fillRect(cx - 9, cy - 5, 6, 6);
      ctx.fillStyle = '#ffd580';
      ctx.fillRect(cx, cy - 3, 14, 4);
      ctx.fillRect(cx + 8, cy + 1, 3, 5);
      ctx.fillRect(cx + 12, cy + 1, 3, 4);
    } else if (id === 'lipgloss') {
      ctx.fillStyle = '#ff7b9c';
      ctx.fillRect(cx - 5, cy - 2, 10, 14);
      ctx.fillStyle = '#ffd580';
      ctx.fillRect(cx - 4, cy - 12, 8, 10);
      ctx.fillStyle = '#ffc2d4';
      ctx.fillRect(cx - 2, cy, 4, 10);
    } else if (id === 'headphones') {
      ctx.fillStyle = '#eef5ff';
      ctx.fillRect(cx - 12, cy - 10, 24, 4);
      ctx.fillRect(cx - 14, cy - 6, 4, 12);
      ctx.fillRect(cx + 10, cy - 6, 4, 12);
      ctx.fillStyle = '#ff9eb5';
      ctx.fillRect(cx - 16, cy + 2, 7, 10);
      ctx.fillRect(cx + 9, cy + 2, 7, 10);
    } else if (id === 'book') {
      ctx.fillStyle = '#3b6ea5';
      ctx.fillRect(cx - 11, cy - 12, 22, 24);
      ctx.fillStyle = '#f4f1ea';
      ctx.fillRect(cx - 8, cy - 9, 16, 6);
      ctx.fillStyle = '#254a73';
      ctx.fillRect(cx - 11, cy - 12, 4, 24);
    } else if (id === 'pan') {
      ctx.fillStyle = '#525e75';
      ctx.fillRect(cx - 14, cy - 10, 20, 20);
      ctx.fillStyle = '#333c4d';
      ctx.fillRect(cx - 10, cy - 6, 12, 12);
      ctx.fillStyle = '#8a5432';
      ctx.fillRect(cx + 6, cy - 2, 11, 4);
    }
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.88)';
    ctx.fillRect(0, 0, 360, 640);

    const bg = this.assets.getImage('bg_gf_room');
    if (bg) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.drawImage(bg, 0, 0, 360, 640);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(21, 29, 54, 0.94)';
    ctx.fillRect(18, 74, 324, 492);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 74, 324, 492);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1;
    ctx.strokeRect(23, 79, 314, 482);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('👜 Собери сумочку на свидание', 180, 104);

    // Портрет Сони и прогресс
    ctx.fillStyle = '#1b2640';
    ctx.fillRect(38, 128, 68, 68);
    this.assets.drawPortrait(ctx, this.portrait, 38, 128, 68, false);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 128, 68, 68);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`В сумочке: ${this.packed} / ${this.targetPacked}`, 120, 144);

    const barX = 120;
    const barY = 160;
    const barW = 200;
    ctx.fillStyle = '#0e1529';
    ctx.fillRect(barX, barY, barW, 12);
    ctx.fillStyle = this.done ? '#7dff9b' : '#ff7b9c';
    ctx.fillRect(barX + 2, barY + 2, Math.round(((barW - 4) * this.packed) / this.targetPacked), 8);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, 12);

    ctx.fillStyle = '#f4f1ea';
    ctx.font = '10px monospace';
    ctx.fillText(this.feedback.slice(0, 34), 120, 186);

    // Сетка 3x2 карточек
    this.items.forEach((it, i) => {
      const r = this.getCardRect(i);
      const sel = !this.done && this.cursor === i;
      ctx.fillStyle = it.picked ? '#22453b' : sel ? '#29416e' : '#1b2744';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = it.picked ? '#7dff9b' : sel ? '#ffd580' : '#4a628a';
      ctx.lineWidth = sel || it.picked ? 2.5 : 1.5;
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      this.drawItemIcon(ctx, it.id, r.x + r.w / 2, r.y + 38);

      ctx.textAlign = 'center';
      ctx.fillStyle = it.picked ? '#7dff9b' : '#f4f1ea';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(it.label, r.x + r.w / 2, r.y + 80);
    });

    for (const sp of this.sparkles) {
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('✦', Math.round(sp.x), Math.round(sp.y));
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = this.done ? '#7dff9b' : '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.done ? 'Всё готово! Едем в ТЦ ♥' : '[A] или тап — Положить в сумочку', 180, 526);
  }
}


export class NewYearCountdownMinigame {
  constructor(assets, audio, onComplete) {
    this.assets = assets;
    this.audio = audio;
    this.onComplete = onComplete;

    this.chimes = 0; // 0..3 -> 23:59:57, 58, 59, 00:00:00
    this.phase = 'countdown'; // 'countdown' | 'wish'
    this.wishes = [
      'Быть всегда рядом и чаще смеяться ♥',
      'Много тёплых прогулок и приключений в новом году!',
      'Чтобы каждый день был таким же уютным, как этот декабрь'
    ];
    this.wishIndex = 0;
    this.fireworks = [];
    this.snow = Array.from({ length: 36 }, () => ({
      x: Math.random() * 360,
      y: Math.random() * 640,
      vy: 24 + Math.random() * 24
    }));
    this.animTime = 0;
  }

  spawnFirework(cx, cy) {
    const colors = ['#ffd580', '#ff7b9c', '#7dc4ff', '#7dff9b', '#ffe699'];
    const col = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      const spd = 45 + Math.random() * 55;
      this.fireworks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: col,
        life: 0.9 + Math.random() * 0.4
      });
    }
  }

  handleTap(cx, cy) {
    if (this.phase === 'countdown') {
      this.chime();
      return;
    }
    for (let i = 0; i < this.wishes.length; i++) {
      const y = 342 + i * 64;
      if (cx >= 30 && cx <= 330 && cy >= y && cy <= y + 52) {
        this.wishIndex = i;
        this.confirmWish();
        return;
      }
    }
  }

  chime() {
    if (this.phase !== 'countdown') return;
    this.chimes++;
    this.audio.playSfx('sfx_heart');
    this.spawnFirework(80 + Math.random() * 200, 120 + Math.random() * 140);
    if (this.chimes >= 3) {
      this.spawnFirework(180, 150);
      this.spawnFirework(90, 190);
      this.spawnFirework(270, 180);
      this.phase = 'wish';
    }
  }

  confirmWish() {
    this.audio.playSfx('sfx_heart');
    this.onComplete(this.wishes[this.wishIndex]);
  }

  update(dt, input) {
    this.animTime += dt;
    for (const s of this.snow) {
      s.y += s.vy * dt;
      if (s.y > 640) {
        s.y = -4;
        s.x = Math.random() * 360;
      }
    }
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const p = this.fireworks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 40 * dt;
      p.life -= dt;
      if (p.life <= 0) this.fireworks.splice(i, 1);
    }

    if (this.phase === 'wish' && Math.random() < dt * 1.4) {
      this.spawnFirework(70 + Math.random() * 220, 100 + Math.random() * 150);
    }

    if (this.phase === 'countdown') {
      if (input.justPressed('action')) this.chime();
    } else {
      const len = this.wishes.length;
      if (input.justPressed('up')) {
        this.wishIndex = (this.wishIndex - 1 + len) % len;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('down')) {
        this.wishIndex = (this.wishIndex + 1) % len;
        this.audio.playSfx('sfx_blip');
      } else if (input.justPressed('action')) {
        this.confirmWish();
      }
    }
  }

  render(ctx) {
    const bg = this.assets.getImage('bg_ch2_park');
    if (bg) {
      ctx.drawImage(bg, 0, 0, 360, 640);
      ctx.fillStyle = 'rgba(11, 16, 33, 0.45)';
      ctx.fillRect(0, 0, 360, 640);
    } else {
      ctx.fillStyle = '#0b1021';
      ctx.fillRect(0, 0, 360, 640);
    }

    // Салюты и снег
    for (const p of this.fireworks) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 3);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (const s of this.snow) {
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }

    // Шапка видеозвонка 31 декабря
    ctx.fillStyle = 'rgba(13, 18, 36, 0.88)';
    ctx.fillRect(20, 16, 320, 32);
    ctx.strokeStyle = '#ff7b9c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 16, 320, 32);
    ctx.fillStyle = '#ff5978';
    ctx.fillRect(32, 28, 8, 8);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('Видеозвонок · 31 декабря', 48, 32);

    // Два портрета: Максим и Соня на созвоне
    ctx.fillStyle = '#1b2640';
    ctx.fillRect(62, 72, 92, 92);
    this.assets.drawPortrait(ctx, this.phase === 'wish' ? 'hero_blush' : 'hero_smile', 62, 72, 92, false);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(62, 72, 92, 92);

    ctx.fillStyle = '#1b2640';
    ctx.fillRect(206, 72, 92, 92);
    this.assets.drawPortrait(ctx, this.phase === 'wish' ? 'gf_laugh' : 'gf_smile', 206, 72, 92, false);
    ctx.strokeStyle = '#ff7b9c';
    ctx.lineWidth = 2;
    ctx.strokeRect(206, 72, 92, 92);

    // Светящиеся куранты
    const times = ['23:59:57', '23:59:58', '23:59:59', '00:00:00'];
    ctx.fillStyle = 'rgba(13, 18, 36, 0.9)';
    ctx.fillRect(46, 200, 268, 82);
    ctx.strokeStyle = this.phase === 'wish' ? '#7dff9b' : '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(46, 200, 268, 82);

    ctx.textAlign = 'center';
    ctx.fillStyle = this.phase === 'wish' ? '#7dff9b' : '#ffd580';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(times[Math.min(3, this.chimes)], 180, 234);

    ctx.fillStyle = '#f4f1ea';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(
      this.phase === 'wish' ? 'С Новым годом, любимая! ♥' : 'Бой курантов! Загадаем желание вместе?',
      180,
      266
    );

    if (this.phase === 'countdown') {
      ctx.fillStyle = 'rgba(196, 59, 87, 0.92)';
      ctx.fillRect(46, 514, 268, 44);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(46, 514, 268, 44);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`[A] или тап — Удар курантов (${this.chimes}/3)`, 180, 536);
      return;
    }

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('Выбери новогоднее желание:', 180, 318);

    this.wishes.forEach((w, i) => {
      const y = 342 + i * 64;
      const sel = this.wishIndex === i;
      ctx.fillStyle = sel ? 'rgba(41, 67, 110, 0.95)' : 'rgba(20, 31, 56, 0.92)';
      ctx.fillRect(30, y, 300, 52);
      ctx.strokeStyle = sel ? '#ffd580' : '#4a648f';
      ctx.lineWidth = sel ? 2 : 1.5;
      ctx.strokeRect(30, y, 300, 52);

      ctx.fillStyle = sel ? '#ffd580' : '#f4f1ea';
      ctx.font = '10px monospace';
      ctx.fillText(`${sel ? '▶ ' : ''}${w}`, 180, y + 26);
    });
  }
}
