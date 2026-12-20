/**
 * Temas karesi pişirmesi (PLAN-VISUAL adım 7).
 *
 * Kapı şunları doğrular:
 *  1. Darbe 2 kare pişer; kareler doğuş (küçük) ve sönüş (geniş) evresidir.
 *  2. Anahtar yalnız renk/kritik/kare taşır; konum, açı (`seed`) ve yarıçap
 *     anahtara girmez (döndürme/ölçekleme ile verilir).
 *  3. Alfalar oransal pişer: çekirdek 1, ışınlar 0,89, halka 0,556; kritik
 *     varyantı daha parlak/kalın.
 *  4. Kutu en geniş ışını kırpmaz; karede yol kurulmaz.
 *  5. Bütçe dolunca eski anlık temas çalışır; kıvılcım tavanı 16.
 *
 * Çalıştırma: node dev/verify-impact-fx.mjs
 */
import { readFileSync } from 'node:fs';
import { modelCache } from '../js/world/model-bake.js';
import {
  IMPACT_BOX, IMPACT_FRAMES, IMPACT_GROWTH, IMPACT_REF, SPARK_CAP,
  drawImpact, drawImpactCore, impactKey, impactSprite,
} from '../js/world/impact-fx.js';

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

const surfaces = [];

function makeCtx(surface) {
  const rec = { paths: 0, strokes: [], fills: [], draws: [], ops: [], gradients: [], arcs: [] };
  surface.rec = rec;
  let m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const stack = [];
  const hit = (x, y) => {
    const X = m.a * x + m.c * y + m.e;
    const Y = m.b * x + m.d * y + m.f;
    if (!Number.isFinite(X) || !Number.isFinite(Y)) return;
    rec.minX = Math.min(rec.minX ?? X, X);
    rec.maxX = Math.max(rec.maxX ?? X, X);
    rec.minY = Math.min(rec.minY ?? Y, Y);
    rec.maxY = Math.max(rec.maxY ?? Y, Y);
  };
  const ctx = {
    globalAlpha: 1,
    lineWidth: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineCap: 'butt',
    save() { stack.push({ m: { ...m }, alpha: ctx.globalAlpha }); },
    restore() {
      if (!stack.length) return;
      const saved = stack.pop();
      m = saved.m;
      ctx.globalAlpha = saved.alpha;
    },
    translate(x, y) {
      rec.ops.push('translate');
      m = { ...m, e: m.e + m.a * x + m.c * y, f: m.f + m.b * x + m.d * y };
    },
    rotate(rad) {
      rec.ops.push('rotate');
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      m = {
        a: m.a * cos + m.c * sin, b: m.b * cos + m.d * sin,
        c: m.c * cos - m.a * sin, d: m.d * cos - m.b * sin,
        e: m.e, f: m.f,
      };
    },
    beginPath() { rec.paths += 1; },
    moveTo(x, y) { hit(x, y); },
    lineTo(x, y) { hit(x, y); },
    arc(cx, cy, r, from = 0, to = Math.PI * 2) {
      const hw = (Number(ctx.lineWidth) || 1) / 2;
      rec.arcs.push({ cx, cy, r, alpha: ctx.globalAlpha });
      for (let i = 0; i <= 32; i += 1) {
        const a = from + ((to - from) * i) / 32;
        hit(cx + Math.cos(a) * (r + hw), cy + Math.sin(a) * (r + hw));
      }
    },
    stroke() { rec.strokes.push({ alpha: ctx.globalAlpha, width: ctx.lineWidth, color: ctx.strokeStyle }); },
    fill() { rec.fills.push({ alpha: ctx.globalAlpha, style: ctx.fillStyle }); },
    drawImage(img, x, y, w, h) { rec.draws.push({ x, y, w, h, alpha: ctx.globalAlpha }); },
    createRadialGradient(...args) {
      const gradient = { args, stops: [], addColorStop(offset, color) { this.stops.push({ offset, color }); } };
      rec.gradients.push(gradient);
      return gradient;
    },
    createLinearGradient() { return { addColorStop() {} }; },
    closePath() {},
    measureText: () => ({ width: 10 }),
  };
  return ctx;
}

globalThis.document = {
  createElement: () => {
    const surface = { width: 0, height: 0 };
    surface.getContext = () => makeCtx(surface);
    surfaces.push(surface);
    return surface;
  },
};

// --- Sabitler -------------------------------------------------------------
check('2 kare', IMPACT_FRAMES === 2);
check('büyüme tablosu kare sayısıyla aynı', IMPACT_GROWTH.length === IMPACT_FRAMES);
check('kareler büyüyor', IMPACT_GROWTH[1] > IMPACT_GROWTH[0]);
check('referans yarıçap 18', IMPACT_REF === 18);
check('kutu 108×108, merkez ortada', IMPACT_BOX.w === 108 && IMPACT_BOX.h === 108
  && IMPACT_BOX.ox === 54 && IMPACT_BOX.oy === 54);
