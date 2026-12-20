import { CLOCK_START } from '../config.js';
import { normalizeAppearance } from '../ui/appearance.js';
import { normalizeSpotState } from './hunt.js';
import { createRevival, normalizeRevival } from './revival.js';

/**
 * pixelrealm.save.v1 kaydına geriye dönük uyumlu şekilde eklenen ilerleme modeli.
 * Eski kayıtlarda bu alanlar yoksa güvenli varsayılanlarla tamamlanır.
 */
export function createProgress() {
  return {
    discovered: [],
    eggs: [],
    titles: [],
    activeTitle: null,
    explorePoints: 0,
    bosses: {},
    gates: {},
    stats: {
      discoveries: 0,
      eggsFound: 0,
      bossesKilled: 0,
      dungeonClears: 0,
      eventsSurvived: 0,
      rareHunts: 0,
      deaths: 0,
      bestStreak: 0,
      arenaBest: 0,
      nightRegions: [],
      fullClears: 0,
    },
    dailies: { day: null, quests: [], claimed: [], notified: [], progress: {} },
    questline: { index: 0, done: [] },
    dungeon: { clears: 0, bestTime: 0, maxFloor: 1, bestByRisk: {}, rewardDay: null },
    // Arena süreleri risk başına tutulur; liderlik tablosu buradan okur.
    arena: { bestByRisk: {} },
    bots: {},
    dailyEvent: { day: null, used: false, bestTime: 0 },
    milestones: [],
    clock: CLOCK_START,
    seenHints: [],
    // --- Yeni sistemler (SAVE_VERSION 1 içinde, göç ile eklenir) ---
    appearance: null,
    waystones: [],
    scene: 'town',
    mastery: { level: 1, xp: 0, total: 0, sets: {} },
    contracts: { day: null, list: [], claimed: [] },
    skills: { nodes: {}, active: {}, ranks: {}, loadout: [], presets: [], passives: {}, tree: {} },
    spots: {},
    expeditions: {},
    blessings: { hunt: 0, war: 0, ward: 0, fortune: 0 },
    clan: null,
    // Gizli inler: günlük yerleşim, temizlenen ağızlar ve kalıcı sayaç.
    lairs: { clears: 0, types: [], day: null, cleared: [] },
    // Sv60 sonrası Miras: XP havuzu, harcanabilir puanlar ve üç dal.
    revival: createRevival(),
  };
}

