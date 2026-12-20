import { RARITIES, RARITY_ORDER, STAT_META, SLOT_LABELS } from '../config.js';
import { CLASSES } from './classes.js';
import { ensureSockets, gemBonuses, socketCapacity } from '../systems/gems.js';
import { pick, rand, round1, uid, weightedPick } from '../utils.js';

/**
 * Eşya ağaçları: 60. seviyeye kadar her 5 seviyede bir (1, 5, 10 ... 60)
 * yeni silah ve zırh basamakları açılır. İsimler nadirlik ön eki taşımaz;
 * nadirlik yalnızca renk, rozet ve tooltip ile gösterilir.
 */
export const TIER_LEVELS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

// 40. seviyeden sonraki basamaklar için ortak ön ekler. Böylece her 5
// seviyede bir yeni isim açılır ve setler 60. seviyeye kadar tamamlanır.
const HIGH_TIER_PREFIXES = ['Yüce', 'Efsanevi', 'Mitik', 'Tanrısal', 'Ölümsüz'];
const ARMOR_PREFIXES = { heavy: 'Ağır', leather: 'Deri', cloth: 'Büyülü' };

const BASE_NOUNS = {
  sword: 'Kılıç', axe: 'Balta', bow: 'Yay', crossbow: 'Arbalet',
  staff: 'Asa', orb: 'Küre', mace: 'Topuz', relic: 'Emanet',
  heavy: { armor: 'Zırh', helm: 'Miğfer', gloves: 'Eldiven', boots: 'Bot', belt: 'Kemer' },
  leather: { armor: 'Deri Zırh', helm: 'Başlık', gloves: 'Eldiven', boots: 'Bot', belt: 'Kuşak' },
  cloth: { armor: 'Cübbe', helm: 'Taç', gloves: 'Sargı', boots: 'Sandalet', belt: 'Kuşak' },
};

function tierName(names, tier, noun, armorType = null) {
  if (names[tier]) return names[tier];
  const prefix = HIGH_TIER_PREFIXES[tier - names.length] || 'Yüce';
  const base = armorType ? `${ARMOR_PREFIXES[armorType]} ${noun}` : noun;
  return `${prefix} ${base}`;
}

const WEAPON_NAMES = {
  warrior: {
    sword: ['Kılıç', 'Demir Pala', 'Çelik Kılıç', 'Ejder Dişli Kılıç', 'Kadim Pala', 'Kan Yeminli Kılıç', 'Gök Kıran Kılıç', 'Ebedi Kılıç'],
    axe: ['Savaş Baltası', 'Çift Ağız Balta', 'Kızıl Balta', 'Kaya Yarar Balta', 'Fırtına Baltası', 'Yıkım Baltası', 'Obsidyen Balta', 'Titan Baltası'],
  },
  ranger: {
    bow: ['Uzun Yay', 'Avcı Yayı', 'Rüzgar Yayı', 'Gümüş Yay', 'Fırtına Yayı', 'Ay Işığı Yayı', 'Yıldız Yayı', 'Kadim Yay'],
    crossbow: ['Arbalet', 'Demir Arbalet', 'Şahin Arbaleti', 'Zehir Arbaleti', 'Kule Arbaleti', 'Kader Arbaleti', 'Gök Gürültüsü', 'Sonsuz Arbalet'],
  },
  mage: {
    staff: ['Ateş Asası', 'Kül Asası', 'Kristal Asa', 'Fırtına Asası', 'Ay Asası', 'Kadim Asa', 'Gök Asası', 'Sonsuzluk Asası'],
    orb: ['Buz Küresi', 'Sis Küresi', 'Yıldız Küresi', 'Boşluk Küresi', 'Kaos Küresi', 'Runik Küre', 'Nova Küresi', 'Ebedi Küre'],
  },
  healer: {
    mace: ['Şifa Topuzu', 'Işık Topuzu', 'Kutsanmış Topuz', 'Şafak Topuzu', 'Merhamet Topuzu', 'Kadim Topuz', 'Gök Topuzu', 'Ebedi Topuz'],
    relic: ['Kutsal Emanet', 'Gümüş Emanet', 'Altın Emanet', 'Kutsal Kitabe', 'Işık Mührü', 'Aziz Emaneti', 'Kader Mührü', 'İlahi Emanet'],
  },
};

