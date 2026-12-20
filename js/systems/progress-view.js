/**
 * İlerleme panelinin saf görünüm yardımcıları.
 *
 * Ustalık ve kutsama sekmeleri buradan beslenir; böylece panel DOM'a
 * dokunmadan, tarayıcı açmadan doğrulanabilir.
 */

import { MASTERY_MAX, masteryXpNeeded } from './mastery.js';
import { BLESSINGS, blessingCost, blessingLevel } from './blessings.js';

/** Ustalık seviyelerinde açılan kalıcı eşikler (mastery.js ile aynı). */
export const MASTERY_MILESTONES = [
  { level: 10, text: 'Hasar +%1' },
  { level: 20, text: 'Can +%2' },
  { level: 30, text: 'Zırh +%2' },
  { level: 40, text: 'Hasar +%2' },
];

function finite(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Ustalık çubuğu, sonraki eşik ve açılmış kilometre taşları. */
export function masteryProgress(player) {
  const state = player?.progress?.mastery || {};
  const level = Math.max(1, Math.min(MASTERY_MAX, Math.round(finite(state.level, 1))));
  const need = masteryXpNeeded(level);
  const xp = Math.max(0, Math.floor(finite(state.xp)));
  const total = Math.max(0, Math.floor(finite(state.total)));
  const maxed = level >= MASTERY_MAX;
  const pct = maxed ? 100 : Math.max(0, Math.min(100, Math.round((xp / need) * 1000) / 10));
  const milestones = MASTERY_MILESTONES.map((entry) => ({
    ...entry,
    unlocked: level >= entry.level,
    missing: Math.max(0, entry.level - level),
  }));
  return {
    level,
    max: MASTERY_MAX,
    xp,
    need,
    total,
    maxed,
    pct,
    milestones,
    next: milestones.find((entry) => !entry.unlocked) || null,
  };
}

/** Kutsama satırları: seviye, sonraki etki, maliyet ve alınabilirlik. */
export function blessingRows(player) {
  const gold = Math.max(0, finite(player?.gold));
  return BLESSINGS.map((def) => {
    const level = blessingLevel(player, def.id);
    const maxed = level >= def.max;
    const cost = maxed ? Infinity : blessingCost(player, def.id);
    return {
      id: def.id,
      name: def.name,
      icon: def.icon,
      desc: def.desc,
      level,
      max: def.max,
      maxed,
      cost,
      affordable: !maxed && gold >= cost,
      effect: def.effect(level),
      nextEffect: maxed ? null : def.effect(level + 1),
      effectText: maxed ? `${def.effect(level)} · en üst` : `${def.effect(level)} → ${def.effect(level + 1)}`,
    };
  });
}
