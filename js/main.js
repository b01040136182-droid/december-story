import { AssetLoader } from './assets.js?v=20';
import { AudioManager } from './audio.js?v=20';
import { InputManager } from './input.js?v=20';
import { DialogueManager } from './dialogue.js?v=20';
import { SceneManager } from './scenes.js?v=20';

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
    fetch('data/scenes.json?v=20')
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
    { id: 'ch1', label: '1. 3 дек · Комната Максима', unlocked: true },
    { id: 'telegram', label: '1б. 3 дек · Telegram-бот', unlocked: true },
    { id: 'ch1_girl_room', label: '1в. 3 дек · Комната Сони', unlocked: true },
    { id: 'ch2_mall', label: '2а. 18 дек · ТЦ', unlocked: true },
    { id: 'ch2_park', label: '2б. 18 дек · Зимний парк', unlocked: true },
    { id: 'ch3_boy_room', label: '3а. 28 дек · Мы — пара (Максим)', unlocked: true },
    { id: 'ch3_girl_room', label: '3б. 28 дек · Ответ Сони', unlocked: true },
    { id: 'ch3_newyear', label: '3в. 31 дек · Новогодняя ночь', unlocked: true },
    { id: 'ch4_dorm', label: '4. 6 янв · Вечер в общежитии', unlocked: true },
    { id: 'ending', label: '★ Финал · Открытка', unlocked: true }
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

  const musicModal = document.getElementById('music-modal');
  const musicList = document.getElementById('music-list');
  const currentTrackLabel = document.getElementById('current-track-label');
  const btnMusic = document.getElementById('btn-music');
  const btnCloseMusic = document.getElementById('btn-close-music');
  const customAudioInput = document.getElementById('custom-audio-input');

  function renderMusicList() {
    currentTrackLabel.textContent = `Сейчас: ${audio.getCurrentTrackLabel()}`;
    musicList.innerHTML = '';
    audio.getTracks().forEach((tr) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pixel-btn';
      if (!audio.customTrackName && audio.selectedTrackId === tr.id) {
        btn.classList.add('active-track');
      }
      btn.textContent = tr.label;
      btn.addEventListener('click', () => {
        audio.selectTrack(tr.id);
        renderMusicList();
      });
      musicList.appendChild(btn);
    });
  }

  btnMusic.addEventListener('click', () => {
    renderMusicList();
    musicModal.classList.remove('hidden');
  });

  btnCloseMusic.addEventListener('click', () => {
    musicModal.classList.add('hidden');
  });

  customAudioInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      audio.loadCustomTrack(file);
      renderMusicList();
    }
  });

  const achModal = document.getElementById('achievements-modal');
  const achProgress = document.getElementById('achievements-progress');
  const achList = document.getElementById('achievements-list');
  const memoriesChoices = document.getElementById('memories-choices');
  const btnAchievements = document.getElementById('btn-achievements');
  const btnCloseAchievements = document.getElementById('btn-close-achievements');

  function renderAchievementsModal() {
    const summary = scenes.getMemoriesSummary();
    const total = summary.achievementsMeta.length;
    const count = summary.unlockedIds.size;
    achProgress.textContent = `Открыто достижений: ${count} / ${total}`;

    achList.innerHTML = '';
    summary.achievementsMeta.forEach((a) => {
      const unlocked = summary.unlockedIds.has(a.id);
      const card = document.createElement('div');
      card.className = `ach-item${unlocked ? ' unlocked' : ''}`;
      const title = document.createElement('div');
      title.className = 'ach-title';
      title.textContent = `${unlocked ? '★ ' : '☆ '}${a.title}`;
      const desc = document.createElement('div');
      desc.className = 'ach-desc';
      desc.textContent = unlocked ? a.desc : 'Ещё предстоит открыть…';
      card.appendChild(title);
      card.appendChild(desc);
      achList.appendChild(card);
    });

    const c = summary.choices;
    const parts = [];
    if (c.cocoa) parts.push(`☕ Какао: ${c.cocoa}`);
    if (c.snowman) parts.push(`⛄ Снеговик: ${c.snowman}`);
    if (c.wish) parts.push(`✨ Желание: ${c.wish}`);
    if (c.movie) parts.push(`🎬 Фильм: ${c.movie}`);
    memoriesChoices.textContent = parts.length > 0
      ? `Ваши выборы:\n${parts.join(' • ')}`
      : 'Пройдите мини-игры, чтобы сохранить ваши зимние выборы!';
  }

  btnAchievements.addEventListener('click', () => {
    renderAchievementsModal();
    achModal.classList.remove('hidden');
  });

  btnCloseAchievements.addEventListener('click', () => {
    achModal.classList.add('hidden');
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
