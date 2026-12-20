import { MAX_UPGRADE, STAT_META } from '../config.js';
import {
  addEnchant, computeItemValue, ensureEnchants, evolveItem, itemTitle,
  ENCHANT_MAX, EFFECT_META, rollEnchant,
} from '../data/items.js';
import { MATERIALS, materialCount } from '../data/materials.js';
import { recalcStats } from '../core/player.js';
import {
  FUSE_COST, fuseGem, meltItem, socketGem, unsocketGem,
} from './gems.js';
import { chance } from '../utils.js';

// index = hedef + seviyesi. Kırılma riski eklendiği için eski eğriden biraz
// daha cömert: +10 hâlâ %36, ama +9'a kadar düşüş daha yumuşak.
const UPGRADE_CHANCE = [0, 1, 0.97, 0.93, 0.87, 0.8, 0.72, 0.64, 0.55, 0.46, 0.36];

/**
 * Güvenli basım: başarısız olsa bile eşya kırılmaz. Bedeli daha yüksek altın,
 * ekstra cevher ve düşük başarı şansıdır; yani riski tamamen satın almak
 * mümkün ama pahalıdır.
 */
export const SAFE_UPGRADE = { goldMult: 1.6, extraForge: 1, chancePenalty: 0.12, minChance: 0.2 };

/** Toplu eritmenin dokunmadığı alt sınır: yalnızca sıradan/sıradışı, +sız eşya. */
export const BULK_MELT_RARITIES = ['common', 'uncommon'];

/**
 * Eşya kademesi çarpanı: Sv60'ta altın akışı saatte ~145 bin olduğu için
 * düz maliyetle +10 basmak dakikalar içinde bitiyordu. Kademe başına %45
 * ekleyerek demirci geç oyunda da anlamlı bir altın sarnıcı kalır.
 */
export function forgeTier(level = 1) {
  return 1 + Math.floor(Math.max(1, level) / 20) * 0.45;
}

export function upgradeCost(item, { safe = false } = {}) {
  const next = (item.upgrade || 0) + 1;
  const level = Math.max(1, item.level || 1);
  // Maliyet eşya seviyesi, + kademesi ve eşya kademesiyle birlikte büyür.
  let gold = (40 + next * 45) * (1 + level * 0.12) * (1 + next * 0.12) * forgeTier(level);
  let forge = 1 + Math.floor(next / 4);
  const base = UPGRADE_CHANCE[next] ?? 0;
  let chanceValue = base;
  if (safe) {
    gold *= SAFE_UPGRADE.goldMult;
    forge += SAFE_UPGRADE.extraForge;
    chanceValue = Math.max(SAFE_UPGRADE.minChance, base - SAFE_UPGRADE.chancePenalty);
  }
  return {
    gold: Math.round(gold),
    forge,
    chance: chanceValue,
    baseChance: base,
    breakChance: 1 - chanceValue,
    safe,
    next,
  };
}

export function enchantCost(item) {
  const level = Math.max(1, item.level || 1);
  const current = (item.enchants || []).length || item.enchantCount || 0;
  return {
    gold: Math.round((250 + current * 250) * (1 + level * 0.08) * forgeTier(level)),
    essence: 1,
    current,
    max: ENCHANT_MAX,
  };
}

/**
 * Yeniden efsunlama bedeli: altın + 1 Efsun Mürekkebi, ayrıca kilitli her
 * efsun için 1 Kilit Mührü. Kilit pahalıdır çünkü iyi bir efsunu korur.
 */
export function rerollCost(item, lockedCount = 0) {
  const level = Math.max(1, item?.level || 1);
  return {
    gold: Math.round((450 + (item?.upgrade || 0) * 120 + (item?.enchantCount || 0) * 200)
      * (1 + level * 0.1) * forgeTier(level)),
    ink: 1,
    lock: Math.max(0, Math.floor(lockedCount)),
  };
}

function enchantText(entry) {
  const meta = STAT_META[entry.stat] || EFFECT_META[entry.stat] || {};
  return `T${entry.tier} +${entry.value}${meta.suffix || ''} ${meta.label || entry.stat}`;
}

/** Demir cevheri dükkân fiyatı oyuncu seviyesiyle artar (sonsuz ucuz tedarik yok). */
export function forgeStonePrice(player) {
  return Math.round(MATERIALS.forge.shopPrice * (1 + Math.max(1, player?.level || 1) * 0.05));
}

/** Evrim tek seferlik ama geç oyun eşyasında daha pahalı olmalı. */
export function evolveCost(item) {
  const level = Math.max(1, item?.level || 1);
  return { gold: 2000 + Math.round(level) * 250, evo: 1 };
}

