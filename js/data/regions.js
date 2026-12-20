import { MAP } from '../config.js';

/**
 * Dünya düzeni (4600×3400):
 *
 *  [Orman 1-7]──Kök Kapısı──[Harabeler 7-14]──Kırık Mühür──[Kül Ovaları 14-24]──Kül Kapısı──[Donmuş Yarık 24-38]
 *        │                        │                                                       │
 *     Kasaba (güvenli)         Kript (zindan)                                      Kadim Kapı → Kadim Alan (günlük etkinlik)
 */
export const ZONES = {
  town: {
    id: 'town', name: 'Güvenli Kasaba', order: 0, safe: true,
    x: 300, y: 560, w: 760, h: 680,
    ground: '#2a3b4a', detail: '#324758',
    label: 'GÜVENLİ KASABA', sub: 'Merkez · Pazar · Dinlenme',
    levelRange: [1, 1], danger: 0, regen: 2.6,
    desc: 'Bütün yolların kesiştiği güvenli liman. Burada canavarlar seni takip etmez ve yenilenme hızlıdır.',
  },
  forest: {
    id: 'forest', name: 'Fısıldayan Orman', order: 1,
    x: 1080, y: 100, w: 1080, h: 900,
    ground: '#1a2b21', detail: '#22382a',
    label: 'FISILDAYAN ORMAN', sub: 'Seviye 1-7 · Kurtlar, Goblins, Pusucular',
    levelRange: [1, 7], danger: 1, regen: 1,
    boss: 'treant', gate: 'gate_forest',
    desc: 'İlk av sahası. Sürüler hızlıdır, goblinler taş atar, kayıp avcıların günlükleri ağaç aralarında saklıdır.',
  },
  ruins: {
    id: 'ruins', name: 'Lanetli Harabeler', order: 2,
    x: 1080, y: 1060, w: 1080, h: 900,
    ground: '#241f2e', detail: '#2e2839',
    label: 'LANETLİ HARABELER', sub: 'Seviye 7-14 · İskeletler, Hayaletler, Golemler',
    levelRange: [7, 14], danger: 1.5, regen: 0.65,
    boss: 'guardian', gate: 'gate_ruins',
    desc: 'Ölülerin nöbet tuttuğu çökük şehir. Pusucu hayaletler görünmez yaklaşır, kültistler yaralı dostlarını iyileştirir.',
  },
  ash: {
    id: 'ash', name: 'Kül Ovaları', order: 3,
    x: 2220, y: 1060, w: 1180, h: 900,
    ground: '#2b211c', detail: '#3a2b22',
    label: 'KÜL OVALARI', sub: 'Seviye 14-24 · Kül Tazıları, Lav Büyücüleri',
    levelRange: [14, 24], danger: 2.15, regen: 0.42,
    boss: 'ashlord', gate: 'gate_ash',
    desc: 'Yanmış bir savaş alanı. Tazılar hızla hücum eder, lav büyücüleri ayaklarının altında alan yakar. Yenilenme zayıftır.',
  },
  frost: {
    id: 'frost', name: 'Donmuş Yarık', order: 4,
    x: 3420, y: 100, w: 1060, h: 1860,
    ground: '#1b2733', detail: '#243545',
    label: 'DONMUŞ YARIK', sub: 'Seviye 24-38 · Buz Kurtları, Dev Golemler',
    levelRange: [24, 38], danger: 3.1, regen: 0.26,
    boss: 'frostking', gate: 'gate_sanctum',
    desc: 'Dünyanın en derin yarığı. Her adım yıpratır; geri dönüş yolu iksir ve mana hesabı ister.',
  },
  sanctum: {
    id: 'sanctum', name: 'Kadim Alan', order: 5,
    x: 3300, y: 2050, w: 1000, h: 750,
    ground: '#20222e', detail: '#2b2d3c',
    label: 'KADİM ALAN', sub: 'Günlük Etkinlik · Kadim Arena',
    levelRange: [38, 60], danger: 3.6, regen: 0.35,
    boss: null, gate: null,
    desc: 'Donmuş Hükümdar mühürlediği alan. Günde bir kez Kadim Arena açılır.',
  },
  krypt: {
    id: 'krypt', name: 'Kript', order: 6, dungeon: true,
    x: 300, y: 2000, w: 720, h: 1200,
    ground: '#161a20', detail: '#1f252d',
    label: 'KRİPT', sub: 'Aşamalı Zindan · 3 Kat',
    levelRange: [1, 60], danger: 2.6, regen: 0.08,
    boss: null, gate: null,
    desc: 'Kasabanın altındaki mühürlü mezar. Dalga dalga uyanan ölüler ve kat bekçisi.',
  },
};

