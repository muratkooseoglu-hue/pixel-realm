/**
 * Kombo / saldırı zinciri.
 *
 * Otomatik vuruşlar dört adımlı bir döngüde ilerler (düz kesik → ters kesik →
 * döner vuruş → yükselen darbe); zincirin beşinci vuruşu bitiricidir.
 *
 * Bu tablo yalnızca görsel, işitsel ve "vuruş hissi" katmanını besler. Hasar
 * formülü değişmez: bitirici hâlâ `combo.stacks === 4` koşuluyla seçilir, yani
 * denge `systems/balance.js` ve `dev/sim.mjs` üzerinden aynı kalır.
 */

export const COMBO_STEPS = [
  {
    id: 'cut',
    index: 1,
    name: 'Düz Kesik',
    duration: 0.16,
    arc: 0.55,
    dir: 1,
    lift: 0,
    radius: 0.95,
    weight: 0.95,
    spread: 0.72,
    shake: 1.2,
    hitStop: 0.01,
    lock: 0.42,
    sound: 'swing',
    swirl: false,
    trail: 1,
  },
  {
    id: 'back',
    index: 2,
    name: 'Ters Kesik',
    duration: 0.17,
    arc: 0.72,
    dir: -1,
    lift: -6,
    radius: 1.02,
    weight: 1.02,
    spread: 0.8,
    shake: 1.5,
    hitStop: 0.012,
    lock: 0.46,
    sound: 'swing',
    swirl: false,
    trail: 1,
  },
  {
    id: 'spin',
    index: 3,
    name: 'Döner Vuruş',
    duration: 0.21,
    arc: 1.05,
    dir: 1,
    lift: 4,
    radius: 1.14,
    weight: 1.1,
    spread: 0.95,
    shake: 2,
    hitStop: 0.015,
    lock: 0.5,
    sound: 'swing',
    swirl: true,
    trail: 2,
  },
  {
    id: 'rise',
    index: 4,
    name: 'Yükselen Darbe',
    duration: 0.22,
    arc: 0.5,
    dir: -1,
    lift: -14,
    radius: 1.06,
    weight: 1.16,
    spread: 0.62,
    shake: 2.4,
    hitStop: 0.018,
    lock: 0.54,
    sound: 'swingHeavy',
    swirl: false,
    trail: 1,
  },
  {
    id: 'finish',
    index: 5,
    name: 'Bitirici İndiriş',
    duration: 0.3,
    arc: 1.4,
    dir: 1,
    lift: 6,
    radius: 1.3,
    weight: 1.5,
    spread: 1.1,
    shake: 4.4,
    hitStop: 0.05,
    lock: 0.62,
    sound: 'finisher',
    swirl: true,
    trail: 3,
    finisher: true,
  },
];

/** Döngü uzunluğu: bitirici hariç normal adım sayısı. */
export const COMBO_CYCLE = COMBO_STEPS.length - 1;

/**
 * Yön açılışları: zincirin **ilk** vuruşu, o anda basılı olan yön tuşuna göre
 * başka bir savuruşla açılır. Black Desert'ta yön tuşu + saldırı farklı bir
 * başlangıç hareketi seçer; burada da aynı fikir yalnızca **görsel** katmanda
 * uygulanır. Yay genişliği, iz yönü ve ses dokusu değişir; hasar formülüne
 * hiçbir alan girmez (bkz. `strikeStep` ve `game.hitMonster`).
 */
