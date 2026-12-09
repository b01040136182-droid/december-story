export class TelegramBotMinigame {
  constructor(assets, audio, data, onComplete, options = {}) {
    this.assets = assets;
    this.audio = audio;
    this.data = data;
    this.onComplete = onComplete;

    // mode: 'boy_send' (Р°РЅРєРµС‚С‹ + РІС‹Р±РѕСЂ СЃРѕРѕР±С‰РµРЅРёСЏ + 24 С‡Р°СЃР°) | 'girl_chat' (РїРµСЂРµРїРёСЃРєР° Р·Р° РЎРѕРЅСЋ)
    this.mode = options.mode || 'boy_send';
    this.selectedMessage = options.initialMessage || data.firstMessages[0];

    this.phase = this.mode === 'girl_chat' ? 'chat' : 'profiles';
    this.profileIndex = 0;
    this.btnIndex = 0; // 0 = РџСЂРѕРїСѓСЃС‚РёС‚СЊ, 1 = РќР°РїРёСЃР°С‚СЊ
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
        this.noticeText = 'РќРµ-РЅРµ, РЎРѕРЅСЋ С‚РѕС‡РЅРѕ РЅРµР»СЊР·СЏ РїСЂРѕРїСѓСЃРєР°С‚СЊ! вќ¤';
        this.noticeTimer = 2.0;
        this.btnIndex = 1;
      }
    } else {
      if (this.btnIndex === 1) {
        this.audio.playSfx('sfx_blip');
        this.noticeText = current.rejectHint || 'РҐРј, РєР°Р¶РµС‚СЃСЏ, СЌС‚Рѕ РЅРµ СЃРѕРІСЃРµРј С‚Рѕ. Р›РёСЃС‚Р°РµРј РґР°Р»СЊС€Рµ!';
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
    ctx.fillText(`РђРЅРєРµС‚Р° ${this.profileIndex + 1} РёР· ${total}`, 180, 124);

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
      { label: 'рџ‘Ћ РџСЂРѕРїСѓСЃС‚РёС‚СЊ', x: 42, w: 130 },
      { label: 'вќ¤ РќР°РїРёСЃР°С‚СЊ', x: 188, w: 130 }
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
    ctx.fillText('РЎРѕРЅСЏ, 19 вќ¤', 100, 126);
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '10px monospace';
    ctx.fillText('Р’С‹Р±РµСЂРё РїРµСЂРІРѕРµ СЃРѕРѕР±С‰РµРЅРёРµ:', 100, 146);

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
    ctx.fillText('[A] РёР»Рё С‚Р°Рї вЂ” РћС‚РїСЂР°РІРёС‚СЊ', 180, 520);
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
    ctx.fillText('РџСЂРѕС€Р»Рѕ 24 С‡Р°СЃР°вЂ¦', 180, 336);

    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText('РўРµРј РІСЂРµРјРµРЅРµРј Сѓ РЎРѕРЅРё РґРѕРјР°вЂ¦', 180, 362);
  }

  renderChat(ctx) {
    // Р—Р°РіРѕР»РѕРІРѕРє С‡Р°С‚Р° СЃ РњР°РєСЃРёРјРѕРј (СЃРјРѕС‚СЂРёРј РіР»Р°Р·Р°РјРё РЎРѕРЅРё!)
    ctx.fillStyle = '#1b2b44';
    ctx.fillRect(26, 106, 308, 42);
    this.assets.drawPortrait(ctx, 'hero_smile', 36, 111, 32, false);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('РњР°РєСЃРёРј', 78, 121);
    ctx.fillStyle = '#7dc4ff';
    ctx.font = '10px monospace';
    ctx.fillText('РІ СЃРµС‚Рё', 78, 136);

    const visible = this.chatHistory.slice(-5);
    let y = 160;
    for (const item of visible) {
      // Р“Р»Р°Р·Р°РјРё РЎРѕРЅРё: СЃРѕРѕР±С‰РµРЅРёСЏ РЎРѕРЅРё СЃРїСЂР°РІР°, СЃРѕРѕР±С‰РµРЅРёСЏ РњР°РєСЃРёРјР° СЃР»РµРІР°!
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
    const hint = this.chatIndex < this.data.chatReplies.length ? '[A] РёР»Рё С‚Р°Рї вЂ” РћС‚РІРµС‚РёС‚СЊ' : '[A] РџРѕСЂР° СЃРѕР±РёСЂР°С‚СЊСЃСЏ РЅР° РІСЃС‚СЂРµС‡Сѓ! в™Ґ';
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
    this.feedback = 'РџРѕР№РјР°Р№ РјРѕРјРµРЅС‚ вЂ” РЅР°Р¶РјРё [A] РІ С†РµРЅС‚СЂРµ!';
    this.missReplies = [
      'РћР№, С‡СѓС‚СЊ РїРѕСЃРїРµС€РёР»вЂ¦ Р•С‰С‘ СЂР°Р·РѕРє!',
      'РЎРЅРµР¶РёРЅРєР° РЅР° РЅРѕСЃ СѓРїР°Р»Р°! РџСЂРѕР±СѓРµРј СЃРЅРѕРІР°.',
      'РџРѕС‡С‚Рё! РЎРµСЂРґС†Рµ Р±СЊС‘С‚СЃСЏ Р±С‹СЃС‚СЂРµРµвЂ¦'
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
      this.feedback = `Р•СЃС‚СЊ! (${this.hits}/${this.targetHits})`;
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

    // РЎС‡С‘С‚С‡РёРє СЃРµСЂРґРµС‡РµРє
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#ff9eb5';
    let hearts = '';
    for (let i = 0; i < this.targetHits; i++) {
      hearts += i < this.hits ? 'в™Ґ ' : 'в™Ў ';
    }
    ctx.fillText(`РџРѕР№РјР°С‚СЊ РјРѕРјРµРЅС‚: ${hearts.trim()}`, 180, boxY + 22);

    // Р“РѕСЂРёР·РѕРЅС‚Р°Р»СЊРЅР°СЏ РїРѕР»РѕСЃР°
    const barX = 42;
    const barY = boxY + 46;
    const barW = 276;
    const barH = 22;

    ctx.fillStyle = '#1b2642';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#596c9e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    // РџРѕРґСЃРІРµС‡РµРЅРЅР°СЏ Р·РѕРЅР° РІ С†РµРЅС‚СЂРµ (0.37..0.63)
    const zoneX = barX + barW * 0.37;
    const zoneW = barW * 0.26;
    ctx.fillStyle = 'rgba(255, 123, 156, 0.35)';
    ctx.fillRect(zoneX, barY + 1, zoneW, barH - 2);
    ctx.strokeStyle = '#ffd580';
    ctx.strokeRect(zoneX, barY + 1, zoneW, barH - 2);

    // Р”РІРёР¶СѓС‰РµРµСЃСЏ РїРёРєСЃРµР»СЊРЅРѕРµ СЃРµСЂРґРµС‡РєРѕ РёР· UI_Interactions.png
    const hx = barX + this.pos * barW;
    this.assets.drawIcon(ctx, 0, 0, hx - 14, barY - 3, 28, 28);

    // РџРѕРґСЃРєР°Р·РєР°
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
      { id: 'classic', title: 'РљР»Р°СЃСЃРёС‡РµСЃРєРёР№ РєР°РєР°Рѕ', desc: 'РўС‘РїР»С‹Р№, РіСѓСЃС‚РѕР№, РєР°Рє РІ РґРµС‚СЃС‚РІРµ', color: '#7a4526', mugColor: '#b8324f', mugShade: '#871f37', iconKey: null },
      { id: 'caramel', title: 'РЎ СЃРѕР»С‘РЅРѕР№ РєР°СЂР°РјРµР»СЊСЋ', desc: 'РќРµР¶РЅС‹Р№ Рё СЃР»Р°РґРєРёР№ Р·РёРјРЅРёР№ РІРєСѓСЃ', color: '#a8642d', mugColor: '#e6d3b3', mugShade: '#bfa682', iconKey: 'cocoa_caramel' },
      { id: 'cinnamon', title: 'РЎ РєРѕСЂРёС†РµР№ Рё РІР°РЅРёР»СЊСЋ', desc: 'РџСЂСЏРЅС‹Р№ Р°СЂРѕРјР°С‚ РЅРѕРІРѕРіРѕРґРЅРµР№ СЏСЂРјР°СЂРєРё', color: '#8c4b32', mugColor: '#256147', mugShade: '#17402e', iconKey: 'cocoa_cinnamon' }
    ];
    this.flavorIndex = 0;
    this.phase = 'flavor'; // 'flavor' | 'marshmallow' | 'done'
    this.chosenFlavor = this.flavors[0];

    // РњРёРЅРё-РёРіСЂР° Р»РѕРІР»Рё РјР°СЂС€РјРµР»Р»РѕСѓ РІ РєСЂСѓР¶РєСѓ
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

    this.feedback = 'РќР°Р¶РјРё [A] РёР»Рё С‚Р°РїРЅРё вЂ” Р±СЂРѕСЃСЊ РјР°СЂС€РјРµР»Р»РѕСѓ!';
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

        // РџСЂРѕРІРµСЂРєР° РїРѕРїР°РґР°РЅРёСЏ РІ РєСЂСѓР¶РєСѓ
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
              this.feedback = 'РРґРµР°Р»СЊРЅС‹Р№ РіРѕСЂСЏС‡РёР№ С€РѕРєРѕР»Р°Рґ РіРѕС‚РѕРІ! в™Ґ';
            } else {
              this.feedback = `Р‘СѓР»СЊРє! РћС‚Р»РёС‡РЅРѕ (${this.caught}/${this.targetCaught})`;
            }
            return;
          }
        }

        if (this.marshY > 474) {
          this.dropping = false;
          this.marshY = 224;
          this.audio.playSfx('sfx_blip');
          this.feedback = 'РћР№, РјРёРјРѕ! РџСЂРѕР±СѓРµРј РµС‰С‘ СЂР°Р·РѕРє :)';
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
    // РўС‘РїР»С‹Р№ РґРµСЂРµРІСЏРЅРЅС‹Р№ Рё Р±РѕРєРµ-С„РѕРЅ РІ С‚РѕС‡РЅРѕСЃС‚Рё РІ СЃС‚РёР»Рµ РѕСЃС‚Р°Р»СЊРЅС‹С… РёРєРѕРЅРѕРє
    ctx.fillStyle = '#2d1c16';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#4a2b1d';
    ctx.fillRect(x, y + Math.round(size * 0.65), size, Math.round(size * 0.35));

    // РћРіРѕРЅСЊРєРё Р±РѕРєРµ
    const lights = [
      [0.2, 0.22], [0.46, 0.14], [0.78, 0.2], [0.85, 0.42]
    ];
    lights.forEach(([lx, ly]) => {
      ctx.fillStyle = 'rgba(255, 200, 95, 0.35)';
      ctx.fillRect(x + Math.round(lx * size) - 3, y + Math.round(ly * size) - 3, 7, 7);
      ctx.fillStyle = '#ffe28a';
      ctx.fillRect(x + Math.round(lx * size) - 1, y + Math.round(ly * size) - 1, 3, 3);
    });

    // РџР°СЂ
    ctx.fillStyle = 'rgba(255, 245, 235, 0.55)';
    ctx.fillRect(x + Math.round(size * 0.42), y + Math.round(size * 0.14), 3, 8);
    ctx.fillRect(x + Math.round(size * 0.56), y + Math.round(size * 0.18), 3, 7);

    // РљСЂР°СЃРЅР°СЏ РєСЂСѓР¶РєР°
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
    // Р СѓС‡РєР°
    ctx.strokeStyle = '#b8324f';
    ctx.lineWidth = 3;
    ctx.strokeRect(mx + mw, my + 5, 7, mh - 12);
    // РћР±РѕРґРѕРє Рё РєР°РєР°Рѕ
    ctx.fillStyle = '#f5ebd9';
    ctx.fillRect(mx - 1, my - 2, mw + 2, 4);
    ctx.fillStyle = '#5c2e14';
    ctx.fillRect(mx + 2, my + 2, mw - 4, 5);
    // РњР°СЂС€РјРµР»Р»РѕСѓ СЃРІРµСЂС…Сѓ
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
    // РњСЏРіРєР°СЏ РѕР±РІРѕРґРєР°
    ctx.fillStyle = '#3b2436';
    ctx.fillRect(x + 2, y - 1, w - 4, 1);
    ctx.fillRect(x + 2, y + h, w - 4, 1);
    ctx.fillRect(x - 1, y + 2, 1, h - 4);
    ctx.fillRect(x + w, y + 2, 1, h - 4);
    // РћСЃРЅРѕРІР°
    ctx.fillStyle = '#fff9fb';
    ctx.fillRect(x, y, w, h);
    // Р’РµСЂС…РЅРёР№ Р±Р»РёРє
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 3, y + 2, w - 6, 4);
    // РќРёР¶РЅСЏСЏ СЂРѕР·РѕРІР°С‚Рѕ-РєСЂРµРјРѕРІР°СЏ С‚РµРЅСЊ
    ctx.fillStyle = '#f5d0dc';
    ctx.fillRect(x + 1, y + h - 4, w - 2, 4);
    ctx.fillStyle = '#e3b1c3';
    ctx.fillRect(x + w - 4, y + 3, 3, h - 6);
  }

  drawKioskBackdrop(ctx, bx, by, bw, bh) {
    // РЈСЋС‚РЅС‹Р№ С‚С‘РјРЅРѕ-СЃРёРЅРёР№ + СЏРЅС‚Р°СЂРЅС‹Р№ С„РѕРЅ РІРµС‡РµСЂРЅРµРіРѕ РєРёРѕСЃРєР°
    const grad = ctx.createLinearGradient(0, by, 0, by + bh);
    grad.addColorStop(0, '#121933');
    grad.addColorStop(0.58, '#262038');
    grad.addColorStop(1, '#3b261d');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bw, bh);

    // РћРіРѕРЅСЊРєРё Р±РѕРєРµ РЅР° С„РѕРЅРµ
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

    // Р•Р»РѕРІР°СЏ РіРёСЂР»СЏРЅРґР° СЃРІРµСЂС…Сѓ СЃ Р»Р°РјРїРѕС‡РєР°РјРё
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

    // Р”РµСЂРµРІСЏРЅРЅС‹Р№ РїСЂРёР»Р°РІРѕРє СЃРЅРёР·Сѓ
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

    // РўРµРЅСЊ РЅР° РґРµСЂРµРІСЏРЅРЅРѕР№ СЃС‚РѕР№РєРµ
    ctx.fillStyle = 'rgba(20, 10, 8, 0.45)';
    ctx.fillRect(mx + 4, my + mh - 2, mw + 6, 6);

    // РР·РѕРіРЅСѓС‚Р°СЏ СЂСѓС‡РєР°
    ctx.fillStyle = fl.mugShade;
    ctx.fillRect(mx + mw, my + 11, 13, 24);
    ctx.fillStyle = fl.mugColor;
    ctx.fillRect(mx + mw, my + 12, 11, 20);
    ctx.fillStyle = '#3b261d';
    ctx.fillRect(mx + mw + 2, my + 17, 5, 10);

    // РћСЃРЅРѕРІРЅРѕРµ С‚РµР»Рѕ РєСЂСѓР¶РєРё
    ctx.fillStyle = fl.mugColor;
    ctx.fillRect(mx, my + 2, mw, mh - 4);
    ctx.fillRect(mx + 3, my + mh - 2, mw - 6, 2);

    // РўРµРЅСЊ СЃРїСЂР°РІР° Рё Р±Р»РёРє СЃР»РµРІР°
    ctx.fillStyle = fl.mugShade;
    ctx.fillRect(mx + mw - 14, my + 2, 14, mh - 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(mx + 6, my + 12, 5, mh - 20);

    // РЎР»РѕР№ РєР°РєР°Рѕ + РїРµРЅРєР° РЅР° РѕР±РѕРґРєРµ
    ctx.fillStyle = aligned ? '#ffd580' : '#f5ebd9';
    ctx.fillRect(mx - 1, my, mw + 2, 4);
    ctx.fillStyle = fl.color;
    ctx.fillRect(mx + 4, my + 4, mw - 8, 8);
    ctx.fillStyle = 'rgba(255, 245, 232, 0.45)';
    ctx.fillRect(mx + 10, my + 6, 18, 2);

    // РњР°Р»РµРЅСЊРєРѕРµ СЃРµСЂРґРµС‡РєРѕ РЅР° РєСЂСѓР¶РєРµ
    ctx.fillStyle = '#ffd580';
    ctx.fillRect(mx + Math.round(mw / 2) - 4, my + 23, 3, 3);
    ctx.fillRect(mx + Math.round(mw / 2) + 1, my + 23, 3, 3);
    ctx.fillRect(mx + Math.round(mw / 2) - 3, my + 26, 6, 3);
    ctx.fillRect(mx + Math.round(mw / 2) - 1, my + 29, 2, 2);

    // РџРѕР№РјР°РЅРЅС‹Рµ РјР°СЂС€РјРµР»Р»РѕСѓ РІ РєСЂСѓР¶РєРµ
    for (let i = 0; i < this.caught; i++) {
      this.drawPixelMarshmallow(ctx, mx + 17 + i * 21, my + 2, 16, 11);
    }

    // Р›С‘РіРєРёР№ РїРѕРґРЅРёРјР°СЋС‰РёР№СЃСЏ РїР°СЂ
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

    // Р’РЅРµС€РЅСЏСЏ РїСЂР°Р·РґРЅРёС‡РЅР°СЏ РїР°РЅРµР»СЊ
    ctx.fillStyle = '#151d36';
    ctx.fillRect(18, 84, 324, 472);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 84, 324, 472);
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 1;
    ctx.strokeRect(23, 89, 314, 462);

    // РЁР°РїРєР° СЃ РёРєРѕРЅРєРѕР№ РєСЂСѓР¶РєРё РІРјРµСЃС‚Рѕ СЌРјРѕРґР·Рё
    this.drawClassicCocoaIcon(ctx, 36, 102, 24);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('Р“РѕСЂСЏС‡РёР№ С€РѕРєРѕР»Р°Рґ РґР»СЏ РЎРѕРЅРё', 68, 114);

    if (this.phase === 'flavor') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cfe2ff';
      ctx.font = '11px monospace';
      ctx.fillText('Р’С‹Р±РµСЂРё РІРєСѓСЃ РЅР°РїРёС‚РєР°:', 180, 152);

      this.flavors.forEach((fl, i) => {
        const y = 196 + i * 98;
        const sel = this.flavorIndex === i;
        ctx.fillStyle = sel ? '#243a63' : '#1a2542';
        ctx.fillRect(32, y, 296, 82);
        ctx.strokeStyle = sel ? '#ffd580' : '#435a85';
        ctx.lineWidth = sel ? 2.5 : 1.5;
        ctx.strokeRect(32, y, 296, 82);

        // Р Р°РјРєР° РёРєРѕРЅРєРё 56x56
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
        ctx.fillText(`${sel ? 'в–¶ ' : ''}${fl.title}`, 112, y + 30);

        ctx.fillStyle = '#dce6f7';
        ctx.font = '10px monospace';
        ctx.fillText(fl.desc, 112, y + 52);
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('[A] РёР»Рё С‚Р°Рї вЂ” Р’С‹Р±СЂР°С‚СЊ', 180, 522);
      return;
    }

    // Р¤Р°Р·Р° Р»РѕРІР»Рё РјР°СЂС€РјРµР»Р»РѕСѓ
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`Р’РєСѓСЃ: ${this.chosenFlavor.title}`, 180, 144);

    // РџСЂРѕРіСЂРµСЃСЃ-РёРєРѕРЅРєРё РјР°СЂС€РјРµР»Р»РѕСѓ РІРјРµСЃС‚Рѕ в—‹ в—‹ в—‹
    ctx.fillStyle = '#ff9eb5';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('РњР°СЂС€РјРµР»Р»РѕСѓ:', 170, 172);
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

    // РЈСЋС‚РЅС‹Р№ С„РѕРЅ РєРёРѕСЃРєР°
    const bx = 38;
    const by = 194;
    const bw = 284;
    const bh = 290;
    this.drawKioskBackdrop(ctx, bx, by, bw, bh);
    ctx.strokeStyle = '#4f6999';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    // РўРѕРЅРєР°СЏ РїСѓРЅРєС‚РёСЂРЅР°СЏ Р»РёРЅРёСЏ СЃР±СЂРѕСЃР° РїСЂСЏРјРѕ РїРѕРґ РјР°СЂС€РјРµР»Р»РѕСѓ
    const aligned = Math.abs(this.marshX - this.mugX) <= this.mugW / 2 - 4;
    if (this.phase === 'marshmallow') {
      ctx.fillStyle = aligned ? 'rgba(255, 213, 128, 0.55)' : 'rgba(255, 236, 200, 0.22)';
      for (let dy = Math.round(this.marshY + 14); dy < this.mugY - 4; dy += 12) {
        ctx.fillRect(Math.round(this.marshX - 1), dy, 2, 5);
      }
    }

    // Р”РµС‚Р°Р»СЊРЅР°СЏ РєСЂСѓР¶РєР° РЅР° РїСЂРёР»Р°РІРєРµ
    this.drawPixelMug(ctx, this.mugX, this.mugY, this.mugW, aligned);

    // Р”РІРёР¶СѓС‰РёР№СЃСЏ/РїР°РґР°СЋС‰РёР№ РјР°СЂС€РјРµР»Р»РѕСѓ
    if (this.phase === 'marshmallow') {
      const bob = this.dropping ? 0 : Math.sin(this.animTime * 5) * 2;
      this.drawPixelMarshmallow(ctx, this.marshX, this.marshY + bob, 22, 16);
    }

    // Р§Р°СЃС‚РёС†С‹ Рё РІСЃРїР»С‹РІР°СЋС‰РёРµ СЃРµСЂРґРµС‡РєРё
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
      { id: 'snowglobe', label: 'РЁР°СЂ', color: '#7dc4ff', icon: 'вќ„' },
      { id: 'mittens', label: 'Р’Р°СЂРµР¶РєРё', color: '#ff7b9c', icon: 'рџ§¤' },
      { id: 'ornament', label: 'РРіСЂСѓС€РєР°', color: '#ffd580', icon: 'в…' }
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
    this.feedback = 'РќР°Р№РґРё 3 РїР°СЂС‹ СЃСѓРІРµРЅРёСЂРѕРІ РґР»СЏ РЎРѕРЅРё!';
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
          this.feedback = 'Р’С‹ РІС‹РёРіСЂР°Р»Рё СЃРЅРµР¶РЅС‹Р№ С€Р°СЂ РґР»СЏ РЎРѕРЅРё! в™Ґ';
        } else {
          this.feedback = `РџР°СЂР° РЅР°Р№РґРµРЅР°! (${this.matchedPairs}/3)`;
        }
      } else {
        this.lockTimer = 0.75;
        this.feedback = 'РќРµ СЃРѕРІРїР°Р»Рѕ вЂ” Р·Р°РїРѕРјРёРЅР°РµРј Рё РїСЂРѕР±СѓРµРј РµС‰С‘!';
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
    ctx.fillText('рџЋЃ Р›Р°РІРєР° СЃСѓРІРµРЅРёСЂРѕРІ В· РџР°РјСЏС‚СЊ', 180, 128);

    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`РќР°Р№РґРµРЅРѕ РїР°СЂ: ${this.matchedPairs} / 3`, 180, 158);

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
    this.courageStep = 0; // 0 = РїСЂРѕРІРµСЂРёС‚СЊ, 1 = РѕС‚РїСЂР°РІРёС‚СЊ, 2 = РѕС‚РїСЂР°РІР»РµРЅРѕ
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
    this.renderHeader(ctx, 'gf_smile', 'РЎРѕРЅСЏ вќ¤', 'РІ СЃРµС‚Рё');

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
      ctx.fillText(this.courageStep === 0 ? 'Р§РµСЂРЅРѕРІРёРє СЃРѕРѕР±С‰РµРЅРёСЏ:' : 'РЎРµСЂРґС†Рµ РєРѕР»РѕС‚РёС‚СЃСЏвЂ¦ РѕС‚РїСЂР°РІР»СЏРµРј?', 46, 366);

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
        this.courageStep === 0 ? '[A] РќР°Р±СЂР°С‚СЊСЃСЏ СЃРјРµР»РѕСЃС‚Рё' : '[A] РћС‚РїСЂР°РІРёС‚СЊ РЎРѕРЅРµ! в™Ґ',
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
      ctx.fillText('Р”РѕСЃС‚Р°РІР»РµРЅРѕ! РўРµРј РІСЂРµРјРµРЅРµРј Сѓ РЎРѕРЅРёвЂ¦', 180, 530);
    }
  }

  renderGirlReact(ctx) {
    const status = this.girlPhase === 'typing' ? 'РїРµС‡Р°С‚Р°РµС‚вЂ¦' : 'РІ СЃРµС‚Рё';
    this.renderHeader(ctx, 'hero_blush', 'РњР°РєСЃРёРј', status);

    let y = 162;
    y += this.drawBubble(ctx, 36, y, 228, this.data.confessionText, false) + 12;

    if (this.girlPhase === 'typing') {
      const dots = '.'.repeat(1 + (Math.floor(this.typingTimer * 4) % 3));
      ctx.fillStyle = '#7dc4ff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`РЎРѕРЅСЏ РїРµС‡Р°С‚Р°РµС‚${dots}`, 180, 340);
      return;
    }

    if (this.girlPhase === 'pick_reply') {
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Р’С‹Р±РµСЂРё РѕС‚РІРµС‚ РґР»СЏ РњР°РєСЃРёРјР°:', 180, 284);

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
      ctx.fillText('[A] РёР»Рё С‚Р°Рї вЂ” РћС‚РїСЂР°РІРёС‚СЊ РѕС‚РІРµС‚', 180, 536);
      return;
    }

    // Р¤Р°Р·Р° sent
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
    ctx.fillText('[A] РўРµРїРµСЂСЊ РјС‹ РѕС„РёС†РёР°Р»СЊРЅРѕ РїР°СЂР° в™Ґ', 180, 542);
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
      { id: 'blanket', label: 'Р—Р°РїСЂР°РІРёС‚СЊ РєСЂРѕРІР°С‚СЊ', x: 180, y: 244, w: 98, h: 46, done: false },
      { id: 'hoodie', label: 'РЈР±СЂР°С‚СЊ РєРѕС„С‚Сѓ', x: 96, y: 312, w: 66, h: 44, done: false },
      { id: 'backpack', label: 'РџРѕСЃС‚Р°РІРёС‚СЊ СЂСЋРєР·Р°Рє', x: 86, y: 396, w: 58, h: 52, done: false },
      { id: 'socks', label: 'РЎРѕР±СЂР°С‚СЊ РЅРѕСЃРєРё', x: 182, y: 404, w: 56, h: 40, done: false },
      { id: 'bottles', label: 'Р’С‹РєРёРЅСѓС‚СЊ Р±СѓС‚С‹Р»РєРё', x: 266, y: 390, w: 54, h: 54, done: false }
    ];
    this.cursor = 0;
    this.tidiedCount = 0;
    this.sparkles = [];
    this.animTime = 0;
    this.done = false;
    this.doneTimer = 0;
    this.feedback = 'РќР°Р¶РјРё РЅР° РІРµС‰Рё РёР»Рё РІС‹Р±РµСЂРё D-pad + [A]!';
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
      if (Math.abs(cx - it.x) <= it.w / 2 + 8 && Math.abs(cy - it.y) <= it.h / 2 + 8) {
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
        x: it.x + (Math.random() - 0.5) * 32,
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
      this.feedback = 'РљРѕРјРЅР°С‚Р° СЃРёСЏРµС‚ С‡РёСЃС‚РѕС‚РѕР№! вњЁ';
    } else {
      this.audio.playSfx('sfx_blip');
      this.feedback = `Р“РѕС‚РѕРІРѕ: ${it.label} (${this.tidiedCount}/5)`;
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

  drawMessItem(ctx, it, selected) {
    const x = Math.round(it.x);
    const y = Math.round(it.y);

    if (selected) {
      const pulse = 1 + Math.sin(this.animTime * 6) * 1.5;
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        Math.round(x - it.w / 2 - 4 - pulse),
        Math.round(y - it.h / 2 - 4 - pulse),
        Math.round(it.w + 8 + pulse * 2),
        Math.round(it.h + 8 + pulse * 2)
      );
    }

    if (it.id === 'blanket') {
      // РЎРјСЏС‚РѕРµ РєСЂР°СЃРЅРѕРµ РѕРґРµСЏР»Рѕ
      ctx.fillStyle = '#a83645';
      ctx.fillRect(x - 36, y - 14, 72, 28);
      ctx.fillStyle = '#d15666';
      ctx.fillRect(x - 28, y - 10, 26, 12);
      ctx.fillRect(x + 4, y - 6, 22, 14);
      ctx.fillStyle = '#73202b';
      ctx.fillRect(x - 32, y + 6, 64, 6);
    } else if (it.id === 'hoodie') {
      // РЎРєРѕРјРєР°РЅРЅР°СЏ С‚РѕР»СЃС‚РѕРІРєР°
      ctx.fillStyle = '#4f6282';
      ctx.fillRect(x - 24, y - 12, 48, 24);
      ctx.fillStyle = '#6b82a8';
      ctx.fillRect(x - 16, y - 14, 30, 12);
      ctx.fillStyle = '#33425c';
      ctx.fillRect(x - 28, y + 2, 16, 10);
    } else if (it.id === 'backpack') {
      // Р›РµР¶Р°С‰РёР№ СЂСЋРєР·Р°Рє
      ctx.fillStyle = '#2a3347';
      ctx.fillRect(x - 18, y - 18, 36, 36);
      ctx.fillStyle = '#3d4a66';
      ctx.fillRect(x - 14, y - 14, 28, 16);
      ctx.fillStyle = '#ffd580';
      ctx.fillRect(x - 6, y - 2, 12, 4);
    } else if (it.id === 'socks') {
      // РџР°СЂР° СЂР°Р·Р±СЂРѕСЃР°РЅРЅС‹С… РЅРѕСЃРєРѕРІ
      ctx.fillStyle = '#e8edf7';
      ctx.fillRect(x - 18, y - 6, 16, 8);
      ctx.fillRect(x - 18, y + 2, 10, 6);
      ctx.fillStyle = '#ff9eb5';
      ctx.fillRect(x + 4, y - 8, 16, 8);
      ctx.fillRect(x + 10, y, 10, 6);
    } else if (it.id === 'bottles') {
      // РџР»Р°СЃС‚РёРєРѕРІС‹Рµ Р±СѓС‚С‹Р»РєРё
      ctx.fillStyle = '#89c7f5';
      ctx.fillRect(x - 14, y - 14, 12, 28);
      ctx.fillRect(x + 4, y - 10, 12, 24);
      ctx.fillStyle = '#e6f5ff';
      ctx.fillRect(x - 11, y - 18, 6, 4);
      ctx.fillRect(x + 7, y - 14, 6, 4);
    }
  }

  render(ctx) {
    ctx.fillStyle = 'rgba(11, 16, 33, 0.88)';
    ctx.fillRect(0, 0, 360, 640);

    // РњРѕРґР°Р»СЊРЅРѕРµ РѕРєРЅРѕ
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
    ctx.fillText('вњЁ РЈР±РѕСЂРєР° РїРµСЂРµРґ РїСЂРёС…РѕРґРѕРј РЎРѕРЅРё', 180, 114);

    // РџСЂРѕРіСЂРµСЃСЃ-Р±Р°СЂ С‡РёСЃС‚РѕС‚С‹
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText(`Р§РёСЃС‚РѕС‚Р°: ${this.tidiedCount} / ${this.items.length}`, 180, 140);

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

    // РђСЂРµРЅР° СЃ РїСЂРёР±Р»РёР¶С‘РЅРЅС‹Рј С„СЂР°РіРјРµРЅС‚РѕРј РєРѕРјРЅР°С‚С‹ РѕР±С‰РµР¶РёС‚РёСЏ
    const bx = 34;
    const by = 186;
    const bw = 292;
    const bh = 292;
    const bg = this.assets.getImage('bg_ch4_dorm');
    if (bg) {
      const sx = Math.round(bg.width * 0.16);
      const sy = Math.round(bg.height * 0.54);
      const sw = Math.round(bg.width * 0.68);
      const sh = Math.round(bg.height * 0.34);
      ctx.drawImage(bg, sx, sy, sw, sh, bx, by, bw, bh);
      ctx.fillStyle = 'rgba(13, 18, 36, 0.28)';
      ctx.fillRect(bx, by, bw, bh);
    } else {
      ctx.fillStyle = '#2c2233';
      ctx.fillRect(bx, by, bw, bh);
    }
    ctx.strokeStyle = '#4e6799';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    // Р•СЃР»Рё РєСЂРѕРІР°С‚СЊ СѓР¶Рµ Р·Р°РїСЂР°РІР»РµРЅР° вЂ” СЂРёСЃСѓРµРј Р°РєРєСѓСЂР°С‚РЅРѕРµ РїРѕРєСЂС‹РІР°Р»Рѕ
    if (this.items[0].done) {
      ctx.fillStyle = '#9e3a46';
      ctx.fillRect(126, 224, 108, 42);
      ctx.fillStyle = '#f2e5d0';
      ctx.fillRect(134, 218, 34, 14);
      ctx.fillStyle = '#d9b991';
      ctx.fillRect(126, 252, 108, 12);
    }

    // РќРµСѓР±СЂР°РЅРЅС‹Рµ РІРµС‰Рё
    this.items.forEach((it, i) => {
      if (!it.done) {
        this.drawMessItem(ctx, it, !this.done && this.cursor === i);
      }
    });

    // РџРѕРґРїРёСЃСЊ РІС‹Р±СЂР°РЅРЅРѕРіРѕ РїСЂРµРґРјРµС‚Р°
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

    // РСЃРєРѕСЂРєРё С‡РёСЃС‚РѕС‚С‹
    for (const sp of this.sparkles) {
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('вњ¦', Math.round(sp.x), Math.round(sp.y));
    }

    ctx.fillStyle = this.done ? '#7dff9b' : '#f4f1ea';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.feedback, 180, 518);
  }
}
