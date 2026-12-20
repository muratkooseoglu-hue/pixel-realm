import { mulberry32 } from '../utils.js';
import { spotsFor } from '../data/hunt-spots.js';
import { regionsFor } from '../data/world-regions.js';
import { DISCOVERY_SITES, SITE_TYPES } from '../systems/exploration.js';

/**
 * Ayrı harita sahneleri.
 *
 * Her sahne kendi sınırlarına, zemin paletine, dekorlarına, çarpışma
 * engellerine, yaratık dağılımına ve portallarına sahiptir. Oyuncu yalnızca
 * içinde bulunduğu sahneyi ve açtığı portalları görür; başka haritaların
 * içeriği yüklenmez.
 */

const FOREST_TREES = [
  ['#2c4a35', '#365a41', '#406b4c'],
  ['#294334', '#345341', '#3d6249'],
  ['#31473a', '#3c5847', '#496a55'],
];

const FROST_TREES = ['#1e3a4c', '#274a5e', '#2f5a70'];

// Doğu fantezisi bitki örtüsü: kiraz (erguvan-pembe) ve bambu. Renkler
// bölgeye göre koyulaşır; aynı nesne türü her haritada aynı görünmez.
const BLOSSOM_TREES = [
  ['#4a2b34', '#7d4a5c', '#c98ba0', '#f2d3dc'],
  ['#43262c', '#6f4350', '#bb7f93', '#efcbd4'],
  ['#4d3038', '#875767', '#d3a0ae', '#f7dbe2'],
];
const BAMBOO = ['#43663f', '#6d9558', '#a4c47d'];
const BAMBOO_DARK = ['#2f4636', '#48624a', '#6d8a63'];

function seedOf(id) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeBuilder(id) {
  const rng = mulberry32(seedOf(id));
  const props = [];
  const occupied = [];

  const add = (prop, radius = 0) => {
    if (!prop) return null;
    prop.sortY = prop.sortY ?? prop.y;
    props.push(prop);
    if (radius > 0) occupied.push({ x: prop.x, y: prop.y, r: radius });
    return prop;
  };

  const free = (x, y, radius) => occupied.every((entry) => (
    (entry.x - x) ** 2 + (entry.y - y) ** 2 > (entry.r + radius) ** 2
  ));

  const scatter = (area, count, factory, options = {}) => {
    const { pad = 26, attempts = 26, roadCheck = null } = options;
    let placed = 0;
    for (let i = 0; i < count * attempts && placed < count; i += 1) {
      const x = area.x + rng() * area.w;
      const y = area.y + rng() * area.h;
      if (!free(x, y, pad)) continue;
      if (roadCheck && roadCheck(x, y)) continue;
      const prop = factory(x, y);
      if (!prop) continue;
      add(prop, pad);
      placed += 1;
    }
    return placed;
  };

  return { rng, props, add, scatter, free };
}

// ---------- Sahne inşaatları ----------

