import { ensureProgress } from './progress.js';
import { realDayKey } from './daykey.js';

/**
 * Klan sistemi.
 *
 * Metin2 klanlarından esinlenir: klan kurmak seviye + altın ister; klan
 * seviyesi üye limitini ve pasif bonusları büyütür; üyeler bağış ve av
 * katkısıyla klanı yükseltir. Klan bilgisi `progress.clan` içinde saklanır ve
 * kayıt şeması içinde geriye uyumlu biçimde göç eder.
 */

export const CLAN_MIN_LEVEL = 5;
export const CLAN_CREATE_COST = 2500;
export const CLAN_MAX_MEMBERS = 20;
export const CLAN_MAX_LEVEL = 10;

export const CLAN_DAILY_GOAL = 40;
export const CLAN_DAILY_REWARD = { gold: 750, xp: 150 };

export const CLAN_EMBLEMS = ['⚔️', '🛡️', '🐺', '🔥', '🌙', '💠', '🦅', '🌿', '☠️', '🔱'];

export const CLAN_COLORS = [
  { id: 'crimson', name: 'Kızıl', value: '#f87171' },
  { id: 'azure', name: 'Gök', value: '#60a5fa' },
  { id: 'verdant', name: 'Yeşil', value: '#4ade80' },
  { id: 'violet', name: 'Mor', value: '#c084fc' },
  { id: 'gold', name: 'Altın', value: '#fbbf24' },
];

/** Seviye başına pasif bonuslar (yüzde). */
export function clanBonuses(clan) {
  const level = Math.max(0, Math.min(CLAN_MAX_LEVEL, Math.round(Number(clan?.level) || 0)));
  return {
    hpPct: level * 1,
    xpPct: level * 2,
    goldPct: level * 1.5,
  };
}

/** Bir sonraki seviye için gereken klan deneyimi (son seviyede 0). */
export function clanXpNeeded(level) {
  const table = [0, 600, 1100, 1900, 3000, 4400, 6100, 8100, 10500, 13200, 0];
  return table[Math.max(0, Math.min(CLAN_MAX_LEVEL, Math.round(Number(level) || 1)))] || 0;
}

/** Klan seviyesine göre üye limiti. */
export function clanMemberCap(clan) {
  const level = Math.max(1, Math.min(CLAN_MAX_LEVEL, Math.round(Number(clan?.level) || 1)));
  return Math.min(CLAN_MAX_MEMBERS, 6 + level * 2);
}

export function clanRoleLabel(role) {
  if (role === 'leader') return 'Lider';
  if (role === 'officer') return 'Subay';
  return 'Üye';
}

export function ensureClan(player) {
  if (!player) return null;
  if (!player.progress) ensureProgress(player);
  const clan = player.progress.clan;
  if (!clan || typeof clan !== 'object') return null;
  clan.level = Math.max(1, Math.min(CLAN_MAX_LEVEL, Math.round(Number(clan.level) || 1)));
  clan.xp = Math.max(0, Math.round(Number(clan.xp) || 0));
  clan.totalXp = Math.max(clan.xp, Math.round(Number(clan.totalXp) || 0));
  clan.members = Array.isArray(clan.members) ? clan.members : [];
  if (clan.daily && typeof clan.daily !== 'object') clan.daily = null;
  if (!clan.members.some((member) => member.role === 'leader')) {
    clan.members.unshift({
      id: 'self', name: player.name, cls: player.cls, level: player.level,
      role: 'leader', contribution: 0,
    });
  }
  return clan;
}

/**
 * Klan üyelerinin çevrimiçi durumu.
 *
 * `isOnline(id)` dışarıdan verilir (gerçek oyuncuda bağlantı, yapay
 * oyuncularda dünyada olma). Klan lideri olan oyuncunun kendisi her zaman
 * çevrimiçidir; böylece panel boş bir "0/N" göstermez.
 */
export function clanPresence(clan, isOnline = () => false) {
  const members = Array.isArray(clan?.members) ? clan.members : [];
  const rows = members.map((member) => ({
    id: member.id,
    name: member.name,
    role: member.role,
    online: member.id === 'self' ? true : !!isOnline(member.id),
  }));
  return {
    rows,
    online: rows.filter((row) => row.online).length,
    total: rows.length,
  };
}

