// Görsel bütçe kapısı (PLAN-VISUAL adım 10): sıcak yolda gradyan denetimi,
// pişirme tavanları ve 1× sprite kanıtı.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { BAKE_PER_FRAME, MODEL_LIMITS, modelCache } from '../js/world/model-bake.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const renderSrc = read('js/world/render.js');
const bakeSrc = read('js/world/model-bake.js');
const shadowSrc = read('js/world/shadow-fx.js');
const monsterArtSrc = read('js/world/monster-art.js');

// shadow-fx `drawPlayerShadow` çağrısında `document.createElement` kullanır.
const calls = [];
function fakeCtx() {
  return {
    fillStyle: null,
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    beginPath() {},
    ellipse() {},
    fill() {},
    drawImage: (...args) => calls.push(args),
  };
}
globalThis.document = {
  readyState: 'complete',
  createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx() }),
  documentElement: {
    dataset: {},
    style: { setProperty() {} },
    classList: { toggle() {} },
  },
  addEventListener() {},
};

const {
  SHADOW_H, SHADOW_W, drawPlayerShadow, paintPlayerShadow,
} = await import('../js/world/shadow-fx.js');
const { saveSettings } = await import('../js/systems/settings.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

/** Bir fonksiyon gövdesini kaynaktan kabaca çıkarır (ilk `function` başlığından). */
function bodyOf(src, name) {
  const start = src.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} bulunamadı`);
  const next = src.indexOf('\nfunction ', start + 10);
  return src.slice(start, next < 0 ? src.length : next);
}

ok('pişirme tavanları sabit: 96/64/48, kare başına 2', () => {
  assert.deepEqual({ ...MODEL_LIMITS }, { human: 96, monster: 64, fx: 48 });
  assert.equal(BAKE_PER_FRAME, 2);
  assert.equal(modelCache.maxBakesPerFrame, 2);
});

ok('sprite çözünürlüğü 1×: model-bake dpr/devicePixelRatio bilmiyor', () => {
  assert.doesNotMatch(bakeSrc, /devicePixelRatio/);
  // Kodda (yorumlar hariç) dpr ile çarpım yok: yalnız belge satırında geçiyor.
  const code = bakeSrc.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /dpr/);
  // Yüzey istenen mantıksal boyutta açılır, ölçek çarpanı yok.
  assert.match(bakeSrc, /canvas\.width = width;\n  canvas\.height = height;/);
});

ok('gölge sprite boyutu ve merkezi sabit', () => {
  assert.equal(SHADOW_W, 44);
  assert.equal(SHADOW_H, 17);
  assert.match(shadowSrc, /export const SHADOW_CX = 22;/);
  assert.match(shadowSrc, /export const SHADOW_CY = 8\.5;/);
});

ok('gölge bir kez pişer, sonraki karelerde önbellekten gelir', () => {
  modelCache.clear();
  calls.length = 0;
  const ctx = fakeCtx();
  const first = drawPlayerShadow(ctx, 100, 200);
  assert.equal(first, true, 'ilk çağrı pişirmeli');
  assert.equal(modelCache.stats().bakes, 1);
  assert.equal(modelCache.stats().size, 1);
  assert.equal(calls.length, 1, 'karede tek drawImage');
  const [, dx, dy] = calls[0];
  assert.equal(dx, 100 - 22);
  assert.equal(dy, 200 + 3 - 8.5);
  const second = drawPlayerShadow(ctx, 140, 260);
  assert.equal(second, true);
  assert.equal(modelCache.stats().bakes, 1, 'ikinci çağrı pişirmez');
  assert.equal(modelCache.stats().hits, 1);
  assert.equal(calls.length, 2);
});

ok('bütçe doluysa anlık yol çalışır (gölge kaybolmaz)', () => {
  modelCache.clear();
  const before = modelCache.maxBakesPerFrame;
  modelCache.maxBakesPerFrame = 0;
  calls.length = 0;
  const used = drawPlayerShadow(fakeCtx(), 10, 20);
  modelCache.maxBakesPerFrame = before;
  assert.equal(used, false);
  assert.equal(modelCache.stats().bakes, 0);
  assert.equal(calls.length, 0);
});

ok('"Basit modeller" açıkken pişirme yok', () => {
  modelCache.clear();
  saveSettings({ simpleModels: true });
  const used = drawPlayerShadow(fakeCtx(), 10, 20);
  assert.equal(used, false);
  assert.equal(modelCache.stats().bakes, 0);
  saveSettings({ simpleModels: false });
});

ok('anlık yol ve pişmiş yol aynı renk duraklarını kullanır', () => {
  assert.match(shadowSrc, /const SHADOW_STOPS = \[/);
  const uses = [...shadowSrc.matchAll(/for \(const \[at, color\] of SHADOW_STOPS\)/g)];
  assert.equal(uses.length, 2, 'hem pişirme hem yedek yol aynı listeyi kullanmalı');
  assert.match(shadowSrc, /getModelSprite\('fx', 'player-shadow', SHADOW_W, SHADOW_H, paintPlayerShadow\)/);
  // Tek anahtar: konum anahtara girmez.
  assert.doesNotMatch(shadowSrc, /getModelSprite\('fx', `[^`]*\$\{/);
});

ok('pişirme çağrısı yalnız gradyan + elips kurar', () => {
  const paint = shadowSrc.slice(shadowSrc.indexOf('export function paintPlayerShadow'), shadowSrc.indexOf('/** Anlık yol'));
  assert.equal([...paint.matchAll(/createRadialGradient/g)].length, 1);
  assert.equal([...paint.matchAll(/createLinearGradient/g)].length, 0);
  assert.match(paint, /ctx\.ellipse\(SHADOW_CX, SHADOW_CY, 22, 8\.5, 0, 0, Math\.PI \* 2\);/);
});

ok('drawPlayer kare yolunda gradyan yok, gölge modülden gelir', () => {
  const body = bodyOf(renderSrc, 'drawPlayer');
  assert.match(body, /drawPlayerShadow\(ctx, px, y\);/);
  // Figürün kendisi `drawHumanOrSprite` ile tek çağrıda çizilir; ondan sonraki
  // kare yolu (isim, hedef halkası, durum ikonları) gradyan kurmamalı.
  const callAt = body.indexOf('drawHumanOrSprite(');
  assert.ok(callAt > 0, 'çizim çağrısı bulunamadı');
  assert.doesNotMatch(body.slice(callAt), /createRadialGradient|createLinearGradient/);
  // Kalan gradyanlar yalnız pişirme anında çalışan `detail` geri çağrılarında.
  const bakeOnly = body.slice(0, callAt);
  assert.equal([...bakeOnly.matchAll(/create(Radial|Linear)Gradient/g)].length, 5);
});

ok('figür tek çağrıda: pişmiş sprite önce, canlı iskelet yedek', () => {
  const fn = bodyOf(renderSrc, 'drawHumanOrSprite');
  const spriteAt = fn.indexOf('humanSprite(');
  const liveAt = fn.indexOf('drawHuman(');
  assert.ok(spriteAt > 0 && liveAt > spriteAt, 'sprite yolu canlı yoldan önce denenmeli');
});

ok('drawMonster gövdesinde doğrudan gradyan yok (pişmiş gövde + drawImage)', () => {
  const body = bodyOf(renderSrc, 'drawMonster');
  assert.doesNotMatch(body, /createRadialGradient|createLinearGradient/);
  assert.match(body, /monsterSprite\(monster, time, monsterSpriteOut\)/);
});

ok('baked yaratık gövdesi gradyan kurmaz', () => {
  const body = bodyOf(monsterArtSrc, 'drawMonsterBody');
  // Boss'lar anlık çizilir (≤6 tanesi ekranda), ama normal gövde dalı gradyansız.
  const baked = body.slice(0, body.indexOf('drawTitanBody'));
  assert.doesNotMatch(baked, /createRadialGradient|createLinearGradient/);
});

ok('pişirme bütçesi kare başına sıfırlanır', () => {
  assert.match(bakeSrc, /beginFrame\(\) \{\n    this\.frameBakes = 0;\n  \}/);
  assert.match(read('js/game.js'), /modelCache\.beginFrame\(\);\n      renderScene\(this\.ctx, this\);/);
});

ok('LRU taşması en eskiyi düşürür (fx tavanı 48)', () => {
  modelCache.clear();
  modelCache.maxBakesPerFrame = 100;
  for (let i = 0; i < 55; i += 1) {
    modelCache.get('fx', `k${i}`, 8, 8, (c) => c.fill());
  }
  const stats = modelCache.stats();
  assert.equal(stats.size, 48);
  assert.equal(stats.evictions, 7);
  modelCache.maxBakesPerFrame = BAKE_PER_FRAME;
  modelCache.clear();
});

console.log(`\nBUDGET_OK — ${checks} kontrol`);
