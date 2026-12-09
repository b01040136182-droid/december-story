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
      { id: 'classic', title: 'Классический какао', desc: 'Тёплый, густой, как в детстве', color: '#7a4526' },
      { id: 'caramel', title: 'С солёной карамелью', desc: 'Нежный и сладкий зимний вкус', color: '#a8642d' },
      { id: 'cinnamon', title: 'С корицей и ванилью', desc: 'Пряный аромат новогодней ярмарки', color: '#8c4b32' }
    ];
    this.flavorIndex = 0;
    this.phase = 'flavor'; // 'flavor' | 'marshmallow' | 'done'
    this.chosenFlavor = this.flavors[0];

    // Мини-игра ловли маршмеллоу в кружку
    this.mugX = 180;
    this.mugY = 434;
    this.mugW = 74;
    this.caught = 0;
    this.targetCaught = 3;

    this.marshX = 180;
    this.marshY = 216;
    this.marshDir = 1;
    this.marshSpeed = 165;
    this.dropping = false;
    this.dropVy = 0;

    this.feedback = 'Нажми [A] или тапни — брось маршмеллоу!';
    this.particles = [];
    this.doneTimer = 0;
  }

  handleTap(cx, cy) {
    if (this.phase === 'flavor') {
      for (let i = 0; i < this.flavors.length; i++) {
        const y = 204 + i * 94;
        if (cx >= 34 && cx <= 326 && cy >= y && cy <= y + 78) {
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

  spawnParticles(x, y) {
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y - 6,
        vy: -25 - Math.random() * 30,
        vx: (Math.random() - 0.5) * 34,
        life: 0.7 + Math.random() * 0.3
      });
    }
  }

  update(dt, input) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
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
        if (this.marshY >= this.mugY - 12 && this.marshY <= this.mugY + 20) {
          if (Math.abs(this.marshX - this.mugX) <= this.mugW / 2 - 4) {
            this.caught++;
            this.dropping = false;
            this.marshY = 216;
            this.audio.playSfx('sfx_heart');
            this.spawnParticles(this.mugX, this.mugY - 10);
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

        if (this.marshY > 500) {
          this.dropping = false;
          this.marshY = 216;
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

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.86)';
    ctx.fillRect(0, 0, 360, 640);

    ctx.fillStyle = '#182442';
    ctx.fillRect(20, 88, 320, 464);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 88, 320, 464);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('☕ Горячий шоколад для Сони', 180, 118);

    if (this.phase === 'flavor') {
      ctx.fillStyle = '#cfe2ff';
      ctx.font = '11px monospace';
      ctx.fillText('Выбери вкус напитка:', 180, 152);

      this.flavors.forEach((fl, i) => {
        const y = 204 + i * 94;
        const sel = this.flavorIndex === i;
        ctx.fillStyle = sel ? '#29436e' : '#1b2947';
        ctx.fillRect(34, y, 292, 78);
        ctx.strokeStyle = sel ? '#ffd580' : '#4a628a';
        ctx.lineWidth = sel ? 2.5 : 1.5;
        ctx.strokeRect(34, y, 292, 78);

        // Иконка кружки
        ctx.fillStyle = fl.color;
        ctx.fillRect(48, y + 20, 28, 32);
        ctx.strokeStyle = '#f4f1ea';
        ctx.lineWidth = 2;
        ctx.strokeRect(48, y + 20, 28, 32);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffd580';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(fl.title, 90, y + 28);

        ctx.fillStyle = '#eaf0fa';
        ctx.font = '10px monospace';
        ctx.fillText(fl.desc, 90, y + 50);
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('[A] или тап — Выбрать', 180, 514);
      return;
    }

    // Фаза ловли маршмеллоу
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`Вкус: ${this.chosenFlavor.title}`, 180, 146);

    let dots = '';
    for (let i = 0; i < this.targetCaught; i++) {
      dots += i < this.caught ? '● ' : '○ ';
    }
    ctx.fillStyle = '#ff9eb5';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`Маршмеллоу: ${dots.trim()}`, 180, 174);

    // Зона падения
    ctx.fillStyle = '#111a30';
    ctx.fillRect(38, 194, 284, 290);
    ctx.strokeStyle = '#3f5685';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(38, 194, 284, 290);

    // Пунктирная направляющая
    ctx.fillStyle = 'rgba(255, 213, 128, 0.14)';
    ctx.fillRect(this.mugX - this.mugW / 2, 200, this.mugW, 240);

    // Кружка внизу
    const mx = this.mugX - this.mugW / 2;
    const my = this.mugY;
    ctx.fillStyle = '#c43b57';
    ctx.fillRect(mx, my, this.mugW, 44);
    ctx.strokeStyle = '#f4f1ea';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, my, this.mugW, 44);
    // Ручка кружки
    ctx.strokeRect(mx + this.mugW, my + 10, 12, 22);
    // Жидкость какао
    ctx.fillStyle = this.chosenFlavor.color;
    ctx.fillRect(mx + 4, my + 4, this.mugW - 8, 10);

    // Пойманные маршмеллоу в кружке
    for (let i = 0; i < this.caught; i++) {
      ctx.fillStyle = '#fff5f8';
      ctx.fillRect(mx + 12 + i * 18, my - 4, 14, 10);
    }

    // Движущийся/падающий маршмеллоу
    if (this.phase === 'marshmallow') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(this.marshX - 11), Math.round(this.marshY - 9), 22, 18);
      ctx.strokeStyle = '#ff9eb5';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(Math.round(this.marshX - 11), Math.round(this.marshY - 9), 22, 18);
    }

    // Частицы
    for (const p of this.particles) {
      ctx.fillStyle = '#ffd580';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
    }

    ctx.fillStyle = '#f4f1ea';
    ctx.font = '11px monospace';
    ctx.fillText(this.feedback, 180, 514);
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