/** Günlük katkı görevinin bugünkü durumu (gün değişince sıfırlanır). */
export function clanDailyState(clan, day = realDayKey()) {
  const key = String(day);
  const stored = clan?.daily && typeof clan.daily === 'object' ? clan.daily : null;
  const sameDay = stored?.day === key;
  const raw = sameDay ? Math.max(0, Math.round(Number(stored.progress) || 0)) : 0;
  const progress = Math.min(CLAN_DAILY_GOAL, raw);
  const claimed = sameDay && !!stored.claimed;
  return {
    day: key,
    progress,
    goal: CLAN_DAILY_GOAL,
    claimed,
    done: progress >= CLAN_DAILY_GOAL,
    ready: progress >= CLAN_DAILY_GOAL && !claimed,
  };
}

/** Katkı puanı kazanınca günlük görevi ilerletir (gün sınırında sıfırlar). */
export function bumpClanDaily(clan, amount, day = realDayKey()) {
  if (!clan) return null;
  const state = clanDailyState(clan, day);
  const gain = Math.max(0, Math.round(Number(amount) || 0));
  if (!state.claimed && !state.done && gain > 0) {
    clan.daily = { day: state.day, progress: Math.min(CLAN_DAILY_GOAL, state.progress + gain), claimed: false };
  } else {
    clan.daily = { day: state.day, progress: state.progress, claimed: state.claimed };
  }
  return clanDailyState(clan, day);
}

/** Günlük görevin ödülünü alır: altın + klan XP. */
export function claimClanDaily(player, day = realDayKey()) {
  const clan = ensureClan(player);
  if (!clan) return { ok: false, message: 'Önce bir klan kur.' };
  const state = clanDailyState(clan, day);
  if (state.claimed) return { ok: false, message: 'Bugünün klan ödülü zaten alındı.' };
  if (!state.done) {
    return { ok: false, message: `Günlük görev henüz bitmedi (${state.progress}/${state.goal} katkı).` };
  }
  clan.daily = { day: state.day, progress: state.progress, claimed: true };
  player.gold = Math.max(0, Math.round(Number(player.gold) || 0)) + CLAN_DAILY_REWARD.gold;
  addClanXp(player, CLAN_DAILY_REWARD.xp, 0);
  return { ok: true, clan, gold: CLAN_DAILY_REWARD.gold, xp: CLAN_DAILY_REWARD.xp };
}

export function selfMember(clan) {
  return clan?.members?.find((member) => member.id === 'self') || null;
}

export function playerClanName(player) {
  const clan = ensureClan(player);
  return clan ? `${clan.name} [${clan.tag}]` : '';
}

function normalizeTag(value) {
  return String(value || '').toLocaleUpperCase('tr-TR').replace(/[^A-ZÇĞİÖŞÜ0-9]/g, '').slice(0, 4);
}

export function canCreateClan(player) {
  if (!player) return { ok: false, message: 'Karakter bulunamadı.' };
  if (ensureClan(player)) return { ok: false, message: 'Zaten bir klanın var.' };
  if ((player.level || 1) < CLAN_MIN_LEVEL) {
    return { ok: false, message: `Klan kurmak için ${CLAN_MIN_LEVEL}. seviye gerekli.` };
  }
  if ((player.gold || 0) < CLAN_CREATE_COST) {
    return { ok: false, message: `Klan kurmak ${CLAN_CREATE_COST} altın ister (elinde ${player.gold || 0}).` };
  }
  return { ok: true };
}

export function createClan(player, options = {}) {
  const check = canCreateClan(player);
  if (!check.ok) return check;
  const name = String(options.name || '').trim().replace(/\s+/g, ' ');
  const tag = normalizeTag(options.tag);
  if (name.length < 3 || name.length > 18) {
    return { ok: false, message: 'Klan adı 3–18 karakter olmalı.' };
  }
  if (tag.length < 2) {
    return { ok: false, message: 'Klan etiketi 2–4 karakter olmalı.' };
  }
  const emblem = CLAN_EMBLEMS.includes(options.emblem) ? options.emblem : CLAN_EMBLEMS[0];
  const color = CLAN_COLORS.find((entry) => entry.id === options.color)?.value || CLAN_COLORS[0].value;

  player.gold -= CLAN_CREATE_COST;
  const clan = {
    id: `clan_${Date.now().toString(36)}`,
    name,
    tag,
    emblem,
    color,
    level: 1,
    xp: 0,
    totalXp: 0,
    createdAt: Date.now(),
    members: [{
      id: 'self',
      name: player.name,
      cls: player.cls,
      level: player.level,
      role: 'leader',
      contribution: 0,
      joinedAt: Date.now(),
    }],
    log: [`${player.name} klanı kurdu.`],
  };
  player.progress.clan = clan;
  return { ok: true, clan };
}