function buildTown() {
  const b = makeBuilder('town');
  const { rng } = b;

  // Geniş plaza: kuzeyde pazar, doğuda demirci, batıda iksirci,
  // güneybatıda zırh ve silah ustaları; yollar tek bakışta okunur.
  const roads = [
    // Ana cadde: batı mahallesinden doğudaki orman kapısına (1800, 720).
    { x: 300, y: 686, w: 1540, h: 72 },
    // Meydan: pazar kapısı ile kript yolu arasındaki geniş taş alan.
    { x: 620, y: 740, w: 560, h: 370 },
    // Kıyamet Kapısı'na inen güney taş yolu.
    { x: 1462, y: 1270, w: 76, h: 150 },
    // Pazar tezgâhının önü (kuzey girişi).
    { x: 846, y: 652, w: 76, h: 100 },
    // Kript kapısına inen taş yol (portal 900, 1390).
    { x: 862, y: 1100, w: 76, h: 305 },
    // Yol taşının önü: meydanın kuzeydoğusundaki taşa kısa bir geçiş.
    { x: 1084, y: 646, w: 72, h: 130 },
    // Demirci avlusu, iksirci ve zırh ustası önleri.
    { x: 1180, y: 740, w: 76, h: 170 },
    { x: 470, y: 740, w: 80, h: 120 },
    { x: 470, y: 1024, w: 210, h: 72 },
  ];
  // Dekor yerleşimi: hiçbir ağaç, çalı veya taş yol ağzını, portalı ve
  // meydanı kapatmaz. Böylece kasaba içinde gereksiz takılma olmaz.
  const onRoad = (x, y, pad = 24) => roads.some((road) => (
    x > road.x - pad && x < road.x + road.w + pad
    && y > road.y - pad && y < road.y + road.h + pad
  ));
  const nearPortal = (x, y, pad = 120) => [
    [1800, 720], [900, 1390], [1120, 650], [1500, 1370],
  ].some(([px, py]) => Math.hypot(x - px, y - py) < pad);
  const keepClear = (x, y, pad = 24) => !onRoad(x, y, pad) && !nearPortal(x, y);

  const buildings = [
    { x: 790, y: 560, w: 200, h: 90, type: 'stall', roof: '#7c3a2d', wall: '#9a6b45', label: 'Pazar' },
    { x: 420, y: 610, w: 165, h: 105, type: 'shop', roof: '#1f5f66', wall: '#2f7d84', label: 'İksirci' },
    { x: 1190, y: 610, w: 185, h: 108, type: 'smith', roof: '#3d3f47', wall: '#55575f', label: 'Demirci' },
    { x: 440, y: 1160, w: 180, h: 118, type: 'inn', roof: '#6b4b2e', wall: '#8a6338', label: 'Han' },
    { x: 560, y: 900, w: 170, h: 78, type: 'stall', roof: '#8a5a2b', wall: '#a97a4a', label: 'ZIRH USTASI' },
    { x: 1000, y: 900, w: 170, h: 78, type: 'stall', roof: '#4b5d8a', wall: '#6b7fa9', label: 'SİLAH USTASI' },
  ];

  for (const building of buildings) {
    b.add({
      type: 'building',
      buildingType: building.type,
      x: building.x,
      y: building.y,
      w: building.w,
      h: building.h,
      roof: building.roof,
      wall: building.wall,
      label: building.label,
      sortY: building.y + building.h,
      obstacle: { shape: 'rect', x: building.x + 4, y: building.y + 12, w: building.w - 8, h: building.h - 16 },
    }, 0);
  }

  b.add({ type: 'fountain', x: 900, y: 800, r: 34, sortY: 812, obstacle: { shape: 'circle', x: 900, y: 800, r: 34 } });
  b.add({ type: 'campfire', x: 1030, y: 1180, r: 12, sortY: 1186, obstacle: { shape: 'circle', x: 1030, y: 1180, r: 10 } });
  b.add({ type: 'anvil', x: 1270, y: 790, sortY: 796, obstacle: { shape: 'circle', x: 1270, y: 790, r: 13 } });
  b.add({ type: 'statue', x: 900, y: 980, sortY: 1006, obstacle: { shape: 'rect', x: 878, y: 956, w: 44, h: 34 } });

  const decor = [
    ['barrel', 760, 660], ['crate', 1010, 660], ['barrel', 430, 800], ['crate', 1450, 800],
    ['barrel', 1310, 900], ['crate', 1350, 860], ['torch', 770, 600], ['torch', 1010, 600],
    ['torch', 840, 1240], ['torch', 960, 1240], ['sign', 1060, 1000],
    ['signpost', 1580, 800, 'ORMAN →'], ['signpost', 960, 1320, 'KRİPT ↓'],
    ['signpost', 450, 980, '← ZIRH USTASI'], ['signpost', 1200, 1000, 'SİLAH USTASI →'],
    ['signpost', 1430, 1440, 'KIYAMET ARENASI →'],
  ];
  for (const [type, x, y, label] of decor) {
    b.add({
      type,
      x,
      y,
      sortY: y + 6,
      label,
      obstacle: type === 'barrel' || type === 'crate'
        ? { shape: 'circle', x, y, r: 9 }
        : null,
    });
  }

  // Doğu fantezisi yerleşimi: sokak fenerleri, kemerli kapı, çardak ve
  // sancaklar. Siluetler ve yerleşim bu projeye özgü; hazır bir haritadan
  // alınmadı, yalnızca kiremitli çatı/saçak dilinden esinlenildi.
  const lantern = (x, y) => b.add({
    type: 'stoneLantern', x, y, sortY: y,
    obstacle: { shape: 'circle', x, y, r: 7 },
  });
  // Fenerler yol kenarlarına dizilir; caddenin ortasında engel kalmaz.
  for (const [x, y] of [
    [360, 668], [600, 668], [1420, 668], [1540, 668], [1720, 668],
    [360, 778], [600, 778], [1330, 778], [1540, 778],
    [632, 1124], [1168, 1124], [840, 636], [960, 636],
  ]) lantern(x, y);

  const banner = (x, y, color) => b.add({
    type: 'banner', x, y, color, sortY: y,
    obstacle: { shape: 'circle', x, y, r: 5 },
  });
  banner(700, 1140, '#a83a44');
  banner(1100, 1140, '#2f5a83');
  banner(700, 610, '#a83a44');
  banner(1080, 610, '#2f5a83');

  b.add({
    type: 'pagoda', x: 1345, y: 1230, w: 168, sortY: 1230,
    tint: '#5c3a2e', roof: '#2c3f45', label: 'BELEDİYE KULESİ',
    obstacle: { shape: 'rect', x: 1261, y: 1168, w: 168, h: 60 },
  }, 0);
  b.add({
    type: 'gatehouse', x: 890, y: 500, w: 186, sortY: 500,
    color: '#6b3a30', roof: '#2d4048', label: 'PAZAR KAPISI',
  }, 0);

  // Kasabayı çevreleyen taş çit kaldırıldı: dar kapılarda ve sokak ağızlarında
  // sürekli takılmaya yol açıyordu. Sınırı artık seyrek ağaç kuşağı ve açık
  // çayır belirler; bütün mahalleler doğrudan meydana ve yollara bağlanır.

  // Kasaba dışı kırlar: seyrek ağaç ve çalı kuşağı. Ağaçlar yalnızca harita
  // kenarına serpilir; sokaklar, meydan ve portallar tamamen açık kalır.
  const treeFactory = (variant) => (x, y) => {
    const size = 20 + rng() * 16;
    return {
      type: 'tree',
      variant: variant || (rng() < 0.5 ? 'pine' : 'oak'),
      x, y, size,
      palette: FOREST_TREES[Math.floor(rng() * FOREST_TREES.length)],
      obstacle: { shape: 'circle', x, y: y - 4, r: 8 },
    };
  };
  b.scatter({ x: 40, y: 40, w: 1820, h: 430 }, 24, treeFactory(), {
    pad: 38, roadCheck: (x, y) => !keepClear(x, y, 40),
  });
  b.scatter({ x: 40, y: 560, w: 250, h: 760 }, 8, treeFactory(), {
    pad: 36, roadCheck: (x, y) => !keepClear(x, y, 34),
  });
  b.scatter({ x: 1460, y: 520, w: 380, h: 840 }, 8, treeFactory(), {
    pad: 38, roadCheck: (x, y) => !keepClear(x, y, 40),
  });
  b.scatter({ x: 40, y: 1440, w: 1820, h: 40 }, 18, (x, y) => ({
    type: 'bush', x, y, size: 9 + rng() * 8,
  }), { pad: 8 });
  // Çayır dokusu: engel olmayan çalı ve çiçekler kasabayı boş göstermez.
  b.scatter({ x: 40, y: 40, w: 1820, h: 1420 }, 26, (x, y) => ({
    type: 'bush', x, y, size: 8 + rng() * 8,
  }), { pad: 10, roadCheck: (x, y) => !keepClear(x, y, 16) });
  b.scatter({ x: 40, y: 40, w: 1820, h: 1420 }, 24, (x, y) => ({
    type: 'flower', x, y, size: 4 + rng() * 3,
    tint: ['#f472b6', '#fde047', '#c4b5fd', '#fca5a5'][Math.floor(rng() * 4)],
  }), { pad: 6, roadCheck: (x, y) => !keepClear(x, y, 10) });
  b.scatter({ x: 40, y: 40, w: 1820, h: 1420 }, 10, (x, y) => ({
    type: 'rock', x, y, size: 9 + rng() * 7,
    obstacle: { shape: 'circle', x, y: y - 2, r: 7 },
  }), { pad: 22, roadCheck: (x, y) => !keepClear(x, y, 26) });
  // Kiraz ağaçları ve bambu kümeleri: az sayıda, yalnızca kuytu köşelerde.
  b.scatter({ x: 40, y: 40, w: 1820, h: 430 }, 8, (x, y) => ({
    type: 'blossomTree', x, y, size: 22 + rng() * 12,
    palette: BLOSSOM_TREES[Math.floor(rng() * BLOSSOM_TREES.length)],
  }), { pad: 36, roadCheck: (x, y) => !keepClear(x, y, 36) });
  for (const [area, count] of [
    [{ x: 60, y: 600, w: 220, h: 680 }, 3],
    [{ x: 1500, y: 560, w: 320, h: 760 }, 3],
  ]) {
    b.scatter(area, count, (x, y) => ({
      type: 'bamboo', x, y, size: 44 + rng() * 16, palette: BAMBOO,
      obstacle: { shape: 'circle', x, y, r: 6 },
    }), { pad: 32, roadCheck: (x, y) => !keepClear(x, y, 30) });
  }

  return {
    roads,
    props: b.props,
    npcs: [
      { id: 'market', name: 'Pazarcı Hakan', title: 'Pazar Yeri', role: 'market',         x: 900, y: 650, icon: '🏪', color: '#fbbf24', prompt: 'Pazarı açmak için tıkla' },
      { id: 'potion', name: 'İksirci Leyla', title: 'İksir Dükkânı', role: 'potion', x: 505, y: 770, icon: '⚗', color: '#f0abfc', prompt: 'İksir almak için tıkla' },
      { id: 'rest', name: 'Dinlenme Ateşi', title: 'Güvenli Alan', role: 'rest', x: 1030, y: 1180, icon: '🔥', color: '#fb923c', prompt: 'Yakınında dur, canın hızla yenilenir' },
      { id: 'forge', name: 'Demirci Oğuz', title: 'Demirci Atölyesi', role: 'forge', x: 1270, y: 770, icon: '⚒', color: '#f59e0b', prompt: 'Eşya geliştirmek için tıkla' },
      { id: 'journal', name: 'Bilge Ada', title: 'Keşif Günlüğü', role: 'journal', x: 650, y: 820, icon: '📖', color: '#7dd3fc', prompt: 'Keşif günlüğünü açmak için tıkla' },
      { id: 'junk', name: 'Eskici Vasil', title: 'Hurda Tezgâhı', role: 'junk', x: 1340, y: 980, icon: '🧺', color: '#d6a76a', prompt: 'Çöp eşyaları satmak için tıkla' },
      { id: 'bless', name: 'Kutsama Taşı', title: 'Kalıcı Güç', role: 'bless', x: 900, y: 1030, icon: '✦', color: '#fde047', prompt: 'Altınını kalıcı kutsamaya çevir' },
      { id: 'armorer', name: 'Zırh Ustası Bekir', title: 'Zırh Ustası', role: 'armor', x: 645, y: 1040, icon: '🛡', color: '#d6a76a', prompt: 'Zırh satın al' },
      { id: 'weaponsmith', name: 'Silah Ustası Demir', title: 'Silah Ustası', role: 'weapon', x: 1085, y: 1040, icon: '⚔', color: '#93c5fd', prompt: 'Silah satın al' },
    ],
    portals: [
      {
        id: 'p_forest', kind: 'portal', name: 'Orman Kapısı', icon: '🌲', color: '#86efac',
        x: 1800, y: 720, radius: 40, target: { scene: 'forest', x: 140, y: 760 },
        prompt: 'Fısıldayan Orman\'a geç',
      },
      {
        id: 'p_krypt', kind: 'dungeon', dungeon: 'krypt', name: 'Kript Kapısı', icon: '🕳', color: '#a78bfa',
        x: 900, y: 1390, radius: 40,
        prompt: 'Aşamalı zindana girmek için tıkla (3 kat)',
      },
      {
        id: 'w_town', kind: 'waystone', name: 'Kasaba Yol Taşı', icon: '✦', color: '#7dd3fc',
        x: 1120, y: 650, radius: 34,
        prompt: 'Yol taşını etkinleştir (T ile seyahat)',
      },
      {
        id: 'p_bossarena', kind: 'portal', name: 'Kıyamet Kapısı', icon: '☠', color: '#f97316',
        x: 1500, y: 1370, radius: 42, event: 'worldboss',
        target: { scene: 'bossarena', x: 800, y: 1100 },
        prompt: 'Kıyamet Arenası\'na geç (dünya bossu)',
      },
    ],
    waystone: { id: 'town', name: 'Kasaba', x: 1120, y: 650 },
  };
}

