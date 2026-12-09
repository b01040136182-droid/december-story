import {
  TelegramBotMinigame,
  CatchMomentMinigame,
  CocoaMinigame,
  GiftMemoryMinigame,
  ConfessionChatMinigame,
  TidyRoomMinigame,
  SnowmanMinigame,
  SnowflakeCatchMinigame,
  DormFeastMinigame,
  MoviePickerMinigame,
  PackBagMinigame,
  NewYearCountdownMinigame
} from './minigames.js?v=20';

const SAVE_KEY = 'december_story_save_v1';
const ACHIEVEMENTS_META = [
  { id: 'first_msg', title: 'Первое сообщение', desc: '3 декабря · Нашлась та самая анкета' },
  { id: 'bag_packed', title: 'Идеальные сборы', desc: 'Соня собрала сумочку на свидание' },
  { id: 'cocoa_master', title: 'Мастер какао', desc: 'Приготовил горячий шоколад с маршмеллоу' },
  { id: 'snow_globe', title: 'Снежный шар', desc: 'Выиграл зимний сувенир в ТЦ' },
  { id: 'park_magic', title: 'Первый поцелуй ♥', desc: '18 декабря · Под фонарём в парке' },
  { id: 'official_couple', title: 'Вместе с 28 декабря', desc: 'Официально стали парой ♥' },
  { id: 'new_year', title: 'Бой курантов', desc: '31 декабря · Загадали новогоднее желание' },
  { id: 'banana_feast', title: 'Банановые конфетки', desc: '6 января · Оливье, чай и любимые конфетки' }
];