const ARMOR_NAMES = {
  heavy: {
    armor: ['Ağır Zırh', 'Demir Plaka', 'Çelik Göğüslük', 'Ejder Pullu Zırh', 'Kaya Zırhı', 'Kanlı Zırh', 'Obsidyen Plaka', 'Titan Zırhı'],
    helm: ['Çelik Miğfer', 'Demir Miğfer', 'Telli Miğfer', 'Ejder Miğferi', 'Taş Miğfer', 'Savaş Miğferi', 'Obsidyen Miğfer', 'Titan Miğferi'],
    gloves: ['Çelik Eldiven', 'Demir Eldiven', 'Telli Eldiven', 'Ejder Eldiveni', 'Taş Eldiven', 'Savaş Eldiveni', 'Obsidyen Eldiven', 'Titan Eldiveni'],
    boots: ['Ağır Bot', 'Demir Bot', 'Telli Bot', 'Ejder Botu', 'Taş Bot', 'Savaş Botu', 'Obsidyen Bot', 'Titan Botu'],
    belt: ['Savaş Kemeri', 'Demir Kemer', 'Telli Kemer', 'Ejder Kemeri', 'Taş Kemer', 'Kan Kemer', 'Obsidyen Kemer', 'Titan Kemeri'],
  },
  leather: {
    armor: ['Deri Zırh', 'Avcı Yeleği', 'Gölge Deri', 'Kurt Postu Zırh', 'Rüzgar Deri', 'Zehir Deri', 'Ay Deri', 'Efsunlu Deri'],
    helm: ['Deri Başlık', 'Avcı Kapüşonu', 'Gölge Başlık', 'Kurt Başlığı', 'Rüzgar Başlığı', 'Zehir Başlığı', 'Ay Başlığı', 'Efsunlu Başlık'],
    gloves: ['Deri Eldiven', 'Avcı Eldiveni', 'Gölge Eldiven', 'Kurt Eldiveni', 'Rüzgar Sargısı', 'Zehir Eldiveni', 'Ay Eldiveni', 'Efsunlu Eldiven'],
    boots: ['Avcı Botu', 'Deri Çizme', 'Gölge Botu', 'Kurt Botu', 'Rüzgar Botu', 'Zehir Botu', 'Ay Botu', 'Efsunlu Bot'],
    belt: ['Okçu Kuşağı', 'Deri Kuşak', 'Gölge Kuşağı', 'Kurt Kuşağı', 'Rüzgar Kuşağı', 'Zehir Kuşağı', 'Ay Kuşağı', 'Efsunlu Kuşak'],
  },
  cloth: {
    armor: ['Büyücü Cübbesi', 'İpek Cübbe', 'Mistik Cübbe', 'Yıldız Cübbe', 'Fırtına Cübbe', 'Kadim Cübbe', 'Nova Cübbesi', 'Ebedi Cübbe'],
    helm: ['Kadim Başlık', 'İpek Başlık', 'Mistik Başlık', 'Yıldız Başlık', 'Fırtına Başlık', 'Kadim Taç', 'Nova Başlığı', 'Ebedi Taç'],
    gloves: ['İpek Sargı', 'İpek Eldiven', 'Mistik Sargı', 'Yıldız Sargı', 'Fırtına Sargı', 'Kadim Sargı', 'Nova Sargı', 'Ebedi Sargı'],
    boots: ['Gezgin Sandaleti', 'İpek Sandalet', 'Mistik Sandalet', 'Yıldız Sandalet', 'Fırtına Sandalet', 'Kadim Sandalet', 'Nova Sandalet', 'Ebedi Sandalet'],
    belt: ['Mistik Kuşak', 'İpek Kuşak', 'Yıldız Kuşağı', 'Fırtına Kuşağı', 'Kadim Kuşak', 'Nova Kuşağı', 'Ebedi Kuşak', 'Kader Kuşağı'],
  },
};

const RING_NAMES = ['Mühür Yüzüğü', 'Gümüş Halka', 'Kan Yüzüğü', 'Yıldız Yüzüğü', 'Rün Yüzüğü', 'Kadim Mühür', 'Nova Yüzüğü', 'Ebedi Yüzük'];
const AMULET_NAMES = ['Yıldız Kolyesi', 'Kor Tılsımı', 'Ay Kolyesi', 'Rün Kolyesi', 'Kadim Tılsım', 'Fırtına Kolyesi', 'Nova Kolyesi', 'Ebedi Kolye'];

