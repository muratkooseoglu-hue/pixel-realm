// Vuruş hissiyatı kapısı (görsel plan adım 9): hazırlık karesi, darbe donması,
// yönlü geri savurma. Hasar formülüne dokunulmadığını da burada kilitliyoruz.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  RECOIL_LIFE, RECOIL_MAX_PX, RECOIL_MIN_PX, recoilFor, recoilOffset,
} from '../js/systems/feel.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const gameSrc = read('js/game.js');
const renderSrc = read('js/world/render.js');
const monsterArtSrc = read('js/world/monster-art.js');
const monsterAiSrc = read('js/systems/monster-ai.js');
const patternsSrc = read('js/systems/patterns.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

ok('sabitler: 0,12 sn ömür, 1–2 px kayma', () => {
  assert.equal(RECOIL_LIFE, 0.12);
  assert.equal(RECOIL_MIN_PX, 1);
  assert.equal(RECOIL_MAX_PX, 2);
  assert.ok(RECOIL_LIFE < 0.18, 'kamera vurgusundan kısa olmalı');
});

ok('kayma vuruş yönünün tersine, 1–2 px arası', () => {
  // Vuran solda, savrulan sağda → geri savurma sağa doğru (+x).
  const right = recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }, 0);
  assert.ok(right.x > 0);
  assert.equal(right.x, RECOIL_MIN_PX);
  assert.ok(near(right.y, 0));
  const left = recoilFor({ x: 100, y: 0 }, { x: 0, y: 0 }, 0);
  assert.equal(left.x, -RECOIL_MIN_PX);
  const down = recoilFor({ x: 0, y: 0 }, { x: 0, y: 80 }, 0);
  assert.equal(down.y, RECOIL_MIN_PX);
  assert.ok(near(down.x, 0));
});

ok('ağırlık kaymayı 1 → 2 px arasında büyütür, taşmayı kırpar', () => {
  const zero = recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }, 0);
  const mid = recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }, 0.5);
  const full = recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }, 1);
  assert.equal(zero.x, 1);
  assert.equal(mid.x, 1.5);
  assert.equal(full.x, 2);
  assert.equal(recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }, 5).x, RECOIL_MAX_PX);
  assert.equal(recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }, -3).x, RECOIL_MIN_PX);
  assert.equal(recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }).x, 1.45, 'varsayılan hafif vuruş');
});

ok('yön yoksa (aynı nokta) savurma kurulmaz', () => {
  const same = recoilFor({ x: 10, y: 10 }, { x: 10, y: 10 });
  assert.equal(same.life, 0);
  assert.equal(same.x, 0);
  assert.equal(same.y, 0);
  const empty = recoilFor(null, undefined);
  assert.equal(empty.life, 0);
  assert.equal(recoilOffset(empty).x, 0);
});

ok('ömür ve maxLife birlikte kurulur', () => {
  const r = recoilFor({ x: 0, y: 0 }, { x: 10, y: 10 }, 1);
  assert.equal(r.life, RECOIL_LIFE);
  assert.equal(r.maxLife, RECOIL_LIFE);
  assert.ok(near(Math.hypot(r.x, r.y), RECOIL_MAX_PX));
});

ok('ofset karesel söner, bitince tam sıfır', () => {
  const r = recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }, 1);
  assert.ok(near(recoilOffset(r).x, 2));
  r.life = RECOIL_LIFE / 2;
  assert.ok(near(recoilOffset(r).x, 0.5));
  r.life = 0;
  assert.equal(recoilOffset(r).x, 0);
  assert.equal(recoilOffset(null).x, 0);
  assert.equal(recoilOffset(undefined).y, 0);
  // maxLife yoksa varsayılan ömür kullanılır: karesel sönüm (0,05/0,12)².
  const noMax = recoilOffset({ life: 0.05, x: 2, y: 2 });
  assert.ok(near(noMax.x, 2 * (0.05 / RECOIL_LIFE) ** 2));
});

ok('ofset çıktısı yeniden kullanılan nesneye yazılır (kare başına çöp yok)', () => {
  const out = { x: 99, y: 99 };
  const r = recoilFor({ x: 0, y: 0 }, { x: 100, y: 0 }, 1);
  const got = recoilOffset(r, out);
  assert.equal(got, out);
  assert.ok(out.x > 0);
  recoilOffset(null, out);
  assert.equal(out.x, 0, 'önceki değer temizlenir');
  assert.equal(out.y, 0);
});

ok('game.js: geri savurma vuruşta ve hasar alırken kurulur', () => {
  assert.match(gameSrc, /import \{ cancelSwing, perfectTiming, punchFor, recoilFor, swingLockOf \} from '\.\/systems\/feel\.js';/);
  assert.match(gameSrc, /player\.recoil = recoilFor\(monster, player, result\.crit \|\| finisher \? 1 : 0\.45\);/);
  assert.match(gameSrc, /if \(sourceMonster\) player\.recoil = recoilFor\(sourceMonster, player, 0\.6\);/);
});

