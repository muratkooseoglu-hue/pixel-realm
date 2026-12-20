/**
 * Savurma yayı pişirmesi (PLAN-VISUAL adım 6).
 *
 * Kapı şunları doğrular:
 *  1. 8 kare pişer; kare ilerledikçe alfa artar (savurma başı → sonu).
 *  2. Anahtar yalnız görünümü taşır: renk, ağırlık, genişlik sınıfı, kare.
 *     Yön ve yarıçap anahtara girmez (döndürme/ölçekleme ile verilir).
 *  3. Yay kutusu çizimi kırpmaz; karede yalnız dönüşüm + `drawImage` var.
 *  4. Bütçe dolunca eski anlık yay çalışır.
 *
 * Çalıştırma: node dev/verify-slash-fx.mjs
 */
import { readFileSync } from 'node:fs';
import { modelCache } from '../js/world/model-bake.js';
import {
  SWING_BOX, SWING_FRAMES, SWING_RADIUS, drawSwingStrokes, drawSwingTrail,
  swingTrailKey, swingTrailSprite,
} from '../js/world/swing-fx.js';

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

// --- Kayıt tutan sahte ctx --------------------------------------------------
const surfaces = [];

function makeCtx(surface) {
  const rec = { strokes: [], arcs: [], paths: 0, draws: [], ops: [] };
  surface.rec = rec;
  let m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const stack = [];
  const hit = (x, y) => {
    const X = m.a * x + m.c * y + m.e;
    const Y = m.b * x + m.d * y + m.f;
    if (!Number.isFinite(X)) return;
    rec.minX = Math.min(rec.minX ?? X, X);
    rec.maxX = Math.max(rec.maxX ?? X, X);
    rec.minY = Math.min(rec.minY ?? Y, Y);
    rec.maxY = Math.max(rec.maxY ?? Y, Y);
  };
  const ctx = {
    canvas: null,
    globalAlpha: 1,
    lineWidth: 1,
    strokeStyle: '#000',
    lineCap: 'butt',
    save() { stack.push({ ...m }); },
    restore() { if (stack.length) m = stack.pop(); },
    translate(x, y) {
      rec.ops.push('translate');
      m = { ...m, e: m.e + m.a * x + m.c * y, f: m.f + m.b * x + m.d * y };
    },
    scale(x, y) {
      rec.ops.push('scale');
      m = { ...m, a: m.a * x, b: m.b * x, c: m.c * y, d: m.d * y };
    },
    rotate(rad) {
      rec.ops.push('rotate');
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      m = {
        a: m.a * cos + m.c * sin,
        b: m.b * cos + m.d * sin,
        c: m.c * cos - m.a * sin,
        d: m.d * cos - m.b * sin,
        e: m.e,
        f: m.f,
      };
    },
    beginPath() { rec.paths += 1; },
    arc(cx, cy, r, from = 0, to = Math.PI * 2) {
      const hw = (Number(ctx.lineWidth) || 1) / 2;
      rec.arcs.push({ cx, cy, r, from, to, alpha: ctx.globalAlpha, width: ctx.lineWidth });
      for (let i = 0; i <= 24; i += 1) {
        const a = from + ((to - from) * i) / 24;
        hit(cx + Math.cos(a) * (r + hw), cy + Math.sin(a) * (r + hw));
        hit(cx + Math.cos(a) * (r - hw), cy + Math.sin(a) * (r - hw));
      }
    },
    stroke() { rec.strokes.push({ alpha: ctx.globalAlpha, width: ctx.lineWidth, color: ctx.strokeStyle }); },
    drawImage(img, x, y, w, h) { rec.draws.push({ x, y, w, h }); },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    fill() {},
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

const trail = { color: '#fca5a5', width: 2, glow: 4.6, alpha: 1, kind: 'sword' };
const heavyTrail = { color: '#fdba74', width: 3, glow: 7, alpha: 0.92, kind: 'axe' };

// --- Anahtar ---------------------------------------------------------------
check('8 kare', SWING_FRAMES === 8);
check('dar yay tek sınıf', swingTrailKey(trail, false, 0.55, 0) === swingTrailKey(trail, false, 0.7, 0));
check('geniş yay ayrı sınıf', swingTrailKey(trail, false, 1.1, 0) !== swingTrailKey(trail, false, 0.55, 0));
check('ağırlık anahtarda', swingTrailKey(trail, true, 0.55, 0) !== swingTrailKey(trail, false, 0.55, 0));
check('kare anahtarda', swingTrailKey(trail, false, 0.55, 1) !== swingTrailKey(trail, false, 0.55, 0));
check('renk anahtarda', swingTrailKey(trail, false, 0.55, 0) !== swingTrailKey(heavyTrail, false, 0.55, 0));
check('anahtar konum/yön içermez', !/px|aim|dir|radius/i.test(swingTrailKey(trail, false, 0.55, 0)));

// --- Pişirme --------------------------------------------------------------
modelCache.clear();
modelCache.beginFrame();
const first = swingTrailSprite(trail, false, 0.55, 0);
check('yay sprite olarak pişer', !!first && modelCache.stats().bakes === 1, JSON.stringify(modelCache.stats()));
check('kutu ölçüsü sabit', first.width === SWING_BOX.w && first.height === SWING_BOX.h);
const pathsAfterBake = first.rec.paths;
swingTrailSprite(trail, false, 0.55, 0);
check('ikinci çağrı isabet (yeniden çizmez)', first.rec.paths === pathsAfterBake && modelCache.stats().hits === 1);

const alphas = [];
for (let frame = 0; frame < SWING_FRAMES; frame += 1) {
  modelCache.beginFrame();
  const sprite = swingTrailSprite(trail, false, 0.55, frame);
  check(`kare ${frame} pişti`, !!sprite);
  alphas.push(sprite.rec.strokes[0].alpha);
}
check('kare ilerledikçe yay solar', alphas.every((a, i) => i === 0 || a > alphas[i - 1]), alphas.join(','));
check('ilk kare en soluk', alphas[0] < 0.15 && alphas[SWING_FRAMES - 1] > 0.85, alphas.join(','));
check('ana yay kalınlığı kare boyunca sabit',
  surfaces.slice(0, SWING_FRAMES).every((s) => s.rec.strokes[0].width === trail.width));

// Geniş yay ek katman çizer (döner vuruş izi).
modelCache.beginFrame();
const wide = swingTrailSprite(trail, false, 1.1, 0);
check('geniş yay üç katman', wide.rec.strokes.length === 3, String(wide.rec.strokes.length));
check('dar yay iki katman', first.rec.strokes.length === 2, String(first.rec.strokes.length));

// Kutu, çizimi kırpmıyor.
let clip = null;
for (const sprite of surfaces.slice(0, SWING_FRAMES)) {
  const r = sprite.rec;
  if (r.minX < 0 || r.minY < 0 || r.maxX > SWING_BOX.w || r.maxY > SWING_BOX.h) {
    clip = { minX: r.minX, maxX: r.maxX, minY: r.minY, maxY: r.maxY };
    break;
  }
}
check('yay kutusu kırpmaz', !clip, JSON.stringify(clip));

// Bütçe: 3 farklı istek → üçüncü ertelenir.
modelCache.clear();
modelCache.beginFrame();
swingTrailSprite(trail, false, 0.55, 0);
swingTrailSprite(trail, false, 0.55, 1);
const deferred = swingTrailSprite(trail, false, 0.55, 2);
check('kare bütçesi dolunca null', deferred === null && modelCache.stats().deferred === 1, JSON.stringify(modelCache.stats()));
check('fx tavanı 48', modelCache.stats().limits.fx === 48);
check('8 kare × 2 sınıf tavana sığar', SWING_FRAMES * 4 <= 48);

// --- Çizim ---------------------------------------------------------------
modelCache.clear();
modelCache.beginFrame();
const drawSurface = { width: 0, height: 0 };
const drawCtx = makeCtx(drawSurface);
const drawn = drawSwingTrail(drawCtx, 120, 200, 0.4, 1, 0.55, 26, trail, false, 0.5, '#fca5a5');
check('pişmiş yay çizilir', drawn === true && drawSurface.rec.draws.length === 1, JSON.stringify(drawSurface.rec.draws));
check('karede yol kurulmaz', drawSurface.rec.paths === 0);
check('dönüşüm: taşı, döndür', drawSurface.rec.ops.join(',').startsWith('translate,rotate'), drawSurface.rec.ops.join(','));
const image = drawSurface.rec.draws[0];
check('yarıçap ölçeklenir', Math.abs(image.w - SWING_BOX.w * (26 / SWING_RADIUS)) < 1e-9, JSON.stringify(image));

// Aynalı yön: negatif dir tek ölçek yazar.
const mirrorSurface = { width: 0, height: 0 };
drawSwingTrail(makeCtx(mirrorSurface), 0, 0, 0, -1, 0.55, 26, trail, false, 0.5, '#fca5a5');
check('sol savurma aynalanır', mirrorSurface.rec.ops.includes('scale'));

// Bütçe yoksa anlık yay.
modelCache.clear();
modelCache.maxBakesPerFrame = 0;
const strokeSurface = { width: 0, height: 0 };
const fallback = drawSwingTrail(makeCtx(strokeSurface), 10, 20, 0, 1, 0.55, 26, trail, false, 0.5, '#fca5a5');
modelCache.maxBakesPerFrame = 2;
check('bütçe yoksa anlık yay çalışır', fallback === false && strokeSurface.rec.strokes.length === 2, JSON.stringify(strokeSurface.rec.strokes));
check('anlık yay eski imzayı korur', typeof drawSwingStrokes === 'function');

// --- Bağlantı -------------------------------------------------------------
const renderSrc = read('world/render.js');
check('render yay modülünü içe aktarır', renderSrc.includes("import { drawSwingTrail } from './swing-fx.js';"));
check('savurma yayı tek çağrı', renderSrc.includes('drawSwingTrail(ctx, px, y, aim, dir, arcSpread, arcRadius, trail, heavy, swingT, color);'));
const attackStart = renderSrc.indexOf('if (player.attackAnim > 0)');
const attackEnd = renderSrc.indexOf('drawGearMotes(ctx, px, y, time, bestItem);', attackStart);
const attackBody = attackStart >= 0 && attackEnd > attackStart ? renderSrc.slice(attackStart, attackEnd) : '';
check('eski yay yolu drawPlayer içinde kalmadı', attackBody.length > 100 && !attackBody.includes('ctx.arc('), attackBody.slice(0, 80));
check('renk silahtan gelir', attackBody.includes('trail.color || (gear.weapon ? rarityColor(gear.weapon)'));

console.log(failed ? `SLASH_FX_FAIL (${failed})` : `SLASH_FX_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
