// Çanta filtresi ve sıralaması kapısı (revizyon #19).
// Saf yardımcıların davranışını ve inventory.js bağlantılarını doğrular.
// Tarayıcı açmaz.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  BAG_FILTERS, BAG_SORTS, bagComparator, bagViewCount, filterBag, itemCategory, sortBag,
} from '../js/systems/bag-view.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const item = (over = {}) => ({
  id: over.id || 'i1', name: 'Eşya', slot: 'weapon', rarity: 'common', level: 1, upgrade: 0, value: 10, ...over,
});

ok('filtre ve sıralama kipleri tanımlı', () => {
  assert.deepEqual(BAG_FILTERS.map((entry) => entry.id), ['all', 'weapon', 'armor', 'jewelry', 'other']);
  assert.deepEqual(BAG_SORTS.map((entry) => entry.id), ['power', 'value', 'rarity']);
  for (const entry of [...BAG_FILTERS, ...BAG_SORTS]) assert.ok(entry.label.length > 0);
});

ok('eşya türü yuvaya göre doğru gruba düşer', () => {
  assert.equal(itemCategory(item({ slot: 'weapon' })), 'weapon');
  for (const slot of ['armor', 'helm', 'gloves', 'boots', 'belt']) {
    assert.equal(itemCategory(item({ slot })), 'armor', slot);
  }
  assert.equal(itemCategory(item({ slot: 'ring' })), 'jewelry');
  assert.equal(itemCategory(item({ slot: 'amulet' })), 'jewelry');
  assert.equal(itemCategory(item({ slot: 'relic' })), 'other');
  assert.equal(itemCategory(null), 'other');
  assert.equal(itemCategory({}), 'other');
});

ok('filtre yeni dizi döner, girdiyi değiştirmez', () => {
  const bag = [item({ id: 'a', slot: 'weapon' }), item({ id: 'b', slot: 'ring' })];
  const all = filterBag(bag, 'all');
  assert.notEqual(all, bag);
  assert.equal(all.length, 2);
  const weapons = filterBag(bag, 'weapon');
  assert.deepEqual(weapons.map((entry) => entry.id), ['a']);
  assert.equal(bag.length, 2);
  // Bilinmeyen filtre kimliği boş liste verir, tüm çantayı göstermez.
  assert.equal(filterBag(bag, 'nope').length, 0);
  assert.deepEqual(filterBag(undefined, 'all'), []);
});

ok('güç sıralaması nadirlik → basım → seviye → değer izler', () => {
  const bag = [
    item({ id: 'common', rarity: 'common', level: 40, value: 900 }),
    item({ id: 'epic+3', rarity: 'epic', upgrade: 3, level: 5, value: 10 }),
    item({ id: 'epic+0-hi', rarity: 'epic', upgrade: 0, level: 30, value: 10 }),
    item({ id: 'legendary', rarity: 'legendary', level: 1, value: 1 }),
  ];
  assert.deepEqual(sortBag(bag, 'power').map((entry) => entry.id),
    ['legendary', 'epic+3', 'epic+0-hi', 'common']);
});

ok('değer ve nadirlik kipleri kendi anahtarlarını kullanır', () => {
  const bag = [
    item({ id: 'cheap-epic', rarity: 'epic', value: 5 }),
    item({ id: 'rich-common', rarity: 'common', value: 500 }),
    item({ id: 'mid-rare', rarity: 'rare', value: 100 }),
  ];
  assert.deepEqual(sortBag(bag, 'value').map((entry) => entry.id),
    ['rich-common', 'mid-rare', 'cheap-epic']);
  assert.deepEqual(sortBag(bag, 'rarity').map((entry) => entry.id),
    ['cheap-epic', 'mid-rare', 'rich-common']);
});

ok('sıralama girdiyi değiştirmez, eşit eşyalarda 0 döner', () => {
  const bag = [item({ id: 'a', value: 1 }), item({ id: 'b', value: 9 })];
  const before = bag.map((entry) => entry.id);
  sortBag(bag, 'value');
  assert.deepEqual(bag.map((entry) => entry.id), before);
  const same = item({ id: 'x', name: 'Aynı' });
  const twin = item({ id: 'y', name: 'Aynı' });
  assert.equal(bagComparator('power')(same, twin), 0);
  assert.equal(bagComparator('value')(undefined, undefined), 0);
});

ok('sayaç filtrelenmiş görünümü bildirir', () => {
  const bag = [item({ id: 'a', slot: 'weapon' }), item({ id: 'b', slot: 'helm' }), item({ id: 'c', slot: 'ring' })];
  assert.deepEqual(bagViewCount(bag), { shown: 3, total: 3, filtered: false });
  assert.deepEqual(bagViewCount(bag, 'armor'), { shown: 1, total: 3, filtered: true });
  assert.deepEqual(bagViewCount([], 'weapon'), { shown: 0, total: 0, filtered: false });
});

ok('inventory.js: filtre yongaları ve sıralama bağlı', () => {
  const source = read('js/ui/inventory.js');
  assert.match(source, /from '\.\.\/systems\/bag-view\.js';/);
  assert.match(source, /this\.bagFilter = 'all';/);
  assert.match(source, /this\.bagSort = 'power';/);
  assert.match(source, /id = 'bag-filters'/);
  assert.match(source, /dataset\.filter = filter\.id;/);
  assert.match(source, /player\.inventory\.sort\(bagComparator\(mode\.id\)\);/);
  assert.match(source, /filterBag\(player\.inventory, this\.bagFilter\)/);
  assert.match(source, /bagViewCount\(player\.inventory, this\.bagFilter\)/);
  assert.match(source, /setAttribute\('aria-pressed', active \? 'true' : 'false'\)/);
  // Eski satır içi sıralama tablosu kalmamalı: tek kaynak bag-view.
  assert.ok(!/rank\[b\.rarity\]/.test(source));
  assert.equal((source.match(/player\.inventory\.sort\(/g) || []).length, 1);
});

ok('stiller: filtre yongaları ve seçili durum tanımlı', () => {
  const css = read('styles.css');
  assert.match(css, /\.bag-filters \{/);
  assert.match(css, /\.bag-chip \{/);
  assert.match(css, /\.bag-chip\.active \{/);
});

console.log(`\nBAG_OK — ${checks} kontrol`);
