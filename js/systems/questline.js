import { ensureProgress, isBossDead } from './progress.js';
import { playSfx } from './audio.js';

/**
 * Yeni oyuncu görev zinciri: oyunun ilk 15 dakikasında ne yapacağını
 * gösterir, her adımda küçük bir ödül verir. İlerleme kayıtta
 * player.progress.questline altında tutulur (pixelrealm.save.v1 uyumlu).
 */
export const QUESTLINE = [
  {
    id: 'first_blood',
    kind: 'kills',
    title: 'İlk Kan',
    desc: "Orman'da 3 yaratık avla (kurt, goblin, fener fark etmez).",
    target: 3,
    progress: (game) => Math.min(3, game.player?.kills || 0),
    reward: { gold: 60, potions: 1 },
  },
  {
    id: 'reach_three',
    kind: 'level',
    title: 'Acemi Avcı',
    desc: '3. seviyeye ulaş. Seviye atlayınca canın ve manan dolar.',
    target: 3,
    progress: (game) => Math.min(3, game.player?.level || 1),
    reward: { gold: 120, materials: { forge: 2 } },
  },
  {
    id: 'explore_two',
    kind: 'discover',
    title: 'Kayıp İzler',
    desc: 'Haritadaki 2 keşif noktasını bul (yanına git, E ile incele).',
    target: 2,
    progress: (game) => Math.min(2, game.player?.progress?.discovered?.length || 0),
    reward: { gold: 100, potions: 1 },
  },
  {
    id: 'gear_up',
    kind: 'forge',
    title: 'Usta Eli',
    desc: "Demirci Oğuz'da kuşandığın bir eşyayı +1 bas (F).",
    target: 1,
    progress: (game) => {
      const gear = game.player?.equipment || {};
      for (const item of Object.values(gear)) {
        if (item && (item.upgrade || 0) >= 1) return 1;
      }
      return 0;
    },
    reward: { gold: 150, materials: { forge: 3 } },
  },
  {
    id: 'sylvanor',
    kind: 'boss',
    title: 'Koru Lordu',
    desc: "Orman'ın doğusundaki Koru Lordu Sylvanor'u yen ve Kök Kapısı'nı aç.",
    target: 1,
    progress: (game) => (isBossDead(game.player, 'treant') ? 1 : 0),
    reward: { gold: 350, potions: 2, materials: { essence: 2 } },
  },
];

function rewardText(reward = {}) {
  const parts = [];
  if (reward.gold) parts.push(`${reward.gold} altın`);
  if (reward.potions) parts.push(`${reward.potions} iksir`);
  for (const [key, count] of Object.entries(reward.materials || {})) {
    if (!count) continue;
    const label = key === 'forge' ? 'demir cevheri' : key === 'essence' ? 'öz' : 'evrim kristali';
    parts.push(`${count} ${label}`);
  }
  return parts.join(', ');
}

export class Questline {
  constructor(game) {
    this.game = game;
    this.timer = 0;
  }

  state() {
    const player = this.game.player;
    if (!player) return null;
    const progress = ensureProgress(player);
    return progress.questline;
  }

  current() {
    const state = this.state();
    if (!state) return null;
    if (state.index >= QUESTLINE.length) return null;
    return QUESTLINE[Math.max(0, state.index)];
  }

  update(dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.4;
    const quest = this.current();
    if (!quest) return;
    let value = 0;
    try {
      value = quest.progress(this.game) || 0;
    } catch {
      value = 0;
    }
    if (value >= quest.target) this.complete(quest);
  }

  complete(quest) {
    const game = this.game;
    const player = game.player;
    const state = this.state();
    if (!player || !state || state.done.includes(quest.id)) return;
    state.done.push(quest.id);
    state.index = Math.max(state.index, QUESTLINE.findIndex((entry) => entry.id === quest.id) + 1);

    const reward = quest.reward || {};
    if (reward.gold) player.gold += reward.gold;
    if (reward.potions) player.potions += reward.potions || 0;
    for (const [key, count] of Object.entries(reward.materials || {})) {
      if (!count) continue;
      player.materials[key] = (player.materials[key] || 0) + count;
    }

    const text = rewardText(reward);
    playSfx('quest');
    game.chat?.system(`[Görev] ${quest.title} tamamlandı!${text ? ` Ödül: ${text}.` : ''}`);
    game.ui?.toast(`Görev tamamlandı: ${quest.title}${text ? ` — ${text}` : ''}`, 'legendary');

    const next = this.current();
    if (next) {
      game.chat?.system(`[Görev] Yeni hedef: ${next.title} — ${next.desc}`);
    } else {
      game.chat?.system('[Görev] Rehber görevler tamamlandı. Günlük hedefler ve keşifler seni bekliyor (J).');
      game.ui?.toast('Rehber görevler tamamlandı! Günlük hedeflere göz at.', 'good');
    }
    game.hud?.refresh();
    game.save?.();
  }

  tracker() {
    const quest = this.current();
    if (!quest) return { done: true, step: QUESTLINE.length, total: QUESTLINE.length };
    let value = 0;
    try {
      value = quest.progress(this.game) || 0;
    } catch {
      value = 0;
    }
    return {
      done: false,
      kind: quest.kind || 'questline',
      title: quest.title,
      desc: quest.desc,
      value: Math.min(quest.target, value),
      target: quest.target,
      // Zincir göstergesi: "Görev 2/5" başlığın önüne yazılır.
      step: QUESTLINE.indexOf(quest) + 1,
      total: QUESTLINE.length,
    };
  }
}