function buildForest() {
  const b = makeBuilder('forest');
  const { rng } = b;
  const roads = [
    { x: 90, y: 720, w: 620, h: 62 },
    { x: 660, y: 420, w: 58, h: 380 },
    { x: 660, y: 420, w: 760, h: 58 },
    { x: 1360, y: 420, w: 58, h: 320 },
    { x: 1360, y: 700, w: 520, h: 58 },
    { x: 940, y: 850, w: 58, h: 340 },
    { x: 940, y: 1130, w: 620, h: 56 },
    // Doğu seferi: haritanın sonundaki bekçiye ve geçide giden uzun patika.
    { x: 1500, y: 700, w: 58, h: 480 },
    { x: 1500, y: 1122, w: 5380, h: 60 },
  ];
  const onRoad = (x, y) => roads.some((r) => x > r.x - 34 && x < r.x + r.w + 34 && y > r.y - 34 && y < r.y + r.h + 34);

  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 190, (x, y) => {
    const size = 22 + rng() * 16;
    return {
      type: 'tree',
      variant: rng() < 0.5 ? 'pine' : 'oak',
      x, y, size,
      palette: FOREST_TREES[Math.floor(rng() * FOREST_TREES.length)],
      obstacle: { shape: 'circle', x, y: y - 4, r: 9 },
    };
  }, { pad: 30, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 70, (x, y) => ({
    type: 'bush', x, y, size: 9 + rng() * 9,
  }), { pad: 8, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 34, (x, y) => {
    const size = 12 + rng() * 14;
    return { type: 'rock', x, y, size, obstacle: { shape: 'circle', x, y, r: size * 0.7 } };
  }, { pad: 20, roadCheck: onRoad });

  // Bambu koruları ve kiraz ağaçları: ormanın doğu fantezisi dokusu.
  // Yoğunluk düşük tutulur ki patikalar ve av alanları okunaklı kalsın.
  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 34, (x, y) => ({
    type: 'bamboo', x, y, size: 52 + rng() * 22,
    palette: rng() < 0.5 ? BAMBOO : BAMBOO_DARK,
    obstacle: { shape: 'circle', x, y, r: 9 },
  }), { pad: 24, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 26, (x, y) => ({
    type: 'blossomTree', x, y, size: 24 + rng() * 14,
    palette: BLOSSOM_TREES[Math.floor(rng() * BLOSSOM_TREES.length)],
    obstacle: { shape: 'circle', x, y: y - 4, r: 8 },
  }), { pad: 28, roadCheck: onRoad });
  for (const [x, y] of [[726, 700], [1010, 470], [1420, 760], [1010, 1120], [1460, 1180]]) {
    b.add({ type: 'stoneLantern', x, y, sortY: y, obstacle: { shape: 'circle', x, y, r: 6 } });
  }

  // Koru Lordu meydanı ve orman açıklığı
  b.add({ type: 'ruinsFloor', x: 1520, y: 320, r: 210, tint: '#2c4a35' });
  b.add({ type: 'ruinsFloor', x: 900, y: 860, r: 170, tint: '#233a2a', sortY: 0 }, 170);
  b.add({ type: 'signpost', x: 1440, y: 1180, label: 'SON BEKÇİ →', sortY: 1180 });
  b.add({ type: 'signpost', x: 200, y: 800, label: '← KASABA', sortY: 800 });

  return {
    roads,
    props: b.props,
    npcs: [],
    portals: [
      {
        id: 'p_forest_town', kind: 'portal', name: 'Kasaba Yolu', icon: '🏘', color: '#fbbf24',
        x: 80, y: 760, radius: 38, target: { scene: 'town', x: 1380, y: 700 }, prompt: 'Kasabaya dön',
      },
      {
        id: 'p_forest_ruins', kind: 'portal', name: 'Kök Kapısı', icon: '🚪', color: '#86efac',
        x: 6880, y: 1152, radius: 40, target: { scene: 'ruins', x: 130, y: 780 },
        requires: { boss: 'treant', label: 'Haritanın sonundaki Koru Lordu Sylvanor\'u yen' },
        prompt: 'Harabelere geç',
      },
      {
        id: 'w_forest', kind: 'waystone', name: 'Orman Yol Taşı', icon: '✦', color: '#7dd3fc',
        x: 1000, y: 900, radius: 34, prompt: 'Yol taşını etkinleştir (T ile seyahat)',
      },
    ],
    waystone: { id: 'forest', name: 'Fısıldayan Orman', x: 1000, y: 900 },
  };
}

function buildRuins() {
  const b = makeBuilder('ruins');
  const { rng } = b;
  const roads = [
    { x: 90, y: 740, w: 520, h: 62 },
    { x: 560, y: 740, w: 62, h: 420 },
    { x: 560, y: 1130, w: 620, h: 58 },
    { x: 1120, y: 620, w: 58, h: 520 },
    { x: 1120, y: 620, w: 660, h: 58 },
    { x: 1740, y: 620, w: 58, h: 240 },
    { x: 1740, y: 800, w: 190, h: 58 },
    // Doğu seferi: son muhafızın alanına uzanan taş yol.
    { x: 1870, y: 832, w: 60, h: 470 },
    { x: 1870, y: 1280, w: 5210, h: 60 },
  ];
  const onRoad = (x, y) => roads.some((r) => x > r.x - 30 && x < r.x + r.w + 30 && y > r.y - 30 && y < r.y + r.h + 30);

  b.add({ type: 'ruinsFloor', x: 1060, y: 980, r: 260, sortY: 0 });
  b.add({ type: 'statue', x: 1060, y: 1000, sortY: 1034, obstacle: { shape: 'rect', x: 1036, y: 974, w: 48, h: 34 } });

  b.scatter({ x: 40, y: 40, w: 1920, h: 1520 }, 44, (x, y) => {
    const vertical = rng() < 0.5;
    const w = vertical ? 18 : 54 + Math.floor(rng() * 42);
    const h = vertical ? 54 + Math.floor(rng() * 42) : 18;
    return {
      type: 'ruinWall', x, y, w, h,
      color: ['#3a3448', '#453d55', '#2f2a3c'][Math.floor(rng() * 3)],
      sortY: y + h,
      obstacle: { shape: 'rect', x, y, w, h },
    };
  }, { pad: 34, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1920, h: 1520 }, 26, (x, y) => ({
    type: 'pillar', x, y, height: 34 + rng() * 22, obstacle: { shape: 'circle', x, y, r: 10 },
  }), { pad: 26, roadCheck: onRoad });
  // Mezarlık yalnızca güneybatıda, düzenli sıralar hâlinde bulunur.
  // Harabenin her yerine dağılmış tabut/mezar karmaşası kaldırıldı.
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const x = 1352 + col * 76 + (row % 2) * 14;
      const y = 1272 + row * 64;
      b.add({ type: 'tomb', x, y, obstacle: { shape: 'circle', x, y, r: 8 } }, 28);
    }
  }
  b.scatter({ x: 40, y: 40, w: 1920, h: 1520 }, 16, (x, y) => ({
    type: 'deadTree', x, y, size: 20 + rng() * 12,
  }), { pad: 20, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1920, h: 1520 }, 40, (x, y) => ({
    type: 'rubble', x, y, size: 5 + rng() * 8,
  }), { pad: 8, roadCheck: onRoad });
  b.add({ type: 'torch', x: 960, y: 1000, sortY: 1002 });
  b.add({ type: 'torch', x: 1160, y: 1000, sortY: 1002 });
  b.add({ type: 'signpost', x: 900, y: 1120, label: 'KÜL OVALARI →', sortY: 1120 });
  b.add({ type: 'signpost', x: 1800, y: 1360, label: 'SON MUHAFIZ →', sortY: 1360 });

  // Tapınak kalıntısı: kırık kemerli kapı ve taş fenerler.
  b.add({
    type: 'gatehouse', x: 1120, y: 1162, w: 176, sortY: 1162,
    color: '#4f3330', roof: '#2b2a38', label: 'LANETLİ KAPI',
  }, 0);
  for (const [x, y] of [[900, 980], [1220, 980], [900, 1260], [1220, 1260]]) {
    b.add({ type: 'stoneLantern', x, y, sortY: y, obstacle: { shape: 'circle', x, y, r: 6 } });
  }
  b.scatter({ x: 40, y: 40, w: 1920, h: 1520 }, 16, (x, y) => ({
    type: 'bamboo', x, y, size: 44 + rng() * 18, palette: BAMBOO_DARK,
    obstacle: { shape: 'circle', x, y, r: 8 },
  }), { pad: 24, roadCheck: onRoad });

  return {
    roads,
    props: b.props,
    npcs: [],
    portals: [
      {
        id: 'p_ruins_forest', kind: 'portal', name: 'Ormana Dönüş', icon: '🌲', color: '#86efac',
        x: 80, y: 760, radius: 38, target: { scene: 'forest', x: 6790, y: 1160 }, prompt: 'Ormana dön',
      },
      {
        id: 'p_ruins_ash', kind: 'portal', name: 'Kırık Mühür', icon: '🚪', color: '#c084fc',
        x: 7080, y: 1310, radius: 40, target: { scene: 'ash', x: 130, y: 760 },
        requires: { boss: 'guardian', label: 'Haritanın sonundaki Lanetli Muhafız\'ı yen' },
        prompt: 'Kül Ovaları\'na geç',
      },
      {
        id: 'w_ruins', kind: 'waystone', name: 'Harabe Yol Taşı', icon: '✦', color: '#7dd3fc',
        x: 980, y: 1320, radius: 34, prompt: 'Yol taşını etkinleştir (T ile seyahat)',
      },
    ],
    waystone: { id: 'ruins', name: 'Lanetli Harabeler', x: 980, y: 1320 },
  };
}

function buildAsh() {
  const b = makeBuilder('ash');
  const { rng } = b;
  const roads = [
    { x: 90, y: 700, w: 560, h: 62 },
    { x: 600, y: 700, w: 58, h: 460 },
    { x: 600, y: 1120, w: 700, h: 58 },
    { x: 1240, y: 500, w: 58, h: 680 },
    { x: 1240, y: 500, w: 560, h: 58 },
    { x: 1740, y: 500, w: 58, h: 320 },
    // Doğu seferi: Kül Lordu'nun meydanına giden yol.
    { x: 1740, y: 800, w: 58, h: 260 },
    { x: 1740, y: 1040, w: 5140, h: 58 },
  ];
  const onRoad = (x, y) => roads.some((r) => x > r.x - 30 && x < r.x + r.w + 30 && y > r.y - 30 && y < r.y + r.h + 30);

  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 70, (x, y) => ({
    type: 'deadTree', x, y, size: 22 + rng() * 14, tint: '#3b2a22',
  }), { pad: 22, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 40, (x, y) => {
    const size = 14 + rng() * 16;
    return {
      type: 'rock', x, y, size, tint: '#3a2c2a',
      obstacle: { shape: 'circle', x, y, r: size * 0.7 },
    };
  }, { pad: 22, roadCheck: onRoad });
  // Kemik yığınları nadir: kül ovalarında yalnızca birkaç eski savaş kalıntısı.
  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 6, (x, y) => ({
    type: 'bonePile', x, y, tint: '#cbbfa6',
  }), { pad: 10, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1920, h: 1420 }, 30, (x, y) => ({
    type: 'lavaCrack', x, y, size: 20 + rng() * 40, sortY: 0,
  }), { pad: 4, roadCheck: onRoad });
  // Yanmış düzlük: orta alanda düzenli bir krater sahası.
  b.add({ type: 'ruinsFloor', x: 940, y: 940, r: 200, tint: '#33231c', sortY: 0 }, 200);
  b.add({ type: 'brazier', x: 900, y: 800, color: '#fb923c', sortY: 800, obstacle: { shape: 'circle', x: 900, y: 800, r: 9 } });
  b.add({ type: 'brazier', x: 1480, y: 800, color: '#fb923c', sortY: 800, obstacle: { shape: 'circle', x: 1480, y: 800, r: 9 } });
  b.add({ type: 'signpost', x: 800, y: 1180, label: 'DONMUŞ YARIK →', sortY: 1180 });
  b.add({ type: 'signpost', x: 1700, y: 1120, label: 'KÜL LORDU →', sortY: 1120 });

  return {
    roads,
    props: b.props,
    npcs: [],
    portals: [
      {
        id: 'p_ash_ruins', kind: 'portal', name: 'Harabelere Dönüş', icon: '🏛', color: '#c084fc',
        x: 80, y: 740, radius: 38, target: { scene: 'ruins', x: 6990, y: 1320 }, prompt: 'Harabelere dön',
      },
      {
        id: 'p_ash_frost', kind: 'portal', name: 'Kül Kapısı', icon: '🚪', color: '#fb923c',
        x: 6880, y: 1068, radius: 40, target: { scene: 'frost', x: 130, y: 800 },
        requires: { boss: 'ashlord', label: 'Haritanın sonundaki Kül Lordu Ashkar\'ı yen' },
        prompt: 'Donmuş Yarık\'a geç',
      },
      {
        id: 'w_ash', kind: 'waystone', name: 'Kül Yol Taşı', icon: '✦', color: '#7dd3fc',
        x: 1040, y: 1240, radius: 34, prompt: 'Yol taşını etkinleştir (T ile seyahat)',
      },
    ],
    waystone: { id: 'ash', name: 'Kül Ovaları', x: 1040, y: 1240 },
  };
}