const WEAPON_META = {
  warrior: {
    sword: { icon: '⚔', stats: (t) => ({ attack: Math.round(10 + t * 3.2) }) },
    axe: { icon: '🪓', stats: (t) => ({ attack: Math.round(12 + t * 3.6) }) },
  },
  ranger: {
    bow: { icon: '🏹', stats: (t) => ({ attack: Math.round(8 + t * 2.8), crit: round1(4 + t * 0.5) }) },
    crossbow: { icon: '🎯', stats: (t) => ({ attack: Math.round(10 + t * 3.1), crit: round1(1 + t * 0.2) }) },
  },
  mage: {
    staff: { icon: '🪄', stats: (t) => ({ attack: Math.round(11 + t * 3.4), hp: Math.round(6 + t * 3) }) },
    orb: { icon: '🔮', stats: (t) => ({ attack: Math.round(9 + t * 3), crit: round1(3 + t * 0.4) }) },
  },
  healer: {
    mace: { icon: '🔨', stats: (t) => ({ attack: Math.round(9 + t * 3), hp: Math.round(8 + t * 4) }) },
    relic: { icon: '📿', stats: (t) => ({ attack: Math.round(7 + t * 2.7), crit: round1(2 + t * 0.3) }) },
  },
};

const ARMOR_ICONS = {
  heavy: { armor: '🛡', helm: '⛑', gloves: '🧤', boots: '👢', belt: '🪢' },
  leather: { armor: '🥋', helm: '🎩', gloves: '🧤', boots: '👟', belt: '🎗' },
  cloth: { armor: '🧥', helm: '👑', gloves: '🧶', boots: '🩴', belt: '🧵' },
};

const ARMOR_STATS = {
  armor: (t) => ({ armor: Math.round(10 + t * 3), hp: Math.round(18 + t * 7) }),
  helm: (t) => ({ armor: Math.round(4 + t * 1.3), hp: Math.round(8 + t * 3) }),
  gloves: (t) => ({ armor: Math.round(3 + t * 1.1), attack: Math.round(2 + t * 0.6) }),
  boots: (t) => ({ armor: Math.round(2 + t * 0.8), hp: Math.round(8 + t * 2.6), moveSpeed: 2 }),
  belt: (t) => ({ armor: Math.round(3 + t), hp: Math.round(10 + t * 3.5) }),
};

function buildBases() {
  const bases = [];
  for (const [cls, kinds] of Object.entries(WEAPON_NAMES)) {
    for (const [kind, names] of Object.entries(kinds)) {
      const meta = WEAPON_META[cls][kind];
      TIER_LEVELS.forEach((minLevel, tier) => {
        bases.push({
          id: `${kind}_t${tier}`,
          name: tierName(names, tier, BASE_NOUNS[kind]),
          slot: 'weapon',
          kind,
          classReq: cls,
          icon: meta.icon,
          tier,
          minLevel,
          stats: meta.stats(tier),
        });
      });
    }
  }
  for (const [armorType, slots] of Object.entries(ARMOR_NAMES)) {
    for (const [slot, names] of Object.entries(slots)) {
      TIER_LEVELS.forEach((minLevel, tier) => {
        bases.push({
          id: `${armorType}_${slot}_t${tier}`,
          name: tierName(names, tier, BASE_NOUNS[armorType][slot], armorType),
          slot,
          armorType,
          icon: ARMOR_ICONS[armorType][slot],
          tier,
          minLevel,
          stats: ARMOR_STATS[slot](tier),
        });
      });
    }
  }
  TIER_LEVELS.forEach((minLevel, tier) => {
    bases.push({
      id: `ring_t${tier}`, name: tierName(RING_NAMES, tier, 'Yüzük'), slot: 'ring', icon: '💍', tier, minLevel,
      stats: { attack: Math.round(3 + tier * 1.1), hp: Math.round(10 + tier * 3.5) },
    });
  });
  TIER_LEVELS.forEach((minLevel, tier) => {
    bases.push({
      id: `amulet_t${tier}`, name: tierName(AMULET_NAMES, tier, 'Kolye'), slot: 'amulet', icon: '📿', tier, minLevel,
      stats: { hp: Math.round(12 + tier * 4.5), crit: round1(1 + tier * 0.15) },
    });
  });
  return bases;
}

