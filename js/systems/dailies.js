import { randInt, rand } from '../utils.js';
import { xpNeeded } from '../data/classes.js';
import { ensureProgress } from './progress.js';
import { realDayKey, daySeed } from './daykey.js';

/**
 * Günlük ödül: seviye eğrisine bağlı küçük bir pay + sabit taban.
 * Sabit ödüller Sv60'ta tek bir öldürmenin altında kalıyordu.
 */
function questReward(level, xpShare, goldBase, potions = 0) {
  const lv = Math.max(1, level || 1);
  const reward = {
    xp: Math.round(100 + xpNeeded(lv) * xpShare),
    gold: Math.round(goldBase + lv * 30),
  };
  if (potions) reward.potions = potions;
  return reward;
}

/**
 * Günlük hedefler + kalıcı ustalık kilometre taşları.
 * Üç görev her gerçek takvim günü yeniden üretilir; 20 dakikalık oyun günü
 * yalnızca ışık/hava için kullanılır.
 */
export const QUEST_KINDS = {
  kill: {
    id: 'kill', label: 'Avcı', icon: '⚔', key: 'kills',
    title: (n) => `${n} yaratık öldür`, reward: (level) => questReward(level, 0.05, 40),
  },
  discover: {
    id: 'discover', label: 'Kâşif', icon: '🧭', key: 'discovers',
    title: (n) => `${n} keşif noktası bul`, reward: (level) => questReward(level, 0.06, 60),
  },
  explore: {
    id: 'explore', label: 'Haritacı', icon: '🗺', key: 'explore',
    title: (n) => `${n} keşif puanı topla`, reward: (level) => questReward(level, 0.05, 50),
  },
  gold: {
    id: 'gold', label: 'Tüccar', icon: '🪙', key: 'gold',
    title: (n) => `${n} altın kazan`, reward: (level) => questReward(level, 0.04, 30, 1),
  },
  dungeon: {
    id: 'dungeon', label: 'Zindancı', icon: '🕳', key: 'dungeons',
    title: (n) => `Kript katı temizle (${n})`, reward: (level) => questReward(level, 0.08, 120),
  },
  arena: {
    id: 'arena', label: 'Arenacı', icon: '🏛', key: 'arenas',
    title: (n) => `Kadim Arena'yı bitir (${n})`, reward: (level) => questReward(level, 0.1, 160),
  },
  boss: {
    id: 'boss', label: 'Mühür Avcısı', icon: '👑', key: 'bosses',
    title: (n) => `${n} bölge bossu yen`, reward: (level) => questReward(level, 0.09, 140),
  },
  event: {
    id: 'event', label: 'Olay Avcısı', icon: '✨', key: 'events',
    title: (n) => `${n} dünya olayına katıl`, reward: (level) => questReward(level, 0.07, 100),
  },
  streak: {
    id: 'streak', label: 'Seri', icon: '🔥', key: 'streak',
    title: (n) => `${n} seriye ulaş`, reward: (level) => questReward(level, 0.06, 70),
  },
};

export const MILESTONES = [
  { id: 'kills_50', label: 'İlk Elli', desc: '50 yaratık öldür', stat: 'kills', target: 50, reward: { xp: 400, gold: 200 } },
  { id: 'kills_250', label: 'Kılıç Ustası', desc: '250 yaratık öldür', stat: 'kills', target: 250, reward: { xp: 1400, gold: 700 } },
  { id: 'disc_10', label: 'Yol Bilen', desc: '10 keşif noktası bul', stat: 'discoveries', target: 10, reward: { xp: 700, gold: 350 } },
  { id: 'disc_20', label: 'Dünya Gezgini', desc: '20 keşif noktası bul', stat: 'discoveries', target: 20, reward: { xp: 1800, gold: 900 } },
  { id: 'boss_1', label: 'Mühür Kırıcı', desc: 'İlk bölge bossunu yen', stat: 'bossesKilled', target: 1, reward: { xp: 900, gold: 500 } },
  { id: 'boss_4', label: 'Diyar Fatihi', desc: 'Dört bölge bossunu yen', stat: 'bossesKilled', target: 4, reward: { xp: 4000, gold: 2200 } },
  { id: 'crypt_1', label: 'Mezar Kaşifi', desc: 'Kript\'i bir kez tamamla', stat: 'dungeonClears', target: 1, reward: { xp: 1200, gold: 600 } },
  { id: 'streak_10', label: 'Durdurulamaz', desc: '10 seri yap', stat: 'bestStreak', target: 10, reward: { xp: 1000, gold: 450 } },
  { id: 'events_10', label: 'Olayların Adamı', desc: '10 dünya olayı yaşa', stat: 'eventsSurvived', target: 10, reward: { xp: 1100, gold: 520 } },
  { id: 'eggs_3', label: 'Sırdaş', desc: '3 Easter Egg bul', stat: 'eggsFound', target: 3, reward: { xp: 1600, gold: 800 } },
];

