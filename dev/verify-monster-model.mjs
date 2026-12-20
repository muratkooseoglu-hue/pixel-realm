/**
 * Yaratık pişirme + sabit poz kareleri (PLAN-VISUAL adım 2).
 *
 * Kapı üç şeyi doğrular:
 *  1. Kare seçimi: duruyor 2, hazırlık 2, hasar 1; boss'lar pişirilmez.
 *  2. Sprite kutusu gövde sınırlarını kırpmaz, 1× mantıksal ölçüde kalır.
 *  3. Bağlantı: `drawMonster` önce pişmiş sprite'ı çizer, bütçe dolunca eski
 *     anlık yola düşer ve sıcak yolda gradyan kurmaz.
 *
 * Çalıştırma: node dev/verify-monster-model.mjs
 */
import { readFileSync } from 'node:fs';
import { modelCache, modelKey } from '../js/world/model-bake.js';
import {
  MONSTER_POSES, monsterPose, monsterSprite, monsterSpriteBox,
} from '../js/world/monster-art.js';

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

// --- Sahte 2B yüzey (Node'da canvas yok) ----------------------------------
let strokeCalls = 0;
const makeCtx = () => new Proxy({}, {
  get(target, prop) {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
      return () => ({ addColorStop() {} });
    }
    if (prop === 'measureText') return () => ({ width: 10 });
    if (prop === 'canvas') return null;
    if (prop in target) return target[prop];
    return (...args) => {
      void args;
      strokeCalls += 1;
      return undefined;
    };
  },
  set(target, prop, value) {
    target[prop] = value;
    return true;
  },
});
const surfaces = [];
globalThis.document = {
  createElement: () => {
    const surface = { width: 0, height: 0, getContext: () => makeCtx() };
    surfaces.push(surface);
    return surface;
  },
};

const base = {
  id: 'm1',
  shape: 'wolf',
  radius: 15,
  x: 400,
  y: 300,
  facing: 1,
  color: '#7e8b9c',
  accent: '#cbd5e1',
  hitFlash: 0,
};

// --- Kare seçimi -----------------------------------------------------------
check('poz tablosu plandaki gibi', MONSTER_POSES.idle === 2 && MONSTER_POSES.ready === 2 && MONSTER_POSES.hurt === 1);

const out = { pose: 'idle', frame: 0, flash: false };
monsterPose(base, 0, out);
const firstFrame = out.frame;
monsterPose(base, 0.7, out);
check('duruş iki kare arasında döner', out.pose === 'idle' && out.frame !== firstFrame, JSON.stringify(out));
check('duruş flaş değil', out.flash === false);

monsterPose({ ...base, windup: { t: 0.05, total: 1 } }, 0, out);
check('hazırlık ilk kare', out.pose === 'ready' && out.frame === 0 && !out.flash, JSON.stringify(out));
monsterPose({ ...base, windup: { t: 0.9, total: 1 } }, 0, out);
check('hazırlık ikinci kare', out.pose === 'ready' && out.frame === 1, JSON.stringify(out));

monsterPose({ ...base, hitFlash: 0.1 }, 0, out);
check('hasar tek kare ve flaş', out.pose === 'hurt' && out.frame === 0 && out.flash === true);

monsterPose({ ...base, castUntil: 5 }, 1, out);
check('büyü kanalı hazırlık sayılır', out.pose === 'ready', JSON.stringify(out));
monsterPose({ ...base, castUntil: 5 }, 6, out);
check('büyü bitince duruşa döner', out.pose === 'idle');

monsterPose({ ...base, x: 900, y: 1200 }, 0, out);
const farFrame = out.frame;
monsterPose({ ...base, x: 10, y: 10 }, 0, out);
check('yaratık başına faz farkı var', out.frame !== farFrame, `${farFrame}/${out.frame}`);

// --- Sprite kutusu ---------------------------------------------------------
const box = monsterSpriteBox('wolf', 15);
check('kutu pozitif ölçü', box.w > 0 && box.h > 0 && box.ox > 0 && box.oy > 0);
check('taban çizgisi kutunun içinde', box.oy < box.h);
check('gövde genişliği sığar', box.ox >= 15 * 2.4 && box.w - box.ox >= 15 * 2.4 * 0.9, JSON.stringify(box));
check('gövde yüksekliği sığar', box.oy >= 15 * 3.2, JSON.stringify(box));
const tall = monsterSpriteBox('wraith', 15);
check('hayalet halesi için daha uzun kutu', tall.h > box.h && tall.oy > box.oy, JSON.stringify(tall));
const small = monsterSpriteBox('golem', 1);
check('küçük yarıçapta taban ölçü', small.w >= 16 && small.h >= 16, JSON.stringify(small));

