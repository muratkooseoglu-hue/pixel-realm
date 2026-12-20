import { xpNeeded } from '../data/classes.js';
import { addMasteryXp } from './mastery.js';
import { realDayKey, daySeed as hashDay } from './daykey.js';

/**
 * Ödüllü sözleşmeler (günlük av/keşif hedefleri).
 *
 * Gerçek gün değişince üç sözleşme üretilir; ilerleme oyun içi olaylardan
 * otomatik beslenir. Tamamlanan sözleşme ödülü panelden alınır (C tuşu).
 */

const POOL = [
  { id: 'cull', name: 'Kırpma Görevi', desc: '12 yaratık avla.', metric: 'kills', target: 12, gold: 140, xp: 260 },
  { id: 'elite', name: 'Nadir Av', desc: '2 nadir (elit) yaratık devir.', metric: 'elite', target: 2, gold: 220, xp: 360 },
  { id: 'boss', name: 'Bölge Bekçisi', desc: 'Bir bölge bossunu yen.', metric: 'boss', target: 1, gold: 320, xp: 520 },
  { id: 'depths', name: 'Zindan Derinliği', desc: 'Bir zindan katını temizle.', metric: 'dungeon', target: 1, gold: 260, xp: 420 },
  { id: 'explore', name: 'Kâşif Rotası', desc: '2 keşif noktası bul.', metric: 'discover', target: 2, gold: 180, xp: 300 },
  { id: 'coin', name: 'Altın Peşinde', desc: '400 altın topla.', metric: 'gold', target: 400, gold: 200, xp: 280 },
  { id: 'waystone', name: 'Yol Ağı', desc: 'Yeni bir yol taşı aç.', metric: 'waystone', target: 1, gold: 240, xp: 340 },
  { id: 'rare', name: 'Fısıltı Avı', desc: '1 nadir av olayını yakala.', metric: 'rare', target: 1, gold: 300, xp: 460 },
  { id: 'krypt', name: 'Kript Nöbeti', desc: 'Kript\'te 2 kat temizle.', metric: 'dungeon', target: 2, gold: 340, xp: 520 },
  { id: 'streak', name: 'Seri Avcı', desc: '8 yaratık avla.', metric: 'kills', target: 8, gold: 110, xp: 200 },
];

function daySeed(day) {
  let x = (Math.imul(day + 1, 2654435761) >>> 0) || 1234567;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >> 17;
    x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  };
}

export class Contracts {
  constructor(game) {
    this.game = game;
  }

  ensure() {
    const game = this.game;
    const player = game.player;
    if (!player?.progress) return [];
    const progress = player.progress;
    if (!progress.contracts) progress.contracts = { day: null, list: [], claimed: [] };
    const day = realDayKey();
    const data = progress.contracts;
    if (data.day === day && Array.isArray(data.list) && data.list.length) return data.list;

    const rand = daySeed(hashDay(day));
    const pool = [...POOL];
    const picked = [];
    while (picked.length < 3 && pool.length) {
      const index = Math.floor(rand() * pool.length);
      picked.push(pool.splice(index, 1)[0]);
    }
    data.day = day;
    data.claimed = [];
    data.list = picked.map((entry) => ({ id: entry.id, value: 0 }));
    return data.list;
  }

  def(id) {
    return POOL.find((entry) => entry.id === id) || null;
  }

  /**
   * Seviyeye göre hedef: Sv60 oyuncusuna "12 yaratık avla" demek anlamsız.
   * Öldürme ve altın hedefleri seviyeyle birlikte büyür, diğerleri sabit kalır.
   */
  targetFor(def, level = this.game.player?.level) {
    const lv = Math.max(1, level || 1);
    if (def.metric === 'kills') return Math.round(def.target * (1 + lv * 0.012));
    if (def.metric === 'gold') return Math.round(def.target * (1 + lv * 0.05));
    return def.target;
  }

