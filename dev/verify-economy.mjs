// Ekonomi telemetrisi kapısı (revizyon #62).
// Altın erişimcisi, gün devri, etiketler ve kayıt güvenliği doğrulanır.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CLASSES } from '../js/data/classes.js';
import { createPlayer, serializePlayer } from '../js/core/player.js';
import { realDayKey } from '../js/systems/daykey.js';
import {
  OTHER_FLOW, attachGoldLedger, economySummary, goldLedger, resetGoldLedger, tagGold,
} from '../js/systems/economy.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const gameSrc = read('js/game.js');
const debugSrc = read('js/ui/debug-ui.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const fresh = (gold = 1000) => attachGoldLedger({ gold, progress: {} });

ok('erişimci bakiyeyi değiştirmez', () => {
  const player = fresh(1234);
  assert.equal(player.gold, 1234);
  assert.equal(goldLedger(player).in, 0);
  assert.equal(goldLedger(player).out, 0);
});

ok('gelir ve gider ayrı toplanır', () => {
  const player = fresh(500);
  player.gold += 250;
  player.gold -= 100;
  const summary = economySummary(player);
  assert.equal(summary.in, 250);
  assert.equal(summary.out, 100);
  assert.equal(summary.net, 150);
  assert.equal(player.gold, 650);
});

ok('etiket bir sonraki değişimi adlandırır', () => {
  const player = fresh(0);
  tagGold(player, 'av');
  player.gold += 300;
  tagGold(player, 'demirci');
  player.gold -= 120;
  const summary = economySummary(player);
  const av = summary.flows.find((flow) => flow.key === 'av');
  const forge = summary.flows.find((flow) => flow.key === 'demirci');
  assert.equal(av.in, 300);
  assert.equal(av.label, 'Av ödülü');
  assert.equal(forge.out, 120);
});

ok('etiket tek kullanımlıktır', () => {
  const player = fresh(0);
  tagGold(player, 'av');
  player.gold += 10;
  player.gold += 10;
  const flows = Object.fromEntries(goldLedger(player).flows ? Object.entries(goldLedger(player).flows) : []);
  assert.equal(flows.av.in, 10);
  assert.equal(flows[OTHER_FLOW].in, 10);
});

ok('ikinci kez bağlamak çift saymaz', () => {
  const player = fresh(100);
  attachGoldLedger(player);
  attachGoldLedger(player);
  player.gold += 50;
  assert.equal(player.gold, 150);
  assert.equal(goldLedger(player).in, 50);
});

ok('gün değişince defter sıfırlanır', () => {
  const player = fresh(0);
  player.gold += 400;
  assert.equal(goldLedger(player).in, 400);
  player.progress.economy.day = '2000-01-01';
  const summary = economySummary(player);
  assert.equal(summary.day, realDayKey());
  assert.equal(summary.in, 0);
  assert.equal(summary.out, 0);
  assert.deepEqual(summary.flows, []);
});

ok('özet büyük kalemleri önce verir ve limitle keser', () => {
  const player = fresh(10000);
  for (const [reason, amount] of [['av', 900], ['pazar', 300], ['iksir', 60], ['tamir', 20]]) {
    tagGold(player, reason);
    player.gold -= amount;
  }
  const summary = economySummary(player, 2);
  assert.equal(summary.flows.length, 2);
  assert.equal(summary.flows[0].key, 'av');
  assert.equal(summary.flows[1].key, 'pazar');
  assert.equal(economySummary(player, 9).flows.length, 4);
});

ok('bakiye tamsayıya yuvarlanır, bozuk değer 0 olur', () => {
  const player = fresh(0);
  player.gold = 10.6;
  assert.equal(player.gold, 11);
  player.gold = 'abc';
  assert.equal(player.gold, 0);
});

ok('defter kayda sızmaz, bakiye kayda girer', () => {
  const player = fresh(750);
  player.gold += 25;
  const json = JSON.stringify(player);
  assert.ok(!json.includes('__goldLedger'), 'erişimci bayrağı serileşmemeli');
  assert.ok(!json.includes('__goldReason'));
  assert.ok(json.includes('"gold":775'));
  const data = JSON.parse(json);
  assert.equal(data.progress.economy.in, 25);
});

ok('reset defteri temizler, bakiyeye dokunmaz', () => {
  const player = fresh(320);
  player.gold += 80;
  resetGoldLedger(player);
  assert.equal(player.gold, 400);
  assert.equal(economySummary(player).in, 0);
});

ok('gerçek oyuncu: createPlayer + serialize uyumlu', () => {
  const cls = Object.keys(CLASSES)[0];
  const player = createPlayer({ name: 'Kese', cls });
  const start = player.gold;
  attachGoldLedger(player);
  tagGold(player, 'av');
  player.gold += 120;
  assert.equal(player.gold, start + 120);
  assert.equal(economySummary(player).in, 120);
  const saved = serializePlayer(player);
  assert.equal(saved.gold, start + 120);
  assert.equal(saved.progress.economy.flows.av.in, 120);
});

ok('game.js: oyuncu başlarken bağlanır, av etiketlenir', () => {
  assert.match(gameSrc, /import \{ attachGoldLedger, tagGold \} from '\.\/systems\/economy\.js';/);
  assert.match(gameSrc, /this\.player = player;\n    \/\/ Altın erişimcisi[\s\S]{0,120}attachGoldLedger\(player\);/);
  assert.match(gameSrc, /tagGold\(player, 'av'\);\n    player\.gold \+= gold;/);
});

ok('debug paneli kese ve akış satırlarını yazar', () => {
  assert.match(debugSrc, /import \{ economySummary \} from '\.\.\/systems\/economy\.js';/);
  assert.match(debugSrc, /const money = economySummary\(player, 3\);/);
  assert.match(debugSrc, /\['Kese',/);
  assert.match(debugSrc, /\['Akış', flowLine\]/);
});

console.log(`\nECONOMY_OK — ${checks} kontrol`);
