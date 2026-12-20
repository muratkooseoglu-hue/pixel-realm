// Zırh takımı önizleme paneli kapısı (revizyon #21).
// Takım kimliği, parça sayımı, eşikler, toplam bonus ve panel bağlantısı.
// Tarayıcı açmaz.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  SET_PARTS, equippedSets, setBonuses, setInfoOf, setKeyOf, setProgressRows,
} from '../js/systems/sets.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const piece = (slot, over = {}) => ({ slot, armorType: 'heavy', tier: 1, ...over });
const player = (slots) => {
  const equipment = {};
  for (const slot of slots) equipment[slot] = piece(slot);
  return { equipment };
};

ok('takım kimliği yalnızca zırh parçalarında oluşur', () => {
  assert.equal(setKeyOf(piece('armor')), 'heavy_t1');
  assert.equal(setKeyOf(piece('helm', { tier: 3 })), 'heavy_t3');
  assert.equal(setKeyOf({ slot: 'weapon', armorType: 'heavy', tier: 1 }), null);
  assert.equal(setKeyOf({ slot: 'armor', tier: 1 }), null); // armorType yok
  assert.equal(setKeyOf(null), null);
});

ok('takım tanımı üç eşik taşır (2/4/5)', () => {
  const info = setInfoOf('heavy_t1');
  assert.deepEqual(info.bonuses.map((bonus) => bonus.need), [2, 4, 5]);
  assert.equal(info.parts, 5);
  assert.ok(info.name.includes('Ağır'));
  assert.ok(info.bonuses.every((bonus) => bonus.text.length > 0 && bonus.stats));
  assert.equal(setInfoOf(null), null);
});

ok('parça sayımı ve aktif eşikler doğru', () => {
  const two = equippedSets(player(['armor', 'helm']));
  assert.equal(two.length, 1);
  assert.equal(two[0].count, 2);
  assert.equal(two[0].active.length, 1);
  assert.equal(two[0].next.need, 4);

  const five = equippedSets(player(SET_PARTS));
  assert.equal(five[0].count, 5);
  assert.equal(five[0].active.length, 3);
  assert.equal(five[0].next, null);

  assert.deepEqual(equippedSets({}), []);
  assert.deepEqual(equippedSets(null), []);
});

ok('iki farklı takım ayrı ayrı listelenir, çok parça önce gelir', () => {
  const mixed = {
    equipment: {
      armor: piece('armor'),
      helm: piece('helm'),
      gloves: piece('gloves'),
      boots: { slot: 'boots', armorType: 'leather', tier: 1 },
    },
  };
  const rows = equippedSets(mixed);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].count, 3);
  assert.equal(rows[1].count, 1);
});

ok('panel satırları sonraki eşiğe kalan parçayı verir', () => {
  const rows = setProgressRows(player(['armor', 'helm']));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].count, 2);
  assert.equal(rows[0].parts, 5);
  assert.equal(rows[0].active.length, 1);
  assert.deepEqual({ need: rows[0].next.need, missing: rows[0].next.missing }, { need: 4, missing: 2 });
  assert.ok(rows[0].next.text.length > 0);

  const full = setProgressRows(player(SET_PARTS));
  assert.equal(full[0].next, null);
  assert.equal(full[0].active.length, 3);
});

ok('toplam bonus yalnızca açık eşiklerden gelir', () => {
  const two = setBonuses(player(['armor', 'helm']));
  assert.equal(two.armorPct, 3);
  assert.equal(two.hpPct, 2);
  assert.equal(two.damagePct, 0);

  const five = setBonuses(player(SET_PARTS));
  // 2. eşik (+%3) ve ağır ailenin 5. parça imzası (+%3) birlikte toplanır.
  assert.equal(five.armorPct, 6);
  assert.equal(five.damagePct, 5); // 4. eşik
  assert.ok(five.thorns > 0); // aile imzası (heavy)
  assert.equal(setBonuses({}).damagePct, 0);
});

ok('inventory.js: takım paneli bağlı', () => {
  const source = read('js/ui/inventory.js');
  assert.match(source, /import \{ setProgressRows \} from '\.\.\/systems\/sets\.js';/);
  assert.match(source, /const sets = setProgressRows\(player\);/);
  assert.match(source, /class="set-panel"/);
  assert.match(source, /class="set-row"/);
  assert.match(source, /class="set-bonus on"/);
  assert.match(source, /\$\{row\.next\.missing\} parça daha/);
  assert.match(source, /Kuşanılmış zırh takımı yok/);
});

ok('tooltip ve stiller takım görünümünü koruyor', () => {
  const tooltip = read('js/ui/tooltip.js');
  assert.match(tooltip, /const setKey = setKeyOf\(item\);/);
  assert.match(tooltip, /class="tt-set-row \$\{active \? 'on' : 'off'\}"/);
  const css = read('styles-extras.css');
  assert.match(css, /\.set-panel \{/);
  assert.match(css, /\.set-row-head \{/);
  assert.match(css, /\.set-bonus\.on \{/);
});

console.log(`\nSETS_OK — ${checks} kontrol`);
