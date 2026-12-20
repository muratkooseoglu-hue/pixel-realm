import { INVENTORY_SIZE } from '../config.js';
import { computeItemValue, generateItem, suggestedPrice } from '../data/items.js';
import { MARKET_SELLER_NAMES } from '../data/names.js';
import { chance, clamp, pick, rand, randInt, shuffle, uid } from '../utils.js';

const MAX_BOT_LISTINGS = 26;
const BOT_LISTING_TTL = 9 * 60 * 1000;

export class Market {
  constructor(game) {
    this.game = game;
    this.listings = [];
    this.nextBotListing = rand(4, 8);
    this.nextSaleCheck = 6;
    this.saleLog = [];
    // Bot alıcıların gerçek bir bütçesi var: alım oyuncu altını yaratmaz,
    // havuzdan ödenir. Havuz oyuncunun pazardan alımıyla dolar; dışarıdan
    // altın basan zaman akışı kaldırıldı, böylece pazar gerçekten kapalı devre.
    this.pool = 2500;
  }

  /** Pazar durumunu kayda yazar (havuz + endeks için son satışlar). */
  serialize() {
    return { pool: this.pool, saleLog: this.saleLog.slice(-20) };
  }

  /** Kayıttan pazar durumunu geri yükler; eski kayıtlarda alan yoksa varsayılan kalır. */
  restore(state) {
    if (!state || typeof state !== 'object') return;
    const pool = Number(state.pool);
    if (Number.isFinite(pool)) this.pool = clamp(Math.round(pool), 0, 20000);
    if (Array.isArray(state.saleLog)) {
      this.saleLog = state.saleLog
        .filter((entry) => entry && Number.isFinite(Number(entry.price)))
        .slice(-20);
    }
  }

  seed() {
    for (let i = 0; i < 10; i += 1) this.addBotListing(true);
    this.prune();
  }

  /** Son 20 oyuncu satışının medyan fiyatı (piyasa endeksi). */
  marketIndex() {
    const prices = this.saleLog.slice(-20).map((entry) => entry.price).sort((a, b) => a - b);
    if (prices.length < 3) return null;
    return prices[Math.floor(prices.length / 2)];
  }

  restorePlayerListings(saved = []) {
    const player = this.game.player;
    for (const entry of saved) {
      if (!entry || !entry.item || !(entry.price > 0)) continue;
      this.listings.push({
        id: entry.id || uid('lst'),
        item: entry.item,
        price: Math.max(1, Math.round(entry.price)),
        sellerName: player.name,
        isPlayer: true,
        createdAt: Date.now(),
      });
    }
  }

  botListings() {
    return this.listings.filter((listing) => !listing.isPlayer);
  }

  playerListings() {
    return this.listings.filter((listing) => listing.isPlayer);
  }

  getListing(id) {
    return this.listings.find((listing) => listing.id === id) || null;
  }

  addBotListing(silent = false) {
    const player = this.game.player;
    // Geç oyun pazarı da canlı kalsın: ilan seviyesi oyuncuyla birlikte büyür.
    const level = clamp(player.level + randInt(-3, 3), 1, 60);
    const item = generateItem({ level, rarityBias: rand(0.1, 0.8) });
    if (chance(0.25)) {
      item.upgrade = randInt(1, 4);
      item.value = computeItemValue(item);
    }
    const price = Math.max(10, Math.round((item.value * rand(0.8, 1.35)) / 5) * 5);
    const sellerName = pick(MARKET_SELLER_NAMES);
    this.listings.push({
      id: uid('lst'),
      item,
      price,
      sellerName,
      isPlayer: false,
      createdAt: Date.now(),
    });
    if (!silent && item.rarity === 'legendary') {
      this.game.chat.market(`${sellerName} pazara bir ${item.name} koydu! (${price} altın)`);
    }
  }

  update(dt) {
    this.nextBotListing -= dt;
    if (this.nextBotListing <= 0) {
      this.nextBotListing = rand(9, 17);
      if (this.botListings().length < MAX_BOT_LISTINGS) this.addBotListing();
    }

    this.nextSaleCheck -= dt;
    if (this.nextSaleCheck <= 0) {
      this.nextSaleCheck = 7;
      this.tryBotPurchase();
      this.prune();
    }
  }

  prune() {
    const now = Date.now();
    this.listings = this.listings.filter((listing) => {
      if (listing.isPlayer) return true;
      return now - listing.createdAt < BOT_LISTING_TTL;
    });
    while (this.botListings().length < 10) this.addBotListing(true);
  }

