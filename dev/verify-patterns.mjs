// Düşman desenleri kapısı (revizyon #60).
// `patterns.js` koreografisini ve monster-ai/render bağlantısını doğrular.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  ALT_CHANCE, ARCHETYPE_ALT, PATTERN_META, TELEGRAPH_KINDS,
  choosePattern, makeWindup, patternVariety, recoveryOf,
} from '../js/systems/patterns.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const ai = read('js/systems/monster-ai.js');
const render = read('js/world/render.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const monster = (over = {}) => ({
  pattern: 'slam', archetype: 'brute', windupTime: 0.7, slamRadius: 120,
  zoneRadius: 90, radius: 18, x: 100, y: 200, ...over,
});

ok('beş telegraflı desen tanımlı, hepsi toparlanma içeriyor', () => {
  assert.deepEqual(TELEGRAPH_KINDS.sort(), ['charge', 'leap', 'slam', 'volley', 'zone']);
  for (const kind of TELEGRAPH_KINDS) {
    assert.ok(PATTERN_META[kind].recovery > 0, kind);
    assert.ok(PATTERN_META[kind].total >= 0.4, kind);
  }
});

ok('telegrafsız desenler (melee/ranged/support) olduğu gibi döner', () => {
  for (const pattern of ['melee', 'ranged', 'support']) {
    assert.equal(choosePattern(monster({ pattern }), () => 0), pattern);
  }
});

ok('yedek desen yalnızca zar tutunca seçilir', () => {
  const brute = monster();
  assert.equal(choosePattern(brute, () => 0), 'charge');
  assert.equal(choosePattern(brute, () => 0.99), 'slam');
  assert.ok(ALT_CHANCE > 0 && ALT_CHANCE < 0.5);
});

ok('tek desenli arketiplerde sapma yok', () => {
  for (const archetype of ['stalker', 'support', 'boss']) {
    const m = monster({ archetype });
    assert.equal(choosePattern(m, () => 0), 'slam');
  }
  assert.equal(ARCHETYPE_ALT.stalker, null);
});

ok('her yedek desen geçerli bir telegraf türü', () => {
  for (const [archetype, alt] of Object.entries(ARCHETYPE_ALT)) {
    if (alt === null) continue;
    assert.ok(PATTERN_META[alt], `${archetype} → ${alt}`);
  }
  assert.equal(patternVariety('brute', 'slam'), 2);
  assert.equal(patternVariety('stalker', 'melee'), 1);
});

ok('makeWindup slam: kendi konumunda, yarıçapı yaratıktan', () => {
  const w = makeWindup(monster(), 'slam', 300, 400);
  assert.equal(w.kind, 'slam');
  assert.equal(w.x, 100);
  assert.equal(w.y, 200);
  assert.equal(w.radius, 120);
  assert.equal(w.aimX, 300);
  assert.equal(w.total, 0.7); // windupTime korunur
});

ok('makeWindup zone: hedefin ayak izinde, kendi yarıçapıyla', () => {
  const w = makeWindup(monster(), 'zone', 300, 400);
  assert.equal(w.x, 300);
  assert.equal(w.y, 400);
  assert.equal(w.radius, 90);
  assert.equal(w.aimX, undefined);
});

ok('makeWindup charge/volley: hedefe nişan alır, yarıçap yok', () => {
  for (const kind of ['charge', 'volley']) {
    const w = makeWindup(monster(), kind, 300, 400);
    assert.equal(w.kind, kind);
    assert.equal(w.x, 100);
    assert.equal(w.aimX, 300);
    assert.equal(w.aimY, 400);
    assert.equal(w.radius, undefined);
  }
});

ok('windupTime yoksa desenin varsayılanı kullanılır', () => {
  const bare = monster({ windupTime: undefined, slamRadius: undefined, zoneRadius: undefined });
  assert.equal(makeWindup(bare, 'slam', 0, 0).total, PATTERN_META.slam.total);
  assert.equal(makeWindup(bare, 'slam', 0, 0).radius, 110);
  assert.equal(makeWindup(bare, 'zone', 0, 0).radius, 95);
});

ok('sıfır/negatif süre 0,2 sn tabanına çekilir', () => {
  assert.equal(makeWindup(monster({ windupTime: 0 }), 'slam', 0, 0).total, PATTERN_META.slam.total);
  assert.ok(makeWindup(monster({ windupTime: 0.01 }), 'slam', 0, 0).total >= 0.2);
});

ok('her desenin toparlanması var, bilinmeyen desen 0', () => {
  assert.equal(recoveryOf('slam'), 0.75);
  assert.equal(recoveryOf('leap'), 0.3);
  assert.equal(recoveryOf('melee'), 0);
  assert.equal(recoveryOf('yok'), 0);
  // Ağır desen daha uzun cezalandırma penceresi açmalı.
  assert.ok(recoveryOf('slam') > recoveryOf('volley'));
});

ok('monster-ai: desen seçimi ve pencere entegrasyonu', () => {
  assert.match(ai, /import \{ PATTERN_META, choosePattern, makeWindup, recoveryOf \} from '\.\/patterns\.js';/);
  assert.match(ai, /const kind = choosePattern\(monster\);/);
  assert.match(ai, /monster\.windup = makeWindup\(monster, kind, targetX, targetY\);/);
  assert.match(ai, /beginBossCast\(game, monster, kind, monster\.windup\.total\);/);
  assert.match(ai, /const recovery = recoveryOf\(w\.kind\);/);
  assert.match(ai, /monster\.recover = recovery;/);
  assert.match(ai, /if \(monster\.recover > 0\) monster\.recover = Math\.max\(0, monster\.recover - dt\);/);
  assert.match(ai, /&& !\(monster\.recover > 0\)/);
  // Eski tek desenli dallanma kalmamalı.
  assert.doesNotMatch(ai, /monster\.pattern === 'slam'\) \{/);
});

ok('render: toparlanma yayı çizilir ve sönerek kısalır', () => {
  assert.match(render, /if \(monster\.dead \|\| !\(monster\.recover > 0\)\) continue;/);
  assert.match(render, /monster\.recoverTotal \|\| monster\.recover/);
  assert.match(render, /-Math\.PI \/ 2 \+ Math\.PI \* 2 \* life01/);
});

console.log(`\nPATTERNS_OK — ${checks} kontrol`);
