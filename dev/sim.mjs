/**
 * Denge ve ekonomi simülasyonu (headless).
 *
 * Oyun kodu tarayıcıda çalışır ama bu betik yalnızca saf veri ve formülleri
 * kullanır: sınıf tabanları, yaratık arketipleri, XP eğrisi ve eşya değerleri.
 * Amaç: seviye bandı başına "saatte kaç öldürme / XP / altın" ve "seviye
 * başına kaç öldürme" değerlerini görünür kılmak ve sessiz bozulmaları
 * (aşırı yavaş seviye, patlamış altın, değersiz kademe) yakalamak.
 *
 * Kullanım: node dev/sim.mjs
 */

import { CLASSES, xpNeeded } from '../js/data/classes.js';
import { MONSTER_TYPES, createMonster } from '../js/data/monsters.js';
import { generateItem, computeItemValue, TIER_LEVELS, getItemStats } from '../js/data/items.js';
import { EQUIP_DROP_CHANCE, POTION_DROP_CHANCE } from '../js/systems/loot.js';
import { mitigation } from '../js/systems/balance.js';
import { kryptRunReward } from '../js/systems/dungeon.js';

// Tehlike değerleri sahnelerin gerçek `danger` değerleridir (scenes.js):
// orman 1 · harabeler 1.5 · kül 2.15 · donmuş 3.1 · kadim 3.6.
const BANDS = [
  { level: 1, danger: 1, regen: 1 },
  { level: 10, danger: 1.5, regen: 0.65 },
  { level: 20, danger: 2.15, regen: 0.42 },
  { level: 30, danger: 3.1, regen: 0.26 },
  { level: 40, danger: 3.6, regen: 0.35 },
  { level: 50, danger: 3.6, regen: 0.35 },
  { level: 60, danger: 3.6, regen: 0.35 },
];

const CLASS = 'warrior';
const cls = CLASSES[CLASS];

/** Kademeye uygun yaygın ekipman varsayımı: silah + zırh + miğfer. */
function gearAt(level) {
  const tier = TIER_LEVELS.filter((entry) => entry <= level).length - 1;
  const weapon = generateItem({ level, rarity: 'common', baseId: `sword_t${Math.max(0, tier)}` })
    || generateItem({ level, rarity: 'common' });
  const totals = { attack: 0, crit: 0, speed: 0, hp: 0, armor: 0 };
  for (const slot of ['weapon', 'armor', 'helm', 'boots', 'belt']) {
    const item = slot === 'weapon' ? weapon : generateItem({ level, rarity: 'common' });
    if (!item) continue;
    for (const [stat, value] of Object.entries(getItemStats(item))) {
      if (totals[stat] !== undefined) totals[stat] += value;
    }
  }
  return totals;
}

/**
 * Tek bir eşya zarı ±%20 DPS oynatabiliyor; bantları tek zarla kıyaslamak
 * sahte düşüşler üretiyordu. Beklenen ekipmanı 9 zarla örnekle.
 */
const gearCache = new Map();
function averageGear(level, samples = 9) {
  if (gearCache.has(level)) return gearCache.get(level);
  const totals = { attack: 0, crit: 0, speed: 0, hp: 0, armor: 0 };
  for (let i = 0; i < samples; i += 1) {
    const gear = gearAt(level);
    for (const key of Object.keys(totals)) totals[key] += gear[key] / samples;
  }
  gearCache.set(level, totals);
  return totals;
}

function playerDps(level) {
  const gear = averageGear(level);
  const attack = (cls.attack + cls.attackPerLevel * (level - 1) + gear.attack) * 1.08;
  const crit = Math.min(60, cls.crit + gear.crit);
  const interval = Math.max(0.35, cls.attackInterval / (1 + gear.speed / 100));
  return (attack * (1 + (crit / 100) * 0.55)) / interval;
}

/** Oyuncunun bant seviyesindeki canı ve zırhı (yaygın ekipmanla). */
function playerDefense(level) {
  const gear = averageGear(level);
  return {
    maxHp: cls.hp + cls.hpPerLevel * (level - 1) + gear.hp,
    armor: cls.armor + cls.armorPerLevel * (level - 1) + gear.armor,
  };
}