function buildFrost() {
  const b = makeBuilder('frost');
  const { rng } = b;
  const roads = [
    { x: 90, y: 770, w: 520, h: 62 },
    { x: 560, y: 560, w: 58, h: 280 },
    { x: 560, y: 560, w: 480, h: 58 },
    { x: 980, y: 560, w: 58, h: 420 },
    { x: 980, y: 940, w: 620, h: 58 },
    { x: 820, y: 940, w: 58, h: 480 },
    // Doğu seferi: Donmuş Hükümdar'ın buz meydanına giden yol.
    { x: 1540, y: 940, w: 58, h: 200 },
    { x: 1540, y: 1120, w: 5280, h: 58 },
  ];
  const onRoad = (x, y) => roads.some((r) => x > r.x - 30 && x < r.x + r.w + 30 && y > r.y - 30 && y < r.y + r.h + 30);

  b.scatter({ x: 40, y: 40, w: 1720, h: 1520 }, 96, (x, y) => {
    const size = 20 + rng() * 16;
    return {
      type: 'tree',
      variant: 'pine',
      x, y, size,
      palette: FROST_TREES,
      obstacle: { shape: 'circle', x, y: y - 4, r: 8 },
    };
  }, { pad: 26, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1720, h: 1520 }, 24, (x, y) => ({
    type: 'crystal', x, y, size: 14 + rng() * 16, obstacle: { shape: 'circle', x, y, r: 10 },
  }), { pad: 22, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1720, h: 1520 }, 22, (x, y) => {
    const size = 12 + rng() * 14;
    return {
      type: 'rock', x, y, size, tint: '#5b7286',
      obstacle: { shape: 'circle', x, y, r: size * 0.7 },
    };
  }, { pad: 20, roadCheck: onRoad });
  b.scatter({ x: 40, y: 40, w: 1720, h: 1520 }, 18, (x, y) => ({
    type: 'iceSpike', x, y, size: 10 + rng() * 12,
  }), { pad: 8, roadCheck: onRoad });
  // Donmuş göl: kuzeydoğuda tek parça, düzenli bir buz alanı.
  b.add({ type: 'ruinsFloor', x: 1290, y: 400, r: 220, tint: '#2b4a5e', sortY: 0 }, 220);
  b.add({ type: 'signpost', x: 700, y: 1400, label: 'KADİM ALAN ↓', sortY: 1400 });
  b.add({ type: 'signpost', x: 1480, y: 1200, label: 'DONMUŞ HÜKÜMDAR →', sortY: 1200 });
  b.add({ type: 'brazier', x: 1240, y: 1180, color: '#38bdf8', sortY: 1180, obstacle: { shape: 'circle', x: 1240, y: 1180, r: 9 } });

  return {
    roads,
    props: b.props,
    npcs: [],
    portals: [
      {
        id: 'p_frost_ash', kind: 'portal', name: 'Kül Ovalarına Dönüş', icon: '🔥', color: '#fb923c',
        x: 80, y: 800, radius: 38, target: { scene: 'ash', x: 6790, y: 1080 }, prompt: 'Kül Ovalarına dön',
      },
      {
        id: 'p_frost_sanctum', kind: 'portal', name: 'Kadim Kapı', icon: '🚪', color: '#7dd3fc',
        x: 6820, y: 1148, radius: 40, target: { scene: 'sanctum', x: 700, y: 980 },
        requires: { boss: 'frostking', label: 'Haritanın sonundaki Donmuş Hükümdar Vharn\'ı yen' },
        prompt: 'Kadim Alan\'a geç',
      },
      {
        id: 'w_frost', kind: 'waystone', name: 'Buz Yol Taşı', icon: '✦', color: '#7dd3fc',
        x: 900, y: 760, radius: 34, prompt: 'Yol taşını etkinleştir (T ile seyahat)',
      },
    ],
    waystone: { id: 'frost', name: 'Donmuş Yarık', x: 900, y: 760 },
  };
}

function buildSanctum() {
  const b = makeBuilder('sanctum');
  const { rng } = b;
  const roads = [
    { x: 660, y: 80, w: 80, h: 300 },
    { x: 660, y: 360, w: 80, h: 360 },
  ];
  b.add({ type: 'ruinsFloor', x: 700, y: 600, r: 380, sortY: 0, tint: '#2b2d3c' });
  b.scatter({ x: 60, y: 60, w: 1280, h: 980 }, 20, (x, y) => ({
    type: 'pillar', x, y, height: 50 + rng() * 30, tint: '#4c4560',
    obstacle: { shape: 'circle', x, y, r: 12 },
  }), { pad: 40 });
  b.scatter({ x: 60, y: 60, w: 1280, h: 980 }, 16, (x, y) => ({
    type: 'runeStone', x, y, tint: '#c084fc', obstacle: { shape: 'circle', x, y, r: 9 },
  }), { pad: 30 });
  b.scatter({ x: 60, y: 60, w: 1280, h: 980 }, 26, (x, y) => ({
    type: 'rubble', x, y, size: 5 + rng() * 8,
  }), { pad: 10 });
  for (const [x, y] of [[480, 420], [920, 420], [480, 780], [920, 780]]) {
    b.add({ type: 'brazier', x, y, color: '#c084fc', sortY: y, obstacle: { shape: 'circle', x, y, r: 9 } });
  }

  // Tapınak avlusu: kutsal kapı, kule ve taş fenerler.
  b.add({
    type: 'gatehouse', x: 700, y: 950, w: 200, sortY: 950,
    color: '#4a3a52', roof: '#2d2b3d', label: 'KADİM KAPI',
  }, 0);
  b.add({
    type: 'pagoda', x: 1040, y: 860, w: 140, sortY: 860,
    tint: '#4a3a52', roof: '#282636', label: 'KADİM KULE',
    obstacle: { shape: 'rect', x: 970, y: 802, w: 140, h: 56 },
  }, 0);
  for (const [x, y] of [[520, 420], [880, 420], [520, 780], [880, 780]]) {
    b.add({ type: 'stoneLantern', x, y, sortY: y, obstacle: { shape: 'circle', x, y, r: 6 } });
  }

  return {
    roads,
    props: b.props,
    npcs: [],
    portals: [
      {
        id: 'p_sanctum_frost', kind: 'portal', name: 'Donmuş Yarık', icon: '❄', color: '#7dd3fc',
        x: 700, y: 70, radius: 38, target: { scene: 'frost', x: 6730, y: 1160 }, prompt: 'Donmuş Yarık\'a dön',
      },
      {
        id: 'p_sanctum_arena', kind: 'dungeon', dungeon: 'arena', name: 'Kadim Arena', icon: '⚔', color: '#fbbf24',
        x: 700, y: 600, radius: 46, prompt: 'Günde bir kez açılan etkinliğe gir',
      },
      {
        id: 'w_sanctum', kind: 'waystone', name: 'Kadim Yol Taşı', icon: '✦', color: '#7dd3fc',
        x: 560, y: 900, radius: 34, prompt: 'Yol taşını etkinleştir (T ile seyahat)',
      },
    ],
    waystone: { id: 'sanctum', name: 'Kadim Alan', x: 560, y: 900 },
  };
}