ok('game.js: savurma kendi ömrüyle söner', () => {
  assert.match(gameSrc, /if \(player\.recoil\) \{\n      player\.recoil\.life -= dt;\n      if \(player\.recoil\.life <= 0\) player\.recoil = null;\n    \}/);
});

ok('hasar formülü değişmedi: savurma hasara girmiyor', () => {
  const damageLine = gameSrc.match(/const dealt = this\.damageMonster\(monster, result\.damage, \{[^}]*\}\);/);
  assert.ok(damageLine, 'hasar satırı bulunamadı');
  assert.ok(!/recoil/.test(damageLine[0]));
  assert.doesNotMatch(gameSrc, /result\.damage\s*[*+\-]?=[^\n]*recoil/);
  assert.doesNotMatch(gameSrc, /damage\s*\*=[^\n]*recoil/);
});

ok('darbe donması: kritik 45 ms, temel adım kendi süresi, hasar 35 ms', () => {
  assert.match(gameSrc, /this\.hitStop = Math\.max\(this\.hitStop, result\.crit \? 0\.045 : \(basic \? step\.hitStop : 0\.012\)\);/);
  assert.match(gameSrc, /this\.hitStop = Math\.max\(this\.hitStop, 0\.035\);/);
  // Adım tablosunda donma süreleri artan sırada kalmalı (R11 sözleşmesi).
  const table = read('js/systems/combo.js');
  const values = [...table.matchAll(/hitStop: ([\d.]+)/g)].map((m) => Number(m[1]));
  assert.equal(values.length, 9);
  assert.ok(values.every((v) => v > 0 && v <= 0.05));
});

ok('donma karesi simülasyonu ilerletmez, sahneyi yeniden çizer', () => {
  assert.match(gameSrc, /if \(this\.hitStop > 0\) \{\n      this\.hitStop = Math\.max\(0, this\.hitStop - dt\);\n      modelCache\.beginFrame\(\);\n      renderScene\(this\.ctx, this\);/);
  const start = gameSrc.indexOf('if (this.hitStop > 0) {');
  const block = gameSrc.slice(start, gameSrc.indexOf('requestAnimationFrame(this.boundLoop)', start));
  assert.ok(!/this\.update\(dt\)/.test(block), 'donma sırasında update çağrılmamalı');
  assert.ok(/renderScene\(this\.ctx, this\);/.test(block), 'donma karesi sahneyi çizmeli');
});

ok('render: savurma yalnızca "Hareketi azalt" kapalıyken uygulanır', () => {
  assert.match(renderSrc, /import \{ punchScale, recoilOffset \} from '\.\.\/systems\/feel\.js';/);
  assert.match(renderSrc, /const recoil = setting\('reducedMotion'\) \? null : recoilOffset\(entry\.ref\.recoil\);/);
  // reducedMotion dalında `recoil` null: çizimden önce null kontrolü şart.
  assert.match(renderSrc, /if \(recoil && \(recoil\.x \|\| recoil\.y\)\) \{/);
  assert.match(renderSrc, /ctx\.translate\(recoil\.x, recoil\.y\);/);
  // Savurma yalnız oyuncu dalında: yaratıklar kendi hasar karesini kullanır.
  const from = renderSrc.indexOf("else if (entry.kind === 'player')");
  const loopBlock = renderSrc.slice(from, renderSrc.indexOf('drawNightLights', from));
  assert.equal([...loopBlock.matchAll(/recoilOffset/g)].length, 1, 'savurma yalnız oyuncu dalında bir kez');
  assert.ok(loopBlock.includes('drawPlayer(ctx, entry.ref, game.time);'));
});

ok('hazırlık karesi telegrafla aynı saati kullanır', () => {
  // Poz, `windup.total` üzerinden ilerler; telegraph da aynı total ile kurulur.
  assert.match(monsterArtSrc, /if \(monster\.windup\) \{\n    const total = monster\.windup\.total \|\| 0\.9;\n    const t = Math\.max\(0, Math\.min\(1, \(monster\.windup\.t \|\| 0\) \/ total\)\);/);
  assert.match(monsterArtSrc, /target\.pose = 'ready';\n    target\.frame = t > 0\.55 \? 1 : 0;/);
  assert.match(patternsSrc, /const total = Math\.max\(0\.2, monster\.windupTime \|\| meta\.total\);/);
  // Aynı saat: AI `w.t += dt` ile ilerletir, süre dolunca vuruş uygulanır.
  assert.match(monsterAiSrc, /w\.t \+= dt;\n    if \(w\.t >= w\.total\) \{/);
});

ok('hasar karesi hazırlık karesini ezer (temas okunur)', () => {
  const poseBody = monsterArtSrc.slice(monsterArtSrc.indexOf('export function monsterPose'));
  assert.ok(poseBody.indexOf('monster.hitFlash > 0') < poseBody.indexOf('if (monster.windup)'));
});

console.log(`\nIMPACT_FEEL_OK — ${checks} kontrol`);