check('kıvılcım tavanı 16', SPARK_CAP === 16);

// --- Anahtar --------------------------------------------------------------
const gold = '#fde047';
check('kare anahtarda', impactKey(gold, false, 0) !== impactKey(gold, false, 1));
check('kritik ayrı anahtar', impactKey(gold, true, 0) !== impactKey(gold, false, 0));
check('renk ayrı anahtar', impactKey(gold, false, 0) !== impactKey('#f0abfc', false, 0));
check('anahtar konum/açı/yarıçap içermez', !/seed|angle|x|y|radius|18|30/i.test(impactKey(gold, false, 0)),
  impactKey(gold, false, 0));

// --- Pişirme --------------------------------------------------------------
modelCache.clear();
modelCache.beginFrame();
const first = impactSprite(gold, false, 0);
check('temas sprite olarak pişer', !!first && modelCache.stats().bakes === 1, JSON.stringify(modelCache.stats()));
check('kutu ölçüsü sabit', first.width === IMPACT_BOX.w && first.height === IMPACT_BOX.h);
const pathsAfter = first.rec.paths;
impactSprite(gold, false, 0);
check('ikinci çağrı isabet', first.rec.paths === pathsAfter && modelCache.stats().hits === 1);

const parts = first.rec;
check('çekirdek gradyanı', parts.gradients.length === 1);
check('gradyan beyazdan renge', parts.gradients[0].stops[0].color.includes('255, 255, 255')
  && parts.gradients[0].stops[1].color === gold);
check('gradyan sıfır alfayla biter', /, 0\)$/.test(parts.gradients[0].stops[2].color),
  parts.gradients[0].stops[2].color);
check('çekirdek tam alfa (oransal)', parts.fills[0].alpha === 1);
check('8 ışın', parts.strokes.filter((s) => s.width === 2 || s.width === 1.1).length === 8);
check('ışın alfası oransal (0,888)', Math.abs(parts.strokes[0].alpha - 0.888) < 1e-9, String(parts.strokes[0].alpha));
check('halka alfası oransal (0,556)', Math.abs(parts.strokes[8].alpha - 0.556) < 1e-9, String(parts.strokes[8].alpha));
check('darbe 10 yol kurar (çekirdek+8 ışın+halka)', parts.paths === 10, String(parts.paths));

modelCache.beginFrame();
const late = impactSprite(gold, false, 1);
check('ikinci kare ayrı pişer', late !== first && modelCache.stats().bakes === 2);
check('kare büyüdükçe ışın uzar', late.rec.maxX > first.rec.maxX,
  `${first.rec.maxX} → ${late.rec.maxX}`);

modelCache.beginFrame();
const crit = impactSprite(gold, true, 0);
check('kritik ayrı pişer', crit !== first && modelCache.stats().bakes === 3);
check('kritik ışın daha parlak', crit.rec.strokes[0].alpha > first.rec.strokes[0].alpha);
check('kritik halka daha kalın', crit.rec.strokes[8].width > first.rec.strokes[8].width);
check('kritik çekirdek daha geniş beyaz', crit.rec.gradients[0].stops[1].offset > first.rec.gradients[0].stops[1].offset);

// --- Kutu ----------------------------------------------------------------
let clip = null;
for (const surface of surfaces) {
  const r = surface.rec;
  if (r.minX < 0 || r.minY < 0 || r.maxX > IMPACT_BOX.w || r.maxY > IMPACT_BOX.h) {
    clip = { minX: r.minX, maxX: r.maxX, minY: r.minY, maxY: r.maxY };
    break;
  }
}
check('ışınlar kutuyu aşmaz', !clip, JSON.stringify(clip));

// --- Çizim ---------------------------------------------------------------
modelCache.clear();
modelCache.beginFrame();
const earlySurface = { width: 0, height: 0 };
const earlyCtx = makeCtx(earlySurface);
const early = drawImpact(earlyCtx, { x: 120, y: 200, color: gold, radius: 18, seed: 1.2 }, 1);
check('pişmiş temas çizilir', early === true && earlySurface.rec.draws.length === 1);
check('karede yol kurulmaz', earlySurface.rec.paths === 0);
check('dönüşüm: taşı + döndür', earlySurface.rec.ops.join(',') === 'translate,rotate', earlySurface.rec.ops.join(','));
const smallImage = earlySurface.rec.draws[0];
check('alfa tavanı t·0,9', Math.abs(smallImage.alpha - 0.9) < 1e-9, String(smallImage.alpha));
check('çizim sonrası alfa geri verilir', earlyCtx.globalAlpha === 1, String(earlyCtx.globalAlpha));

