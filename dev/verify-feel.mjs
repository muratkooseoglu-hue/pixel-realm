// Vuruş hissi kapısı (revizyon #67): temiz zamanlama + kamera vurgusu.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  PERFECT_WINDOW, PUNCH_BASE, PUNCH_LIFE, perfectTiming, punchFor, punchScale,
} from '../js/systems/feel.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gameSrc = readFileSync(join(root, 'js/game.js'), 'utf8');
const renderSrc = readFileSync(join(root, 'js/world/render.js'), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

ok('zamanlama penceresi makul ve sabit', () => {
  assert.ok(PERFECT_WINDOW > 0.05 && PERFECT_WINDOW < 0.3);
  assert.equal(PERFECT_WINDOW, 0.16);
  assert.ok(PUNCH_LIFE > 0.05 && PUNCH_LIFE < 0.4);
});

ok('pencere içindeki vuruş temiz sayılır', () => {
  assert.equal(perfectTiming(1.0, 1.0), true); // tam bitişte
  assert.equal(perfectTiming(1.1, 1.0), true);
  assert.equal(perfectTiming(1.16, 1.0), true); // sınır dahil
});

ok('pencere dışı ve geçersiz değerler temiz sayılmaz', () => {
  assert.equal(perfectTiming(1.17, 1.0), false);
  assert.equal(perfectTiming(0.9, 1.0), false); // savuruş henüz bitmemiş
  assert.equal(perfectTiming(NaN, 1.0), false);
  assert.equal(perfectTiming(1.0, undefined), false);
  assert.equal(perfectTiming(1.0, 1.0, 0), true);
});

ok('vurgu ağırlığa göre büyür', () => {
  const base = punchFor();
  const crit = punchFor({ crit: true });
  const finisher = punchFor({ finisher: true });
  const perfect = punchFor({ perfect: true });
  const all = punchFor({ crit: true, finisher: true, perfect: true });
  assert.equal(base.amount, PUNCH_BASE);
  assert.ok(crit.amount > base.amount);
  assert.ok(finisher.amount > crit.amount);
  assert.ok(perfect.amount > base.amount);
  assert.ok(all.amount > finisher.amount && all.amount < 0.1);
  assert.equal(all.life, PUNCH_LIFE);
  assert.equal(punchFor({ perfect: true }).life, PUNCH_LIFE);
});

ok('vurgu ölçeği zamanla söner, sıfırda kapalıdır', () => {
  const punch = { amount: 0.05, life: PUNCH_LIFE };
  assert.ok(Math.abs(punchScale(punch) - 0.05) < 1e-9);
  assert.ok(Math.abs(punchScale({ amount: 0.05, life: PUNCH_LIFE / 2 }) - 0.025) < 1e-9);
  assert.equal(punchScale({ amount: 0.05, life: 0 }), 0);
  assert.equal(punchScale({ amount: 0, life: 0.1 }), 0);
  assert.equal(punchScale(null), 0);
  assert.equal(punchScale(undefined), 0);
});

ok('game.js: zamanlama temel vuruşta okunur, hasar değişmez', () => {
  assert.match(gameSrc, /import \{ cancelSwing, perfectTiming, punchFor, recoilFor, swingLockOf \} from '\.\/systems\/feel\.js';/);
  assert.match(gameSrc, /const perfectSwing = power === 1 && perfectTiming\(this\.time, player\.swingEndsAt\);/);
  assert.match(gameSrc, /player\.swingEndsAt = this\.time \+ player\.attackAnim;/);
  // DPS kayması olmamalı: zamanlama çarpanı hasar satırına girmiyor.
  assert.doesNotMatch(gameSrc, /attack \*= .*perfectSwing/);
  assert.doesNotMatch(gameSrc, /perfectSwing \? [\d.]+ : 1/);
});

ok('game.js: vurgu her vuruşta kurulur ve söner', () => {
  assert.match(gameSrc, /this\.camPunch = punchFor\(\{ crit: result\.crit, finisher, perfect: perfectSwing \}\);/);
  assert.match(gameSrc, /if \(this\.camPunch\) \{\n      this\.camPunch\.life -= dt;\n      if \(this\.camPunch\.life <= 0\) this\.camPunch = null;\n    \}/);
  // Temiz zincir görünür geri bildirim bırakır.
  assert.match(gameSrc, /if \(perfectSwing\) \{\n          \/\/ Temiz zincir görünür olsun/);
  assert.match(gameSrc, /color: '#fde68a', life: 0\.22, maxLife: 0\.22,/);
  // Vurgu if/else'in dışında: kritikte de kurulmalı.
  const critBlock = gameSrc.indexOf('if (result.crit) {');
  const punchAt = gameSrc.indexOf('this.camPunch = punchFor(');
  assert.ok(punchAt > critBlock);
  // Sarsıntı bloğu kritikle sınırlı: temel vuruşta sarsıntı kurulmaz.
  assert.ok(!gameSrc.slice(critBlock, punchAt).includes('} else {'));
  assert.match(gameSrc.slice(critBlock, punchAt), /setShake\(this, 2\.6, 0\.16\)/);
});

ok('render: vurgu zoom ile uygulanır, hareketi azalt kapatır', () => {
  assert.match(renderSrc, /import \{ punchScale, recoilOffset \} from '\.\.\/systems\/feel\.js';/);
  assert.match(renderSrc, /const punch = setting\('reducedMotion'\) \? 0 : punchScale\(game\.camPunch\);/);
  assert.match(renderSrc, /const zoom = \(game\.zoom \|\| VIEW_ZOOM\) \* \(1 \+ punch\);/);
});

console.log(`\nFEEL_OK — ${checks} kontrol`);
