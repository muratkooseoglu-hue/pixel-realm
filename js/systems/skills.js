import { CLASSES, CLASS_LIST } from '../data/classes.js';
import {
  ACTIVE_BY_ID, DEFAULT_LOADOUT, LOADOUT_SIZE, MAX_RANK, activesFor, clampRank,
  rankPower as dataRankPower,
} from '../data/actives.js';
import {
  ROOT_NODE_ID, TREE_BY_ID, TREE_NODES, effectLine,
} from '../data/passive-tree.js';
import { ensureProgress } from './progress.js';

/**
 * Yetenek ve pasif ağaç sistemi.
 *
 * - Aktif puan: her seviyede 1. Yetenek açmaya ve derece yükseltmeye yarar.
 *   Her derece hasar yüzdelerini büyütür; 5. derecede yetenek ad ve mekanik
 *   değiştirir.
 * - Pasif puan: her seviyede 4. Bağlantılı ağaçta düğüm düğüm harcanır;
 *   bir düğüm açılmadan ardındaki açılamaz.
 *
 * Eski kayıtlardaki düz `passives` dağıtımı artık kullanılmaz; pasif puanlar
 * seviyeden hesaplandığı için oyuncu puanlarını ağaca yeniden dağıtır.
 */

export const MAX_ACTIVE_RANK = MAX_RANK;
export const RANK_UP_COST = 2;
export const LOADOUT_PRESET_COUNT = 3;
export const PASSIVE_POINTS_PER_LEVEL = 4;
export const UNLOCK_COST_FALLBACK = 1;

const LEGACY_ACTIVES = {
  arcane_shield: 'arcane_lance',
};

function clampInt(value, min, max) {
  return Math.max(min, Math.min(max, Math.floor(Number(value) || 0)));
}

export function ensureSkills(player) {
  if (!player.progress) ensureProgress(player);
  const progress = player.progress;
  if (!progress.skills || typeof progress.skills !== 'object') {
    progress.skills = { active: {}, ranks: {}, loadout: [], tree: {} };
  }
  const state = progress.skills;
  if (!state.active || typeof state.active !== 'object') state.active = {};
  if (!state.ranks || typeof state.ranks !== 'object') state.ranks = {};
  if (!state.loadout || !Array.isArray(state.loadout)) state.loadout = [];
  if (!state.tree || typeof state.tree !== 'object') state.tree = {};
  if (!Array.isArray(state.presets)) state.presets = [];

  // Kaldırılan yetenekleri yeni kimliklerine taşı (eski kayıt uyumu).
  for (const [oldId, newId] of Object.entries(LEGACY_ACTIVES)) {
    if (state.active[oldId] && ACTIVE_BY_ID[newId]) {
      state.active[newId] = 1;
      delete state.active[oldId];
      if (Number(state.ranks[oldId])) {
        state.ranks[newId] = Math.max(Number(state.ranks[newId]) || 1, Number(state.ranks[oldId]));
      }
      delete state.ranks[oldId];
    }
    state.loadout = (state.loadout || []).map((id) => (id === oldId ? newId : id));
  }

  const defaults = DEFAULT_LOADOUT[player.cls] || [];
  for (const id of defaults) if (id) state.active[id] = 1;
  for (const id of Object.keys(state.active)) {
    if (!ACTIVE_BY_ID[id]) {
      delete state.active[id];
      delete state.ranks[id];
      continue;
    }
    state.ranks[id] = clampInt(state.ranks[id] || 1, 1, MAX_ACTIVE_RANK);
  }
  for (const id of Object.keys(state.ranks)) {
    if (!state.active[id]) delete state.ranks[id];
  }

  // Ağaç: bilinmeyen düğümleri at, dereceleri sınırla, kökü daima açık tut.
  const tree = {};
  for (const [id, rank] of Object.entries(state.tree)) {
    const node = TREE_BY_ID[id];
    if (!node) continue;
    const safe = clampInt(rank, 0, node.maxRank);
    if (safe > 0) tree[id] = safe;
  }
  tree[ROOT_NODE_ID] = Math.max(1, tree[ROOT_NODE_ID] || 0);
  state.tree = tree;

  if (!Array.isArray(state.loadout) || !state.loadout.length) state.loadout = [...defaults];
  while (state.loadout.length < LOADOUT_SIZE) state.loadout.push(null);
  state.loadout = state.loadout.slice(0, LOADOUT_SIZE).map((id) => (
    id && ACTIVE_BY_ID[id] && state.active[id] ? id : null
  ));

  // Kısayol setleri: yalnızca yapı doğrulanır. Bir yetenek geçici olarak
  // kapalıysa setten silinmez; yükleme sırasında atlanır, yeniden açılınca
  // set eski hâline döner.
  state.presets = Array.from({ length: LOADOUT_PRESET_COUNT }, (_, index) => {
    const preset = state.presets[index];
    if (!Array.isArray(preset)) return null;
    const slots = Array.from({ length: LOADOUT_SIZE }, (__, slot) => {
      const id = preset[slot];
      return id && ACTIVE_BY_ID[id] ? id : null;
    });
    return slots.some(Boolean) ? slots : null;
  });
  return state;
}