  /** Ödül de hedef gibi seviyeyle büyür; sabit ödül Sv60'ta anlamsızdı. */
  rewardFor(def, level = this.game.player?.level) {
    const lv = Math.max(1, level || 1);
    return {
      gold: def.gold + lv * 40,
      xp: def.xp + Math.round(xpNeeded(lv) * 0.04),
    };
  }

  /** Metin, ölçeklenen hedefle aynı sayıyı göstersin. */
  describe(def, target) {
    switch (def.metric) {
      case 'kills': return `${target} yaratık avla.`;
      case 'elite': return `${target} nadir (elit) yaratık devir.`;
      case 'gold': return `${target} altın topla.`;
      case 'dungeon': return `${target} zindan katı temizle.`;
      case 'discover': return `${target} keşif noktası bul.`;
      default: return def.desc;
    }
  }

  /** Kayıtlı ilerlemeyi okunabilir listeye çevirir. */
  list() {
    const player = this.game.player;
    if (!player?.progress) return [];
    this.ensure();
    const data = player.progress.contracts;
    return data.list.map((entry) => {
      const def = this.def(entry.id);
      if (!def) return null;
      const target = this.targetFor(def);
      const done = entry.value >= target;
      const reward = this.rewardFor(def, player.level);
      return {
        ...def,
        desc: this.describe(def, target),
        target,
        value: Math.min(entry.value, target),
        done,
        claimed: data.claimed.includes(def.id),
        goldReward: reward.gold,
        xpReward: reward.xp,
      };
    }).filter(Boolean);
  }

  bump(metric, amount = 1) {
    const player = this.game.player;
    if (!player?.progress || amount <= 0) return;
    this.ensure();
    const data = player.progress.contracts;
    for (const entry of data.list) {
      const def = this.def(entry.id);
      if (!def || def.metric !== metric) continue;
      if (data.claimed.includes(entry.id)) continue;
      entry.value = Math.min(this.targetFor(def), entry.value + amount);
    }
  }

  onKill(monster) {
    this.bump('kills', 1);
    if (monster?.elite) this.bump('elite', 1);
    if (monster?.event) this.bump('rare', 1);
  }

  onBoss() {
    this.bump('boss', 1);
  }

  onDungeonFloor() {
    this.bump('dungeon', 1);
  }

  onDiscover() {
    this.bump('discover', 1);
  }

  onWaystone() {
    this.bump('waystone', 1);
  }

  onGold(amount) {
    this.bump('gold', Math.max(0, Math.round(amount)));
  }

  claim(id) {
    const game = this.game;
    const player = game.player;
    if (!player?.progress) return { ok: false, reason: 'Karakter yok.' };
    this.ensure();
    const data = player.progress.contracts;
    const entry = data.list.find((item) => item.id === id);
    const def = this.def(id);
    if (!entry || !def) return { ok: false, reason: 'Sözleşme bulunamadı.' };
    if (data.claimed.includes(id)) return { ok: false, reason: 'Bu sözleşme zaten alındı.' };
    if (entry.value < this.targetFor(def)) return { ok: false, reason: 'Sözleşme henüz tamamlanmadı.' };

    const reward = this.rewardFor(def, player.level);
    const gold = reward.gold;
    const xp = reward.xp;
    player.gold += gold;
    data.claimed.push(id);
    game.gainXp(xp);
    const mastery = addMasteryXp(player, 30);
    game.chat.system(`[Sözleşme] ${def.name} tamamlandı: +${gold} altın, +${xp} XP.`);
    game.ui.toast(`Sözleşme ödülü: +${gold} altın`, 'legendary');
    if (mastery.leveled) game.ui.toast(`Ustalık seviyesi ${mastery.level}!`, 'good');
    game.hud.refresh();
    game.save();
    return { ok: true, gold, xp };
  }

  claimAll() {
    const results = [];
    for (const entry of this.list()) {
      if (!entry.done || entry.claimed) continue;
      results.push(this.claim(entry.id));
    }
    return results;
  }
}
