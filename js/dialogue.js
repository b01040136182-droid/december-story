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
  }

  start(lines, onComplete = null) {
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
  }

  update(dt, input) {
    if (!this.active) return;

    const current = this.lines[this.index];
    const fullLen = current.text.length;

    if (this.charCount < fullLen) {
      this.timer += dt;
      while (this.timer >= 0.03 && this.charCount < fullLen) {
        this.timer -= 0.03;
        this.charCount++;
        this.blipCounter++;
        if (this.blipCounter % 3 === 0) {
          this.audio.playSfx('sfx_blip');
        }
      }
    }

    if (input.justPressed('action')) {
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
  }

  render(ctx) {
    if (!this.active) return;
    const current = this.lines[this.index];
    const boxX = 8;
    const boxY = 164;
    const boxW = 304;
    const boxH = 68;

    ctx.fillStyle = 'rgba(13, 18, 36, 0.94)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);

    let textX = boxX + 10;
    const textMaxW = current.portrait ? boxW - 72 : boxW - 20;

    if (current.portrait) {
      const img = this.assets.getImage(current.portrait);
      if (img) {
        ctx.drawImage(img, boxX + 8, boxY + 10, 48, 48);
        ctx.strokeStyle = '#596c9e';
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX + 8, boxY + 10, 48, 48);
      }
      textX = boxX + 64;
    }

    if (current.speaker) {
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(current.speaker, textX, boxY + 8);
    }

    const visibleText = current.text.slice(0, this.charCount);
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const lines = this.wrapText(ctx, visibleText, textMaxW);
    const startY = current.speaker ? boxY + 22 : boxY + 12;
    for (let i = 0; i < Math.min(lines.length, 3); i++) {
      ctx.fillText(lines[i], textX, startY + i * 13);
    }

    if (this.charCount >= current.text.length) {
      if (Math.floor(Date.now() / 350) % 2 === 0) {
        ctx.fillStyle = '#ffd580';
        ctx.fillText('▼', boxX + boxW - 14, boxY + boxH - 14);
      }
    }
  }

  wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';

    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = testLine;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
}
