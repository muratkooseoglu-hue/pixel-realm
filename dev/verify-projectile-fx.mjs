/**
 * Mermi toplu çizimi (PLAN-VISUAL adım 8).
 *
 * Kapı şunları doğrular:
 *  1. Mermi türleri tanınır; diğer efektler mermi sayılmaz.
 *  2. Konum eski lerp ile birebir aynı; kuyruk `0,18 × mesafe`.
 *  3. Aynı tür+renk+alfa tek kovada toplanır: N mermi 2 yol (ok) ya da
 *     3 yol (küre) kurar — mermi başına çizim çağrısı yok.
 *  4. Renk ve alfa kovaları ayrı yol üretir; alfa 4 kademede toplanır.
 *  5. Alfalar oransal: gövde 1, hale 0,45, kuyruk 0,55; ateş 10/18,
 *     diğerleri 6/12.
 *  6. Boş liste çizim yapmaz; `globalAlpha` geri verilir.
 *  7. `render.js` mermileri görüş alanı süzgecinden sonra toplayıp tek
 *     çağrıda çizer; `drawFx` içinde ok/küre geometrisi kalmadı.
 *
 * Çalıştırma: node dev/verify-projectile-fx.mjs
 */
import { readFileSync } from 'node:fs';
import {
  PROJ_ALPHA_STEPS, PROJECTILE_TYPES, drawProjectiles, isProjectile,
  projectileAlpha, projectilePlace,
} from '../js/world/projectile-fx.js';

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

function makeCtx() {
  const rec = {
    paths: 0, strokes: [], fills: [], ops: [], arcs: [], moves: [], lines: [],
    gradients: 0, minX: Infinity, maxX: -Infinity,
  };
  const hit = (x, y) => {
    rec.minX = Math.min(rec.minX, x);
    rec.maxX = Math.max(rec.maxX, x);
  };
  const ctx = {
    globalAlpha: 1,
    lineWidth: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineCap: 'butt',
    save() { rec.ops.push('save'); this._alpha = this.globalAlpha; },
    restore() {
      rec.ops.push('restore');
      if (this._alpha !== undefined) this.globalAlpha = this._alpha;
    },
    beginPath() { rec.paths += 1; },
    moveTo(x, y) { rec.moves.push({ x, y }); hit(x, y); },
    lineTo(x, y) { rec.lines.push({ x, y }); hit(x, y); },
    arc(cx, cy, r, from = 0, to = Math.PI * 2) {
      rec.arcs.push({ cx, cy, r, alpha: ctx.globalAlpha });
      hit(cx - r, cy);
      hit(cx + r, cy);
    },
    stroke() { rec.strokes.push({ alpha: ctx.globalAlpha, width: ctx.lineWidth, color: ctx.strokeStyle }); },
    fill() { rec.fills.push({ alpha: ctx.globalAlpha, style: ctx.fillStyle }); },
    closePath() {},
    createRadialGradient() { rec.gradients += 1; return { addColorStop() {} }; },
  };
  rec.ctx = ctx;
  return rec;
}

const gold = '#bef264';
const shot = (over = {}) => ({
  type: 'arrow', color: gold, fromX: 100, fromY: 100, toX: 300, toY: 200,
  life: 0.24, maxLife: 0.24, ...over,
});

// --- Türler ---------------------------------------------------------------
check('4 mermi türü', PROJECTILE_TYPES.join(',') === 'arrow,orb,poison,fire');
check('mermi türleri tanınır', PROJECTILE_TYPES.every((t) => isProjectile({ type: t })));
check('diğer efektler mermi değil', ['heal', 'nova', 'slash', 'impact', 'dust', undefined]
  .every((t) => !isProjectile({ type: t })));
check('boş fx güvenli', isProjectile(null) === false);

// --- Alfa kovaları --------------------------------------------------------
check('4 alfa kademesi', PROJ_ALPHA_STEPS === 4);
check('tam hayatta tam alfa', projectileAlpha(1) === 1);
check('taşan t 1 sayılır', projectileAlpha(1.4) === 1);
check('t=0,6 → 0,75', projectileAlpha(0.6) === 0.75);
check('t=0,3 → 0,5', projectileAlpha(0.3) === 0.5);
check('t=0,1 → 0,25', projectileAlpha(0.1) === 0.25);
check('sönerken sıfırlanmaz', projectileAlpha(0) === 0.25);
check('negatif t tabanda', projectileAlpha(-2) === 0.25);