export class SceneManager {
  constructor(assets, audio, dialogue, scenesData) {
    this.assets = assets;
    this.audio = audio;
    this.dialogue = dialogue;
    this.data = scenesData;

    this.mode = 'title'; // 'title' | 'intro' | 'explore' | 'minigame' | 'kiss_scene' | 'ch3_complete'
    this.currentChapterId = 'ch1';
    this.introTimer = 0;
    this.kissTimer = 0;
    this.ch3CompleteTimer = 0;
    this.minigame = null;
    this.minigameOverlay = false; // true = рисовать сцену под мини-игрой
    this.firstMessageText = '';
    this.girlChatDone = false;
    this.girlPrepTasks = { mirror: false, wardrobe: false, perfume: false };

    this.camX = 0;
    this.camY = 0;
    this.worldW = 360;
    this.worldH = 640;

    this.mallTasks = { cocoa: false, gift: false, photo: false };
    this.mallCocoaFlavor = '';
    this.photoFlashTimer = 0;

    this.parkTasks = { lantern: false, snowman: false, snowflakes: false };
    this.parkSnowmanStyle = '';
    this.parkSnowmanTitle = '';

    this.coupleAchievementUnlocked = false;
    this.achievementToastTimer = 0;
    this.achievementToastTitle = '';
    this.achievements = new Set();
    this.ch3Done = false;
    this.newYearWish = '';

    this.dormTasks = { clothes: false, lights: false, tea: false };
    this.dormEveningTasks = { feast: false, movie: false };
    this.chosenMovie = '';
    this.dormTimer = 45;
    this.dormGuestArrived = false;
    this.dormFadeTimer = 0;
    this.dormCleanSparkleTimer = 0;

    this.endingTimer = 0;
    this.endingSecretIndex = -1;
    this.endingHeartPulse = 0;

    this.animTime = 0;
    this.fadeAlpha = 0;

    this.player = {
      x: 146,
      y: 414,
      w: 76,
      h: 92,
      facingLeft: false,
      speed: 115,
      isMoving: false,
      animTimer: 0,
      blinkTimer: 2.8
    };

    this.follower = {
      active: false,
      x: 110,
      y: 470,
      w: 74,
      h: 90,
      facingLeft: false,
      isMoving: false,
      animTimer: 0,
      blinkTimer: 3.4
    };

    this.snowflakes = Array.from({ length: 48 }, () => ({
      x: Math.random() * 360,
      y: Math.random() * 640,
      speed: 22 + Math.random() * 30,
      drift: (Math.random() - 0.5) * 14
    }));

    this.nearbyHotspot = null;
    this.loadProgress();
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.achievements)) {
        this.achievements = new Set(parsed.achievements);
        if (this.achievements.has('official_couple')) {
          this.coupleAchievementUnlocked = true;
        }
      }
      if (parsed.choices) {
        this.mallCocoaFlavor = parsed.choices.cocoa || '';
        this.parkSnowmanTitle = parsed.choices.snowman || '';
        this.newYearWish = parsed.choices.wish || '';
        this.chosenMovie = parsed.choices.movie || '';
      }
    } catch (_) {
      // Игнорируем в приватном режиме Safari
    }
  }

  saveProgress() {
    try {
      const payload = {
        achievements: Array.from(this.achievements),
        choices: {
          cocoa: this.mallCocoaFlavor || '',
          snowman: this.parkSnowmanTitle || '',
          wish: this.newYearWish || '',
          movie: this.chosenMovie || ''
        }
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Игнорируем в приватном режиме Safari
    }
  }

  unlockAchievement(id) {
    const meta = ACHIEVEMENTS_META.find((a) => a.id === id);
    if (!meta) return;
    const isNew = !this.achievements.has(id);
    this.achievements.add(id);
    this.saveProgress();
    if (isNew) {
      this.achievementToastTitle = meta.title;
      this.achievementToastTimer = 4.2;
    }
  }

  getMemoriesSummary() {
    return {
      achievementsMeta: ACHIEVEMENTS_META,
      unlockedIds: this.achievements,
      choices: {
        cocoa: this.mallCocoaFlavor,
        snowman: this.parkSnowmanTitle,
        wish: this.newYearWish,
        movie: this.chosenMovie
      }
    };
  }

  getCameraBounds(ch) {
    if (ch && ch.camera) {
      return {
        worldW: ch.camera.worldW || 360,
        worldH: ch.camera.worldH || 640,
        offsetY: ch.camera.offsetY ?? 0
      };
    }
    return { worldW: 360, worldH: 640, offsetY: 0 };
  }

  startChapter(chapterId) {
    if (chapterId === 'ending') {
      this.enterEnding();
      return;
    }
    if (chapterId === 'ch3_newyear') {
      this.startNewYearScene();
      return;
    }

    this.currentChapterId = chapterId;
    const ch = this.data.chapters[chapterId];
    if (!ch) return;

    this.player.x = ch.spawn.x;
    this.player.y = ch.spawn.y;
    this.player.facingLeft = false;
    this.player.isMoving = false;
    this.player.animTimer = 0;

    this.follower.active = Boolean(ch.follower);
    this.follower.x = Math.max(24, ch.spawn.x - 42);
    this.follower.y = ch.spawn.y;
    this.follower.facingLeft = false;
    this.follower.isMoving = false;
    this.follower.animTimer = 0;
    this.fadeAlpha = 1;

    const cam = this.getCameraBounds(ch);
    this.worldW = cam.worldW;
    this.worldH = cam.worldH;
    this.camY = cam.offsetY;
    const maxCamX = Math.max(0, this.worldW - 360);
    this.camX = Math.max(0, Math.min(maxCamX, this.player.x + this.player.w / 2 - 180));

    this.minigame = null;
    this.minigameOverlay = false;

    if (chapterId === 'ch1_girl_room') {
      this.girlChatDone = false;
      this.girlPrepTasks = { mirror: false, wardrobe: false, perfume: false };
    }
    if (chapterId === 'ch2_mall') {
      this.mallTasks = { cocoa: false, gift: false, photo: false };
      this.mallCocoaFlavor = '';
      this.photoFlashTimer = 0;
    }
    if (chapterId === 'ch2_park') {
      this.parkTasks = { lantern: false, snowman: false, snowflakes: false };
      this.parkSnowmanStyle = '';
    }
    if (chapterId === 'ch3_boy_room') {
      this.ch3Done = false;
    }
    if ((chapterId === 'ch3_boy_room' || chapterId === 'ch3_girl_room') && this.coupleAchievementUnlocked) {
      this.audio.playBgm('bgm_love');
    }
    if (chapterId === 'ch4_dorm') {
      this.dormTasks = { clothes: false, lights: false, tea: false };
      this.dormEveningTasks = { feast: false, movie: false };
      this.chosenMovie = '';
      this.dormTimer = 45;
      this.dormGuestArrived = false;
      this.dormFadeTimer = 0;
      this.dormCleanSparkleTimer = 0;
      this.coupleAchievementUnlocked = true;
      this.audio.playBgm('bgm_love');
    }

    if (ch.calendarCol !== undefined) {
      this.mode = 'intro';
      this.introTimer = 0;
    } else {
      this.enterExplore(ch);
    }
  }

  enterExplore(ch) {
    this.mode = 'explore';
    this.fadeAlpha = 0.85;
    if (ch.introDialogue && ch.introDialogue.length > 0) {
      this.dialogue.start(ch.introDialogue, null, Boolean(ch.isWinter));
    }
  }

  enterEnding() {
    this.currentChapterId = 'ending';
    this.mode = 'ending';
    this.fadeAlpha = 1;
    this.endingTimer = 0;
    this.endingSecretIndex = -1;
    this.endingHeartPulse = 0;
    this.coupleAchievementUnlocked = true;
    this.minigame = null;
    this.minigameOverlay = false;
    this.dialogue.active = false;
    this.audio.playBgm('bgm_love');
  }

  startNewYearScene() {
    this.currentChapterId = 'ch3_newyear';
    this.mode = 'minigame';
    this.minigameOverlay = false;
    this.fadeAlpha = 1;
    this.coupleAchievementUnlocked = true;
    this.dialogue.active = false;
    this.audio.playBgm('bgm_love');
    this.minigame = new NewYearCountdownMinigame(this.assets, this.audio, (wish) => {
      this.newYearWish = wish || '';
      this.unlockAchievement('new_year');
      this.minigame = null;
      this.minigameOverlay = false;
      this.startChapter('ch4_dorm');
    });
  }

  openTelegramMinigame() {
    this.mode = 'minigame';
    this.minigameOverlay = false;
    this.minigame = new TelegramBotMinigame(
      this.assets,
      this.audio,
      this.data.minigames.telegramBot,
      (sentMsg) => {
        this.firstMessageText = sentMsg;
        this.unlockAchievement('first_msg');
        this.minigame = null;
        this.startChapter('ch1_girl_room');
      },
      { mode: 'boy_send' }
    );
  }

  openGirlChatMinigame() {
    this.mode = 'minigame';
    this.minigameOverlay = false;
    this.minigame = new TelegramBotMinigame(
      this.assets,
      this.audio,
      this.data.minigames.telegramBot,
      () => {
        this.minigame = null;
        this.mode = 'explore';
        this.girlChatDone = true;
        this.dialogue.start([
          {
            speaker: 'Соня',
            portrait: 'gf_blush',
            text: 'Ура! Мы договорились встретиться! Надо собраться: заглянуть к зеркалу, выбрать образ в шкафу и надушиться!'
          }
        ]);
      },
      { mode: 'girl_chat', initialMessage: this.firstMessageText }
    );
  }

  getActiveHotspots(ch) {
    if (this.currentChapterId === 'ch4_dorm') {
      if (this.dormGuestArrived) {
        return (ch.hotspots || []).filter((hs) => hs.stage === 'evening');
      }
      const allDone = Object.values(this.dormTasks).every(Boolean);
      if (allDone) {
        return (ch.hotspots || []).filter((hs) => hs.id === 'dorm_door');
      }
      return (ch.hotspots || []).filter((hs) => !hs.stage && hs.id !== 'dorm_door');
    }
    if (this.currentChapterId !== 'ch1_girl_room') {
      return ch.hotspots || [];
    }
    if (!this.girlChatDone) {
      return (ch.hotspots || []).filter((hs) => hs.id === 'phone_girl');
    }
    return (ch.hotspots || []).filter((hs) => hs.id !== 'phone_girl');
  }

  handleCanvasTap(cx, cy) {
    if (this.mode === 'title') {
      this.audio.initAndPlay('bgm_winter');
      this.startChapter('ch1');
      return;
    }

    if (this.mode === 'intro') {
      const ch = this.data.chapters[this.currentChapterId];
      if (this.introTimer >= 0.35) this.enterExplore(ch);
      return;
    }

    if (this.mode === 'kiss_scene') {
      if (this.kissTimer >= 2.2) {
        this.startChapter('ch3_boy_room');
      }
      return;
    }

    if (this.mode === 'ch3_complete') {
      if (this.ch3CompleteTimer >= 1.2) {
        this.startChapter('ch3_newyear');
      }
      return;
    }

    if (this.mode === 'dorm_fade') {
      if (this.dormFadeTimer >= 1.2) {
        this.enterEnding();
      }
      return;
    }

    if (this.mode === 'ending') {
      const secrets = this.data.minigames.endingSecrets || [];
      if (typeof cx === 'number' && typeof cy === 'number') {
        // Секретное сердечко на открытке
        if (cx >= 292 && cx <= 342 && cy >= 494 && cy <= 552 && secrets.length > 0) {
          this.endingSecretIndex = (this.endingSecretIndex + 1) % secrets.length;
          this.audio.playSfx('sfx_heart');
          return;
        }
        if (cy >= 584 && this.endingTimer >= 1.0) {
          this.startChapter('ch1');
          return;
        }
      }
      return;
    }

    if (this.mode === 'minigame' && this.minigame) {
      this.minigame.handleTap(cx, cy);
      return;
    }

    if (this.dialogue.active) {
      this.dialogue.advance();
      return;
    }

    // Тап прямо по иконке интерактивной точки или по подсказке [A]
    if (this.mode === 'explore' && typeof cx === 'number' && typeof cy === 'number') {
      const wx = cx + this.camX;
      const wy = cy + this.camY;
      const ch = this.data.chapters[this.currentChapterId];
      for (const hs of this.getActiveHotspots(ch)) {
        const ix = hs.iconX ?? hs.x;
        const iy = hs.iconY ?? hs.y - 46;
        if (Math.hypot(wx - ix, wy - iy) <= 32) {
          this.triggerHotspot(hs, ch);
          return;
        }
      }
      if (this.nearbyHotspot) {
        const bx = this.player.x + this.player.w / 2;
        const by = this.player.y - 14;
        if (Math.abs(wx - bx) <= 60 && Math.abs(wy - by) <= 24) {
          this.triggerHotspot(this.nearbyHotspot, ch);
        }
      }
    }
  }

  triggerHotspot(hs, ch) {
    this.audio.playSfx('sfx_blip');
    if (hs.action === 'open_telegram') {
      this.dialogue.start(hs.dialogue, () => {
        this.openTelegramMinigame();
      }, Boolean(ch.isWinter));
      return;
    }
    if (hs.action === 'girl_open_chat') {
      this.dialogue.start(hs.dialogue, () => {
        this.openGirlChatMinigame();
      }, Boolean(ch.isWinter));
      return;
    }
    if (hs.prepTask) {
      if (!this.girlPrepTasks[hs.prepTask]) {
        this.girlPrepTasks[hs.prepTask] = true;
        this.audio.playSfx('sfx_heart');
      }
      this.dialogue.start(hs.dialogue, null, Boolean(ch.isWinter));
      return;
    }
    if (hs.action === 'girl_finish_prep') {
      const doneCount = Object.values(this.girlPrepTasks).filter(Boolean).length;
      if (doneCount < 3) {
        this.dialogue.start([
          {
            speaker: 'Соня',
            portrait: 'gf_normal',
            text: `Сначала нужно полностью собраться! Готово ${doneCount} из 3 (зеркало, шкаф, духи).`
          }
        ]);
      } else {
        this.audio.playSfx('sfx_heart');
        this.dialogue.start(
          [
            {
              speaker: 'Соня',
              portrait: 'gf_smile',
              text: 'Наряд готов! Осталось собрать самое нужное в сумочку и можно бежать в ТЦ!'
            }
          ],
          () => {
            this.mode = 'minigame';
            this.minigameOverlay = true;
            this.minigame = new PackBagMinigame(this.assets, this.audio, () => {
              this.minigame = null;
              this.minigameOverlay = false;
              this.mode = 'explore';
              this.unlockAchievement('bag_packed');
              this.audio.playSfx('sfx_heart');
              this.dialogue.start(
                [
                  {
                    speaker: 'Соня',
                    portrait: 'gf_laugh',
                    text: 'Всё в сумочке! Пора ехать в ТЦ на встречу с Максимом!'
                  }
                ],
                () => {
                  this.startChapter('ch2_mall');
                }
              );
            });
          }
        );
      }
      return;
    }
    if (hs.action === 'mall_cocoa_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new CocoaMinigame(this.assets, this.audio, (flavorTitle) => {
            this.minigame = null;
            this.minigameOverlay = false;
            this.mode = 'explore';
            this.mallTasks.cocoa = true;
            this.mallCocoaFlavor = flavorTitle;
            this.unlockAchievement('cocoa_master');
            this.audio.playSfx('sfx_heart');
            this.dialogue.start(
              [
                {
                  speaker: 'Соня',
                  portrait: 'gf_laugh',
                  text: `Ммм, «${flavorTitle}» с маршмеллоу — просто объедение! Спасибо, Максим ♥`
                }
              ],
              null,
              Boolean(ch.isWinter)
            );
          });
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'mall_gift_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new GiftMemoryMinigame(this.assets, this.audio, () => {
            this.minigame = null;
            this.minigameOverlay = false;
            this.mode = 'explore';
            this.mallTasks.gift = true;
            this.unlockAchievement('snow_globe');
            this.audio.playSfx('sfx_heart');
            this.dialogue.start(
              [
                {
                  speaker: 'Соня',
                  portrait: 'gf_blush',
                  text: 'Ух ты, маленький снежный шар! Я поставлю его на стол и буду вспоминать наш день ♥'
                }
              ],
              null,
              Boolean(ch.isWinter)
            );
          });
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'mall_photo') {
      this.photoFlashTimer = 0.45;
      this.mallTasks.photo = true;
      this.audio.playSfx('sfx_heart');
      this.dialogue.start(hs.dialogue, null, Boolean(ch.isWinter));
      return;
    }
    if (hs.action === 'park_wish') {
      this.parkTasks.lantern = true;
      this.audio.playSfx('sfx_heart');
      this.dialogue.start(hs.dialogue, null, Boolean(ch.isWinter));
      return;
    }
    if (hs.action === 'park_snowman_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new SnowmanMinigame(this.assets, this.audio, (chosenStyle) => {
            this.minigame = null;
            this.minigameOverlay = false;
            this.mode = 'explore';
            this.parkTasks.snowman = true;
            this.parkSnowmanStyle = chosenStyle ? chosenStyle.id : 'scarf';
            this.parkSnowmanTitle = chosenStyle ? chosenStyle.title : 'Красный шарфик';
            this.saveProgress();
            this.audio.playSfx('sfx_heart');
            this.dialogue.start(
              [
                {
                  speaker: 'Соня',
                  portrait: 'gf_laugh',
                  text: `Ура, наш мини-снеговик (${chosenStyle ? chosenStyle.title.toLowerCase() : 'красавец'}) готов! Будет охранять этот парк ♥`
                }
              ],
              null,
              Boolean(ch.isWinter)
            );
          });
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'park_snowflakes_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new SnowflakeCatchMinigame(this.assets, this.audio, () => {
            this.minigame = null;
            this.minigameOverlay = false;
            this.mode = 'explore';
            this.parkTasks.snowflakes = true;
            this.audio.playSfx('sfx_heart');
            this.dialogue.start(
              [
                {
                  speaker: 'Соня',
                  portrait: 'gf_blush',
                  text: 'Смотри, какие красивые узоры на варежке! Жаль, что они сразу тают…'
                },
                {
                  speaker: 'Максим',
                  portrait: 'hero_smile',
                  text: 'Зато этот вечер точно не растает — я его запомню навсегда.'
                }
              ],
              null,
              Boolean(ch.isWinter)
            );
          });
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'goto_park') {
      const lines = [...(hs.dialogue || [])];
      if (this.mallTasks.cocoa && this.mallTasks.gift) {
        lines.push({
          speaker: 'Максим',
          portrait: 'hero_smile',
          text: 'Какао в руках, подарок в кармане — самое время прогуляться по вечернему парку!'
        });
      }
      this.dialogue.start(
        lines,
        () => {
          this.startChapter('ch2_park');
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'dorm_tidy_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new TidyRoomMinigame(this.assets, this.audio, () => {
            this.minigame = null;
            this.minigameOverlay = false;
            this.mode = 'explore';
            this.dormTasks.clothes = true;
            this.dormCleanSparkleTimer = 2.4;
            this.audio.playSfx('sfx_heart');
            const allDone = Object.values(this.dormTasks).every(Boolean);
            this.dialogue.start(
              [
                {
                  speaker: 'Максим',
                  portrait: 'hero_smile',
                  text: 'Ух, совсем другое дело! Кровать заправлена, вещи убраны, пол чистый — красота!'
                }
              ],
              () => {
                if (allDone && !this.dormGuestArrived) {
                  this.audio.playSfx('sfx_msg');
                  this.dialogue.start([
                    {
                      speaker: 'Максим',
                      portrait: 'hero_blush',
                      text: '*Тук-тук-тук!* О, это Соня! Комната готова — бегу открывать дверь!'
                    }
                  ]);
                }
              },
              false
            );
          });
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.dormTask) {
      if (!this.dormTasks[hs.dormTask]) {
        this.dormTasks[hs.dormTask] = true;
        this.audio.playSfx('sfx_heart');
      }
      const allDone = Object.values(this.dormTasks).every(Boolean);
      const lines = [...(hs.dialogue || [])];
      this.dialogue.start(
        lines,
        () => {
          if (allDone && !this.dormGuestArrived) {
            this.audio.playSfx('sfx_msg');
            this.dialogue.start([
              {
                speaker: 'Максим',
                portrait: 'hero_blush',
                text: '*Тук-тук-тук!* О, это Соня! Комната готова — бегу открывать дверь!'
              }
            ]);
          }
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'dorm_open_door') {
      this.dormGuestArrived = true;
      this.player.x = 150;
      this.player.y = 416;
      this.player.facingLeft = false;
      this.follower.active = true;
      this.follower.x = 222;
      this.follower.y = 416;
      this.follower.facingLeft = true;
      this.audio.playSfx('sfx_heart');
      this.dialogue.start(
        [
          {
            speaker: 'Соня',
            portrait: 'gf_laugh',
            text: 'Привет, Максим! С Рождеством! Как же у тебя тепло и красиво!'
          },
          {
            speaker: 'Максим',
            portrait: 'hero_smile',
            text: 'Проходи скорее, согрейся с дороги! Я как раз заварил горячий чай и включил гирлянду.'
          },
          {
            speaker: 'Соня',
            portrait: 'gf_smile',
            text: 'И даже порядок успел навести! За окном январский снег, а здесь так уютно…'
          },
          {
            speaker: 'Максим',
            portrait: 'hero_blush',
            text: 'Когда ты рядом, любое место становится самым уютным на свете ♥'
          },
          {
            speaker: 'Максим',
            portrait: 'hero_smile',
            text: 'Пойдём к столу — поедим оливье с чаем и выберем фильм на ноутбуке!'
          }
        ],
        null,
        false
      );
      return;
    }
    if (hs.action === 'dorm_feast_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new DormFeastMinigame(this.assets, this.audio, () => {
            this.minigame = null;
            this.minigameOverlay = false;
            this.mode = 'explore';
            this.dormEveningTasks.feast = true;
            this.unlockAchievement('banana_feast');
            this.audio.playSfx('sfx_heart');
            this.dialogue.start(
              [
                {
                  speaker: 'Соня',
                  portrait: 'gf_laugh',
                  text: 'Оливье просто супер! Но эти банановые конфетки — это вообще любовь! ♥'
                },
                {
                  speaker: 'Максим',
                  portrait: 'hero_blush',
                  text: 'Знал, что тебе понравятся! Можем взять ещё целую горсть с собой к фильму.'
                }
              ],
              null,
              false
            );
          });
        },
        false
      );
      return;
    }
    if (hs.action === 'dorm_movie_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new MoviePickerMinigame(this.assets, this.audio, (movieTitle) => {
            this.minigame = null;
            this.minigameOverlay = false;
            this.mode = 'explore';
            this.dormEveningTasks.movie = true;
            this.chosenMovie = movieTitle;
            this.saveProgress();
            this.audio.playSfx('sfx_heart');
            this.dialogue.start(
              [
                {
                  speaker: 'Соня',
                  portrait: 'gf_smile',
                  text: `Отличный выбор — «${movieTitle}»! Пойдём устраиваться поудобнее!`
                }
              ],
              null,
              false
            );
          });
        },
        false
      );
      return;
    }
    if (hs.action === 'dorm_finish_evening') {
      if (!this.dormEveningTasks.feast || !this.dormEveningTasks.movie) {
        this.dialogue.start([
          {
            speaker: 'Соня',
            portrait: 'gf_smile',
            text: 'Сначала давай поедим оливье с банановыми конфетками и выберем фильм на ноутбуке!'
          }
        ]);
        return;
      }
      this.audio.playSfx('sfx_heart');
      this.dialogue.start(
        [
          {
            speaker: 'Соня',
            portrait: 'gf_blush',
            text: `У нас тёплый чай, вкуснейшие банановые конфетки и «${this.chosenMovie || 'любимый фильм'}»…`
          },
          {
            speaker: 'Максим',
            portrait: 'hero_blush',
            text: 'Самый тёплый рождественский вечер в моей жизни. Люблю тебя, Соня ♥'
          }
        ],
        () => {
          this.mode = 'dorm_fade';
          this.dormFadeTimer = 0;
        },
        false
      );
      return;
    }
    if (hs.action === 'ch3_boy_confess') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = false;
          this.minigame = new ConfessionChatMinigame(
            this.assets,
            this.audio,
            this.data.minigames.confessionChat,
            () => {
              this.minigame = null;
              this.startChapter('ch3_girl_room');
            },
            { mode: 'boy_confess' }
          );
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'ch3_girl_react') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          this.mode = 'minigame';
          this.minigameOverlay = false;
          this.minigame = new ConfessionChatMinigame(
            this.assets,
            this.audio,
            this.data.minigames.confessionChat,
            () => {
              this.minigame = null;
              this.mode = 'explore';
              this.coupleAchievementUnlocked = true;
              this.unlockAchievement('official_couple');
              this.achievementToastTimer = 5.0;
              this.ch3Done = true;
              this.audio.playBgm('bgm_love');
              this.audio.playSfx('sfx_heart');
              this.dialogue.start(
                [
                  {
                    speaker: 'Соня',
                    portrait: 'gf_surprised',
                    text: 'Ого… он правда это написал!!'
                  },
                  {
                    speaker: 'Соня',
                    portrait: 'gf_laugh',
                    text: '«Я твой парень, а ты моя девушка — мы пара». Как же я счастлива!'
                  },
                  {
                    speaker: 'Соня',
                    portrait: 'gf_blush',
                    text: '28 декабря — день, который я запомню навсегда ♥'
                  }
                ],
                () => {
                  this.mode = 'ch3_complete';
                  this.ch3CompleteTimer = 0;
                },
                Boolean(ch.isWinter)
              );
            },
            { mode: 'girl_react' }
          );
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.action === 'catch_moment_minigame') {
      this.dialogue.start(
        hs.dialogue,
        () => {
          // Ставим Максима и Соню напротив друг друга у лавочки под фонарём
          this.player.x = 104;
          this.player.y = 432;
          this.player.facingLeft = false;
          this.follower.x = 188;
          this.follower.y = 434;
          this.follower.facingLeft = true;

          this.mode = 'minigame';
          this.minigameOverlay = true;
          this.minigame = new CatchMomentMinigame(
            this.assets,
            this.audio,
            () => {
              // Сближаем героев при каждом удачном попадании
              this.player.x += 12;
              this.follower.x -= 12;
            },
            () => {
              this.minigame = null;
              this.minigameOverlay = false;
              this.mode = 'kiss_scene';
              this.kissTimer = 0;
              this.unlockAchievement('park_magic');
              this.audio.playSfx('sfx_heart');
            }
          );
        },
        Boolean(ch.isWinter)
      );
      return;
    }
    if (hs.dialogue) {
      this.dialogue.start(hs.dialogue, null, Boolean(ch.isWinter));
    }
  }

  update(dt, input) {
    this.animTime += dt;
    if (this.fadeAlpha > 0) {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 2.4);
    }

    if (this.photoFlashTimer > 0) {
      this.photoFlashTimer = Math.max(0, this.photoFlashTimer - dt);
    }
    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer = Math.max(0, this.achievementToastTimer - dt);
    }
    if (this.dormCleanSparkleTimer > 0) {
      this.dormCleanSparkleTimer = Math.max(0, this.dormCleanSparkleTimer - dt);
    }

    if (this.mode === 'title') {
      if (input.justPressed('action')) {
        this.audio.initAndPlay('bgm_winter');
        this.startChapter('ch1');
      }
      return;
    }

    const ch = this.data.chapters[this.currentChapterId];

    if (this.mode === 'intro') {
      this.introTimer += dt;
      if (this.introTimer >= 2.2 || (this.introTimer >= 0.35 && input.justPressed('action'))) {
        this.enterExplore(ch);
      }
      return;
    }

    if (ch && ch.snow) {
      this.updateSnow(dt);
    }

    if (this.mode === 'kiss_scene') {
      this.kissTimer += dt;
      if (this.kissTimer >= 2.2 && input.justPressed('action')) {
        this.startChapter('ch3_boy_room');
      }
      return;
    }

    if (this.mode === 'ch3_complete') {
      this.ch3CompleteTimer += dt;
      if (this.ch3CompleteTimer >= 1.2 && input.justPressed('action')) {
        this.startChapter('ch3_newyear');
      }
      return;
    }

    if (this.mode === 'dorm_fade') {
      this.dormFadeTimer += dt;
      this.updateSnow(dt);
      if (this.dormFadeTimer >= 3.6 || (this.dormFadeTimer >= 1.2 && input.justPressed('action'))) {
        this.enterEnding();
      }
      return;
    }

    if (this.mode === 'ending') {
      this.endingTimer += dt;
      this.endingHeartPulse += dt;
      this.updateSnow(dt);
      if (this.endingTimer >= 1.2 && input.justPressed('action')) {
        this.startChapter('ch1');
      }
      return;
    }

    if (this.mode === 'minigame' && this.minigame) {
      this.minigame.update(dt, input);
      return;
    }

    if (this.dialogue.active) {
      this.player.isMoving = false;
      this.follower.isMoving = false;
      this.dialogue.update(dt, input);
      return;
    }

    if (this.mode === 'explore') {
      if (this.currentChapterId === 'ch4_dorm' && !this.dormGuestArrived) {
        this.dormTimer = Math.max(0, this.dormTimer - dt);
      }
      this.updatePlayer(dt, input);
      const maxCamX = Math.max(0, this.worldW - 360);
      const targetCamX = Math.max(0, Math.min(maxCamX, this.player.x + this.player.w / 2 - 180));
      this.camX += (targetCamX - this.camX) * Math.min(1, dt * 6);
      if (this.follower.active) {
        this.updateFollower(dt);
      }
      this.updateEntityAnim(this.player, dt);
      if (this.follower.active) {
        this.updateEntityAnim(this.follower, dt);
      }
      this.checkHotspots(input);
    } else {
      this.player.isMoving = false;
      this.follower.isMoving = false;
    }
  }

  updateEntityAnim(entity, dt) {
    if (entity.isMoving) {
      entity.animTimer += dt;
    } else {
      entity.animTimer = 0;
      entity.blinkTimer -= dt;
      if (entity.blinkTimer <= 0) {
        entity.blinkTimer = 3.2 + Math.random() * 1.6;
      }
    }
  }

  getSpriteFrame(entity, role) {
    if (this.mode === 'kiss_scene') {
      return { row: 4, col: 2 + (Math.floor(this.kissTimer * 2.5) % 3) };
    }
    if (this.dialogue.active && this.dialogue.lines[this.dialogue.index]) {
      const line = this.dialogue.lines[this.dialogue.index];
      const isSpeaker =
        (role === 'boy' && line.speaker === 'Максим') ||
        (role === 'girl' && line.speaker === 'Соня');
      if (isSpeaker) {
        const p = line.portrait || '';
        if (p.includes('surprised') || p.includes('nervous')) {
          return { row: 3, col: 1 + (Math.floor(this.animTime * 5) % 4) };
        }
        if (p.includes('blush') || p.includes('laugh')) {
          return { row: 4, col: 2 + (Math.floor(this.animTime * 4) % 3) };
        }
        return { row: 2, col: 3 + (Math.floor(this.animTime * 5) % 3) };
      }
    }
    if (entity.isMoving) {
      return { row: 1, col: Math.floor(entity.animTimer * 10) % 8 };
    }
    if (entity.blinkTimer <= 0.24) {
      const idx = Math.min(2, Math.floor((0.24 - entity.blinkTimer) / 0.08));
      return { row: 0, col: [2, 3, 4][idx] };
    }
    return { row: 0, col: 0 };
  }

  updateFollower(dt) {
    const dx = this.player.x - this.follower.x;
    const dy = this.player.y - this.follower.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 44) {
      this.follower.isMoving = true;
      const speed = 102;
      this.follower.x += (dx / dist) * speed * dt;
      this.follower.y += (dy / dist) * speed * dt;
      if (Math.abs(dx) > 4) {
        this.follower.facingLeft = dx < 0;
      }
    } else {
      this.follower.isMoving = false;
    }
  }

  updateSnow(dt) {
    for (const s of this.snowflakes) {
      s.y += s.speed * dt;
      s.x += s.drift * dt;
      if (s.y > 640) {
        s.y = -4;
        s.x = Math.random() * 360;
      }
      if (s.x < 0) s.x = 360;
      if (s.x > 360) s.x = 0;
    }
  }

  updatePlayer(dt, input) {
    let dx = 0;
    let dy = 0;
    if (input.isHeld('left')) {
      dx = -1;
      this.player.facingLeft = true;
    } else if (input.isHeld('right')) {
      dx = 1;
      this.player.facingLeft = false;
    }
    if (input.isHeld('up')) dy = -1;
    if (input.isHeld('down')) dy = 1;

    if (dx !== 0 || dy !== 0) {
      if (dx !== 0 && dy !== 0) {
        dx *= 0.7071;
        dy *= 0.7071;
      }
      const ch = this.data.chapters[this.currentChapterId];
      const prevX = this.player.x;
      const prevY = this.player.y;
      const nextX = this.player.x + dx * this.player.speed * dt;
      const nextY = this.player.y + dy * this.player.speed * dt;

      if (this.canStandAt(nextX, this.player.y, ch)) {
        this.player.x = nextX;
      }
      if (this.canStandAt(this.player.x, nextY, ch)) {
        this.player.y = nextY;
      }
      this.player.isMoving = Math.abs(this.player.x - prevX) > 0.05 || Math.abs(this.player.y - prevY) > 0.05;
    } else {
      this.player.isMoving = false;
    }
  }

  canStandAt(px, py, ch) {
    // Точка ног персонажа (по центру ступней)
    const footX = px + this.player.w / 2;
    const footY = py + this.player.h - 4;
    const fb = ch.floorBounds;

    if (fb) {
      if (footX < fb.minX || footX > fb.maxX || footY < fb.minY || footY > fb.maxY) {
        return false;
      }
    }

    const footW = 26;
    const footH = 10;
    const fx = footX - footW / 2;
    const fy = footY - footH / 2;

    for (const c of ch.colliders || []) {
      if (fx < c.x + c.w && fx + footW > c.x && fy < c.y + c.h && fy + footH > c.y) {
        return false;
      }
    }
    return true;
  }

  checkHotspots(input) {
    const ch = this.data.chapters[this.currentChapterId];
    const footX = this.player.x + this.player.w / 2;
    const footY = this.player.y + this.player.h - 4;

    this.nearbyHotspot = null;
    let bestDist = Infinity;

    for (const hs of this.getActiveHotspots(ch)) {
      const dist = Math.hypot(footX - hs.x, footY - hs.y);
      if (dist <= (hs.radius || 52) && dist < bestDist) {
        bestDist = dist;
        this.nearbyHotspot = hs;
      }
    }

    if (this.nearbyHotspot && input.justPressed('action')) {
      this.triggerHotspot(this.nearbyHotspot, ch);
    }
  }

  render(ctx) {
    ctx.imageSmoothingEnabled = false;

    if (this.mode === 'title') {
      const titleBg = this.assets.getImage('bg_title');
      if (titleBg) ctx.drawImage(titleBg, 0, 0, 360, 640);
      const pulse = 0.65 + 0.35 * Math.sin(this.animTime * 3.5);
      ctx.fillStyle = `rgba(13, 18, 36, 0.85)`;
      ctx.fillRect(36, 566, 288, 38);
      ctx.strokeStyle = `rgba(255, 213, 128, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 566, 288, 38);
      ctx.fillStyle = `rgba(255, 213, 128, ${pulse})`;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('[A] или тап — Начать историю ♥', 180, 585);
      return;
    }

    if (this.mode === 'intro') {
      this.renderIntro(ctx);
      return;
    }

    if (this.mode === 'minigame' && this.minigame && !this.minigameOverlay) {
      this.minigame.render(ctx);
      return;
    }

    if (this.mode === 'ending') {
      this.renderEnding(ctx);
      return;
    }

    const ch = this.data.chapters[this.currentChapterId];
    const bg = this.assets.getImage(ch.bg);

    // Отрисовка мира с учётом камеры (зум и плавный сдвиг)
    ctx.save();
    ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

    if (bg) {
      ctx.drawImage(bg, 0, 0, this.worldW, this.worldH);
    }

    if (this.currentChapterId === 'ch4_dorm' && this.dormTasks.clothes && this.dormCleanSparkleTimer > 0) {
      const alpha = Math.min(1, this.dormCleanSparkleTimer / 0.8);
      const t = 2.4 - this.dormCleanSparkleTimer;
      ctx.fillStyle = `rgba(255, 224, 130, ${alpha})`;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pts = [
        [136, 424], [202, 434], [148, 486], [224, 480], [92, 496]
      ];
      pts.forEach(([px, py], i) => {
        const dy = Math.sin(t * 5 + i * 1.3) * 4;
        ctx.fillText('✦', px, py + dy);
      });
    }

    // Мерцающие огоньки на ёлке в ТЦ и гирляндах в комнатах
    this.renderAmbientLights(ctx);

    // Слепленный мини-снеговик в парке (Глава 2б)
    if (this.currentChapterId === 'ch2_park' && this.parkTasks.snowman) {
      this.renderParkSnowman(ctx, 294, 488, this.parkSnowmanStyle);
    }

    // Иконки интерактивных точек (только в режиме explore)
    if (this.mode === 'explore') {
      let iconIdx = 0;
      for (const hs of this.getActiveHotspots(ch)) {
        if (hs.icon) {
          if (hs.prepTask && this.girlPrepTasks[hs.prepTask]) continue;
          if (hs.mallTask && this.mallTasks[hs.mallTask]) continue;
          if (hs.dormTask && this.dormTasks[hs.dormTask]) continue;
          if (hs.dormEveningTask && this.dormEveningTasks[hs.dormEveningTask]) continue;
          if (hs.parkTask && this.parkTasks[hs.parkTask]) continue;
          const ix = hs.iconX ?? hs.x;
          const bob = Math.sin(this.animTime * 3.8 + iconIdx * 1.1) * 3;
          const iy = (hs.iconY ?? hs.y - 46) + bob;
          const isNear = this.nearbyHotspot && this.nearbyHotspot.id === hs.id;
          const size = isNear ? Math.round(33 + Math.sin(this.animTime * 7) * 2) : 28;
          this.assets.drawIcon(ctx, hs.icon.col, hs.icon.row, ix - size / 2, iy - size / 2, size, size);
          iconIdx++;
        }
      }
    }

    // Отрисовка персонажей (с Y-сортировкой, если есть спутник Соня)
    const sheetKey = ch.playerSheet || (ch.isWinter ? 'boy_winter' : 'boy_indoor');
    const followerSheet = ch.followerSheet || 'girl_winter';
    const playerRole = (this.currentChapterId === 'ch1_girl_room' || this.currentChapterId === 'ch3_girl_room') ? 'girl' : 'boy';
    const pFrame = this.getSpriteFrame(this.player, playerRole);
    const fFrame = this.getSpriteFrame(this.follower, 'girl');

    if (this.follower.active) {
      if (this.follower.y < this.player.y) {
        this.assets.drawSprite(ctx, followerSheet, fFrame.col, fFrame.row, this.follower.x, this.follower.y, this.follower.w, this.follower.h, this.follower.facingLeft);
        this.assets.drawSprite(ctx, sheetKey, pFrame.col, pFrame.row, this.player.x, this.player.y, this.player.w, this.player.h, this.player.facingLeft);
      } else {
        this.assets.drawSprite(ctx, sheetKey, pFrame.col, pFrame.row, this.player.x, this.player.y, this.player.w, this.player.h, this.player.facingLeft);
        this.assets.drawSprite(ctx, followerSheet, fFrame.col, fFrame.row, this.follower.x, this.follower.y, this.follower.w, this.follower.h, this.follower.facingLeft);
      }
    } else {
      this.assets.drawSprite(ctx, sheetKey, pFrame.col, pFrame.row, this.player.x, this.player.y, this.player.w, this.player.h, this.player.facingLeft);
    }

    // Подсказка [A] над головой персонажа
    if (this.mode === 'explore' && !this.dialogue.active && this.nearbyHotspot) {
      const label = `[A] ${this.nearbyHotspot.label}`;
      ctx.font = 'bold 11px monospace';
      const w = ctx.measureText(label).width + 16;
      const bx = Math.max(this.camX + 8, Math.min(this.camX + 352 - w, this.player.x + this.player.w / 2 - w / 2));
      const by = Math.max(this.camY + 12, this.player.y - 24);

      ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
      ctx.fillRect(bx, by, w, 22);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, w, 22);

      ctx.fillStyle = '#ffd580';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + w / 2, by + 11);
    }

    ctx.restore();

    // Плашка прогресса сборов в комнате Сони
    if (this.currentChapterId === 'ch1_girl_room' && this.girlChatDone && this.mode === 'explore') {
      const done = Object.values(this.girlPrepTasks).filter(Boolean).length;
      ctx.fillStyle = 'rgba(13, 18, 36, 0.88)';
      ctx.fillRect(14, 14, 210, 26);
      ctx.strokeStyle = done === 3 ? '#7dff9b' : '#ffd580';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(14, 14, 210, 26);
      ctx.fillStyle = done === 3 ? '#7dff9b' : '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(done === 3 ? 'Сборы: 3/3 — можно выходить!' : `Сборы на встречу: ${done}/3`, 22, 27);
    }

    // Плашка прогулки по ТЦ
    if (this.currentChapterId === 'ch2_mall' && this.mode === 'explore') {
      const done = Object.values(this.mallTasks).filter(Boolean).length;
      ctx.fillStyle = 'rgba(13, 18, 36, 0.86)';
      ctx.fillRect(14, 14, 198, 26);
      ctx.strokeStyle = done === 3 ? '#7dff9b' : '#ffd580';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(14, 14, 198, 26);
      ctx.fillStyle = done === 3 ? '#7dff9b' : '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(done === 3 ? 'ТЦ · Всё успели! ♥' : `ТЦ · Дела: ${done}/3`, 22, 27);
    }

    // Плашка прогулки по парку
    if (this.currentChapterId === 'ch2_park' && this.mode === 'explore') {
      const done = Object.values(this.parkTasks).filter(Boolean).length;
      ctx.fillStyle = 'rgba(13, 18, 36, 0.86)';
      ctx.fillRect(14, 14, 226, 26);
      ctx.strokeStyle = done === 3 ? '#7dff9b' : '#ffd580';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(14, 14, 226, 26);
      ctx.fillStyle = done === 3 ? '#7dff9b' : '#ffd580';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(done === 3 ? 'Парк · К лавочке под фонарём ♥' : `Парк · Моменты: ${done}/3`, 22, 27);
    }

    // Тёплое свечение гирлянды и плашка уюта в общежитии (Глава 4)
    if (this.currentChapterId === 'ch4_dorm') {
      if (this.dormTasks.lights) {
        ctx.fillStyle = 'rgba(255, 198, 108, 0.11)';
        ctx.fillRect(0, 0, 360, 640);
      }
      if (this.mode === 'explore' && !this.dormGuestArrived) {
        const done = Object.values(this.dormTasks).filter(Boolean).length;
        const sec = Math.ceil(this.dormTimer);
        const label = done === 3
          ? 'Тук-тук! Открой дверь Соне ♥'
          : (sec > 0 ? `Уют: ${done}/3 · ${sec}с` : `Уют: ${done}/3 · Соня уже идёт!`);
        ctx.fillStyle = 'rgba(13, 18, 36, 0.88)';
        ctx.fillRect(14, 14, 242, 26);
        ctx.strokeStyle = done === 3 ? '#7dff9b' : '#ffd580';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(14, 14, 242, 26);
        ctx.fillStyle = done === 3 ? '#7dff9b' : '#ffd580';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 22, 27);
      } else if (this.mode === 'explore' && this.dormGuestArrived) {
        const doneEv = Object.values(this.dormEveningTasks).filter(Boolean).length;
        const label = doneEv === 2 ? 'Всё готово — пора смотреть фильм ♥' : `Вечер вдвоём: ${doneEv}/2`;
        ctx.fillStyle = 'rgba(13, 18, 36, 0.88)';
        ctx.fillRect(14, 14, 250, 26);
        ctx.strokeStyle = doneEv === 2 ? '#7dff9b' : '#ffd580';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(14, 14, 250, 26);
        ctx.fillStyle = doneEv === 2 ? '#7dff9b' : '#ffd580';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 22, 27);
      }
    }

    // Процедурный мягкий снегопад поверх уличных сцен
    if (ch.snow) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (const s of this.snowflakes) {
        ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
      }
    }

    // Вспышка фотоаппарата у ёлки
    if (this.photoFlashTimer > 0) {
      const alpha = Math.min(0.85, (this.photoFlashTimer / 0.45) * 0.85);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(0, 0, 360, 640);
    }

    if (this.mode === 'minigame' && this.minigame && this.minigameOverlay) {
      this.minigame.render(ctx);
    }

    if (this.mode === 'kiss_scene') {
      this.renderKissOverlay(ctx);
    }

    if (this.mode === 'ch3_complete') {
      this.renderCh3CompleteOverlay(ctx);
    }

    if (this.mode === 'dorm_fade') {
      this.renderDormFade(ctx);
    }

    // Сердечко в углу HUD после признания 28 декабря
    if (this.coupleAchievementUnlocked && this.mode !== 'title' && this.mode !== 'intro') {
      this.assets.drawIcon(ctx, 1, 0, 322, 12, 26, 26);
    }

    // Ретро-уведомление о достижении
    if (this.achievementToastTimer > 0) {
      ctx.fillStyle = 'rgba(13, 18, 36, 0.94)';
      ctx.fillRect(16, 46, 328, 40);
      ctx.strokeStyle = '#ffd580';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 46, 328, 40);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd580';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('★ Достижение открыто:', 180, 58);
      ctx.fillStyle = '#ff9eb5';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(this.achievementToastTitle || 'Вместе с 28 декабря ♥', 180, 74);
    }

    this.dialogue.render(ctx);

    if (this.fadeAlpha > 0) {
      ctx.fillStyle = `rgba(11, 16, 33, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, 360, 640);
    }
  }

  renderAmbientLights(ctx) {
    let pts = null;
    if (this.currentChapterId === 'ch2_mall') {
      pts = [
        [225, 300], [214, 340], [238, 355], [202, 390], [248, 398],
        [192, 435], [225, 425], [258, 440], [205, 472], [244, 470]
      ];
    } else if (
      this.currentChapterId === 'ch1' ||
      this.currentChapterId === 'ch3_boy_room' ||
      (this.currentChapterId === 'ch4_dorm' && this.dormTasks.lights)
    ) {
      pts = [
        [82, 232], [116, 224], [152, 232], [190, 226], [228, 228], [268, 224], [306, 214]
      ];
    } else if (this.currentChapterId === 'ch1_girl_room' || this.currentChapterId === 'ch3_girl_room') {
      pts = [
        [52, 222], [94, 214], [136, 222], [182, 214], [226, 222], [272, 216], [312, 224]
      ];
    }
    if (!pts) return;

    pts.forEach(([lx, ly], i) => {
      const glow = 0.28 + 0.48 * Math.max(0, Math.sin(this.animTime * 3.2 + i * 1.4));
      ctx.fillStyle = `rgba(255, 224, 130, ${glow})`;
      ctx.fillRect(lx - 2, ly - 2, 4, 4);
      ctx.fillStyle = `rgba(255, 250, 220, ${glow * 0.9})`;
      ctx.fillRect(lx - 1, ly - 1, 2, 2);
    });
  }

  renderIntro(ctx) {
    const ch = this.data.chapters[this.currentChapterId];
    ctx.fillStyle = '#0b1021';
    ctx.fillRect(0, 0, 360, 640);

    if (ch.calendarCol !== undefined) {
      this.assets.drawIcon(ctx, ch.calendarCol, 6, 144, 210, 72, 72);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8fa1c7';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(ch.date, 180, 308);

    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(ch.title, 180, 340);
  }

  renderKissOverlay(ctx) {
    // Парящие пиксельные сердечки над Максимом и Соней
    const dy = Math.sin(this.kissTimer * 3) * 6;
    const midX = (this.player.x + this.follower.x) / 2 + 24;
    const topY = this.player.y - 24;
    this.assets.drawIcon(ctx, 1, 0, midX - 18, topY + dy, 36, 36);
    this.assets.drawIcon(ctx, 2, 0, midX - 50, topY + 14 - dy, 26, 26);
    this.assets.drawIcon(ctx, 2, 0, midX + 26, topY + 14 - dy, 26, 26);

    ctx.fillStyle = 'rgba(13, 18, 36, 0.9)';
    ctx.fillRect(20, 520, 320, 76);
    ctx.strokeStyle = '#ff7b9c';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 520, 320, 76);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('18 декабря · Первый поцелуй ♥', 180, 546);

    ctx.fillStyle = '#f4f1ea';
    ctx.font = '11px monospace';
    ctx.fillText(
      this.kissTimer >= 2.2 ? '[A] Продолжить · Глава 3 (28 декабря)' : 'Тот самый зимний вечер под фонарём...',
      180,
      574
    );
  }

  renderCh3CompleteOverlay(ctx) {
    ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
    ctx.fillRect(20, 220, 320, 160);
    ctx.strokeStyle = '#ff7b9c';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 220, 320, 160);

    this.assets.drawIcon(ctx, 1, 0, 162, 236, 36, 36);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('28 декабря · Мы — пара ♥', 180, 294);

    ctx.fillStyle = '#cfe2ff';
    ctx.font = '11px monospace';
    ctx.fillText('Глава 3 пройдена! Впереди Новый год…', 180, 324);

    ctx.fillStyle = '#7dff9b';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.ch3CompleteTimer >= 1.2 ? '[A] Продолжить · 31 декабря (Новый год)' : '…', 180, 354);
  }

  renderDormFade(ctx) {
    const p = Math.min(1, this.dormFadeTimer / 1.4);
    ctx.fillStyle = `rgba(11, 16, 33, ${0.45 + p * 0.43})`;
    ctx.fillRect(0, 0, 360, 640);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (const s of this.snowflakes) {
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }

    ctx.fillStyle = 'rgba(13, 18, 36, 0.88)';
    ctx.fillRect(22, 240, 316, 136);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 240, 316, 136);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('6 января · Свет приглушается…', 180, 274);

    ctx.fillStyle = '#f4f1ea';
    ctx.font = '11px monospace';
    ctx.fillText('За окном тихо падает январский снег,', 180, 304);
    ctx.fillText('а рядом — самый родной человек ♥', 180, 324);

    ctx.fillStyle = '#7dff9b';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(this.dormFadeTimer >= 1.2 ? '[A] Перейти к финальной открытке' : '…', 180, 354);
  }

  renderEnding(ctx) {
    const bg = this.assets.getImage('bg_ending');
    if (bg) {
      ctx.drawImage(bg, 0, 0, 360, 640);
    } else {
      ctx.fillStyle = '#1e2742';
      ctx.fillRect(0, 0, 360, 640);
    }

    // Мягкий снег поверх окна открытки
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (const s of this.snowflakes) {
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }

    // Нижняя панель открытки с личным посланием и секретным сердечком
    ctx.fillStyle = 'rgba(13, 18, 36, 0.90)';
    ctx.fillRect(18, 488, 324, 138);
    ctx.strokeStyle = '#ffd580';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 488, 324, 138);

    const secrets = this.data.minigames.endingSecrets || [];
    let defaultMsg = 'Соня, спасибо тебе за тот самый декабрь. Пусть впереди у нас будет ещё много тёплых зимних вечеров ♥';
    if (this.mallCocoaFlavor || this.chosenMovie) {
      const cocoaPart = this.mallCocoaFlavor ? `с ${this.mallCocoaFlavor.toLowerCase()}` : 'с горячим какао';
      const moviePart = this.chosenMovie ? `под «${this.chosenMovie}»` : 'за уютным фильмом';
      defaultMsg = `Соня, спасибо за наш декабрь ${cocoaPart}, банановые конфетки и вечер ${moviePart} ♥`;
    }
    const msg = this.endingSecretIndex >= 0 && secrets[this.endingSecretIndex]
      ? secrets[this.endingSecretIndex]
      : defaultMsg;

    ctx.fillStyle = this.endingSecretIndex >= 0 ? '#ff9eb5' : '#f4f1ea';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const words = msg.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 246 && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    lines.slice(0, 4).forEach((l, i) => {
      ctx.fillText(l, 30, 502 + i * 16);
    });

    // Секретное пульсирующее сердечко справа
    const pulse = Math.sin(this.endingHeartPulse * 4) * 2;
    this.assets.drawIcon(ctx, 1, 0, 298, 504 + pulse, 32, 32);
    ctx.fillStyle = '#ffd580';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('жми ♥', 314, 542);

    // Нижняя кнопка перезапуска
    ctx.fillStyle = '#7dff9b';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('[A] Сыграть историю заново · или меню ГЛАВЫ', 180, 606);
  }

  renderParkSnowman(ctx, cx, baseY, styleId) {
    // Тень на снегу
    ctx.fillStyle = 'rgba(18, 28, 56, 0.35)';
    ctx.fillRect(cx - 14, baseY - 2, 28, 5);
    // Три снежных кома
    ctx.fillStyle = '#dce8f8';
    ctx.fillRect(cx - 12, baseY - 20, 24, 20);
    ctx.fillRect(cx - 9, baseY - 34, 18, 16);
    ctx.fillRect(cx - 7, baseY - 46, 14, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 9, baseY - 18, 8, 8);
    ctx.fillRect(cx - 7, baseY - 32, 6, 6);
    ctx.fillRect(cx - 5, baseY - 44, 5, 5);
    // Глазки и морковка
    ctx.fillStyle = '#1d243b';
    ctx.fillRect(cx - 3, baseY - 42, 2, 2);
    ctx.fillRect(cx + 2, baseY - 42, 2, 2);
    ctx.fillStyle = '#f57c2c';
    ctx.fillRect(cx, baseY - 39, 5, 2);

    if (styleId === 'ushanka') {
      ctx.fillStyle = '#5c3c28';
      ctx.fillRect(cx - 7, baseY - 51, 14, 5);
      ctx.fillRect(cx - 9, baseY - 47, 3, 6);
      ctx.fillRect(cx + 6, baseY - 47, 3, 6);
    } else {
      ctx.fillStyle = styleId === 'sonya_scarf' ? '#f5ebd6' : '#d1384f';
      ctx.fillRect(cx - 7, baseY - 35, 14, 3);
      ctx.fillRect(cx + 2, baseY - 32, 4, 8);
    }
  }
}
