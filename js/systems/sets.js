/**
 * Zırh takım bonusları.
 *
 * Zırh parçaları `armorType + tier` ile takımlara ayrılır: aynı kademenin
 * beş parçasını (zırh, miğfer, eldiven, bot, kemer) kuşanmak 2/4/5 parça
 * eşiklerinde küçük ama hissedilir bonuslar verir. Böylece dükkândaki takım
 * satırları ve ganimet seçimi anlam kazanır.
 *
 * Değerler bilinçli olarak düşük tutuldu: takım bonusu tek başına bir kademe
 * atlamanın yerini tutmaz, yalnızca doğru parçaları toplamayı ödüllendirir.
 */

import { clamp } from '../utils.js';

export const SET_PARTS = ['armor', 'helm', 'gloves', 'boots', 'belt'];

const TIER_NAMES = ['Demir', 'Kule', 'Ejder', 'Kaya', 'Kan', 'Obsidyen', 'Titan', 'Ebedi'];

const FAMILY = {
  heavy: { prefix: 'Ağır', signature: 'thorns' },
  leather: { prefix: 'Deri', signature: 'crit' },
  cloth: { prefix: 'Kadim', signature: 'heal' },
};

/** 2 ve 4 parça bonusları takımdan bağımsızdır; 5. parça aileye özeldir. */
const SMALL = { armorPct: 3, hpPct: 2 };
const MEDIUM = { damagePct: 5 };

const SIGNATURE = {
  thorns: { thorns: 8, armorPct: 3, label: 'Diken zırhı +8, zırh +%3' },
  crit: { crit: 3, moveSpeedPct: 4, label: 'Kritik +%3, hareket hızı +%4' },
  heal: { healPower: 8, manaRegen: 6, label: 'Şifa gücü +%8, mana yenilenmesi +6/sn' },
};

export function setKeyOf(item) {
  if (!item || !item.armorType || !SET_PARTS.includes(item.slot)) return null;
  return `${item.armorType}_t${clamp(Math.round(Number(item.tier) || 0), 0, 7)}`;
}

export function setInfoOf(key) {
  if (!key) return null;
  const [armorType, tierPart] = key.split('_t');
  const tier = clamp(Math.round(Number(tierPart) || 0), 0, 7);
  const family = FAMILY[armorType] || FAMILY.heavy;
  const tierName = TIER_NAMES[tier] || TIER_NAMES[0];
  const signature = SIGNATURE[family.signature];
  return {
    id: key,
    armorType,
    tier,
    name: `${family.prefix} ${tierName} Takımı`,
    level: [1, 5, 10, 15, 20, 25, 30, 35][tier] || 1,
    parts: 5,
    bonuses: [
      { need: 2, text: `Zırh +%${SMALL.armorPct}, can +%${SMALL.hpPct}`, stats: SMALL },
      { need: 4, text: `Hasar +%${MEDIUM.damagePct}`, stats: MEDIUM },
      { need: 5, text: signature.label, stats: signature },
    ],
  };
}

/** Oyuncunun kuşandığı takımlar ve parça sayıları. */
export function equippedSets(player) {
  const counts = new Map();
  if (!player?.equipment) return [];
  for (const slot of SET_PARTS) {
    const key = setKeyOf(player.equipment[slot]);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const list = [];
  for (const [key, count] of counts) {
    const info = setInfoOf(key);
    if (!info) continue;
    const active = info.bonuses.filter((bonus) => count >= bonus.need);
    list.push({ ...info, count, active, next: info.bonuses.find((bonus) => count < bonus.need) || null });
  }
  return list.sort((a, b) => b.count - a.count || a.tier - b.tier);
}

/**
 * Panel satırları: kuşanılan her takımın parça sayısı, aktif bonusları ve
 * bir sonraki eşiğe kalan parça. `equippedSets` zaten hesabı yapıyor; burada
 * yalnızca görünüme hazır, dile bağlı olmayan bir özet üretilir.
 */
export function setProgressRows(player) {
  return equippedSets(player).map((set) => ({
    id: set.id,
    name: set.name,
    count: set.count,
    parts: set.parts,
    active: set.active.map((bonus) => bonus.text),
    next: set.next
      ? { need: set.next.need, missing: Math.max(1, set.next.need - set.count), text: set.next.text }
      : null,
  }));
}

/** Tüm aktif takım bonuslarının toplamı (recalcStats tarafından kullanılır). */
export function setBonuses(player) {
  const total = {
    armorPct: 0, hpPct: 0, damagePct: 0, crit: 0, moveSpeedPct: 0,
    thorns: 0, healPower: 0, manaRegen: 0,
  };
  for (const set of equippedSets(player)) {
    for (const bonus of set.active) {
      const stats = bonus.stats || {};
      for (const [key, value] of Object.entries(stats)) {
        if (key === 'label' || total[key] === undefined) continue;
        total[key] += value;
      }
    }
  }
  return total;
}
