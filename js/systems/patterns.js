/**
 * Düşman saldırı desenleri.
 *
 * Her yaratık tek bir koreografiyi sonsuza kadar tekrarlıyordu: kaba kuvvet
 * yaratığı hep aynı sürede aynı slam'i, büyücü hep aynı salvoyu atıyordu.
 * Oyuncu üçüncü vuruştan sonra deseni ezberliyor ve savaş bir zamanlama
 * alıştırmasına dönüşüyordu.
 *
 * Burada iki şey tanımlanır:
 *  1. **Yedek desen.** Arketipin kendi desenine ek olarak `ALT_CHANCE`
 *     olasılıkla ikinci bir desen kullanılır (brute bazen hücum eder, caster
 *     bazen alan bırakır). Telegraf dili aynı kaldığı için öğrenilebilirlik
 *     bozulmaz; yalnızca "hangi cevap" sorusu canlı kalır.
 *  2. **Toparlanma penceresi.** Ağır desen bittiğinde yaratık kısa süre yeni
 *     saldırı başlatamaz; render bu pencereyi yay olarak çizer. Cezalandırma
 *     fırsatı böylece görünür olur, gizli bir formül olmaktan çıkar.
 *
 * Hasar formülü değişmez: desen yalnızca zamanlama ve alan seçimidir.
 */

export const PATTERN_META = {
  slam: { total: 0.8, recovery: 0.75 },
  charge: { total: 0.5, recovery: 0.5 },
  zone: { total: 1.0, recovery: 0.45 },
  volley: { total: 0.8, recovery: 0.4 },
  leap: { total: 0.9, recovery: 0.3 },
};

/** Telegraflı desenler: yalnızca bunlar windup başlatabilir. */
export const TELEGRAPH_KINDS = Object.keys(PATTERN_META);

/**
 * Arketipin yedek deseni. `null` olanlar tek desende kalır: sürü yaratığı ve
 * destek sınıfı zaten kısa döngüyle çalışıyor, boss ise fazlarıyla çeşitleniyor.
 */
export const ARCHETYPE_ALT = {
  brute: 'charge',
  charger: 'slam',
  caster: 'zone',
  skirmisher: 'volley',
  ambusher: 'slam',
  stalker: null,
  support: null,
  boss: null,
};

export const ALT_CHANCE = 0.3;

/**
 * Sıradaki büyük saldırının türü. `rng` enjekte edilebilir: testler ve sim
 * aynı diziyi üretir.
 */
export function choosePattern(monster, rng = Math.random) {
  const base = monster.pattern;
  if (!PATTERN_META[base]) return base;
  const alt = ARCHETYPE_ALT[monster.archetype];
  if (!alt || !PATTERN_META[alt]) return base;
  return rng() < ALT_CHANCE ? alt : base;
}

/**
 * Desenin telegraph'ını kurar. `total` yaratığın kendi `windupTime`'ını
 * korur; yoksa desenin varsayılanı kullanılır.
 */
export function makeWindup(monster, kind, targetX, targetY) {
  const meta = PATTERN_META[kind] || PATTERN_META.slam;
  const total = Math.max(0.2, monster.windupTime || meta.total);
  if (kind === 'zone') {
    return { kind, t: 0, total, x: targetX, y: targetY, radius: monster.zoneRadius || 95 };
  }
  if (kind === 'slam') {
    return {
      kind, t: 0, total, x: monster.x, y: monster.y,
      radius: monster.slamRadius || 110, aimX: targetX, aimY: targetY,
    };
  }
  return {
    kind: kind === 'charge' ? 'charge' : 'volley',
    t: 0, total, x: monster.x, y: monster.y, aimX: targetX, aimY: targetY,
  };
}

/** Desen bittiğinde açılan savunmasız pencere (saniye). */
export function recoveryOf(kind) {
  const meta = PATTERN_META[kind];
  return meta ? meta.recovery : 0;
}

/** Testler ve arayüz için: bu arketip kaç farklı desen kullanabilir? */
export function patternVariety(archetype, basePattern) {
  const alt = ARCHETYPE_ALT[archetype];
  const kinds = new Set([basePattern]);
  if (alt) kinds.add(alt);
  return kinds.size;
}
