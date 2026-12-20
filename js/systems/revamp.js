import { realDayKey } from './daykey.js';

/**
 * "Kıyamet Sonrası" revizyon paketi için ortak durum ve saf yardımcılar.
 *
 * Bütün alanlar `player.progress.revamp` altında tutulur; eski kayıtlar
 * `ensureRevamp` ile sessizce tamamlanır (SAVE_VERSION değişmez).
 *
 * - Dinlenme havuzu: kasabada biriken XP bonusu.
 * - Günlük giriş serisi: 3/7/14 günde ekstra ödül.
 * - Kodeks gücü: keşfedilen tür sayısından gelen kalıcı hasar.
 * - Hava savaşı: biyomun savaş çarpanları ve HUD etiketi.
 * - Dünya bossu günlük ilk av ödülü.
 */

export const REST_CAP_SECONDS = 45 * 60;
export const REST_XP_PCT = 0.25;
export const REST_PER_KILL_SECONDS = 20;
export const LOGIN_MILESTONES = [3, 7, 14, 30];
export const CODEX_STEP = 5;
export const CODEX_MAX_BONUS = 0.08;

/** Biyom savaş etkileri: sabit, oyuncuya görünür ve küçük tutulmuştur. */
export const WEATHER_COMBAT = {
  town: null,
  bossarena: {
    id: 'ashfall', name: 'Kıyamet Külü', icon: '☄',
    damage: 1.05, crit: -2, incoming: 1, hint: '+%5 hasar · -%2 kritik',
  },
  forest: {
    id: 'petalwind', name: 'Taç Yaprağı Rüzgârı', icon: '🌸',
    damage: 1.02, crit: 1, incoming: 1, hint: '+%2 hasar · +%1 kritik',
  },
  ruins: {
    id: 'hexfog', name: 'Lanetli Sis', icon: '🌫',
    damage: 1.04, crit: 0, incoming: 1.04, hint: '+%4 hasar · +%4 gelen hasar',
  },
  ash: {
    id: 'ashstorm', name: 'Kül Fırtınası', icon: '🌪',
    damage: 1.06, crit: -2, incoming: 1.02, hint: '+%6 hasar · -%2 kritik',
  },
  frost: {
    id: 'blizzard', name: 'Kar Fırtınası', icon: '❄',
    damage: 1.03, crit: -3, incoming: 1, hint: '+%3 hasar · -%3 kritik',
  },
  sanctum: {
    id: 'runeglow', name: 'Rün Işıltısı', icon: '✦',
    damage: 1.03, crit: 1, incoming: 1, hint: '+%3 hasar · +%1 kritik',
  },
  krypt: {
    id: 'cryptchill', name: 'Mahzen Soğuğu', icon: '🕯',
    damage: 1.02, crit: -1, incoming: 1.02, hint: '+%2 hasar · -%1 kritik',
  },
  lair: null,
};

export function weatherCombat(sceneId) {
  return WEATHER_COMBAT[sceneId] || null;
}

