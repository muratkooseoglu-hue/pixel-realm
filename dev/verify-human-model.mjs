/**
 * İnsan iskeleti + pişmiş figür (PLAN-VISUAL adım 3).
 *
 * Kapı dört şeyi doğrular:
 *  1. İskelet tek kaynak: `humanRig()` ile `drawHuman()` aynı sayıları üretir.
 *  2. Kare ızgarası: savurma 7 kareye oturur, anahtar kare sayısıyla sınırlıdır.
 *  3. Sprite kutusu silueti kırpmaz (dönüşüm izleyen sahte ctx ile sınır ölçümü).
 *  4. Bağlantı: `drawPlayer`/`drawBot` pişmiş gövdeyi çizer, pelerin/miğfer/silah
 *     canlı kalır, bütçe dolunca anlık yol çalışır.
 *
 * Çalıştırma: node dev/verify-human-model.mjs
 */
import { readFileSync } from 'node:fs';
import { modelCache } from '../js/world/model-bake.js';
import {
  HUMAN_FRAMES, drawHuman, humanPose, humanRig, humanSprite, humanSpriteBox,
} from '../js/world/figure-art.js';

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

// --- Sahte 2B yüzey + dönüşüm izleyen ctx --------------------------------
let strokes = 0;
let gradientCalls = 0;