export const ITEM_BASES = buildBases();

export const EFFECT_META = {
  lifesteal: { label: 'Can Emme', icon: '🩸', suffix: '%', desc: 'Verdiğin hasarın bir kısmı can olarak döner.' },
  thorns: { label: 'Diken Zırhı', icon: '🌵', suffix: '%', desc: 'Aldığın hasarın bir kısmını saldırana yansıtır.' },
  manaRegen: { label: 'Mana Yenilenmesi', icon: '🔷', suffix: '/sn', desc: 'Saniyede ek mana yeniler.' },
  moveSpeed: { label: 'Hareket Hızı', icon: '🥾', suffix: '%', desc: 'Dünyada daha hızlı yürürsün.' },
  healPower: { label: 'Şifa Gücü', icon: '💚', suffix: '%', desc: 'Şifa yeteneklerinin etkisini artırır.' },
};

const AFFIXES = [
  { stat: 'attack', min: 2, max: 5, growth: 0.7 },
  { stat: 'hp', min: 10, max: 24, growth: 3.2 },
  { stat: 'armor', min: 2, max: 5, growth: 0.6 },
  { stat: 'crit', min: 1, max: 3, growth: 0.12, decimal: true },
  { stat: 'speed', min: 2, max: 4, growth: 0.18, decimal: true },
  { stat: 'moveSpeed', min: 1, max: 3, growth: 0.08, decimal: true },
  { stat: 'manaRegen', min: 0.3, max: 0.8, growth: 0.03, decimal: true, effectOnly: true },
  { stat: 'lifesteal', min: 1, max: 2.5, growth: 0.08, decimal: true, effectOnly: true },
  { stat: 'healPower', min: 3, max: 6, growth: 0.15, decimal: true, effectOnly: true },
];

const STAT_WEIGHTS = { attack: 4, hp: 0.9, armor: 2.6, crit: 13, speed: 15, moveSpeed: 11, manaRegen: 16, lifesteal: 11, healPower: 4 };

const EFFECT_POOL = {
  lifesteal: { min: 1.2, max: 3, growth: 0.08, decimal: true },
  thorns: { min: 4, max: 8, growth: 0.16, decimal: true },
  manaRegen: { min: 0.4, max: 1.0, growth: 0.02, decimal: true },
  moveSpeed: { min: 1.5, max: 3, growth: 0.05, decimal: true },
  healPower: { min: 3, max: 6, growth: 0.14, decimal: true },
};

const DECIMAL_STATS = new Set(['crit', 'speed', 'moveSpeed', 'manaRegen', 'lifesteal', 'healPower', 'thorns']);
const ARMOR_CLASS = { heavy: 'warrior', leather: 'ranger', cloth: 'mage' };

// ---------- Efsun kademeleri (T1–T10) ----------
// Demirci efsunu eşyanın temel statlarından ayrı durur: böylece yeniden
// efsunlama yalnızca efsunu değiştirir, eşyanın kendi değerlerine dokunmaz.

export const ENCHANT_MAX = 2;
export const ENCHANT_TIER_COUNT = 10;

/**
 * Her stat için T1 taban değeri ve T10 tavan değeri. Değerler bilinçli olarak
 * küçük: bir efsun, taş yuvasındaki T4 taşın yerini tutmaz. T10 her zaman o
 * stat için ulaşılabilir en yüksek efsun değeridir.
 */
export const ENCHANT_POOL = {
  attack: { min: 2, max: 11 },
  hp: { min: 8, max: 46 },
  armor: { min: 2, max: 9 },
  crit: { min: 0.4, max: 2.6, decimal: true },
  speed: { min: 0.5, max: 3.2, decimal: true },
  moveSpeed: { min: 0.4, max: 2.6, decimal: true },
  manaRegen: { min: 0.15, max: 0.8, decimal: true, effect: true },
  lifesteal: { min: 0.4, max: 2.4, decimal: true, effect: true },
  healPower: { min: 1.5, max: 8, decimal: true, effect: true },
};