function num(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function ensureProgress(player) {
  const defaults = createProgress();
  const saved = player.progress && typeof player.progress === 'object' ? player.progress : {};
  const progress = { ...defaults, ...saved };
  progress.discovered = Array.isArray(saved.discovered) ? [...new Set(saved.discovered.filter((id) => typeof id === 'string'))] : [];
  progress.eggs = Array.isArray(saved.eggs) ? [...new Set(saved.eggs.filter((id) => typeof id === 'string'))] : [];
  progress.titles = Array.isArray(saved.titles) ? [...new Set(saved.titles.filter((id) => typeof id === 'string'))] : [];
  progress.activeTitle = typeof saved.activeTitle === 'string' ? saved.activeTitle : null;
  progress.explorePoints = num(saved.explorePoints);
  progress.bosses = saved.bosses && typeof saved.bosses === 'object' ? { ...saved.bosses } : {};
  progress.gates = saved.gates && typeof saved.gates === 'object' ? { ...saved.gates } : {};
  progress.stats = { ...defaults.stats, ...(saved.stats || {}) };
  progress.stats.nightRegions = Array.isArray(saved.stats?.nightRegions) ? [...saved.stats.nightRegions] : [];
  progress.dailies = {
    ...defaults.dailies,
    ...(saved.dailies || {}),
    progress: { ...(saved.dailies?.progress || {}) },
    claimed: Array.isArray(saved.dailies?.claimed) ? [...saved.dailies.claimed] : [],
    notified: Array.isArray(saved.dailies?.notified) ? [...saved.dailies.notified] : [],
    quests: Array.isArray(saved.dailies?.quests) ? [...saved.dailies.quests] : [],
  };
  progress.dungeon = { ...defaults.dungeon, ...(saved.dungeon || {}) };
  progress.dungeon.maxFloor = Math.max(1, Math.min(3, Math.round(num(saved.dungeon?.maxFloor, 1))));
  progress.dungeon.rewardDay = typeof saved.dungeon?.rewardDay === 'string' ? saved.dungeon.rewardDay : null;
  progress.dungeon.bestByRisk = saved.dungeon?.bestByRisk && typeof saved.dungeon.bestByRisk === 'object'
    ? Object.fromEntries(Object.entries(saved.dungeon.bestByRisk)
      .map(([key, value]) => [String(key), Math.max(0, Math.round(num(value, 0)))]))
    : {};
  progress.arena = { ...defaults.arena, ...(saved.arena || {}) };
  progress.arena.bestByRisk = saved.arena?.bestByRisk && typeof saved.arena.bestByRisk === 'object'
    ? Object.fromEntries(Object.entries(saved.arena.bestByRisk)
      .filter(([key]) => ['0', '1', '2'].includes(String(key)))
      .map(([key, value]) => [String(key), Math.max(0, Math.round(num(value, 0)))]))
    : {};
  progress.dailyEvent = { ...defaults.dailyEvent, ...(saved.dailyEvent || {}) };
  progress.milestones = Array.isArray(saved.milestones) ? [...saved.milestones] : [];
  progress.clock = num(saved.clock, CLOCK_START);
  progress.seenHints = Array.isArray(saved.seenHints) ? [...saved.seenHints] : [];

  // Görünüm: eski kayıtlarda yoksa sınıfa göre varsayılan üretilir.
  progress.appearance = normalizeAppearance(saved.appearance, player.cls);
  progress.waystones = Array.isArray(saved.waystones)
    ? [...new Set(saved.waystones.filter((id) => typeof id === 'string'))]
    : [];
  progress.scene = typeof saved.scene === 'string' ? saved.scene : 'town';
  progress.mastery = {
    level: Math.max(1, num(saved.mastery?.level, 1)),
    xp: Math.max(0, num(saved.mastery?.xp, 0)),
    total: Math.max(0, num(saved.mastery?.total, 0)),
    sets: saved.mastery?.sets && typeof saved.mastery.sets === 'object' ? { ...saved.mastery.sets } : {},
  };
  progress.contracts = {
    day: saved.contracts?.day ?? null,
    list: Array.isArray(saved.contracts?.list) ? saved.contracts.list.filter(Boolean) : [],
    claimed: Array.isArray(saved.contracts?.claimed) ? [...saved.contracts.claimed] : [],
  };
  progress.expeditions = saved.expeditions && typeof saved.expeditions === 'object'
    ? { ...saved.expeditions }
    : {};
  progress.skills = {
    // Eski üç dallı ağaç: okunur ama yeni sistemde kullanılmaz.
    nodes: saved.skills?.nodes && typeof saved.skills.nodes === 'object'
      ? Object.fromEntries(Object.entries(saved.skills.nodes)
        .map(([id, rank]) => [id, Math.max(0, Math.min(3, Math.round(num(rank, 0))))])
        .filter(([, rank]) => rank > 0))
      : {},
    // Aktif yetenekler, dereceler, çubuk ve pasif dağıtım.
    active: saved.skills?.active && typeof saved.skills.active === 'object'
      ? Object.fromEntries(Object.entries(saved.skills.active).filter(([, on]) => on))
      : {},
    ranks: saved.skills?.ranks && typeof saved.skills.ranks === 'object'
      ? { ...saved.skills.ranks }
      : {},
    loadout: Array.isArray(saved.skills?.loadout)
      ? saved.skills.loadout.filter((id) => typeof id === 'string' || id === null).slice(0, 9)
      : [],
    // Kayıtlı kısayol setleri: en fazla 3 set, her biri en fazla 9 yuva.
    // İçerik doğrulaması (yetenek hâlâ açık mı) skills.ensureSkills'te yapılır.
    presets: Array.isArray(saved.skills?.presets)
      ? Array.from({ length: 3 }, (_, index) => {
        const preset = saved.skills.presets[index];
        if (!Array.isArray(preset)) return null;
        const slots = Array.from({ length: 9 }, (__, slot) => {
          const id = preset[slot];
          return typeof id === 'string' ? id : null;
        });
        return slots.some(Boolean) ? slots : null;
      })
      : [],
    passives: saved.skills?.passives && typeof saved.skills.passives === 'object'
      ? { ...saved.skills.passives }
      : {},
    tree: saved.skills?.tree && typeof saved.skills.tree === 'object'
      ? { ...saved.skills.tree }
      : {},
  };
  progress.clan = saved.clan && typeof saved.clan === 'object' && typeof saved.clan.name === 'string'
    ? {
      ...saved.clan,
      level: Math.max(1, Math.min(10, Math.round(num(saved.clan.level, 1)))),
      xp: Math.max(0, Math.round(num(saved.clan.xp, 0))),
      members: Array.isArray(saved.clan.members)
        ? saved.clan.members.filter((member) => member && typeof member.id === 'string')
        : [],
    }
    : null;
  // Av alanları: eski kayıtta sayı, yeni kayıtta nesne. İkisi de okunur.
  progress.spots = saved.spots && typeof saved.spots === 'object'
    ? Object.fromEntries(Object.entries(saved.spots).map(([id, value]) => [id, normalizeSpotState(value)]))
    : {};
  // Bot ilerlemesi: seviye, altın ve takas stoğu oturumlar arasında korunur.
  progress.bots = saved.bots && typeof saved.bots === 'object' ? { ...saved.bots } : {};
  progress.revival = normalizeRevival(saved.revival);
  progress.lairs = {
    clears: Math.max(0, Math.round(num(saved.lairs?.clears, 0))),
    types: Array.isArray(saved.lairs?.types)
      ? [...new Set(saved.lairs.types.filter((id) => typeof id === 'string'))]
      : [],
    // Gün anahtarı "YYYY-MM-DD" biçiminde bir metindir; sayıya çevirmek
    // onu her yüklemede null yapıp günlük in kilidini sıfırlıyordu.
    day: typeof saved.lairs?.day === 'string' ? saved.lairs.day : null,
    cleared: Array.isArray(saved.lairs?.cleared)
      ? saved.lairs.cleared.filter((id) => typeof id === 'string')
      : [],
  };
  progress.blessings = {
    hunt: Math.max(0, Math.min(10, Math.round(num(saved.blessings?.hunt, 0)))),
    war: Math.max(0, Math.min(10, Math.round(num(saved.blessings?.war, 0)))),
    ward: Math.max(0, Math.min(6, Math.round(num(saved.blessings?.ward, 0)))),
    fortune: Math.max(0, Math.min(8, Math.round(num(saved.blessings?.fortune, 0)))),
  };
  progress.questline = {
    index: Math.max(0, num(saved.questline?.index, 0)),
    done: Array.isArray(saved.questline?.done) ? [...saved.questline.done] : [],
  };
  player.progress = progress;
  return progress;
}

export function hasDiscovered(player, id) {
  return !!player.progress?.discovered?.includes(id);
}

export function addDiscovery(player, id) {
  if (!player.progress) ensureProgress(player);
  if (hasDiscovered(player, id)) return false;
  player.progress.discovered.push(id);
  player.progress.stats.discoveries = (player.progress.stats.discoveries || 0) + 1;
  return true;
}

export function addEgg(player, id) {
  if (!player.progress) ensureProgress(player);
  if (player.progress.eggs.includes(id)) return false;
  player.progress.eggs.push(id);
  player.progress.stats.eggsFound = (player.progress.stats.eggsFound || 0) + 1;
  return true;
}

export function addTitle(player, title) {
  if (!player.progress) ensureProgress(player);
  if (!title) return false;
  if (player.progress.titles.includes(title)) return false;
  player.progress.titles.push(title);
  if (!player.progress.activeTitle) player.progress.activeTitle = title;
  return true;
}

export function isBossDead(player, bossId) {
  return !!player.progress?.bosses?.[bossId];
}

export function markBossDead(player, bossId, gateId) {
  if (!player.progress) ensureProgress(player);
  player.progress.bosses[bossId] = true;
  if (gateId) player.progress.gates[gateId] = true;
  player.progress.stats.bossesKilled = Object.keys(player.progress.bosses).filter((id) => player.progress.bosses[id]).length;
}

export function bumpStat(player, key, amount = 1) {
  if (!player.progress) ensureProgress(player);
  const stats = player.progress.stats;
  stats[key] = (stats[key] || 0) + amount;
  return stats[key];
}

export function setStatMax(player, key, value) {
  if (!player.progress) ensureProgress(player);
  const stats = player.progress.stats;
  stats[key] = Math.max(stats[key] || 0, value);
  return stats[key];
}

export function recordNightRegion(player, regionId) {
  if (!player.progress) ensureProgress(player);
  const list = player.progress.stats.nightRegions || [];
  if (list.includes(regionId)) return false;
  list.push(regionId);
  player.progress.stats.nightRegions = list;
  return true;
}