// ---------- Aktif puanlar ----------

export function totalActivePoints(player) {
  return Math.max(1, Math.floor(player.level || 1));
}

export function spentActivePoints(player) {
  const state = ensureSkills(player);
  return Object.entries(state.active).reduce((sum, [id, on]) => {
    if (!on) return sum;
    const def = ACTIVE_BY_ID[id];
    if (!def) return sum;
    const rank = Math.max(1, Number(state.ranks[id]) || 1);
    return sum + (def.cost || 0) + (rank - 1) * RANK_UP_COST;
  }, 0);
}

export function availableActivePoints(player) {
  return Math.max(0, totalActivePoints(player) - spentActivePoints(player));
}

export function availableSkillPoints(player) {
  return availableActivePoints(player);
}

// ---------- Pasif puanlar ----------

export function totalPassivePoints(player) {
  return Math.max(0, Math.floor(player.level || 1)) * PASSIVE_POINTS_PER_LEVEL;
}

export function spentPassivePoints(player) {
  const state = ensureSkills(player);
  return TREE_NODES.reduce((sum, node) => (
    sum + (Number(state.tree[node.id]) || 0) * (node.cost || 0)
  ), 0);
}

export function availablePassivePoints(player) {
  return Math.max(0, totalPassivePoints(player) - spentPassivePoints(player));
}

export function spentSkillPoints(player) {
  return spentActivePoints(player) + spentPassivePoints(player);
}

// ---------- Aktif yetenekler ----------

export function activeSkillsFor(player) {
  return activesFor(player.cls);
}

export function isSkillUnlocked(player, id) {
  return !!ensureSkills(player).active[id];
}

export function activeRank(player, id) {
  const state = ensureSkills(player);
  if (!state.active[id]) return 0;
  return Math.max(1, Math.min(MAX_ACTIVE_RANK, Number(state.ranks[id]) || 1));
}

export function activePower(player, id) {
  const def = ACTIVE_BY_ID[id];
  if (!def) return 1;
  return dataRankPower(def, activeRank(player, id));
}

/** Dereceye göre ana hasar yüzdesi (arayüz için). */
export function activeDamagePct(player, id) {
  const def = ACTIVE_BY_ID[id];
  if (!def?.dmg) return 0;
  return def.dmg[Math.max(1, activeRank(player, id)) - 1];
}

export function loadoutFor(player) {
  return ensureSkills(player).loadout.slice();
}

export function activeSkillForSlot(player, index) {
  const state = ensureSkills(player);
  const id = state.loadout[index];
  if (!id || !state.active[id]) return null;
  return ACTIVE_BY_ID[id] || null;
}

export function canLearnActive(player, id) {
  const def = ACTIVE_BY_ID[id];
  if (!def) return { ok: false, message: 'Yetenek bulunamadı.' };
  if (def.cls !== player.cls) return { ok: false, message: 'Bu yetenek sınıfına ait değil.' };
  if (isSkillUnlocked(player, id)) return { ok: false, message: 'Bu yetenek zaten açık.' };
  if ((player.level || 1) < def.level) {
    return { ok: false, message: `Bu yetenek için ${def.level}. seviye gerekli.` };
  }
  const available = availableActivePoints(player);
  const cost = def.cost || UNLOCK_COST_FALLBACK;
  if (available < cost) {
    return { ok: false, message: `Yeterli yetenek puanı yok (${cost} gerekli, ${available} var).` };
  }
  return { ok: true, def };
}