  tryBotPurchase() {
    const player = this.game.player;
    const mine = this.playerListings();
    if (!mine.length) return null;
    for (const listing of shuffle(mine)) {
      const value = Math.max(15, listing.item.value || 15);
      const ratio = listing.price / value;
      let buyChance = 0;
      if (ratio <= 0.75) buyChance = 0.55;
      else if (ratio <= 1.0) buyChance = 0.32;
      else if (ratio <= 1.3) buyChance = 0.14;
      else if (ratio <= 1.7) buyChance = 0.05;
      else buyChance = 0.015;

      if (!chance(buyChance)) continue;
      // Alıcının bütçesi yetmiyorsa satın alma gerçekleşmez.
      if (this.pool < listing.price) continue;

      const buyer = pick(MARKET_SELLER_NAMES);
      this.pool -= listing.price;
      // %5 pazar vergisi: altın sarnıcı, enflasyonu yavaşlatır.
      const tax = Math.max(1, Math.round(listing.price * 0.05));
      const net = Math.max(1, listing.price - tax);
      player.gold += net;
      this.listings = this.listings.filter((entry) => entry.id !== listing.id);
      this.saleLog.push({ item: listing.item, price: listing.price, buyer, tax, at: Date.now() });
      this.game.onMarketSale(listing, buyer, net);
      return listing;
    }
    return null;
  }

  listPlayerItem(item, price) {
    const player = this.game.player;
    if (!item) return { ok: false, message: 'Önce bir eşya seç.' };
    const index = player.inventory.findIndex((entry) => entry.id === item.id);
    if (index === -1) return { ok: false, message: 'Bu eşya çantanda değil.' };
    const amount = Math.floor(Number(price));
    if (!Number.isFinite(amount) || amount < 1) return { ok: false, message: 'Geçerli bir fiyat gir.' };
    if (amount > 9999999) return { ok: false, message: 'Fiyat çok yüksek.' };

    player.inventory.splice(index, 1);
    this.listings.push({
      id: uid('lst'),
      item,
      price: amount,
      sellerName: player.name,
      isPlayer: true,
      createdAt: Date.now(),
    });
    this.game.chat.market(`İlan verildi: ${item.name} — ${amount} altın.`);
    this.game.ui.toast(`${item.name} pazara koyuldu.`, 'good');
    this.game.save();
    this.game.marketUI.refresh();
    return { ok: true, message: 'İlan oluşturuldu.' };
  }

  buyListing(id) {
    const player = this.game.player;
    const listing = this.getListing(id);
    if (!listing) return { ok: false, message: 'İlan artık mevcut değil.' };
    if (listing.isPlayer) return { ok: false, message: 'Kendi ilanını satın alamazsın.' };
    if (player.gold < listing.price) return { ok: false, message: 'Yeterli altının yok.' };
    // Çanta doluysa işlem hiç başlamaz: receiveItem eşyayı altına çevirdiği
    // için eski akışta oyuncu parayı ödeyip "çantana eklendi" görüyordu.
    if (player.inventory.length >= INVENTORY_SIZE) {
      return { ok: false, message: 'Çantan dolu; önce yer aç.' };
    }

    player.gold -= listing.price;
    const added = this.game.receiveItem(listing.item);
    if (!added) {
      player.gold += listing.price;
      return { ok: false, message: 'Eşya çantaya eklenemedi.' };
    }
    // Oyuncunun ödediği altın alıcı havuzuna döner: pazar kapalı devre çalışır.
    this.pool = Math.min(20000, this.pool + listing.price);
    this.listings = this.listings.filter((entry) => entry.id !== id);
    // Ganimet filtresi eşyayı otomatik satmış olabilir; mesaj çantada olup
    // olmadığına göre doğru şeyi söylesin.
    const inBag = player.inventory.some((entry) => entry.id === listing.item.id);
    this.game.chat.market(`${listing.item.name} satın alındı — ${listing.price} altın.`);
    this.game.ui.toast(
      inBag ? `${listing.item.name} çantana eklendi.` : `${listing.item.name} ganimet filtresiyle altına çevrildi.`,
      inBag ? 'good' : 'warn',
    );
    this.game.save();
    this.game.marketUI.refresh();
    return { ok: true, message: 'Satın alındı.' };
  }

  cancelListing(id) {
    const player = this.game.player;
    const listing = this.getListing(id);
    if (!listing || !listing.isPlayer) return { ok: false, message: 'İlan bulunamadı.' };
    if (player.inventory.length >= INVENTORY_SIZE) return { ok: false, message: 'Çantan dolu, ilanı iptal edemezsin.' };
    this.listings = this.listings.filter((entry) => entry.id !== id);
    player.inventory.push(listing.item);
    this.game.chat.market(`${listing.item.name} ilanı geri çekildi.`);
    this.game.save();
    this.game.marketUI.refresh();
    return { ok: true, message: 'İlan iptal edildi.' };
  }

  priceHint(item) {
    return suggestedPrice(item);
  }
}
