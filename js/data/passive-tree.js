/**
 * Pasif yetenek ağacı.
 *
 * Path of Exile / Last Epoch tarzı: düğümler birbirine bağlıdır, bir düğümü
 * açmadan ardındakine ulaşılamaz. Dört kol vardır (Savaş, Savunma, Çeviklik,
 * Odak); her kol küçük düğümlerden notable'lara, oradan da bir keystone'a
 * çıkar. Keystone'lar güçlü ama bedelli seçimlerdir.
 *
 * Koordinatlar 0–1000 arasıdır; arayüz bu uzayı SVG ve yüzdelik konumlarla
 * çizer. `effects` değerleri DERECE BAŞINA verilen bonustur.
 */

export const TREE_BRANCHES = {
  war: { name: 'Savaş', color: '#fb923c', icon: '⚔️' },
  guard: { name: 'Savunma', color: '#60a5fa', icon: '🛡️' },
  swift: { name: 'Çeviklik', color: '#4ade80', icon: '💨' },
  arcana: { name: 'Odak', color: '#c084fc', icon: '🔮' },
};

export const EFFECT_META = {
  attackPct: { label: 'saldırı gücü', suffix: '%' },
  hpPct: { label: 'maksimum can', suffix: '%' },
  armorPct: { label: 'zırh', suffix: '%' },
  manaPct: { label: 'maksimum mana', suffix: '%' },
  attackSpeedPct: { label: 'saldırı hızı', suffix: '%' },
  moveSpeedPct: { label: 'hareket hızı', suffix: '%' },
  crit: { label: 'kritik şansı', suffix: '%' },
  critDamage: { label: 'kritik hasarı', suffix: '%' },
  damageReduction: { label: 'gelen hasar azaltması', suffix: '%' },
  abilityPower: { label: 'yetenek hasarı', suffix: '%' },
  cooldownReduction: { label: 'bekleme süresi azaltması', suffix: '%' },
  lifesteal: { label: 'can emme', suffix: '%' },
  thorns: { label: 'diken hasarı', suffix: '%' },
  healPower: { label: 'şifa gücü', suffix: '%' },
  manaRegen: { label: 'mana yenilenmesi', suffix: '/sn' },
};

/**
 * kind: 'root' | 'minor' | 'notable' | 'keystone'
 * req: hepsinin en az 1 derecesi gerekir.
 * reqAny: listedekilerden en az birinin 1 derecesi gerekir.
 * cost: her derecenin fiyatı.
 */