/**
 * Başarısız + basımı eşyayı gerçekten yok eder. Oyuncunun iki koruması var:
 *   - Güvenli Basım: pahalı, başarı şansı düşük, ama eşya asla kırılmaz.
 *   - Örs Mührü: yalnızca kırılma anında harcanan nadir malzeme.
 * Sıra: güvenli basım > mühür > kırılma. Mühür boşa harcanmaz.
 */
export function attemptUpgrade(game, item, options = {}) {
  const player = game.player;
  if (!item) return { ok: false, message: 'Önce bir eşya seç.' };
  if (item.evolved) return { ok: false, message: 'Evrimleşmiş eşyalar geliştirilemez.' };
  if ((item.upgrade || 0) >= MAX_UPGRADE) return { ok: false, message: `Eşya zaten +${MAX_UPGRADE} sınırında. Evrimleştirmeyi dene.` };
  const safe = !!options.safe;
  const useWard = options.ward !== false;
  const cost = upgradeCost(item, { safe });
  if (player.gold < cost.gold) return { ok: false, message: `Yeterli altın yok (${cost.gold} gerekli).` };
  if (materialCount(player, 'forge') < cost.forge) return { ok: false, message: `Yeterli Demir Cevheri yok (${cost.forge} gerekli).` };

  player.gold -= cost.gold;
  player.materials.forge -= cost.forge;
  const success = chance(cost.chance);
  let message;
  let destroyed = false;
  let warded = false;
  if (success) {
    item.upgrade = (item.upgrade || 0) + 1;
    message = `${item.name} +${item.upgrade} seviyesine yükseldi!`;
  } else if (safe) {
    message = `Geliştirme başarısız oldu; güvenli basım eşyayı korudu.`;
  } else if (useWard && materialCount(player, 'ward') > 0) {
    player.materials.ward -= 1;
    warded = true;
    message = `Geliştirme başarısız! Örs Mührü parçalandı, ${item.name} korundu.`;
  } else {
    destroyed = true;
    message = `Geliştirme başarısız! ${itemTitle(item)} kırıldı ve yok oldu.`;
  }

  if (!destroyed) {
    item.value = computeItemValue(item);
    refreshItemOwner(game, item);
  } else {
    destroyItem(game, item);
  }

  game.ui.toast(message, success ? 'good' : destroyed ? 'bad' : 'warn');
  game.chat.system(`[Demirci] ${message} (-${cost.gold} altın, -${cost.forge} cevher${warded ? ', -1 mühür' : ''})`);
  if (destroyed && (item.rarity === 'epic' || item.rarity === 'legendary')) {
    game.chat.loot(`${player.name} adlı oyuncunun ${item.name} eşyası demirci ocağında kırıldı.`);
  }
  game.save();
  game.forgeUI.refresh();
  return { ok: true, success, destroyed, warded, message };
}

/** Eşyayı çantadan ve kuşanılmış slotlardan siler; statları yeniden hesaplar. */
function destroyItem(game, item) {
  const player = game.player;
  const index = player.inventory.findIndex((entry) => entry.id === item.id);
  if (index !== -1) player.inventory.splice(index, 1);
  let wasEquipped = false;
  for (const slot of Object.keys(player.equipment || {})) {
    if (player.equipment[slot] && player.equipment[slot].id === item.id) {
      player.equipment[slot] = null;
      wasEquipped = true;
    }
  }
  if (wasEquipped) {
    recalcStats(player);
    game.hud?.refresh?.();
  }
  game.inventoryUI?.render?.();
}

export function attemptEnchant(game, item) {
  const player = game.player;
  if (!item) return { ok: false, message: 'Önce bir eşya seç.' };
  if (ensureEnchants(item).length >= ENCHANT_MAX) {
    return { ok: false, message: `Bu eşyada zaten ${ENCHANT_MAX} efsun var. Yeniden Efsunla ile değiştir.` };
  }
  const cost = enchantCost(item);
  if (player.gold < cost.gold) return { ok: false, message: `Yeterli altın yok (${cost.gold} gerekli).` };
  if (materialCount(player, 'essence') < 1) return { ok: false, message: 'Efsun Tozu gerekli. Bu malzeme çok nadir düşer.' };

  player.gold -= cost.gold;
  player.materials.essence -= 1;
  const enchant = addEnchant(item);
  if (!enchant) return { ok: false, message: 'Efsun eklenemedi.' };
  refreshItemOwner(game, item);
  const message = `${itemTitle(item)} efsunlandı: ${enchantText(enchant)}.`;
  game.ui.toast(message, 'good');
  game.chat.system(`[Demirci] ${message} (-${cost.gold} altın, -1 toz)`);
  game.save();
  game.forgeUI.refresh();
  return { ok: true, enchant, message };
}