/** Efsunun ne yaptığını tek cümlede anlatan arayüz metinleri. */
export const ENCHANT_DESC = {
  attack: 'Vuruşlarının temel hasarını yükseltir.',
  hp: 'Maksimum canını artırır; uzun savaşlarda hayatta kalırsın.',
  armor: 'Gelen fiziksel hasarı azaltır.',
  crit: 'Kritik vuruş şansını yükseltir.',
  speed: 'Saldırıların arasındaki süreyi kısaltır.',
  moveSpeed: 'Dünyada daha hızlı yürürsün.',
  manaRegen: 'Saniyede ek mana yeniler.',
  lifesteal: 'Verdiğin hasarın bir kısmı can olarak döner.',
  healPower: 'Şifa yeteneklerinin etkisini artırır.',
};

// T1 en sık; T10 yalnızca ~%0,8. Kademe zarla belirlenir, değer kademeden türer.
const ENCHANT_TIER_WEIGHTS = [32, 24, 17, 12, 8, 5, 3.2, 2, 1.2, 0.8];

/** Kademe zarının olasılıkları (%); arayüz tabloları buradan beslenir. */
export function enchantTierOdds() {
  const total = ENCHANT_TIER_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
  return ENCHANT_TIER_WEIGHTS.map((weight, index) => ({
    tier: index + 1,
    pct: Math.round((weight / total) * 1000) / 10,
    color: enchantTierColor(index + 1),
  }));
}
const ENCHANT_TIER_COLORS = [
  '#8fa6ba', '#9aa7b8', '#7dd3fc', '#38bdf8', '#4ade80',
  '#a3e635', '#facc15', '#fb923c', '#f87171', '#e879f9',
];

export function rollEnchantTier() {
  return weightedPick(ENCHANT_TIER_WEIGHTS.map((weight, index) => ({ value: index + 1, weight })));
}

/** Kademe (T1–T10) ve eşya seviyesinden nihai efsun değeri. */
export function enchantValue(stat, tier, level = 1) {
  const def = ENCHANT_POOL[stat];
  if (!def) return 0;
  const clampedTier = Math.max(1, Math.min(ENCHANT_TIER_COUNT, Math.round(tier)));
  const step = (clampedTier - 1) / (ENCHANT_TIER_COUNT - 1);
  const base = def.min + (def.max - def.min) * step;
  return roundStat(stat, base * (1 + 0.04 * Math.max(0, (Number(level) || 1) - 1)));
}

/** Bir stat için T10 tavanı: efsunun ulaşabileceği en yüksek değer. */
export function enchantMaxValue(stat, level = 1) {
  return enchantValue(stat, ENCHANT_TIER_COUNT, level);
}

export function enchantTierColor(tier) {
  return ENCHANT_TIER_COLORS[Math.max(0, Math.min(ENCHANT_TIER_COUNT - 1, (tier || 1) - 1))];
}

export function rollEnchant(level = 1) {
  const stat = pick(Object.keys(ENCHANT_POOL));
  const tier = rollEnchantTier();
  return { id: uid('enc'), stat, tier, value: enchantValue(stat, tier, level), locked: false };
}

/** Eski kayıtlar ve dış veriler için efsun dizisini doğrular; en fazla 2 tutar. */
export function ensureEnchants(item) {
  if (!item) return [];
  if (!Array.isArray(item.enchants)) item.enchants = [];
  item.enchants = item.enchants
    .filter((entry) => entry && ENCHANT_POOL[entry.stat])
    .slice(0, ENCHANT_MAX)
    .map((entry) => {
      const tier = Math.max(1, Math.min(ENCHANT_TIER_COUNT, Math.round(Number(entry.tier) || 1)));
      const value = Number(entry.value) > 0
        ? Number(entry.value)
        : enchantValue(entry.stat, tier, item.level || 1);
      return {
        id: entry.id || uid('enc'),
        stat: entry.stat,
        tier,
        value: roundStat(entry.stat, value),
        locked: !!entry.locked,
      };
    });
  item.enchantCount = item.enchants.length;
  return item.enchants;
}

/** Efsunların stat ve etki katkısı; temel statlara karışmadan toplanır. */
export function enchantBonuses(item) {
  const stats = {};
  const effects = {};
  for (const entry of ensureEnchants(item)) {
    const def = ENCHANT_POOL[entry.stat];
    if (def?.effect) effects[entry.stat] = round1((effects[entry.stat] || 0) + entry.value);
    else stats[entry.stat] = roundStat(entry.stat, (stats[entry.stat] || 0) + entry.value);
  }
  return { stats, effects };
}

