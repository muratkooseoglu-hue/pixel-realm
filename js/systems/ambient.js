/**
 * Ortam ses katmanları: gündüz, gece, tehlike ve savaş.
 *
 * Ses motoru bu hedefleri yumuşak geçişlerle uygular. Hesap saf tutuldu:
 * oyun saati, bölge tehlikesi ve savaş durumu verilir, 0–1 arası hedef
 * kazançlar döner. Katmanların toplamı 0,7'yi aşmaz; müzik ve efektlerin
 * üstüne binmez.
 */

/** Oyun saati gece sayılır mı? (20:00–06:00) */
export function isNight(hour) {
  const value = Number(hour);
  if (!Number.isFinite(value)) return false;
  const normalized = ((value % 24) + 24) % 24;
  return normalized >= 20 || normalized < 6;
}

export function ambientMix({ hour = 12, scene = 'town', danger = 1, inCombat = false } = {}) {
  const night = isNight(hour);
  const town = scene === 'town';
  const safe = town || scene === 'arena';
  const dangerValue = Number.isFinite(Number(danger)) ? Number(danger) : 1;

  // Kasabada gündüz kuş/cırcır, gece hafif rüzgâr; vahşi bölgede gündüz
  // rüzgâr daha baskın, gece daha koyu bir uğultu.
  const day = night ? 0 : (town ? 0.2 : 0.13);
  const nightGain = night ? (town ? 0.14 : 0.24) : 0;
  // Tehlike eşiği 1'den sonra açılır; 3,2'de tavan (0,3).
  const threat = safe ? 0 : Math.max(0, Math.min(1, (dangerValue - 1) / 2.2));
  const dangerGain = Math.round(threat * 0.3 * 100) / 100;
  const combat = inCombat ? 0.12 : 0;

  return {
    day,
    night: nightGain,
    danger: dangerGain,
    combat,
    isNight: night,
    total: Math.round((day + nightGain + dangerGain + combat) * 100) / 100,
  };
}