/**
 * Efsunu kilitler/açar. Kilitleme 1 Kilit Mührü harcar; açmak ücretsizdir ama
 * harcanan mühür geri gelmez. İki efsunun ikisi birden kilitlenemez, yoksa
 * yeniden efsunlanacak bir şey kalmaz.
 */
export function toggleEnchantLock(game, item, enchantId) {
  const player = game.player;
  if (!item) return { ok: false, message: 'Önce bir eşya seç.' };
  const list = ensureEnchants(item);
  const enchant = list.find((entry) => entry.id === enchantId);
  if (!enchant) return { ok: false, message: 'Efsun bulunamadı.' };
  if (enchant.locked) {
    enchant.locked = false;
    game.save();
    game.forgeUI.refresh();
    return { ok: true, locked: false, message: `T${enchant.tier} efsunun kilidi açıldı.` };
  }
  const lockedCount = list.filter((entry) => entry.locked).length;
  if (list.length < 2) {
    return { ok: false, message: 'Kilitlemek için en az iki efsun gerekir.' };
  }
  if (lockedCount > list.length - 2) {
    return { ok: false, message: 'En az bir efsun kilitsiz kalmalı.' };
  }
  if (materialCount(player, 'lock') < 1) {
    return { ok: false, message: 'Kilit Mührü gerekli. Bu malzeme son derece nadir düşer.' };
  }
  player.materials.lock -= 1;
  enchant.locked = true;
  const message = `T${enchant.tier} ${STAT_META[enchant.stat]?.label || EFFECT_META[enchant.stat]?.label || enchant.stat} efsunu kilitlendi (-1 Kilit Mührü).`;
  game.ui.toast(message, 'good');
  game.chat.system(`[Demirci] ${message}`);
  game.save();
  game.forgeUI.refresh();
  return { ok: true, locked: true, message };
}

/**
 * Yeniden efsunlama: yalnızca kilitsiz efsunlar yeniden çekilir. Her denemede
 * 1 Efsun Mürekkebi, ayrıca kilitli her efsun için 1 Kilit Mührü harcanır.
 * Kilitli efsunun stat/kademe/değeri değişmez.
 */
export function attemptReroll(game, item) {
  const player = game.player;
  if (!item) return { ok: false, message: 'Önce bir eşya seç.' };
  const list = ensureEnchants(item);
  if (!list.length) return { ok: false, message: 'Bu eşyada efsun yok. Önce Efsun Tozu ile efsun ekle.' };
  const locked = list.filter((entry) => entry.locked);
  const cost = rerollCost(item, locked.length);
  if (player.gold < cost.gold) return { ok: false, message: `Yeterli altın yok (${cost.gold} gerekli).` };
  if (materialCount(player, 'ink') < cost.ink) {
    return { ok: false, message: 'Efsun Mürekkebi gerekli. Bu malzeme nadir düşer.' };
  }
  if (cost.lock && materialCount(player, 'lock') < cost.lock) {
    return { ok: false, message: `${cost.lock} Kilit Mührü gerekli (elinde ${materialCount(player, 'lock')}); kilitli efsunu korumak için her yeniden efsunda harcanır.` };
  }

  player.gold -= cost.gold;
  player.materials.ink -= cost.ink;
  if (cost.lock) player.materials.lock -= cost.lock;

  const changed = [];
  for (const entry of list) {
    if (entry.locked) continue;
    const rolled = rollEnchant(item.level || 1);
    entry.stat = rolled.stat;
    entry.tier = rolled.tier;
    entry.value = rolled.value;
    changed.push(entry);
  }
  item.value = computeItemValue(item);
  refreshItemOwner(game, item);
  const summary = changed.map(enchantText).join(' · ');
  const message = `${itemTitle(item)} yeniden efsunlandı: ${summary}.${locked.length ? ` (${locked.length} kilitli efsun korundu)` : ''}`;
  game.ui.toast(message, locked.length ? 'warn' : 'good');
  game.chat.system(`[Demirci] ${message} (-${cost.gold} altın, -${cost.ink} mürekkep${cost.lock ? `, -${cost.lock} kilit` : ''})`);
  game.save();
  game.forgeUI.refresh();
  return { ok: true, changed: changed.length, locked: locked.length, message };
}