/** Arayüz/tooltip için etiketli efsun listesi. */
export function enchantList(item) {
  return ensureEnchants(item).map((entry) => ({
    ...entry,
    label: STAT_META[entry.stat]?.label || EFFECT_META[entry.stat]?.label || entry.stat,
    icon: STAT_META[entry.stat]?.icon || EFFECT_META[entry.stat]?.icon || '✨',
    // Temel statlarda `icon` bir SVG adıdır; etkilerde emoji. Arayüz ikisini ayırır.
    iconName: STAT_META[entry.stat]?.icon || null,
    suffix: STAT_META[entry.stat]?.suffix ?? EFFECT_META[entry.stat]?.suffix ?? '',
    color: enchantTierColor(entry.tier),
    desc: ENCHANT_DESC[entry.stat] || '',
    max: enchantMaxValue(entry.stat, item.level || 1),
  }));
}

export function addEnchant(item) {
  const list = ensureEnchants(item);
  if (!item || list.length >= ENCHANT_MAX) return null;
  const enchant = rollEnchant(item.level || 1);
  list.push(enchant);
  item.enchantCount = list.length;
  item.value = computeItemValue(item);
  return enchant;
}

export function roundStat(stat, value) {
  return DECIMAL_STATS.has(stat) ? round1(value) : Math.round(value);
}

export function rollRarity(level = 1, bias = 0) {
  const entries = RARITY_ORDER.map((id, index) => {
    const base = RARITIES[id].weight;
    const weight = index === 0
      ? base / (1 + bias * 0.35)
      : base * (1 + bias * 0.42 * index);
    return { value: id, weight };
  });
  return weightedPick(entries);
}

// Eşya simgeleri: emoji yerine net, tek renkli SVG adları.
const ICON_BY_KEY = {
  sword: 'sword', axe: 'axe', bow: 'bow', crossbow: 'crossbow',
  staff: 'staff', orb: 'orb', mace: 'mace', relic: 'relic',
  armor: 'armor', helm: 'helm', gloves: 'gloves', boots: 'boots', belt: 'belt',
  ring: 'ring', amulet: 'amulet',
};

export function itemIconName(item) {
  if (!item) return 'bag';
  if (item.unique) return 'sparkle';
  if (item.slot === 'weapon') return ICON_BY_KEY[item.kind] || 'sword';
  return ICON_BY_KEY[item.slot] || 'bag';
}

export function iconFor(item) {
  if (!item) return 'bag';
  return itemIconName(item);
}

export function itemBase(item) {
  return ITEM_BASES.find((entry) => entry.id === item.baseId) || null;
}

export function getItemStats(item) {
  if (!item || !item.stats) return {};
  const multiplier = (1 + 0.06 * (item.upgrade || 0)) * (item.evolved ? 1.35 : 1);
  const result = {};
  for (const [stat, value] of Object.entries(item.stats)) {
    result[stat] = roundStat(stat, value * multiplier);
  }
  // Yuvalardaki taşlar düz bonus verir; kalite çarpanından etkilenmez.
  const gems = gemBonuses(item).stats;
  for (const [stat, value] of Object.entries(gems)) {
    result[stat] = roundStat(stat, (result[stat] || 0) + value);
  }
  // Efsunlar da düz bonus verir ve ayrı listede tutulur.
  const enchants = enchantBonuses(item).stats;
  for (const [stat, value] of Object.entries(enchants)) {
    result[stat] = roundStat(stat, (result[stat] || 0) + value);
  }
  return result;
}

export function tierForLevel(level = 1) {
  let tier = 0;
  for (let i = 0; i < TIER_LEVELS.length; i += 1) {
    if (level >= TIER_LEVELS[i]) tier = i;
  }
  return tier;
}

