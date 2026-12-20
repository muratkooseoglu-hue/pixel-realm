/**
 * Haftalık lonca sıralaması.
 *
 * Sunucu olmadığı için "başka loncalar da oynuyor" hissi deterministik
 * üretilir: rakip loncaların puanı hafta anahtarı + lonca kimliğinden gelir,
 * yani hafta boyunca sabit kalır ve her hafta değişir. Oyuncunun puanı ise
 * gerçek haftalık sayaçlardan (`weekly.counts`) hesaplanır — uydurma değil.
 *
 * Ağırlıklar haftalık görev kimlikleriyle aynı: bir boss avı 45 öldürmeye,
 * bir zindan katı 30 öldürmeye denk. Böylece sıralama "kim daha çok oynadı"
 * değil "kim daha zor içeriği yaptı" sorusunu ödüllendirir.
 */

import { ensureWeekly, weekKey } from './weekly.js';

export const RIVAL_CLANS = [
  { id: 'demir', name: 'Demir Pençe', tag: 'DPN', color: '#f87171' },
  { id: 'gece', name: 'Gece Feneri', tag: 'GFN', color: '#7dd3fc' },
  { id: 'tuz', name: 'Tuz Yolu', tag: 'TYL', color: '#fbbf24' },
  { id: 'kadim', name: 'Kadim Yemin', tag: 'KYM', color: '#a78bfa' },
  { id: 'kor', name: 'Kor Bahçesi', tag: 'KOR', color: '#fb923c' },
];

/** Haftalık sayaç ağırlıkları (weekly.js görev kimlikleriyle aynı adlar). */
export const SCORE_WEIGHTS = { slay: 1, boss: 45, dungeon: 30, loot: 2, forge: 12 };

function hashText(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Oyuncunun bu haftaki puanı: gerçek sayaçlardan. */
export function weeklyScore(player) {
  if (!player) return 0;
  const counts = ensureWeekly(player).counts || {};
  let score = 0;
  for (const [key, weight] of Object.entries(SCORE_WEIGHTS)) {
    score += (Number(counts[key]) || 0) * weight;
  }
  return Math.round(score);
}

/**
 * Rakip loncanın haftalık puanı. Oyuncu seviyesiyle ölçeklenir; aynı hafta
 * içinde deterministik, haftalar arasında değişken.
 */
export function rivalScore(week, clanId, level = 60) {
  const seed = hashText(`${week}:${clanId}`);
  const swing = 0.35 + ((seed % 1000) / 1000) * 0.9;
  const base = 260 + Math.max(1, Math.min(60, Number(level) || 1)) * 22;
  return Math.round(base * swing);
}

/** Sıralı tablo: rakipler + oyuncunun klanı (varsa). */
export function weeklyClanBoard(player, date = new Date()) {
  const week = weekKey(date);
  const level = player?.level || 1;
  const rows = RIVAL_CLANS.map((clan) => ({
    ...clan,
    score: rivalScore(week, clan.id, level),
    isPlayer: false,
  }));
  const clan = player?.progress?.clan;
  if (clan) {
    rows.push({
      id: 'player',
      name: clan.name,
      tag: clan.tag || '—',
      color: clan.color || '#facc15',
      score: weeklyScore(player),
      isPlayer: true,
    });
  }
  rows.sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name), 'tr'));
  const ranked = rows.map((row, index) => ({ ...row, rank: index + 1 }));
  return {
    week,
    rows: ranked,
    playerRank: ranked.find((row) => row.isPlayer)?.rank ?? null,
  };
}