/** Noktayı geçerli matristen geçirir ve sınırlara ekler. */
function makeCtx() {
  const stack = [];
  let m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const hit = (x, y) => {
    const X = m.a * x + m.c * y + m.e;
    const Y = m.b * x + m.d * y + m.f;
    if (Number.isFinite(X) && Number.isFinite(Y)) {
      bounds.minX = Math.min(bounds.minX, X);
      bounds.maxX = Math.max(bounds.maxX, X);
      bounds.minY = Math.min(bounds.minY, Y);
      bounds.maxY = Math.max(bounds.maxY, Y);
    }
  };
  const ring = (x, y, rx, ry) => {
    for (let i = 0; i < 16; i += 1) {
      const ang = (i / 16) * Math.PI * 2;
      hit(x + Math.cos(ang) * rx, y + Math.sin(ang) * ry);
    }
  };
  const ctx = {
    canvas: null,
    bounds,
    save() { stack.push({ ...m }); },
    restore() { if (stack.length) m = stack.pop(); },
    translate(x, y) {
      m = { ...m, e: m.e + m.a * x + m.c * y, f: m.f + m.b * x + m.d * y };
    },
    scale(x, y) {
      m = { ...m, a: m.a * x, b: m.b * x, c: m.c * y, d: m.d * y };
    },
    rotate(rad) {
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
    createLinearGradient() {
      gradientCalls += 1;
      return { addColorStop() {} };
    },
    createRadialGradient() {
      gradientCalls += 1;
      return { addColorStop() {} };
    },
    moveTo(x, y) { hit(x, y); },
    lineTo(x, y) { hit(x, y); },
    quadraticCurveTo(cx, cy, x, y) { hit(cx, cy); hit(x, y); },
    bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { hit(c1x, c1y); hit(c2x, c2y); hit(x, y); },
    arc(x, y, r) { ring(x, y, r, r); },
    ellipse(x, y, rx, ry) { ring(x, y, rx, ry); },
    rect(x, y, w, h) { hit(x, y); hit(x + w, y + h); },
    roundRect(x, y, w, h) { hit(x, y); hit(x + w, y + h); },
    fillRect(x, y, w, h) { hit(x, y); hit(x + w, y + h); },
    strokeRect(x, y, w, h) { hit(x, y); hit(x + w, y + h); },
    beginPath() {},
    closePath() {},
    clip() {},
    fill() {},
    stroke() { strokes += 1; },
    fillText() {},
    measureText: () => ({ width: 10 }),
    setLineDash() {},
    arcTo() {},
  };
  return ctx;
}

const surfaces = [];
globalThis.document = {
  createElement: () => {
    const surface = { width: 0, height: 0, getContext: () => makeCtx() };
    surfaces.push(surface);
    return surface;
  },
};

// --- Kare ızgarası --------------------------------------------------------
check('ızgara 7 kare', HUMAN_FRAMES === 7);
const poseOut = { stride: 0, frame: 0 };
humanPose(1, poseOut);
check('tam savurma son kare', poseOut.frame === 6 && poseOut.stride === 1, JSON.stringify(poseOut));
humanPose(-1, poseOut);
check('ters savurma ilk kare', poseOut.frame === 0 && poseOut.stride === -1, JSON.stringify(poseOut));
humanPose(0, poseOut);
check('dururken orta kare', poseOut.frame === 3 && poseOut.stride === 0, JSON.stringify(poseOut));
humanPose(Number.NaN, poseOut);
check('bozuk girdi duruş karesine düşer', poseOut.frame === 3 && poseOut.stride === 0, JSON.stringify(poseOut));
humanPose(5, poseOut);
const clamped = poseOut.stride;
humanPose(1, poseOut);
check('savurma -1..1 aralığına kırpılır', clamped === 1);
const frames = new Set();
for (let v = -1; v <= 1.0001; v += 0.02) {
  humanPose(v, poseOut);
  frames.add(poseOut.frame);
}
check('ızgara tüm kareleri üretir', frames.size === HUMAN_FRAMES, [...frames].join(','));

// --- İskelet tek kaynak ---------------------------------------------------
const look = {
  x: 100,
  y: 200,
  facing: 1,
  bob: 0,
  stride: 0.5,
  view: 'side',
  build: 'stout',
  skin: '#efc9a4',
  skinShade: '#c9956d',
  shirt: '#31435a',
  pants: '#2b3a4c',
  boots: '#1d2735',
  hair: '#4a3524',
  hairStyle: 'long',
  eye: '#2b3a4c',
};
const numeric = (rig) => JSON.stringify(rig, (key, value) => {
  if (value && typeof value === 'object' && (key === 'arms')) return value;
  return value;
});
const drawn = drawHuman(makeCtx(), { ...look });
const direct = humanRig({ ...look });
check('rig aynı çapaları verir', numeric(drawn) === numeric(direct), `${numeric(drawn)} != ${numeric(direct)}`);
check('el önde, ikinci el arkada', drawn.hand.x > drawn.offHand.x && drawn.offHand.x < direct.x);
check('ayaklar yerde (y)', drawn.feet.length === 2 && drawn.feet.every((f) => f.y === 200), JSON.stringify(drawn.feet));
check('omuz genişliği iskelette', Math.abs(drawn.halfWidth - 9.4) < 1e-9, String(drawn.halfWidth));

// Cübbe/sakal gibi yalnız bazı sınıflarda açılan yollar da çizilebilmeli.
const robeBox = { w: 0, h: 0, ox: 0, oy: 0 };
const robed = { ...look, skirt: '#3b2f6b', skirtTrim: '#a78bfa', beard: true };
const robeCtx = makeCtx();
robeCtx.translate(humanSpriteBox(1, robeBox).ox - 40, robeBox.oy - 60);
const strokesBeforeRobe = strokes;
const robeRig = drawHuman(robeCtx, { ...robed, x: 40, y: 60 });
check('cübbe + sakal yolu çizilir', strokes > strokesBeforeRobe && robeRig.feet.length === 2);
check('cübbe silueti de kutuya sığar', robeCtx.bounds.minX >= 0 && robeCtx.bounds.maxX <= robeBox.w
  && robeCtx.bounds.minY >= 0 && robeCtx.bounds.maxY <= robeBox.h, JSON.stringify(robeCtx.bounds));

const mirrored = humanRig({ ...look, facing: -1 });
check('yön iskeleti aynalar', mirrored.hand.x < mirrored.offHand.x && mirrored.hand.x < mirrored.x);
const slim = humanRig({ ...look, build: 'slim' });
const hero = humanRig({ ...look, build: 'hero' });
check('siluet kuralları: savaşçı geniş, büyücü dar omuz', drawn.halfWidth > hero.halfWidth && slim.halfWidth < hero.halfWidth);
const bobbed = humanRig({ ...look, bob: 2 });
check('nefes gövdeyi kaydırır, ayakları bırakmaz', bobbed.head.y === drawn.head.y + 2 && bobbed.feet[0].y === 200);

// --- Kutu, silueti kırpmıyor ---------------------------------------------
modelCache.clear();
const boxOut = { w: 0, h: 0, ox: 0, oy: 0 };
humanSpriteBox(1, boxOut);
check('kutu 1× mantıksal', boxOut.w === 36 && boxOut.h === 70 && boxOut.ox === 18 && boxOut.oy === 67, JSON.stringify(boxOut));
check('taban çizgisi kutunun içinde', boxOut.oy < boxOut.h);

let clip = null;
let narrow = null;
for (const facing of [1, -1]) {
  for (const build of ['stout', 'hero', 'slim']) {
    for (let frame = 0; frame < HUMAN_FRAMES; frame += 1) {
      humanPose(-1 + (frame / (HUMAN_FRAMES - 1)) * 2, poseOut);
      const ctx = makeCtx();
      // Pişirme yolunun birebir kopyası: tuval kutunun tabanına kaydırılır.
      ctx.translate(boxOut.ox - 40, boxOut.oy - 60);
      drawHuman(ctx, {
        ...look, x: 40, y: 60, facing, build, stride: poseOut.stride, view: 'side',
      });
      const b = ctx.bounds;
      const slack = 0.6;
      const inside = b.minX >= slack && b.maxX <= boxOut.w - slack
        && b.minY >= slack && b.maxY <= boxOut.h - slack;
      if (!inside && !clip) {
        clip = { facing, build, frame, minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: b.maxY };
      }
      const used = (b.maxY - b.minY) / boxOut.h;
      if (used < 0.7 && !narrow) narrow = { build, frame, used: Number(used.toFixed(3)) };
    }
  }
}
check('siluet kutunun içinde (36 varyant)', !clip, JSON.stringify(clip));
check('kutu figüre göre boş değil', !narrow, JSON.stringify(narrow));

// --- Pişirme --------------------------------------------------------------
modelCache.clear();
modelCache.beginFrame();
const spriteOut = { w: 0, h: 0, ox: 0, oy: 0 };
let liveBehind = 0;
let liveOver = 0;
let bakedBody = 0;
let bakedGear = 0;
const playerLike = {
  ...look,
  view: 'side',
  spriteKey: ['warrior', 'stout', '#7c4a35', 3],
  behind() { liveBehind += 1; },
  body(c, r) {
    // Gerçek zırh plakası gibi gövde ortasına çizilir.
    bakedBody += 1;
    c.fillRect(r.x - r.halfWidth, r.y - 30, r.halfWidth * 2, 12);
  },
  // Donanım (omuzluk/kask) pişer; silah canlı kalır.
  bakeOver() { bakedGear += 1; },
  liveOver() { liveOver += 1; },
};
humanPose(0, poseOut);
const strokesBefore = strokes;
const sprite = humanSprite(playerLike, poseOut, spriteOut);
check('gövde sprite olarak pişer', !!sprite && typeof sprite.getContext === 'function');
check('kutu ölçüleri döner', spriteOut.w === boxOut.w && spriteOut.oy === boxOut.oy, JSON.stringify(spriteOut));
check('pişirme gövdeyi çizer', strokes > strokesBefore && modelCache.stats().bakes === 1, JSON.stringify(modelCache.stats()));
check('body kancası pişmeye dâhil', bakedBody === 1);
check('donanım kancası da pişer', bakedGear === 1);
check('pelerin/silah pişmez (canlı)', liveBehind === 0 && liveOver === 0);
const afterBake = strokes;
humanSprite(playerLike, poseOut, spriteOut);
check('ikinci çağrı isabet', strokes === afterBake && modelCache.stats().hits === 1, JSON.stringify(modelCache.stats()));

modelCache.beginFrame();
humanSprite({ ...playerLike, facing: -1 }, poseOut, spriteOut);
check('yön anahtara girmez (aynalanır)', modelCache.stats().bakes === 1, JSON.stringify(modelCache.stats()));
modelCache.beginFrame();
humanSprite({ ...playerLike, x: 900, y: 40 }, poseOut, spriteOut);
check('konum anahtara girmez', modelCache.stats().bakes === 1, JSON.stringify(modelCache.stats()));
modelCache.beginFrame();
humanPose(1, poseOut);
humanSprite(playerLike, poseOut, spriteOut);
check('farklı kare ayrı anahtar', modelCache.stats().bakes === 2, JSON.stringify(modelCache.stats()));
modelCache.beginFrame();
humanPose(0, poseOut);
humanSprite({ ...playerLike, spriteKey: [...playerLike.spriteKey, 7] }, poseOut, spriteOut);
check('ekipman değişince yeni anahtar', modelCache.stats().bakes === 3, JSON.stringify(modelCache.stats()));

// Kare bütçesi: 3 farklı varyant → üçüncü ertelenir.
modelCache.clear();
modelCache.beginFrame();
humanSprite({ ...playerLike, spriteKey: ['a'] }, poseOut, spriteOut);
humanSprite({ ...playerLike, spriteKey: ['b'] }, poseOut, spriteOut);
const deferred = humanSprite({ ...playerLike, spriteKey: ['c'] }, poseOut, spriteOut);
check('kare bütçesi dolunca null döner', deferred === null && modelCache.stats().deferred === 1, JSON.stringify(modelCache.stats()));
modelCache.beginFrame();
check('sonraki karede pişer', !!humanSprite({ ...playerLike, spriteKey: ['c'] }, poseOut, spriteOut));
check('insan tavanı 96', modelCache.stats().limits.human === 96, JSON.stringify(modelCache.stats().limits));

// --- Bağlantı -------------------------------------------------------------
const renderSrc = read('world/render.js');
const artSrc = read('world/figure-art.js');
check('render iskelet yardımcılarını içe aktarır',
  renderSrc.includes('drawHuman, humanDetail, humanPose, humanRig, humanSprite, rgba, tone,'));
check('yardımcı önce sprite dener', renderSrc.includes('const sprite = opts.bump ? null : humanSprite(opts, pose, humanSpriteOut);'));
check('bütçe dolunca anlık yola düşer', renderSrc.includes('if (!sprite) return drawHuman(ctx, opts);'));
check('pelerin canlı kalır', renderSrc.includes("if (full && typeof opts.behind === 'function') opts.behind(ctx, rig);"));
check('silah canlı katman olarak çizilir', renderSrc.includes("if (full && typeof opts.liveOver === 'function') opts.liveOver(ctx, rig);"));
check('yön aynalanır (anahtar yarıya iner)', renderSrc.includes('ctx.scale(-1, 1);')
  && renderSrc.includes('-(dx + humanSpriteOut.w)'));
check('oyuncu pişmiş yolu kullanır', renderSrc.includes('const rig = drawHumanOrSprite(ctx, humanOpts, pose);'));
check('bot pişmiş yolu kullanır', renderSrc.includes('drawHumanOrSprite(ctx, botOpts, pose);'));
check('atılma sarsıntısı anahtar üretmez', renderSrc.includes('bump: player.bumpTimer > 0')
  && renderSrc.includes('opts.bump ? null : humanSprite'));
check('nefes tek translate', renderSrc.includes('ctx.translate(0, breathe);')
  && renderSrc.includes('const bob = 0;'));
check('pişirme kutusu her karede ayrılmaz', renderSrc.includes('const humanSpriteOut = { w: 0, h: 0, ox: 0, oy: 0 };'));
check('anahtar sınıf/ekipman taşır', renderSrc.includes('spriteKey: [') && renderSrc.includes('armorTier, armorUpgrade'));
check('figür dosyası tek kaynak iskelet', artSrc.includes('export function humanRig(')
  && artSrc.includes('const rig = humanRig(o);'));
check('anlık çizim yolu korunur', artSrc.includes('export function drawHuman('));
check('pişirme 1× (dpr yok)', !artSrc.includes('devicePixelRatio'));

// Sıcak yol: sprite çizimi gradyan/yol kurmaz.
const helperStart = renderSrc.indexOf('function drawHumanOrSprite(');
const helperEnd = renderSrc.indexOf('function drawBot(');
const helperBody = helperStart >= 0 && helperEnd > helperStart ? renderSrc.slice(helperStart, helperEnd) : '';
check('yardımcı ayrıştırıldı', helperBody.length > 200);
check('sıcak yolda gradyan yok', !helperBody.includes('createLinearGradient') && !helperBody.includes('createRadialGradient'));
check('sıcak yolda yol kurulmaz', !helperBody.includes('beginPath'));

console.log(failed ? `HUMAN_MODEL_FAIL (${failed})` : `HUMAN_MODEL_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