// --- Pişirme ---------------------------------------------------------------
modelCache.clear();
modelCache.beginFrame();
const spriteOut = { w: 0, h: 0, ox: 0, oy: 0 };
const before = strokeCalls;
const sprite = monsterSprite(base, 0, spriteOut);
check('gövde sprite olarak pişer', !!sprite && typeof sprite.getContext === 'function');
check('pişirme kutu ölçülerini döner', spriteOut.w === box.w && spriteOut.oy === box.oy, JSON.stringify(spriteOut));
check('pişirme gövdeyi bir kez çizer', strokeCalls > before && modelCache.stats().bakes === 1, JSON.stringify(modelCache.stats()));
const strokesAfterBake = strokeCalls;
monsterSprite(base, 0, spriteOut);
check('ikinci kare isabet (yeniden çizmez)', strokeCalls === strokesAfterBake && modelCache.stats().hits === 1, JSON.stringify(modelCache.stats()));

modelCache.beginFrame();
monsterSprite({ ...base, color: '#ff0000' }, 0, spriteOut);
check('palet değişince yeni anahtar', modelCache.stats().bakes === 2, JSON.stringify(modelCache.stats()));
modelCache.beginFrame();
monsterSprite({ ...base, hitFlash: 0.1 }, 0, spriteOut);
check('hasar karesi ayrı anahtar', modelCache.stats().bakes === 3, JSON.stringify(modelCache.stats()));

const boss = monsterSprite({ ...base, boss: true }, 0, spriteOut);
check('boss pişirilmez (anlık çizim)', boss === null);
const worldBoss = monsterSprite({ ...base, worldBoss: true }, 0, spriteOut);
check('dünya bossu pişirilmez', worldBoss === null);

// Kare bütçesi: taze önbellekle 3 farklı varyant → üçüncü ertelenir.
modelCache.clear();
modelCache.beginFrame();
monsterSprite({ ...base, radius: 21 }, 0.05, spriteOut);
monsterSprite({ ...base, radius: 22 }, 0.05, spriteOut);
const deferred = monsterSprite({ ...base, radius: 23 }, 0.05, spriteOut);
check('kare bütçesi dolunca null döner', deferred === null && modelCache.stats().deferred === 1, JSON.stringify(modelCache.stats()));
modelCache.beginFrame();
const nextFrame = monsterSprite({ ...base, radius: 23 }, 0.05, spriteOut);
check('sonraki karede pişer', !!nextFrame, JSON.stringify(modelCache.stats()));

// Anahtar biçimi çekirdekle aynı olmalı (dışa açık sözleşme).
const builtKey = modelKey(['wolf', '#7e8b9c', '#cbd5e1', 30, 'idle0']);
check('anahtar çekirdek biçimini kullanır', builtKey === 'wolf|#7e8b9c|#cbd5e1|30|idle0');

// --- Bağlantı --------------------------------------------------------------
const renderSrc = read('world/render.js');
check('render pişmiş yolu içe aktarır', renderSrc.includes("import { drawMonsterBody, monsterSprite } from './monster-art.js';"));
check('drawMonster önce sprite dener', renderSrc.includes('const sprite = monsterSprite(monster, time, monsterSpriteOut);'));
check('bütçe dolunca anlık yola düşer', renderSrc.includes('drawMonsterBody(ctx, monster, time, flash);'));
check('yön aynalanır (anahtar yarıya iner)', renderSrc.includes('ctx.scale(-1, 1);')
  && renderSrc.includes('-(dx + monsterSpriteOut.w)'));
check('sprite kutusu her karede yeniden ayrılmaz', renderSrc.includes('const monsterSpriteOut = { w: 0, h: 0, ox: 0, oy: 0 };'));
// Ölçüm aracı oyun döngüsünü taklit etmeli: bütçe kare başına sıfırlanır.
const benchStart = renderSrc.indexOf('export function viewBench(');
const benchBody = benchStart >= 0 ? renderSrc.slice(benchStart, benchStart + 900) : '';
check('viewBench kare başına pişirme bütçesini sıfırlar',
  (benchBody.match(/modelCache\.beginFrame\(\);/g) || []).length === 2, benchBody.slice(0, 120));
check('render önbelleği içe aktarır', renderSrc.includes("import { modelCache } from './model-bake.js';"));

// Sıcak yol kuralı: drawMonster gövdesinde yeni gradyan yok.
const start = renderSrc.indexOf('function drawMonster(');
const end = renderSrc.indexOf('function rarityColor(');
const body = start >= 0 && end > start ? renderSrc.slice(start, end) : '';
check('drawMonster gövdesi ayrıştırıldı', body.length > 200);
check('sıcak yolda gradyan yok', !body.includes('createLinearGradient') && !body.includes('createRadialGradient'));

const artSrc = read('world/monster-art.js');
check('anlık gövde çizicisi korunur', artSrc.includes('export function drawMonsterBody('));
check('pişirme kutusu mantıksal 1× (dpr yok)', !artSrc.includes('devicePixelRatio'));
check('hasar karesi beyaz varyant', artSrc.includes('const body = flash ?'));
check('boss yolu ayrık', artSrc.includes("if (!monster || monster.boss || monster.worldBoss) return null;"));

console.log(failed ? `MONSTER_MODEL_FAIL (${failed})` : `MONSTER_MODEL_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
