import { chance, randInt } from '../utils.js';

export const MATERIALS = {
  forge: {
    id: 'forge',
    name: 'Demir Cevheri',
    icon: '⛏',
    color: '#cbd5e1',
    desc: '+ basımı için gerekli. Demirci\'den de satın alınabilir.',
    shopPrice: 200,
  },
  essence: {
    id: 'essence',
    name: 'Efsun Tozu',
    icon: '✴',
    color: '#c084fc',
    desc: 'Eşyaya yeni bir efsun (bonus özellik) ekler. Çok nadir düşer.',
    shopPrice: null,
  },
  evo: {
    id: 'evo',
    name: 'Evrim Kristali',
    icon: '💎',
    color: '#fb923c',
    desc: '+10 eşyayı evrimleştirir. Son derece nadir düşer.',
    shopPrice: null,
  },
  melt: {
    id: 'melt',
    name: 'Ergitme Özü',
    icon: '🔩',
    color: '#fbbf24',
    desc: "Demirci'de eşya eritilerek kazanılır. Taş birleştirmede ve taş sökmelerde kullanılır.",
    shopPrice: null,
  },
  ward: {
    id: 'ward',
    name: 'Örs Mührü',
    icon: '🧿',
    color: '#7dd3fc',
    desc: '+ basımı başarısız olduğunda eşyanın kırılmasını önler ve tükenir. Normal yaratıklarda çok seyrek, bosslarda daha sık düşer.',
    shopPrice: null,
  },
  ink: {
    id: 'ink',
    name: 'Efsun Mürekkebi',
    icon: '🖋',
    color: '#38bdf8',
    desc: 'Eşyanın kilitsiz efsunlarını yeniden çeker. Kilitli efsunlara dokunmaz. Nadir düşer.',
    shopPrice: null,
  },
  lock: {
    id: 'lock',
    name: 'Kilit Mührü',
    icon: '🔐',
    color: '#f472b6',
    desc: 'Bir efsunu kilitler. Kilitlemede ve her yeniden efsunda harcanır. Son derece nadir düşer.',
    shopPrice: null,
  },
};

// Normal yaratıklarda düşüş şansları (efsun/evrim bilinçli olarak çok düşük)
const BASE_RATES = {
  forge: 0.14,
  essence: 0.018,
  evo: 0.0025,
  melt: 0.01,
};

/**
 * Örs Mührü: demircide eşyayı kırılmadan koruyan tek kullanımlık nadir
 * malzeme. Normal avda neredeyse yok; elit ve bosslarda belirgin şekilde
 * daha sık düşer, böylece riskli + basımı ancak emekle finanse edilir.
 */
export const WARD_RATES = { normal: 0.002, elite: 0.008, boss: 0.04 };

/**
 * Efsun malzemeleri: mürekkep yeniden efsunlar, kilit mühürü efsunu korur.
 * Kilit mühürü bilinçli olarak çok daha seyrek; kilitlemek gerçek bir yatırım.
 */
export const ENCHANT_RATES = {
  ink: { normal: 0.006, elite: 0.05, boss: 0.35 },
  lock: { normal: 0.0008, elite: 0.005, boss: 0.02 },
};

/**
 * Malzeme düşüşü. `bonusPct` Talih/Miras gibi kaynaklardan gelen yüzdelik
 * artıştır; her türün şansını artırır, asla %100'ü aşmaz.
 */
export function rollMaterials(monster, bonusPct = 0) {
  const results = { forge: 0, essence: 0, evo: 0, melt: 0, ward: 0, ink: 0, lock: 0 };
  const boost = 1 + Math.max(0, Number(bonusPct) || 0) / 100;
  const kind = monster.boss ? 'boss' : monster.elite ? 'elite' : 'normal';
  if (chance(Math.min(1, WARD_RATES[kind] * boost))) results.ward = 1;
  for (const key of ['ink', 'lock']) {
    if (chance(Math.min(1, ENCHANT_RATES[key][kind] * boost))) results[key] = 1;
  }
  if (monster.boss) {
    results.forge = randInt(2, 4);
    results.melt = randInt(1, 2);
    if (chance(Math.min(1, 0.7 * boost))) results.essence = 1;
    if (chance(Math.min(1, 0.3 * boost))) results.evo = 1;
    return results;
  }
  if (chance(Math.min(1, BASE_RATES.forge * boost))) results.forge = 1;
  if (chance(Math.min(1, BASE_RATES.essence * boost))) results.essence = 1;
  if (chance(Math.min(1, BASE_RATES.evo * boost))) results.evo = 1;
  if (chance(Math.min(1, BASE_RATES.melt * boost))) results.melt = 1;
  return results;
}

export function materialCount(player, key) {
  return Math.max(0, Math.floor(player.materials?.[key] || 0));
}
