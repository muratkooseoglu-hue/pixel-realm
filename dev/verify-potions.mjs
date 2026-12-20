/**
 * R44–R45 — Toplu iksir alımı ve otomatik iksir eşiği uyarısı.
 *
 * Satın alma planı saftır: çanta tavanı, kese ve istenen sayı birlikte
 * sınırlanır. Eşik uyarısı can yüzdesinden hesaplanır; arayüz bağlantısı
 * kaynak taramasıyla doğrulanır.
 */
import { readFileSync } from 'node:fs';
import { POTION_STOCK_MAX } from '../js/config.js';
import { autoPotionState, planPotionPurchase } from '../js/systems/potions.js';

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

check('çanta tavanı 30', POTION_STOCK_MAX === 30);
const rich = { gold: 1000, potions: 0 };
const plan5 = planPotionPurchase(rich, 25, 5, POTION_STOCK_MAX);
check('beşlik alım hesaplanır', plan5.bought === 5 && plan5.total === 125 && plan5.reason === null);
check('alım sonrası kese düşer', rich.gold - plan5.total === 875);

const poor = planPotionPurchase({ gold: 60, potions: 0 }, 25, 5, 30);
check('kese yetmeyince kısmi alınır', poor.bought === 2 && poor.total === 50 && poor.reason === 'gold');
const nearlyFull = planPotionPurchase({ gold: 5000, potions: 28 }, 25, 5, 30);
check('çanta dolunca kısmi alınır', nearlyFull.bought === 2 && nearlyFull.reason === 'space');
const full = planPotionPurchase({ gold: 5000, potions: 30 }, 25, 10, 30);
check('dolu çantada alım yok', full.bought === 0 && full.reason === 'full' && full.total === 0);
const broke = planPotionPurchase({ gold: 10, potions: 0 }, 25, 10, 30);
check('yetersiz altında alım yok', broke.bought === 0 && broke.reason === 'poor');
check('birim fiyat en az 1', planPotionPurchase({ gold: 100, potions: 0 }, 0, 1, 30).cost === 1);
check('bozuk oyuncu çökmez', planPotionPurchase(null, 25, 1, 30).bought === 0);

const low = autoPotionState(30, 100, 35);
check('eşik altı uyarı verir', low.active && low.low && Math.round(low.percent) === 30);
check('eşik üstü sessiz', autoPotionState(60, 100, 35).low === false);
check('eşik kapalıyken uyarı yok', autoPotionState(5, 100, 0).active === false && autoPotionState(5, 100, 0).low === false);
check('sıfır can/max çökmez', autoPotionState(0, 0, 50).percent === 0);

const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const shopUi = readFileSync(new URL('../js/ui/potion-shop-ui.js', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../js/ui/hud.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles-extras.css', import.meta.url), 'utf8');

check('oyun toplu planı kullanır', gameSrc.includes('planPotionPurchase') && gameSrc.includes('buyPotions(count = 1)'));
check('iksirci dükkânı 1/5/10 ve doldur sunar',
  shopUi.includes('const BULK = [1, 5, 10]') && shopUi.includes('data-buy="fill"'));
check('dükkân oyuncuya bağlı', gameSrc.includes('this.potionShopUI.open()'));
check('HUD eşik altında uyarı sınıfı verir',
  hud.includes('autoPotionState') && hud.includes("toggle('auto-pot-warn'"));
check('eşik sınıfı ve boş çanta stili var',
  css.includes('.bar.hp.auto-pot-warn') && css.includes('.stat-chip.potion.is-empty'));
check('iksir bitti bildirimi var', hud.includes('İksirin bitti: otomatik iksir devre dışı.'));

console.log(failed ? `POTIONS_FAIL (${failed})` : `POTIONS_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