function vulnerableDps(level) {
  const gear = averageGear(level);
  const attack = (cls.attack + cls.attackPerLevel * (level - 1) + gear.attack) * 1.08;
  const crit = Math.min(75, cls.crit + gear.crit);
  const interval = Math.max(0.35, cls.attackInterval / (1 + gear.speed / 100));
  return (attack * (1 + (crit / 100) * 1.1)) / interval;
}

/**
 * Av adayları: kendi seviye aralığı bu banda değen yaratıklar + düşük
 * seviyeli olup haritada ölçeklenerek yükseltilenler (50-60 bantları için
 * oyun da böyle yapıyor).
 */
function monstersFor(level) {
  return Object.values(MONSTER_TYPES).filter((type) => {
    if (type.boss) return false;
    const [min, max] = type.levelRange;
    if (level >= min - 2 && level <= max + 6) return true;
    return level >= 45 && min <= 45;
  });
}

/** Kademe başına yaygın eşyanın eskici değeri (ganimet geliri için). */
function junkValueAt(level) {
  const tier = Math.max(0, TIER_LEVELS.filter((entry) => entry <= level).length - 1);
  let total = 0;
  const samples = 9;
  for (let i = 0; i < samples; i += 1) {
    const item = generateItem({ level, rarity: 'common', baseId: `sword_t${tier}` }) || generateItem({ level, rarity: 'common' });
    total += computeItemValue(item);
  }
  return (total / samples) * 0.4;
}

function simulateBand(band) {
  const dps = playerDps(band.level);
  const defense = playerDefense(band.level);
  const rows = [];
  for (const type of monstersFor(band.level)) {
    // Oyun yaratığı kendi seviye aralığında doğurur; sim de aynı sınırı kullanır.
    const level = Math.min(type.levelRange[1], Math.max(type.levelRange[0], band.level));
    const monster = createMonster(type.id, level, 0, 0, { danger: band.danger });
    if (!monster) continue;
    // Oyunun gerçek zırh azaltması (saldıran seviyesi dahil), kopyası değil.
    const mitigated = Math.max(1, dps * mitigation(monster.armor, level));
    const ttk = monster.maxHp / mitigated;
    const kills = 3600 / (ttk + 1.4); // + yaklaşma/hedef seçme payı
    const xp = kills * monster.xp;
    const gold = kills * ((monster.gold[0] + monster.gold[1]) / 2) * (1 + monster.level * 0.06);
    // Gelen hasar: yaratığın saniyedeki vuruşu, oyuncu zırhından geçtikten sonra.
    const monsterDps = (monster.attack / Math.max(0.2, monster.interval))
      * mitigation(defense.armor, monster.level);
    const ttd = defense.maxHp / Math.max(0.01, monsterDps);
    rows.push({ type: type.id, ttk, kills, xp, gold, monsterDps, ttd });
  }
  const ranked = rows.sort((a, b) => b.xp - a.xp).slice(0, 3);
  if (!ranked.length) return null;
  const best = ranked[0];
  // Üç en iyi avın ortalaması: tek bir şanslı yaratığa bağlı dalgalanmayı kırar.
  const kills = ranked.reduce((sum, row) => sum + row.kills, 0) / ranked.length;
  const junk = junkValueAt(band.level) * EQUIP_DROP_CHANCE.normal * 0.5;
  // Savaş içi yenilenme: temel %1,6/sn × bölge çarpanı × 0,25 (savaş içi).
  const regenDps = defense.maxHp * 0.016 * (band.regen || 1) * 0.25;
  const netDps = Math.max(0.01, best.monsterDps - regenDps);
  // Bir avın can maliyeti ve bunun kaç iksire denk geldiği (iksir %38 iyileştirir).
  const potionsPerFight = (netDps * best.ttk) / (defense.maxHp * 0.38);
  return {
    type: best.type,
    ttk: best.ttk,
    ttd: best.ttd,
    monsterDps: best.monsterDps,
    potionsPerFight,
    kills,
    xp: kills * (ranked.reduce((sum, row) => sum + row.xp / (row.kills || 1), 0) / ranked.length),
    gold: kills * (ranked.reduce((sum, row) => sum + row.gold / (row.kills || 1), 0) / ranked.length) + kills * junk * 0.4,
  };
}