export const OPENERS = {
  forward: {
    id: 'thrust',
    name: 'İleri Saplama',
    arc: 0.3,
    dir: 1,
    lift: -4,
    radius: 1.12,
    weight: 1.06,
    spread: 0.44,
    shake: 1.3,
    hitStop: 0.01,
    sound: 'swing',
    swirl: false,
    trail: 1,
  },
  back: {
    id: 'retreat',
    name: 'Geri Çekilme Kesiği',
    arc: 0.66,
    dir: -1,
    lift: 7,
    radius: 0.96,
    weight: 0.98,
    spread: 0.7,
    shake: 1.1,
    hitStop: 0.01,
    sound: 'swing',
    swirl: false,
    trail: 1,
  },
  right: {
    id: 'cleaveR',
    name: 'Sağ Süpürme',
    arc: 0.88,
    dir: 1,
    lift: -1,
    radius: 1.02,
    weight: 1.04,
    spread: 0.86,
    shake: 1.5,
    hitStop: 0.012,
    sound: 'swing',
    swirl: false,
    trail: 1,
  },
  left: {
    id: 'cleaveL',
    name: 'Sol Süpürme',
    arc: 0.88,
    dir: -1,
    lift: -1,
    radius: 1.02,
    weight: 1.04,
    spread: 0.86,
    shake: 1.5,
    hitStop: 0.012,
    sound: 'swing',
    swirl: false,
    trail: 1,
  },
};

/**
 * Basılı yönü açılış anahtarına çevirir. Dikey yön yataydan önce gelir:
 * ileri/geri hareket savaşta daha belirgin bir niyettir. Yön yoksa `null`
 * döner ve zincir nötr `cut` adımıyla açılır.
 */
export function openerKey(input) {
  if (!input) return null;
  const x = Number(input.x) || 0;
  const y = Number(input.y) || 0;
  if (x === 0 && y === 0) return null;
  if (Math.abs(y) >= Math.abs(x)) return y < 0 ? 'forward' : 'back';
  return x > 0 ? 'right' : 'left';
}

/**
 * Açılış adımı: taban adımın ortak alanları (index, duration, finisher...)
 * korunur, yalnızca yay/iz/ses alanları ezilir. Yeni nesne döndüğü için
 * `COMBO_STEPS` tablosu asla değişmez.
 */
export function openerStep(base, input) {
  const key = openerKey(input);
  const opener = key ? OPENERS[key] : null;
  if (!base || !opener) return base;
  return {
    ...base,
    ...opener,
    index: base.index,
    duration: base.duration,
    finisher: false,
    opener: key,
  };
}

/**
 * Sıradaki vuruş adımını seçer ve oyuncunun zincir sayacını ilerletir.
 * `finisher` yalnızca çağıran taraftan (hasar koşulu) gelir; `input` ise
 * yalnızca zincirin ilk vuruşunda okunur (yön açılışı).
 */
export function strikeStep(player, finisher = false, input = null) {
  if (!player) return COMBO_STEPS[0];
  const count = player.strikeCount || 0;
  const index = finisher ? COMBO_STEPS.length - 1 : count % COMBO_CYCLE;
  // Bitiriciden sonra zincir baştan başlar; aksi hâlde sayaç bir adım kayardı.
  player.strikeCount = finisher ? 0 : count + 1;
  let step = COMBO_STEPS[index];
  // Yön açılışı yalnızca ilk adımda geçerli: sonraki vuruşlar döngüyü izler.
  if (!finisher && index === 0) step = openerStep(step, input);
  player.attackStep = step.id;
  player.comboStep = step.index;
  player.attackStepName = step.name;
  return step;
}

/** Oyuncunun elindeki silahın türü; kuşanım yoksa sınıftan türetilir. */
export function weaponKind(player) {
  const kind = player?.equipment?.weapon?.kind;
  if (kind) return kind;
  const cls = player?.cls;
  if (cls === 'ranger') return 'bow';
  if (cls === 'warrior') return 'sword';
  if (cls === 'healer') return 'staff';
  return 'orb';
}

/**
 * Silaha özel iz: gövde yayının rengi, kalınlığı ve dış parlaması.
 * Balta/topuz daha kalın ve daha sıcak, yay daha ince ve soğuk, asa/küre
 * mor-mavi bir hale bırakır. `weight` verilirse ağır kombo adımları izi
 * kalınlaştırır (hasar değil, yalnızca çizim).
 */
