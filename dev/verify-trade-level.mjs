/**
 * Takas penceresinde karşı tarafın seviye üstü eşyası uyarısı.
 *
 * Takas, pazarla aynı kararı izler: seviyesi yetmeyen eşya alınabilir, yalnızca
 * çantada bekler. Bu yüzden uyarı engellemez; karşı çantadaki eşyalar teklife
 * girmeden önce görünür bir satırda özetlenir.
 *
 * Çalıştırma: node dev/verify-trade-level.mjs
 */
import { readFileSync } from 'node:fs';
import { createPlayer } from '../js/core/player.js';
import { TradeSystem } from '../js/systems/trade.js';
import { tradeLevelWarning } from '../js/ui/trade-ui.js';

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

const item = (name, level) => ({ id: `it-${name}`, name, level, value: 200, rarity: 'common', slot: 'ring' });

const { tradeLevelWarning: warn } = await import('../js/ui/trade-ui.js');

// --- Satır metni -----------------------------------------------------------
const hero = createPlayer({ name: 'Tester', cls: 'warrior' });
hero.level = 5;

check('uyarı fonksiyonu dışa açık', typeof warn === 'function');
check('seviyesi yeten eşyada satır yok', warn(hero, [item('Yüzük', 5), item('Kemer', 1)]) === '');
check('boş çantada satır yok', warn(hero, []) === '');
check('oyuncu yoksa güvenli', warn(null, [item('Yüzük', 99)]) === '');

const one = warn(hero, [item('Yüzük', 5), item('Kılıç', 12)]);
check('seviye üstü eşya satırı doldurur', one.includes('1 eşya seviyeni aşıyor'), one);
check('eşya adı ve seviyesi yazılır', one.includes('Kılıç (Sv 12)'), one);
check('seviyesi yeten eşya satıra girmez', !one.includes('Yüzük'), one);
check('takasın engellenmediği söylenir', one.includes('Takas serbest') && one.includes('çantanda bekler'), one);

const many = warn(hero, [item('A', 6), item('B', 7), item('C', 8), item('D', 9), item('E', 10)]);
check('beş eşyada sayaç beşi yazar', many.includes('5 eşya seviyeni aşıyor'), many);
check('ilk üç eşya listelenir', many.includes('A (Sv 6)') && many.includes('C (Sv 8)'));
check('kalanlar sayıyla özetlenir', many.includes('+2') && !many.includes('D (Sv 9)'), many);

// --- Arayüz bağlantıları ---------------------------------------------------
const uiSrc = read('ui/trade-ui.js');
check('takas kuralı tek kaynaktan okur', uiSrc.includes("import { equipLevelCheck } from '../data/classes.js'"));
check('satır karşı çantayı tarar', uiSrc.includes('tradeLevelWarning(player, bot.tradeStock || [])'));
check('satır render içinde güncellenir', uiSrc.includes("getElementById('trade-their-warn')"));
check('boş satır gizlenir', uiSrc.includes("classList.toggle('hidden', !warning)"));
check('takas satın almayı/teklifi engellemez', !uiSrc.includes('purchaseBlock') && !uiSrc.includes('canEquip'));

const html = readRoot('index.html');
check('HTML satırı var', html.includes('id="trade-their-warn"'));
check('HTML satırı varsayılan gizli', /id="trade-their-warn"[^>]*class="trade-level-warn hidden"/.test(html));
check('CSS satırı var', /\.trade-level-warn \{/.test(readRoot('styles-extras.css')));

// --- Akış: seviye üstü eşya takasla alınabilir ----------------------------
const player = createPlayer({ name: 'Alici', cls: 'warrior' });
player.level = 2;
const toasts = [];
const chats = [];
const game = {
  player,
  chat: { system: (message) => chats.push(message) },
  ui: { toast: (message, tone) => toasts.push({ message, tone }) },
  save: () => {},
  inventoryUI: { render: () => {} },
  hud: { refresh: () => {} },
  tradeUI: { render: () => {}, close: () => {} },
};
const trade = new TradeSystem(game);
const bot = {
  name: 'Tuccar',
  level: 20,
  gold: 1000,
  state: 'idle',
  tradeStock: [{ ...item('Kutsal Kılıç', 12), slot: 'weapon', kind: 'sword', value: 400 }, item('Yüzük', 1)],
};
check('takas açılır', trade.open(bot) === true);
trade.toggleTheirs(bot.tradeStock[0].id);
trade.toggleTheirs(bot.tradeStock[1].id);
player.inventory.push(item('Takas Yüzüğü', 1));
trade.toggleMine(player.inventory[0].id);
const goldBefore = player.gold;
trade.setGold(50);
trade.session.theirGold = 0;
check('seviye üstü eşya teklife girebilir', trade.session.theirs.has(bot.tradeStock[0].id));
trade.session.myLock = true;
trade.session.theirLock = true;
trade.complete();
check('takas tamamlanır', trade.session === null);
check('seviye üstü eşya çantaya girer', player.inventory.some((entry) => entry.name === 'Kutsal Kılıç'));
check('verilen eşya karşıya geçer', bot.tradeStock.some((entry) => entry.name === 'Takas Yüzüğü'));
check('altın teklifi düşer', player.gold === goldBefore - 50, `${goldBefore} -> ${player.gold}`);
check('takas bildirimi iyi tonda', toasts.some((entry) => entry.tone === 'good'));
check('takas günlüğe yazılır', chats.some((line) => line.includes('takas tamamlandı')));

console.log(`\nTRADE_LEVEL_${failed === 0 ? 'OK' : 'FAIL'} (${passed})${failed ? ` — ${failed} hata` : ''}`);
if (failed) process.exitCode = 1;
