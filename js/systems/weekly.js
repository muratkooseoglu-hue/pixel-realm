/**
 * Haftalık meydan okumalar.
 *
 * Sunucu olmadığı için "herkes aynı haftayı oynuyor" hissi tarih tohumundan
 * gelir: hafta anahtarı (ISO yılı + hafta) hedefleri belirler, oyuncu ilerlemesi
 * kayda yazılır ve ödül bir kez alınır. Günlük görevlerin üstünde orta vadeli
 * bir dönüş nedeni sağlar.
 */

const TEMPLATES = [
  { id: 'slay', label: (t) => `${t} yaratık avla`, base: 90, perLevel: 6, reward: { gold: 1800, xp: 900 } },
  { id: 'boss', label: (t) => `${t} bölge/boss avını tamamla`, base: 2, perLevel: 0, reward: { gold: 2600, xp: 1400 } },
  { id: 'dungeon', label: (t) => `${t} kez zindan katı temizle`, base: 1, perLevel: 0, reward: { gold: 2200, xp: 1200 } },
  { id: 'loot', label: (t) => `${t} eşya topla`, base: 12, perLevel: 0, reward: { gold: 2000, xp: 1000 } },
  { id: 'forge', label: (t) => `${t} kez eşya geliştir`, base: 3, perLevel: 0, reward: { gold: 2400, xp: 1100 } },
];

export function weekKey(date = new Date()) {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0);
}

export function ensureWeekly(player, date = new Date()) {
  const progress = player.progress || (player.progress = {});
  const key = weekKey(date);
  if (!progress.weekly || progress.weekly.key !== key) {
    progress.weekly = { key, counts: {}, claimed: [] };
    player.weekly = progress.weekly;
  }
  progress.weekly.counts = progress.weekly.counts || {};
  progress.weekly.claimed = Array.isArray(progress.weekly.claimed) ? progress.weekly.claimed : [];
  return progress.weekly;
}

/** Haftanın üç hedefi: tohumdan deterministik seçim. */
export function weeklyQuests(player, date = new Date()) {
  const weekly = ensureWeekly(player, date);
  const seed = hash(weekly.key);
  const picks = [];
  for (let i = 0; i < 3; i += 1) {
    const index = (seed + i * 7) % TEMPLATES.length;
    const template = TEMPLATES[index];
    if (picks.some((entry) => entry.id === template.id)) {
      const fallback = TEMPLATES[(index + 1 + i) % TEMPLATES.length];
      if (picks.some((entry) => entry.id === fallback.id)) continue;
      picks.push(buildQuest(fallback, player));
      continue;
    }
    picks.push(buildQuest(template, player));
  }
  return picks;
}

function buildQuest(template, player) {
  const level = player?.level || 1;
  const target = Math.max(1, Math.round(template.base + template.perLevel * level));
  return {
    id: `${template.id}`,
    label: template.label(target),
    target,
    count: 0,
    reward: template.reward,
    kind: template.id,
  };
}

export function weeklyState(player, date = new Date()) {
  const weekly = ensureWeekly(player, date);
  return weeklyQuests(player, date).map((quest) => {
    const questKey = `${quest.kind}`;
    return {
      ...quest,
      count: Math.min(quest.target, weekly.counts[questKey] || 0),
      claimed: weekly.claimed.includes(questKey),
    };
  });
}

/** Oyun olaylarından ilerleme. `kind`: slay | boss | dungeon | loot | forge */
export function trackWeekly(player, kind, amount = 1) {
  if (!player) return null;
  const weekly = ensureWeekly(player);
  weekly.counts[kind] = (weekly.counts[kind] || 0) + amount;
  return weekly.counts[kind];
}

export function claimWeekly(player, kind, game) {
  const weekly = ensureWeekly(player);
  const quest = weeklyQuests(player).find((entry) => entry.kind === kind);
  if (!quest) return { ok: false, reason: 'Hedef bulunamadı.' };
  if (weekly.claimed.includes(kind)) return { ok: false, reason: 'Bu hedef zaten alındı.' };
  const count = weekly.counts[kind] || 0;
  if (count < quest.target) return { ok: false, reason: 'Hedef tamamlanmadı.' };
  weekly.claimed.push(kind);
  player.gold += quest.reward.gold;
  game?.gainXp?.(quest.reward.xp);
  game?.ui?.toast(`Haftalık ödül: +${quest.reward.gold} altın`, 'legendary');
  game?.save?.();
  return { ok: true, reward: quest.reward };
}