function buildLair() {
  const layout = lairLayout || { seed: 1, packs: [{ x: 600, y: 430 }], theme: {} };
  const theme = layout.theme || {};
  const rng = mulberry32((layout.seed >>> 0) || 1);
  const W = 1200;
  const H = 900;
  const props = [];
  const floor = theme.floor || '#24241c';
  const rock = theme.rock || '#4a4b42';
  const accent = theme.accent || '#c8b48a';
  const packs = layout.packs || [];

  props.push({ type: 'ruinsFloor', x: 600, y: 470, r: 560, tint: floor, sortY: 0 });
  props.push({ type: 'ruinsFloor', x: 600, y: 630, r: 330, tint: theme.floor2 || floor, sortY: 0 });

  const rockAt = (x, y, size) => {
    props.push({
      type: 'rock', x, y, size, tint: rock, sortY: y,
      obstacle: { shape: 'circle', x, y, r: Math.max(7, size * 0.7) },
    });
  };

  // Dış duvar: alt ortada in ağzına açılan bir boşluk kalır.
  for (let x = 34; x <= W - 34; x += 46) {
    const jx = x + rng() * 14 - 7;
    rockAt(jx, 54 + rng() * 16, 26 + rng() * 16);
    if (x < 512 || x > 688) rockAt(jx, H - 54 - rng() * 14, 26 + rng() * 16);
  }
  for (let y = 92; y <= H - 92; y += 48) {
    rockAt(50 + rng() * 16, y + rng() * 10, 26 + rng() * 16);
    rockAt(W - 50 - rng() * 16, y + rng() * 10, 26 + rng() * 16);
  }

  // İç kaya kümeleri: paketlerin ve girişin çevresi hep açık kalır.
  for (let i = 0; i < 9; i += 1) {
    let cx = 0;
    let cy = 0;
    for (let tries = 0; tries < 40; tries += 1) {
      cx = 180 + rng() * (W - 360);
      cy = 150 + rng() * (H - 380);
      if (Math.hypot(cx - 600, cy - 790) < 170) continue;
      if (packs.some((pack) => Math.hypot(cx - pack.x, cy - pack.y) < 200)) continue;
      break;
    }
    const count = 1 + Math.floor(rng() * 3);
    for (let j = 0; j < count; j += 1) {
      rockAt(cx + (rng() - 0.5) * 58, cy + (rng() - 0.5) * 44, 12 + rng() * 13);
    }
  }

  // İn dokusu: kemikler, moloz, tema kristalleri; paketlerin üstü boş bırakılır.
  for (let i = 0; i < 36; i += 1) {
    const x = 130 + rng() * (W - 260);
    const y = 130 + rng() * (H - 310);
    if (Math.hypot(x - 600, y - 790) < 150) continue;
    if (packs.some((pack) => Math.hypot(x - pack.x, y - pack.y) < 165)) continue;
    const roll = rng();
    if (theme.bones !== false && roll < 0.42) {
      props.push({ type: 'bonePile', x, y, tint: accent, sortY: y });
    } else if (roll < 0.6) {
      props.push({ type: 'rubble', x, y, size: 4 + rng() * 7, sortY: y });
    } else if (theme.crystal && roll < 0.8) {
      props.push({
        type: 'crystal', x, y, size: 9 + rng() * 10, tint: accent,
        obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y,
      });
    } else {
      props.push({ type: 'rock', x, y, size: 8 + rng() * 10, tint: rock, sortY: y });
    }
  }

  // Her paket kendi izini taşır: kemik yığını ve bir meşale.
  for (const pack of packs) {
    props.push({ type: 'bonePile', x: pack.x - 34, y: pack.y + 22, tint: accent, sortY: pack.y + 22 });
    props.push({ type: 'torch', x: pack.x + 46, y: pack.y + 38, sortY: pack.y + 38 });
    props.push({ type: 'rubble', x: pack.x + 18, y: pack.y - 26, size: 6 + rng() * 6, sortY: pack.y - 26 });
  }
  props.push({ type: 'torch', x: 512, y: 806, sortY: 806 });
  props.push({ type: 'torch', x: 688, y: 806, sortY: 806 });
  props.push({ type: 'signpost', x: 600, y: 850, label: 'İN AĞZI', sortY: 850 });

  return { roads: [], props, npcs: [], portals: [], waystone: null };
}

function buildKrypt() {
  const b = makeBuilder('krypt');
  const { rng } = b;
  b.add({ type: 'ruinsFloor', x: 360, y: 620, r: 320, sortY: 0, tint: '#1f252d' });
  // Kript: tabutlar duvar kenarlarında düzenli sıralarla, karmaşa yok.
  for (let row = 0; row < 4; row += 1) {
    for (const side of [1, -1]) {
      const x = 360 + side * 200;
      const y = 240 + row * 190;
      b.add({ type: 'tomb', x, y, tint: '#6b7280', obstacle: { shape: 'circle', x, y, r: 8 } }, 26);
    }
  }
  b.scatter({ x: 60, y: 60, w: 600, h: 1020 }, 18, (x, y) => ({
    type: 'pillar', x, y, height: 40 + rng() * 26, tint: '#4b5563',
    obstacle: { shape: 'circle', x, y, r: 11 },
  }), { pad: 32 });
  b.scatter({ x: 60, y: 60, w: 600, h: 1020 }, 10, (x, y) => ({
    type: 'bonePile', x, y, tint: '#9ca3af',
  }), { pad: 10 });
  for (const [x, y] of [[200, 260], [520, 260], [200, 900], [520, 900]]) {
    b.add({ type: 'brazier', x, y, color: '#818cf8', sortY: y, obstacle: { shape: 'circle', x, y, r: 9 } });
  }
  for (const [x, y] of [[280, 700], [440, 700], [280, 520], [440, 520]]) {
    b.add({ type: 'stoneLantern', x, y, sortY: y, obstacle: { shape: 'circle', x, y, r: 6 } });
  }
  b.add({ type: 'signpost', x: 360, y: 1090, label: '↑ KASABA', sortY: 1090 });

  return {
    roads: [],
    props: b.props,
    npcs: [],
    portals: [
      {
        id: 'p_krypt_exit', kind: 'portal', name: 'Kasabaya Çıkış', icon: '🏘', color: '#fbbf24',
        x: 360, y: 1140, radius: 38, target: { scene: 'town', x: 700, y: 1180 }, prompt: 'Zindandan çık',
      },
    ],
    waystone: null,
  };
}

/**
 * Kıyamet Arenası: dünya bossuna ayrılmış harita.
 *
 * Kuzeyde devasa taht, ortada kurban çukuru ve kara taş meydan, güneyde ise
 * güvenli kamp bulunur. Arena içi bilerek boş bırakılır: boss'un ağır adımları
 * ve alan skilleri için geniş bir dövüş alanı gerekir. Dekor yalnızca çevre
 * kuşağındadır, böylece hiçbir sütun boss ile oyuncunun arasına girmez.
 */
function buildBossArena() {
  const b = makeBuilder('bossarena');
  const { rng } = b;
  const cx = 800;
  const cy = 520;

  // Zemin katmanları: dış obsidyen, iç kan lekeli meydan.
  b.add({ type: 'ruinsFloor', x: cx, y: cy, r: 640, tint: '#171015', sortY: 0 });
  b.add({ type: 'ruinsFloor', x: cx, y: cy, r: 520, tint: '#201317', sortY: 0 });
  b.add({ type: 'ruinsFloor', x: cx, y: cy, r: 360, tint: '#2b171a', sortY: 0 });
  b.add({ type: 'ruinsFloor', x: 800, y: 1110, r: 132, tint: '#1c2a26', sortY: 0 });

  // Yıkılmış taht: kuzeyde, arenaya bakan devasa kapı ve kule.
  b.add({
    type: 'gatehouse', x: cx, y: 250, w: 260, sortY: 250,
    color: '#3a1f1c', roof: '#1d1216', label: 'KIYAMET TAHTI',
  }, 0);
  b.add({
    type: 'pagoda', x: cx + 250, y: 300, w: 150, sortY: 300,
    tint: '#3a2320', roof: '#170f13', label: 'KÜL KULESİ',
    obstacle: { shape: 'rect', x: cx + 178, y: 244, w: 150, h: 52 },
  }, 0);
  b.add({
    type: 'pagoda', x: cx - 250, y: 300, w: 150, sortY: 300,
    tint: '#3a2320', roof: '#170f13', label: 'KEMİK KULESİ',
    obstacle: { shape: 'rect', x: cx - 324, y: 244, w: 150, h: 52 },
  }, 0);

  // Dış halka: kırık dikilitaşlar ve taş sütunlar. Hepsi çevrede kalır.
  for (let i = 0; i < 20; i += 1) {
    const angle = (i / 20) * Math.PI * 2 + 0.12;
    const radius = 560 + rng() * 90;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius * 0.82;
    if (y > 980) continue;
    if (i % 3 === 0) {
      b.add({
        type: 'pillar', x, y, height: 52 + rng() * 40, tint: '#3b2a2c',
        obstacle: { shape: 'circle', x, y, r: 11 },
      });
    } else {
      b.add({
        type: 'crystal', x, y, size: 18 + rng() * 16, tint: '#b91c1c',
        obstacle: { shape: 'circle', x, y, r: 10 },
      });
    }
  }

  // Sunak ateşleri: arenayı çevreleyen sekiz kor.
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(angle) * 395;
    const y = cy + Math.sin(angle) * 318;
    b.add({
      type: 'brazier', x, y, color: '#f97316', sortY: y,
      obstacle: { shape: 'circle', x, y, r: 9 },
    });
  }
  for (const side of [-1, 1]) {
    b.add({ type: 'banner', x: cx + side * 285, y: 430, color: '#7f1d1d', sortY: 430 });
    b.add({ type: 'banner', x: cx + side * 330, y: 460, color: '#b45309', sortY: 460 });
  }

  // Güneyde güvenli kamp: sıcak bir ateş, iki kor ve dinlenme taşları.
  b.add({ type: 'campfire', x: 800, y: 1122, r: 13, sortY: 1130, obstacle: { shape: 'circle', x: 800, y: 1122, r: 10 } });
  b.add({ type: 'brazier', x: 700, y: 1092, color: '#5eead4', sortY: 1092, obstacle: { shape: 'circle', x: 700, y: 1092, r: 9 } });
  b.add({ type: 'brazier', x: 900, y: 1092, color: '#5eead4', sortY: 1092, obstacle: { shape: 'circle', x: 900, y: 1092, r: 9 } });
  b.add({ type: 'stoneLantern', x: 700, y: 1170, sortY: 1170, obstacle: { shape: 'circle', x: 700, y: 1170, r: 6 } });
  b.add({ type: 'stoneLantern', x: 900, y: 1170, sortY: 1170, obstacle: { shape: 'circle', x: 900, y: 1170, r: 6 } });
  b.add({ type: 'signpost', x: 600, y: 1140, label: 'GÜVENLİ KAMP', sortY: 1140 });

  // Çevre kuşağı: kemikler, moloz, lav çatlakları ve kuru ağaçlar.
  b.scatter({ x: 80, y: 80, w: 1440, h: 1060 }, 30, (x, y) => {
    if (Math.hypot(x - cx, y - cy) < 430) return null;
    if (Math.hypot(x - 800, y - 1110) < 230) return null;
    return { type: 'bonePile', x, y, tint: '#b7a48b', sortY: y };
  }, { pad: 14 });
  b.scatter({ x: 80, y: 80, w: 1440, h: 1060 }, 36, (x, y) => {
    if (Math.hypot(x - cx, y - cy) < 400) return null;
    return { type: 'rubble', x, y, size: 5 + rng() * 9, sortY: y };
  }, { pad: 8 });
  b.scatter({ x: 80, y: 80, w: 1440, h: 1060 }, 22, (x, y) => {
    if (Math.hypot(x - cx, y - cy) < 470) return null;
    return { type: 'lavaCrack', x, y, size: 20 + rng() * 34, sortY: 0 };
  }, { pad: 4 });
  b.scatter({ x: 80, y: 80, w: 1440, h: 1060 }, 14, (x, y) => {
    if (Math.hypot(x - cx, y - cy) < 520) return null;
    return { type: 'deadTree', x, y, size: 20 + rng() * 14, tint: '#2c1f1c' };
  }, { pad: 24 });
  b.scatter({ x: 80, y: 80, w: 1440, h: 1060 }, 12, (x, y) => {
    if (Math.hypot(x - cx, y - cy) < 480) return null;
    return {
      type: 'rock', x, y, size: 16 + rng() * 18, tint: '#2b2024',
      obstacle: { shape: 'circle', x, y, r: 12 },
    };
  }, { pad: 26 });

  return {
    roads: [],
    props: b.props,
    npcs: [],
    portals: [
      {
        id: 'p_bossarena_town', kind: 'portal', name: 'Kasaba Kapısı', icon: '🏘', color: '#fbbf24',
        x: 800, y: 1248, radius: 40, target: { scene: 'town', x: 1420, y: 1370 },
        prompt: 'Güvenli kasabaya dön',
      },
    ],
    waystone: null,
  };
}