function clampNumber(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export function ensureRevamp(player) {
  if (!player) return null;
  const progress = player.progress || (player.progress = {});
  const revamp = progress.revamp && typeof progress.revamp === 'object' ? progress.revamp : {};
  revamp.restSeconds = clampNumber(revamp.restSeconds ?? 0, 0, REST_CAP_SECONDS);
  revamp.login = revamp.login && typeof revamp.login === 'object'
    ? revamp.login
    : { day: null, last: null, streak: 0 };
  revamp.login.streak = Math.max(0, Number(revamp.login.streak) || 0);
  revamp.worldBossDay = revamp.worldBossDay || null;
  progress.revamp = revamp;
  return revamp;
}

/** Kasabada geçirilen süre dinlenme havuzuna yazılır. */
export function addRested(player, seconds) {
  const revamp = ensureRevamp(player);
  if (!revamp || !(seconds > 0)) return 0;
  revamp.restSeconds = Math.min(REST_CAP_SECONDS, revamp.restSeconds + seconds);
  return revamp.restSeconds;
}

export function restInfo(player) {
  const revamp = ensureRevamp(player);
  const seconds = revamp?.restSeconds || 0;
  return {
    seconds,
    minutes: Math.floor(seconds / 60),
    pct: seconds > 0 ? REST_XP_PCT : 0,
    full: seconds >= REST_CAP_SECONDS,
  };
}

/**
 * Öldürme XP'sinden dinlenme bonusu üretir ve havuzdan zaman harcar.
 * Bonus, havuz doluyken XP'nin %25'idir; her öldürme 20 sn tüketir.
 */
export function consumeRested(player, amount) {
  const revamp = ensureRevamp(player);
  if (!revamp || revamp.restSeconds <= 0 || !(amount > 0)) {
    return { bonusXp: 0, usedSeconds: 0, active: false };
  }
  const usedSeconds = Math.min(revamp.restSeconds, REST_PER_KILL_SECONDS);
  revamp.restSeconds = Math.max(0, revamp.restSeconds - usedSeconds);
  return {
    bonusXp: Math.max(1, Math.round(amount * REST_XP_PCT)),
    usedSeconds,
    active: true,
  };
}

function dateKey(timestamp) {
  return realDayKey(timestamp);
}

function isPreviousDay(previous, timestamp) {
  if (!previous) return false;
  const prev = Date.parse(`${previous}T00:00:00Z`);
  if (!Number.isFinite(prev)) return false;
  return Math.round((Date.parse(`${dateKey(timestamp)}T00:00:00Z`) - prev) / 86400000) === 1;
}

/**
 * Günlük giriş ödülü. Aynı gün ikinci kez çağrılırsa null döner.
 * Seri 3/7/14/30. günlerde ek öz verir; ödül seviyeyle hafif büyür.
 */
export function claimDailyLogin(player, now = Date.now()) {
  const revamp = ensureRevamp(player);
  if (!revamp) return null;
  const today = dateKey(now);
  if (revamp.login.day === today) return null;
  const streak = isPreviousDay(revamp.login.last, now)
    ? Math.min(365, (revamp.login.streak || 0) + 1)
    : 1;
  const level = Math.max(1, player.level || 1);
  const gold = 120 + level * 20 + Math.min(streak, 14) * 30;
  const potions = 1 + (streak % 7 === 0 ? 1 : 0);
  let essence = 0;
  if (LOGIN_MILESTONES.includes(streak)) {
    essence = streak >= 30 ? 5 : streak >= 14 ? 3 : streak >= 7 ? 2 : 1;
  }
  player.gold = Math.max(0, Math.round(Number(player.gold) || 0) + gold);
  player.potions = (Number(player.potions) || 0) + potions;
  if (essence) {
    player.materials = player.materials || {};
    player.materials.essence = (player.materials.essence || 0) + essence;
  }
  revamp.login = { day: today, last: today, streak };
  return { streak, gold, potions, essence, milestone: LOGIN_MILESTONES.includes(streak) };
}

/** Kodeks keşiflerinden gelen kalıcı hasar bonusu (en fazla %8). */
export function codexDamageBonus(player) {
  const monsters = Object.keys(player?.progress?.codex?.monsters || {}).length;
  const steps = Math.floor(monsters / CODEX_STEP);
  return Math.min(CODEX_MAX_BONUS, steps * 0.005);
}

/** Günün ilk dünya bossu avı için ek altın. */
export function claimWorldBossDaily(player, now = Date.now()) {
  const revamp = ensureRevamp(player);
  if (!revamp) return null;
  const today = dateKey(now);
  if (revamp.worldBossDay === today) return null;
  revamp.worldBossDay = today;
  const gold = 500 + Math.max(1, player.level || 1) * 20;
  player.gold = Math.max(0, Math.round(Number(player.gold) || 0) + gold);
  return { gold };
}

/** Son kale: can %30'un altındayken küçük hasar/azaltma bonusu. */
export function lastStandInfo(player) {
  if (!player || !player.stats?.maxHp) return { active: false, damage: 0, reduction: 0 };
  const ratio = player.hp / player.stats.maxHp;
  if (ratio > 0.3) return { active: false, damage: 0, reduction: 0 };
  return { active: true, damage: 0.1, reduction: 0.06 };
}