function gearValueCurve() {
  return TIER_LEVELS.map((level, index) => {
    const item = generateItem({ level, rarity: 'common', baseId: `sword_t${index}` })
      || generateItem({ level, rarity: 'common' });
    return { level, value: computeItemValue(item), attack: getItemStats(item).attack || 0 };
  });
}

const failures = [];
const warnings = [];
const rows = BANDS.map((band) => {
  const best = simulateBand(band);
  const need = xpNeeded(band.level);
  const killsPerLevel = best ? need / best.xp * 3600 / 3600 * 3600 / 3600 : 0;
  const levelKills = best ? need / (best.xp / best.kills) : 0;
  return { band, best, need, levelKills, xpPerHour: best?.xp || 0, goldPerHour: best?.gold || 0, killsPerLevel, dps: playerDps(band.level) };
});

console.log('Sv | DPS  | en iyi av        | TTK   | TTD   | dayanma | iksir/av | iksir/saat | XP/saat    | Altın/saat | Sv başına öldürme');
console.log('---+------+------------------+-------+-------+---------+----------+------------+------------+------------+------------------');
for (const row of rows) {
  const { band, best } = row;
  // dayanma = ölmeden kaç avı bitirebileceğin (TTD / TTK); 3'ün altı riskli.
  const survive = best && best.ttk > 0 ? best.ttd / best.ttk : 0;
  const potionsPerHour = (best?.potionsPerFight || 0) * (best?.kills || 0);
  console.log(
    `${String(band.level).padStart(2)} | ${String(Math.round(row.dps)).padStart(4)} | ${String(best?.type || '—').padEnd(16)} | ${(best?.ttk || 0).toFixed(1).padStart(5)} | ${(best?.ttd || 0).toFixed(1).padStart(5)} | ${survive.toFixed(1).padStart(7)} | ${(best?.potionsPerFight || 0).toFixed(2).padStart(8)} | ${String(Math.round(potionsPerHour)).padStart(10)} | ${String(Math.round(row.xpPerHour)).padStart(10)} | ${String(Math.round(row.goldPerHour)).padStart(10)} | ${row.levelKills.toFixed(1).padStart(16)}`,
  );
}

// --- Zindan (Kript) vs açık dünya ---
// Koşu süresi varsayımı: 3 kat × 110 sn = 330 sn. Ödüller dungeon.js'ten
// okunur, burada tekrar edilmez.
const KRYPT_RUN_SECONDS = 330;
console.log('\nZindan | Sv | XP/koşu | XP/saat | açık dünya oranı | Altın/koşu | Altın/saat | oran');
console.log('-------+----+---------+---------+------------------+------------+------------+-----');
for (const row of rows) {
  const reward = kryptRunReward(row.band.level, 0, 1);
  const xpHour = reward.xp * (3600 / KRYPT_RUN_SECONDS);
  const goldHour = reward.gold * (3600 / KRYPT_RUN_SECONDS);
  const xpRatio = row.xpPerHour > 0 ? xpHour / row.xpPerHour : 0;
  const goldRatio = row.goldPerHour > 0 ? goldHour / row.goldPerHour : 0;
  console.log(`Kript  | ${String(row.band.level).padStart(2)} | ${String(reward.xp).padStart(7)} | ${String(Math.round(xpHour)).padStart(7)} | ${xpRatio.toFixed(2).padStart(16)} | ${String(reward.gold).padStart(10)} | ${String(Math.round(goldHour)).padStart(10)} | ${goldRatio.toFixed(2).padStart(4)}`);
  if (row.band.level >= 30 && xpRatio < 0.45) failures.push(`Sv ${row.band.level}: Kript XP/saat açık dünyanın %${Math.round(xpRatio * 100)}'i — zindan ceza`);
  if (row.band.level >= 30 && xpRatio > 2.2) warnings.push(`Sv ${row.band.level}: Kript XP/saat açık dünyanın ${xpRatio.toFixed(1)} katı — zindan zorunlu hale geliyor`);
  if (row.band.level >= 30 && goldRatio > 2.2) warnings.push(`Sv ${row.band.level}: Kript altın/saat açık dünyanın ${goldRatio.toFixed(1)} katı`);
}