// --- Konum ---------------------------------------------------------------
const mid = projectilePlace(shot({ life: 0.12, maxLife: 0.24 }));
check('t = life / maxLife', Math.abs(mid.t - 0.5) < 1e-12);
check('konum eski lerp', mid.x === 200 && mid.y === 150, JSON.stringify(mid));
check('atış vektörü', mid.dx === 200 && mid.dy === 100);
check('ufuktaki atış', projectilePlace(shot({ fromX: 0, fromY: 40, toX: 100, toY: 40, life: 0.06 })).y === 40);
check('maxLife yoksa güvenli', projectilePlace({ type: 'arrow', fromX: 0, fromY: 0, toX: 10, toY: 0 }).t === 0);

// --- Ok toplu çizim ------------------------------------------------------
const arrowRec = makeCtx();
const arrowBuckets = drawProjectiles(arrowRec.ctx, [shot(), shot({ fromX: 500, fromY: 300, toX: 700, toY: 300 })]);
check('2 ok tek kovada', arrowBuckets === 1, String(arrowBuckets));
check('ok 2 yol kurar (gövde + uç)', arrowRec.paths === 2, String(arrowRec.paths));
check('ok tek çizgi + tek dolgu', arrowRec.strokes.length === 1 && arrowRec.fills.length === 1,
  `${arrowRec.strokes.length}/${arrowRec.fills.length}`);
check('çizgi 3 px ve doğru renk', arrowRec.strokes[0].width === 3 && arrowRec.strokes[0].color === gold);
check('tam alfada çizilir', arrowRec.strokes[0].alpha === 1 && arrowRec.fills[0].alpha === 1);
check('iki ok ayrı alt yol (gövde + uç)', arrowRec.moves.length === 4 && arrowRec.lines.length === 6,
  `${arrowRec.moves.length}/${arrowRec.lines.length}`);
check('gövde 26 px geride başlar', Math.abs(arrowRec.minX - (100 - 26 * (200 / Math.hypot(200, 100)))) < 1e-9,
  String(arrowRec.minX));
check('mermi başına gradyan yok', arrowRec.gradients === 0);
check('alfa geri verilir', arrowRec.ctx.globalAlpha === 1);

// --- Renk / alfa ayrımı --------------------------------------------------
const twoColors = makeCtx();
const colorBuckets = drawProjectiles(twoColors.ctx, [shot(), shot({ color: '#818cf8' })]);
check('renk ayrı kova', colorBuckets === 2, String(colorBuckets));
check('renk kovaları ayrı yol', twoColors.paths === 4, String(twoColors.paths));

const fadeRec = makeCtx();
const fadeBuckets = drawProjectiles(fadeRec.ctx, [
  shot({ life: 0.24 }), shot({ life: 0.12 }), shot({ life: 0.12 }), shot({ life: 0.02 }),
]);
check('alfa kademesi ayrı kova', fadeBuckets === 3, String(fadeBuckets));
check('kademe alfası 1 / 0,75 / 0,25', fadeRec.strokes.map((s) => s.alpha).join(',') === '1,0.75,0.25',
  fadeRec.strokes.map((s) => s.alpha).join(','));

// --- 200 ok: 400 yerine 2 yol -------------------------------------------
const manyRec = makeCtx();
const many = Array.from({ length: 200 }, (_, i) => shot({ fromX: i * 3, fromY: 50, toX: i * 3 + 120, toY: 90 }));
const manyBuckets = drawProjectiles(manyRec.ctx, many);
check('200 ok tek kovada', manyBuckets === 1);
check('200 ok 2 yol kurar', manyRec.paths === 2, String(manyRec.paths));
check('200 ok tek çizgi', manyRec.strokes.length === 1);
check('200 ok için 400 alt gövde', manyRec.moves.length === 400, String(manyRec.moves.length));

// --- Küre ----------------------------------------------------------------
const orbRec = makeCtx();
drawProjectiles(orbRec.ctx, [shot({ type: 'orb', color: '#818cf8', life: 0.24 })]);
check('küre 3 yol (gövde + hale + kuyruk)', orbRec.paths === 3, String(orbRec.paths));
check('gövde yarıçapı 6', orbRec.arcs[0].r === 6 && orbRec.arcs[0].alpha === 1);
check('hale yarıçapı 12, alfa 0,45', orbRec.arcs[1].r === 12
  && Math.abs(orbRec.arcs[1].alpha - 0.45) < 1e-9, String(orbRec.arcs[1].alpha));
