import { ensureProgress, hasDiscovered, isBossDead, addTitle, bumpStat } from './progress.js';
import { generateItem } from '../data/items.js';
import { playSfx } from './audio.js';

/**
 * Bölge seferleri: her haritanın kendi üç adımlı macera zinciri.
 *
 * Keşif noktaları ve bölge bossları zaten oyunda vardı; seferler bunları
 * "şu an ne yapmalıyım" sorusuna cevap veren, bölgeye özgü bir hikâye
 * etrafında toplar. Her adım tamamlandığında küçük bir ödül, sefer
 * bittiğinde bölgeye özel unvan, eşya ve kaynak verilir.
 *
 * İlerleme `player.progress.expeditions` altında tutulur; şema sürümü
 * değişmez, eski kayıtlar `ensureProgress` ile tamamlanır.
 */

const found = (siteId) => (game) => hasDiscovered(game.player, siteId);
const boss = (bossId) => (game) => isBossDead(game.player, bossId);
const arenaBeaten = (game) => (game.player?.progress?.stats?.arenaBest || 0) > 0;
const allLords = (game) => ['treant', 'guardian', 'ashlord', 'frostking']
  .every((id) => isBossDead(game.player, id));

export const EXPEDITIONS = [
  {
    id: 'forest',
    zone: 'forest',
    chapter: 'I. Bölüm',
    title: 'Kayıp Kervanın İzi',
    tagline: 'Avcılar kaçtı, izler kaldı.',
    intro: 'Terk edilmiş kamp, yırtılmış çadırlar ve kuzeye giden taze izler. Kervanın peşinde ormanın kalbine in.',
    steps: [
      {
        title: 'Terk Edilmiş Kampı bul',
        hint: 'Ormanın batısındaki avcı kampına git ve E ile incele.',
        scene: 'forest', x: 1150, y: 980, check: found('f_camp'),
      },
      {
        title: 'Avcının Günlüğü’nü oku',
        hint: 'Kampın doğusunda, ağaçların arasında bir günlük sayfası var.',
        scene: 'forest', x: 1700, y: 760, check: found('f_journal1'),
      },
      {
        title: 'Koru Lordu’nu yen',
        hint: 'Doğudaki Koru Lordu Sylvanor, Kök Kapısı’nı mühürlüyor.',
        scene: 'forest', x: 1575, y: 905, check: boss('treant'),
      },
    ],
    reward: { gold: 320, xp: 520, materials: { forge: 4, essence: 1 }, title: 'Kervan İzcisi', itemRarityBias: 1.6 },
  },
  {
    id: 'ruins',
    zone: 'ruins',
    chapter: 'II. Bölüm',
    title: 'Mühürlü Mezar',
    tagline: 'Taşlar konuşur, ölüler dinler.',
    intro: 'Harabelerin yazıtları bir mühürden söz ediyor. Mezar odasını bul, mührü tutan muhafızı indir.',
    steps: [
      {
        title: 'Taş Yazıt’ı çöz',
        hint: 'Harabelerin doğusundaki yazıt, mühürün sırrını taşıyor.',
        scene: 'ruins', x: 1720, y: 1180, check: found('r_journal2'),
      },
      {
        title: 'Mühürlü Mezar’ı aç',
        hint: 'Güneybatıdaki mezar odasına yaklaş ve E ile incele.',
        scene: 'ruins', x: 520, y: 1420, check: found('r_tomb'),
      },
      {
        title: 'Lanetli Muhafız’ı yen',
        hint: 'Doğudaki Lanetli Muhafız, Kül Ovaları yolunu kapatıyor.',
        scene: 'ruins', x: 2020, y: 1480, check: boss('guardian'),
      },
    ],
    reward: { gold: 560, xp: 980, materials: { essence: 2 }, title: 'Mühür Kırıcı', itemRarityBias: 1.8 },
  },
  {
    id: 'ash',
    zone: 'ash',
    chapter: 'III. Bölüm',
    title: 'Kül Kervanı',
    tagline: 'Burada her şey bir kez yandı.',
    intro: 'Yanmış bir kervan, erimiş bir örs. Kül Lordu’nun zırhını döven ocak hâlâ sıcak.',
    steps: [
      {
        title: 'Kül Kervanı’nı bul',
        hint: 'Batıdaki yanmış kervanın kalıntılarına bak.',
        scene: 'ash', x: 420, y: 1120, check: found('a_camp'),
      },
      {
        title: 'Erimiş Örs’e dokun',
        hint: 'Ovanın doğusundaki dev örs, Kül Lordu’nun zırhını taşıyor.',
        scene: 'ash', x: 1560, y: 1180, check: found('a_forge'),
      },
      {
        title: 'Kül Lordu’nu yen',
        hint: 'Doğudaki Kül Lordu Ashkar, Donmuş Yarık kapısını tutuyor.',
        scene: 'ash', x: 3180, y: 1480, check: boss('ashlord'),
      },
    ],
    reward: { gold: 880, xp: 1700, materials: { forge: 5, essence: 2 }, title: 'Kül Yolcusu', itemRarityBias: 2.0 },
  },
  {
    id: 'frost',
    zone: 'frost',
    chapter: 'IV. Bölüm',
    title: 'Sessiz Nokta',
    tagline: 'Rüzgârın durduğu yerde bir şey bekliyor.',
    intro: 'Buz mağarasında donmuş bir sefer ekibi var. Haritalarında tek bir işaret: sessiz nokta.',
    steps: [
      {
        title: 'Buz Mağarası’nı keşfet',
        hint: 'Yarığın kuzeybatısındaki mağaraya gir ve E ile incele.',
        scene: 'frost', x: 420, y: 260, check: found('fr_cave'),
      },
      {
        title: 'Sessiz Nokta’ya dokun',
        hint: 'Güneydoğuda, kar tanelerinin havada asılı kaldığı yer.',
        scene: 'frost', x: 1480, y: 1320, check: found('fr_still'),
      },
      {
        title: 'Donmuş Hükümdar’ı yen',
        hint: 'Güneydeki tahtında uyuyan Vharn’ı uyandır.',
        scene: 'frost', x: 3820, y: 1810, check: boss('frostking'),
      },
    ],
    reward: { gold: 1300, xp: 2600, materials: { essence: 3, evo: 1 }, title: 'Kışın Sesi', itemRarityBias: 2.2 },
  },
  {
    id: 'sanctum',
    zone: 'sanctum',
    chapter: 'Son Bölüm',
    title: 'Boş Taht',
    tagline: 'Dört mühür kırıldığında ne olacak?',
    intro: 'Kadim Dikilitaş dört lorddan söz ediyor. Taht boş ama soğuk değil; biri az önce kalkmış.',
    steps: [
      {
        title: 'Kadim Dikilitaş’ı oku',
        hint: 'Kadim Alan’ın kuzeyindeki dikilitaşa yaklaş ve E ile incele.',
        scene: 'sanctum', x: 700, y: 380, check: found('s_obelisk'),
      },
      {
        title: 'Boş Taht’a dokun',
        hint: 'Alanın ortasındaki taht, arenanın mührünü taşıyor.',
        scene: 'sanctum', x: 700, y: 860, check: found('s_throne'),
      },
      {
        title: 'Dört lordu devir',
        hint: 'Orman, Harabe, Kül ve Buz lordlarının hepsi düşmeli.',
        scene: 'sanctum', x: 700, y: 560, check: allLords,
      },
      {
        title: 'Kadim Arena’yı kazan',
        hint: 'Arena günde bir kez açılır; bir turu tamamla.',
        scene: 'sanctum', x: 700, y: 560, check: arenaBeaten,
      },
    ],
    reward: { gold: 2200, xp: 4600, materials: { evo: 2, essence: 4 }, title: 'Mirasçı', itemRarityBias: 2.6 },
  },
];

