import { CLASSES, xpNeeded } from '../data/classes.js';
import { EQUIP_SLOTS, INVENTORY_SIZE } from '../config.js';
import { enchantBonuses, ensureEnchants, getItemStats, generateItem } from '../data/items.js';
import { ensureGems, emptyPouch, ensureSockets, gemBonuses } from '../systems/gems.js';
import { clamp, round1 } from '../utils.js';
import { PLAYER_MOVE_SPEED } from '../config.js';
import { createProgress, ensureProgress } from '../systems/progress.js';
import { normalizeAppearance } from '../ui/appearance.js';
import { synergyInfo } from '../systems/mastery.js';
import { ensureSkills, skillBonuses } from '../systems/skills.js';
import { clanBonuses, ensureClan } from '../systems/clan.js';
import { LOADOUT_SIZE } from '../data/actives.js';
import { resonanceInfo } from '../systems/resonance.js';
import { blessingBonuses } from '../systems/blessings.js';
import { huntAttackPct } from '../systems/hunt.js';
import { setBonuses } from '../systems/sets.js';
import { addRevivalXp, ensureRevival, revivalBonuses } from '../systems/revival.js';
import { enchantSynergyInfo } from '../systems/enchant-synergy.js';

function emptyEquipment() {
  const equipment = {};
  for (const slot of EQUIP_SLOTS) equipment[slot] = null;
  return equipment;
}

/** Her sınıf için başlangıç silahı ve zırhı: ilk seviyeler artık daha adil. */
const STARTER_GEAR = {
  warrior: { weapon: 'sword_t0', armor: 'heavy_armor_t0' },
  ranger: { weapon: 'bow_t0', armor: 'leather_armor_t0' },
  mage: { weapon: 'staff_t0', armor: 'cloth_armor_t0' },
  healer: { weapon: 'mace_t0', armor: 'cloth_armor_t0' },
};

function starterEquipment(cls) {
  const equipment = emptyEquipment();
  const picks = STARTER_GEAR[cls] || STARTER_GEAR.warrior;
  for (const [slot, baseId] of Object.entries(picks)) {
    const item = generateItem({ level: 1, rarity: 'common', baseId });
    if (item) equipment[slot] = item;
  }
  return equipment;
}

export function createPlayer({ name, cls }) {
  const player = {
    name,
    cls,
    level: 1,
    xp: 0,
    gold: 200,
    potions: 2,
    materials: { forge: 2, essence: 0, evo: 0, melt: 0, ward: 0, ink: 0, lock: 0 },
    gems: emptyPouch(),
    hp: 1,
    mana: 1,
    x: 700,
    y: 970,
    facing: 1,
    equipment: starterEquipment(cls),
    inventory: [],
    listings: [],
    party: [],
    kills: 0,
    cooldowns: new Array(LOADOUT_SIZE).fill(0),
    buffs: {
      atkUntil: 0, atkAmount: 0, windUntil: 0, critBonus: 0,
      armorUntil: 0, armorAmount: 0, evadeUntil: 0,
      focusUntil: 0, focusBonus: 0, leechUntil: 0, leechAmount: 0,
    },
    shield: { amount: 0, until: 0 },
    status: {},
    combatTimer: 0,
    mercyUntil: 0,
    moveTarget: null,
    target: null,
    attackCd: 0,
    potionCd: 0,
    regenTick: 0,
    attackAnim: 0,
    // Kombo döngüsü: her temel vuruşta adım ilerler (görsel/işitsel katman).
    attackAnimMax: 0.18,
    // Animasyonun iptal edilemeyen kısmı (saniye); kaçış/yetenek sonrasını keser.
    swingLock: 0,
    strikeCount: 0,
    comboStep: 0,
    attackStep: null,
    swingArc: 0.55,
    swingRadius: 1,
    progress: createProgress(),
  };
  player.progress.appearance = normalizeAppearance(null, cls);
  ensureSkills(player);
  recalcStats(player);
  player.hp = player.stats.maxHp;
  player.mana = player.stats.maxMana;
  return player;
}

export function equipmentTotals(player) {
  const totals = {
    attack: 0, hp: 0, armor: 0, crit: 0, speed: 0, moveSpeed: 0, manaRegen: 0,
    lifesteal: 0, thorns: 0, healPower: 0,
  };
  for (const slot of EQUIP_SLOTS) {
    const item = player.equipment[slot];
    if (!item) continue;
    const stats = getItemStats(item);
    for (const [stat, value] of Object.entries(stats)) {
      if (totals[stat] !== undefined) totals[stat] += value;
    }
    for (const [effect, value] of Object.entries(item.effects || {})) {
      if (totals[effect] !== undefined) totals[effect] += value;
    }
    for (const [effect, value] of Object.entries(gemBonuses(item).effects)) {
      if (totals[effect] !== undefined) totals[effect] += value;
    }
    for (const [effect, value] of Object.entries(enchantBonuses(item).effects)) {
      if (totals[effect] !== undefined) totals[effect] += value;
    }
  }
  return totals;
}

