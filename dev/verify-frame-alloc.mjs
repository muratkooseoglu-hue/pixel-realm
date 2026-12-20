// Kare başına ayırma kapısı (R91): sıcak yolda dizi/nesne kurulmuyor mu?
//
// Ölçüm: tamponlar gerçekten yeniden kullanıyor mu (nesne kimliği), gradyan
// önbelleği aynı anahtarı ikinci kez kuruyor mu, `renderScene` gövdesinde
// doğrudan gradyan/ayırma kaldı mı.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  createDrawableBuffer, createGradientCache, createLightBuffer, createRefBuffer,
} from '../js/world/frame-buffers.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const renderSrc = read('js/world/render.js');
const gameSrc = read('js/game.js');
const tilesSrc = read('js/world/tiles.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

/** `renderScene` gövdesi (bir sonraki üst düzey fonksiyona kadar). */
function sceneBody() {
  const start = renderSrc.indexOf('export function renderScene(');
  assert.ok(start > 0, 'renderScene bulunamadı');
  const next = renderSrc.indexOf('\nfunction nightFactor(', start);
  assert.ok(next > start, 'renderScene sonu bulunamadı');
  return renderSrc.slice(start, next);
}

/** Bir fonksiyon gövdesi (ilk `function ad(` başlığından sonraki `\nfunction`'a kadar). */
function bodyOf(src, name) {
  const start = src.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} bulunamadı`);
  const next = src.indexOf('\nfunction ', start + 10);
  return src.slice(start, next < 0 ? src.length : next);
}

ok('çizim tamponu girişleri yeniden kullanır', () => {
  const buffer = createDrawableBuffer();
  buffer.push(10, 'prop', { id: 'a' });
  buffer.push(20, 'monster', { id: 'b' });
  const first = buffer.list.slice();
  assert.equal(buffer.length, 2);
  buffer.reset();
  assert.equal(buffer.length, 0, 'reset listeyi boşaltmalı');
  buffer.push(30, 'bot', { id: 'c' });
  buffer.push(40, 'player', { id: 'd' });
  assert.equal(buffer.list[0], first[0], 'aynı indeks aynı nesne olmalı');
  assert.equal(buffer.list[1], first[1]);
  assert.equal(buffer.list[0].y, 30, 'alanlar güncellenmeli');
  assert.equal(buffer.list[0].kind, 'bot');
  assert.equal(buffer.list[1].ref.id, 'd');
  for (let i = 0; i < 100; i += 1) {
    buffer.reset();
    for (let j = 0; j < 8; j += 1) buffer.push(j, 'prop', null);
  }
  assert.equal(buffer.poolSize(), 8, 'havuz büyümemeli');
});

ok('çizim tamponu y sırasına göre sıralar (kopya üretmeden)', () => {
  const buffer = createDrawableBuffer();
  buffer.push(30, 'prop', null);
  buffer.push(10, 'prop', null);
  buffer.push(20, 'prop', null);
  const ordered = buffer.sort();
  assert.equal(ordered, buffer.list, 'aynı dizi döner');
  assert.deepEqual(ordered.map((entry) => entry.y), [10, 20, 30]);
  assert.deepEqual(buffer.list.map((entry) => entry.y), [10, 20, 30]);
});

ok('mermi tamponu diziyi korur, yalnız uzunluğu sıfırlar', () => {
  const buffer = createRefBuffer();
  const list = buffer.list;
  const item = { id: 'fx' };
  buffer.push(item);
  assert.equal(buffer.list, list, 'dizi kimliği sabit');
  assert.equal(buffer.length, 1);
  buffer.reset();
  assert.equal(buffer.length, 0);
  assert.equal(buffer.list, list);
});

ok('ışık tamponu alanları yeniden kullanır, varsayılan güç 1', () => {
  const buffer = createLightBuffer();
  buffer.push(10, 20, 30, '255, 0, 0');
  const entry = buffer.list[0];
  assert.equal(entry.strength, 1, 'varsayılan güç 1');
  assert.equal(buffer.list[0].color, '255, 0, 0');
  buffer.reset();
  buffer.push(1, 2, 3, '0, 0, 255', 0.6);
  assert.equal(buffer.list[0], entry, 'giriş yeniden kullanılır');
  assert.equal(buffer.list[0].stops, undefined);
  assert.equal(buffer.list[0].strength, 0.6);
  for (let i = 0; i < 50; i += 1) {
    buffer.reset();
    buffer.push(0, 0, 0, '0, 0, 0');
  }
  assert.equal(buffer.poolSize(), 1);
});

function countingCtx() {
  const created = [];
  return {
    created,
    createLinearGradient: (...args) => {
      const gradient = { kind: 'linear', args, stops: [], addColorStop(at, color) { this.stops.push([at, color]); } };
      created.push(gradient);
      return gradient;
    },
    createRadialGradient: (...args) => {
      const gradient = { kind: 'radial', args, stops: [], addColorStop(at, color) { this.stops.push([at, color]); } };
      created.push(gradient);
      return gradient;
    },
  };
}

const SIZE = { w: 400, h: 800 };
const LINEAR = {
  type: 'linear', x0: 0, y0: 0, x1: 0.5, y1: 1,
  stops: [[0, 'rgba(1, 2, 3, 1)'], [1, 'rgba(0, 0, 0, 0)']],
};
const RADIAL = {
  type: 'radial', inner: 0.42, outer: 0.78,
  stops: [[0, 'rgba(0, 0, 0, 0)'], [1, 'rgba(0, 0, 0, 0.38)']],
};

ok('gradyan önbelleği aynı anahtarı bir kez kurar', () => {
  const cache = createGradientCache();
  const ctx = countingCtx();
  const first = cache.get(ctx, 'warm', SIZE, LINEAR);
  const second = cache.get(ctx, 'warm', SIZE, LINEAR);
  assert.equal(ctx.created.length, 1, 'ikinci çağrı yeni gradyan kurmamalı');
  assert.equal(second, first);
  assert.equal(cache.builds, 1);
  assert.equal(cache.size, 1);
  assert.deepEqual(first.stops, LINEAR.stops, 'renk durakları yazılmalı');
  assert.deepEqual(first.args, [0, 0, 200, 800], 'oranlar tuval boyutuna çevrilir');
});

ok('gradyan önbelleği farklı anahtarı ayrı kurar', () => {
  const cache = createGradientCache();
  const ctx = countingCtx();
  cache.get(ctx, 'warm-dusk', SIZE, LINEAR);
  cache.get(ctx, 'warm-dawn', SIZE, LINEAR);
  assert.equal(ctx.created.length, 2);
  assert.equal(cache.size, 2);
});

ok('boyut değişince önbellek temizlenir (gradyan yeniden kurulur)', () => {
  const cache = createGradientCache();
  const ctx = countingCtx();
  cache.get(ctx, 'night', SIZE, LINEAR);
  cache.get(ctx, 'night', SIZE, LINEAR);
  assert.equal(ctx.created.length, 1);
  cache.get(ctx, 'night', { w: 500, h: 900 }, LINEAR);
  assert.equal(ctx.created.length, 2, 'yeni boyutta yeni gradyan');
  assert.equal(cache.size, 1, 'eski boyutun kayıtları atılır');
  const rebuilt = cache.get(ctx, 'night', { w: 500, h: 900 }, LINEAR);
  assert.equal(ctx.created.length, 2, 'aynı boyutta tekrar kurulmaz');
  assert.deepEqual(rebuilt.args, [0, 0, 250, 900]);
});

ok('ışınsal gradyan kısa/uzun kenarı doğru kullanır', () => {
  const cache = createGradientCache();
  const ctx = countingCtx();
  const gradient = cache.get(ctx, 'vignette', SIZE, RADIAL);
  assert.equal(gradient.kind, 'radial');
  assert.deepEqual(gradient.args, [200, 400, 168, 200, 400, 624]);
  assert.deepEqual(gradient.stops, RADIAL.stops);
});

ok('önbellek `build` veren spesifikasyonu bir kez kurar', () => {
  const cache = createGradientCache();
  const ctx = countingCtx();
  let built = 0;
  const spec = {
    key: 'shaft-0',
    build: (context, size) => {
      built += 1;
      const gradient = context.createLinearGradient(0, 0, 150, size.h);
      gradient.addColorStop(0, 'rgba(1, 2, 3, 1)');
      return gradient;
    },
  };
  const first = cache.get(ctx, spec.key, SIZE, spec);
  const second = cache.get(ctx, spec.key, SIZE, spec);
  assert.equal(built, 1, 'build bir kez çağrılmalı');
  assert.equal(second, first);
  assert.equal(ctx.created.length, 1);
  cache.get(ctx, spec.key, { w: 640, h: 480 }, spec);
  assert.equal(built, 2, 'boyut değişince yeniden kurulur');
});

ok('ışık huzmeleri kare başına gradyan kurmaz', () => {
  const body = bodyOf(renderSrc, 'drawLightShafts');
  assert.doesNotMatch(body, /createLinearGradient|createRadialGradient/);
  assert.match(body, /atmosphereGradients\.get\(ctx, spec\.key, frameSize, spec\)/);
  assert.match(body, /ctx\.translate\(baseX, 0\);/);
  assert.match(body, /ctx\.globalAlpha = strength;/);
  assert.match(renderSrc, /const LIGHT_SHAFT_SPECS = Object\.fromEntries/);
  assert.match(renderSrc, /build: \(ctx, size\) => \{\n        const gradient = ctx\.createLinearGradient\(0, 0, lean, size\.h\);/);
  const frameAt = renderSrc.indexOf('frameSize.w = camera.w;');
  const shaftAt = renderSrc.indexOf('drawLightShafts(ctx, game, camera);');
  assert.ok(frameAt > 0 && shaftAt > frameAt, 'huzme çizimi boyut bilgisinden sonra gelmeli');
});

ok('renderScene kare başına gradyan kurmaz', () => {
  const body = sceneBody();
  assert.doesNotMatch(body, /createLinearGradient|createRadialGradient/,
    'tüm gradyanlar önbellekten gelmeli');
  assert.equal([...body.matchAll(/atmosphereGradients\.get\(/g)].length, 5,
    'beş atmosfer katmanı da önbellekten okumalı');
});

ok('renderScene çizim listesini havuzdan doldurur', () => {
  const body = sceneBody();
  assert.match(body, /const drawables = frameDrawables;/);
  assert.match(body, /drawables\.reset\(\);/);
  assert.doesNotMatch(body, /drawables\.push\(\{/, 'kare başına giriş nesnesi kurulmamalı');
  assert.equal([...body.matchAll(/drawables\.push\(/g)].length, 6, 'altı çizim kaynağı');
  assert.match(body, /drawables\.sort\(\)/);
  assert.doesNotMatch(body, /const drawables = \[\];/);
});

ok('mermiler ve ışıklar da havuzdan gelir', () => {
  const body = sceneBody();
  assert.match(body, /const projectiles = frameProjectiles;/);
  assert.match(body, /drawProjectiles\(ctx, projectiles\.list\)/);
  assert.doesNotMatch(body, /const projectiles = \[\];/);
  const lights = bodyOf(renderSrc, 'drawNightLights');
  assert.match(lights, /const lights = frameLights;/);
  assert.match(lights, /lights\.reset\(\);/);
  assert.match(lights, /for \(const light of lights\.list\)/);
  assert.doesNotMatch(lights, /lights\.push\(\{/);
  assert.doesNotMatch(lights, /const lights = \[\];/);
});

ok('bölge tonu ve durum ikonları modül düzeyinde sabit', () => {
  const body = sceneBody();
  assert.doesNotMatch(body, /const regionTint = \{/);
  assert.match(body, /const regionTint = REGION_TINT\[zoneId\];/);
  assert.match(renderSrc, /const REGION_TINT = \{/);
  const status = bodyOf(renderSrc, 'drawMonsterStatus');
  assert.doesNotMatch(status, /const icons = \[\];/);
  assert.match(status, /statusIconSlots\[count\+\+\] = /);
  assert.match(renderSrc, /const statusIconSlots = new Uint8Array\(6\);/);
});

ok('gecikmeli etkiler yerinde ayıklanır (dizi kopyası yok)', () => {
  const start = gameSrc.indexOf('\n  processTimed() {');
  assert.ok(start > 0, 'processTimed bulunamadı');
  const end = gameSrc.indexOf('\n  castAbility(', start);
  const body = gameSrc.slice(start, end > start ? end : gameSrc.length);
  assert.doesNotMatch(body, /\.filter\(/, 'kare ortasında dizi kopyalanmamalı');
  assert.match(body, /list\.length = keep;/);
  assert.match(body, /this\.timedDue \|\| \(this\.timedDue = \[\]\)/);
});

ok('efekt ve hasar yazısı listeleri yerinde ayıklanır', () => {
  assert.doesNotMatch(gameSrc, /= this\.fx\.filter\(/, 'fx listesi kare başına kopyalanmamalı');
  assert.doesNotMatch(gameSrc, /= this\.floatingTexts\.filter\(/);
  assert.match(gameSrc, /this\.fx\.length = keptFx;/);
  assert.match(gameSrc, /this\.floatingTexts\.length = keptTexts;/);
});

ok('görev hedefi kare başına dizi/sıralama kurmaz', () => {
  const start = gameSrc.indexOf('\n  questObjective() {');
  assert.ok(start > 0, 'questObjective bulunamadı');
  const tail = gameSrc.slice(start);
  const endRel = tail.indexOf('\n  }\n');
  const body = tail.slice(0, endRel > 0 ? endRel : 4000);
  assert.doesNotMatch(body, /\.filter\(|\.sort\(/, 'tek geçişli tarama kullanılmalı');
  assert.match(body, /nearestQuestMonster\(this, player\)/);
  assert.match(body, /nearestQuestSite\(player, scene\)/);
  assert.match(body, /this\.questPoint \|\| \(this\.questPoint = \{ x: 0, y: 0, label: '' \}\)/,
    'nokta nesnesi yeniden kullanılmalı');
  assert.doesNotMatch(body, /\{ x, y, label \}/, 'kare başına nokta nesnesi kurulmamalı');
  assert.match(gameSrc, /function nearestQuestMonster\(game, player\)/);
  assert.match(gameSrc, /function nearestQuestSite\(player, scene\)/);
  assert.match(gameSrc, /function questGatePoint\(out, scene, targetScene/);
  assert.match(gameSrc, /import \{ chance, clamp, dist, dist2, fmt, pick, rand, randInt \} from '\.\/utils\.js';/);
});

ok('oyuncu yokken renderScene çökmez', () => {
  const body = sceneBody();
  assert.match(body, /const target = player && player\.target && !player\.target\.dead \? player\.target : null;/,
    'oyuncu/hedef null kontrolü olmalı');
  assert.match(body, /if \(player\) drawables\.push\(player\.y, 'player', player\);/);
  assert.match(body, /drawMonster\(ctx, entry\.ref, game\.time, target === entry\.ref\);/);
  assert.doesNotMatch(body, /if \(player\.target && !player\.target\.dead\)/, 'eski korumasız kontrol kalmamalı');
});

ok('döşemeler önceden ölçeklenmiş sayfadan 1:1 çizilir', () => {
  assert.match(tilesSrc, /const scaledCache = new Map\(\);/, 'ölçek önbelleği olmalı');
  assert.match(tilesSrc, /function scaledTileset\(dst\)/);
  assert.match(tilesSrc, /g\.drawImage\(sheet, sx, sy, dst, dst, x, y, dst, dst\);/,
    'karo çizimi 1:1 olmalı');
  assert.doesNotMatch(tilesSrc, /g\.drawImage\(image, sx, sy, TILE_SRC/,
    'kaynak görsel her karo için yeniden ölçeklenmemeli');
});

ok('tamponlar render modülüne bağlı', () => {
  assert.match(renderSrc, /import \{\n  createDrawableBuffer, createGradientCache, createLightBuffer, createRefBuffer,\n\} from '\.\/frame-buffers\.js';/);
  assert.match(renderSrc, /const frameDrawables = createDrawableBuffer\(\);/);
  assert.match(renderSrc, /const frameProjectiles = createRefBuffer\(\);/);
  assert.match(renderSrc, /const frameLights = createLightBuffer\(\);/);
  assert.match(renderSrc, /const atmosphereGradients = createGradientCache\(\);/);
});

ok('zemin parçaları kare bütçesiyle boyanır (R98)', () => {
  assert.match(renderSrc, /export const GROUND_PAINT_MAX_PER_FRAME = 1;/,
    'kare başına en fazla bir parça');
  assert.match(renderSrc, /export const GROUND_PAINT_BUDGET_MS = 6;/);
  const body = bodyOf(renderSrc, 'paintPendingGroundChunks');
  assert.match(body, /while \(pendingOrder\.length > 0 && painted < limit\)/);
  assert.match(body, /performance\.now\(\) - started >= GROUND_PAINT_BUDGET_MS/,
    'süre bütçesi de uygulanmalı');
  assert.match(body, /const canvas = paintChunk\(entry\.cx, entry\.cy\);/);
  const order = bodyOf(renderSrc, 'orderPendingChunks');
  assert.match(order, /pendingOrder\.sort\(\(a, b\) => a\.d - b\.d\);/,
    'ekrana yakın parça önce boyanmalı');
});

ok('çizim yolu parça boyamaz, yer tutucu kullanır', () => {
  const start = renderSrc.indexOf('// --- Zemin parçaları: yalnızca görünür alan + 1 parça tampon ---');
  assert.ok(start > 0, 'zemin döngüsü bulunamadı');
  const end = renderSrc.indexOf('const left = camera.x - 140;', start);
  assert.ok(end > start, 'zemin döngüsü sonu bulunamadı');
  const loop = renderSrc.slice(start, end);
  assert.match(loop, /paintPendingGroundChunks\(camera\.x \+ camera\.w \/ 2, camera\.y \+ camera\.h \/ 2\);/);
  assert.match(loop, /const chunk = peekGroundChunk\(cx, cy\);/);
  assert.match(loop, /requestGroundChunk\(cx, cy\);/);
  assert.match(loop, /drawGroundPlaceholder\(ctx, cx, cy\);/);
  assert.doesNotMatch(loop, /getGroundChunk\(/, 'çizim yolu senkron boyamaya dönmemeli');
  const placeholder = bodyOf(renderSrc, 'drawGroundPlaceholder');
  assert.match(placeholder, /ctx\.fillStyle = color;/);
  assert.match(placeholder, /for \(const road of ROADS\)/,
    'yer tutucu yol ağını da gösterir');
});

ok('sahne değişince bekleyen parçalar temizlenir', () => {
  const body = bodyOf(renderSrc, 'setChunkScene');
  assert.match(body, /groundChunks\.clear\(\);/);
  assert.match(body, /pendingChunks\.clear\(\);/);
  assert.match(body, /pendingOrder\.length = 0;/);
  assert.match(body, /chunkBaseColors\.clear\(\);/);
});

console.log(`\nALLOC_OK — ${checks} kontrol`);