export function generateItem({
  level = 1,
  rarity = null,
  slot = null,
  cls = null,
  rarityBias = 0,
  baseId = null,
} = {}) {
  let candidates = ITEM_BASES.slice();
  if (baseId) {
    const forced = ITEM_BASES.find((entry) => entry.id === baseId);
    if (forced) candidates = [forced];
  }
  if (slot) candidates = candidates.filter((entry) => entry.slot === slot);
  if (cls) candidates = candidates.filter((entry) => itemUsableBy(entry, cls));
  candidates = candidates.filter((entry) => entry.minLevel <= Math.max(1, level));
  if (candidates.length) {
    // Yalnızca son iki basamak düşer: seviye ilerledikçe eski eşyalar geride kalır.
    const maxTier = Math.max(...candidates.map((entry) => entry.tier));
    const recent = candidates.filter((entry) => entry.tier >= maxTier - 1);
    if (recent.length) candidates = recent;
  }
  if (!candidates.length) candidates = ITEM_BASES.filter((entry) => entry.minLevel <= 1);

  const base = pick(candidates);
  const rarityId = rarity || rollRarity(level, rarityBias);
  const rarityDef = RARITIES[rarityId];
  const levelScale = 1 + 0.055 * Math.max(0, level - 1);
  const stats = {};

  for (const [stat, raw] of Object.entries(base.stats)) {
    const value = raw * levelScale * rarityDef.statMult;
    stats[stat] = Math.max(0, roundStat(stat, value));
  }

  const effects = {};
  const affixCount = rarityDef.affixes;
  const available = AFFIXES.slice();
  for (let i = 0; i < affixCount && available.length > 0; i += 1) {
    const index = Math.floor(Math.random() * available.length);
    const affix = available.splice(index, 1)[0];
    const value = rand(affix.min, affix.max) * (1 + 0.05 * Math.max(0, level - 1)) * rarityDef.affixMult;
    if (affix.effectOnly) {
      effects[affix.stat] = round1((effects[affix.stat] || 0) + value);
    } else {
      stats[affix.stat] = roundStat(affix.stat, (stats[affix.stat] || 0) + value);
    }
  }

  const effectCount = rarityId === 'legendary' ? 2
    : rarityId === 'epic' ? (Math.random() < 0.6 ? 2 : 1)
      : rarityId === 'rare' ? (Math.random() < 0.55 ? 1 : 0) : 0;
  const effectKeys = Object.keys(EFFECT_POOL);
  for (let i = 0; i < effectCount && effectKeys.length > 0; i += 1) {
    const key = effectKeys.splice(Math.floor(Math.random() * effectKeys.length), 1)[0];
    const def = EFFECT_POOL[key];
    effects[key] = round1(rand(def.min, def.max) * (1 + 0.04 * Math.max(0, level - 1)));
  }

  const item = {
    id: uid('item'),
    baseId: base.id,
    name: base.name,
    slot: base.slot,
    kind: base.kind || base.armorType || base.id,
    armorType: base.armorType || null,
    classReq: base.classReq || null,
    icon: base.icon,
    rarity: rarityId,
    tier: base.tier,
    level: Math.max(1, Math.round(level)),
    stats,
    effects,
    affixCount,
    enchantCount: 0,
    upgrade: 0,
    evolved: false,
    sockets: new Array(socketCapacity({ rarity: rarityId })).fill(null),
  };
  item.value = computeItemValue(item);
  return item;
}

/** Easter egg / unvan ödülleri için elle yazılmış özel eşya. */
export function generateUnique({
  name, slot = 'amulet', rarity = 'legendary', level = 10, stats = {}, effects = {}, icon = '✦', kind = null,
}) {
  const base = { slot, armorType: slot === 'ring' || slot === 'amulet' ? null : 'cloth' };
  const item = {
    id: uid('relic'),
    baseId: 'unique',
    name,
    unique: true,
    slot,
    kind: kind || base.armorType || slot,
    armorType: base.armorType,
    classReq: null,
    icon,
    rarity,
    tier: tierForLevel(level),
    level: Math.max(1, Math.round(level)),
    stats: { ...stats },
    effects: { ...effects },
    affixCount: 0,
    enchantCount: 0,
    upgrade: 0,
    evolved: false,
    sockets: new Array(socketCapacity({ rarity })).fill(null),
  };
  item.value = computeItemValue(item);
  return item;
}



const EVOLVE_EFFECTS = {
  weapon: { lifesteal: 10 },
  armor: { thorns: 10 },
  helm: { thorns: 8 },
  gloves: { lifesteal: 5 },
  boots: { moveSpeed: 8 },
  belt: { manaRegen: 2 },
  ring: { healPower: 10 },
  amulet: { healPower: 12 },
};