modelCache.beginFrame();
const fadeSurface = { width: 0, height: 0 };
const fadeCtx = makeCtx(fadeSurface);
drawImpact(fadeCtx, { x: 0, y: 0, color: gold, radius: 18, seed: 0 }, 0.25);
check('sönen kare geniş kare', fadeSurface.rec.draws[0].w > smallImage.w,
  `${smallImage.w} → ${fadeSurface.rec.draws[0].w}`);
check('alfa söner', Math.abs(fadeSurface.rec.draws[0].alpha - 0.25 * 0.9) < 1e-9, String(fadeSurface.rec.draws[0].alpha));

modelCache.beginFrame();
const bigSurface = { width: 0, height: 0 };
drawImpact(makeCtx(bigSurface), { x: 0, y: 0, color: gold, radius: 30, seed: 0 }, 1);
check('yarıçap sprite ölçeğiyle', Math.abs(bigSurface.rec.draws[0].w / smallImage.w - 30 / 18) < 1e-9,
  String(bigSurface.rec.draws[0].w / smallImage.w));

// --- Yedek ---------------------------------------------------------------
modelCache.clear();
modelCache.maxBakesPerFrame = 0;
const strokeSurface = { width: 0, height: 0 };
const strokeCtx = makeCtx(strokeSurface);
const ok = drawImpact(strokeCtx, { x: 10, y: 20, color: gold, radius: 20, seed: 0.4 }, 0.5);
modelCache.maxBakesPerFrame = 2;
check('bütçe yoksa anlık temas', ok === false);
check('anlık yol gradyan + 10 yol', strokeSurface.rec.gradients.length === 1 && strokeSurface.rec.paths === 10,
  `${strokeSurface.rec.gradients.length}/${strokeSurface.rec.paths}`);
check('anlık yol 8 ışın + halka', strokeSurface.rec.strokes.length === 9, String(strokeSurface.rec.strokes.length));
check('anlık yol eski alfaları korur',
  Math.abs(strokeSurface.rec.strokes[0].alpha - 0.4) < 1e-9
  && Math.abs(strokeSurface.rec.strokes[8].alpha - 0.25) < 1e-9,
  `${strokeSurface.rec.strokes[0].alpha}/${strokeSurface.rec.strokes[8].alpha}`);
check('yedek fonksiyon dışa açık', typeof drawImpactCore === 'function');

// Fx tavanı: fx LRU 48, darbe anahtar sayısı sınırlı.
check('fx tavanı 48', modelCache.stats().limits.fx === 48);
check('2 kare × (normal+kritik) × 2 renk tavana sığar', 2 * 2 * 2 <= 48);

// --- Bağlantı -------------------------------------------------------------
const renderSrc = read('world/render.js');
check('render temas modülünü içe aktarır', renderSrc.includes("import { drawImpact } from './impact-fx.js';"));
check('render tek çağrı', /fx\.type === 'impact'\) \{\n(?:.*\n)?\s*\/\/.*\n\s*drawImpact\(ctx, fx, t\);/.test(renderSrc)
  || renderSrc.includes('drawImpact(ctx, fx, t);'));
const impactStart = renderSrc.indexOf("fx.type === 'impact'");
const impactEnd = renderSrc.indexOf("fx.type === 'nova'", impactStart);
const impactBody = impactStart >= 0 && impactEnd > impactStart ? renderSrc.slice(impactStart, impactEnd) : '';
check('eski gradyan dalı kalmadı', impactBody.length > 10 && !impactBody.includes('createRadialGradient'), impactBody.slice(0, 60));

const gameSrc = read('game.js');
check('kritik temas kritik olarak işaretlenir', /crit: true,\n\s*life: 0\.3,/.test(gameSrc));
check('kıvılcım tavanı bağlandı', gameSrc.includes("import { SPARK_CAP } from './world/impact-fx.js';"));
check('kıvılcım sayımı sahnede', /item\.type === 'sparks' && item\.sceneId === sceneId/.test(gameSrc));
check('tavan dolunca yeni kıvılcım eklenmez', /if \(live >= SPARK_CAP\) return;/.test(gameSrc));
const capIndex = gameSrc.indexOf('if (live >= SPARK_CAP) return;');
const pushIndex = gameSrc.indexOf('this.fx.push({ maxLife: life, ...fx, sceneId, life');
check('tavan kontrolü push öncesinde', capIndex > 0 && pushIndex > capIndex);

console.log(failed ? `IMPACT_FX_FAIL (${failed})` : `IMPACT_FX_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