export const REGION_ORDER = ['town', 'forest', 'ruins', 'ash', 'frost', 'sanctum', 'krypt'];

export const TOWN = ZONES.town;
export const WORLD_BOUNDS = { w: MAP.w, h: MAP.h };

/** Geçitler: kilitliyken duvardır, bölge bossu yenilince açılır. */
export const GATES = [
  {
    id: 'gate_forest', name: 'Kök Kapısı', region: 'forest', boss: 'treant',
    x: 1470, y: 995, w: 210, h: 70, axis: 'h',
    x2: null, seal: '#86efac',
    hint: 'Fısıldayan Orman\'ın sonundaki Koru Lordu Sylvanor\'u yen.',
  },
  {
    id: 'gate_ruins', name: 'Kırık Mühür', region: 'ruins', boss: 'guardian',
    x: 2112, y: 1380, w: 113, h: 200, axis: 'v',
    seal: '#c084fc',
    hint: 'Harabelerin doğusundaki Lanetli Muhafız\'ı yen.',
  },
  {
    id: 'gate_ash', name: 'Kül Kapısı', region: 'ash', boss: 'ashlord',
    x: 3340, y: 1380, w: 140, h: 200, axis: 'v',
    seal: '#fb923c',
    hint: 'Kül Ovaları\'nın doğusundaki Kül Lordu Ashkar\'ı yen.',
  },
  {
    id: 'gate_sanctum', name: 'Kadim Kapı', region: 'frost', boss: 'frostking',
    x: 3720, y: 1955, w: 200, h: 95, axis: 'h',
    seal: '#7dd3fc',
    hint: 'Donmuş Yarık\'ın derinliklerindeki Donmuş Hükümdar\'ı yen.',
  },
];

export const GATE_BY_ID = Object.fromEntries(GATES.map((gate) => [gate.id, gate]));

/** Bölge bossları. type = MONSTER_TYPES anahtarı. */
export const REGION_BOSSES = [
  {
    id: 'treant', type: 'treant', region: 'forest', level: 7,
    x: 1575, y: 905, gate: 'gate_forest',
    title: 'Koru Lordu Sylvanor', rewardGold: [180, 260], unlock: 'Harabeler yolu açıldı',
  },
  {
    id: 'guardian', type: 'guardian', region: 'ruins', level: 14,
    x: 2020, y: 1480, gate: 'gate_ruins',
    title: 'Lanetli Muhafız', rewardGold: [420, 620], unlock: 'Kül Ovaları yolu açıldı',
  },
  {
    id: 'ashlord', type: 'ashlord', region: 'ash', level: 24,
    x: 3180, y: 1480, gate: 'gate_ash',
    title: 'Kül Lordu Ashkar', rewardGold: [900, 1300], unlock: 'Donmuş Yarık yolu açıldı',
  },
  {
    id: 'frostking', type: 'frostking', region: 'frost', level: 38,
    x: 3820, y: 1810, gate: 'gate_sanctum',
    title: 'Donmuş Hükümdar Vharn', rewardGold: [1800, 2600], unlock: 'Kadim Alan açıldı',
  },
];

export const REGION_BOSS_BY_ID = Object.fromEntries(REGION_BOSSES.map((boss) => [boss.id, boss]));

export function regionAt(x, y) {
  for (const zone of Object.values(ZONES)) {
    if (zone.dungeon) continue;
    if (x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h) return zone.id;
  }
  return 'wilds';
}

export function regionOf(id) {
  return ZONES[id] || null;
}

export function isSafePoint(x, y) {
  return regionAt(x, y) === 'town';
}

export function regionLevelLabel(zone) {
  if (!zone) return '';
  if (zone.safe) return 'Güvenli';
  return `Sv ${zone.levelRange[0]}-${zone.levelRange[1]}`;
}

export function dangerLabel(danger) {
  if (!danger) return 'Güvenli';
  if (danger < 1.2) return 'Düşük';
  if (danger < 1.8) return 'Orta';
  if (danger < 2.6) return 'Yüksek';
  return 'Ölümcül';
}