/**
 * Büyük etkinlikler: günde yalnızca biri çıkar. Üçünü birden istemek hem
 * imkânsız (arena günde bir kez) hem de aynı günü tekrara bağlardı.
 */
const MAJOR_KINDS = ['dungeon', 'arena', 'boss'];
/** Serbest havuz: av, keşif, ekonomi ve olay hedefleri. */
const MINOR_POOL = ['kill', 'discover', 'explore', 'gold', 'event', 'streak'];

// Görev kimliği → ilerleme anahtarı (çağrılar hem id hem anahtarla yapılabilir).
const KIND_KEY = {
  kill: 'kills', discover: 'discovers', explore: 'explore', gold: 'gold',
  dungeon: 'dungeons', arena: 'arenas', boss: 'bosses', event: 'events', streak: 'streak',
};

function targetFor(kind, level) {
  switch (kind) {
    case 'kill': return 10 + Math.floor(level / 4);
    case 'discover': return 2;
    case 'explore': return 18 + level * 2;
    // Altın hedefi seviyeyle doğrusal büyür; eski eğri Sv60'ta günlük
    // ödülü anlamsız kılacak kadar yüksekti.
    case 'gold': return 180 + level * 20;
    case 'dungeon': return 1;
    case 'arena': return 1;
    case 'boss': return 1;
    case 'event': return 2;
    case 'streak': return Math.max(4, Math.min(12, 4 + Math.floor(level / 4)));
    default: return 1;
  }
}

/**
 * Günün üç hedefi: biri büyük etkinlik (zindan/arena/boss), ikisi serbest
 * havuzdan. Hangi büyük etkinliğin geleceği gün tohumuna bağlıdır; aynı gün
 * iki zindan görevi çıkmaz. Arena mührü (dört bölge bossu) açılmamışsa arena
 * havuza hiç girmez — yapılamayacak görev gösterilmez.
 */
export function buildQuests(level, seed, unlocked = {}) {
  let s = Math.abs(Math.floor(Number(seed) || 0)) || 1;
  const next = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const picked = [];
  const push = (kind) => {
    const def = QUEST_KINDS[kind];
    if (!def) return;
    const target = targetFor(kind, level);
    picked.push({
      id: `${kind}_${target}`,
      kind,
      key: def.key,
      icon: def.icon,
      label: def.label,
      title: def.title(target),
      target,
      reward: def.reward(level),
      day: seed,
    });
  };
  const majors = MAJOR_KINDS.filter((kind) => kind !== 'arena' || unlocked.arena);
  if (majors.length) push(majors[Math.floor(next() * majors.length)]);
  const pool = [...MINOR_POOL];
  while (picked.length < 3 && pool.length) {
    const index = Math.floor(next() * pool.length);
    push(pool.splice(index, 1)[0]);
  }
  return picked;
}

export class Dailies {
  constructor(game) {
    this.game = game;
  }

  ensure() {
    const game = this.game;
    const player = game.player;
    if (!player) return null;
    const progress = ensureProgress(player);
    const dailies = progress.dailies;
    const day = realDayKey();
    if (!Array.isArray(dailies.notified)) dailies.notified = [];
    // Eski havuzdan üretilmiş set (büyük etkinlik içermeyen) hiç ilerleme
    // yoksa bir kez yenilenir; oyuncunun tamamladığı hedef kaybolmaz.
    const stale = !dailies.quests.some((quest) => MAJOR_KINDS.includes(quest?.kind));
    const untouched = Object.values(dailies.progress || {}).every((value) => !(Number(value) > 0));
    if (dailies.day === day && dailies.quests.length && !(stale && untouched)) return dailies;

    dailies.day = day;
    const bosses = progress.bosses || {};
    const arenaOpen = ['treant', 'guardian', 'ashlord', 'frostking'].every((id) => bosses[id]);
    dailies.quests = buildQuests(player.level, daySeed(day) + player.level * 7 + 13, { arena: arenaOpen });
    dailies.claimed = [];
    dailies.notified = [];
    dailies.progress = {};
    for (const quest of dailies.quests) dailies.progress[quest.key] = 0;
    this.game.chat?.system('[Günlük] Yeni hedefler geldi. Günlük panelinden bak.');
    this.game.journalUI?.refresh();
    return dailies;
  }

