// Mikro-eğitim kapısı (revizyon #64).
// Rehber adımları, sıralı ilerleme ve savaş kancaları doğrulanır.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  GUIDE_STEPS, ensureGuide, guideEvent, guideState, skipGuide,
} from '../js/systems/guide.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gameSrc = readFileSync(join(root, 'js/game.js'), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const stepIndex = (id) => GUIDE_STEPS.findIndex((step) => step.id === id);

/** Rehberi belirtilen adımdan başlatan taze oyuncu. */
const playerAt = (step) => ({
  level: 1,
  kills: 0,
  progress: { guide: { step, counts: {}, done: [], hidden: false } },
});

ok('savaş mikro-eğitimleri rehbere eklendi', () => {
  assert.ok(stepIndex('firstCombo') > 0);
  assert.ok(stepIndex('firstWeakpoint') > stepIndex('firstCombo'));
  const combo = GUIDE_STEPS[stepIndex('firstCombo')];
  const weak = GUIDE_STEPS[stepIndex('firstWeakpoint')];
  assert.equal(combo.kind, 'combo');
  assert.equal(weak.kind, 'weakpoint');
  assert.equal(combo.target, 1);
  assert.equal(weak.target, 1);
  for (const step of [combo, weak]) {
    assert.ok(step.title.length > 3 && step.text.length > 20, step.id);
    assert.ok(step.tab);
  }
});

ok('adım kimlikleri benzersiz', () => {
  const ids = GUIDE_STEPS.map((step) => step.id);
  assert.equal(new Set(ids).size, ids.length);
});

ok('bitirici olayı kartı tamamlar ve sıradakine geçer', () => {
  const player = playerAt(stepIndex('firstCombo'));
  const before = ensureGuide(player).step;
  const step = guideEvent(player, 'combo');
  assert.equal(step.id, 'firstCombo');
  const guide = ensureGuide(player);
  assert.equal(guide.step, before + 1);
  assert.ok(guide.done.includes('firstCombo'));
  assert.equal(guide.counts.combo, 0);
});

ok('sırası gelmeyen olay yok sayılır', () => {
  const player = playerAt(stepIndex('firstCombo'));
  const guide = ensureGuide(player);
  const step = guide.step;
  // Zayıf nokta, kombo adımındayken sayılmaz; sayaç da şişmez.
  assert.equal(guideEvent(player, 'weakpoint'), null);
  assert.equal(ensureGuide(player).step, step);
  assert.equal(ensureGuide(player).counts.weakpoint, undefined);
});

ok('zayıf nokta adımı kendi olayıyla ilerler', () => {
  const player = playerAt(stepIndex('firstWeakpoint'));
  assert.equal(guideEvent(player, 'combo'), null);
  const step = guideEvent(player, 'weakpoint');
  assert.equal(step.id, 'firstWeakpoint');
  assert.equal(ensureGuide(player).step, stepIndex('firstWeakpoint') + 1);
});

ok('rehber bittiğinde olay sessizce yok sayılır', () => {
  const player = playerAt(GUIDE_STEPS.length);
  assert.equal(guideEvent(player, 'combo'), null);
  const state = guideState(player);
  assert.equal(state.finished, true);
  assert.equal(state.step, null);
});

ok('durum kartı doğru adımı ve ilerlemeyi gösterir', () => {
  const player = playerAt(stepIndex('firstCombo'));
  const state = guideState(player);
  assert.equal(state.step.id, 'firstCombo');
  assert.equal(state.count, 0);
  assert.equal(state.progress, 0);
  assert.equal(state.total, GUIDE_STEPS.length);
});

ok('deneyimli karakterde rehber gizlenir', () => {
  const veteran = playerAt(stepIndex('firstCombo'));
  veteran.level = 20;
  assert.equal(ensureGuide(veteran).hidden, true);
  const skipped = playerAt(0);
  skipGuide(skipped);
  assert.equal(ensureGuide(skipped).hidden, true);
});

ok('game.js: bitirici ve zayıf nokta kancaları bağlı', () => {
  assert.match(gameSrc, /playSfx\('crit'\);\n      \/\/ Mikro-eğitim[\s\S]{0,90}guideEvent\(player, 'combo'\);/);
  assert.match(gameSrc, /'ZAYIF NOKTA', '#7dd3fc', true\);\n      guideEvent\(player, 'weakpoint'\);/);
  assert.equal((gameSrc.match(/guideEvent\(player, 'combo'\)/g) || []).length, 1);
  assert.equal((gameSrc.match(/guideEvent\(player, 'weakpoint'\)/g) || []).length, 1);
});

console.log(`\nTUTORIALS_OK — ${checks} kontrol`);