const TRAIL_PROFILES = {
  sword: { color: '#fecaca', width: 2, glow: 4.6, alpha: 1, spark: '#fca5a5' },
  axe: { color: '#fdba74', width: 3, glow: 7, alpha: 0.92, spark: '#fb923c' },
  mace: { color: '#fcd34d', width: 2.6, glow: 6, alpha: 0.9, spark: '#f59e0b' },
  relic: { color: '#f0abfc', width: 2.2, glow: 6.4, alpha: 0.95, spark: '#d946ef' },
  bow: { color: '#bbf7d0', width: 1.4, glow: 3.2, alpha: 0.85, spark: '#86efac' },
  crossbow: { color: '#d9f99d', width: 1.6, glow: 3.6, alpha: 0.85, spark: '#bef264' },
  staff: { color: '#c084fc', width: 1.8, glow: 5.4, alpha: 0.9, spark: '#a855f7' },
  orb: { color: '#93c5fd', width: 1.5, glow: 5, alpha: 0.9, spark: '#60a5fa' },
};

export function trailProfile(player, step = null) {
  const kind = weaponKind(player);
  const base = TRAIL_PROFILES[kind] || TRAIL_PROFILES.sword;
  const weight = Number(step?.weight) > 0 ? step.weight : 1;
  return {
    kind,
    weight,
    color: base.color,
    width: base.width * weight,
    glow: base.glow * weight,
    alpha: base.alpha,
    spark: base.spark,
  };
}

/**
 * Katmanlı vuruş sesi: savurma rüzgârının üstüne silahın kendi dokusu biner.
 * Aynı ad ve katman iki kez çalınmaz (kılıç zaten `metal` tabanlı değil).
 */
const WEAPON_SOUND = {
  sword: 'metal',
  axe: 'thud',
  mace: 'thud',
  relic: 'chime',
  bow: 'string',
  crossbow: 'string',
  staff: 'chime',
  orb: 'chime',
};

export function strikeSoundLayers(player, step = null) {
  const base = step?.sound || 'swing';
  const layer = WEAPON_SOUND[weaponKind(player)];
  if (!layer || layer === base) return [base];
  return [base, layer];
}

/**
 * Temel vuruş izi: silah türüne göre efekt, ağırlık ve renk.
 * Kesici silahlar yay çizer, balta daha geniş savurur, topuz/relik temas
 * patlaması bırakır, yay/arbalet ok fırlatır, asa/küre mermi gönderir.
 */
export function weaponStrikeProfile(player) {
  const weapon = player?.equipment?.weapon;
  const kind = weapon?.kind;
  switch (kind) {
    case 'sword':
      return { type: 'slash', weight: 1, spread: 0.78, radius: 34, color: '#fca5a5' };
    case 'axe':
      return { type: 'slash', weight: 1.32, spread: 1.05, radius: 40, color: '#fdba74' };
    case 'mace':
      return { type: 'impact', weight: 1.15, radius: 17, color: '#fcd34d' };
    case 'relic':
      return { type: 'impact', weight: 1, radius: 20, color: '#f0abfc' };
    case 'bow':
      return { type: 'arrow', color: '#bbf7d0' };
    case 'crossbow':
      return { type: 'arrow', weight: 1.2, color: '#d9f99d' };
    case 'staff':
      return { type: 'orb', color: '#c084fc' };
    case 'orb':
      return { type: 'orb', color: '#93c5fd' };
    default: {
      const cls = player?.cls;
      const type = cls === 'ranger' ? 'arrow' : cls === 'warrior' ? 'slash' : 'orb';
      const color = cls === 'mage' ? '#fb923c' : cls === 'ranger' ? '#bbf7d0' : cls === 'healer' ? '#5eead4' : '#fca5a5';
      return { type, color };
    }
  }
}

/** Silah profili + adım ağırlığını tek görsel tanımda birleştirir. */
export function strikeVisual(player, step) {
  const base = weaponStrikeProfile(player);
  const melee = base.type === 'slash' || base.type === 'impact';
  return {
    type: base.type,
    color: base.color,
    melee,
    weight: (base.weight || 1) * step.weight,
    spread: step.spread,
    radius: base.type === 'impact'
      ? (base.radius || 18) * (0.86 + step.radius * 0.3)
      : (base.radius || 34) * step.radius,
    swirl: melee && step.swirl,
    trail: step.trail,
  };
}
