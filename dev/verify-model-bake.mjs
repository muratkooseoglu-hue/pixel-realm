/**
 * Model pişirme çekirdeği (PLAN-VISUAL adım 1).
 *
 * Amaç: model ve efekt katmanının FPS düşürmeden büyüyebilmesi için tek
 * pişirme/önbellek yolunu ve kare bütçesini doğrulamak. Görsel çıktı bu adımda
 * değişmedi; kapı yalnızca çekirdeği, bağlantıları ve ölçüm aracını kontrol eder.
 *
 * Çalıştırma: node dev/verify-model-bake.mjs
 */
import { readFileSync } from 'node:fs';
import {
  BAKE_PER_FRAME, MODEL_LIMITS, ModelCache, modelCache, modelKey,
} from '../js/world/model-bake.js';

let passed = 0;
let failed = 0;
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failed += 1;
  console.log('FAIL', name, detail);
};

const read = (path) => readFileSync(new URL(`../js/${path}`, import.meta.url), 'utf8');

// --- Anahtar ---------------------------------------------------------------
check('anahtar parçaları sırayla birleştirir', modelKey(['warrior', 'idle', 2, 1]) === 'warrior|idle|2|1');
check('boş parça atlanır', modelKey(['warrior', '', 'idle', null, 2]) === 'warrior|idle|2');
check('tek parça dizi olmadan', modelKey('mage') === 'mage');
check('ayraç kaçırılır', modelKey(['a|b', 'c']) === 'a/b|c');
check('boş liste boş anahtar', modelKey([]) === '');
check('boşluklar kırpılır', modelKey([' knight ', ' run ']) === 'knight|run');

// --- Önbellek --------------------------------------------------------------
const made = [];
const ctx = { marker: 'ctx' };
const createSurface = (width, height) => {
  const surface = {
    width,
    height,
    getContext: () => ctx,
  };
  made.push(surface);
  return surface;
};

const cache = new ModelCache({ createSurface, limits: { human: 2, monster: 1, fx: 1 } });
let draws = 0;
const draw = () => { draws += 1; };
cache.beginFrame();
const first = cache.get('human', 'a', 64, 80, draw);
check('ilk istek pişirir', !!first && draws === 1, String(draws));
check('yüzey boyutu istenen ölçüde', first.width === 64 && first.height === 80);
const second = cache.get('human', 'a', 64, 80, draw);
check('ikinci istek isabet', second === first && draws === 1, String(draws));
check('isabet sayılır', cache.stats().hits === 1 && cache.stats().misses === 1, JSON.stringify(cache.stats()));

// Kare bütçesi: 3 farklı anahtar, tavan 2.
const limitCache = new ModelCache({ createSurface, maxBakesPerFrame: 2 });
limitCache.beginFrame();
const a = limitCache.get('human', 'a', 64, 80, draw);
const b = limitCache.get('human', 'b', 64, 80, draw);
const c = limitCache.get('human', 'c', 64, 80, draw);
check('karede tavan kadar pişirir', !!a && !!b && c === null);
check('tavan sonrası ertelenir', limitCache.stats().deferred === 1, JSON.stringify(limitCache.stats()));
limitCache.beginFrame();
const c2 = limitCache.get('human', 'c', 64, 80, draw);
check('sonraki karede pişer', !!c2 && limitCache.stats().deferred === 1);
check('bütçe varsayılanı 2', BAKE_PER_FRAME === 2);