export const EXPEDITION_BY_ZONE = Object.fromEntries(EXPEDITIONS.map((expedition) => [expedition.zone, expedition]));

function materialName(key) {
  return { forge: 'demir cevheri', essence: 'öz', evo: 'evrim kristali' }[key] || key;
}

export class Expeditions {
  constructor(game) {
    this.game = game;
    this.timer = 0;
    this.announced = new Set();
  }

  reset() {
    this.announced.clear();
    this.timer = 0;
  }

  states() {
    const player = this.game.player;
    if (!player) return {};
    const progress = ensureProgress(player);
    if (!progress.expeditions || typeof progress.expeditions !== 'object') progress.expeditions = {};
    for (const expedition of EXPEDITIONS) {
      const state = progress.expeditions[expedition.id];
      if (!state || typeof state !== 'object') {
        progress.expeditions[expedition.id] = { index: 0, done: false };
      } else {
        state.index = Math.max(0, Math.min(expedition.steps.length, Number(state.index) || 0));
        state.done = state.done === true || state.index >= expedition.steps.length;
      }
    }
    return progress.expeditions;
  }

  /** Sahnenin sefer tanımı (kasabada yok). */
  definition(zone = this.game.sceneId) {
    return EXPEDITION_BY_ZONE[zone] || null;
  }

  state(zone = this.game.sceneId) {
    const expedition = this.definition(zone);
    if (!expedition) return null;
    return this.states()[expedition.id] || null;
  }

  current(zone = this.game.sceneId) {
    const expedition = this.definition(zone);
    const state = this.state(zone);
    if (!expedition || !state || state.done) return null;
    return expedition;
  }

