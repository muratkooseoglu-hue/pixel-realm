// Kuşanılan eşyayla karşılaştırma kapısı (revizyon #20).
// Kayıp stat satırlarını, özet sayacı ve tooltip bağlantısını doğrular.
// Tarayıcı açmaz.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { compareSummary, lostStatRows } from '../js/systems/item-compare.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const gear = (stats, over = {}) => ({
  id: over.id || 'x', slot: 'ring', rarity: 'rare', level: 10, upgrade: 0, stats, effects: {}, ...over,
});

ok('kuşanılanda olup yenide olmayan stat kayıp olarak döner', () => {
  const next = gear({ attack: 10 });
  const current = gear({ hp: 40, attack: 5 });
  const lost = lostStatRows(next, current);
  assert.equal(lost.length, 1);
  assert.equal(lost[0].stat, 'hp');
  assert.equal(lost[0].current, 40);
  assert.equal(lost[0].value, 0);
  assert.ok(lost[0].label.length > 0 && typeof lost[0].suffix === 'string');
});

ok('aynı statlar kayıp sayılmaz, eşya yoksa boş döner', () => {
  assert.deepEqual(lostStatRows(gear({ attack: 10 }), gear({ attack: 4 })), []);
  assert.deepEqual(lostStatRows(null, gear({ hp: 1 })), []);
  assert.deepEqual(lostStatRows(gear({ hp: 1 }), null), []);
});

ok('özet iyileşme ve kayıpları birlikte sayar', () => {
  const next = gear({ attack: 10, crit: 3 });
  const current = gear({ hp: 40, attack: 5, crit: 3 });
  assert.deepEqual(compareSummary(next, current), { up: 1, down: 1, same: 1 });
  assert.deepEqual(compareSummary(null, current), { up: 0, down: 0, same: 0 });
});

ok('basım çarpanı karşılaştırmaya yansır', () => {
  const next = gear({ attack: 10 }, { upgrade: 5 }); // 10 * 1.30 = 13
  const current = gear({ attack: 10, upgrade: 0 });
  assert.deepEqual(compareSummary(next, current), { up: 1, down: 0, same: 0 });
  assert.deepEqual(lostStatRows(next, current), []);
});

ok('tooltip.js: kayıp satırları ve özet yazdırılır', () => {
  const source = read('js/ui/tooltip.js');
  assert.match(source, /import \{ compareSummary, lostStatRows \} from '\.\.\/systems\/item-compare\.js';/);
  assert.match(source, /lostStatRows\(item, compare\)/);
  assert.match(source, /class="tt-stat lost"/);
  assert.match(source, /tt-delta down">▼/);
  assert.match(source, /\$\{summary\.up\} iyileşme · \$\{summary\.down\} kayıp/);
  assert.match(source, /statRows \+ lostRows/);
  // Eski karşılaştırma bloğu korunuyor: yan yana kuşanılan eşya listesi.
  assert.match(source, /Kuşanılan: <span class="r-\$\{compare\.rarity\}">/);
});

ok('stiller: kayıp satır ve özet tanımlı', () => {
  const css = read('styles-extras.css');
  assert.match(css, /\.tt-stat\.lost \{/);
  assert.match(css, /\.tt-compare-sum \{/);
});

console.log(`\nCOMPARE_OK — ${checks} kontrol`);
