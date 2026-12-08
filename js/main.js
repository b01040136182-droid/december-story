import { AssetLoader } from './assets.js?v=5';
import { AudioManager } from './audio.js?v=5';
import { InputManager } from './input.js?v=5';
import { DialogueManager } from './dialogue.js?v=5';
import { SceneManager } from './scenes.js?v=5';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const assets = new AssetLoader();
  const audio = new AudioManager(assets);
  const input = new InputManager();

  ctx.fillStyle = '#0b1021';
  ctx.fillRect(0, 0, 360, 640);
  ctx.fillStyle = '#ffd580';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Загрузка ассетов...', 180, 320);

  const [, scenesResp] = await Promise.all([
    assets.loadAll(),
    fetch('data/scenes.json?v=5')
  ]);
  const scenesData = await scenesResp.json();

  const dialogue = new DialogueManager(assets, audio);
  const scenes = new SceneManager(assets, audio, dialogue, scenesData);

  const muteBtn = document.getElementById('btn-mute');
  muteBtn.addEventListener('click', () => {
    const muted = audio.toggleMute();
    muteBtn.textContent = muted ? 'ЗВУК: ВЫКЛ' : 'ЗВУК: ВКЛ';
  });

  const chapterModal = document.getElementById('chapter-modal');
  const chapterList = document.getElementById('chapter-list');
  const btnChapters = document.getElementById('btn-chapters');
  const btnCloseChapters = document.getElementById('btn-close-chapters');

  const chaptersMeta = [
    { id: 'title', label: '0. Титульный экран', unlocked: true },
    { id: 'ch1', label: '1. Комната Максима (3 дек)', unlocked: true },
    { id: 'telegram', label: '1б. Экран Telegram-бота', unlocked: true },
    { id: 'ch1_girl_room', label: '1в. Комната Сони', unlocked: true },
    { id: 'ch2', label: '2. ТЦ и Парк (Часть 3)', unlocked: false },
    { id: 'ch4', label: '4. Общежитие и Финал (Часть 4)', unlocked: false }
  ];

  function renderChapterList() {
    chapterList.innerHTML = '';
    chaptersMeta.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pixel-btn';
      btn.textContent = ch.label;
      btn.disabled = !ch.unlocked;
      btn.addEventListener('click', () => {
        if (!ch.unlocked) return;
        if (ch.id === 'title') {
          scenes.mode = 'title';
        } else if (ch.id === 'telegram') {
          scenes.openTelegramMinigame();
        } else {
          scenes.startChapter(ch.id);
        }
        chapterModal.classList.add('hidden');
      });
      chapterList.appendChild(btn);
    });
  }

  btnChapters.addEventListener('click', () => {
    renderChapterList();
    chapterModal.classList.remove('hidden');
  });

  btnCloseChapters.addEventListener('click', () => {
    chapterModal.classList.add('hidden');
  });

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * 360;
    const cy = ((e.clientY - rect.top) / rect.height) * 640;
    scenes.handleCanvasTap(cx, cy);
  });

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    scenes.update(dt, input);
    scenes.render(ctx);
    input.endFrame();

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

bootstrap();
