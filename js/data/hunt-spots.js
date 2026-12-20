import { generateUnique } from './items.js';

/**
 * Av alanları ("slot"lar).
 *
 * Her alanın kendi yaratık grubu, altın çarpanı ve düşüş karakteri vardır:
 * - `trash`: çöp (sıradan) eşya yağar, altın azdır. Şehirde eskiciye satılır.
 * - `gold`: altın boldur, eşya seyrektir.
 * - `relic`: yalnızca o alana özel eşya düşer.
 * - `mixed`: her şeyden biraz.
 *
 * Oyuncu alana girince adı keşfedilir; hangi alanın ne düşürdüğünü oynayarak
 * öğrenir. Düşüş tabloları arayüzde gösterilmez.
 */

const UNIQUES = {
  wolf_fang: {
    name: 'Kurt Dişi Yüzüğü', slot: 'ring', icon: '🐺',
    stats: { crit: 1.6, attack: 3 }, effects: { lifesteal: 1 },
  },
  spore_amulet: {
    name: 'Spor Kolyesi', slot: 'amulet', icon: '🍄',
    stats: { hp: 14 }, effects: { healPower: 4 },
  },
  bone_ring: {
    name: 'Kemik Mühür Yüzüğü', slot: 'ring', icon: '💀',
    stats: { armor: 4, crit: 1 }, effects: {},
  },
  blood_seal: {
    name: 'Kanlı Muhür', slot: 'amulet', icon: '🩸',
    stats: { hp: 16, attack: 2 }, effects: { lifesteal: 1.5 },
  },
  ember_gloves: {
    name: 'Kor Pençeleri', slot: 'gloves', icon: '🔥',
    stats: { attack: 5, crit: 1.2 }, effects: {},
  },
  cinder_staff: {
    name: 'Kül Asası', slot: 'weapon', icon: '🪄', kind: 'staff',
    stats: { attack: 9, crit: 1 }, effects: { healPower: 0 },
  },
  frost_belt: {
    name: 'Buz Dişi Kemer', slot: 'belt', icon: '❄️',
    stats: { armor: 5, hp: 10 }, effects: {},
  },
  crystal_heart: {
    name: 'Kristal Kalp', slot: 'amulet', icon: '💎',
    stats: { hp: 18, armor: 3 }, effects: { manaRegen: 0.4 },
  },
  ghost_cloak: {
    name: 'Hayalet Pelerini', slot: 'armor', icon: '👻',
    stats: { armor: 7, hp: 12 }, effects: {},
  },
  goblin_purse: {
    name: 'Goblin Kesesi', slot: 'belt', icon: '💰',
    stats: { hp: 8 }, effects: { manaRegen: 0.3 },
  },
  ash_hood: {
    name: 'Kül Başlığı', slot: 'helm', icon: '🌫️',
    stats: { armor: 4, crit: 1.1 }, effects: {},
  },
  frost_fang: {
    name: 'Donuk Diş', slot: 'weapon', icon: '🗡️', kind: 'dagger',
    stats: { attack: 8, crit: 2 }, effects: {},
  },
  moss_crown: {
    name: 'Yosun Tacı', slot: 'helm', icon: '🌿',
    stats: { hp: 18, armor: 4 }, effects: { healPower: 3 },
  },
  caravan_ledger: {
    name: 'Kervan Defteri', slot: 'amulet', icon: '📒',
    stats: { hp: 12 }, effects: { manaRegen: 0.5 },
  },
  archive_ring: {
    name: 'Arşiv Mührü', slot: 'ring', icon: '📜',
    stats: { crit: 1.8, attack: 3 }, effects: {},
  },
  well_talisman: {
    name: 'Kuyu Tılsımı', slot: 'amulet', icon: '🪣',
    stats: { armor: 5, hp: 14 }, effects: {},
  },
  obsidian_edge: {
    name: 'Obsidyen Yürek', slot: 'weapon', icon: '🗡️', kind: 'sword',
    stats: { attack: 11, crit: 1.5 }, effects: { lifesteal: 1 },
  },
  ember_choker: {
    name: 'Kor Gerdanlığı', slot: 'amulet', icon: '🔥',
    stats: { hp: 16, attack: 3 }, effects: {},
  },
  glacier_plate: {
    name: 'Buzul Göğüslüğü', slot: 'armor', icon: '🧊',
    stats: { armor: 9, hp: 22 }, effects: { thorns: 3 },
  },
  snow_veil: {
    name: 'Kar Peçesi', slot: 'helm', icon: '❄️',
    stats: { armor: 5, crit: 1.4 }, effects: { moveSpeed: 2 },
  },
  thorn_ring: {
    name: 'Diken Mührü', slot: 'ring', icon: '🌿',
    stats: { crit: 1.4, attack: 3 }, effects: { thorns: 2 },
  },
  marsh_boots: {
    name: 'Bataklık Çizmesi', slot: 'boots', icon: '🥾',
    stats: { armor: 4, hp: 10 }, effects: { moveSpeed: 1.5 },
  },
  hollow_crown: {
    name: 'Kovuk Tacı', slot: 'helm', icon: '🍂',
    stats: { armor: 4, hp: 14 }, effects: { healPower: 3 },
  },
  catacomb_lantern: {
    name: 'Katakomp Feneri', slot: 'amulet', icon: '🏮',
    stats: { hp: 12, armor: 3 }, effects: { manaRegen: 0.4 },
  },
  bridge_helm: {
    name: 'Köprü Miğferi', slot: 'helm', icon: '🪖',
    stats: { armor: 5, crit: 1.2 }, effects: {},
  },
  vault_key: {
    name: 'Mahzen Anahtarı', slot: 'ring', icon: '🗝️',
    stats: { crit: 1.5, hp: 10 }, effects: {},
  },
  quarry_ring: {
    name: 'Taş Ocağı Mührü', slot: 'ring', icon: '⛏️',
    stats: { armor: 6, hp: 12 }, effects: {},
  },
  cinder_charm: {
    name: 'Kor Tılsımı', slot: 'amulet', icon: '🔥',
    stats: { attack: 3, hp: 12 }, effects: {},
  },
  glass_blade: {
    name: 'Cam Kılıç', slot: 'weapon', icon: '🗡️', kind: 'sword',
    stats: { attack: 10, crit: 1.5 }, effects: {},
  },
  spire_hood: {
    name: 'Kül Kulesi Başlığı', slot: 'helm', icon: '🌫️',
    stats: { armor: 4, hp: 12 }, effects: { manaRegen: 0.3 },
  },
  frost_gloves: {
    name: 'Buzul Eldiveni', slot: 'gloves', icon: '🧤',
    stats: { armor: 4, attack: 4 }, effects: {},
  },
  aurora_ring: {
    name: 'Kuzey Işığı Yüzüğü', slot: 'ring', icon: '🌌',
    stats: { crit: 1.6, hp: 12 }, effects: { manaRegen: 0.3 },
  },
  wind_cloak: {
    name: 'Kuzey Rüzgârı Pelerini', slot: 'armor', icon: '🧥',
    stats: { armor: 8, hp: 18 }, effects: { moveSpeed: 2 },
  },
  lantern_ring: {
    name: 'Fener Mührü', slot: 'ring', icon: '🏮',
    stats: { attack: 4, crit: 1.4 }, effects: {},
  },
  gallery_helm: {
    name: 'Galeri Miğferi', slot: 'helm', icon: '🏛️',
    stats: { armor: 6, hp: 14 }, effects: {},
  },
  glass_boots: {
    name: 'Cam Bot', slot: 'boots', icon: '💠',
    stats: { armor: 4, crit: 1 }, effects: { moveSpeed: 1.5 },
  },
  silence_amulet: {
    name: 'Sessizlik Kolyesi', slot: 'amulet', icon: '🤫',
    stats: { hp: 16, armor: 4 }, effects: {},
  },
  threshold_sigil: {
    name: 'Eşik Mührü', slot: 'ring', icon: '🔯',
    stats: { crit: 1.8, attack: 4 }, effects: {},
  },
  rune_edge: {
    name: 'Rün Kenarı', slot: 'weapon', icon: '⚔️', kind: 'sword',
    stats: { attack: 12, crit: 1.5 }, effects: {},
  },
  void_staff: {
    name: 'Boşluk Asası', slot: 'weapon', icon: '🔮', kind: 'staff',
    stats: { attack: 12, crit: 1.2 }, effects: { manaRegen: 0.6 },
  },
  priest_mace: {
    name: 'Rahip Topuzu', slot: 'weapon', icon: '🔨', kind: 'mace',
    stats: { attack: 11, hp: 18 }, effects: { healPower: 4 },
  },
  twin_bow: {
    name: 'İkiz Yay', slot: 'weapon', icon: '🏹', kind: 'bow',
    stats: { attack: 12, crit: 2 }, effects: {},
  },
  warden_plate: {
    name: 'Bekçi Göğüslüğü', slot: 'armor', icon: '🛡️',
    stats: { armor: 10, hp: 26 }, effects: { thorns: 3 },
  },
  throne_crown: {
    name: 'Boş Taht Tacı', slot: 'helm', icon: '👑',
    stats: { armor: 6, hp: 18 }, effects: {},
  },
  seal_boots: {
    name: 'Mühür Çizmesi', slot: 'boots', icon: '🥾',
    stats: { armor: 5, crit: 1.3 }, effects: { moveSpeed: 1.5 },
  },
  eclipse_amulet: {
    name: 'Tutulma Kolyesi', slot: 'amulet', icon: '🌑',
    stats: { hp: 20, attack: 4 }, effects: { manaRegen: 0.4 },
  },
};

