/**
 * Katmanlı ekipmanın pişmiş modele alınması (PLAN-VISUAL adım 4).
 *
 * Kapı şunları doğrular:
 *  1. Donanım katmanı (omuzluk, sınıf başlığı, miğfer, kolye, yüzük) sprite'a pişer.
 *  2. Pelerin ve silah canlı kalır; karede yalnız `liveOver` çalışır.
 *  3. Kask/kolye/yüzük değişince anahtar değişir (yanlış kare gösterilmez).
 *  4. Kutu omuzluk/şapka/hale taşmalarını kapsar.
 *
 * Çalıştırma: node dev/verify-human-gear-model.mjs
 */
import { readFileSync } from 'node:fs';
import { modelCache } from '../js/world/model-bake.js';
import {
  humanPose, humanSprite, humanSpriteBox, humanRig,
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

const makeCtx = () => new Proxy({}, {
  get(target, prop) {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
      return () => ({ addColorStop() {} });
    }
    if (prop === 'measureText') return () => ({ width: 10 });
    if (prop === 'canvas') return null;
    if (prop in target) return target[prop];
    return () => undefined;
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
  x: 60,
  y: 120,
  facing: 1,
  bob: 0,
  stride: 0,
  view: 'side',
  build: 'stout',
  skin: '#efc9a4',
  skinShade: '#c9956d',
  shirt: '#5b3a2e',
  sleeves: '#7c4a35',
  pants: '#2b3a4c',
  boots: '#1d2735',
  hair: '#3b2a1d',
  hairStyle: 'long',
  eye: '#1f2937',
  spriteKey: ['warrior', 'stout', '#7c4a35', 3, '-', '-', '-'],
};
const pose = humanPose(0);

// --- Kutu, ekipman taşmalarını kapsar ------------------------------------
const box = humanSpriteBox(1, {});
check('kutu omuzluk/sivri uç için geniş', box.w >= 36 && box.ox >= 18, JSON.stringify(box));
check('kutu şapka/hale için uzun', box.h >= 67 && box.oy >= 64, JSON.stringify(box));
check('taban çizgisi altta pay bırakır', box.h - box.oy >= 2, JSON.stringify(box));

// --- Donanım pişer, silah/pelerin canlı -----------------------------------
modelCache.clear();
modelCache.beginFrame();
let gearBaked = 0;
let weaponLive = 0;
let capeLive = 0;
const withGear = {
  ...base,
  behind() { capeLive += 1; },
  bakeOver() { gearBaked += 1; },
  liveOver() { weaponLive += 1; },
  over() { throw new Error('pişirme tam kancayı çağırmamalı'); },
};
const sprite = humanSprite(withGear, pose, { w: 0, h: 0, ox: 0, oy: 0 });
check('sprite pişer', !!sprite && modelCache.stats().bakes === 1);
check('donanım katmanı pişer', gearBaked === 1);
check('pelerin ve silah pişmez', capeLive === 0 && weaponLive === 0);

// Kancası bölünmemiş figür (NPC gibi) yine de tam `over` ile pişebilmeli.
modelCache.clear();
modelCache.beginFrame();
let wholeOver = 0;
humanSprite({ ...base, spriteKey: ['npc'], over() { wholeOver += 1; } }, pose, { w: 0, h: 0, ox: 0, oy: 0 });
check('bölünmemiş over da pişer', wholeOver === 1, JSON.stringify(modelCache.stats()));

// --- Anahtar ekipmanı taşır -----------------------------------------------
modelCache.clear();
modelCache.beginFrame();
humanSprite({ ...base, spriteKey: [...base.spriteKey, 'heavy.3.0.#94a3b8', '-', '-'] }, pose, { w: 0, h: 0, ox: 0, oy: 0 });
humanSprite({ ...base, spriteKey: [...base.spriteKey, 'heavy.9.2.#f97316', '-', '-'] }, pose, { w: 0, h: 0, ox: 0, oy: 0 });
check('başka kask ayrı kare', modelCache.stats().bakes === 2, JSON.stringify(modelCache.stats()));
modelCache.beginFrame();
humanSprite({ ...base, spriteKey: [...base.spriteKey, 'heavy.3.0.#94a3b8', '#38bdf8', '-'] }, pose, { w: 0, h: 0, ox: 0, oy: 0 });
check('kolye anahtara girer', modelCache.stats().bakes === 3, JSON.stringify(modelCache.stats()));
modelCache.beginFrame();
humanSprite({ ...base, spriteKey: [...base.spriteKey, 'heavy.3.0.#94a3b8', '#38bdf8', '#fbbf24'] }, pose, { w: 0, h: 0, ox: 0, oy: 0 });
check('yüzük anahtara girer', modelCache.stats().bakes === 4, JSON.stringify(modelCache.stats()));

// --- Bağlantı -------------------------------------------------------------
const renderSrc = read('world/render.js');
const artSrc = read('world/figure-art.js');
check('pişirme yalnız donanım kancasını alır', artSrc.includes('over: o.bakeOver || o.over || null'));
check('sahne yalnız silahı canlı çizer',
  renderSrc.includes("if (full && typeof opts.liveOver === 'function') opts.liveOver(ctx, rig);"));
check('oyuncu anahtarı kask/kolye/yüzük taşır',
  renderSrc.includes('gear.helm ? [gear.helm.armorType') && renderSrc.includes("gear.amulet ? rarityColor(gear.amulet) : '-'"));
const botStart = renderSrc.indexOf('const botOpts = {');
const botEnd = renderSrc.indexOf('function drawPlayer(');
const botOpts = botStart >= 0 && botEnd > botStart ? renderSrc.slice(botStart, botEnd) : '';
check('bot donanımı pişer, silahı canlı', botOpts.includes('bakeOver(c, r) {')
  && botOpts.includes('liveOver(c, r) {') && botOpts.includes('this.bakeOver(c, r);'));
const playerStart = renderSrc.indexOf('const humanOpts = {');
const playerEnd = renderSrc.indexOf('const aim = player.aimAngle', playerStart);
const playerOpts = playerStart >= 0 && playerEnd > playerStart ? renderSrc.slice(playerStart, playerEnd) : '';
check('oyuncuda canlı over yok (tamamı pişti)', !playerOpts.includes('liveOver'));
const overStart = playerOpts.indexOf('over(c, r) {');
check('miğfer pişen katmanda', overStart >= 0 && playerOpts.slice(overStart).includes('drawHelmet'));
check('omuzluk ve kolye pişen katmanda', playerOpts.slice(overStart).includes('gear.amulet')
  && playerOpts.slice(overStart).includes('padSize'));

// --- İskelet çapaları ekipmanla uyumlu ------------------------------------
const rig = humanRig(base);
check('kask baş çapasına oturur', Math.abs(rig.head.y - (base.y - 45.2)) < 1e-9);
check('omuzluk omuz yüksekliğini kullanır', rig.halfWidth > 0 && rig.shoulderY < base.y - 30);

console.log(failed ? `HUMAN_GEAR_FAIL (${failed})` : `HUMAN_GEAR_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