/**
 * Sahne tanımları. `build` tembel çalışır: bir sahne ilk kez girildiğinde
 * dekorları ve çarpışma verisi üretilir.
 */
export const SCENES = {
  town: {
    id: 'town',
    name: 'Güvenli Kasaba',
    sub: 'Merkez · Pazar · Dinlenme · Liman kapısı',
    label: 'GÜVENLİ KASABA',
    w: 1900, h: 1500,
    ground: '#283631', detail: '#33443c',
    danger: 0, regen: 2.6, safe: true,
    levelRange: [1, 1], order: 0,
    entry: { x: 820, y: 970 },
    tint: null,
    build: buildTown,
  },
  forest: {
    id: 'forest',
    name: 'Fısıldayan Orman',
    sub: 'Seviye 1-7 · Kurtlar, Goblins, Pusucular',
    label: 'FISILDAYAN ORMAN',
    w: 7200, h: 5200,
    ground: '#1a2b21', detail: '#22382a',
    danger: 1, regen: 1,
    levelRange: [1, 7], order: 1,
    entry: { x: 140, y: 760 },
    boss: { id: 'treant', type: 'treant', level: 7, x: 6500, y: 1130, gate: 'gate_forest', title: 'Koru Lordu Sylvanor' },
    spawns: [
      { type: 'wolf', count: 9 },
      { type: 'goblin', count: 7 },
      { type: 'sporeling', count: 3 },
      { type: 'wisp', count: 3 },
    ],
    tint: 'rgba(20, 60, 40, 0.10)',
    build: buildForest,
  },
  ruins: {
    id: 'ruins',
    name: 'Lanetli Harabeler',
    sub: 'Seviye 7-14 · İskeletler, Hayaletler, Golemler',
    label: 'LANETLİ HARABELER',
    w: 7400, h: 5400,
    ground: '#241f2e', detail: '#2e2839',
    danger: 1.5, regen: 0.65,
    levelRange: [7, 14], order: 2,
    entry: { x: 130, y: 780 },
    boss: { id: 'guardian', type: 'guardian', level: 14, x: 6700, y: 1280, gate: 'gate_ruins', title: 'Lanetli Muhafız' },
    spawns: [
      { type: 'skeleton', count: 10 },
      { type: 'boneArcher', count: 6 },
      { type: 'wraith', count: 5 },
      { type: 'acolyte', count: 3 },
      { type: 'golem', count: 5 },
    ],
    tint: 'rgba(60, 30, 90, 0.12)',
    build: buildRuins,
  },
  ash: {
    id: 'ash',
    name: 'Kül Ovaları',
    sub: 'Seviye 14-24 · Kül Tazıları, Lav Büyücüleri',
    label: 'KÜL OVALARI',
    w: 7200, h: 5200,
    ground: '#2b211c', detail: '#3a2b22',
    danger: 2.15, regen: 0.42,
    levelRange: [14, 24], order: 3,
    entry: { x: 130, y: 760 },
    boss: { id: 'ashlord', type: 'ashlord', level: 24, x: 6500, y: 1060, gate: 'gate_ash', title: 'Kül Lordu Ashkar' },
    spawns: [
      { type: 'cinderHound', count: 9 },
      { type: 'ashRevenant', count: 7 },
      { type: 'magmaCaster', count: 5 },
    ],
    tint: 'rgba(120, 40, 10, 0.14)',
    build: buildAsh,
  },
  frost: {
    id: 'frost',
    name: 'Donmuş Yarık',
    sub: 'Seviye 24-38 · Buz Kurtları, Dev Golemler',
    label: 'DONMUŞ YARIK',
    w: 7000, h: 5200,
    ground: '#1b2733', detail: '#243545',
    danger: 3.1, regen: 0.26,
    levelRange: [24, 38], order: 4,
    entry: { x: 130, y: 800 },
    boss: { id: 'frostking', type: 'frostking', level: 38, x: 6400, y: 1160, gate: 'gate_sanctum', title: 'Donmuş Hükümdar Vharn' },
    spawns: [
      { type: 'frostWolf', count: 10 },
      { type: 'iceGolem', count: 6 },
      { type: 'frostWitch', count: 6 },
    ],
    tint: 'rgba(40, 110, 160, 0.14)',
    build: buildFrost,
  },
  sanctum: {
    id: 'sanctum',
    name: 'Kadim Alan',
    sub: 'Kademe 38–60 · Üç Bölge · Kadim Arena',
    label: 'KADİM ALAN',
    w: 1400, h: 1100,
    ground: '#20222e', detail: '#2b2d3c',
    danger: 3.6, regen: 0.35,
    levelRange: [38, 60], order: 5,
    entry: { x: 700, y: 980 },
    boss: null,
    spawns: [],
    tint: 'rgba(90, 40, 130, 0.16)',
    build: buildSanctum,
  },
  lair: {
    id: 'lair',
    name: 'Gizli İn',
    sub: 'Gizli · Temizle ve ödülü al',
    label: 'GİZLİ İN',
    w: 1200, h: 900,
    ground: '#191d18', detail: '#222821',
    danger: 2, regen: 0.15,
    levelRange: [1, 60], order: 99,
    dungeon: true,
    entry: { x: 600, y: 790 },
    boss: null,
    spawns: [],
    tint: null,
    build: buildLair,
  },
  bossarena: {
    id: 'bossarena',
    name: 'Kıyamet Arenası',
    sub: 'Dünya Etkinliği · 15 dakika · Cezasız ölüm',
    label: 'KIYAMET ARENASI',
    w: 1600, h: 1300,
    ground: '#120d10', detail: '#1c1418',
    danger: 4, regen: 0.12,
    levelRange: [1, 60], order: 7,
    entry: { x: 800, y: 1100 },
    boss: null,
    spawns: [],
    tint: 'rgba(120, 20, 20, 0.18)',
    build: buildBossArena,
  },
  krypt: {
    id: 'krypt',
    name: 'Kript',
    sub: 'Aşamalı Zindan · 3 Kat',
    label: 'KRİPT',
    w: 720, h: 1200,
    ground: '#161a20', detail: '#1f252d',
    danger: 2.6, regen: 0.08,
    levelRange: [1, 60], order: 6,
    dungeon: true,
    entry: { x: 360, y: 1080 },
    boss: null,
    spawns: [],
    tint: 'rgba(20, 20, 50, 0.22)',
    build: buildKrypt,
  },
};

export const SCENE_IDS = Object.keys(SCENES);

const cache = new Map();

/** Gizli in düzeni: girişte sistem tarafından kurulur, sahne önbelleği tazelenir. */
let lairLayout = null;

export function setLairLayout(layout) {
  lairLayout = layout || null;
  cache.delete('lair');
}

/** Bir sahnenin üretilmiş hâlini geçersiz kılar (dinamik sahneler için). */
export function invalidateScene(id) {
  cache.delete(id);
}