export function recalcStats(player) {
  const cls = CLASSES[player.cls];
  const eq = equipmentTotals(player);
  const lvl = player.level;
  // Takım sinerjisi + ustalık: küçük ama kalıcı çarpanlar.
  const synergy = synergyInfo(player);
  const bonus = synergy.bonuses;
  player.synergy = synergy;
  // Beceri ağacı bonusları küçük ve sınırlıdır (sistem tarafında cap'lenir).
  const skills = skillBonuses(player);
  player.skillBonuses = skills;
  // Kademe rezonansı + av koleksiyonu + geç oyun kutsamaları.
  const resonance = resonanceInfo(player);
  player.resonance = resonance;
  const blessings = blessingBonuses(player);
  player.blessingBonuses = blessings;
  const huntPct = huntAttackPct(player.progress);
  // Sv60 sonrası Miras bonusları: puanlar harcandıkça kalıcı ve tavanlıdır.
  const revival = revivalBonuses(player);
  player.revival = revival;
  // Takım bonusları (2/4/5 parça): küçük çarpanlar, tek kademe atlamanın yerini tutmaz.
  const setB = setBonuses(player);
  player.setBonuses = setB;
  player.sets = setB;
  // Efsun uyumu: aynı efsunun 3/6 parçada birikmesi küçük yüzde bonusu açar.
  const enchantSyn = enchantSynergyInfo(player);
  player.enchantSynergy = enchantSyn;
  const speedBonus = eq.speed + skills.attackSpeedPct;
  const moveBonus = eq.moveSpeed + skills.moveSpeedPct + (resonance.bonuses.moveSpeedPct || 0);
  const attackPct = skills.attackPct / 100 + (resonance.bonuses.attackPct || 0) / 100 + huntPct / 100 + blessings.damagePct / 100 + revival.attackPct / 100 + enchantSyn.bonuses.attackPct / 100;
  const armorPct = skills.armorPct / 100 + (resonance.bonuses.armorPct || 0) / 100 + revival.armorPct / 100 + enchantSyn.bonuses.armorPct / 100;
  const clan = clanBonuses(ensureClan(player));
  const hpPct = skills.hpPct / 100 + (resonance.bonuses.hpPct || 0) / 100 + clan.hpPct / 100 + revival.hpPct / 100 + enchantSyn.bonuses.hpPct / 100;
  const stats = {
    maxHp: Math.round((cls.hp + cls.hpPerLevel * (lvl - 1) + eq.hp) * (1 + bonus.hp + hpPct + setB.hpPct / 100)),
    maxMana: Math.round((cls.mana + cls.manaPerLevel * (lvl - 1)) * (1 + skills.manaPct / 100)),
    attack: round1((cls.attack + cls.attackPerLevel * (lvl - 1) + eq.attack) * (1 + bonus.damage + attackPct + setB.damagePct / 100)),
    armor: round1((cls.armor + cls.armorPerLevel * (lvl - 1) + eq.armor) * (1 + bonus.armor + armorPct + setB.armorPct / 100)),
    crit: round1(Math.min(75, cls.crit + eq.crit + skills.crit + setB.crit + enchantSyn.bonuses.crit)),
    critDamage: round1(skills.critDamage),
    damageReduction: round1(Math.min(45, skills.damageReduction + (resonance.bonuses.damageReduction || 0) + blessings.damageReduction)),
    abilityPower: round1(skills.abilityPower),
    cooldownReduction: round1(Math.min(35, skills.cooldownReduction)),
    speed: round1(speedBonus),
    range: cls.range,
    attackInterval: round1(Math.max(0.35, cls.attackInterval / (1 + speedBonus / 100))),
    moveSpeed: round1(PLAYER_MOVE_SPEED * (1 + moveBonus / 100 + setB.moveSpeedPct / 100)),
    manaRegen: round1(eq.manaRegen + skills.manaRegen + setB.manaRegen),
  };
  player.stats = stats;
  player.effects = {
    lifesteal: round1(eq.lifesteal + skills.lifesteal),
    thorns: round1(eq.thorns + skills.thorns + setB.thorns),
    healPower: round1(eq.healPower + skills.healPower + setB.healPower),
  };
  player.hp = clamp(player.hp ?? stats.maxHp, 0, stats.maxHp);
  player.mana = clamp(player.mana ?? stats.maxMana, 0, stats.maxMana);
  return stats;
}

export function addItem(player, item) {
  if (player.inventory.length >= INVENTORY_SIZE) return false;
  player.inventory.push(item);
  return true;
}

export function removeItemById(player, itemId) {
  const index = player.inventory.findIndex((item) => item.id === itemId);
  if (index === -1) return null;
  return player.inventory.splice(index, 1)[0];
}

export function equipItem(player, item) {
  const slot = item.slot;
  const previous = player.equipment[slot] || null;
  player.equipment[slot] = item;
  return previous;
}

export function unequipSlot(player, slot) {
  const item = player.equipment[slot];
  if (!item) return null;
  if (player.inventory.length >= INVENTORY_SIZE) return null;
  player.equipment[slot] = null;
  player.inventory.push(item);
  return item;
}

