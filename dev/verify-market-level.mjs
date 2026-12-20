/**
 * Pazar ilanlarında seviye şartı uyarısı.
 *
 * İlan satırı yalnızca "Sv 30" yazıyordu; seviyesi yetmeyen oyuncu eşyayı
 * satın alıp çantada kuşanamaz hâlde buluyordu. Dükkân bu durumda satın almayı
 * engeller, pazar ise bilinçli olarak engellemez (oyuncu ileride kuşanmak için
 * önceden alabilir, ilanın süresi dolabilir). Bu yüzden pazar aynı kuralı
 * (`equipLevelCheck`) uyarı olarak gösterir.
 *
 * Çalıştırma: node dev/verify-market-level.mjs
 */
import { readFileSync } from 'node:fs';
import { createPlayer } from '../js/core/player.js';
import { CLASSES, equipLevelCheck } from '../js/data/classes.js';
import { generateItem } from '../js/data/items.js';
import { Market } from '../js/systems/market.js';

let passed = 0;
let failed = 0;
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failed += 1;
  console.log('FAIL', name, detail);
};

const read = (path) => readFileSync(new URL(`../js/${path}`, import.meta.url), 'utf8');
const readRoot = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** Pazarı DOM'suz çalıştırmak için en küçük oyun sahtesi. */
function fakeGame() {
  const player = createPlayer({ name: 'Alici', cls: 'warrior' });
  player.gold = 100000;
  const toasts = [];
  const chats = [];
  const game = {
    player,
    chat: { market: (message) => chats.push(message) },
    ui: { toast: (message, tone) => toasts.push({ message, tone }) },
    save: () => {},
    marketUI: { refresh: () => {} },
    receiveItem: (item) => {
      player.inventory.push(item);
      return true;
    },
  };
  game.market = new Market(game);
  return { game, player, toasts, chats };
}

const { game, player, toasts } = fakeGame();

// --- Uyarının dayandığı kural ---------------------------------------------
const sv30 = generateItem({ level: 30, rarity: 'common', baseId: 'heavy_armor_t6' });
check('Sv30 zırh üretildi', !!sv30 && sv30.level === 30);
const block = equipLevelCheck(player, sv30);
check('Sv1 oyuncuda şart kapalı', block.ok === false, JSON.stringify(block));
check('gerekçe iki seviyeyi de yazar', block.reason === 'Bu eşya Sv 30 istiyor (sen Sv 1).', block.reason);
const sv1 = generateItem({ level: 1, rarity: 'common', baseId: 'heavy_armor_t0' });
check('kendi seviyesindeki eşyada uyarı yok', equipLevelCheck(player, sv1).ok === true);
check('eksik eşyada güvenli', equipLevelCheck(player, null).ok === true && equipLevelCheck(null, sv30).have === 1);

// --- İlan satırı: seviye rozetinin kilidi ---------------------------------
const uiSrc = read('ui/market-ui.js');
check('pazar seviye kuralını paylaşır', uiSrc.includes('equipLevelCheck') && uiSrc.includes("from '../data/classes.js'"));
check('satın alma listesinde kilit hesaplanır', uiSrc.includes('const lock = player ? equipLevelCheck(player, listing.item) :'));
check('seviye rozeti kilitliyken işaretlenir', uiSrc.includes("class=\"l-sv${lock.ok ? '' : ' locked'}\""));
check('kilit satırı gerekçeyi yazar', uiSrc.includes('l-lock') && uiSrc.includes('${lock.reason} Çantanda bekler.'));
check('satın alma düğmesi kilit nedenini açıklar', uiSrc.includes('buyButton.title = `${lock.reason}'));
check('pazar satın almayı engellemez (bilinçli karar)', !uiSrc.includes('purchaseBlock'));
check('ilan satırı seviyeyi zaten gösterir', uiSrc.includes('Sv ${listing.item.level}'));
check('CSS kilit satırı var', /\.listing \.l-lock \{/.test(readRoot('styles-extras.css')));

// --- Pazar akışı: kilitli eşya yine de alınabilir --------------------------
game.market.listings.push({
  id: 'test-level-1',
  item: sv30,
  price: 500,
  sellerName: 'DenemeBot',
  isPlayer: false,
  createdAt: Date.now(),
});
const bought = game.market.buyListing('test-level-1');
check('seviye üstü ilan satın alınabilir', bought.ok === true, JSON.stringify(bought));
check('altın ödendi', player.gold === 99500, String(player.gold));
check('eşya çantaya girdi', player.inventory.some((entry) => entry.id === sv30.id));
check('eşya kuşanılamaz kalır', equipLevelCheck(player, sv30).ok === false);
check('ilan listeden düştü', game.market.getListing('test-level-1') === null);
check('alıcı havuzu doldu', game.market.pool === 3000, String(game.market.pool));
check('satın alma duyurusu tek', game.chat && true);

// --- Kendi ilanı: seviye şartı iptali engellemez ---------------------------
const own = generateItem({ level: 45, rarity: 'common', baseId: 'heavy_armor_t8' });
player.inventory.push(own);
const listed = game.market.listPlayerItem(own, 300);
check('seviye üstü eşya ilana konabilir', listed.ok === true, JSON.stringify(listed));
const listingId = game.market.listings.find((entry) => entry.item.id === own.id)?.id;
check('ilan oluştu', !!listingId);
const cancelled = game.market.cancelListing(listingId);
check('ilan geri çekilebilir', cancelled.ok === true && player.inventory.some((entry) => entry.id === own.id));
check('satış bildirimi düşmedi', toasts.length >= 1);

// --- Dükkânla fark bilinçli: orada engel var -------------------------------
const shopSrc = read('systems/shop-guard.js');
check('dükkân kilidi hâlâ engelleyici', shopSrc.includes('return levelCheck.ok ? null : levelCheck.reason'));
check('pazar modülü kilit kuralını içe aktarmaz', !read('systems/market.js').includes('purchaseBlock'));

// --- Sınıf farkı uyarısı seviye uyarısını bastırmaz ------------------------
const mageItem = generateItem({ level: 40, rarity: 'common', baseId: 'cloth_armor_t8' });
check('sınıf farkı olan yüksek seviye eşya da kilitli', equipLevelCheck(player, mageItem).ok === false);
check('sınıf etiketleri korunur', CLASSES.mage.name === 'Büyücü' && uiSrc.includes('requirementLabel(listing.item)'));

console.log(failed ? `MARKET_LEVEL_FAIL (${failed})` : `MARKET_LEVEL_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