export function evolveItem(item) {
  if (!item || item.evolved) return false;
  item.evolved = true;
  item.effects = item.effects || {};
  const bonus = EVOLVE_EFFECTS[item.slot] || {};
  for (const [key, value] of Object.entries(bonus)) {
    item.effects[key] = round1((item.effects[key] || 0) + value);
  }
  item.value = computeItemValue(item);
  return true;
}

export function computeItemValue(item) {
  if (!item) return 0;
  const rarity = RARITIES[item.rarity] || RARITIES.common;
  const stats = getItemStats(item);
  let score = 18;
  for (const [stat, value] of Object.entries(stats)) {
    score += (STAT_WEIGHTS[stat] || 1) * value;
  }
  for (const [effect, value] of Object.entries(item.effects || {})) {
    score += (EFFECT_META[effect] ? (STAT_WEIGHTS[effect] || 6) : 4) * value;
  }
  for (const [effect, value] of Object.entries(enchantBonuses(item).effects)) {
    score += (EFFECT_META[effect] ? (STAT_WEIGHTS[effect] || 6) : 4) * value;
  }
  // Yükseltme değeri maliyetle birlikte büyür: +10 eşya, altınını geri verir.
  const upgradeMult = 1 + 0.09 * (item.upgrade || 0);
  return Math.max(12, Math.round(score * rarity.valueMult * (1 + 0.1 * (item.level || 1)) * upgradeMult * (item.evolved ? 1.55 : 1)));
}

export function suggestedPrice(item) {
  return Math.max(10, Math.round((computeItemValue(item) * 1.2) / 5) * 5);
}

export function itemStatsList(item) {
  const result = [];
  const stats = getItemStats(item);
  for (const stat of ['attack', 'hp', 'armor', 'crit', 'speed', 'moveSpeed']) {
    const value = stats[stat];
    if (value) {
      result.push({
        stat,
        value,
        label: STAT_META[stat].label,
        suffix: STAT_META[stat].suffix,
      });
    }
  }
  return result;
}

export function itemEffectsList(item) {
  const merged = { ...(item.effects || {}) };
  for (const [key, value] of Object.entries(enchantBonuses(item).effects)) {
    merged[key] = round1((merged[key] || 0) + value);
  }
  return Object.entries(merged)
    .filter(([, value]) => value)
    .map(([key, value]) => ({
      key,
      value: round1(value),
      ...(EFFECT_META[key] || { label: key, icon: '✨', suffix: '', desc: '' }),
    }));
}

export function itemStatsLine(item) {
  const parts = itemStatsList(item)
    .map((entry) => `${STAT_META[entry.stat].short} ${entry.value}${entry.suffix}`);
  for (const effect of itemEffectsList(item)) {
    parts.push(`${effect.icon} ${effect.value}${effect.suffix}`);
  }
  return parts.join('  ');
}

export function slotLabel(item) {
  return SLOT_LABELS[item.slot] || item.slot;
}

export function itemRequirement(item) {
  if (!item) return null;
  if (item.slot === 'weapon' && item.classReq) return item.classReq;
  if (item.armorType) return ARMOR_CLASS[item.armorType];
  return null;
}

export function itemUsableBy(item, cls) {
  if (!item || !cls) return true;
  if (item.slot === 'weapon') return !item.classReq || item.classReq === cls;
  if (item.slot === 'ring' || item.slot === 'amulet') return true;
  if (item.armorType === 'cloth') return cls === 'mage' || cls === 'healer';
  if (item.armorType) return ARMOR_CLASS[item.armorType] === cls;
  return true;
}

export function requirementLabel(item) {
  if (!item) return '';
  if (item.slot === 'weapon' && item.classReq) return CLASSES[item.classReq]?.name || '';
  if (item.armorType === 'cloth') return 'Büyücü / Şifacı';
  const cls = ARMOR_CLASS[item.armorType];
  return cls ? CLASSES[cls]?.name || '' : '';
}

export function itemTitle(item) {
  if (!item) return '';
  const upgrade = item.upgrade ? ` +${item.upgrade}` : '';
  return `${item.name}${upgrade}${item.evolved ? ' ✦' : ''}`;
}

export function ensureItemSockets(item) {
  return ensureSockets(item);
}

export function itemSockets(item) {
  return ensureSockets(item);
}

export function itemTotalStatCount(item) {
  return Object.keys(item.stats || {}).length + Object.keys(item.effects || {}).length;
}
