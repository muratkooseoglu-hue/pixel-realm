// Güncelleme bütçesi aracı kapısı (revizyon #66).
// `dev/bench.mjs` gerçekten çalışır, çıktı biçimi ve eşik mantığı doğrulanır.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const benchPath = join(root, 'dev/bench.mjs');
const source = readFileSync(benchPath, 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

ok('gerçek AI ve zemin güncellemesi kullanılır (yeniden yazılmaz)', () => {
  assert.match(source, /import \{ updateHazards, updateMonster \} from '\.\.\/js\/systems\/monster-ai\.js';/);
  assert.match(source, /import \{ getScene, setScene \} from '\.\.\/js\/world\/world\.js';/);
  assert.match(source, /updateMonster\(game, monster, dt\);/);
  assert.match(source, /updateHazards\(game, dt\);/);
  assert.match(source, /for \(const fx of game\.fx\) fx\.life -= dt;/);
});

ok('kasaba güvenli bölgesi ölçümü boşaltmasın diye sahne kurulur', () => {
  assert.match(source, /setScene\('forest'\);/);
  assert.ok(source.indexOf("setScene('forest')") < source.indexOf('createMonster('));
  assert.match(source, /\(scene\.x \|\| 0\) \+ scene\.w \/ 2/);
});

ok('yük 120 yaratık + 200 zemin + 200 efekt', () => {
  assert.match(source, /const MONSTER_COUNT = 120;/);
  assert.match(source, /const HAZARD_COUNT = 200;/);
  assert.match(source, /const FX_COUNT = 200;/);
  assert.match(source, /const BUDGET_MS = 2;/);
  assert.match(source, /const HARD_LIMIT_MS = 6;/);
});

ok('tek ölçüm yerine üç tur ve medyan', () => {
  assert.match(source, /const ROUNDS = 3;/);
  assert.match(source, /values\[Math\.floor\(values\.length \/ 2\)\]/);
  assert.match(source, /WARMUP_FRAMES/);
});

ok('betik çalışır ve tek satır özet üretir', () => {
  const output = execFileSync(process.execPath, [benchPath], { encoding: 'utf8' });
  const line = output.split('\n').find((row) => row.includes('BENCH'));
  assert.ok(line, 'BENCH satırı yok');
  const match = /BENCH monsters=([\d.]+) hazards=([\d.]+) fx=([\d.]+) total=([\d.]+) (UYGUN|SINIRDA|AŞILDI)/.exec(line);
  assert.ok(match, `beklenen biçim yok: ${line}`);
  const total = Number(match[4]);
  assert.ok(Number.isFinite(total) && total > 0, 'toplam süre ölçülmedi');
  assert.ok(total < 6, `sert sınır aşıldı: ${total} ms`);
  // Alt kalemler toplamı aşmamalı: sayaçlar aynı kareyi ölçüyor.
  const parts = Number(match[1]) + Number(match[2]) + Number(match[3]);
  assert.ok(parts <= total + 0.05, 'alt kalemler toplamdan büyük');
});

ok('belirgin regresyon hata koduyla biter', () => {
  assert.match(source, /if \(result\.total > HARD_LIMIT_MS\) \{/);
  assert.match(source, /process\.exit\(1\);/);
});

console.log(`\nBENCH_GATE_OK — ${checks} kontrol`);
