import { clamp } from '../utils.js';

export const STATUS_META = {
  bleed: { icon: '🩸', label: 'Kanama', tone: '#f87171' },
  poison: { icon: '☠', label: 'Zehir', tone: '#a3e635' },
  slow: { icon: '🐌', label: 'Yavaş', tone: '#7dd3fc' },
  stun: { icon: '💫', label: 'Sersem', tone: '#fde047' },
  weaken: { icon: '💔', label: 'Zayıf', tone: '#c084fc' },
};

export function ensureStatus(target) {
  if (!target.status) target.status = {};
  return target.status;
}

/** Oyuncuya durum etkisi ekler (aynı etki yenilenir, güçlüsü kalır). */
export function addStatus(target, kind, options = {}) {
  const status = ensureStatus(target);
  const now = options.time ?? 0;
  if (kind === 'stun') {
    const until = now + (options.duration || 1);
    status.stun = { until: Math.max(status.stun?.until || 0, until) };
    return;
  }
  if (kind === 'slow') {
    const until = now + (options.duration || 2);
    const current = status.slow;
    if (!current || current.until < now || (options.amount || 0.3) >= current.amount) {
      status.slow = { amount: options.amount || 0.3, until };
    } else {
      current.until = Math.max(current.until, until);
    }
    return;
  }
  if (kind === 'weaken') {
    const until = now + (options.duration || 3);
    const current = status.weaken;
    if (!current || current.until < now || (options.amount || 0.15) >= current.amount) {
      status.weaken = { amount: options.amount || 0.15, until };
    } else {
      current.until = Math.max(current.until, until);
    }
    return;
  }
  if (kind === 'bleed' || kind === 'poison') {
    const until = now + (options.duration || 3);
    const current = status[kind];
    if (!current || current.until < now) {
      status[kind] = { dps: options.dps || 5, until, acc: 0, color: options.color || STATUS_META[kind].tone };
    } else {
      current.dps = Math.max(current.dps, options.dps || 5);
      current.until = Math.max(current.until, until);
    }
  }
}

export function clearStatuses(target) {
  target.status = {};
}

export function isStunned(target, now = 0) {
  return (target.status?.stun?.until || 0) > now;
}

export function statusSpeedMultiplier(target, now = 0) {
  const slow = target.status?.slow;
  if (!slow || slow.until <= now) return 1;
  return clamp(1 - slow.amount, 0.35, 1);
}

export function statusDamageMultiplier(target, now = 0) {
  const weaken = target.status?.weaken;
  if (!weaken || weaken.until <= now) return 1;
  return clamp(1 - weaken.amount, 0.4, 1);
}

export function statusList(target, now = 0) {
  const status = target.status || {};
  const list = [];
  for (const key of ['bleed', 'poison']) {
    const entry = status[key];
    if (entry && entry.until > now) list.push({ key, ...STATUS_META[key], remaining: entry.until - now });
  }
  if (status.slow && status.slow.until > now) list.push({ key: 'slow', ...STATUS_META.slow, remaining: status.slow.until - now });
  if (status.stun && status.stun.until > now) list.push({ key: 'stun', ...STATUS_META.stun, remaining: status.stun.until - now });
  if (status.weaken && status.weaken.until > now) list.push({ key: 'weaken', ...STATUS_META.weaken, remaining: status.weaken.until - now });
  return list;
}

/** Oyuncu üzerindeki kanama/zehir hasarını işler. */
export function tickStatuses(game, dt) {
  const player = game.player;
  if (!player || player.dead) return;
  const status = ensureStatus(player);
  for (const kind of ['bleed', 'poison']) {
    const entry = status[kind];
    if (!entry) continue;
    if (entry.until <= game.time) {
      delete status[kind];
      continue;
    }
    entry.acc = (entry.acc || 0) + entry.dps * dt;
    if (entry.acc >= 5) {
      const tick = Math.floor(entry.acc);
      entry.acc -= tick;
      game.damagePlayer(tick, null, { silent: true, noCombat: true });
      game.addFloatingText(player.x, player.y - 50, `${tick}`, entry.color, false);
    }
  }
}