  /** Seferin sıradaki adımı; bittiye null. */
  stepFor(zone = this.game.sceneId) {
    const expedition = this.current(zone);
    if (!expedition) return null;
    const state = this.state(zone);
    return expedition.steps[state.index] || null;
  }

  /** Bölgeye girişte seferin kancasını sohbete düşürür (oturumda bir kez). */
  announce(zoneId) {
    const expedition = this.definition(zoneId);
    if (!expedition) return;
    const state = this.state(zoneId);
    if (!state || state.done) return;
    const key = `${zoneId}:${state.index}`;
    if (this.announced.has(key)) return;
    this.announced.add(key);
    const step = expedition.steps[state.index];
    this.game.chat?.system(`[Sefer] ${expedition.title} — ${step.title}. ${step.hint}`);
  }

  update(dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.6;

    const game = this.game;
    const player = game.player;
    if (!player || player.dead) return;
    const expedition = this.current(game.sceneId);
    if (!expedition) return;
    const step = this.stepFor(game.sceneId);
    if (!step) return;

    let done = false;
    try {
      done = step.check(game) === true;
    } catch {
      done = false;
    }
    if (!done) return;
    this.completeStep(expedition, step);
  }

  completeStep(expedition, step) {
    const game = this.game;
    const player = game.player;
    const states = this.states();
    const state = states[expedition.id];
    if (!state || state.done) return;
    if (!expedition.steps[state.index]) return;
    state.index += 1;
    playSfx('quest');

    const finished = state.index >= expedition.steps.length;
    game.chat?.system(`[Sefer] ${expedition.title}: ${step.title} ✓ (${Math.min(state.index, expedition.steps.length)}/${expedition.steps.length})`);
    game.addFx({ type: 'nova', x: player.x, y: player.y - 16, radius: 90, color: '#fbbf24', life: 0.8 });

    if (!finished) {
      const next = expedition.steps[state.index];
      game.ui?.toast(`Sefer adımı: ${step.title} — sırada ${next.title}.`, 'good');
      game.chat?.system(`[Sefer] Sıradaki adım: ${next.title}. ${next.hint}`);
    } else {
      state.done = true;
      this.grantReward(expedition);
    }
    game.hud?.refresh();
    game.save?.();
  }

  grantReward(expedition) {
    const game = this.game;
    const player = game.player;
    const reward = expedition.reward || {};

    if (reward.gold) player.gold += reward.gold;
    if (reward.xp) game.gainXp?.(reward.xp);
    for (const [key, count] of Object.entries(reward.materials || {})) {
      if (!count) continue;
      player.materials[key] = (player.materials[key] || 0) + count;
    }
    let item = null;
    try {
      item = generateItem({
        level: Math.max(1, player.level),
        rarityBias: reward.itemRarityBias || 1.5,
      });
    } catch {
      item = null;
    }
    if (item && game.receiveItem) game.receiveItem(item);

    let titleGranted = false;
    if (reward.title) titleGranted = addTitle(player, reward.title);
    bumpStat(player, 'expeditions', 1);

    const parts = [];
    if (reward.gold) parts.push(`${reward.gold} altın`);
    if (reward.xp) parts.push(`${reward.xp} XP`);
    for (const [key, count] of Object.entries(reward.materials || {})) {
      if (count) parts.push(`${count} ${materialName(key)}`);
    }
    if (item) parts.push(item.name);

    playSfx('level');
    game.addFx({ type: 'nova', x: player.x, y: player.y - 24, radius: 160, color: '#fde047', life: 1.1 });
    game.addFx({ type: 'sparks', x: player.x, y: player.y - 30, color: '#fde047', seed: 3, life: 0.7 });
    game.chat?.system(`[Sefer] ${expedition.title} tamamlandı! ${parts.join(', ')}.`);
    game.ui?.toast(`Sefer tamamlandı: ${expedition.title} — ${parts.join(', ')}`, 'legendary');
    if (titleGranted) {
      game.chat?.system(`[Unvan] Yeni unvan kazandın: ${reward.title}`);
      game.ui?.toast(`Yeni unvan: ${reward.title}`, 'legendary');
    }
    game.dailies?.bump('event', 1);
    game.journalUI?.refresh();
  }

  /** Arayüz için: tüm seferler ve durumları. */
  list() {
    const states = this.states();
    return EXPEDITIONS.map((expedition) => {
      const state = states[expedition.id] || { index: 0, done: false };
      return {
        ...expedition,
        index: Math.min(state.index, expedition.steps.length),
        done: state.done,
      };
    });
  }

  progress(zone = this.game.sceneId) {
    const expedition = this.definition(zone);
    const state = this.state(zone);
    if (!expedition || !state) return null;
    return { current: Math.min(state.index, expedition.steps.length), total: expedition.steps.length, done: state.done };
  }
}
