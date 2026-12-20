/**
 * Kadim Arena süre liderlik tablosu.
 *
 * Sunucu yok; rakip süreler hafta anahtarı + rakip kimliğinden deterministik
 * üretilir. Böylece tablo hafta boyunca sabit kalır, her hafta yenilenir ve
 * oyuncunun kendi süresi gerçek kayıttan (`progress.arena.bestByRisk`) gelir.
 * Eski kayıtlarda risk bazlı süre yoksa tek `arenaBest` değeri Normal satırı
 * için kullanılır.
 */

import { clamp } from '../utils.js';
import { RISK_LEVELS } from './dungeon.js';
import { weekKey } from './weekly.js';

export const ARENA_RIVALS = [
  { id: 'kiran', name: 'Kıran Demir', title: 'Arena Şampiyonu' },
  { id: 'gece', name: 'Gece Feneri', title: 'Sessiz Avcı' },
  { id: 'tuz', name: 'Tuz Yolcusu', title: 'Kum Fırtınası' },
  { id: 'kadim', name: 'Kadim Yemin', title: 'Mühür Bekçisi' },
  { id: 'kor', name: 'Kor Bahçesi', title: 'Kül Getiren' },
];

function hashText(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Rakip süresi: seviye arttıkça hızlanır, risk arttıkça uzar, haftaya göre oynar. */
export function rivalArenaTime(week, rivalId, level = 1, risk = 0) {
  const seed = hashText(`${week}:${rivalId}:${risk}`);
  const swing = 0.86 + ((seed % 1000) / 1000) * 0.38;
  const lv = clamp(Number(level) || 1, 1, 60);
  const base = 168 - lv * 0.9 + clamp(Number(risk) || 0, 0, 2) * 14;
  return Math.round(Math.max(28, base * swing));
}

/** Oyuncunun o riskteki en iyi süresi (yoksa null). */
export function bestArenaTime(progress, risk = 0) {
  const level = clamp(Number(risk) || 0, 0, 2);
  const raw = Number(progress?.arena?.bestByRisk?.[level]);
  if (Number.isFinite(raw) && raw > 0) return Math.round(raw);
  if (level === 0) {
    const legacy = Number(progress?.stats?.arenaBest);
    if (Number.isFinite(legacy) && legacy > 0) return Math.round(legacy);
  }
  return null;
}

/**
 * Sıralı tablo: beş rakip + oyuncu (süresi varsa). İlk beş satır gösterilir;
 * oyuncu ilk beşin dışında kaldıysa kendi satırı sona eklenir.
 */
export function arenaBoard(progress, level = 1, risk = 0, date = new Date()) {
  const week = weekKey(date);
  const riskLevel = clamp(Number(risk) || 0, 0, 2);
  const mine = bestArenaTime(progress, riskLevel);
  const rows = ARENA_RIVALS.map((rival) => ({
    id: rival.id,
    name: rival.name,
    title: rival.title,
    time: rivalArenaTime(week, rival.id, level, riskLevel),
    you: false,
  }));
  if (mine) rows.push({ id: 'you', name: 'Sen', title: 'Senin süren', time: mine, you: true });
  rows.sort((a, b) => a.time - b.time || a.name.localeCompare(b.name, 'tr'));
  rows.forEach((row, index) => { row.rank = index + 1; });
  const player = rows.find((row) => row.you) || null;
  const top = rows.slice(0, 5);
  if (player && !top.includes(player)) top.push(player);
  return {
    week,
    risk: riskLevel,
    label: RISK_LEVELS[riskLevel].label,
    rows: top,
    player,
    playerRank: player ? player.rank : null,
    total: rows.length,
  };
}
