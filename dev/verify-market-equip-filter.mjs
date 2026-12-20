/**
 * Pazar: "yalnızca kuşanılabilir" filtresi.
 *
 * R75 pazar ilanını seviye şartıyla işaretliyordu ama 60 ilanın çoğu oyuncunun
 * seviyesinin üstündeyse liste yine kullanılamaz ilanlarla doluyordu. Filtre
 * ilanları `splitByEquip` ile ikiye böler; gizlenen sayı listenin üstünde tek
 * satır olarak yazar. Kural yine `equipLevelCheck` (yeni seviye mantığı yok).
 *
 * Çalıştırma: node dev/verify-market-equip-filter.mjs
 */
import { readFileSync } from 'node:fs';
import { createPlayer } from '../js/core/player.js';
import { equipLevelCheck } from '../js/data/classes.js';
import { generateItem } from '../js/data/items.js';
import { equipFilterNote, splitByEquip } from '../js/systems/market-equip-filter.js';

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

// --- Saf bölme -------------------------------------------------------------
const player = createPlayer({ name: 'Filtre', cls: 'warrior' });
const low = generateItem({ level: 1, rarity: 'common', baseId: 'heavy_armor_t0' });
const high = generateItem({ level: 30, rarity: 'rare', baseId: 'heavy_armor_t6' });
const listings = [
  { id: 'a', item: low, price: 100 },
  { id: 'b', item: high, price: 500 },
  { id: 'c', item: null, price: 10 },
];

const filtered = splitByEquip(player, listings, true);
check('uygun ilan görünür kalır', filtered.visible.some((entry) => entry.id === 'a'));
check('seviye üstü ilan gizlenir', filtered.hidden.length === 1 && filtered.hidden[0].id === 'b', JSON.stringify(filtered.hidden.map((entry) => entry.id)));
check('eşyasız ilan güvenli kalır', filtered.visible.some((entry) => entry.id === 'c'));
check('bölme girdiyi değiştirmez', listings.length === 3);
check('filtre kapalıyken hepsi görünür', splitByEquip(player, listings, false).visible.length === 3);
check('filtre kapalıyken gizlenen yok', splitByEquip(player, listings, false).hidden.length === 0);
check('oyuncusuz filtre hepsini görünür bırakır', splitByEquip(null, listings, true).visible.length === 3);
check('bozuk girdi güvenli', splitByEquip(player, null, true).visible.length === 0);
check('bölme kopya döner', splitByEquip(player, listings, false).visible !== listings);
check('kural tek kaynak', (() => {
  // Sahte bir Sv15 oyuncu: Sv30 ilan gizlenir, Sv1 ilan kalır.
  const mid = { ...player, level: 15 };
  const result = splitByEquip(mid, [listings[0], listings[1]], true);
  return result.visible.length === 1
    && result.hidden.length === 1
    && equipLevelCheck(mid, high).ok === false;
})());

// --- Not -------------------------------------------------------------------
check('gizlenen yoksa not yok', equipFilterNote(0) === null && equipFilterNote(null) === null);
const note = equipFilterNote(2);
check('not sayıyı yazar', typeof note === 'string' && note.includes('2 ilan'), note);
check('not nedenini ve sonucu yazar', note.includes('seviyenin altında') && note.includes('Kuşanabildiklerin listelendi'), note);

// --- Arayüz bağlantısı ----------------------------------------------------
const html = readRoot('index.html');
check('HTML: kuşanabilir onay kutusu var', html.includes('id="filter-equip"') && html.includes('type="checkbox"'));
check('HTML: etiket yazısı var', html.includes('Kuşanabilir'));
check('HTML: ipucu var', html.includes('title="Yalnızca seviyenin yetiştiği eşyaları göster"'));

const uiSrc = read('ui/market-ui.js');
check('pazar yardımcıyı paylaşır', uiSrc.includes("from '../systems/market-equip-filter.js'"));
check('onay kutusu bağlanır', uiSrc.includes("document.getElementById('filter-equip')"));
check('değişim listeyi tazeler', uiSrc.includes("this.equipEl?.addEventListener('change', () => this.renderBuy());"));
check('liste seviyeye göre bölünür', uiSrc.includes('splitByEquip(this.game.player, listings, this.equipEl?.checked)'));
check('gizlenen sayı saklanır', uiSrc.includes('this.hiddenByEquip = split.hidden.length;'));
check('bölme sıralamadan önce çalışır', uiSrc.indexOf('splitByEquip(') < uiSrc.indexOf("if (sort === 'price-asc')"));
check('not listenin üstünde çizilir', uiSrc.includes("note.className = 'filter-note';") && uiSrc.includes('this.listEl.appendChild(note);'));
check('not yalnızca kutu açıkken yazılır', uiSrc.includes('equipFilterNote(this.equipEl?.checked ? this.hiddenByEquip : 0)'));
check('öneri satırı (R75) korunur', uiSrc.includes('const lock = player ? equipLevelCheck(player, listing.item)'));
check('yeni seviye mantığı yok', !read('systems/market-equip-filter.js').includes('Math.round('));

// --- CSS -------------------------------------------------------------------
const css = readRoot('styles-extras.css');
check('CSS: onay kutusu kutusu', /\.filter-toggle \{/.test(css) && css.includes('.filter-toggle:has(input:checked)'));
check('CSS: uyarı notu', /\.filter-note \{[^}]*#fbbf24/.test(css));
check('CSS: seçili kutu vurgusu', css.includes('accent-color: #7dd3fc'));

// --- Pazar akışı: filtre kararı gerçek ilanlarda --------------------------
import { Market } from '../js/systems/market.js';
const game = {
  player,
  chat: { market: () => {} },
  ui: { toast: () => {} },
  save: () => {},
  marketUI: { refresh: () => {} },
  receiveItem: (item) => {
    player.inventory.push(item);
    return true;
  },
};
game.market = new Market(game);
game.market.listings.push({ id: 'm-low', item: low, price: 100, sellerName: 'Bot', isPlayer: false, createdAt: 1 });
game.market.listings.push({ id: 'm-high', item: high, price: 400, sellerName: 'Bot', isPlayer: false, createdAt: 2 });
const live = splitByEquip(player, game.market.listings.filter((entry) => !entry.isPlayer), true);
check('pazar ilanları seviyeye göre bölünür', live.visible.length === 1 && live.hidden.length === 1);
player.gold = 1000;
const bought = game.market.buyListing('m-high');
check('filtre önceden almayı engellemez (R75 kararı)', bought.ok === true && player.inventory.some((entry) => entry.id === high.id));

console.log(failed ? `MARKET_EQUIP_FILTER_FAIL (${failed})` : `MARKET_EQUIP_FILTER_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