/** Sahne verisini (dekor, NPC, portal, yol) üretir ve önbelleğe alır. */
export function buildScene(id) {
  const def = SCENES[id];
  if (!def) return null;
  if (cache.has(id)) return cache.get(id);
  const built = def.build();
  connectSpotRoads(def, built);
  addWilds(def, built);
  const portals = built.portals || [];
  const sites = DISCOVERY_SITES.filter((site) => (site.scene || site.region) === def.id);
  // Portal, yol taşı, keşif noktası ve harita sonundaki boss meydanı çevresi
  // temizlenir: geçiş noktası veya keşif izi asla dekorla kapanmaz.
  const slotRoads = (built.roads || []).filter((road) => road._slot);
  const groundProps = new Set(['ruinsFloor', 'landmark', 'lavaCrack', 'signpost', 'trailMarker']);
  const props = (built.props || []).filter((prop) => {
    const px = prop.x ?? 0;
    const py = prop.y ?? 0;
    if (portals.some((portal) => Math.hypot(px - portal.x, py - portal.y) < 86)) return false;
    if (def.boss && Math.hypot(px - def.boss.x, py - def.boss.y) < 360) return false;
    if (sites.some((site) => Math.hypot(px - site.x, py - site.y) < 82)) return false;
    if (!groundProps.has(prop.type)
      && slotRoads.some((road) => px > road.x - 8 && px < road.x + road.w + 8 && py > road.y - 8 && py < road.y + road.h + 8)) return false;
    return true;
  });
  if (def.boss) {
    const tint = { forest: '#203828', ruins: '#2d2438', ash: '#3a241b', frost: '#1f3346' }[def.id] || def.detail;
    props.push({ type: 'ruinsFloor', x: def.boss.x, y: def.boss.y, r: 340, tint, sortY: 0 });
    props.push({
      type: 'signpost', x: def.boss.x - 430, y: def.boss.y + 260,
      label: 'SON BEKÇİ →', sortY: def.boss.y + 260,
    });
  }

  // Haritanın iç bölgeleri: zemin tonu değişir, böylece gezerken "burası
  // başka bir yer" hissi oluşur. Bu katmanlar çarpışma engeli değildir.
  if (!def.safe && !def.dungeon) {
    for (const region of regionsFor(def.id)) {
      props.push({ type: 'ruinsFloor', x: region.x, y: region.y, r: region.r, tint: region.tint, sortY: 0 });
    }
  }

  // Keşif noktalarının dünyada görünen izi: çadır, mağara, sunak, dikilitaş...
  const landmarkTints = {
    camp: '#26301f', cave: '#1b2228', altar: '#33291d', journal: '#28251d',
    shrine: '#1c3033', vault: '#2a2030', rune: '#1e2c34',
  };
  for (const site of sites) {
    const defType = SITE_TYPES[site.type] || SITE_TYPES.shrine;
    props.push({ type: 'ruinsFloor', x: site.x, y: site.y, r: 76, tint: landmarkTints[site.type] || '#252d2a', sortY: 0 });
    props.push({
      type: 'landmark', landmark: site.type, name: site.name,
      // Keşiften önce tam ad görünmez; yalnızca "Mağara İzi" gibi bir iz kalır.
      label: `${defType.label} İzi`, color: defType.color,
      x: site.x, y: site.y, sortY: site.y,
    });
  }

  const scene = {
    ...def,
    roads: built.roads || [],
    props,
    npcs: built.npcs || [],
    portals,
    regions: regionsFor(def.id),
    waystone: built.waystone || null,
  };
  cache.set(id, scene);
  return scene;
}

/**
 * Av alanlarını tek bir yol ağına bağlar.
 *
 * Ana yollar omurgadır. Her av alanı en yakın yol noktasına L biçiminde bir
 * patikayla bağlanır ve kendisi yeni bir düğüm olur; sonraki alanlar bu
 * düğümden dallanır. Böylece paralel, birbirini kesen yollar yerine okunaklı
 * bir ağ oluşur: her yolun sonunda bir av alanı, kavşakta yön tabelası,
 * alanın girişinde yol işareti bulunur. Boşluğa giden çıkmaz yol kalmaz.
 */
function connectSpotRoads(def, built) {
  if (def.safe || def.dungeon || def.w < 2200) return;
  const roads = built.roads || (built.roads = []);
  const props = built.props || (built.props = []);
  const spots = spotsFor(def.id);
  if (!spots.length) return;
  const width = 40;

  // Ağ düğümleri: mevcut ana yolların üzerinde ~460 px aralıklı noktalar.
  const nodes = [];
  for (const road of roads) {
    if (road._slot) continue;
    if (road.w >= road.h) {
      const steps = Math.max(1, Math.round(road.w / 460));
      const step = road.w / steps;
      for (let i = 0; i <= steps; i += 1) nodes.push({ x: road.x + step * i, y: road.y + road.h / 2 });
    } else {
      const steps = Math.max(1, Math.round(road.h / 460));
      const step = road.h / steps;
      for (let i = 0; i <= steps; i += 1) nodes.push({ x: road.x + road.w / 2, y: road.y + step * i });
    }
  }
  if (!nodes.length) nodes.push({ x: 220, y: def.entry?.y ?? def.h / 2 });

  const addRoad = (x, y, w, h) => {
    if (w < width || h < width) return;
    const duplicate = roads.some((road) => Math.abs(road.x - x) < 10 && Math.abs(road.y - y) < 10
      && Math.abs(road.w - w) < 22 && Math.abs(road.h - h) < 22);
    if (duplicate) return;
    roads.push({ x, y, w, h, _slot: true });
  };

  const nearestNode = (x, y) => {
    let best = nodes[0];
    let bestDist = Infinity;
    for (const node of nodes) {
      const dist = Math.abs(node.x - x) + Math.abs(node.y - y) * 1.2;
      if (dist < bestDist) {
        best = node;
        bestDist = dist;
      }
    }
    return { node: best, dist: bestDist };
  };

  const signAt = (x, y, label) => {
    if (props.some((prop) => prop.type === 'signpost' && Math.hypot(prop.x - x, prop.y - y) < 240)) return;
    props.push({ type: 'signpost', x, y, label, sortY: y });
  };

  // Kısa bağlantılar önce kurulur; uzak alanlar yakındaki alanlara dallanır.
  const ordered = spots
    .map((spot) => ({ spot, ...nearestNode(spot.x, spot.y) }))
    .sort((a, b) => a.dist - b.dist);

  for (const entry of ordered) {
    const spot = entry.spot;
    const start = entry.node;
    const sx = Math.max(180, Math.min(def.w - 160, spot.x));
    const sy = Math.max(150, Math.min(def.h - 120, spot.y));
    if (Math.abs(start.y - sy) > width) {
      const from = Math.min(start.x, sx);
      addRoad(from - width / 2, start.y - width / 2, Math.abs(sx - start.x) + width, width);
    }
    if (Math.abs(start.x - sx) > width) {
      const top = Math.min(start.y, sy);
      addRoad(sx - width / 2, top - width / 2, width, Math.abs(sy - start.y) + width);
    }
    // Alanın kendisi küçük bir meydan gibi açılır; patika tam ortasına oturur.
    addRoad(sx - width / 2, sy - width / 2, width, width);
    nodes.push({ x: sx, y: sy });

    // Kavşak tabelası: patikanın hangi alana gittiğini söyler.
    const arrow = sy >= start.y ? '↓' : '↑';
    signAt(start.x + 34, start.y + (sy >= start.y ? 14 : -26), `${spot.name} ${arrow}`);

    // Yolun sonu boş değil: alanın girişinde tema renkli yol işareti durur.
    const markerX = sx - Math.min(spot.radius * 0.92, 190);
    const markerY = sy + 30;
    if (!props.some((prop) => prop.type === 'trailMarker'
      && Math.hypot(prop.x - markerX, prop.y - markerY) < 48)) {
      props.push({
        type: 'trailMarker', x: markerX, y: markerY, color: spot.color, theme: spot.theme,
        sortY: markerY, obstacle: { shape: 'circle', x: markerX, y: markerY, r: 7 },
      });
    }
  }
}

/**
 * Büyütülen haritaların dış kuşağını seyrek dekorla doldurur.
 * Av alanlarının çevresi boş bırakılır ki alan okunaklı kalsın.
 */
