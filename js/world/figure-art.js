/**
 * Figür çekirdeği — oyuncu, NPC ve botların ortak iskeleti.
 *
 * "Çöp adam" görünümünü bitirmek için: uzuvlar konik ve silindirik ışıklı,
 * gövde kumaş kıvrımlı, kafa çene hattı/kulak/saç siluetiyle çizilir.
 * Tüm ölçüler ayak hizası (0, 0) referanslıdır; yukarı doğru negatiftir.
 *
 * Renkler her zaman tek bir taban tondan türetilir (tone/mix/rgba), böylece
 * zırh, kumaş ve deri aynı ışık yönünü paylaşır.
 *
 * R82 (PLAN-VISUAL adım 3): iskelet geometrisi `humanRig()` içinde toplandı ve
 * figür `humanSprite()` ile bir kez pişirilebilir hâle geldi. Kancalar
 * (`behind` pelerin/sadak, `over` miğfer/silah) canlı kalır; gövde ve zırh
 * plakası pişer. Böylece karede yalnız `drawImage` + birkaç canlı katman var.
 */

import { getModelSprite, modelKey } from './model-bake.js';
import { setting } from '../systems/settings.js';

function splitHex(hex) {
  let v = typeof hex === 'string' ? hex.trim() : '#ffffff';
  if (v[0] === '#') v = v.slice(1);
  if (v.length === 3) v = v.split('').map((c) => c + c).join('');
  const n = parseInt(v, 16);
  if (!Number.isFinite(n) || v.length !== 6) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const clampByte = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
const hexOf = (r, g, b) => `#${clampByte(r).toString(16).padStart(2, '0')}${clampByte(g).toString(16).padStart(2, '0')}${clampByte(b).toString(16).padStart(2, '0')}`;

/** Taban rengi çarparak açar (k > 1) veya koyulaştırır (k < 1). */
export function tone(hex, k) {
  const [r, g, b] = splitHex(hex);
  return hexOf(r * k, g * k, b * k);
}

/** İki rengi karıştırır (t: 0 → a, 1 → b). */
export function mix(a, b, t) {
  const A = splitHex(a);
  const B = splitHex(b);
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return hexOf(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
}

/** #rrggbb → rgba() dizesi. */
export function rgba(hex, alpha) {
  const [r, g, b] = splitHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Yuvarlatılmış dikdörtgen (kendi yolunu kurar). */
export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

/**
 * Konik uzuv yolu: iki yarıçaplı, iki ucu yuvarlak bir kapsül.
 * Kalın uç omuz/kalça, ince uç bilek/ayak bileği olur.
 */
export function limbPath(ctx, ax, ay, bx, by, wa, wb) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 0.0001;
  const th = Math.atan2(dy, dx);
  const nx = Math.cos(th + Math.PI / 2);
  const ny = Math.sin(th + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(ax + nx * wa, ay + ny * wa);
  ctx.lineTo(bx + nx * wb, by + ny * wb);
  ctx.arc(bx, by, wb, th + Math.PI / 2, th - Math.PI / 2, true);
  ctx.lineTo(ax - nx * wa, ay - ny * wa);
  ctx.arc(ax, ay, wa, th - Math.PI / 2, th + Math.PI / 2, true);
  ctx.closePath();
}

/**
 * Konik uzuv: eksene dik gradyanla silindir hissi, isteğe bağlı kontur.
 * `opts.light` / `opts.dark` ışık şiddetini, `opts.edge` konturu ayarlar.
 */
export function limb(ctx, ax, ay, bx, by, wa, wb, color, opts = {}) {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 0.0001;
  const nx = -dy / len;
  const ny = dx / len;
  const w = Math.max(wa, wb);
  const grad = ctx.createLinearGradient(mx + nx * w, my + ny * w, mx - nx * w, my - ny * w);
  grad.addColorStop(0, tone(color, opts.light ?? 1.32));
  grad.addColorStop(0.44, color);
  grad.addColorStop(1, tone(color, opts.dark ?? 0.58));
  limbPath(ctx, ax, ay, bx, by, wa, wb);
  ctx.fillStyle = grad;
  ctx.fill();
  if (opts.edge !== false) {
    ctx.strokeStyle = opts.edgeColor || rgba('#050b12', 0.45);
    ctx.lineWidth = opts.edgeWidth ?? 0.85;
    ctx.stroke();
  }
}

/** Kafa silueti: şakak, elmacık ve çene hattı olan yumurta biçimi. */
function headPath(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.moveTo(x - rx, y - ry * 0.1);
  ctx.quadraticCurveTo(x - rx * 1.03, y - ry * 1.04, x, y - ry * 1.05);
  ctx.quadraticCurveTo(x + rx * 1.03, y - ry * 1.04, x + rx, y - ry * 0.1);
  ctx.quadraticCurveTo(x + rx * 0.92, y + ry * 0.58, x + rx * 0.36, y + ry * 0.92);
  ctx.quadraticCurveTo(x, y + ry * 1.04, x - rx * 0.36, y + ry * 0.92);
  ctx.quadraticCurveTo(x - rx * 0.92, y + ry * 0.58, x - rx, y - ry * 0.1);
  ctx.closePath();
}

/** Saç: arka tutam, tepe ve stil ayrıntıları. */
function hairBack(ctx, o) {
  const { x, y, rx, ry, facing, hair } = o;
  if (o.hairStyle !== 'long') return;
  ctx.fillStyle = tone(hair, 0.82);
  ctx.beginPath();
  ctx.moveTo(x - rx * 1.04, y - ry * 0.3);
  ctx.quadraticCurveTo(x - rx * 1.5, y + ry * 0.9, x - rx * 1.16, y + ry * 1.9);
  ctx.quadraticCurveTo(x - rx * 0.4, y + ry * 2.2, x + facing * rx * 0.1, y + ry * 1.8);
  ctx.quadraticCurveTo(x + rx * 0.9, y + ry * 1.6, x + rx * 1.04, y - ry * 0.3);
  ctx.quadraticCurveTo(x, y - ry * 1.2, x - rx * 1.04, y - ry * 0.3);
  ctx.closePath();
  ctx.fill();
}

function hairCap(ctx, o) {
  const { x, y, rx, ry, facing, hair, hairStyle } = o;
  if (hairStyle === 'bald') return;
  ctx.fillStyle = hair;
  ctx.beginPath();
  if (hairStyle === 'mohawk') {
    ctx.moveTo(x - rx * 0.95, y - ry * 0.35);
    ctx.quadraticCurveTo(x - rx * 0.7, y - ry * 1.3, x - rx * 0.16, y - ry * 1.66);
    ctx.quadraticCurveTo(x + rx * 0.5, y - ry * 1.5, x + rx * 0.95, y - ry * 0.35);
    ctx.quadraticCurveTo(x, y - ry * 0.7, x - rx * 0.95, y - ry * 0.35);
  } else {
    ctx.moveTo(x - rx * 1.03, y - ry * 0.18);
    ctx.quadraticCurveTo(x - rx * 1.06, y - ry * 1.18, x, y - ry * 1.16);
    ctx.quadraticCurveTo(x + rx * 1.06, y - ry * 1.18, x + rx * 1.02, y - ry * 0.18);
    if (hairStyle === 'bun') {
      ctx.quadraticCurveTo(x + rx * 0.5, y - ry * 0.62, x - rx * 0.2, y - ry * 0.5);
      ctx.quadraticCurveTo(x - rx * 0.72, y - ry * 0.55, x - rx * 1.03, y - ry * 0.18);
    } else {
      ctx.quadraticCurveTo(x + facing * rx * 0.6, y - ry * 0.46, x + facing * rx * 0.18, y - ry * 0.5);
      ctx.quadraticCurveTo(x - rx * 0.66, y - ry * 0.5, x - rx * 1.03, y - ry * 0.18);
    }
  }
  ctx.closePath();
  ctx.fill();
  if (hairStyle === 'bun') {
    ctx.beginPath();
    ctx.arc(x - facing * rx * 0.72, y - ry * 1.16, rx * 0.44, 0, Math.PI * 2);
    ctx.fill();
  }
  // Saç parlaması: düz kütle yerine ışık alan tutam.
  ctx.strokeStyle = rgba('#ffffff', 0.22);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + facing * rx * 0.1, y - ry * 0.32, rx * 0.82, Math.PI * 1.14, Math.PI * 1.76);
  ctx.stroke();
}

function headFigure(ctx, o) {
  const { x, y, rx, ry, facing, view, skin, skinShade, hair, eye } = o;

  // Kulaklar başın arkasında kalır.
  ctx.fillStyle = tone(skinShade, 1.02);
  ctx.beginPath();
  if (view === 'front') {
    ctx.ellipse(x - rx * 0.98, y + ry * 0.06, rx * 0.22, 2.1, -0.12, 0, Math.PI * 2);
    ctx.ellipse(x + rx * 0.98, y + ry * 0.06, rx * 0.22, 2.1, 0.12, 0, Math.PI * 2);
  } else {
    ctx.ellipse(x - facing * rx * 0.94, y + ry * 0.06, rx * 0.22, 2.2, -facing * 0.16, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.save();
  headPath(ctx, x, y, rx, ry);
  ctx.clip();

  const face = ctx.createLinearGradient(x - rx, y - ry, x + rx * 0.6, y + ry * 0.8);
  face.addColorStop(0, tone(skin, 0.92));
  face.addColorStop(0.4, skin);
  face.addColorStop(1, tone(skin, 1.04));
  ctx.fillStyle = face;
  ctx.fillRect(x - rx * 1.6, y - ry * 1.6, rx * 3.2, ry * 3.2);

  // Yanak gölgesi: kafa hacim kazanır.
  ctx.fillStyle = rgba(skinShade, 0.5);
  ctx.beginPath();
  ctx.ellipse(x - facing * rx * 0.52, y + ry * 0.12, rx * 0.64, ry * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Alın ışığı.
  ctx.fillStyle = rgba('#ffffff', 0.15);
  ctx.beginPath();
  ctx.ellipse(x + facing * rx * 0.34, y - ry * 0.52, rx * 0.4, ry * 0.24, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // Burun gölgesi + ucu.
  ctx.strokeStyle = rgba(skinShade, 0.8);
  ctx.lineWidth = Math.max(0.7, rx * 0.14);
  ctx.beginPath();
  ctx.moveTo(x + facing * rx * 0.3, y - ry * 0.14);
  ctx.lineTo(x + facing * rx * 0.52, y + ry * 0.18);
  ctx.stroke();
  // Ağız.
  ctx.strokeStyle = rgba('#6b3b34', 0.62);
  ctx.lineWidth = Math.max(0.7, rx * 0.14);
  ctx.beginPath();
  ctx.moveTo(x + facing * rx * 0.12, y + ry * 0.5);
  ctx.lineTo(x + facing * rx * 0.48, y + ry * 0.46);
  ctx.stroke();

  // Gözler: beyaz, iris, ışık beneği.
  const ey = y - ry * 0.14;
  const eyes = view === 'front'
    ? [x - rx * 0.42, x + rx * 0.42]
    : [x + facing * rx * 0.38];
  for (const ex of eyes) {
    ctx.fillStyle = rgba('#f8fafc', 0.95);
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx * 0.29, rx * 0.33, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = eye;
    ctx.beginPath();
    ctx.ellipse(ex + rx * 0.05, ey + 0.2, rx * 0.15, rx * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.92);
    ctx.fillRect(ex - rx * 0.04, ey - rx * 0.16, Math.max(0.6, rx * 0.11), Math.max(0.6, rx * 0.11));
  }
  // Kaş: ifade verir, gözü çerçeveler.
  ctx.strokeStyle = rgba(tone(hair, 0.9), 0.85);
  ctx.lineWidth = Math.max(0.8, rx * 0.15);
  ctx.beginPath();
  if (view === 'front') {
    ctx.moveTo(x - rx * 0.62, ey - ry * 0.28);
    ctx.lineTo(x - rx * 0.24, ey - ry * 0.34);
    ctx.moveTo(x + rx * 0.24, ey - ry * 0.34);
    ctx.lineTo(x + rx * 0.62, ey - ry * 0.28);
  } else {
    ctx.moveTo(x + facing * rx * 0.1, ey - ry * 0.26);
    ctx.lineTo(x + facing * rx * 0.6, ey - ry * 0.32);
  }
  ctx.stroke();
  ctx.restore();

  // Dış hat: yüz zeminden ayrışır ama sert durmaz.
  ctx.strokeStyle = rgba('#141b26', 0.45);
  ctx.lineWidth = 0.9;
  headPath(ctx, x, y, rx, ry);
  ctx.stroke();

  if (o.beard) {
    ctx.fillStyle = tone(hair, 0.94);
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.8, y + ry * 0.16);
    ctx.quadraticCurveTo(x - rx * 0.72, y + ry * 1.16, x, y + ry * 1.24);
    ctx.quadraticCurveTo(x + rx * 0.72, y + ry * 1.16, x + rx * 0.8, y + ry * 0.16);
    ctx.quadraticCurveTo(x + facing * rx * 0.3, y + ry * 0.5, x - rx * 0.8, y + ry * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#1b1208', 0.35);
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

/**
 * İskelet geometrisi — tek kaynak. Çizim yapmaz, yalnız sayı üretir.
 *
 * Ayaklar (x, y) noktasında durur; yukarı negatiftir. Pişirme kutusu, canlı
 * kancalar (`behind`/`over`) ve anlık çizim aynı çapaları kullanır, böylece
 * model ile ekipman birbirinden kaymaz.
 */
export function humanRig(o = {}) {
  const s = o.scale ?? 1;
  const x = o.x ?? 0;
  const y = o.y ?? 0;
  const facing = o.facing ?? 1;
  const bob = o.bob ?? 0;
  const stride = o.stride ?? 0;
  const build = o.build ?? 'hero';
  const hipHalf = (build === 'stout' ? 5.6 : build === 'slim' ? 4.6 : 5.1) * s;
  const shHalf = (build === 'stout' ? 9.4 : build === 'slim' ? 7.9 : 8.5) * s;
  const hipY = y - 21.2 * s + bob;
  const waistY = y - 27 * s + bob;
  const shoulderY = y - 36.2 * s + bob;
  const headY = y - 45.2 * s + bob;
  const headRx = (o.headRx ?? 6.1) * s;
  const headRy = (o.headRy ?? 6.9) * s;
  const kneeY = y - 11.8 * s + bob * 0.3;
  const ankleY = y - 2.6 * s;
  const legSwing = stride * 3 * s;
  const armSwing = stride * 1.7 * s;

  /** Omuz → dirsek → el; `side` +1 öne bakan kol, -1 arka kol. */
  const makeArm = (side) => {
    const sx = x + side * shHalf * 0.94;
    const sy = shoulderY + 2.1 * s;
    const ex = x + side * (shHalf + 0.9 * s);
    const ey = sy + 8.4 * s + armSwing * 0.5;
    const hx = x + side * (shHalf + 1.3 * s);
    const hy = ey + 6.9 * s + armSwing;
    return { sx, sy, ex, ey, hx, hy };
  };

  const feet = [];
  for (const side of [-1, 1]) {
    const hipX = x + side * hipHalf * 0.8;
    const ankleX = hipX + legSwing * side;
    const bw = 6.4 * s;
    const bx0 = ankleX - bw / 2 + facing * 0.7 * s;
    feet.push({ x: bx0 + bw / 2, y });
  }

  const front = makeArm(facing);
  const back = makeArm(-facing);
  return {
    s, x, y, facing, bob, stride, build,
    hipHalf, shHalf, hipY, waistY, shoulderY, headY, headRx, headRy,
    kneeY, ankleY, legSwing, armSwing,
    head: { x, y: headY, rx: headRx, ry: headRy },
    chest: { x, y: shoulderY + 7.4 * s },
    waist: { x, y: waistY },
    hip: { x, y: hipY },
    hand: { x: front.hx, y: front.hy },
    offHand: { x: back.hx, y: back.hy },
    arms: { front, back },
    halfWidth: shHalf,
    feet,
  };
}

/**
 * Tam figür. Ayaklar (x, y) noktasında durur.
 *
 * Geri dönen `rig`: `head`, `hand` (ön el), `offHand`, `chest`, `waist`,
 * `hip`, `feet`, `halfWidth` — ekipman ve aksesuarlar bu çapalara oturur.
 *
 * Kancalar: `behind(ctx, rig)` (pelerin), `body(ctx, rig)` (zırh/önlük/kemer),
 * `over(ctx, rig)` (miğfer, kalkan, alet).
 */
export function drawHuman(ctx, o) {
  const rig = humanRig(o);
  const { s, x, y, facing, view, stride } = rig;
  const skin = o.skin ?? '#efc9a4';
  const skinShade = o.skinShade ?? '#c9956d';
  const shirt = o.shirt ?? '#31435a';
  const sleeve = o.sleeve ?? tone(shirt, 0.92);
  const pants = o.pants ?? '#2b3a4c';
  const boots = o.boots ?? '#1d2735';
  const glove = o.glove || null;
  const hair = o.hair ?? '#4a3524';
  const eye = o.eye ?? '#2b3a4c';
  // Ölçüler tek kaynaktan (humanRig) gelir; burada yalnız çizim var.
  const {
    hipHalf, shHalf, hipY, waistY, shoulderY, headY, headRx, headRy,
    kneeY, ankleY, legSwing,
  } = rig;

  if (typeof o.behind === 'function') o.behind(ctx, rig);

  /** Tek kol: omuz → dirsek → el, dirsek kırılmasıyla. */
  const arm = (side) => {
    const { sx, sy, ex, ey, hx, hy } = side === facing ? rig.arms.front : rig.arms.back;
    limb(ctx, sx, sy, ex, ey, 3.2 * s, 2.6 * s, sleeve, { light: 1.24, dark: 0.66 });
    limb(ctx, ex, ey, hx, hy, 2.55 * s, 2.05 * s, glove || tone(sleeve, 0.96));
    // Omuz kapağı: kol gövdeye yapışmaz.
    ctx.fillStyle = tone(shirt, 1.06);
    ctx.beginPath();
    ctx.ellipse(sx, sy - 0.4 * s, 2.9 * s, 2.5 * s, side * 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Bilek gölgesi + el / eldiven.
    ctx.strokeStyle = rgba('#050b12', 0.4);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(hx - 1.1 * s, hy - 1.6 * s);
    ctx.lineTo(hx + 1.1 * s, hy - 1.8 * s);
    ctx.stroke();
    ctx.fillStyle = glove || skin;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 0.8 * s, 1.6 * s, 1.85 * s, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#0b1220', 0.35);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    return { x: hx, y: hy };
  };

  // Arka kol gövdenin gerisinde kalır; ön kol gövdeden sonra çizilir.
  arm(-facing);

  // Bacaklar: kalça → diz → ayak bileği, ayrı kemikler.
  for (const side of [-1, 1]) {
    const hipX = x + side * hipHalf * 0.8;
    const kneeX = hipX + legSwing * side * 0.5;
    const ankleX = hipX + legSwing * side;
    limb(ctx, hipX, hipY + 1.4 * s, kneeX, kneeY, 3.5 * s, 2.9 * s, pants, { light: 1.3, dark: 0.6 });
    limb(ctx, kneeX, kneeY + 0.5 * s, ankleX, ankleY, 2.9 * s, 2.15 * s, tone(pants, 0.94), { light: 1.26, dark: 0.58 });
    // Diz kırışığı.
    ctx.strokeStyle = rgba('#0b1220', 0.28);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(kneeX - 1.7 * s, kneeY - 1.1 * s);
    ctx.quadraticCurveTo(kneeX, kneeY - 0.3 * s, kneeX + 1.7 * s, kneeY - 1.1 * s);
    ctx.stroke();

    // Bot: konç, gövde, taban ve burun ışığı.
    const bw = 6.4 * s;
    const bh = 4.2 * s;
    const bx0 = ankleX - bw / 2 + facing * 0.7 * s;
    limb(ctx, ankleX, ankleY + 1.2 * s, ankleX + facing * 0.5 * s, y - bh + 0.8 * s, 2.3 * s, 2.7 * s, tone(boots, 1.12), { light: 1.2, dark: 0.62 });
    ctx.fillStyle = boots;
    rr(ctx, bx0, y - bh, bw, bh, 2 * s);
    ctx.fill();
    ctx.fillStyle = tone(boots, 0.5);
    ctx.fillRect(bx0 + 0.5 * s, y - 1.1 * s, bw - 1 * s, 1.1 * s);
    ctx.fillStyle = rgba('#ffffff', 0.2);
    rr(ctx, bx0 + 0.9 * s, y - bh + 0.6 * s, bw * 0.55, 1.2 * s, 0.6 * s);
    ctx.fill();
    ctx.strokeStyle = rgba('#050b12', 0.45);
    ctx.lineWidth = 0.7;
    rr(ctx, bx0, y - bh, bw, bh, 2 * s);
    ctx.stroke();
    if (o.bootTrim) {
      ctx.fillStyle = o.bootTrim;
      ctx.fillRect(bx0 + 0.8 * s, y - bh + 0.1 * s, bw - 1.6 * s, 1.1 * s);
    }
  }

  // Etek / cübbe: belden aşağı sarkan kumaş; bacakları örter, yürürken salınır.
  if (o.skirt) {
    const sway = stride * 2.6 * s;
    const hem = y - 6.4 * s;
    const flare = hipHalf * 1.72;
    const grad = ctx.createLinearGradient(x - flare, waistY, x + flare, hem);
    grad.addColorStop(0, tone(o.skirt, 1.14));
    grad.addColorStop(0.5, o.skirt);
    grad.addColorStop(1, tone(o.skirt, 0.48));
    const skirtPath = () => {
      ctx.beginPath();
      ctx.moveTo(x - hipHalf * 1.04, waistY + 0.4 * s);
      ctx.quadraticCurveTo(x - hipHalf * 1.34 - sway * 0.5, y - 15 * s, x - flare - sway, hem);
      ctx.quadraticCurveTo(x, hem + 2.8 * s, x + flare + sway, hem);
      ctx.quadraticCurveTo(x + hipHalf * 1.34 + sway * 0.5, y - 15 * s, x + hipHalf * 1.04, waistY + 0.4 * s);
      ctx.closePath();
    };
    skirtPath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.save();
    skirtPath();
    ctx.clip();
    // Kıvrımlar: etek düz bir blok değil, kumaş kütlesi.
    ctx.strokeStyle = rgba('#050b12', 0.22);
    ctx.lineWidth = 0.85;
    for (const k of [-0.52, -0.06, 0.46]) {
      ctx.beginPath();
      ctx.moveTo(x + hipHalf * k, waistY + 1.6 * s);
      ctx.quadraticCurveTo(x + hipHalf * k * 1.9 + sway * 0.4, y - 16 * s, x + flare * (k + 0.16) + sway, hem - 0.8 * s);
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#ffffff', 0.07);
    ctx.fillRect(x - flare, waistY, flare * 0.7, hem - waistY);
    ctx.restore();
    ctx.strokeStyle = rgba('#050b12', 0.42);
    ctx.lineWidth = 0.85;
    skirtPath();
    ctx.stroke();
    // Etek ucu şeridi: cübbe sınıf rengiyle çerçevelenir.
    if (o.skirtTrim) {
      ctx.strokeStyle = o.skirtTrim;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(x - flare - sway + 0.6 * s, hem - 0.7 * s);
      ctx.quadraticCurveTo(x, hem + 2.1 * s, x + flare + sway - 0.6 * s, hem - 0.7 * s);
      ctx.stroke();
    }
  }

  // Gövde: omuzdan kalçaya daralan kumaş kütlesi.
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(x - shHalf, shoulderY + 1.2 * s);
    ctx.quadraticCurveTo(x - shHalf - 0.9 * s, shoulderY + 6.4 * s, x - hipHalf * 1.04, waistY);
    ctx.lineTo(x - hipHalf, hipY - 1.4 * s);
    ctx.quadraticCurveTo(x, hipY + 1.6 * s, x + hipHalf, hipY - 1.4 * s);
    ctx.lineTo(x + hipHalf * 1.04, waistY);
    ctx.quadraticCurveTo(x + shHalf + 0.9 * s, shoulderY + 6.4 * s, x + shHalf, shoulderY + 1.2 * s);
    ctx.quadraticCurveTo(x, shoulderY - 1.4 * s, x - shHalf, shoulderY + 1.2 * s);
    ctx.closePath();
  };
  const shirtGrad = ctx.createLinearGradient(x - shHalf, shoulderY, x + shHalf, hipY);
  shirtGrad.addColorStop(0, tone(shirt, 1.2));
  shirtGrad.addColorStop(0.5, shirt);
  shirtGrad.addColorStop(1, tone(shirt, 0.58));
  torso();
  ctx.fillStyle = shirtGrad;
  ctx.fill();
  ctx.save();
  torso();
  ctx.clip();
  // Gövde gölgesi: arka yarı koyulaşır, göğüs ışığı öne düşer.
  ctx.fillStyle = rgba('#050b12', 0.22);
  ctx.fillRect(x - shHalf - 2, shoulderY - 2, shHalf * 0.9, hipY - shoulderY + 4);
  ctx.fillStyle = rgba('#ffffff', 0.1);
  ctx.beginPath();
  ctx.ellipse(x + shHalf * 0.34, shoulderY + 6 * s, shHalf * 0.42, 5.4 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // Kumaş kıvrımları.
  ctx.strokeStyle = rgba('#050b12', 0.22);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x - shHalf * 0.5, waistY - 2 * s);
  ctx.quadraticCurveTo(x - shHalf * 0.34, waistY + 3 * s, x - hipHalf * 0.62, hipY);
  ctx.moveTo(x + shHalf * 0.42, waistY - 3 * s);
  ctx.quadraticCurveTo(x + shHalf * 0.3, waistY + 2 * s, x + hipHalf * 0.58, hipY - 0.6 * s);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.09);
  ctx.beginPath();
  ctx.moveTo(x + shHalf * 0.1, waistY - 4 * s);
  ctx.lineTo(x + hipHalf * 0.2, hipY - 1 * s);
  ctx.stroke();
  ctx.restore();
  // Etek ucu ve yaklaşık bel çizgisi.
  ctx.strokeStyle = rgba('#050b12', 0.42);
  ctx.lineWidth = 0.85;
  torso();
  ctx.stroke();
  // Yaka: boyun çevresinde koyu bir gölge.
  ctx.fillStyle = rgba('#050b12', 0.38);
  ctx.beginPath();
  ctx.ellipse(x, shoulderY + 1.4 * s, 4.6 * s, 1.9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(shirt, 1);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 4.4 * s, shoulderY + 0.9 * s);
  ctx.quadraticCurveTo(x, shoulderY + 3.4 * s, x + 4.4 * s, shoulderY + 0.9 * s);
  ctx.stroke();

  if (typeof o.body === 'function') o.body(ctx, rig);

  // Ön kol: gövdenin ve zırhın üstünde, el silahı tutar.
  arm(facing);

  // Boyun.
  ctx.fillStyle = skinShade;
  ctx.fillRect(x - 2.3 * s, headY + headRy * 0.5, 4.6 * s, shoulderY - headY - headRy * 0.5 + 1.6 * s);
  ctx.fillStyle = rgba('#050b12', 0.22);
  ctx.fillRect(x - 2.3 * s, shoulderY - 1.2 * s, 4.6 * s, 1.2 * s);

  hairBack(ctx, { x, y: headY, rx: headRx, ry: headRy, facing, hair, hairStyle: o.hairStyle });
  headFigure(ctx, {
    x, y: headY, rx: headRx, ry: headRy, facing, view, skin, skinShade, hair, eye, beard: !!o.beard,
  });
  hairCap(ctx, { x, y: headY, rx: headRx, ry: headRy, facing, hair, hairStyle: o.hairStyle });

  if (typeof o.over === 'function') o.over(ctx, rig);
  return rig;
}

// ---------- Pişmiş insan modeli (PLAN-VISUAL adım 3) ----------

/**
 * Yürüyüş ızgarası: savurma değeri 7 kareye oturur.
 *
 * Kare sayısı bilinçli olarak küçük: her kare ayrı bir sprite anahtarıdır ve
 * insan önbelleği 96 kayıtta tutulur (oyuncu + botlar + paletler). 7 kare
 * 11 rad/s yürüyüşte saniyede ~12 kare eder; piksel-art adımı gibi okunur.
 */
export const HUMAN_FRAMES = 7;
const STRIDE_STEPS = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];

const poseScratch = { stride: 0, frame: 3 };

/** Savurmayı en yakın ızgara karesine oturtur (anahtar sayısı sınırlı kalır). */
export function humanPose(stride, out) {
  const target = out || poseScratch;
  const v = Number.isFinite(stride) ? Math.max(-1, Math.min(1, stride)) : 0;
  let frame = 3;
  let best = Infinity;
  for (let i = 0; i < STRIDE_STEPS.length; i += 1) {
    const d = Math.abs(STRIDE_STEPS[i] - v);
    if (d < best) {
      best = d;
      frame = i;
    }
  }
  target.frame = frame;
  target.stride = STRIDE_STEPS[frame];
  return target;
}

/**
 * Sprite kutusu (mantıksal piksel, 1×).
 *
 * Genişlik: omuzluk/perçin/sivri uç en uzağa taşar (±14 px), kutu ±18 px pay
 * bırakır. Yükseklik: büyücü şapkası -61 px, şifacı halesi -63 px, saç tepesi
 * ~-57 px; kutu -67…+3 aralığını kapsar. Pelerin ve silah **pişmez** (canlı
 * kanca), kutuya sığmak zorunda değiller — kutu onlar için şişirilmedi.
 */
const HUMAN_BOX = { w: 36, h: 70, ox: 18, oy: 67 };

export function humanSpriteBox(scale = 1, out) {
  const target = out || {};
  const k = Number.isFinite(scale) && scale > 0 ? scale : 1;
  target.w = Math.ceil(HUMAN_BOX.w * k);
  target.h = Math.ceil(HUMAN_BOX.h * k);
  target.ox = Math.round(HUMAN_BOX.ox * k);
  target.oy = Math.round(HUMAN_BOX.oy * k);
  return target;
}

/**
 * LOD kararı: figür görüşün merkezine göre nerede?
 *
 * `sprite` → yalnız pişmiş gövde çizilir; pelerin ve silah gibi canlı katmanlar
 * atlanır (görüşün kenarında kırpılan figür için harcanmaz). `full` → hepsi.
 * Eşik **0,95**: kamera yarıçapının %95'i, yani figürün merkezi ekranın en
 * dışına düşmüş demektir. Daha erken kesmek görünür figürlerin silahını
 * kaybettiriyordu; bu yüzden eşik görüş sınırına çekildi.
 */
export function humanDetail(x, y, view) {
  if (!view) return 'full';
  const hw = Math.max(1, Number(view.hw) || 1);
  const hh = Math.max(1, Number(view.hh) || 1);
  const dx = Math.abs(x - (Number(view.x) || 0)) / hw;
  const dy = Math.abs(y - (Number(view.y) || 0)) / hh;
  return dx > 0.95 || dy > 0.95 ? 'sprite' : 'full';
}

const boxScratch = { w: 0, h: 0, ox: 0, oy: 0 };

/**
 * Gövdenin pişmiş sprite'ı (yoksa o kare `null` → çağıran `drawHuman`).
 *
 * `pose` = `humanPose()` çıktısı. `o.spriteKey` görünümü tanımlayan değerleri
 * taşır (sınıf, palet, ekipman basamağı…); kamera/konum/zaman **girmez**.
 * Kancalardan `body` pişer (zırh plakası gövde katmanlarıyla doğru sırada
 * kalır), `behind`/`over` canlı çizilir. Tek kare pişer, yön aynalanır.
 */
export function humanSprite(o, pose, out) {
  // "Basit modeller": pişirme tamamen kapalı, çağıran anlık yolu kullanır.
  if (setting('simpleModels')) return null;
  const box = humanSpriteBox(o.scale ?? 1, boxScratch);
  // Prop taşıyan figürler (NPC tezgâhları) için kutu tek yöne genişletilebilir.
  const pad = o.boxPad;
  if (pad) {
    const left = Math.max(0, Number(pad.left) || 0);
    const right = Math.max(0, Number(pad.right) || 0);
    const top = Math.max(0, Number(pad.top) || 0);
    const bottom = Math.max(0, Number(pad.bottom) || 0);
    box.ox += left;
    box.oy += top;
    box.w += left + right;
    box.h += top + bottom;
  }
  const key = modelKey([
    (o.spriteKey || []).join(':'),
    o.view || 'side',
    `f${pose.frame}`,
  ]);
  const surface = getModelSprite('human', key, box.w, box.h, (ctx) => {
    ctx.save();
    // Hooks closure'ları gerçek `x`/`y` ile çizer: tuvali kaydır, koordinatı
    // değiştirme. Böylece gövde ile zırh aynı yere düşer.
    ctx.translate(box.ox - o.x, box.oy - o.y);
    // Pelerin/silah canlı: pişen kanca yalnız donanım katmanı (`bakeOver`).
    drawHuman(ctx, {
      ...o,
      facing: 1,
      bob: 0,
      stride: pose.stride,
      behind: null,
      over: o.bakeOver || o.over || null,
    });
    ctx.restore();
  });
  if (!surface) return null;
  const target = out || {};
  target.w = box.w;
  target.h = box.h;
  target.ox = box.ox;
  target.oy = box.oy;
  return surface;
}
