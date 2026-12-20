import { INVENTORY_SIZE } from '../config.js';

/**
 * Oyuncular arası takas — Metin2 tarzı iki taraflı pencere.
 *
 * Her iki taraf da eşya yuvalarına (3×2) ve bir altın alanına teklif koyar.
 * "Tamam"a basan taraf kilitlenir; teklif değişirse iki kilit de açılır.
 * İki taraf da kilitlenince 3 saniyelik geri sayım başlar ve süre sonunda
 * takas tamamlanır. Bot, teklifin değerini tartar; düşükse reddeder, yüksekse
 * altınla dengelemeye çalışır.
 */

const MAX_OFFER = 6;

/** Takas değeri: eşyanın altın değeri, geliştirme ve seviye ile birlikte. */
export function itemTradeValue(item) {
  if (!item) return 0;
  const base = Number(item.value) || (100 + (item.level || 1) * 45);
  const upgrade = 1 + Math.max(0, Number(item.upgrade) || 0) * 0.15;
  const rarity = { common: 1, uncommon: 1.25, rare: 1.6, epic: 2.1, legendary: 2.8 }[item.rarity] || 1;
  return Math.max(1, Math.round(base * upgrade * rarity * 0.35));
}

export class TradeSystem {
  constructor(game) {
    this.game = game;
    this.session = null;
  }

  hasSession() {
    return !!this.session;
  }

  open(bot) {
    const player = this.game.player;
    if (!player || !bot || bot.state === 'dead') return false;
    if (!Array.isArray(bot.tradeStock)) bot.tradeStock = [];
    if (!Number.isFinite(bot.gold)) bot.gold = 300 + (bot.level || 1) * 150;
    this.session = {
      bot,
      mine: new Set(),
      theirs: new Set(),
      myGold: 0,
      theirGold: 0,
      myLock: false,
      theirLock: false,
      countdown: 0,
      timer: null,
      status: 'İki taraf da eşya ve altın koyar; "Tamam"a basınca teklif kilitlenir.',
      token: 0,
    };
    this.game.chat.system(`[Takas] ${bot.name} ile takas penceresi açıldı.`);
    return true;
  }

  value(items, side) {
    if (side === 'mine') {
      return this.game.player.inventory
        .filter((item) => items.has(item.id))
        .reduce((sum, item) => sum + itemTradeValue(item), 0);
    }
    const stock = this.session?.bot?.tradeStock || [];
    return stock.filter((item) => items.has(item.id))
      .reduce((sum, item) => sum + itemTradeValue(item), 0);
  }

  mineTotal() {
    const session = this.session;
    return session ? this.value(session.mine, 'mine') + session.myGold : 0;
  }

  theirTotal() {
    const session = this.session;
    return session ? this.value(session.theirs, 'theirs') + session.theirGold : 0;
  }

  setStatus(text) {
    if (!this.session) return;
    this.session.status = text;
    this.game.tradeUI?.render();
  }

  /** Kilitleri ve geri sayımı sıfırlar; teklif değişince çağrılır. */
  resetLocks() {
    const session = this.session;
    if (!session) return;
    if (session.timer) {
      clearInterval(session.timer);
      session.timer = null;
    }
    session.myLock = false;
    session.theirLock = false;
    session.countdown = 0;
    session.token += 1;
    session.status = 'Teklif değişti; iki taraf da yeniden onaylamalı.';
  }

  setGold(amount) {
    const session = this.session;
    const player = this.game.player;
    if (!session || !player) return;
    const safe = Math.max(0, Math.min(Math.floor(Number(amount) || 0), Math.max(0, player.gold)));
    if (safe === session.myGold) return;
    session.myGold = safe;
    this.resetLocks();
    this.game.tradeUI?.render();
  }

  toggleMine(itemId) {
    const session = this.session;
    const player = this.game.player;
    if (!session || !player) return;
    if (session.mine.has(itemId)) {
      session.mine.delete(itemId);
    } else {
      if (!player.inventory.some((item) => item.id === itemId)) return;
      if (session.mine.size >= MAX_OFFER) {
        this.setStatus(`Teklife en fazla ${MAX_OFFER} eşya koyabilirsin.`);
        return;
      }
      session.mine.add(itemId);
    }
    this.resetLocks();
    this.game.tradeUI?.render();
  }

  toggleTheirs(itemId) {
    const session = this.session;
    if (!session) return;
    const stock = session.bot.tradeStock || [];
    if (session.theirs.has(itemId)) {
      session.theirs.delete(itemId);
    } else {
      if (!stock.some((item) => item.id === itemId)) return;
      if (session.theirs.size >= MAX_OFFER) {
        this.setStatus(`Karşı taraftan en fazla ${MAX_OFFER} eşya isteyebilirsin.`);
        this.game.tradeUI?.render();
        return;
      }
      session.theirs.add(itemId);
    }
    this.resetLocks();
    this.game.tradeUI?.render();
  }

  /** Oyuncu teklifini kilitler ("Tamam"). */
  lock() {
    const session = this.session;
    const player = this.game.player;
    if (!session || !player) return;
    if (session.myLock) return;
    if (!session.mine.size && session.myGold <= 0) {
      this.setStatus('Teklife en az bir eşya ya da altın koymalısın.');
      return;
    }
    if (session.myGold > (player.gold || 0)) {
      this.setStatus('Teklif ettiğin altın elinde yok.');
      return;
    }

    session.myLock = true;
    session.status = `${session.bot.name} teklifi inceliyor…`;
    this.game.tradeUI?.render();

    const token = ++session.token;
    setTimeout(() => {
      if (this.session !== session || session.token !== token || !session.myLock) return;
      this.botDecide(session);
    }, 700 + Math.random() * 800);
  }