export function serializePlayer(player) {
  return {
    name: player.name,
    cls: player.cls,
    level: player.level,
    xp: player.xp,
    gold: player.gold,
    potions: player.potions,
    materials: player.materials,
    gems: player.gems,
    hp: player.hp,
    mana: player.mana,
    x: Math.round(player.x),
    y: Math.round(player.y),
    equipment: player.equipment,
    inventory: player.inventory,
    listings: player.listings,
    party: player.party,
    kills: player.kills,
    progress: player.progress,
  };
}

function normalizeItem(item, slot = null) {
  if (!item || !item.stats) return null;
  if (slot && item.slot !== slot) return null;
  item.effects = item.effects || {};
  item.upgrade = Number(item.upgrade) || 0;
  item.evolved = !!item.evolved;
  item.level = Math.max(1, Number(item.level) || 1);
  // Eski kayıtlarda efsun değerleri temel statlara işlenmişti; liste yoksa
  // boş başlar ve o eski bonuslar eşyanın parçası olarak kalır.
  ensureEnchants(item);
  ensureSockets(item);
  return item;
}

export function hydratePlayer(data) {
  if (!data || !data.cls || !CLASSES[data.cls]) return null;
  const player = createPlayer({ name: data.name || 'Gezgin', cls: data.cls });
  player.level = Math.max(1, Math.min(60, Number(data.level) || 1));
  // Eski kayıtlarda biriken taşma XP'si kırpılır; Sv 60 barı MAKS'ta kalır.
  const xpCap = player.level >= 60 ? xpNeeded(60) : Number.MAX_SAFE_INTEGER;
  player.xp = Math.min(xpCap, Math.max(0, Number(data.xp) || 0));
  player.gold = Math.max(0, Number(data.gold) || 0);
  player.potions = Math.max(0, Number(data.potions) || 0);
  player.x = Number.isFinite(data.x) ? data.x : 700;
  player.y = Number.isFinite(data.y) ? data.y : 970;
  player.kills = Math.max(0, Number(data.kills) || 0);
  player.materials = {
    forge: Math.max(0, Number(data.materials?.forge) || 0),
    essence: Math.max(0, Number(data.materials?.essence) || 0),
    evo: Math.max(0, Number(data.materials?.evo) || 0),
    melt: Math.max(0, Number(data.materials?.melt) || 0),
    ward: Math.max(0, Number(data.materials?.ward) || 0),
    ink: Math.max(0, Number(data.materials?.ink) || 0),
    lock: Math.max(0, Number(data.materials?.lock) || 0),
  };
  player.gems = data.gems || emptyPouch();
  ensureGems(player);

  const equipment = emptyEquipment();
  if (data.equipment && typeof data.equipment === 'object') {
    for (const slot of EQUIP_SLOTS) {
      const item = normalizeItem(data.equipment[slot], slot);
      if (item) equipment[slot] = item;
    }
  }
  const hasGear = EQUIP_SLOTS.some((slot) => equipment[slot]);
  // Eski kayıtlarda ekipman boşsa başlangıç ekipmanı verilir (göç kolaylığı).
  player.equipment = hasGear ? equipment : starterEquipment(player.cls);
  player.inventory = Array.isArray(data.inventory)
    ? data.inventory.map((item) => normalizeItem(item)).filter(Boolean).slice(0, INVENTORY_SIZE)
    : [];
  player.listings = Array.isArray(data.listings)
    ? data.listings.filter((entry) => entry && entry.item && Number(entry.price) > 0)
    : [];
  player.party = Array.isArray(data.party)
    ? data.party.filter((id) => typeof id === 'string').slice(0, 3)
    : [];

  // Geriye dönük uyumluluk: eski kayıtta progress yoksa varsayılanlarla tamamlanır.
  player.progress = data.progress && typeof data.progress === 'object' ? data.progress : createProgress();
  ensureProgress(player);
  // Sv60'ta biriken eski XP tek seferde Miras havuzuna aktarılır; aksi hâlde
  // güncellemeden önce ulaşılan XP sessizce kaybolurdu.
  const revival = ensureRevival(player);
  if (player.level >= 60 && !revival.seeded) {
    revival.seeded = true;
    const legacyXp = Math.max(0, player.xp);
    player.xp = 0;
    if (legacyXp > 0) addRevivalXp(player, legacyXp);
  }
  ensureSkills(player);
  // Beceri çubuğu 9 yuva: eski kayıtlardaki kısa bekleme dizisi tamamlanır.
  player.cooldowns = Array.from({ length: LOADOUT_SIZE }, (_, i) => Math.max(0, Number(data.cooldowns?.[i]) || 0));

  recalcStats(player);
  const savedHp = Number(data.hp);
  const savedMana = Number(data.mana);
  player.hp = Number.isFinite(savedHp) && savedHp > 0 ? clamp(savedHp, 1, player.stats.maxHp) : player.stats.maxHp;
  player.mana = Number.isFinite(savedMana) ? clamp(savedMana, 0, player.stats.maxMana) : player.stats.maxMana;
  return player;
}
