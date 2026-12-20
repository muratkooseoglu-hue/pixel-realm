/**
 * Geç oyun altın kapıları: kalıcı kutsamalar.
 *
 * Her kutsama seviye seviye satın alınır, fiyat doğrusal artar. Etkiler
 * `player.progress.blessings` altında tutulur (SAVE_VERSION 1 uyumlu).
 */

export const BLESSINGS = [
  {
    id: 'hunt',
    name: 'Avcı Kutsaması',
    icon: '🎯',
    desc: 'Kazanılan deneyim artar.',
    max: 10,
    baseCost: 2500,
    perLevel: 1000,
    effect: (level) => `+%${level} deneyim`,
  },
  {
    id: 'war',
    name: 'Savaş Kutsaması',
    icon: '⚔️',
    desc: 'Bütün vuruşların güçlenir.',
    max: 10,
    baseCost: 3500,
    perLevel: 1500,
    effect: (level) => `+%${(level * 0.5).toFixed(1)} hasar`,
  },
  {
    id: 'ward',
    name: 'Koruma Kutsaması',
    icon: '🛡️',
    desc: 'Gelen hasar azalır.',
    max: 6,
    baseCost: 5000,
    perLevel: 2000,
    effect: (level) => `%${(level * 0.5).toFixed(1)} hasar azaltma`,
  },
  {
    id: 'fortune',
    name: 'Talih Kutsaması',
    icon: '🍀',
    desc: 'Altın kazancı artar.',
    max: 8,
    baseCost: 4000,
    perLevel: 1750,
    effect: (level) => `+%${level * 3} altın`,
  },
];

export function ensureBlessings(player) {
  if (!player?.progress) return {};
  const saved = player.progress.blessings;
  const safe = saved && typeof saved === 'object' ? saved : {};
  const out = {};
  for (const def of BLESSINGS) {
    const value = Number(safe[def.id]);
    out[def.id] = Math.max(0, Math.min(def.max, Number.isFinite(value) ? Math.round(value) : 0));
  }
  player.progress.blessings = out;
  return out;
}

export function blessingLevel(player, id) {
  const state = ensureBlessings(player);
  return state[id] || 0;
}

export function blessingCost(player, id) {
  const def = BLESSINGS.find((entry) => entry.id === id);
  if (!def) return Infinity;
  const level = blessingLevel(player, id);
  if (level >= def.max) return Infinity;
  // Üst kademeler daha pahalı: kutsama gerçek bir geç oyun altın sarnıcı olur.
  const base = def.baseCost + level * def.perLevel;
  return Math.round(base * (1 + level * 0.06));
}

export function buyBlessing(player, id) {
  const def = BLESSINGS.find((entry) => entry.id === id);
  if (!def) return { ok: false, message: 'Kutsama bulunamadı.' };
  const level = blessingLevel(player, id);
  if (level >= def.max) return { ok: false, message: 'Bu kutsama zaten en üst seviyede.' };
  const cost = blessingCost(player, id);
  if (player.gold < cost) return { ok: false, message: `Yeterli altın yok (${cost} gerekli).` };
  player.gold -= cost;
  player.progress.blessings[id] = level + 1;
  return { ok: true, level: level + 1, cost, def };
}

export function blessingBonuses(player) {
  const state = ensureBlessings(player);
  return {
    xpPct: state.hunt * 1,
    damagePct: state.war * 0.5,
    damageReduction: state.ward * 0.5,
    goldPct: state.fortune * 3,
  };
}
