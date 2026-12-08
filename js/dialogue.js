export class DialogueManager {
  constructor(assets, audio) {
    this.assets = assets;
    this.audio = audio;
    this.active = false;
    this.lines = [];
    this.index = 0;
    this.charCount = 0;
    this.timer = 0;
    this.blipCounter = 0;
    this.onComplete = null;
    this.isWinter = false;
  }

  start(lines, onComplete = null, isWinter = false) {
    if (!lines || lines.length === 0) {
      if (onComplete) onComplete();
      return;
    }
    this.active = true;
    this.lines = lines;
    this.index = 0;
    this.charCount = 0;
    this.timer = 0;
    this.blipCounter = 0;
    this.onComplete = onComplete;
    this.isWinter = isWinter;
  }

  advance() {
    if (!this.active) return;
    const current = this.lines[this.index];
    const fullLen = current.text.length;

    if (this.charCount < fullLen) {
      this.charCount = fullLen;
    } else {
      this.index++;
      if (this.index >= this.lines.length) {
        this.active = false;
        const cb = this.onComplete;
        this.onComplete = null;
        if (cb) cb();
      } else {
        this.charCount = 0;
        this.timer = 0;
      }
    }
  }

  update(dt, input) {
    if (!this.active) return;

    const current = this.lines[this.index];
    const fullLen = current.text.length;

    if (this.charCount < fullLen) {
      this.timer += dt;
      while (this.timer >= 0.028 && this.charCount < fullLen) {
        this.timer -= 0.028;
        this.charCount++;
        this.blipCounter++;
        if (this.blipCounter % 3 === 0) {
          this.audio.playSfx('sfx_blip');
        }
      }
    }

    if (input.justPressed('action')) {
      this.advance();
    }
  }

  render(ctx) {
    if (!this.active) return;
    const current = this.lines[this.index];

    const boxX = 8;
    const boxY = 508;
    const boxW = 344;
    const boxH = 118;

    const uiBox = this.assets.getImage('ui_dialogue');
    if (uiBox) {
      ctx.drawImage(uiBox, 145, 365, 2430, 825, boxX, boxY, boxW, boxH);
    } else {
      ctx.fillStyle = 'rgba(13, 18, 36, 0.94)';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);
    }

    // Имя в верхней табличке
    if (current.speaker) {
      ctx.fillStyle = '#ffe299';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(current.speaker, boxX + 94, boxY + 14);
    }

    let textX = boxX + 24;
    let textMaxW = boxW - 48;

    // Портрет персонажа из спрайт-листа
    if (current.portrait) {
      const pX = boxX + 22;
      const pY = boxY + 34;
      const pSize = 62;
      ctx.fillStyle = '#1b2640';
      ctx.fillRect(pX, pY, pSize, pSize);
      this.assets.drawPortrait(ctx, current.portrait, pX, pY, pSize, this.isWinter);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(pX, pY, pSize, pSize);

      textX = pX + pSize + 10;
      textMaxW = boxX + boxW - textX - 24;
    }

    const visibleText = current.text.slice(0, this.charCount);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const lines = this.wrapText(ctx, visibleText, textMaxW);
    for (let i = 0; i < Math.min(lines.length, 4); i++) {
      ctx.fillText(lines[i], textX, boxY + 36 + i * 16);
    }

    // Мигающая подсказка далее
    if (this.charCount >= current.text.length && Math.floor(Date.now() / 350) % 2 === 0) {
      ctx.fillStyle = '#ffe299';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('▼', boxX + boxW - 20, boxY + boxH - 22);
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
