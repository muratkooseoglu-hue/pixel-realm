import { SLOT_BOSSES, slotBossFor, spotUnique } from '../data/hunt-spots.js';

/**
 * Av alanı koleksiyonu ve slot boss ilerlemesi.
 *
 * Eski kayıtlarda `progress.spots[id]` yalnızca 1 sayısıydı (alan keşfedildi).
 * Yeni model aynı anahtar altında nesne tutar; `ensureProgress` sayıyı nesneye
 * çevirir, böylece SAVE_VERSION 1 ve eski kayıtlar bozulmadan çalışır.
 */

const BOSS_EVERY = 8;

function cleanNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : fallback;
}

export function normalizeSpotState(value) {
  if (value && typeof value === 'object') {
    return {
      seen: value.seen !== false,
      kills: cleanNumber(value.kills),
      bossKills: cleanNumber(value.bossKills),
      nextBossAt: Math.max(1, cleanNumber(value.nextBossAt, BOSS_EVERY)),
      lastBossAt: cleanNumber(value.lastBossAt),
    };
  }
  // Eski kayıt: 1 = görüldü.
  return { seen: !!value, kills: 0, bossKills: 0, nextBossAt: BOSS_EVERY, lastBossAt: 0 };
}

export function spotState(progress, spotId) {
  if (!progress) return normalizeSpotState(0);
  if (!progress.spots || typeof progress.spots !== 'object') progress.spots = {};
  const state = normalizeSpotState(progress.spots[spotId]);
  progress.spots[spotId] = state;
  return state;
}

export function markSpotSeen(progress, spotId) {
  const state = spotState(progress, spotId);
  state.seen = true;
  return state;
}

/** Alandaki normal avı kaydeder; boss eşiğine ulaşıldıysa true döner. */
export function recordSpotKill(progress, spotId) {
  const state = spotState(progress, spotId);
  state.kills += 1;
  if (state.kills < state.nextBossAt) return { ready: false, state };
  state.nextBossAt = state.kills + BOSS_EVERY;
  return { ready: true, state };
}

/** Slot boss öldüğünde koleksiyonu ve ödül eşiklerini günceller. */
export function recordSlotBossKill(progress, spotId) {
  const state = spotState(progress, spotId);
  state.bossKills += 1;
  state.lastBossAt = Date.now();
  const unique = uniqueBossCount(progress);
  return {
    state,
    unique,
    milestone: [1, 5, 10, 15, 23, 31, 39, 46].includes(unique) ? unique : null,
  };
}

export function uniqueBossCount(progress) {
  if (!progress?.spots) return 0;
  return Object.values(progress.spots)
    .map((value) => normalizeSpotState(value))
    .filter((state) => state.bossKills > 0).length;
}

/** Koleksiyondaki her farklı slot boss'u kalıcı +%0.5 saldırı verir (en fazla +%10). */
export function huntAttackPct(progress) {
  return Math.min(10, uniqueBossCount(progress) * 0.5);
}

export function collectionTier(progress) {
  const unique = uniqueBossCount(progress);
  if (unique >= 46) return { id: 'master', label: 'Av Ustası', color: '#fb923c' };
  if (unique >= 39) return { id: 'legend', label: 'Efsane Avcı', color: '#c084fc' };
  if (unique >= 31) return { id: 'veteran', label: 'Kıdemli Avcı', color: '#60a5fa' };
  if (unique >= 19) return { id: 'tracker', label: 'İz Sürücü', color: '#4ade80' };
  if (unique >= 1) return { id: 'novice', label: 'Nişanlı', color: '#fbbf24' };
  return null;
}

export function slotBossSummonCost(spot) {
  const def = slotBossFor(spot);
  const level = def?.level || spot?.level?.[1] || 1;
  return Math.round(700 + level * 95);
}

export function allSlotBosses() {
  return Object.entries(SLOT_BOSSES).map(([spotId, def]) => ({ ...def, spotId }));
}

/** "3 dk önce" biçiminde göreli zaman; hiç kesilmemişse açık metin. */
export function elapsedText(timestamp, now = Date.now()) {
  const at = Number(timestamp);
  if (!Number.isFinite(at) || at <= 0) return 'Henüz kesilmedi';
  const minutes = Math.floor(Math.max(0, now - at) / 60000);
  if (minutes < 1) return 'az önce';
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa önce`;
  return `${Math.floor(hours / 24)} gün önce`;
}

/** Alanın özel eşyası çantada veya kuşanılmış mı? */
export function ownsSpotUnique(player, spotId) {
  if (!player || !spotId) return false;
  const gear = player.equipment && typeof player.equipment === 'object' ? Object.values(player.equipment) : [];
  const bag = Array.isArray(player.inventory) ? player.inventory : [];
  return [...gear, ...bag].some((item) => item && item.spotUnique === spotId);
}

/**
 * Av günlüğü satırının türetilmiş alanları: ipucu, son boss zamanı, özel eşya
 * durumu ve boss'a kalan av. Saf fonksiyon; DOM'a ve saate dokunmaz.
 */
export function spotDetail(spot, state, { now = Date.now(), owned = false } = {}) {
  const nextBossAt = Math.max(1, cleanNumber(state?.nextBossAt, BOSS_EVERY));
  const toBoss = Math.max(0, nextBossAt - cleanNumber(state?.kills));
  const unique = spotUnique(spot);
  return {
    hint: String(spot?.hint || ''),
    lastBoss: elapsedText(state?.lastBossAt, now),
    unique,
    owned: !!owned,
    uniqueLabel: unique ? (owned ? `Özel eşya: ${unique.name} ✓` : 'Özel eşya: henüz düşmedi') : '',
    toBoss,
    progress: Math.min(100, Math.round(((BOSS_EVERY - toBoss) / BOSS_EVERY) * 100)),
  };
}

/** Oyuncunun bulunduğu sahnedeki en yakın av alanı (yoksa null). */
export function nearestSpot(spots, sceneId, x, y) {
  if (!Array.isArray(spots) || !sceneId) return null;
  let best = null;
  for (const spot of spots) {
    if (!spot || spot.scene !== sceneId) continue;
    const distance = Math.hypot((Number(spot.x) || 0) - (Number(x) || 0), (Number(spot.y) || 0) - (Number(y) || 0));
    if (!best || distance < best.raw) best = { spot, raw: distance };
  }
  if (!best) return null;
  return {
    spot: best.spot,
    distance: Math.round(best.raw),
    inside: best.raw <= Math.max(0, Number(best.spot.radius) || 0),
  };
}

export { BOSS_EVERY };
