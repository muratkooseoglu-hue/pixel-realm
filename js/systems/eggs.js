import { addEgg, addTitle, bumpStat, hasDiscovered, recordNightRegion } from './progress.js';
import { generateItem, generateUnique } from '../data/items.js';
import { dist } from '../utils.js';

const STILL_SPOT = { x: 1480, y: 1320 };
const eggState = { stillTimer: 0 };

/**
 * Zor bulunan Easter Egg'ler. Her biri gizli bir koşul, çok yüksek değerli
 * bir ödül ve kalıcı bir unvan verir.
 */
export const EGGS = [
  {
    id: 'midnight_altar',
    name: 'Ay Yolcusu',
    hint: 'Harabelerdeki Kan Sunağı\'na gece yarısı dokun.',
    title: 'Ay Yolcusu',
    test: (game) => hasDiscovered(game.player, 'r_altar')
      && (game.hour >= 23 || game.hour < 2),
    reward: { gold: 400, xp: 900, materials: { evo: 1 }, toast: 'Ay ışığı damarlarına doldu.' },
  },
  {
    id: 'journals',
    name: 'Hafıza Bekçisi',
    hint: 'Orman, harabeler ve küldeki üç günlüğü bul.',
    title: 'Hafıza Bekçisi',
    test: (game) => ['f_journal1', 'r_journal2', 'a_journal3'].every((id) => hasDiscovered(game.player, id)),
    reward: { gold: 350, xp: 1200, materials: { essence: 3 } },
  },
  {
    id: 'still_point',
    name: 'Sessizliğin Yankısı',
    hint: 'Donmuş Yarık\'taki sessiz noktada hiç kıpırdamadan dur.',
    title: 'Sessizlik Yolcusu',
    test: (game, dt) => {
      const player = game.player;
      const near = dist(player.x, player.y, STILL_SPOT.x, STILL_SPOT.y) <= 48;
      const still = Math.hypot(player.vx || 0, player.vy || 0) < 6;
      if (near && still && player.combatTimer <= 0) eggState.stillTimer += dt;
      else eggState.stillTimer = 0;
      return eggState.stillTimer >= 4;
    },
    reward: {
      gold: 600, xp: 1500,
      item: () => generateUnique({
        name: 'Sessizliğin Yankısı', slot: 'amulet', rarity: 'legendary', level: 20, icon: '🌌',
        stats: { hp: 180, crit: 6 },
        effects: { healPower: 14, manaRegen: 1.4 },
      }),
    },
  },
  {
    id: 'last_breath',
    name: 'Son Nefes',
    hint: 'Canın %8\'in altındayken bir yaratığı öldür.',
    title: 'Son Nefes',
    test: () => false,
    reward: { gold: 500, xp: 800, potions: 5, item: (level) => generateItem({ level, rarityBias: 2.4, rarity: 'epic' }) },
  },
  {
    id: 'forge_midnight',
    name: 'Gece Çırağı',
    hint: 'Gece 00:00-01:00 arasında demirci ocağını aç.',
    title: 'Gece Çırağı',
    test: () => false,
    reward: { gold: 250, xp: 400, materials: { forge: 5 } },
  },
  {
    id: 'hunters',
    name: 'Avcıların Avcısı',
    hint: 'Beş nadir av (dünya olayı) öldür.',
    title: 'Avcıların Avcısı',
    test: (game) => (game.player.progress.stats.rareHunts || 0) >= 5,
    reward: { gold: 700, xp: 1400, item: (level) => generateItem({ level, rarity: 'epic', rarityBias: 2.6 }) },
  },
  {
    id: 'krypt_tomb',
    name: 'Kript Fısıltısı',
    hint: 'Kript lahdini bul ve zindanı en az bir kez tamamla.',
    title: 'Kript Fısıltısı',
    test: (game) => hasDiscovered(game.player, 'k_tomb') && (game.player.progress.dungeon.clears || 0) >= 1,
    reward: {
      gold: 800, xp: 1600,
      item: () => generateUnique({
        name: 'Lahit Mührü', slot: 'ring', rarity: 'legendary', level: 24, icon: '💀',
        stats: { attack: 22, hp: 90 }, effects: { lifesteal: 6, thorns: 8 },
      }),
    },
  },
  {
    id: 'night_walker',
    name: 'Gece Gezgini',
    hint: 'Gece 22:00-04:00 arasında üç farklı bölgeyi gez.',
    title: 'Gece Gezgini',
    test: (game) => (game.player.progress.stats.nightRegions || []).length >= 3,
    reward: { gold: 500, xp: 700, materials: { essence: 1 } },
  },
  {
    id: 'four_seals',
    name: 'Dört Mühür',
    hint: 'Dört bölge bossunu da devir.',
    title: 'Diyar Fatihi',
    test: (game) => ['treant', 'guardian', 'ashlord', 'frostking']
      .every((id) => game.player.progress.bosses?.[id]),
    reward: {
      gold: 2000, xp: 4000,
      item: () => generateUnique({
        name: 'Diyarın Kalbi', slot: 'amulet', rarity: 'legendary', level: 38, icon: '👑',
        stats: { hp: 320, attack: 34, crit: 8 }, effects: { lifesteal: 8, healPower: 20, thorns: 10 },
      }),
    },
  },
  {
    id: 'arena_legend',
    name: 'Arena Efsanesi',
    hint: 'Kadim Arena\'yı 90 saniyeden kısa sürede tamamla.',
    title: 'Arena Efsanesi',
    test: (game) => (game.player.progress.stats.arenaBest || 0) > 0 && game.player.progress.stats.arenaBest <= 90,
    reward: { gold: 1200, xp: 2500, item: (level) => generateItem({ level: Math.max(30, level), rarity: 'legendary', rarityBias: 3.4 }) },
  },
];