export const TREE_NODES = [
  {
    id: 'core', branch: 'core', kind: 'root', name: 'Gezgin Ruhu',
    x: 500, y: 730, cost: 0, maxRank: 1, req: [], reqAny: [], effects: {},
    flavor: 'Bütün yollar buradan başlar.',
  },

  // ---------------- Savaş (kuzey) ----------------
  {
    id: 'war_edge', branch: 'war', kind: 'minor', name: 'Keskin Kenar',
    x: 88, y: 630, cost: 3, maxRank: 5, req: ['core'], effects: { attackPct: 2 },
  },
  {
    id: 'war_wrist', branch: 'war', kind: 'minor', name: 'Bilek Gücü',
    x: 212, y: 630, cost: 3, maxRank: 5, req: ['core'], effects: { attackSpeedPct: 1 },
  },
  {
    id: 'war_power', branch: 'war', kind: 'minor', name: 'Öz Güç',
    ring: 1, slot: 0, x: 150, y: 630, cost: 3, maxRank: 4, req: ['core'], effects: { attackPct: 1.5 },
  },
  {
    id: 'war_focus', branch: 'war', kind: 'minor', name: 'Nişan Gözü',
    x: 150, y: 510, cost: 4, maxRank: 3, req: [], reqAny: ['war_edge', 'war_wrist'], effects: { crit: 1.5 },
  },
  {
    id: 'war_harvest', branch: 'war', kind: 'notable', name: 'Kan Hasadı',
    x: 85, y: 390, cost: 5, maxRank: 3, req: ['war_edge'], effects: { lifesteal: 1.5 },
  },
  {
    id: 'war_heavy', branch: 'war', kind: 'notable', name: 'Ağır Vuruş',
    x: 215, y: 390, cost: 5, maxRank: 3, req: ['war_wrist'], effects: { critDamage: 5 },
  },
  {
    id: 'war_roar', branch: 'war', kind: 'notable', name: 'Savaş Narası',
    x: 150, y: 270, cost: 6, maxRank: 2, req: ['war_focus'], effects: { abilityPower: 4 },
  },
  {
    id: 'war_bloodoath', branch: 'war', kind: 'notable', name: 'Kan Yemini',
    ring: 4, slot: -1, x: 85, y: 270, cost: 5, maxRank: 3, req: ['war_power'], reqAny: ['war_harvest', 'war_heavy'],
    effects: { lifesteal: 2 },
  },
  {
    id: 'war_execution', branch: 'war', kind: 'notable', name: 'İnfaz',
    ring: 4, slot: 1, x: 215, y: 270, cost: 5, maxRank: 3, req: ['war_power'], reqAny: ['war_harvest', 'war_heavy'],
    effects: { critDamage: 8 },
  },
  {
    id: 'war_keystone', branch: 'war', kind: 'keystone', name: 'Ölümüne',
    x: 150, y: 150, cost: 12, maxRank: 1, req: ['war_roar'], reqAny: ['war_harvest', 'war_heavy'],
    effects: { attackPct: 25, lifesteal: 4, hpPct: -10 },
    flavor: 'Canını ortaya koyan, kılıcını daha derin savurur.',
  },

  // ---------------- Savunma (batı) ----------------
  {
    id: 'guard_skin', branch: 'guard', kind: 'minor', name: 'Kalın Deri',
    x: 321, y: 630, cost: 3, maxRank: 5, req: ['core'], effects: { hpPct: 1.5 },
  },
  {
    id: 'guard_plate', branch: 'guard', kind: 'minor', name: 'Plaka',
    x: 445, y: 630, cost: 3, maxRank: 5, req: ['core'], effects: { armorPct: 2 },
  },
  {
    id: 'guard_vigor', branch: 'guard', kind: 'minor', name: 'Dayanıklılık',
    ring: 1, slot: 0, x: 383, y: 630, cost: 3, maxRank: 4, req: ['core'], effects: { armorPct: 1.5 },
  },
  {
    id: 'guard_cover', branch: 'guard', kind: 'minor', name: 'Siper',
    x: 383, y: 510, cost: 4, maxRank: 3, req: [], reqAny: ['guard_skin', 'guard_plate'], effects: { damageReduction: 1.2 },
  },
  {
    id: 'guard_thorns', branch: 'guard', kind: 'notable', name: 'Diken Zırhı',
    x: 318, y: 390, cost: 5, maxRank: 3, req: ['guard_skin'], effects: { thorns: 2 },
  },
  {
    id: 'guard_flow', branch: 'guard', kind: 'notable', name: 'Sebat',
    x: 448, y: 390, cost: 5, maxRank: 3, req: ['guard_plate'], effects: { manaRegen: 0.6 },
  },
  {
    id: 'guard_wall', branch: 'guard', kind: 'notable', name: 'Kale Duvarları',
    x: 383, y: 270, cost: 6, maxRank: 2, req: ['guard_cover'], effects: { armorPct: 6 },
  },
  {
    id: 'guard_resolve', branch: 'guard', kind: 'notable', name: 'Metanet',
    ring: 4, slot: -1, x: 318, y: 270, cost: 5, maxRank: 3, req: ['guard_vigor'], reqAny: ['guard_thorns', 'guard_flow'],
    effects: { damageReduction: 1.5 },
  },
  {
    id: 'guard_bulwark', branch: 'guard', kind: 'notable', name: 'Siper Duvarı',
    ring: 4, slot: 1, x: 448, y: 270, cost: 5, maxRank: 3, req: ['guard_vigor'], reqAny: ['guard_thorns', 'guard_flow'],
    effects: { hpPct: 4 },
  },
  {
    id: 'guard_keystone', branch: 'guard', kind: 'keystone', name: 'Taş Yürek',
    x: 383, y: 150, cost: 12, maxRank: 1, req: ['guard_wall'], reqAny: ['guard_thorns', 'guard_flow'],
    effects: { damageReduction: 10, hpPct: 15, attackSpeedPct: -8 },
    flavor: 'Taş yavaş vurur ama asla yorulmaz.',
  },

  // ---------------- Çeviklik (doğu) ----------------
  {
    id: 'swift_step', branch: 'swift', kind: 'minor', name: 'Hafif Adım',
    x: 555, y: 630, cost: 3, maxRank: 5, req: ['core'], effects: { moveSpeedPct: 1 },
  },
  {
    id: 'swift_hand', branch: 'swift', kind: 'minor', name: 'Hızlı El',
    x: 679, y: 630, cost: 3, maxRank: 5, req: ['core'], effects: { attackSpeedPct: 1 },
  },
  {
    id: 'swift_balance', branch: 'swift', kind: 'minor', name: 'Denge',
    ring: 1, slot: 0, x: 617, y: 630, cost: 3, maxRank: 4, req: ['core'], effects: { moveSpeedPct: 1.2 },
  },
  {
    id: 'swift_reflex', branch: 'swift', kind: 'minor', name: 'Refleks',
    x: 617, y: 510, cost: 4, maxRank: 3, req: [], reqAny: ['swift_step', 'swift_hand'], effects: { crit: 1.2 },
  },
  {
    id: 'swift_leap', branch: 'swift', kind: 'notable', name: 'Sıçrayış',
    x: 552, y: 390, cost: 5, maxRank: 3, req: ['swift_step'], effects: { moveSpeedPct: 2 },
  },
  {
    id: 'swift_aim', branch: 'swift', kind: 'notable', name: 'İsabet',
    x: 682, y: 390, cost: 5, maxRank: 3, req: ['swift_hand'], effects: { critDamage: 4 },
  },
  {
    id: 'swift_wind', branch: 'swift', kind: 'notable', name: 'Rüzgârda',
    x: 617, y: 270, cost: 6, maxRank: 2, req: ['swift_reflex'], effects: { attackSpeedPct: 5 },
  },
  {
    id: 'swift_precision', branch: 'swift', kind: 'notable', name: 'Keskin Nişan',
    ring: 4, slot: -1, x: 552, y: 270, cost: 5, maxRank: 3, req: ['swift_balance'], reqAny: ['swift_leap', 'swift_aim'],
    effects: { crit: 3 },
  },
  {
    id: 'swift_tempo', branch: 'swift', kind: 'notable', name: 'Tempo',
    ring: 4, slot: 1, x: 682, y: 270, cost: 5, maxRank: 3, req: ['swift_balance'], reqAny: ['swift_leap', 'swift_aim'],
    effects: { attackSpeedPct: 3 },
  },
  {
    id: 'swift_keystone', branch: 'swift', kind: 'keystone', name: 'Cam Topuk',
    x: 617, y: 150, cost: 12, maxRank: 1, req: ['swift_wind'], reqAny: ['swift_leap', 'swift_aim'],
    effects: { moveSpeedPct: 12, crit: 12, hpPct: -8 },
    flavor: 'Kırılgansın; ama kimse sana yetişemiyor.',
  },

  // ---------------- Odak (güney) ----------------
  {
    id: 'arcana_well', branch: 'arcana', kind: 'minor', name: 'Derin Kuyu',
    x: 788, y: 630, cost: 3, maxRank: 5, req: ['core'], effects: { manaPct: 1.8 },
  },
  {
    id: 'arcana_flow', branch: 'arcana', kind: 'minor', name: 'Akış',
    x: 912, y: 630, cost: 3, maxRank: 5, req: ['core'], effects: { manaRegen: 0.5 },
  },
  {
    id: 'arcana_spark', branch: 'arcana', kind: 'minor', name: 'Kıvılcım',
    ring: 1, slot: 0, x: 850, y: 630, cost: 3, maxRank: 4, req: ['core'], effects: { abilityPower: 1.5 },
  },
  {
    id: 'arcana_focus', branch: 'arcana', kind: 'minor', name: 'Odak',
    x: 850, y: 510, cost: 4, maxRank: 3, req: [], reqAny: ['arcana_well', 'arcana_flow'], effects: { abilityPower: 2 },
  },
  {
    id: 'arcana_hand', branch: 'arcana', kind: 'notable', name: 'Şifa Eli',
    x: 785, y: 390, cost: 5, maxRank: 3, req: ['arcana_well'], effects: { healPower: 4 },
  },
  {
    id: 'arcana_mind', branch: 'arcana', kind: 'notable', name: 'Hızlı Zihin',
    x: 915, y: 390, cost: 5, maxRank: 2, req: ['arcana_flow'], effects: { cooldownReduction: 3 },
  },
  {
    id: 'arcana_power', branch: 'arcana', kind: 'notable', name: 'Büyü Gücü',
    x: 850, y: 270, cost: 6, maxRank: 2, req: ['arcana_focus'], effects: { abilityPower: 6 },
  },
  {
    id: 'arcana_current', branch: 'arcana', kind: 'notable', name: 'Akım',
    ring: 4, slot: -1, x: 785, y: 270, cost: 5, maxRank: 3, req: ['arcana_spark'], reqAny: ['arcana_hand', 'arcana_mind'],
    effects: { manaRegen: 0.8 },
  },
  {
    id: 'arcana_echo', branch: 'arcana', kind: 'notable', name: 'Yankı',
    ring: 4, slot: 1, x: 915, y: 270, cost: 5, maxRank: 3, req: ['arcana_spark'], reqAny: ['arcana_hand', 'arcana_mind'],
    effects: { cooldownReduction: 2 },
  },
  {
    id: 'arcana_keystone', branch: 'arcana', kind: 'keystone', name: 'Arkan Ateşi',
    x: 850, y: 150, cost: 12, maxRank: 1, req: ['arcana_power'], reqAny: ['arcana_hand', 'arcana_mind'],
    effects: { abilityPower: 20, cooldownReduction: 8, hpPct: -8 },
    flavor: 'Büyü bedenini yer; geriye saf ışık kalır.',
  },
];

