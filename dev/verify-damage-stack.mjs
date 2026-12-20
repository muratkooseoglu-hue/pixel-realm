// Kümülatif hasar sayısı kapısı (revizyon #18).
// Birikme penceresini, kopya/sahne ayrımını, tavanı ve game.js bağlantısını
// doğrular. Tarayıcı açmaz.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  DAMAGE_STACK_WINDOW, DAMAGE_TEXT_MAX, formatStack, stackDamage,
} from '../js/systems/damage-stack.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const hit = (amount, over = {}) => ({ key: 'm1', amount, sceneId: 'forest', ...over });

ok('biçim: tek vuruş yalın, çok vuruş çarpanlı', () => {
  assert.equal(formatStack(432, 1), '432');
  assert.equal(formatStack(432, 7), '432 ×7');
  assert.equal(formatStack(0, 1), '0');
  assert.equal(formatStack(12.6, 2), '13 ×2'); // yuvarlanır
  assert.equal(formatStack('12,6', 2), '0 ×2'); // sayı olmayan metin 0 sayılır
  assert.equal(formatStack(-5, 0), '0'); // negatif ve sıfır sayaç kırpılır
});

ok('ilk vuruş tek yazı üretir', () => {
  const list = [];
  const entry = stackDamage(list, hit(100, { x: 10, y: 20 }));
  assert.equal(list.length, 1);
  assert.equal(entry.text, '100');
  assert.equal(entry.count, 1);
  assert.equal(entry.total, 100);
  assert.equal(entry.sceneId, 'forest');
  assert.equal(entry.life, 1);
  assert.equal(entry.crit, false);
});

ok('pencere içindeki vuruşlar tek yazıda birikir', () => {
  const list = [];
  stackDamage(list, hit(100));
  stackDamage(list, hit(250));
  const entry = stackDamage(list, hit(82));
  assert.equal(list.length, 1, 'ayrı sayı uçmamalı');
  assert.equal(entry.total, 432);
  assert.equal(entry.count, 3);
  assert.equal(entry.text, '432 ×3');
});

ok('pencere geçince yeni yazı açılır', () => {
  const list = [];
  const first = stackDamage(list, hit(100));
  first.life = DAMAGE_STACK_WINDOW - 0.01; // sönmek üzere
  stackDamage(list, hit(50));
  assert.equal(list.length, 2);
  assert.equal(list[1].text, '50');
});

ok('farklı hedef ve farklı sahne ayrı yazı alır', () => {
  const list = [];
  stackDamage(list, hit(10, { key: 'm1' }));
  stackDamage(list, hit(10, { key: 'm2' }));
  stackDamage(list, hit(10, { key: 'm1', sceneId: 'ruins' }));
  assert.equal(list.length, 3);
});

ok('kritik birleşmesi yazıyı sarıya çeker, sonra geri almaz', () => {
  const list = [];
  stackDamage(list, hit(100));
  const merged = stackDamage(list, hit(100, { crit: true }));
  assert.equal(merged.crit, true);
  assert.equal(merged.color, '#fde047');
  const normal = stackDamage(list, hit(100));
  assert.equal(normal.color, '#fde047', 'kritik izi korunur');
  assert.equal(normal.count, 3);
});

ok('birleşme ömrü tazeler ama sonsuz uzatmaz', () => {
  const list = [];
  const entry = stackDamage(list, hit(10));
  entry.life = DAMAGE_STACK_WINDOW + 0.1;
  stackDamage(list, hit(10));
  assert.ok(entry.life > DAMAGE_STACK_WINDOW);
  assert.ok(entry.life <= entry.maxLife);
});

ok('tavan aşılmaz, en eski yazı düşer', () => {
  const list = [];
  for (let i = 0; i < DAMAGE_TEXT_MAX + 5; i += 1) stackDamage(list, hit(1, { key: `m${i}` }));
  assert.equal(list.length, DAMAGE_TEXT_MAX);
  assert.equal(list[0].mergeKey, 'm5');
});

ok('game.js: hasar sayısı birikimli yazıya bağlı, formül değişmedi', () => {
  const source = read('js/game.js');
  assert.match(source, /import \{ stackDamage as stackDamageText \} from '\.\/systems\/damage-stack\.js';/);
  assert.match(source, /this\.addDamageText\(monster, damage, options\);/);
  assert.match(source, /addDamageText\(monster, amount, options = \{\}\)/);
  // Eski ayrı addFloatingText çağrısı hasar bloğunda kalmamalı.
  assert.equal((source.match(/addDamageText\(monster, damage, options\)/g) || []).length, 1);
  assert.equal((source.match(/perf\.sample\(/g) || []).length, 1);
  // Hasar formülü yerinde: dünya bossu çarpanları ve zırh hesabı aynı.
  assert.match(source, /monster\.hp -= damage;/);
  assert.match(source, /damage = Math\.max\(1, Math\.round\(damage \* monster\.damageTakenMult\)\);/);
});

console.log(`\nSTACK_OK — ${checks} kontrol`);