export function eggById(id) {
  return EGGS.find((egg) => egg.id === id) || null;
}

export function grantEgg(game, egg) {
  const player = game.player;
  if (!player || !egg) return false;
  if (!addEgg(player, egg.id)) return false;
  addTitle(player, egg.title);
  const reward = egg.reward || {};
  if (reward.gold) player.gold += reward.gold;
  if (reward.xp) game.gainXp(reward.xp);
  if (reward.potions) player.potions += reward.potions;
  for (const [key, value] of Object.entries(reward.materials || {})) {
    player.materials[key] = (player.materials[key] || 0) + value;
  }
  if (reward.item) {
    const item = typeof reward.item === 'function' ? reward.item(player.level) : reward.item;
    if (item) game.receiveItem(item);
  }
  game.chat.system(`[Easter Egg] ${egg.name} keşfedildi! Unvan: ${egg.title}`);
  game.ui.toast(`Easter Egg: ${egg.name} · Unvan: ${egg.title}`, 'legendary');
  game.addFx({ type: 'nova', x: player.x, y: player.y - 16, radius: 120, color: '#fde047', life: 1 });
  game.addFloatingText(player.x, player.y - 78, 'EASTER EGG!', '#fde047', true);
  game.save();
  game.journalUI?.refresh();
  return true;
}

export function updateEggs(game, dt) {
  const player = game.player;
  if (!player || player.dead) return;
  for (const egg of EGGS) {
    if (player.progress.eggs.includes(egg.id)) continue;
    if (egg.test(game, dt)) grantEgg(game, egg);
  }
  // Gece bölge takibi
  if (game.hour >= 22 || game.hour < 4) {
    const region = game.currentRegion();
    if (region && region !== 'town' && region !== 'krypt' && region !== 'sanctum') {
      recordNightRegion(player, region);
    }
  }
}

export function onKillEggs(game) {
  const player = game.player;
  if (!player) return;
  if (player.hp / player.stats.maxHp <= 0.08 && !player.progress.eggs.includes('last_breath')) {
    grantEgg(game, eggById('last_breath'));
  }
  if (player.progress.stats.rareHunts >= 5 && !player.progress.eggs.includes('hunters')) {
    grantEgg(game, eggById('hunters'));
  }
  bumpStat(player, 'kills', 1);
}

export function onForgeEggs(game) {
  if (game.hour >= 0 && game.hour < 1) {
    grantEgg(game, eggById('forge_midnight'));
  }
}
