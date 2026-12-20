/**
 * Aktif yetenek kataloğu.
 *
 * Her sınıfın 7 yeteneği vardır: ilk üçü ücretsiz başlar. Yetenekler 5 dereceye
 * kadar yükseltilir; hasar yüzdeleri dereceyle birlikte değişir ve 5. derecede
 * yetenek yeni bir ad + yeni bir mekanik kazanır (evrim etiketi yoktur).
 *
 * `dmg` derece başına ana hasar yüzdesidir (silah hasarına oranla).
 * `vals` derece başına ikincil değerlerdir; `desc` içindeki {anahtar} ile
 * arayüzde canlı olarak doldurulur.
 */
export const MAX_RANK = 5;

export const ACTIVE_SKILLS = [
  // ---------------- Savaşçı ----------------
  {
    id: 'heavy_strike', cls: 'warrior', name: 'Ağır Darbe', icon: '💥', iconName: 'sword',
    color: '#fdba74', cd: 6, mana: 12, level: 1, cost: 0, default: true, role: 'Tek hedef',
    dmg: [240, 268, 300, 336, 376], vals: { stun: [0.6, 0.65, 0.7, 0.8, 1.2] },
    desc: 'Hedefe %{dmg} silah hasarı indirir ve {stun} sn sersemletir.',
    final: {
      name: 'Kırıcı Darbe',
      note: 'Çevresindeki düşmanlar hasarın %50 kadarını alır.',
    },
  },
  {
    id: 'whirlwind', cls: 'warrior', name: 'Dönen Kılıç', icon: '🌀', iconName: 'storm',
    color: '#fca5a5', cd: 9, mana: 18, level: 1, cost: 0, default: true, role: 'Alan',
    dmg: [135, 150, 167, 186, 207], vals: { radius: [155, 160, 170, 180, 190] },
    desc: 'Çevrendeki tüm yaratıklara %{dmg} hasar verir.',
    final: {
      name: 'Kasırga',
      note: 'İki tur döner: ikinci tur %70 hasar verir ve alan 210 birime çıkar.',
    },
  },
  {
    id: 'warcry', cls: 'warrior', name: 'Savaş Narası', icon: '🔥', iconName: 'flame',
    color: '#fb923c', cd: 24, mana: 20, level: 1, cost: 0, default: true, role: 'Güçlendirme',
    vals: { heal: [22, 24, 26, 28, 35], atk: [35, 38, 41, 44, 50], armor: [20, 22, 24, 26, 35] },
    desc: 'Canının %{heal} kadarını yeniler; 8 sn saldırı +%{atk}, zırh +{armor}.',
    final: {
      name: 'Savaş Marşı',
      note: 'Nara olumsuz etkileri temizler.',
    },
  },
  {
    id: 'ground_slam', cls: 'warrior', name: 'Yer Yarma', icon: '🌋', iconName: 'storm',
    color: '#f97316', cd: 12, mana: 22, level: 5, cost: 1, role: 'Hat',
    dmg: [170, 190, 212, 236, 263], vals: { stun: [1, 1.05, 1.1, 1.2, 1.4] },
    desc: 'Baktığın yönde 300 birimlik yarık açar: alandaki düşmanlara %{dmg} hasar ve {stun} sn sersemletme.',
    final: {
      name: 'Yerküre Yarığı',
      note: 'Üç yarık açar.',
    },
  },
  {
    id: 'iron_will', cls: 'warrior', name: 'Kırılmaz İrade', icon: '🛡️', iconName: 'shield',
    color: '#93c5fd', cd: 26, mana: 24, level: 10, cost: 1, role: 'Savunma',
    vals: { shield: [30, 33, 36, 40, 45], armor: [30, 33, 36, 40, 45] },
    desc: '10 sn boyunca canının %{shield} kadar kalkan, +{armor} zırh verir ve olumsuz etkileri temizler.',
    final: {
      name: 'Demir Kale',
      note: '10 sn gelen hasarın %10 kadarını yansıtır.',
    },
  },
  {
    id: 'blood_frenzy', cls: 'warrior', name: 'Kan Çılgınlığı', icon: '🩸', iconName: 'heart',
    color: '#dc2626', cd: 30, mana: 26, level: 16, cost: 2, role: 'Güçlendirme',
    vals: { atk: [45, 49, 53, 57, 60], leech: [8, 9, 10, 11, 12] },
    desc: '12 sn saldırı +%{atk} ve can emme +%{leech}. Kanla beslenen bir öfke.',
    final: {
      name: 'Kan Fırtınası',
      note: 'Çevredeki düşmanlara %150 hasar verir.',
    },
  },
  {
    id: 'titan_leap', cls: 'warrior', name: 'Titan Sıçrayışı', icon: '🦶', iconName: 'move',
    color: '#fbbf24', cd: 20, mana: 28, level: 24, cost: 2, role: 'Hareket',
    dmg: [200, 220, 242, 266, 293], vals: { stun: [0.8, 0.85, 0.9, 1, 1.2] },
    desc: 'Hedefe doğru atlar; indiği yerde %{dmg} hasar ve {stun} sn sersemletme.',
    final: {
      name: 'Gök Gürültüsü',
      note: 'İniş alanı 210 birim; artçı bir sarsıntı daha yaratır.',
    },
  },

  // ---------------- Okçu ----------------
  {
    id: 'poison_arrow', cls: 'ranger', name: 'Zehirli Ok', icon: '☠️', iconName: 'skull',
    color: '#a3e635', cd: 5, mana: 10, level: 1, cost: 0, default: true, role: 'Tek hedef',
    dmg: [150, 165, 182, 200, 220], vals: { dot: [32, 35, 38, 42, 46] },
    desc: 'Hedefe %{dmg} hasar verir, 5 sn boyunca saldırı gücünün %{dot} kadarını zehir olarak uygular.',
    final: {
      name: 'Veba Oku',
      note: 'Zehir hedefin çevresindeki düşmanlara da bulaşır.',
    },
  },
  {
    id: 'volley', cls: 'ranger', name: 'Çoklu Ok', icon: '🎯', iconName: 'crit',
    color: '#bbf7d0', cd: 8, mana: 16, level: 1, cost: 0, default: true, role: 'Alan',
    dmg: [160, 176, 194, 214, 236], vals: { splash: [90, 99, 109, 120, 132] },
    desc: 'Hedefe %{dmg}, çevresindeki yaratıklara %{splash} hasar verir.',
    final: {
      name: 'Ok Fırtınası',
      note: 'İkinci bir ok dalgası daha iner; her dalga tam hasar verir.',
    },
  },
  {
    id: 'windstep', cls: 'ranger', name: 'Rüzgar Adımı', icon: '💨', iconName: 'move',
    color: '#86efac', cd: 18, mana: 14, level: 1, cost: 0, default: true, role: 'Kaçış',
    vals: { speed: [40, 44, 48, 52, 55], crit: [25, 28, 31, 34, 35], duration: [6, 6, 6.5, 7, 8], evade: [3, 3, 3.5, 4, 4], evadePct: [25, 27, 29, 32, 35] },
    desc: '{duration} sn hız +%{speed}, kritik +{crit}; {evade} sn gelen hasar %{evadePct} azalır.',
    final: {
      name: 'Hayalet Adım',
      note: 'Gölge gibi kaybolursun.',
    },
  },
  {
    id: 'arrow_rain', cls: 'ranger', name: 'Ok Yağmuru', icon: '🏹', iconName: 'bow',
    color: '#bef264', cd: 14, mana: 24, level: 5, cost: 1, role: 'Alan',
    dmg: [45, 49, 54, 59, 65], vals: { count: [8, 8, 9, 10, 12] },
    desc: 'Hedef bölgeye 1.4 sn boyunca ok yağdırır: {count} ok, her biri %{dmg} hasar.',
    final: {
      name: 'Çelik Yağmur',
      note: 'Yağmur alanı 145 birime genişler.',
    },
  },
  {
    id: 'snare_trap', cls: 'ranger', name: 'Kapan', icon: '🪤', iconName: 'quest',
    color: '#84cc16', cd: 18, mana: 22, level: 10, cost: 1, role: 'Kontrol',
    vals: { dps: [20, 22, 24, 27, 30], slow: [8, 8.5, 9, 9.5, 10] },
    desc: 'Ayağına {slow} sn süren kapan kurar; içindeki düşmanlar yavaşlar ve saniyede %{dps} hasar alır.',
    final: {
      name: 'Avcı Tuzağı',
      note: 'Alan 130 birim; düşmanlar 1 sn köklenir ve kapan daha çok hasar verir.',
    },
  },
  {
    id: 'eagle_eye', cls: 'ranger', name: 'Kartal Gözü', icon: '👁️', iconName: 'crit',
    color: '#facc15', cd: 28, mana: 26, level: 16, cost: 2, role: 'Güçlendirme',
    vals: { crit: [35, 39, 43, 47, 50], dmg: [15, 17, 19, 21, 25], duration: [10, 10, 10.5, 11, 12] },
    desc: '{duration} sn kritik +%{crit} ve hasar +%{dmg}. Uzaktaki hedef bile kaçamaz.',
    final: {
      name: 'Şahin Bakışı',
      note: 'Gözünün gördüğü her yer menzilde.',
    },
  },
  {
    id: 'shadow_volley', cls: 'ranger', name: 'Gölge Salvo', icon: '🌫️', iconName: 'bow',
    color: '#818cf8', cd: 16, mana: 30, level: 24, cost: 2, role: 'Alan',
    dmg: [140, 155, 171, 188, 207], vals: { count: [5, 5, 6, 7, 8], mana: [6, 6, 7, 7, 8] },
    desc: 'Yakındaki {count} düşmana %{dmg} hasar; her isabet {mana} mana kazandırır.',
    final: {
      name: 'Gölge Süvari',
      note: 'Karanlık oklar tek salvoda bütün hedeflere gider.',
    },
  },

  // ---------------- Büyücü ----------------
  {
    id: 'fireball', cls: 'mage', name: 'Ateş Topu', icon: '🔥', iconName: 'flame',
    color: '#fb923c', cd: 5, mana: 16, level: 1, cost: 0, default: true, role: 'Tek hedef',
    dmg: [230, 255, 282, 312, 345], vals: { dot: [42, 46, 50, 55, 60] },
    desc: 'Hedefe %{dmg} hasar verir, 4 sn boyunca saldırı gücünün %{dot} kadarını yanma olarak uygular.',
    final: {
      name: 'Cehennem Çekirdeği',
      note: 'Patlama 120 yarıçapta düşmanlara %60 hasar verir.',
    },
  },
  {
    id: 'frost_nova', cls: 'mage', name: 'Buz Novası', icon: '❄️', iconName: 'storm',
    color: '#7dd3fc', cd: 10, mana: 24, level: 1, cost: 0, default: true, role: 'Alan',
    dmg: [120, 133, 147, 163, 180], vals: { slow: [4, 4.2, 4.4, 4.7, 5], radius: [180, 185, 190, 195, 220] },
    desc: 'Çevrendeki yaratıklara %{dmg} hasar verir ve {slow} sn yavaşlatır.',
    final: {
      name: 'Buz Çağı',
      note: 'Düşmanlar ayrıca 1.2 sn donar.',
    },
  },
  {
    id: 'arcane_lance', cls: 'mage', name: 'Arkan Mızrağı', icon: '🔮', iconName: 'sparkle',
    color: '#c084fc', cd: 9, mana: 22, level: 1, cost: 0, default: true, role: 'Delici',
    dmg: [300, 330, 363, 399, 439], vals: { behind: [120, 132, 145, 160, 176] },
    desc: 'Hedefi delip geçen arkan mızrağı: %{dmg} hasar; arkasındaki düşman %{behind} alır.',
    final: {
      name: 'Yıldız Mızrağı',
      note: 'Mızrak hattındaki bütün düşmanları deler.',
    },
  },
  {
    id: 'meteor', cls: 'mage', name: 'Meteor Yağmuru', icon: '☄️', iconName: 'flame',
    color: '#f97316', cd: 20, mana: 45, level: 5, cost: 2, role: 'Alan',
    dmg: [120, 133, 147, 163, 180], vals: { count: [6, 6, 7, 7, 9] },
    desc: 'Hedef bölgeye {count} meteor düşürür; her biri %{dmg} alan hasarı verir ve yanma uygular.',
    final: {
      name: 'Göktaşı Çağı',
      note: 'Meteorların düştüğü alan 140 birime genişler.',
    },
  },
  {
    id: 'chain_lightning', cls: 'mage', name: 'Zincir Şimşek', icon: '⚡', iconName: 'storm',
    color: '#60a5fa', cd: 12, mana: 30, level: 10, cost: 1, role: 'Zincir',
    dmg: [95, 105, 116, 128, 141], vals: { jumps: [4, 4, 5, 5, 6] },
    desc: '{jumps} düşmana sıçrayan şimşek; her sıçramada %{dmg} hasar verir.',
    final: {
      name: 'Fırtına Zinciri',
      note: 'Hasar sıçradıkça azalmaz.',
    },
  },
  {
    id: 'flame_wall', cls: 'mage', name: 'Alev Duvarı', icon: '🧱', iconName: 'flame',
    color: '#ef4444', cd: 22, mana: 38, level: 16, cost: 2, role: 'Alan',
    vals: { dps: [45, 50, 55, 61, 67], duration: [6, 6.2, 6.5, 6.8, 7] },
    desc: '{duration} sn yanan bir duvar: içindeki düşmanlar saniyede saldırı gücünün %{dps} kadarını alır.',
    final: {
      name: 'Cehennem Duvarı',
      note: 'Duvar 150 yarıçapı sarar ve içindeki düşmanları yavaşlatır.',
    },
  },
  {
    id: 'arcane_singularity', cls: 'mage', name: 'Arkana Tekilliği', icon: '🌀', iconName: 'orb',
    color: '#c084fc', cd: 28, mana: 50, level: 24, cost: 2, role: 'Kontrol',
    dmg: [180, 200, 222, 246, 273], vals: { pull: [185, 195, 205, 220, 260] },
    desc: 'Düşmanları merkeze çeken tekillik; %{dmg} hasar ve kısa sersemletme.',
    final: {
      name: 'Kara Delik',
      note: 'Çekim alanı 260 birim; sersemletme 2 sn sürer.',
    },
  },

  // ---------------- Şifacı ----------------
  {
    id: 'holy_bolt', cls: 'healer', name: 'Kutsal Işın', icon: '🌟', iconName: 'sparkle',
    color: '#5eead4', cd: 5, mana: 13, level: 1, cost: 0, default: true, role: 'Tek hedef',
    dmg: [200, 220, 242, 266, 293], vals: { heal: [4, 4.5, 5, 5.5, 8] },
    desc: 'Hedefe %{dmg} hasar verir, canının %{heal} kadarını yeniler.',
    final: {
      name: 'Kutsal Mızrak',
      note: 'Işın arkadaki düşmana %50 hasarla sıçrar.',
    },
  },
  {
    id: 'heal_touch', cls: 'healer', name: 'Şifa Dokunuşu', icon: '💚', iconName: 'heart',
    color: '#86efac', cd: 6, mana: 20, level: 1, cost: 0, default: true, role: 'Şifa',
    vals: { heal: [30, 33, 36, 40, 44], power: [65, 70, 76, 82, 89] },
    desc: 'En çok yaralı grup üyesini %{heal} + saldırı gücünün %{power} kadar iyileştirir.',
    final: {
      name: 'Yaşam Bağı',
      note: 'Etkisi tüm gruba yayılır; 6 sn yenilenme verir.',
    },
  },
  {
    id: 'sanctuary', cls: 'healer', name: 'Kutsal Alan', icon: '🌿', iconName: 'shield',
    color: '#2dd4bf', cd: 22, mana: 32, level: 1, cost: 0, default: true, role: 'Destek',
    vals: { heal: [16, 17.5, 19, 20.5, 22], armor: [25, 28, 31, 34, 40], duration: [8, 8.5, 9, 10, 12], radius: [210, 215, 220, 230, 240] },
    desc: 'Grubu %{heal} iyileştirir, {duration} sn +{armor} zırh verir ve olumsuz etkileri temizler.',
    final: {
      name: 'Kutsal Kubbe',
      note: 'Kubbe 240 yarıçapı sarar.',
    },
  },
  {
    id: 'holy_nova', cls: 'healer', name: 'Kutsal Patlama', icon: '✨', iconName: 'sparkle',
    color: '#fef08a', cd: 10, mana: 26, level: 5, cost: 1, role: 'Alan',
    dmg: [110, 121, 133, 146, 161], vals: { heal: [12, 13, 14, 15, 18] },
    desc: 'Çevredeki düşmanlara %{dmg} hasar; canının %{heal} kadarını geri alır.',
    final: {
      name: 'Kutsal Dalga',
      note: 'Alan 220 birime genişler.',
    },
  },
  {
    id: 'guardian_light', cls: 'healer', name: 'Koruyucu Işık', icon: '🕯️', iconName: 'shield',
    color: '#fde68a', cd: 20, mana: 28, level: 10, cost: 1, role: 'Savunma',
    vals: { shield: [35, 38, 42, 46, 50], regen: [2, 2.2, 2.5, 2.8, 3], duration: [8, 8.5, 9, 10, 12] },
    desc: '{duration} sn kalkan (canın %{shield}) ve saniyede %{regen} can yenileme.',
    final: {
      name: 'Kutsal Kalkan',
      note: 'Kalkan oluşurken yakındaki düşmanları sersemletir.',
    },
  },
  {
    id: 'divine_chain', cls: 'healer', name: 'İlahi Zincir', icon: '🔗', iconName: 'heart',
    color: '#5eead4', cd: 24, mana: 40, level: 16, cost: 2, role: 'Grup',
    vals: { heal: [25, 27, 30, 33, 35], armor: [20, 22, 24, 26, 30] },
    desc: 'Grup üyelerini %{heal} iyileştirir, 6 sn +{armor} zırh verir ve arındırır.',
    final: {
      name: 'İlahi Bağ',
      note: 'Bağ iki kat daha uzağa ulaşır.',
    },
  },
  {
    id: 'judgment', cls: 'healer', name: 'Kıyamet Işığı', icon: '⚖️', iconName: 'sparkle',
    color: '#fef3c7', cd: 30, mana: 55, level: 24, cost: 2, role: 'Alan',
    dmg: [260, 286, 315, 347, 382], vals: { heal: [15, 17, 19, 21, 25] },
    desc: 'Hedef bölgeye kutsal ışık sütunu: %{dmg} hasar; yakındaki müttefikleri %{heal} iyileştirir.',
    final: {
      name: 'Son Hüküm',
      note: 'Düşmanlar 0.8 sn sersemler.',
    },
  },
];