export function learnActive(player, id) {
  const check = canLearnActive(player, id);
  if (!check.ok) return check;
  const state = ensureSkills(player);
  state.active[id] = 1;
  state.ranks[id] = 1;
  return { ok: true, def: check.def, rank: 1 };
}

export function canUpgradeActive(player, id) {
  const def = ACTIVE_BY_ID[id];
  if (!def) return { ok: false, message: 'Yetenek bulunamadı.' };
  if (!isSkillUnlocked(player, id)) return { ok: false, message: 'Önce yeteneği aç.' };
  const rank = activeRank(player, id);
  if (rank >= MAX_ACTIVE_RANK) return { ok: false, message: 'Bu yetenek en üst derecesinde.' };
  const available = availableActivePoints(player);
  if (available < RANK_UP_COST) {
    return { ok: false, message: `Yükseltmek için ${RANK_UP_COST} puan gerekli (${available} var).` };
  }
  return { ok: true, def, rank };
}

export function upgradeActive(player, id) {
  const check = canUpgradeActive(player, id);
  if (!check.ok) return check;
  const state = ensureSkills(player);
  state.ranks[id] = check.rank + 1;
  return {
    ok: true,
    def: check.def,
    rank: state.ranks[id],
    becameFinal: state.ranks[id] >= MAX_ACTIVE_RANK,
    finalName: check.def.final?.name || check.def.name,
  };
}

export function setLoadoutSlot(player, index, id) {
  if (!(index >= 0 && index < LOADOUT_SIZE)) return { ok: false, message: 'Geçersiz yuva.' };
  const state = ensureSkills(player);
  if (!id) {
    state.loadout[index] = null;
    return { ok: true, removed: true };
  }
  const def = ACTIVE_BY_ID[id];
  if (!def) return { ok: false, message: 'Yetenek bulunamadı.' };
  if (!state.active[id]) return { ok: false, message: 'Bu yetenek henüz açılmadı.' };
  const existing = state.loadout.indexOf(id);
  if (existing === index) return { ok: true, def, unchanged: true };
  if (existing !== -1) state.loadout[existing] = null;
  state.loadout[index] = id;
  return { ok: true, def };
}

/** İki yuvayı (biri boş olabilir) yer değiştirir; sürükle-bırak özelleştirmesi bunu kullanır. */
export function swapLoadout(player, from, to) {
  if (!(from >= 0 && from < LOADOUT_SIZE) || !(to >= 0 && to < LOADOUT_SIZE)) {
    return { ok: false, message: 'Geçersiz yuva.' };
  }
  if (from === to) return { ok: true, unchanged: true };
  const state = ensureSkills(player);
  const a = state.loadout[from];
  const b = state.loadout[to];
  state.loadout[to] = a;
  state.loadout[from] = b;
  return { ok: true, from, to };
}

export function equipActive(player, id) {
  const state = ensureSkills(player);
  if (!state.active[id]) return { ok: false, message: 'Bu yetenek henüz açılmadı.' };
  const existing = state.loadout.indexOf(id);
  if (existing !== -1) return { ok: true, slot: existing, already: true, def: ACTIVE_BY_ID[id] };
  const free = state.loadout.findIndex((entry) => !entry);
  if (free === -1) return { ok: false, message: 'Yetenek çubuğu dolu. Önce bir yuvayı boşalt.' };
  state.loadout[free] = id;
  return { ok: true, slot: free, def: ACTIVE_BY_ID[id] };
}

// ---------- Pasif ağaç ----------

export function treeRank(player, id) {
  const state = ensureSkills(player);
  return Math.max(0, Number(state.tree[id]) || 0);
}

export function nodeUnlocked(player, id) {
  const node = TREE_BY_ID[id];
  if (!node) return false;
  if (node.id === ROOT_NODE_ID) return true;
  const state = ensureSkills(player);
  const all = (node.req || []).every((reqId) => (Number(state.tree[reqId]) || 0) >= 1);
  if (!all) return false;
  const any = node.reqAny || [];
  if (!any.length) return true;
  return any.some((reqId) => (Number(state.tree[reqId]) || 0) >= 1);
}