function scale(value, level) {
  const scaled = value * (1 + 0.045 * Math.max(0, level - 1));
  return Math.max(1, Math.round(scaled));
}

/** Alana özel eşyayı üretir; aynı eşya her düşüşte seviyeye göre ölçeklenir. */
export function spotUnique(spot) {
  const id = typeof spot === 'string' ? spot : spot?.unique;
  const def = UNIQUES[id];
  if (!def) return null;
  return { id, name: def.name, slot: def.slot, icon: def.icon };
}

export function makeSpotItem(spot, level) {
  const def = UNIQUES[spot.unique];
  if (!def) return null;
  const stats = {};
  for (const [key, value] of Object.entries(def.stats || {})) stats[key] = scale(value, level);
  const effects = {};
  for (const [key, value] of Object.entries(def.effects || {})) effects[key] = Math.round(value * (1 + 0.03 * Math.max(0, level - 1)) * 10) / 10;
  const item = generateUnique({
    name: def.name,
    slot: def.slot,
    rarity: 'epic',
    level,
    stats,
    effects,
    icon: def.icon,
    kind: def.kind || null,
  });
  item.spotUnique = spot.id;
  item.sourceName = spot.name;
  return item;
}

export const HUNT_SPOTS = [
  // ---------------- Fısıldayan Orman ----------------
  {
    id: 'forest_wolf_den', scene: 'forest', name: 'Kurtlar Vadisi',
    x: 2100, y: 900, radius: 230, color: '#94a3b8', level: [2, 6],
    theme: 'trash', spawns: [{ type: 'wolf', count: 6 }],
    junkChance: 0.62, junkCount: [1, 2], goldMult: 1, uniqueChance: 0.025, unique: 'wolf_fang',
    hint: 'Parçalanmış postlar ve kemikler.',
  },
  {
    id: 'forest_goblin_camp', scene: 'forest', name: 'Goblin Kampı',
    x: 1960, y: 1500, radius: 240, color: '#fbbf24', level: [3, 7],
    theme: 'gold', spawns: [{ type: 'goblin', count: 7 }],
    junkChance: 0.28, junkCount: [1, 1], goldMult: 2.8, uniqueChance: 0.05, unique: 'goblin_purse',
    hint: 'Yerlerde altın parıltıları.',
  },
  {
    id: 'forest_spore_grove', scene: 'forest', name: 'Spor Korusu',
    x: 2220, y: 460, radius: 220, color: '#a3e635', level: [4, 7],
    theme: 'relic', spawns: [{ type: 'sporeling', count: 5 }, { type: 'wisp', count: 2 }],
    junkChance: 0.18, junkCount: [1, 1], goldMult: 1.2, uniqueChance: 0.12, unique: 'spore_amulet',
    hint: 'Parlayan spor halkaları.',
  },
  // ---------------- Lanetli Harabeler ----------------
  {
    id: 'ruins_bone_pit', scene: 'ruins', name: 'Kemik Çukuru',
    x: 2050, y: 1520, radius: 240, color: '#cbd5e1', level: [8, 13],
    theme: 'trash', spawns: [{ type: 'skeleton', count: 7 }, { type: 'boneArcher', count: 2 }],
    junkChance: 0.68, junkCount: [1, 2], goldMult: 1.1, uniqueChance: 0.04, unique: 'bone_ring',
    hint: 'Üst üste yığılmış kaburgalar.',
  },
  {
    id: 'ruins_altar', scene: 'ruins', name: 'Muhafız Sunağı',
    x: 2160, y: 560, radius: 220, color: '#c084fc', level: [10, 14],
    theme: 'relic', spawns: [{ type: 'acolyte', count: 4 }, { type: 'wraith', count: 2 }],
    junkChance: 0.15, junkCount: [1, 1], goldMult: 1.3, uniqueChance: 0.14, unique: 'blood_seal',
    hint: 'Kırmızı mum lekeleri.',
  },
  {
    id: 'ruins_golem_quarry', scene: 'ruins', name: 'Golem Ocağı',
    x: 2020, y: 1020, radius: 250, color: '#fbbf24', level: [9, 14],
    theme: 'gold', spawns: [{ type: 'golem', count: 5 }],
    junkChance: 0.3, junkCount: [1, 1], goldMult: 3.1, uniqueChance: 0.04, unique: 'quarry_ring',
    hint: 'Kırık taş blokları ve toz.',
  },
  {
    id: 'ruins_grave_garden', scene: 'ruins', name: 'Mezar Bahçesi',
    x: 2220, y: 1290, radius: 240, color: '#5eead4', level: [9, 14],
    theme: 'mixed', spawns: [{ type: 'skeleton', count: 4 }, { type: 'wraith', count: 3 }],
    junkChance: 0.45, junkCount: [1, 2], goldMult: 1.6, uniqueChance: 0.08, unique: 'ghost_cloak',
    hint: 'Sisli, eğik mezar taşları.',
  },
  // ---------------- Kül Ovaları ----------------
  {
    id: 'ash_hound_run', scene: 'ash', name: 'Kül Tazı Sürüsü',
    x: 2100, y: 700, radius: 250, color: '#fb923c', level: [15, 22],
    theme: 'trash', spawns: [{ type: 'cinderHound', count: 7 }],
    junkChance: 0.66, junkCount: [1, 2], goldMult: 1.2, uniqueChance: 0.04, unique: 'ember_gloves',
    hint: 'Kavrulmuş pençe izleri.',
  },
  {
    id: 'ash_caster_circle', scene: 'ash', name: 'Lav Büyücüleri Çemberi',
    x: 2160, y: 1220, radius: 240, color: '#ef4444', level: [17, 24],
    theme: 'relic', spawns: [{ type: 'magmaCaster', count: 4 }, { type: 'ashRevenant', count: 3 }],
    junkChance: 0.16, junkCount: [1, 1], goldMult: 1.4, uniqueChance: 0.15, unique: 'cinder_staff',
    hint: 'Yerde yanan bir çember.',
  },
  {
    id: 'ash_revenant_field', scene: 'ash', name: 'Kül Tarlası',
    x: 2000, y: 960, radius: 260, color: '#fbbf24', level: [15, 23],
    theme: 'gold', spawns: [{ type: 'ashRevenant', count: 6 }],
    junkChance: 0.32, junkCount: [1, 1], goldMult: 2.7, uniqueChance: 0.05, unique: 'ash_hood',
    hint: 'Kül yığınları arasında parıltılar.',
  },
  // ---------------- Donmuş Yarık ----------------
  {
    id: 'frost_den', scene: 'frost', name: 'Kar Kurtları Yatağı',
    x: 2100, y: 1520, radius: 250, color: '#7dd3fc', level: [25, 35],
    theme: 'trash', spawns: [{ type: 'frostWolf', count: 7 }],
    junkChance: 0.64, junkCount: [1, 2], goldMult: 1.3, uniqueChance: 0.04, unique: 'frost_fang',
    hint: 'Buz tutmuş kemikler.',
  },
  {
    id: 'frost_golem_hall', scene: 'frost', name: 'Buz Golem Salonu',
    x: 2160, y: 620, radius: 250, color: '#a5f3fc', level: [28, 38],
    theme: 'relic', spawns: [{ type: 'iceGolem', count: 5 }, { type: 'frostWitch', count: 3 }],
    junkChance: 0.14, junkCount: [1, 1], goldMult: 1.5, uniqueChance: 0.16, unique: 'crystal_heart',
    hint: 'Mavi ışık saçan kristaller.',
  },
  {
    id: 'frost_witch_cove', scene: 'frost', name: 'Cadı Koyu',
    x: 2020, y: 1080, radius: 240, color: '#f0abfc', level: [26, 36],
    theme: 'gold', spawns: [{ type: 'frostWitch', count: 6 }],
    junkChance: 0.34, junkCount: [1, 1], goldMult: 3, uniqueChance: 0.09, unique: 'frost_belt',
    hint: 'Buz üstünde büyü çizimleri.',
  },
  // ---------------- Büyük haritaların doğu uzantıları ----------------
  {
    id: 'forest_moss_hollow', scene: 'forest', name: 'Yosun Çukuru',
    x: 5180, y: 2420, radius: 260, color: '#84cc16', level: [4, 7],
    theme: 'trash', spawns: [{ type: 'sporeling', count: 5 }, { type: 'wolf', count: 3 }],
    junkChance: 0.7, junkCount: [1, 2], goldMult: 1.1, uniqueChance: 0.04, unique: 'moss_crown',
    hint: 'Yaş yosun kokusu ve çürüyen kökler.',
  },
  {
    id: 'forest_lost_caravan', scene: 'forest', name: 'Kayıp Kervan',
    x: 5200, y: 620, radius: 250, color: '#fbbf24', level: [4, 7],
    theme: 'gold', spawns: [{ type: 'goblin', count: 6 }, { type: 'wisp', count: 2 }],
    junkChance: 0.3, junkCount: [1, 1], goldMult: 2.9, uniqueChance: 0.06, unique: 'caravan_ledger',
    hint: 'Kırık tekerlekler ve dağılmış sandıklar.',
  },
  {
    id: 'ruins_silent_library', scene: 'ruins', name: 'Sessiz Kütüphane',
    x: 5280, y: 2820, radius: 260, color: '#c084fc', level: [10, 14],
    theme: 'relic', spawns: [{ type: 'acolyte', count: 4 }, { type: 'boneArcher', count: 3 }],
    junkChance: 0.16, junkCount: [1, 1], goldMult: 1.3, uniqueChance: 0.15, unique: 'archive_ring',
    hint: 'Tozlu raflar ve yırtılmış parşömenler.',
  },
  {
    id: 'ruins_sealed_well', scene: 'ruins', name: 'Mühürlü Kuyu',
    x: 5350, y: 700, radius: 240, color: '#5eead4', level: [9, 14],
    theme: 'mixed', spawns: [{ type: 'wraith', count: 3 }, { type: 'golem', count: 3 }],
    junkChance: 0.42, junkCount: [1, 2], goldMult: 1.7, uniqueChance: 0.09, unique: 'well_talisman',
    hint: 'Taş kuyunun ağzı zincirlerle bağlanmış.',
  },
  {
    id: 'ash_obsidian_rift', scene: 'ash', name: 'Obsidyen Çatlağı',
    x: 5280, y: 2400, radius: 260, color: '#f97316', level: [18, 24],
    theme: 'relic', spawns: [{ type: 'magmaCaster', count: 4 }, { type: 'cinderHound', count: 3 }],
    junkChance: 0.16, junkCount: [1, 1], goldMult: 1.4, uniqueChance: 0.16, unique: 'obsidian_edge',
    hint: 'Siyah camdan yarıklar arasında kızıl ışık.',
  },
  {
    id: 'ash_ember_convoy', scene: 'ash', name: 'Kor Kervanı',
    x: 5350, y: 620, radius: 250, color: '#fbbf24', level: [16, 24],
    theme: 'gold', spawns: [{ type: 'ashRevenant', count: 5 }, { type: 'cinderHound', count: 3 }],
    junkChance: 0.3, junkCount: [1, 1], goldMult: 3.2, uniqueChance: 0.06, unique: 'ember_choker',
    hint: 'Köz hâlâ parlayan araba kalıntıları.',
  },
  {
    id: 'frost_glacier_tomb', scene: 'frost', name: 'Buzul Mezarı',
    x: 5200, y: 2600, radius: 260, color: '#a5f3fc', level: [30, 38],
    theme: 'relic', spawns: [{ type: 'iceGolem', count: 4 }, { type: 'frostWolf', count: 3 }],
    junkChance: 0.14, junkCount: [1, 1], goldMult: 1.6, uniqueChance: 0.17, unique: 'glacier_plate',
    hint: 'Buzun içinde yüzleri seçilen heykeller.',
  },
  {
    id: 'frost_snow_altar', scene: 'frost', name: 'Karla Örtülü Sunak',
    x: 5200, y: 560, radius: 250, color: '#e2e8f0', level: [27, 38],
    theme: 'mixed', spawns: [{ type: 'frostWitch', count: 4 }, { type: 'iceGolem', count: 2 }],
    junkChance: 0.4, junkCount: [1, 2], goldMult: 1.8, uniqueChance: 0.1, unique: 'snow_veil',
    hint: 'Kar altında kalmış basamaklar.',
  },
  // ---------------- Haritanın orta ve güney kuşakları ----------------
  {
    id: 'forest_thorn_maze', scene: 'forest', name: 'Diken Labirenti',
    x: 3400, y: 980, radius: 250, color: '#65a30d', level: [3, 7],
    theme: 'mixed', spawns: [{ type: 'wolf', count: 4 }, { type: 'goblin', count: 3 }],
    junkChance: 0.46, junkCount: [1, 2], goldMult: 1.5, uniqueChance: 0.07, unique: 'thorn_ring',
    hint: 'Dikenlerden örülmüş dar geçitler.',
  },
  {
    id: 'forest_south_marsh', scene: 'forest', name: 'Sisli Bataklık',
    x: 3000, y: 4280, radius: 260, color: '#4d7c0f', level: [4, 7],
    theme: 'trash', spawns: [{ type: 'sporeling', count: 5 }, { type: 'wisp', count: 2 }],
    junkChance: 0.55, junkCount: [1, 2], goldMult: 1.1, uniqueChance: 0.05, unique: 'marsh_boots',
    hint: 'Ayaklarının altında su ve çürük yaprak.',
  },
  {
    id: 'forest_deep_hollow', scene: 'forest', name: 'Kovuk Koru',
    x: 6360, y: 2380, radius: 250, color: '#166534', level: [5, 7],
    theme: 'relic', spawns: [{ type: 'sporeling', count: 4 }, { type: 'wisp', count: 3 }],
    junkChance: 0.14, junkCount: [1, 1], goldMult: 1.3, uniqueChance: 0.1, unique: 'hollow_crown',
    hint: 'Ağaç kovuklarından sızan soluk ışık.',
  },
  {
    id: 'ruins_broken_bridge', scene: 'ruins', name: 'Kırık Köprü',
    x: 3600, y: 2050, radius: 250, color: '#94a3b8', level: [8, 14],
    theme: 'trash', spawns: [{ type: 'skeleton', count: 4 }, { type: 'boneArcher', count: 4 }],
    junkChance: 0.52, junkCount: [1, 2], goldMult: 1.2, uniqueChance: 0.05, unique: 'bridge_helm',
    hint: 'Kırık köprü ayakları ve zincirler.',
  },
  {
    id: 'ruins_east_catacomb', scene: 'ruins', name: 'Doğu Katakombu',
    x: 4200, y: 3680, radius: 260, color: '#a78bfa', level: [9, 14],
    theme: 'mixed', spawns: [{ type: 'skeleton', count: 5 }, { type: 'acolyte', count: 3 }],
    junkChance: 0.35, junkCount: [1, 2], goldMult: 1.7, uniqueChance: 0.08, unique: 'catacomb_lantern',
    hint: 'Toprağa gömülü kemerli geçitler.',
  },
  {
    id: 'ruins_sealed_vault', scene: 'ruins', name: 'Mühürlü Mahzen',
    x: 6320, y: 3860, radius: 250, color: '#5eead4', level: [10, 14],
    theme: 'relic', spawns: [{ type: 'golem', count: 3 }, { type: 'wraith', count: 3 }],
    junkChance: 0.12, junkCount: [1, 1], goldMult: 1.5, uniqueChance: 0.11, unique: 'vault_key',
    hint: 'Taş kapının üstünde üç ayrı mühür.',
  },
  {
    id: 'ash_cinder_wastes', scene: 'ash', name: 'Kor Çölü',
    x: 3600, y: 3040, radius: 270, color: '#ea580c', level: [15, 24],
    theme: 'trash', spawns: [{ type: 'cinderHound', count: 6 }, { type: 'ashRevenant', count: 2 }],
    junkChance: 0.5, junkCount: [1, 2], goldMult: 1.2, uniqueChance: 0.05, unique: 'cinder_charm',
    hint: 'Rüzgârla savrulan sıcak kül.',
  },
  {
    id: 'ash_glass_forest', scene: 'ash', name: 'Camlaşmış Koru',
    x: 4680, y: 4200, radius: 260, color: '#f97316', level: [17, 24],
    theme: 'relic', spawns: [{ type: 'magmaCaster', count: 3 }, { type: 'ashRevenant', count: 4 }],
    junkChance: 0.13, junkCount: [1, 1], goldMult: 1.4, uniqueChance: 0.11, unique: 'glass_blade',
    hint: 'Kumun cam kütlelerine dönüştüğü yer.',
  },
  {
    id: 'ash_north_spire', scene: 'ash', name: 'Kül Kulesi',
    x: 6220, y: 1780, radius: 250, color: '#fbbf24', level: [16, 24],
    theme: 'gold', spawns: [{ type: 'ashRevenant', count: 5 }, { type: 'magmaCaster', count: 2 }],
    junkChance: 0.28, junkCount: [1, 1], goldMult: 3.4, uniqueChance: 0.07, unique: 'spire_hood',
    hint: 'Külle kaplı dev bir kule gövdesi.',
  },
  {
    id: 'frost_frozen_expanse', scene: 'frost', name: 'Donmuş Düzlük',
    x: 3400, y: 3800, radius: 270, color: '#93c5fd', level: [24, 38],
    theme: 'trash', spawns: [{ type: 'frostWolf', count: 8 }],
    junkChance: 0.5, junkCount: [1, 2], goldMult: 1.3, uniqueChance: 0.05, unique: 'frost_gloves',
    hint: 'Ufka kadar uzanan çatlak buz.',
  },
  {
    id: 'frost_aurora_field', scene: 'frost', name: 'Kuzey Işıkları Alanı',
    x: 4600, y: 2200, radius: 260, color: '#67e8f9', level: [28, 38],
    theme: 'relic', spawns: [{ type: 'frostWitch', count: 4 }, { type: 'iceGolem', count: 3 }],
    junkChance: 0.12, junkCount: [1, 1], goldMult: 1.5, uniqueChance: 0.12, unique: 'aurora_ring',
    hint: 'Gökyüzünde dönen yeşil ışıklar.',
  },
  {
    id: 'frost_north_peak', scene: 'frost', name: 'Kuzey Zirvesi',
    x: 6240, y: 2600, radius: 250, color: '#e2e8f0', level: [30, 38],
    theme: 'gold', spawns: [{ type: 'iceGolem', count: 4 }, { type: 'frostWitch', count: 3 }],
    junkChance: 0.3, junkCount: [1, 1], goldMult: 3.3, uniqueChance: 0.07, unique: 'wind_cloak',
    hint: 'Buz merdivenleri göğe doğru kıvrılıyor.',
  },
  // ---------------- Uzak köşe av alanları ----------------
  {
    id: 'forest_lantern_grove', scene: 'forest', name: 'Gölgeli Fener Korusu',
    x: 6420, y: 4580, radius: 250, color: '#fde68a', level: [5, 7],
    theme: 'relic', spawns: [{ type: 'wisp', count: 3 }, { type: 'sporeling', count: 3 }],
    junkChance: 0.12, junkCount: [1, 1], goldMult: 1.4, uniqueChance: 0.11, unique: 'lantern_ring',
    hint: 'Ağaçların arasında sallanan sönük bir fener.',
  },
  {
    id: 'ruins_north_gallery', scene: 'ruins', name: 'Kuzey Galerisi',
    x: 6420, y: 620, radius: 250, color: '#c4b5fd', level: [10, 14],
    theme: 'mixed', spawns: [{ type: 'skeleton', count: 4 }, { type: 'boneArcher', count: 3 }, { type: 'acolyte', count: 2 }],
    junkChance: 0.34, junkCount: [1, 2], goldMult: 1.8, uniqueChance: 0.08, unique: 'gallery_helm',
    hint: 'Kuzeye uzanan sütunlu bir galeri.',
  },
  {
    id: 'ash_glass_sea', scene: 'ash', name: 'Kırık Cam Denizi',
    x: 5300, y: 4560, radius: 260, color: '#67e8f9', level: [18, 24],
    theme: 'trash', spawns: [{ type: 'cinderHound', count: 5 }, { type: 'ashRevenant', count: 3 }],
    junkChance: 0.5, junkCount: [1, 2], goldMult: 1.2, uniqueChance: 0.05, unique: 'glass_boots',
    hint: 'Kumun eriyip camlaştığı geniş bir düzlük.',
  },
  {
    id: 'frost_white_silence', scene: 'frost', name: 'Beyaz Sessizlik',
    x: 3800, y: 4620, radius: 260, color: '#bae6fd', level: [30, 38],
    theme: 'mixed', spawns: [{ type: 'frostWolf', count: 5 }, { type: 'frostWitch', count: 3 }],
    junkChance: 0.38, junkCount: [1, 2], goldMult: 1.7, uniqueChance: 0.09, unique: 'silence_amulet',
    hint: 'Rüzgârın bile sesini kaybettiği beyaz bir çanak.',
  },
  // ---------------- Kadim Alan: Eşik (38-44) ----------------
  {
    id: 'sanctum_threshold', scene: 'sanctum', name: 'Eşik Avlusu',
    x: 250, y: 820, radius: 190, color: '#c084fc', level: [38, 44],
    theme: 'trash', spawns: [{ type: 'runeGuard', count: 6 }, { type: 'voidRift', count: 2 }],
    junkChance: 0.5, junkCount: [1, 2], goldMult: 1.3, uniqueChance: 0.06, unique: 'threshold_sigil',
    hint: 'Kapının iki yanında sıraya dizilmiş rün taşları.',
  },
  {
    id: 'sanctum_gate_watch', scene: 'sanctum', name: 'Kapı Nöbeti',
    x: 700, y: 780, radius: 175, color: '#a78bfa', level: [39, 44],
    theme: 'mixed', spawns: [{ type: 'runeGuard', count: 4 }, { type: 'voidRift', count: 3 }],
    junkChance: 0.4, junkCount: [1, 2], goldMult: 1.6, uniqueChance: 0.08, unique: 'rune_edge',
    hint: 'Nöbetçi mızraklarının bıraktığı çukurlar.',
  },
  {
    id: 'sanctum_rune_ring', scene: 'sanctum', name: 'Rün Çemberi',
    x: 1150, y: 830, radius: 185, color: '#facc15', level: [40, 44],
    theme: 'relic', spawns: [{ type: 'voidRift', count: 5 }, { type: 'runeGuard', count: 2 }],
    junkChance: 0.16, junkCount: [1, 1], goldMult: 1.5, uniqueChance: 0.14, unique: 'void_staff',
    hint: 'Yerde kendi kendine dönen mor bir çember.',
  },
  // ---------------- Kadim Alan: Çekirdek (45-52) ----------------
  {
    id: 'sanctum_core_hall', scene: 'sanctum', name: 'Çekirdek Salonu',
    x: 700, y: 430, radius: 195, color: '#c084fc', level: [45, 52],
    theme: 'gold', spawns: [{ type: 'ancientPriest', count: 3 }, { type: 'runeGuard', count: 4 }],
    junkChance: 0.3, junkCount: [1, 1], goldMult: 3.2, uniqueChance: 0.09, unique: 'priest_mace',
    hint: 'Sunakların arasında biriken altın tozu.',
  },
  {
    id: 'sanctum_core_west', scene: 'sanctum', name: 'Batı Koro Yolu',
    x: 320, y: 520, radius: 200, color: '#818cf8', level: [46, 52],
    theme: 'mixed', spawns: [{ type: 'voidRift', count: 4 }, { type: 'shadowTwin', count: 3 }],
    junkChance: 0.38, junkCount: [1, 2], goldMult: 1.9, uniqueChance: 0.1, unique: 'twin_bow',
    hint: 'Koridor boyunca uzanan ikiz gölgeler.',
  },
  {
    id: 'sanctum_core_east', scene: 'sanctum', name: 'Doğu Muhafız Holü',
    x: 1100, y: 500, radius: 200, color: '#a78bfa', level: [47, 52],
    theme: 'relic', spawns: [{ type: 'runeGuard', count: 4 }, { type: 'ancientPriest', count: 2 }],
    junkChance: 0.15, junkCount: [1, 1], goldMult: 1.7, uniqueChance: 0.13, unique: 'warden_plate',
    hint: 'Duvara gömülü devasa bir göğüslük kabartması.',
  },
  // ---------------- Kadim Alan: Boş Taht (53-60) ----------------
  {
    id: 'sanctum_throne_steps', scene: 'sanctum', name: 'Taht Basamakları',
    x: 300, y: 220, radius: 190, color: '#e9d5ff', level: [53, 60],
    theme: 'trash', spawns: [{ type: 'shadowTwin', count: 5 }, { type: 'ancientPriest', count: 2 }],
    junkChance: 0.44, junkCount: [1, 2], goldMult: 1.8, uniqueChance: 0.07, unique: 'throne_crown',
    hint: 'Basamakların her birinde bir taç izi.',
  },
  {
    id: 'sanctum_throne_shadow', scene: 'sanctum', name: 'Gölge Koridoru',
    x: 1120, y: 230, radius: 190, color: '#7c3aed', level: [54, 60],
    theme: 'relic', spawns: [{ type: 'shadowTwin', count: 4 }, { type: 'voidRift', count: 3 }],
    junkChance: 0.14, junkCount: [1, 1], goldMult: 1.9, uniqueChance: 0.14, unique: 'seal_boots',
    hint: 'Işık burada iki kez kırılıyor.',
  },
  {
    id: 'sanctum_throne_seal', scene: 'sanctum', name: 'Boş Taht Mührü',
    x: 700, y: 170, radius: 185, color: '#fbbf24', level: [55, 60],
    theme: 'gold', spawns: [{ type: 'shadowTwin', count: 3 }, { type: 'ancientPriest', count: 3 }],
    junkChance: 0.28, junkCount: [1, 1], goldMult: 3.4, uniqueChance: 0.11, unique: 'eclipse_amulet',
    hint: 'Tahtın önünde kırılmamış tek mühür.',
  },
];