  /** Botun değerlendirmesi: reddeder, altınla dengeler ya da kilitlenir. */
  botDecide(session) {
    if (this.session !== session) return;
    const mineValue = this.value(session.mine, 'mine');
    const myTotal = mineValue + session.myGold;
    const theirItems = this.value(session.theirs, 'theirs');
    const theirTotal = theirItems + session.theirGold;

    if (myTotal <= 0) {
      session.myLock = false;
      session.status = `${session.bot.name}: "Karşılığında ne veriyorsun?"`;
      this.game.tradeUI?.render();
      return;
    }

    if (theirTotal > 0 && session.myGold <= 0 && myTotal / theirTotal < 0.55) {
      session.myLock = false;
      session.status = `${session.bot.name}: "Bu teklif benim için çok düşük."`;
      this.game.chat.system(`[Takas] ${session.bot.name} teklifi reddetti: değer dengesiz.`);
      this.game.tradeUI?.render();
      return;
    }

    // Oyuncu çok fazla veriyorsa bot altınla dengelemeye çalışır.
    if (myTotal > theirTotal * 1.9 && (session.bot.gold || 0) > 0) {
      const gap = Math.round((myTotal - theirTotal) * 0.45);
      session.theirGold = Math.max(0, Math.min(session.bot.gold || 0, gap));
    }

    session.theirLock = true;
    session.status = `${session.bot.name} teklifi onayladı.`;
    this.game.tradeUI?.render();
    if (session.myLock) this.startCountdown(session);
  }

  startCountdown(session) {
    if (this.session !== session) return;
    if (session.timer) clearInterval(session.timer);
    session.countdown = 3;
    session.status = 'İki taraf da onayladı — geri sayım başladı.';
    this.game.tradeUI?.render();
    const token = session.token;
    session.timer = setInterval(() => {
      if (this.session !== session || session.token !== token) {
        clearInterval(session.timer);
        return;
      }
      session.countdown -= 1;
      if (session.countdown <= 0) {
        clearInterval(session.timer);
        session.timer = null;
        session.countdown = 0;
        this.complete();
        return;
      }
      session.status = `Takas ${session.countdown} saniye içinde tamamlanıyor…`;
      this.game.tradeUI?.render();
    }, 1000);
  }

  /** Oyuncu kilidi açar. */
  unlock() {
    const session = this.session;
    if (!session) return;
    session.token += 1;
    if (session.timer) {
      clearInterval(session.timer);
      session.timer = null;
    }
    session.myLock = false;
    session.theirLock = false;
    session.countdown = 0;
    session.status = 'Onayı geri aldın; teklifini değiştirebilirsin.';
    this.game.tradeUI?.render();
  }

  complete() {
    const session = this.session;
    const player = this.game.player;
    if (!session || !player) return;
    if (!session.myLock || !session.theirLock) return;
    const bot = session.bot;

    const mineItems = player.inventory.filter((item) => session.mine.has(item.id));
    const theirItems = (bot.tradeStock || []).filter((item) => session.theirs.has(item.id));
    if (!mineItems.length && !theirItems.length && !session.myGold && !session.theirGold) {
      this.setStatus('Takas için eşya seçilmedi.');
      return;
    }
    if ((player.gold || 0) < session.myGold) {
      this.resetLocks();
      this.setStatus('Teklif ettiğin altın elinde kalmadı.');
      return;
    }
    if ((bot.gold || 0) < session.theirGold) {
      this.resetLocks();
      this.setStatus(`${bot.name} teklif ettiği altını veremiyor.`);
      return;
    }
    const finalCount = player.inventory.length - mineItems.length + theirItems.length;
    if (finalCount > INVENTORY_SIZE) {
      this.resetLocks();
      this.setStatus('Çantan dolu: karşı eşyalar sığmıyor. Önce yer aç.');
      return;
    }

    this.session = null;
    if (session.timer) clearInterval(session.timer);

    for (const item of mineItems) {
      const index = player.inventory.indexOf(item);
      if (index >= 0) player.inventory.splice(index, 1);
    }
    bot.tradeStock = (bot.tradeStock || []).filter((item) => !session.theirs.has(item.id));
    player.inventory.push(...theirItems);
    bot.tradeStock.push(...mineItems);

    const goldIn = Math.max(0, session.theirGold);
    const goldOut = Math.max(0, session.myGold);
    player.gold = Math.max(0, (player.gold || 0) - goldOut + goldIn);
    bot.gold = Math.max(0, (bot.gold || 0) + goldOut - goldIn);

    const given = mineItems.length;
    const taken = theirItems.length;
    const goldText = goldIn || goldOut ? ` · ${goldOut} altın verdin, ${goldIn} altın aldın` : '';
    this.game.chat.system(`[Takas] ${bot.name} ile takas tamamlandı — ${given} eşya verdin, ${taken} eşya aldın${goldText}.`);
    this.game.ui.toast(`Takas tamamlandı: ${taken} eşya, ${goldIn} altın aldın.`, 'good');
    this.game.inventoryUI?.render();
    this.game.hud?.refresh();
    this.game.tradeUI?.close();
    this.game.save?.();
  }

  /** Pencere kapanınca veya sahne değişince çağrılır. */
  cancel() {
    if (!this.session) return;
    if (this.session.timer) clearInterval(this.session.timer);
    this.session.token += 1;
    this.session = null;
  }
}