export function canSpendTree(player, id) {
  const node = TREE_BY_ID[id];
  if (!node) return { ok: false, message: 'Düğüm bulunamadı.' };
  if (node.kind === 'root') return { ok: false, message: 'Başlangıç düğümü puan istemez.' };
  const rank = treeRank(player, id);
  if (rank >= node.maxRank) return { ok: false, message: 'Bu düğüm en üst derecesinde.' };
  if (!nodeUnlocked(player, id)) {
    const missing = (node.req || []).filter((reqId) => treeRank(player, reqId) < 1);
    const any = node.reqAny || [];
    const anyMissing = any.length && !any.some((reqId) => treeRank(player, reqId) >= 1);
    const parts = [];
    if (missing.length) {
      parts.push(`önce ${missing.map((reqId) => TREE_BY_ID[reqId]?.name || reqId).join(' ve ')} aç`);
    }
    if (anyMissing) {
      parts.push(`ayrıca ${any.map((reqId) => TREE_BY_ID[reqId]?.name || reqId).join(' veya ')} düğümlerinden biri açık olsun`);
    }
    return { ok: false, message: `Bağlantı gerekli: ${parts.join('; ')}.` };
  }
  const available = availablePassivePoints(player);
  if (available < (node.cost || 1)) {
    return { ok: false, message: `Bu düğüm için ${node.cost} pasif puan gerekli (${available} var).` };
  }
  return { ok: true, node, rank };
}

export function spendTreePoint(player, id) {
  const check = canSpendTree(player, id);
  if (!check.ok) return check;
  const state = ensureSkills(player);
  state.tree[id] = check.rank + 1;
  return { ok: true, node: check.node, rank: state.tree[id] };
}

export function nodeDescription(node, rank) {
  if (!node) return '';
  if (node.kind === 'root') return effectLine(node, 1);
  const per = effectLine(node, 1);
  const total = rank > 0 ? effectLine(node, rank) : '';
  const head = rank > 0 ? total : per;
  const flavor = node.flavor ? ` ${node.flavor}` : '';
  return rank > 0 ? `${head}.${flavor}` : `${head} / derece.${flavor}`;
}

const EMPTY_BONUSES = {
  attackPct: 0, hpPct: 0, armorPct: 0, manaPct: 0, crit: 0,
  attackSpeedPct: 0, moveSpeedPct: 0, manaRegen: 0, lifesteal: 0,
  thorns: 0, healPower: 0, critDamage: 0, damageReduction: 0,
  abilityPower: 0, cooldownReduction: 0,
};

/** Ağaca harcanan puanların toplam bonusu. */
export function skillBonuses(player) {
  const result = { ...EMPTY_BONUSES };
  if (!player?.progress?.skills) return result;
  const state = ensureSkills(player);
  for (const node of TREE_NODES) {
    const rank = Number(state.tree[node.id]) || 0;
    if (!rank) continue;
    for (const [effect, value] of Object.entries(node.effects || {})) {
      result[effect] = (result[effect] || 0) + value * rank;
    }
  }
  result.damageReduction = Math.min(45, Math.max(0, result.damageReduction));
  result.cooldownReduction = Math.min(35, Math.max(0, result.cooldownReduction));
  result.crit = Math.min(60, Math.max(0, result.crit));
  result.attackSpeedPct = Math.max(-25, result.attackSpeedPct);
  result.hpPct = Math.max(-30, result.hpPct);
  return result;
}

export function resetSkillCost(player) {
  return 120 + Math.floor((player.level || 1) * 18);
}

/** Yetenekleri ve pasif ağacı sıfırlar; ücret altınla ödenir. */
export function resetSkills(player) {
  const cost = resetSkillCost(player);
  if ((player.gold || 0) < cost) {
    return { ok: false, message: `Sıfırlamak için ${cost} altın gerekli.` };
  }
  const state = ensureSkills(player);
  if (spentPassivePoints(player) === 0 && spentActivePoints(player) === 0) {
    return { ok: false, message: 'Zaten hiç puan harcamamışsın.' };
  }
  player.gold -= cost;
  state.active = {};
  state.ranks = {};
  state.tree = { [ROOT_NODE_ID]: 1 };
  state.loadout = [...(DEFAULT_LOADOUT[player.cls] || [])];
  while (state.loadout.length < LOADOUT_SIZE) state.loadout.push(null);
  return { ok: true, cost };
}

export function classSkillLabel(clsId) {
  return CLASSES[clsId]?.name || '';
}

export function skillClassList() {
  return CLASS_LIST;
}