export const ACTIVE_BY_ID = Object.fromEntries(ACTIVE_SKILLS.map((skill) => [skill.id, skill]));

export const DEFAULT_LOADOUT = {
  warrior: ['heavy_strike', 'whirlwind', 'warcry', null, null, null, null, null, null],
  ranger: ['poison_arrow', 'volley', 'windstep', null, null, null, null, null, null],
  mage: ['fireball', 'frost_nova', 'arcane_lance', null, null, null, null, null, null],
  healer: ['holy_bolt', 'heal_touch', 'sanctuary', null, null, null, null, null, null],
};

export const LOADOUT_SIZE = 9;

export function activesFor(cls) {
  return ACTIVE_SKILLS.filter((skill) => skill.cls === cls);
}

export function activeSkill(id) {
  return ACTIVE_BY_ID[id] || null;
}

export function clampRank(rank) {
  return Math.max(1, Math.min(MAX_RANK, Math.floor(Number(rank) || 1)));
}

/** Bir derecenin adı: 5. derecede yetenek yeni adını alır. */
export function activeName(def, rank) {
  if (!def) return '';
  return clampRank(rank) >= MAX_RANK && def.final?.name ? def.final.name : def.name;
}

/** Dereceye ait ana hasar yüzdesi (yoksa 0). */
export function activeDamage(def, rank) {
  if (!def?.dmg) return 0;
  return def.dmg[clampRank(rank) - 1];
}

/** Dereceye ait ikincil değerler. */
export function activeValues(def, rank) {
  const out = {};
  if (!def) return out;
  const r = clampRank(rank) - 1;
  for (const [key, value] of Object.entries(def.vals || {})) {
    out[key] = Array.isArray(value) ? value[Math.min(r, value.length - 1)] : value;
  }
  if (def.dmg) out.dmg = def.dmg[r];
  return out;
}

/** Arayüzde gösterilecek, dereceye göre sayıları güncellenmiş açıklama. */
export function describeActive(def, rank) {
  if (!def) return '';
  const values = activeValues(def, rank);
  let text = String(def.desc || '').replace(/\{(\w+)\}/g, (match, key) => (
    values[key] !== undefined ? String(values[key]) : match
  ));
  if (clampRank(rank) >= MAX_RANK && def.final?.note) {
    text = `${text} ${def.final.note}`;
  }
  return text;
}

/** Derecedeki değerlerin 1. dereceye oranı (hasar çarpanı). */
export function rankPower(def, rank) {
  if (!def?.dmg) return 1;
  const base = def.dmg[0] || 1;
  return def.dmg[clampRank(rank) - 1] / base;
}