/**
 * Klan deneyimi ekler; katkı payını üyeye yazar ve seviye atlamaları işler.
 * Dönen değer: { clan, leveled, levels }.
 */
export function addClanXp(player, amount, contribution = null) {
  const clan = ensureClan(player);
  if (!clan) return { clan: null, leveled: false, levels: 0 };
  const gain = Math.max(0, Math.round(Number(amount) || 0));
  if (!gain) return { clan, leveled: false, levels: 0 };
  clan.xp += gain;
  clan.totalXp += gain;
  const self = selfMember(clan);
  if (self) {
    const added = Math.max(0, Math.round(Number(contribution) || 0) || (contribution == null ? Math.round(gain * 0.5) : 0));
    self.contribution = Math.max(0, Math.round(Number(self.contribution) || 0) + added);
    bumpClanDaily(clan, added);
  }
  let levels = 0;
  let need = clanXpNeeded(clan.level);
  while (clan.level < CLAN_MAX_LEVEL && need > 0 && clan.xp >= need) {
    clan.xp -= need;
    clan.level += 1;
    levels += 1;
    need = clanXpNeeded(clan.level);
  }
  if (levels > 0) {
    clan.log = Array.isArray(clan.log) ? clan.log : [];
    clan.log.unshift(`Klan ${clan.level}. seviyeye yükseldi.`);
    clan.log = clan.log.slice(0, 12);
  }
  return { clan, leveled: levels > 0, levels };
}

export function canInviteMember(player) {
  const clan = ensureClan(player);
  if (!clan) return { ok: false, message: 'Önce bir klan kur.' };
  if (clan.members.length >= clanMemberCap(clan)) {
    return { ok: false, message: `Klan dolu (${clan.members.length}/${clanMemberCap(clan)}).` };
  }
  return { ok: true, clan };
}

export function inviteMember(player, bot) {
  const check = canInviteMember(player);
  if (!check.ok) return check;
  if (!bot) return { ok: false, message: 'Davet edilecek oyuncu bulunamadı.' };
  const clan = check.clan;
  if (bot.clanId === clan.id || clan.members.some((member) => member.id === bot.id)) {
    return { ok: false, message: 'Bu oyuncu zaten klanında.' };
  }
  if (bot.clanId) return { ok: false, message: 'Bu oyuncu başka bir klanda.' };
  clan.members.push({
    id: bot.id,
    name: bot.name,
    cls: bot.cls,
    level: bot.level,
    role: 'member',
    contribution: 0,
    joinedAt: Date.now(),
  });
  bot.clanId = clan.id;
  bot.clanTag = clan.tag;
  return { ok: true, clan, bot };
}

export function kickMember(player, memberId) {
  const clan = ensureClan(player);
  if (!clan) return { ok: false, message: 'Klan bulunamadı.' };
  const member = clan.members.find((entry) => entry.id === memberId);
  if (!member) return { ok: false, message: 'Üye bulunamadı.' };
  if (member.role === 'leader') return { ok: false, message: 'Lideri klandan çıkaramazsın.' };
  clan.members = clan.members.filter((entry) => entry.id !== memberId);
  return { ok: true, member };
}

export function donateToClan(player, amount = 500) {
  const clan = ensureClan(player);
  if (!clan) return { ok: false, message: 'Klan bulunamadı.' };
  const value = Math.max(50, Math.round(Number(amount) || 0));
  if ((player.gold || 0) < value) return { ok: false, message: `Klan kasası için ${value} altın gerekli.` };
  player.gold -= value;
  const result = addClanXp(player, value * 0.6, value);
  return { ok: true, clan: result.clan, leveled: result.leveled, amount: value };
}

export function disbandClan(player) {
  const clan = ensureClan(player);
  if (!clan) return { ok: false, message: 'Klan bulunamadı.' };
  if (player?.game?.bots?.bots) {
    for (const bot of player.game.bots.bots) {
      if (bot.clanId === clan.id) {
        bot.clanId = null;
        bot.clanTag = null;
      }
    }
  }
  player.progress.clan = null;
  return { ok: true, clan };
}

/** Savaş sonrası klan deneyimi: av deneyiminin dörtte biri. */
export function clanKillXp(monsterXp) {
  return Math.max(1, Math.round((Number(monsterXp) || 0) * 0.25));
}
