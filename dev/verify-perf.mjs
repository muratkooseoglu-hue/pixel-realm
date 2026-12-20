// Kare bütçesi ölçümü kapısı (revizyon #47).
// PerfMonitor'ün yüzdelik/bütçe matematiğini ve game.js + debug-ui.js
// bağlantılarının yerinde olduğunu doğrular. Tarayıcı açmaz.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  FRAME_BUDGET_MS, FRAME_DROP_MS, FRAME_TOLERANCE_MS, PerfMonitor, RENDER_BUDGET_MS,
  SAMPLE_WINDOW, UPDATE_BUDGET_MS,
} from '../js/systems/perf.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

ok('bütçe sabitleri 60 Hz hedefiyle tanımlı', () => {
  assert.equal(FRAME_BUDGET_MS, 16.7);
  assert.equal(UPDATE_BUDGET_MS, 6);
  assert.equal(RENDER_BUDGET_MS, 10);
  assert.equal(SAMPLE_WINDOW, 300);
  assert.equal(FRAME_TOLERANCE_MS, 1.5);
  assert.equal(FRAME_DROP_MS, 18.2);
});

ok('vsync kuantumu düşen kare sayılmaz, bir sonraki aralık sayılır', () => {
  const perf = new PerfMonitor(20);
  // Kilitli 60 Hz'te ölçülen gerçek değerler: 16,6–16,9 ms.
  for (let i = 0; i < 20; i += 1) perf.sample(16.6 + (i % 4) * 0.1, 0.4, 3.9);
  const stats = perf.stats();
  assert.equal(stats.dropped, 0);
  assert.equal(stats.overFrame, false);
  assert.match(perf.summaryLine(), /UYGUN$/);
  // 18,2 ms üstü gerçek takılma sayılmaya devam eder.
  const hitch = new PerfMonitor(20);
  for (let i = 0; i < 20; i += 1) hitch.sample(i === 7 ? 19 : 16.7);
  assert.equal(hitch.stats().dropped, 1);
});

ok('boş ölçüm sıfır döner ve "ölçüm yok" yazar', () => {
  const perf = new PerfMonitor(10);
  const stats = perf.stats();
  assert.equal(stats.samples, 0);
  assert.equal(stats.frame.p95, 0);
  assert.equal(stats.dropRate, 0);
  assert.equal(perf.summaryLine(), 'ölçüm yok');
});

ok('yüzdelikler sıralı dizide doğru indekse düşer', () => {
  const perf = new PerfMonitor(10);
  for (let i = 1; i <= 10; i += 1) perf.sample(i, i / 2, i / 3);
  const stats = perf.stats();
  assert.equal(stats.frame.p50, 5);
  assert.equal(stats.frame.p95, 10);
  assert.equal(stats.frame.p99, 10);
  assert.equal(stats.frame.max, 10);
  assert.equal(stats.frame.avg, 5.5);
  assert.equal(stats.update.p95, 5);
  assert.equal(stats.render.max, 10 / 3);
});

ok('halka tampon pencereyi aşmaz, toplam sayacı korur', () => {
  const perf = new PerfMonitor(5);
  for (let i = 0; i < 8; i += 1) perf.sample(4);
  const stats = perf.stats();
  assert.equal(stats.samples, 5);
  assert.equal(stats.total, 8);
  assert.equal(perf.frames.length, 5);
});

ok('geç gelen kare, erken karelerin yerini alır', () => {
  const perf = new PerfMonitor(3);
  perf.sample(1);
  perf.sample(2);
  perf.sample(3);
  perf.sample(40);
  const values = perf.frames.map((entry) => entry.frame).sort((a, b) => a - b);
  assert.deepEqual(values, [2, 3, 40]);
});

ok('bütçe aşımı p95 üzerinden bayrak açar', () => {
  const fast = new PerfMonitor(20);
  for (let i = 0; i < 20; i += 1) fast.sample(8, 2, 4);
  const fastStats = fast.stats();
  assert.equal(fastStats.overFrame, false);
  assert.equal(fastStats.overUpdate, false);
  assert.equal(fastStats.overRender, false);
  assert.match(fast.summaryLine(), /UYGUN$/);

  const slow = new PerfMonitor(20);
  for (let i = 0; i < 20; i += 1) slow.sample(40, 9, 22);
  const slowStats = slow.stats();
  assert.equal(slowStats.overFrame, true);
  assert.equal(slowStats.overUpdate, true);
  assert.equal(slowStats.overRender, true);
  assert.match(slow.summaryLine(), /AŞILDI$/);
});

ok('düşen kare sayacı yalnızca kare bütçesini sayar', () => {
  const perf = new PerfMonitor(10);
  perf.sample(10, 9, 20); // işlem bütçeleri aşsın, kare aşmasın
  perf.sample(20);
  perf.sample(20);
  const stats = perf.stats();
  assert.equal(stats.dropped, 2);
  assert.equal(stats.total, 3);
  assert.equal(Math.round(stats.dropRate * 100), 67);
});

ok('reset tamponu ve sayaçları temizler', () => {
  const perf = new PerfMonitor(10);
  perf.sample(20);
  perf.sample(20);
  perf.reset();
  const stats = perf.stats();
  assert.equal(stats.samples, 0);
  assert.equal(stats.total, 0);
  assert.equal(stats.dropped, 0);
});

ok('geçersiz değerler 0 olarak örneklenir', () => {
  const perf = new PerfMonitor(4);
  perf.sample(undefined, null, 'x');
  const entry = perf.frames[0];
  assert.equal(entry.frame, 0);
  assert.equal(entry.update, 0);
  assert.equal(entry.render, 0);
});

ok('rapor bütçe ve özet alanlarını taşır', () => {
  const perf = new PerfMonitor(4);
  perf.sample(12, 3, 6);
  const report = perf.report();
  assert.deepEqual(report.budget, { frame: 16.7, update: 6, render: 10 });
  assert.equal(report.samples, 1);
  assert.ok(Number.isFinite(Date.parse(report.generatedAt)));
});

ok('game.js: PerfMonitor import edilir ve yalnızca debug açıkken beslenir', () => {
  const source = read('js/game.js');
  assert.match(source, /import \{ PerfMonitor \} from '\.\/systems\/perf\.js';/);
  assert.match(source, /this\.perf = new PerfMonitor\(\);/);
  assert.match(source, /const perfOn = this\.debugEnabled;/);
  assert.match(source, /const updateStart = perfOn \? performance\.now\(\) : 0;/);
  assert.match(source, /this\.perf\.sample\(this\.frameMs, renderStart - updateStart, performance\.now\(\) - renderStart\);/);
  // Ölçüm kapalıyken performance.now() çağrılmamalı: sample yalnızca perfOn dalında.
  const sampleCalls = source.match(/perf\.sample\(/g) || [];
  assert.equal(sampleCalls.length, 1);
  const guarded = source.slice(source.indexOf('if (perfOn) {'));
  assert.ok(guarded.indexOf('perf.sample(') < guarded.indexOf('this.debugUI'));
});

ok('debug-ui.js: bütçe ve ölçüm satırları panele yazılır', () => {
  const source = read('js/ui/debug-ui.js');
  assert.match(source, /game\.perf\?\.stats\?\.\(\)/);
  assert.match(source, /game\.perf\.summaryLine\(\)/);
  assert.match(source, /\['Bütçe', perfLine\]/);
  assert.match(source, /\['Ölçüm', perfDrops\]/);
  assert.equal((source.match(/\['Bütçe'/g) || []).length, 1);
});

console.log(`\nPERF_OK — ${checks} kontrol`);