/**
 * Her av alanının kendi boss'u vardır. Boss, alanda yeterli av yapıldığında
 * (veya avcı nişanıyla çağrıldığında) ortaya çıkar; alanın adını, saldırı
 * desenini ve ganimetini taşır. `type` mevcut yaratık arketipidir; görsel
 * kimlik için renk ve unvan ayrıca uygulanır.
 */
export const SLOT_BOSSES = {
  forest_wolf_den: { name: 'Kanlı Diş', type: 'wolf', level: 7, color: '#b91c1c', accent: '#fecaca', pattern: 'Kan izi bırakır' },
  forest_goblin_camp: { name: 'Grubnak the Hoarder', type: 'goblin', level: 8, color: '#a16207', accent: '#fde68a', pattern: 'Altın saçar, menzilden vurur' },
  forest_spore_grove: { name: 'Spor Ana Kraliçesi', type: 'sporeling', level: 9, color: '#65a30d', accent: '#ecfccb', pattern: 'Yakındaki sporları iyileştirir' },
  forest_moss_hollow: { name: 'Yosun Gömülü', type: 'golem', level: 9, color: '#4d7c0f', accent: '#bef264', pattern: 'Ağır gövde darbesi' },
  forest_lost_caravan: { name: 'Kervan Bekçisi', type: 'skeleton', level: 9, color: '#d6b48a', accent: '#fef3c7', pattern: 'Kalkan arkasından hücum' },
  ruins_bone_pit: { name: 'Kemik Yığını', type: 'skeleton', level: 15, color: '#e2e8f0', accent: '#94a3b8', pattern: 'Kemik mızrağı fırlatır' },
  ruins_altar: { name: 'Sunağın Sesi', type: 'acolyte', level: 16, color: '#7c3aed', accent: '#e9d5ff', pattern: 'Kan bağıyla iyileştirir' },
  ruins_golem_quarry: { name: 'Ocak Golemi', type: 'golem', level: 16, color: '#57534e', accent: '#fbbf24', pattern: 'Taş sarsıntısı' },
  ruins_grave_garden: { name: 'Bahçıvan Hayalet', type: 'wraith', level: 16, color: '#5eead4', accent: '#ccfbf1', pattern: 'Sisten çıkar, kaçar' },
  ruins_silent_library: { name: 'Kör Arşivci', type: 'acolyte', level: 17, color: '#a78bfa', accent: '#ede9fe', pattern: 'Yasak sayfa büyüsü' },
  ruins_sealed_well: { name: 'Kuyu Muhafızı', type: 'golem', level: 17, color: '#0f766e', accent: '#99f6e4', pattern: 'Zincir savurur' },
  ash_hound_run: { name: 'Alfa Kül Tazısı', type: 'cinderHound', level: 25, color: '#9a3412', accent: '#fdba74', pattern: 'Hız tutuşu, kan izi' },
  ash_caster_circle: { name: 'Çemberin Efendisi', type: 'magmaCaster', level: 26, color: '#dc2626', accent: '#fecaca', pattern: 'Geniş alan yakma' },
  ash_revenant_field: { name: 'Kül Devriği', type: 'ashRevenant', level: 25, color: '#7f1d1d', accent: '#fca5a5', pattern: 'Öfke ile slam' },
  ash_obsidian_rift: { name: 'Obsidyen Yürek', type: 'golem', level: 26, color: '#1c1917', accent: '#f97316', pattern: 'Camlaşmış zırh' },
  ash_ember_convoy: { name: 'Kor Kervanbaşı', type: 'ashRevenant', level: 25, color: '#b45309', accent: '#fde68a', pattern: 'Alevli kervan hücumu' },
  frost_den: { name: 'Buzdiş Alfa', type: 'frostWolf', level: 39, color: '#bfdbfe', accent: '#ffffff', pattern: 'Buz hücumu' },
  frost_golem_hall: { name: 'Salon Bekçisi', type: 'iceGolem', level: 40, color: '#93c5fd', accent: '#dbeafe', pattern: 'Donmuş slam' },
  frost_witch_cove: { name: 'Koy Cadısı', type: 'frostWitch', level: 39, color: '#a5f3fc', accent: '#ecfeff', pattern: 'Buz volley\'i' },
  frost_glacier_tomb: { name: 'Buzul Ölüsü', type: 'iceGolem', level: 40, color: '#64748b', accent: '#e0f2fe', pattern: 'Mezar soğuğu' },
  frost_snow_altar: { name: 'Kar Sunağı Ruhu', type: 'frostWitch', level: 40, color: '#e2e8f0', accent: '#ffffff', pattern: 'Kar fırtınası' },
  forest_thorn_maze: { name: 'Diken Ana', type: 'sporeling', level: 9, color: '#3f6212', accent: '#bef264', pattern: 'Diken duvarı örer' },
  forest_south_marsh: { name: 'Bataklık Fısıltısı', type: 'wisp', level: 9, color: '#65a30d', accent: '#d9f99d', pattern: 'Siste kaybolur' },
  forest_deep_hollow: { name: 'Kovuk Bekçisi', type: 'golem', level: 10, color: '#14532d', accent: '#86efac', pattern: 'Kök kalkanı' },
  ruins_broken_bridge: { name: 'Köprü Hayaleti', type: 'wraith', level: 16, color: '#64748b', accent: '#e2e8f0', pattern: 'Zincir köprüsü kurar' },
  ruins_east_catacomb: { name: 'Katakomp Rahibi', type: 'acolyte', level: 17, color: '#6d28d9', accent: '#ddd6fe', pattern: 'Ölüleri uyandırır' },
  ruins_sealed_vault: { name: 'Mahzen Muhafızı', type: 'golem', level: 18, color: '#0f766e', accent: '#99f6e4', pattern: 'Mühürlü yumruk' },
  ash_cinder_wastes: { name: 'Kor Sırtlanı', type: 'cinderHound', level: 26, color: '#9a3412', accent: '#fdba74', pattern: 'Alev izi bırakır' },
  ash_glass_forest: { name: 'Cam Orman Efendisi', type: 'magmaCaster', level: 27, color: '#c2410c', accent: '#fed7aa', pattern: 'Cam yağmuru' },
  ash_north_spire: { name: 'Kule Bekçisi', type: 'ashRevenant', level: 27, color: '#78350f', accent: '#fde68a', pattern: 'Kül hortumu' },
  frost_frozen_expanse: { name: 'Beyaz Sürü Lideri', type: 'frostWolf', level: 40, color: '#bfdbfe', accent: '#ffffff', pattern: 'Sürüyle hücum' },
  frost_aurora_field: { name: 'Kuzey Işığı Cadısı', type: 'frostWitch', level: 41, color: '#67e8f9', accent: '#cffafe', pattern: 'Işık halkası' },
  frost_north_peak: { name: 'Zirve Golemi', type: 'iceGolem', level: 42, color: '#93c5fd', accent: '#eff6ff', pattern: 'Buz kırılması' },
  forest_lantern_grove: { name: 'Fener Bekçisi', type: 'wisp', level: 10, color: '#facc15', accent: '#fef9c3', pattern: 'Işıkla kör eder' },
  ruins_north_gallery: { name: 'Galeri Muhafızı', type: 'boneArcher', level: 18, color: '#a78bfa', accent: '#ede9fe', pattern: 'Sütunlar arasından nişan alır' },
  ash_glass_sea: { name: 'Cam Denizi Devi', type: 'ashRevenant', level: 28, color: '#0e7490', accent: '#a5f3fc', pattern: 'Cam kırığı yağmuru' },
  frost_white_silence: { name: 'Sessizlik Ruhu', type: 'frostWitch', level: 42, color: '#e0f2fe', accent: '#ffffff', pattern: 'Sessiz büyü' },
  sanctum_threshold: { name: 'Eşik Bekçisi Orvun', type: 'runeGuard', level: 44, color: '#8b5cf6', accent: '#ede9fe', pattern: 'Kalkan çevirir, arkadan vurulmalı' },
  sanctum_gate_watch: { name: 'Nöbetçi Kethar', type: 'runeGuard', level: 45, color: '#7c3aed', accent: '#ddd6fe', pattern: 'Mızrak hücumu ve sersemletme' },
  sanctum_rune_ring: { name: 'Çemberin Sesi', type: 'voidRift', level: 46, color: '#6d28d9', accent: '#c4b5fd', pattern: 'Yer çeker, alan hasarı bırakır' },
  sanctum_core_hall: { name: 'Başrahip Selune', type: 'ancientPriest', level: 52, color: '#d97706', accent: '#fef3c7', pattern: 'Müttefikleri kutsar, önce öldürülmeli' },
  sanctum_core_west: { name: 'Batı İkizi', type: 'shadowTwin', level: 52, color: '#4c1d95', accent: '#c4b5fd', pattern: 'Son yeteneğini kopyalar' },
  sanctum_core_east: { name: 'Hol Muhafızı Durgan', type: 'runeGuard', level: 53, color: '#9333ea', accent: '#f3e8ff', pattern: 'Ağır slam, kalkan kırma' },
  sanctum_throne_steps: { name: 'Basamak Gölgesi', type: 'shadowTwin', level: 58, color: '#3b0764', accent: '#a78bfa', pattern: 'Gölgeden çıkar, hızla vurur' },
  sanctum_throne_shadow: { name: 'Gölge Koruyucusu', type: 'shadowTwin', level: 59, color: '#2e1065', accent: '#8b5cf6', pattern: 'İkiye bölünür, ikisi de vurur' },
  sanctum_throne_seal: { name: 'Boş Taht Bekçisi', type: 'throneWarden', level: 60, color: '#a855f7', accent: '#f3e8ff', pattern: '%60 tahtı kapatır, %30 iki ikiz çağırır' },
};

export function slotBossFor(spot) {
  if (!spot) return null;
  const def = SLOT_BOSSES[spot.id];
  return def ? { ...def, spotId: spot.id } : null;
}

export const HUNT_SPOT_BY_ID = Object.fromEntries(HUNT_SPOTS.map((spot) => [spot.id, spot]));

export function spotsFor(sceneId) {
  return HUNT_SPOTS.filter((spot) => spot.scene === sceneId);
}