// --- Eşya değeri eğrisi ---
console.log('\nKademe | Sv | Silah saldırısı | Değer');
console.log('-------+----+-----------------+-----------');
let prevValue = 0;
for (const entry of gearValueCurve()) {
  console.log(`${String(TIER_LEVELS.indexOf(entry.level) + 1).padStart(6)} | ${String(entry.level).padStart(2)} | ${String(entry.attack).padStart(15)} | ${entry.value}`);
  if (entry.value <= prevValue) failures.push(`kademe ${entry.level}: eşya değeri artmıyor (${prevValue} → ${entry.value})`);
  prevValue = entry.value;
}

// --- Eşikler ---
const impossible = rows.filter((row) => !row.best);
if (impossible.length) failures.push(`${impossible.length} seviye bandında av bulunamadı`);

for (let i = 1; i < rows.length; i += 1) {
  const prev = rows[i - 1];
  const cur = rows[i];
  if (cur.xpPerHour < prev.xpPerHour * 0.9) {
    failures.push(`Sv ${cur.band.level}: XP/saat düşüyor (${Math.round(prev.xpPerHour)} → ${Math.round(cur.xpPerHour)})`);
  }
  if (cur.goldPerHour < prev.goldPerHour * 0.9) {
    // Altın eğrisi dalgalanabilir (yüksek seviyede TTK uzuyor); sert hata değil,
    // ayar gerektiren bir sinyal olarak raporlanır.
    warnings.push(`Sv ${cur.band.level}: altın/saat düşüyor (${Math.round(prev.goldPerHour)} → ${Math.round(cur.goldPerHour)})`);
  }
}

for (const row of rows) {
  const survive = row.best && row.best.ttk > 0 ? row.best.ttd / row.best.ttk : 0;
  // Tek bir av sırasında ölüm: potansiyel, kaçınma ve iksir yok sayılırsa bile
  // oyuncu tek avda yere seriliyorsa o bant oynanamaz.
  if (survive > 0 && survive < 1) failures.push(`Sv ${row.band.level}: tek avda ölüm riski (dayanma ${survive.toFixed(2)})`);
  else if (survive > 0 && survive < 2.5) warnings.push(`Sv ${row.band.level}: av başına dayanma düşük (${survive.toFixed(2)})`);
  // İksir sürdürülebilirliği: normal yaratık başına düşen iksir miktarı.
  const potionUsage = (row.best?.potionsPerFight || 0);
  if (potionUsage > 0.25) {
    warnings.push(`Sv ${row.band.level}: av başına ${potionUsage.toFixed(2)} iksir gerekiyor, damla ${POTION_DROP_CHANCE.toFixed(2)}`);
  }
  if (row.levelKills > 2000) failures.push(`Sv ${row.band.level}: seviye başına ${Math.round(row.levelKills)} öldürme çok yüksek`);
  if (row.levelKills < 2) failures.push(`Sv ${row.band.level}: seviye başına ${row.levelKills.toFixed(1)} öldürme çok düşük`);
  if (row.goldPerHour > 5_000_000) failures.push(`Sv ${row.band.level}: altın/saat ${Math.round(row.goldPerHour)} — ekonomi şişkin`);
}

const dropSummary = Object.entries(EQUIP_DROP_CHANCE).map(([k, v]) => `${k} %${Math.round(v * 100)}`).join(' · ');
console.log(`\nEkipman düşme: ${dropSummary}`);
console.log(`Vurgulu (crit) DPS referansı: Sv60 ≈ ${Math.round(vulnerableDps(60))}`);

if (warnings.length) {
  console.warn('\nUyarılar:');
  for (const warning of warnings) console.warn(` ! ${warning}`);
}

if (failures.length) {
  console.error('\nSIM_FAIL');
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log('\nSIM_OK');