// LRU: insan tavanı 2 → en eski düşer.
const lru = new ModelCache({ createSurface, limits: { human: 2 } });
lru.beginFrame();
const h1 = lru.get('human', '1', 64, 80, draw);
const h2 = lru.get('human', '2', 64, 80, draw);
lru.beginFrame();
const h3 = lru.get('human', '3', 64, 80, draw);
check('LRU tavanı aşmaz', lru.stats().size === 2, JSON.stringify(lru.stats()));
check('en eski kayıt düştü', lru.stats().evictions === 1 && !!h1 && !!h2 && !!h3);
lru.beginFrame();
lru.get('human', '1', 64, 80, draw);
check('düşen kayıt yeniden pişer', lru.stats().bakes === 4, JSON.stringify(lru.stats()));
check('tür tavanları ayrı', (() => {
  const mixed = new ModelCache({ createSurface, limits: { human: 1, monster: 2 } });
  mixed.beginFrame();
  mixed.get('human', 'h1', 64, 80, draw);
  mixed.get('monster', 'm1', 48, 48, draw);
  return mixed.stats().size === 2 && mixed.stats().evictions === 0;
})());

// Güvenli taraflar.
const safe = new ModelCache({ createSurface: () => null });
safe.beginFrame();
check('yüzey üretilemezse null', safe.get('human', 'x', 10, 10, draw) === null && safe.stats().unavailable === 1);
const empty = new ModelCache();
empty.beginFrame();
check('yeniden kullanılabilirleri temizler', (() => {
  empty.get('human', 'q', 10, 10, draw);
  empty.clear();
  return empty.stats().size === 0 && empty.stats().bakes === 0;
})());
check('ortalama pişirme süresi sayı', Number.isFinite(cache.stats().avgBakeMs) && cache.stats().avgBakeMs >= 0);
check('varsayılan tavanlar plandaki gibi', MODEL_LIMITS.human === 96 && MODEL_LIMITS.monster === 64 && MODEL_LIMITS.fx === 48);
check('varsayılan önbellek hazır', typeof modelCache.get === 'function' && typeof modelCache.beginFrame === 'function');

// --- Bağlantılar -----------------------------------------------------------
const gameSrc = read('game.js');
check('oyun çekirdeği model önbelleğini paylaşır', gameSrc.includes("from './world/model-bake.js'"));
check('kare başında bütçe sıfırlanır (hit-stop yolu)', gameSrc.includes('modelCache.beginFrame();\n      renderScene(this.ctx, this);'));
check('kare başında bütçe sıfırlanır (normal yol)', gameSrc.includes('modelCache.beginFrame();\n    renderScene(this.ctx, this);'));
check('ölçüm yalnızca debug ile açılır', gameSrc.includes('if (this.debugEnabled) this.viewBench ='));
check('ölçüm aracı render\'dan gelir', gameSrc.includes("import { renderScene, renderMinimap, viewBench } from './world/render.js';"));

const renderSrc = read('world/render.js');
check('viewBench dışa açık', renderSrc.includes('export function viewBench(game, frames = 300, warmup = 60)'));
check('viewBench çizim yolunu değiştirmez', renderSrc.includes('renderScene(game.ctx, game);') && renderSrc.includes('samples.sort'));
check('yüzdelikler p50/p95/max döner', renderSrc.includes('p50: pick(0.5)') && renderSrc.includes('p95: pick(0.95)'));

const dbgSrc = read('ui/debug-ui.js');
check('panelde Model satırı var', dbgSrc.includes("['Model', modelLine]"));
check('Model satırı sayaçları yazar', dbgSrc.includes('isabet / ${model.misses} ıska') && dbgSrc.includes('bakeMs.toFixed(2)'));
check('sayaçlar boşken tire yazar', dbgSrc.includes("? `${model.hits} isabet") && dbgSrc.includes(": '—'"));

// Plandaki kural: sıcak yolda yeni gradyan yok (çekirdek gradyan kurmaz).
const bakeSrc = read('world/model-bake.js');
check('çekirdek gradyan kurmaz', !bakeSrc.includes('createLinearGradient') && !bakeSrc.includes('createRadialGradient'));
check('sprite çözünürlüğü 1× (dpr çarpımı yok)', !bakeSrc.includes('devicePixelRatio'));

console.log(failed ? `MODEL_BAKE_FAIL (${failed})` : `MODEL_BAKE_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