function addWilds(def, built) {
  if (def.safe || def.dungeon || def.w < 2200) return;
  const rng = mulberry32(seedOf(`${def.id}-wilds`));
  const spots = spotsFor(def.id);
  const props = built.props || (built.props = []);
  const roads = built.roads || [];
  const portals = built.portals || [];
  const free = (x, y) => spots.every((spot) => Math.hypot(x - spot.x, y - spot.y) > spot.radius + 44)
    && props.every((prop) => prop.x === undefined || Math.hypot(prop.x - x, prop.y - y) > 44)
    && roads.every((road) => x < road.x - 34 || x > road.x + road.w + 34 || y < road.y - 34 || y > road.y + road.h + 34)
    && portals.every((portal) => Math.hypot(x - portal.x, y - portal.y) > 150)
    && (!def.boss || Math.hypot(x - def.boss.x, y - def.boss.y) > 320);
  let placed = 0;
  // Haritanın tamamına yay: geniş doğu ve güney kuşakları da dolu görünür.
  const target = Math.max(170, Math.round((def.w * def.h) / 30000));
  const attempts = Math.round(3400 * Math.max(1, (def.w * def.h) / (3400 * 2500)));
  for (let i = 0; i < attempts && placed < target; i += 1) {
    const x = 60 + rng() * (def.w - 120);
    const y = 60 + rng() * (def.h - 120);
    if (!free(x, y)) continue;
    const roll = rng();
    if (def.id === 'forest') {
      if (roll < 0.44) {
        props.push({
          type: 'tree', variant: rng() < 0.5 ? 'pine' : 'oak', x, y, size: 20 + rng() * 16,
          palette: ['#2c4a35', '#365a41', '#406b4c'], obstacle: { shape: 'circle', x, y: y - 4, r: 8 }, sortY: y,
        });
      } else if (roll < 0.62) {
        props.push({
          type: 'bamboo', x, y, size: 46 + rng() * 22, palette: rng() < 0.5 ? BAMBOO : BAMBOO_DARK,
          obstacle: { shape: 'circle', x, y, r: 8 }, sortY: y,
        });
      } else if (roll < 0.76) {
        props.push({
          type: 'blossomTree', x, y, size: 22 + rng() * 14,
          palette: BLOSSOM_TREES[Math.floor(rng() * BLOSSOM_TREES.length)],
          obstacle: { shape: 'circle', x, y: y - 4, r: 8 }, sortY: y,
        });
      } else if (roll < 0.86) {
        props.push({ type: 'bush', x, y, size: 10 + rng() * 8, sortY: y });
      } else if (roll < 0.94) {
        props.push({ type: 'flower', x, y, size: 5 + rng() * 4, sortY: y, tint: ['#f472b6', '#fde047', '#c4b5fd', '#fca5a5'][Math.floor(rng() * 4)] });
      } else {
        props.push({ type: 'rock', x, y, size: 8 + rng() * 7, tint: '#5b6157', obstacle: { shape: 'circle', x, y, r: 6 }, sortY: y });
      }
    } else if (def.id === 'ruins') {
      if (roll < 0.34) {
        props.push({ type: 'rubble', x, y, size: 5 + rng() * 8, sortY: y });
      } else if (roll < 0.72) {
        props.push({ type: 'pillar', x, y, height: 40 + rng() * 40, tint: '#4c4560', obstacle: { shape: 'circle', x, y, r: 11 }, sortY: y });
      } else if (roll < 0.88) {
        props.push({ type: 'bonePile', x, y, tint: '#b9af9c', sortY: y });
      } else {
        props.push({ type: 'deadTree', x, y, size: 16 + rng() * 12, sortY: y });
      }
    } else if (def.id === 'ash') {
      if (roll < 0.52) {
        props.push({ type: 'rock', x, y, size: 12 + rng() * 14, tint: '#5a4030', obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y });
      } else if (roll < 0.78) {
        props.push({ type: 'rubble', x, y, size: 6 + rng() * 8, sortY: y });
      } else if (roll < 0.92) {
        props.push({ type: 'lavaCrack', x, y, size: 16 + rng() * 26, sortY: 0 });
      } else {
        props.push({ type: 'deadTree', x, y, size: 18 + rng() * 14, tint: '#3b2a22', sortY: y });
      }
    } else if (roll < 0.42) {
      props.push({ type: 'crystal', x, y, size: 14 + rng() * 14, obstacle: { shape: 'circle', x, y, r: 10 }, sortY: y });
    } else if (roll < 0.74) {
      props.push({
        type: 'tree', variant: 'pine', x, y, size: 20 + rng() * 16,
        palette: ['#1e3a4c', '#274a5e', '#2f5a70'], obstacle: { shape: 'circle', x, y: y - 4, r: 8 }, sortY: y,
      });
    } else if (roll < 0.9) {
      props.push({ type: 'iceSpike', x, y, size: 10 + rng() * 12, sortY: y });
    } else {
      props.push({ type: 'rock', x, y, size: 10 + rng() * 10, tint: '#5b7286', obstacle: { shape: 'circle', x, y, r: 7 }, sortY: y });
    }
    placed += 1;
  }

  const regionProp = (decor, x, y) => {
    const roll = rng();
    if (decor === 'wolf') {
      if (roll < 0.42) return { type: 'bonePile', x, y, tint: '#d6c8ad', sortY: y };
      if (roll < 0.75) return { type: 'rock', x, y, size: 12 + rng() * 12, tint: '#5b5146', obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
      return { type: 'deadTree', x, y, size: 18 + rng() * 12, sortY: y };
    }
    if (decor === 'dark' || decor === 'grove') {
      if (decor === 'grove' && roll < 0.55) {
        return {
          type: 'blossomTree', x, y, size: 22 + rng() * 14,
          palette: BLOSSOM_TREES[Math.floor(rng() * BLOSSOM_TREES.length)],
          obstacle: { shape: 'circle', x, y: y - 4, r: 8 }, sortY: y,
        };
      }
      if (roll < 0.72) {
        return {
          type: 'tree', variant: 'oak', x, y, size: 24 + rng() * 18,
          palette: decor === 'dark' ? ['#122a20', '#1a382a', '#244534'] : FOREST_TREES[Math.floor(rng() * FOREST_TREES.length)],
          obstacle: { shape: 'circle', x, y: y - 4, r: 9 }, sortY: y,
        };
      }
      return { type: 'bush', x, y, size: 10 + rng() * 8, sortY: y };
    }
    if (decor === 'swamp' || decor === 'moon') {
      if (roll < 0.45) return { type: 'deadTree', x, y, size: 16 + rng() * 12, sortY: y };
      if (roll < 0.75) return { type: 'bush', x, y, size: 12 + rng() * 10, sortY: y };
      return { type: 'rock', x, y, size: 10 + rng() * 10, tint: '#4d5a4a', obstacle: { shape: 'circle', x, y, r: 8 }, sortY: y };
    }
    if (decor === 'caravan') {
      if (roll < 0.38) return { type: 'crate', x, y, obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
      if (roll < 0.68) return { type: 'barrel', x, y, obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
      return { type: 'rubble', x, y, size: 6 + rng() * 7, sortY: y };
    }
    if (decor === 'bones' || decor === 'graves') {
      if (roll < 0.55) return { type: 'tomb', x, y, obstacle: { shape: 'circle', x, y, r: 8 }, sortY: y };
      if (roll < 0.78) return { type: 'bonePile', x, y, tint: '#cbbfa6', sortY: y };
      return { type: 'deadTree', x, y, size: 18 + rng() * 12, sortY: y };
    }
    if (decor === 'archive' || decor === 'tower' || decor === 'gate') {
      if (roll < 0.45) return { type: 'pillar', x, y, height: 34 + rng() * 32, tint: '#4c4560', obstacle: { shape: 'circle', x, y, r: 10 }, sortY: y };
      if (roll < 0.7) {
        const vertical = rng() < 0.5;
        const w = vertical ? 18 : 48 + rng() * 34;
        const h = vertical ? 48 + rng() * 34 : 18;
        return {
          type: 'ruinWall', x, y, w, h,
          color: ['#3a3448', '#453d55', '#2f2a3c'][Math.floor(rng() * 3)],
          sortY: y, obstacle: { shape: 'rect', x, y, w, h },
        };
      }
      return { type: 'rubble', x, y, size: 5 + rng() * 8, sortY: y };
    }
    if (decor === 'casters' || decor === 'crater' || decor === 'storm') {
      if (roll < 0.38) return { type: 'lavaCrack', x, y, size: 18 + rng() * 34, sortY: 0 };
      if (roll < 0.7) return { type: 'rock', x, y, size: 11 + rng() * 13, tint: '#4a3029', obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
      return { type: 'bonePile', x, y, tint: '#b8a88d', sortY: y };
    }
    if (decor === 'glass' || decor === 'veil') {
      if (decor === 'veil' && roll < 0.55) return { type: 'iceSpike', x, y, size: 10 + rng() * 12, sortY: y };
      if (roll < 0.5) return { type: 'crystal', x, y, size: 14 + rng() * 14, obstacle: { shape: 'circle', x, y, r: 10 }, sortY: y };
      return { type: 'rock', x, y, size: 11 + rng() * 12, tint: '#3e4b3a', obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
    }
    if (decor === 'lake') {
      if (roll < 0.55) return { type: 'iceSpike', x, y, size: 10 + rng() * 12, sortY: y };
      return { type: 'crystal', x, y, size: 12 + rng() * 12, obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
    }
    if (decor === 'camp') {
      if (roll < 0.35) return { type: 'crate', x, y, obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
      if (roll < 0.6) return { type: 'barrel', x, y, obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
      return { type: 'rubble', x, y, size: 6 + rng() * 7, sortY: y };
    }
    if (decor === 'witch') {
      if (roll < 0.45) return { type: 'runeStone', x, y, tint: '#c084fc', obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
      if (roll < 0.75) return { type: 'crystal', x, y, size: 11 + rng() * 13, obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
      return { type: 'iceSpike', x, y, size: 9 + rng() * 10, sortY: y };
    }
    if (roll < 0.5) return { type: 'rock', x, y, size: 11 + rng() * 12, tint: '#4a4038', obstacle: { shape: 'circle', x, y, r: 9 }, sortY: y };
    return { type: 'deadTree', x, y, size: 16 + rng() * 14, sortY: y };
  };

  // Bölgeye özgü dekor: Kurtlar Vadisi'nde kemik ve kaya, Karanlık Orman'da
  // sık koyu ağaçlar, Camlaşmış Orman'da kristaller... Harita tek düze kalmaz.
  for (const region of regionsFor(def.id)) {
    const count = Math.max(12, Math.round(region.r / 24));
    let done = 0;
    for (let i = 0; i < count * 10 && done < count; i += 1) {
      const angle = rng() * Math.PI * 2;
      const distance = Math.sqrt(rng()) * region.r * 0.86;
      const x = region.x + Math.cos(angle) * distance;
      const y = region.y + Math.sin(angle) * distance;
      if (x < 50 || y < 50 || x > def.w - 50 || y > def.h - 50) continue;
      if (!free(x, y)) continue;
      const prop = regionProp(region.decor, x, y);
      if (!prop) continue;
      props.push(prop);
      done += 1;
    }
  }
}

export function sceneDef(id) {
  return SCENES[id] || null;
}