/**
 * Mevcut düğümlerin halka/kol konumu. Arayüz bu alanlardan konum üretir;
 * yeni düğümler ring/slot değerlerini kendi tanımlarında taşır.
 */
const RING_LAYOUT = {
  war_edge: [1, -1], war_wrist: [1, 1], war_focus: [2, 0],
  war_harvest: [3, -1], war_heavy: [3, 1], war_roar: [4, 0], war_keystone: [5, 0],
  guard_skin: [1, -1], guard_plate: [1, 1], guard_cover: [2, 0],
  guard_thorns: [3, -1], guard_flow: [3, 1], guard_wall: [4, 0], guard_keystone: [5, 0],
  swift_step: [1, -1], swift_hand: [1, 1], swift_reflex: [2, 0],
  swift_leap: [3, -1], swift_aim: [3, 1], swift_wind: [4, 0], swift_keystone: [5, 0],
  arcana_well: [1, -1], arcana_flow: [1, 1], arcana_focus: [2, 0],
  arcana_hand: [3, -1], arcana_mind: [3, 1], arcana_power: [4, 0], arcana_keystone: [5, 0],
};
for (const node of TREE_NODES) {
  const pos = RING_LAYOUT[node.id];
  if (!pos) continue;
  node.ring = pos[0];
  node.slot = pos[1];
}

export const TREE_BY_ID = Object.fromEntries(TREE_NODES.map((node) => [node.id, node]));

export const ROOT_NODE_ID = 'core';

/** Düğümün tek derecelik etkisini okunur metne çevirir. */
export function effectLine(node, ranks = 1, perRank = true) {
  const entries = Object.entries(node.effects || {});
  if (!entries.length) return node.kind === 'root' ? 'Yol ağzı; puan harcamaz.' : '';
  return entries.map(([key, value]) => {
    const meta = EFFECT_META[key] || { label: key, suffix: '' };
    const total = value * (perRank ? ranks : 1);
    const sign = total > 0 ? '+' : '';
    const rounded = Math.round(total * 10) / 10;
    return `${meta.label} ${sign}${rounded}${meta.suffix}`;
  }).join(' · ');
}

export function nodeCost(node) {
  return Math.max(0, Number(node?.cost) || 0);
}

/** Ağacın tüm derecelerini doldurmanın toplam maliyeti (denge göstergesi). */
export function treeTotalCost() {
  return TREE_NODES.reduce((sum, node) => sum + nodeCost(node) * node.maxRank, 0);
}
