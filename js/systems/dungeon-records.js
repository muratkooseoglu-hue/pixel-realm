/**
 * Kript rekorları: risk başına en iyi temizlik süresi.
 *
 * `progress.dungeon.bestByRisk` zindan tamamlanınca yazılır; burada yalnızca
 * görünüm için güvenli satırlara çevrilir (bozuk kayıt süre sayılmaz).
 */

import { RISK_LEVELS } from './dungeon.js';

/** Saniyeyi okunur süreye çevirir: 45 → "45 sn", 125 → "2:05". */
export function formatClearTime(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (!total) return '—';
  if (total < 60) return `${total} sn`;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Risk satırları, en iyi süre ve kaç riskte rekor olduğu. */
export function dungeonRecords(progress) {
  const best = progress?.dungeon?.bestByRisk || {};
  const rows = RISK_LEVELS.map((risk) => {
    const raw = Number(best[risk.level]);
    const time = Number.isFinite(raw) && raw > 0 ? Math.round(raw) : null;
    return {
      level: risk.level,
      label: risk.label,
      reward: risk.reward,
      time,
    };
  });
  const times = rows.filter((row) => row.time).map((row) => row.time);
  return {
    rows,
    best: times.length ? Math.min(...times) : null,
    cleared: times.length,
    total: rows.length,
  };
}