  bump(kind, amount = 1) {
    const key = KIND_KEY[kind] || kind;
    const dailies = this.ensure();
    if (!dailies) return;
    if (dailies.progress[key] === undefined) return;
    dailies.progress[key] += amount;
    for (const quest of dailies.quests) {
      if (quest.key !== key || dailies.claimed.includes(quest.id)) continue;
      if (dailies.progress[key] >= quest.target
        && !dailies.claimed.includes(quest.id)
        && !dailies.notified.includes(quest.id)) {
        dailies.notified.push(quest.id);
        this.game.ui?.toast(`Görev tamam: ${quest.title} — ödülü al!`, 'good');
        break;
      }
    }
    this.game.journalUI?.refresh();
  }

  /** Seri gibi "en yüksek değer" görevlerinde kullanılır. */
  setMax(kind, value) {
    const key = KIND_KEY[kind] || kind;
    const dailies = this.ensure();
    if (!dailies) return;
    if (dailies.progress[key] === undefined) return;
    if (value > dailies.progress[key]) dailies.progress[key] = value;
  }

  questState(quest) {
    const dailies = this.game.player?.progress?.dailies;
    if (!dailies) return { amount: 0, done: false, claimed: false };
    const amount = dailies.progress[quest.key] || 0;
    return {
      amount,
      done: amount >= quest.target,
      claimed: dailies.claimed.includes(quest.id),
    };
  }

  claim(questId) {
    const game = this.game;
    const player = game.player;
    const dailies = this.ensure();
    if (!dailies) return false;
    const quest = dailies.quests.find((entry) => entry.id === questId);
    if (!quest) return false;
    const state = this.questState(quest);
    if (!state.done || state.claimed) return false;
    dailies.claimed.push(quest.id);
    const reward = quest.reward;
    if (reward.xp) game.gainXp(reward.xp);
    if (reward.gold) player.gold += reward.gold;
    if (reward.potions) player.potions += reward.potions;
    game.ui.toast(`Günlük ödül: ${quest.title} (+${reward.gold || 0} altın)`, 'good');
    game.chat.system(`[Günlük] ${quest.title} tamamlandı. Ödül alındı.`);
    game.hud.refresh();
    game.journalUI?.refresh();
    game.save();
    return true;
  }

  checkMilestones() {
    const game = this.game;
    const player = game.player;
    if (!player) return;
    const progress = ensureProgress(player);
    for (const milestone of MILESTONES) {
      if (progress.milestones.includes(milestone.id)) continue;
      const value = progress.stats[milestone.stat] || 0;
      if (value < milestone.target) continue;
      progress.milestones.push(milestone.id);
      if (milestone.reward.xp) game.gainXp(milestone.reward.xp);
      if (milestone.reward.gold) player.gold += milestone.reward.gold;
      game.chat.system(`[Kilometre Taşı] ${milestone.label} — ${milestone.desc}`);
      game.ui.toast(`Kilometre taşı: ${milestone.label}`, 'legendary');
      game.addFx({ type: 'nova', x: player.x, y: player.y, radius: 90, color: '#fde047', life: 0.8 });
    }
    game.journalUI?.refresh();
  }

  snapshot() {
    const dailies = this.ensure();
    if (!dailies) return { quests: [], milestones: [] };
    const player = this.game.player;
    return {
      quests: dailies.quests.map((quest) => ({ ...quest, ...this.questState(quest) })),
      milestones: MILESTONES.map((entry) => ({
        ...entry,
        value: Math.min(entry.target, player.progress.stats[entry.stat] || 0),
        done: player.progress.milestones.includes(entry.id),
      })),
    };
  }
}
