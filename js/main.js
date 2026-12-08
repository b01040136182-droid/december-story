import { AssetLoader } from './assets.js';
import { AudioManager } from './audio.js';
import { InputManager } from './input.js';
import { DialogueManager } from './dialogue.js';
import { SceneManager } from './scenes.js';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const assets = new AssetLoader();
  const audio = new AudioManager(assets);
  const input = new InputManager();

  // Экран загрузки
  ctx.fillStyle = '#0b1021';
  ctx.fillRect(0, 0, 320, 240);
  ctx.fillStyle = '#ffd580';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Загрузка...', 160, 120);

  const [, scenesResp] = await Promise.all([
    assets.loadAll(),
    fetch('data/scenes.json')
  ]);
  const scenesData = await scenesResp.json();

  const dialogue = new DialogueManager(assets, audio);
  const scenes = new SceneManager(assets, audio, dialogue, scenesData);

  // Кнопка звука
  const muteBtn = document.getElementById('btn-mute');
  muteBtn.addEventListener('click', () => {
    const muted = audio.toggleMute();
    muteBtn.textContent = muted ? 'ЗВУК: ВЫКЛ' : 'ЗВУК: ВКЛ';
  });

  // Меню выбора глав
  const chapterModal = document.getElementById('chapter-modal');
  const chapterList = document.getElementById('chapter-list');
  const btnChapters = document.getElementById('btn-chapters');
  const btnCloseChapters = document.getElementById('btn-close-chapters');

  const chaptersMeta = [
    { id: 'ch1', label: '1. 3 декабря · Первое сообщение', unlocked: true },
    { id: 'ch2_mall', label: '2. 18 декабря · Первая встреча', unlocked: true },
    { id: 'ch3', label: '3. 28 декабря · Официально вместе', unlocked: true },
    { id: 'ch4', label: '4. 6 января · Вечер в общежитии', unlocked: true },
    { id: 'ending', label: '❤ Наша открытка', unlocked: true }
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
        audio.initAndPlay('bgm_winter');
        if (ch.id === 'ending') {
          scenes.openEnding();
        } else {
          scenes.startChapter(ch.id);
        }
        chapterModal.classList.add('hidden');
      });
      chapterList.appendChild(btn);
    });
  }

  // Тап по canvas (для пасхалки на открытке)
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 320;
    const y = ((e.clientY - rect.top) / rect.height) * 240;
    scenes.handleCanvasTap(x, y);
  });

  btnChapters.addEventListener('click', () => {
    renderChapterList();
    chapterModal.classList.remove('hidden');
  });

  btnCloseChapters.addEventListener('click', () => {
    chapterModal.classList.add('hidden');
  });

  // Игровой цикл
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