check('kuyruk alfası 0,55', Math.abs(orbRec.strokes[0].alpha - 0.55) < 1e-9);
check('kuyruk kalınlığı 2', orbRec.strokes[0].width === 2);
check('kuyruk mesafeyle ölçeklenir', Math.abs(orbRec.minX - (100 - 200 * 0.18)) < 1e-9,
  String(orbRec.minX));

const fireRec = makeCtx();
drawProjectiles(fireRec.ctx, [shot({ type: 'fire', color: '#f87171' })]);
check('ateş gövdesi 10, halesi 18', fireRec.arcs[0].r === 10 && fireRec.arcs[1].r === 18);
check('ateş ayrı kova', fireRec.paths === 3);

const poisonRec = makeCtx();
drawProjectiles(poisonRec.ctx, [shot({ type: 'poison', color: '#a3e635' })]);
check('zehir gövdesi 6, halesi 12', poisonRec.arcs[0].r === 6 && poisonRec.arcs[1].r === 12);

const orbMany = makeCtx();
const orbs = Array.from({ length: 50 }, (_, i) => shot({ type: 'orb', fromX: i * 4, fromY: 10, toX: i * 4 + 90, toY: 40 }));
drawProjectiles(orbMany.ctx, orbs);
check('50 küre 3 yol kurar', orbMany.paths === 3, String(orbMany.paths));
check('50 küre 100 yay (gövde + hale)', orbMany.arcs.length === 100, String(orbMany.arcs.length));
check('50 küre 50 kuyruk', orbMany.lines.length === 50);

// --- Boş liste -----------------------------------------------------------
const emptyRec = makeCtx();
emptyRec.ctx.globalAlpha = 0.8;
check('boş liste 0 kova', drawProjectiles(emptyRec.ctx, []) === 0);
check('boş liste çizim yapmaz', emptyRec.paths === 0 && emptyRec.ops.length === 0);
check('boş liste alfayı bozmaz', emptyRec.ctx.globalAlpha === 0.8);
check('liste yoksa güvenli', drawProjectiles(emptyRec.ctx, null) === 0);

// --- Bağlantı ------------------------------------------------------------
const renderSrc = read('world/render.js');
check('render toplu çizimi içe aktarır',
  renderSrc.includes("import { drawProjectiles, isProjectile } from './projectile-fx.js';"));
check('render mermileri toplar', /if \(isProjectile\(fx\)\) \{\n\s*projectiles\.push\(fx\);\n\s*continue;\n\s*\}/.test(renderSrc));
// R91: mermi listesi kare başına kurulmaz, yeniden kullanılan tampondan gelir.
check('render tek çağrıda çizer (yeniden kullanılan liste)',
  renderSrc.includes('drawProjectiles(ctx, projectiles.list);'));
check('render mermi tamponunu sıfırlar',
  /const projectiles = frameProjectiles;\n  projectiles\.reset\(\);/.test(renderSrc));
const collectAt = renderSrc.indexOf('projectiles.push(fx);');
const cullAt = renderSrc.indexOf('if (fxX < left - 220');
const drawAt = renderSrc.indexOf('drawProjectiles(ctx, projectiles.list);');
check('toplama görüş süzgecinden sonra', cullAt > 0 && collectAt > cullAt, `${cullAt}/${collectAt}`);
check('çizim döngüden sonra', drawAt > collectAt);
const fxStart = renderSrc.indexOf('function drawFx(ctx, fx)');
const fxEnd = renderSrc.indexOf("fx.type === 'heal'", fxStart);
const fxBody = fxStart >= 0 && fxEnd > fxStart ? renderSrc.slice(fxStart, fxEnd) : '';
check('drawFx mermi dalı taşımaz', fxBody.length > 10
  && !fxBody.includes("fx.type === 'arrow'") && !fxBody.includes("fx.type === 'orb'"), fxBody.slice(-120));
check('eski ok geometrisi drawFxte yok', !fxBody.includes('Math.atan2(y2') && !fxBody.includes('*) 26'));

console.log(failed ? `PROJECTILE_FX_FAIL (${failed})` : `PROJECTILE_FX_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