export function attemptEvolve(game, item) {
  const player = game.player;
  if (!item) return { ok: false, message: 'Önce bir eşya seç.' };
  if (item.evolved) return { ok: false, message: 'Bu eşya zaten evrimleşmiş.' };
  if ((item.upgrade || 0) < MAX_UPGRADE) return { ok: false, message: `Evrim için eşya +${MAX_UPGRADE} olmalı.` };
  const cost = evolveCost(item);
  if (player.gold < cost.gold) return { ok: false, message: `Yeterli altın yok (${cost.gold} gerekli).` };
  if (materialCount(player, 'evo') < 1) return { ok: false, message: 'Evrim Kristali gerekli. Bu malzeme son derece nadir düşer.' };

  player.gold -= cost.gold;
  player.materials.evo -= 1;
  evolveItem(item);
  refreshItemOwner(game, item);
  const message = `Evrim tamamlandı: ${item.name} yeni bir güç uyandırdı!`;
  game.ui.toast(message, 'legendary');
  game.chat.loot(`${player.name} adlı oyuncu ${item.name} eşyasını evrimleştirdi!`);
  game.save();
  game.forgeUI.refresh();
  return { ok: true, message };
}

export function buyForgeStone(game) {
  const player = game.player;
  const price = forgeStonePrice(player);
  if (player.gold < price) return { ok: false, message: `Yeterli altın yok (${price} gerekli).` };
  player.gold -= price;
  player.materials.forge += 1;
  game.ui.toast(`1 Demir Cevheri satın alındı (-${price} altın).`, 'good');
  game.save();
  game.forgeUI.refresh();
  return { ok: true };
}

// ---------- Ergitme, taş yuvaları ve taş birleştirme ----------
// Ağır veri işi gems.js'te; burada yalnızca oyuncu/arayüz tazelemesi yapılır.

function afterGearChange(game) {
  recalcStats(game.player);
  game.hud.refresh();
  game.inventoryUI.render();
  game.forgeUI.refresh();
  game.save();
}

export function meltEquipment(game, item) {
  const result = meltItem(game.player, item);
  if (!result.ok) {
    game.ui.toast(result.message, 'warn');
    return result;
  }
  afterGearChange(game);
  game.ui.toast(result.message, 'good');
  game.chat.system(`[Demirci] ${result.message}`);
  return result;
}

/**
 * Toplu eritme: çantadaki değersiz eşyaları tek tıkla öze çevirir.
 * Yalnızca BULK_MELT_RARITIES içindeki, basılmamış ve evrimleşmemiş eşyalara
 * dokunur; yükseltilmiş veya nadir bir eşya asla kazara eritilmez.
 */
export function meltJunk(game) {
  const player = game.player;
  const targets = player.inventory.filter((item) => item
    && BULK_MELT_RARITIES.includes(item.rarity)
    && !(item.upgrade || 0)
    && !item.evolved);
  if (!targets.length) return { ok: false, message: 'Eritilecek sıradan eşya yok.' };

  let amount = 0;
  let count = 0;
  let gems = 0;
  for (const item of targets) {
    const result = meltItem(player, item);
    if (!result.ok) continue;
    amount += result.amount;
    gems += result.returned || 0;
    count += 1;
  }
  if (!count) return { ok: false, message: 'Eritilecek eşya bulunamadı.' };

  afterGearChange(game);
  const parts = [`${count} eşya eritildi: +${amount} Ergitme Özü`];
  if (gems) parts.push(`${gems} taş geri alındı`);
  const message = `${parts.join(' · ')}.`;
  game.ui.toast(message, 'good');
  game.chat.system(`[Demirci] ${message}`);
  return { ok: true, count, amount, gems, message };
}

export function fuseGems(game, type, tier) {
  const result = fuseGem(game.player, type, tier);
  if (!result.ok) {
    game.ui.toast(result.message, 'warn');
    return result;
  }
  afterGearChange(game);
  game.ui.toast(result.message, tier + 1 >= 3 ? 'legendary' : 'good');
  game.chat.system(`[Demirci] ${result.message}`);
  return result;
}

export function insertGem(game, item, type, tier) {
  const result = socketGem(game.player, item, type, tier);
  if (!result.ok) {
    game.ui.toast(result.message, 'warn');
    return result;
  }
  afterGearChange(game);
  game.ui.toast(result.message, 'good');
  return result;
}

export function removeGemAt(game, item, index) {
  const result = unsocketGem(game.player, item, index);
  if (!result.ok) {
    game.ui.toast(result.message, 'warn');
    return result;
  }
  afterGearChange(game);
  game.ui.toast(result.message, 'warn');
  return result;
}

export { FUSE_COST };

function isEquipped(player, item) {
  return Object.values(player.equipment).some((entry) => entry && entry.id === item.id);
}

function refreshItemOwner(game, item) {
  if (isEquipped(game.player, item)) {
    recalcStats(game.player);
    game.hud.refresh();
  }
  game.inventoryUI.render();
}
