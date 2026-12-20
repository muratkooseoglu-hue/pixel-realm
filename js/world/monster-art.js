/**
 * Yaratık ve boss çizimi.
 *
 * Her arketip katmanlı çizilir: gölge tonlu gövde, uzuvlar, zırh/boynuz
 * süsleri, parlayan gözler ve boss'a özel taç. Amaç, uzaktan bakınca bile
 * "sıradan bir leke" değil, kimliği olan bir yaratık görünmesi.
 *
 * R81 (PLAN-VISUAL adım 2): normal yaratık gövdesi artık her karede yeniden
 * kurulmuyor. Gövde, sabit poz karelerinde **bir kez** pişer (`model-bake.js`)
 * ve karede yalnız `drawImage` + küçük nefes kaydırması kalır. Boss'lar
 * (taç, kanat, faz halkası, cast kolları) anlık çizilir: ekranda en çok birkaç
 * tane olurlar ve parçaları sürekli değişir.
 */

import { getModelSprite } from './model-bake.js';
import { setting } from '../systems/settings.js';

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

/** #rrggbb rengini koyulaştırır (factor < 1) veya açar (factor > 1). */
function tint(hex, factor) {
  const value = typeof hex === 'string' ? hex.trim() : '';
  const full = value.startsWith('#')
    ? (value.length === 4 ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}` : value)
    : '#8b9bb0';
  if (full.length !== 7) return '#8b9bb0';
  const n = parseInt(full.slice(1), 16);
  const r = clampByte(((n >> 16) & 255) * factor);
  const g = clampByte(((n >> 8) & 255) * factor);
  const b = clampByte((n & 255) * factor);
  return `rgb(${r}, ${g}, ${b})`;
}

function hexA(hex, alpha) {
  const value = typeof hex === 'string' ? hex.trim() : '';
  const full = value.startsWith('#')
    ? (value.length === 4 ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}` : value)
    : '#8b9bb0';
  if (full.length !== 7) return `rgba(139, 155, 176, ${alpha})`;
  const n = parseInt(full.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function rr(ctx, x, y, w, h, radius) {
  const rad = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** Gövde için dikey gradyan: üstte ışık, altta gölge. */
function bodyGradient(ctx, x, yTop, yBottom, color) {
  const grad = ctx.createLinearGradient(x, yTop, x, yBottom);
  grad.addColorStop(0, tint(color, 1.3));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, tint(color, 0.62));
  return grad;
}

/** Parlayan göz çifti: pahalı blur yerine iki katmanlı hale. */
function eyes(ctx, x, y, spread, size, color, time) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.fillStyle = hexA(color, 0.18 + pulse * 0.14);
  ctx.beginPath();
  ctx.ellipse(x - spread, y, size * 2.4, size * 2.6, 0, 0, Math.PI * 2);
  ctx.ellipse(x + spread, y, size * 2.4, size * 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x - spread, y, size, size * 1.15, 0, 0, Math.PI * 2);
  ctx.ellipse(x + spread, y, size, size * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Boss tacı: alın üstünde üç sivri kristal. */
function crown(ctx, x, y, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = hexA('#050b12', 0.45);
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i += 1) {
    const h = size * (i === 0 ? 1.5 : 1);
    ctx.beginPath();
    ctx.moveTo(x + i * size * 0.8 - size * 0.26, y);
    ctx.lineTo(x + i * size * 0.8, y - h);
    ctx.lineTo(x + i * size * 0.8 + size * 0.26, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Dünya bossu gövdesi: devasa zırhlı titan.
 *
 * Katmanlar: yırtık pelerin, kalın bacaklar, göğüs çekirdeği, dikenli
 * omuzluklar, iki eklemli kollar (yumruklar cast sırasında havaya kalkar),
 * zincirler, boynuzlu miğfer ve yüzen taç. Yürürken gövde ağır ağır salınır.
 */
function drawTitanBody(ctx, monster, time, flash) {
  const { x, y } = monster;
  const r = monster.radius;
  const face = monster.facing || 1;
  const rage = !!monster.enraged;
  const walking = !!monster.walking;
  const body = flash ? '#f1f5f9' : (rage ? '#5c1414' : monster.color || '#4a1418');
  const accent = flash ? '#ffffff' : (rage ? '#ef4444' : monster.accent || '#fbbf24');
  const dark = hexA('#05070b', 0.65);
  const stride = walking ? Math.sin(time * 3.4) : Math.sin(time * 1.1) * 0.35;
  const bob = walking ? Math.abs(Math.sin(time * 3.4)) * r * 0.05 : Math.sin(time * 1.4) * r * 0.02;
  const casting = (monster.castUntil || 0) > time;
  const armLift = casting ? r * 0.9 : 0;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // --- Pelerin / kanat gölgesi ---
  const cape = ctx.createLinearGradient(x, y - r * 3.1, x, y);
  cape.addColorStop(0, hexA(accent, 0.35));
  cape.addColorStop(0.55, hexA(body, 0.55));
  cape.addColorStop(1, 'rgba(3, 5, 9, 0)');
  ctx.fillStyle = cape;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.9, y - r * 2.35 + bob);
  ctx.quadraticCurveTo(x - r * 2.5, y - r * 1.9, x - r * 2.2 + stride * 12, y + r * 0.05);
  for (let i = 0; i < 5; i += 1) {
    const px = x - r * 2.2 + i * r * 0.88 + stride * 12 * (i % 2 ? 1 : -1);
    ctx.lineTo(px, y - r * (i % 2 ? 0.35 : 0.05));
  }
  ctx.quadraticCurveTo(x + r * 2.5, y - r * 1.9, x + r * 0.9, y - r * 2.35 + bob);
  ctx.closePath();
  ctx.fill();

  // --- Bacaklar ---
  for (const side of [-1, 1]) {
    const lift = side * stride * r * 0.12;
    ctx.fillStyle = tint(body, 0.62);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.62, y - r * 1.15);
    ctx.lineTo(x + side * r * 0.78 + lift * 0.4, y - r * 0.42);
    ctx.lineTo(x + side * r * 0.66 + lift, y - r * 0.04);
    ctx.lineTo(x + side * r * 0.24, y - r * 0.04);
    ctx.lineTo(x + side * r * 0.3, y - r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Diz zırhı
    ctx.fillStyle = tint(accent, 0.7);
    ctx.beginPath();
    ctx.ellipse(x + side * r * 0.66 + lift * 0.4, y - r * 0.45, r * 0.2, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pençe ayak
    ctx.fillStyle = tint(body, 0.45);
    ctx.beginPath();
    ctx.ellipse(x + side * r * 0.5 + lift, y - r * 0.02, r * 0.38, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Gövde ---
  const torso = ctx.createLinearGradient(x, y - r * 2.6, x, y - r * 0.6);
  torso.addColorStop(0, tint(body, 1.5));
  torso.addColorStop(0.45, body);
  torso.addColorStop(1, tint(body, 0.55));
  ctx.fillStyle = torso;
  ctx.beginPath();
  ctx.moveTo(x - r * 1.12, y - r * 2.28 + bob);
  ctx.quadraticCurveTo(x - r * 0.78, y - r * 1.1, x - r * 0.6, y - r * 0.78);
  ctx.lineTo(x + r * 0.6, y - r * 0.78);
  ctx.quadraticCurveTo(x + r * 0.78, y - r * 1.1, x + r * 1.12, y - r * 2.28 + bob);
  ctx.quadraticCurveTo(x, y - r * 2.62 + bob, x - r * 1.12, y - r * 2.28 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Kaburga zırh plakaları
  ctx.strokeStyle = hexA(accent, rage ? 0.85 : 0.55);
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const py = y - r * (2.2 - i * 0.34) + bob;
    ctx.beginPath();
    ctx.moveTo(x - r * (0.82 - i * 0.07), py);
    ctx.quadraticCurveTo(x, py + r * 0.16, x + r * (0.82 - i * 0.07), py);
    ctx.stroke();
  }

  // --- Göğüs çekirdeği: kıyamet kalbi ---
  const coreR = r * (0.34 + (rage ? 0.06 : 0));
  const corePulse = 0.75 + 0.25 * Math.sin(time * (rage ? 7 : 3.2));
  const core = ctx.createRadialGradient(x, y - r * 1.62, 0, x, y - r * 1.62, coreR * 3.2);
  core.addColorStop(0, '#fff7ed');
  core.addColorStop(0.22, accent);
  core.addColorStop(0.55, hexA(accent, 0.4));
  core.addColorStop(1, hexA(accent, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y - r * 1.62, coreR * 3.2 * corePulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.arc(x, y - r * 1.62, coreR * 0.42, 0, Math.PI * 2);
  ctx.fill();
  // Çekirdekten yayılan çatlaklar
  ctx.strokeStyle = hexA(accent, 0.8);
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const d = coreR * 2.1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * coreR * 0.5, y - r * 1.62 + Math.sin(a) * coreR * 0.5);
    ctx.lineTo(x + Math.cos(a) * d, y - r * 1.62 + Math.sin(a) * d * 0.8);
    ctx.stroke();
  }

  // --- Omuzluklar ve dikenler ---
  for (const side of [-1, 1]) {
    ctx.fillStyle = tint(body, 1.15);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x + side * r * 1.02, y - r * 2.32 + bob, r * 0.5, r * 0.34, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    for (let k = 0; k < 2; k += 1) {
      const bx = x + side * r * (0.86 + k * 0.26);
      ctx.beginPath();
      ctx.moveTo(bx - r * 0.11, y - r * 2.42 + bob);
      ctx.lineTo(bx + side * r * 0.12, y - r * (3.02 - k * 0.12) + bob);
      ctx.lineTo(bx + r * 0.11, y - r * 2.4 + bob);
      ctx.closePath();
      ctx.fill();
    }
  }

  // --- Kollar: iki eklemli, ağır; cast sırasında yumruklar havaya kalkar ---
  for (const side of [-1, 1]) {
    const sway = Math.sin(time * (walking ? 3.4 : 1.5) + (side > 0 ? Math.PI : 0)) * r * (walking ? 0.14 : 0.05);
    const shoulderX = x + side * r * 1.02;
    const shoulderY = y - r * 2.22 + bob;
    const elbowX = x + side * r * 1.62;
    const elbowY = y - r * (casting ? 2.15 : 1.6) + sway - armLift * 0.4;
    const fistX = x + side * (r * (casting ? 1.5 : 1.78)) + sway * 0.7;
    const fistY = y - r * (casting ? 2.85 : 0.98) + sway + armLift;

    // Üst kol
    ctx.strokeStyle = tint(body, 0.8);
    ctx.lineWidth = r * 0.34;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.stroke();
    ctx.strokeStyle = dark;
    ctx.lineWidth = r * 0.4;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Ön kol
    ctx.strokeStyle = tint(body, 0.92);
    ctx.lineWidth = r * 0.3;
    ctx.beginPath();
    ctx.moveTo(elbowX, elbowY);
    ctx.lineTo(fistX, fistY);
    ctx.stroke();
    // Bileklik
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(elbowX + (fistX - elbowX) * 0.55, elbowY + (fistY - elbowY) * 0.55, r * 0.19, r * 0.12, Math.atan2(fistY - elbowY, fistX - elbowX), 0, Math.PI * 2);
    ctx.fill();
    // Yumruk
    const fistR = r * 0.34;
    const fistGrad = ctx.createRadialGradient(fistX, fistY - fistR * 0.4, 1, fistX, fistY, fistR);
    fistGrad.addColorStop(0, tint(body, 1.55));
    fistGrad.addColorStop(1, tint(body, 0.7));
    ctx.fillStyle = fistGrad;
    ctx.beginPath();
    ctx.arc(fistX, fistY, fistR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Parmak eklemleri / pençeler
    ctx.fillStyle = '#e7e5e4';
    for (let c = -1; c <= 1; c += 1) {
      const a = Math.atan2(fistY - elbowY, fistX - elbowX) + c * 0.42;
      ctx.beginPath();
      ctx.moveTo(fistX + Math.cos(a) * fistR * 0.75, fistY + Math.sin(a) * fistR * 0.75);
      ctx.lineTo(fistX + Math.cos(a) * fistR * 1.55, fistY + Math.sin(a) * fistR * 1.55);
      ctx.lineTo(fistX + Math.cos(a + 0.18) * fistR * 0.85, fistY + Math.sin(a + 0.18) * fistR * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    // Bilekten sarkan zincir
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.lineWidth = 2;
    const chainX = fistX - side * fistR * 0.4;
    for (let k = 0; k < 5; k += 1) {
      const swayX = Math.sin(time * 2 + k * 0.9) * (2 + k);
      ctx.beginPath();
      ctx.ellipse(chainX + swayX, fistY + fistR * 0.5 + k * r * 0.14, 2.2, 3.4, 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // --- Kafa: boynuzlu miğfer ---
  const headY = y - r * 2.72 + bob;
  ctx.fillStyle = tint(body, 0.9);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, headY, r * 0.42, r * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Alt çene ve dişler
  ctx.fillStyle = tint(body, 0.55);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.3, headY + r * 0.16);
  ctx.lineTo(x + r * 0.3, headY + r * 0.16);
  ctx.lineTo(x + r * 0.16, headY + r * 0.38);
  ctx.lineTo(x - r * 0.16, headY + r * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * r * 0.14 - 1.6, headY + r * 0.2);
    ctx.lineTo(x + i * r * 0.14, headY + r * 0.33);
    ctx.lineTo(x + i * r * 0.14 + 1.6, headY + r * 0.2);
    ctx.closePath();
    ctx.fill();
  }
  // Boynuzlar
  ctx.strokeStyle = tint(accent, 0.9);
  ctx.lineWidth = r * 0.09;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.3, headY - r * 0.2);
    ctx.quadraticCurveTo(x + side * r * 0.85, headY - r * 0.55, x + side * r * 0.72, headY - r * 1.0);
    ctx.stroke();
  }
  eyes(ctx, x, headY - r * 0.04, r * 0.15, Math.max(2.2, r * 0.075), rage ? '#ef4444' : '#fde047', time);
  crown(ctx, x, headY - r * 0.42, r * 0.34, accent);

  // --- Öfke alevleri ---
  if (rage) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i += 1) {
      const a = time * 1.8 + i * 0.9;
      const fx = x + Math.cos(a) * r * (1.1 + (i % 3) * 0.25);
      const fy = y - r * (2.4 + (i % 4) * 0.22) + Math.sin(a * 1.3) * 4;
      const size = 3 + (i % 3) * 2 + Math.sin(time * 9 + i) * 1.5;
      ctx.fillStyle = hexA('#ef4444', 0.6);
      ctx.beginPath();
      ctx.arc(fx, fy, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Pişmiş model: sabit poz kareleri.
 *
 * Duruş 2 kare (nefes), hazırlık 2 kare (telegraf süresince gövde yaylanır),
 * hasar 1 kare (beyaz flaş). Kare sayısı bilerek küçük: her kare bir kez pişer
 * ve LRU tavanı (yaratık 64) tek bir sahnedeki tüm arketipler için yeter.
 */
export const MONSTER_POSES = { idle: 2, ready: 2, hurt: 1 };

/** Kare süreleri (saniye). Duruş yavaş, hazırlık hızlı nabız atar. */
const POSE_FRAME = { idle: 0.62, ready: 0.22 };

/**
 * Pişirme anındaki poz zamanı. Aynı arketipin iki karesi bu yüzden farklı
 * durur: gövde salınımı, uzuv açısı ve baş eğimi sinüsün farklı noktalarıdır.
 */
const POSE_TIME = { idle: [0.05, 0.36], ready: [0.02, 0.2], hurt: [0.12] };

/**
 * Hazırlık/hasar karelerinde gövde yaylanır: ayaklar yerde kalır, kütle
 * alçalır. Telegraf artık yalnız yerdeki halkayla değil, duruşla da okunur.
 * Dönüşüm pişirme sırasında uygulanır; karede maliyeti yoktur.
 */
const POSE_SQUASH = {
  idle: [[1, 1], [1, 1]],
  ready: [[1.04, 0.94], [1.08, 0.88]],
  hurt: [[1.05, 0.93]],
};

/**
 * Sprite kutusu (mantıksal piksel, 1×).
 *
 * Yarıçapın katları: gövde en geniş arketipte (kanat/kuyruk) ±2,4r, en yüksek
 * arketipte (taç/asa) 3,3r yukarı taşar. Varsayılan kutu 5,2r × 4,0r; taban
 * çizgisi `oy` ile işaretlenir ve ayak altında 0,45r pay kalır (asa/cübbe
 * uçları kırpılmaz). Hayalet halesi 4,9r'ye çıktığı için o iki arketip daha
 * uzun kutu alır — hale kırpılmaz.
 */
const BOX_DEFAULT = { wK: 5.2, hK: 4.0, oxK: 2.7, oyK: 3.55 };
const BOX_TALL = { wK: 5.2, hK: 4.9, oxK: 2.6, oyK: 4.1 };

/** Kutu hesabı: ayırma yok, `out` yeniden kullanılır (sıcak yol). */
export function monsterSpriteBox(shape, radius, out) {
  const target = out || {};
  const r = Math.max(6, Number(radius) || 12);
  const box = shape === 'wraith' || shape === 'wisp' ? BOX_TALL : BOX_DEFAULT;
  target.w = Math.max(16, Math.ceil(r * box.wK));
  target.h = Math.max(16, Math.ceil(r * box.hK));
  target.ox = Math.round(r * box.oxK);
  target.oy = Math.round(r * box.oyK);
  return target;
}

const poseScratch = { pose: 'idle', frame: 0, flash: false };

/**
 * Kare seçimi. `boss`/`worldBoss` için `pose` "idle" döner ama `monsterSprite`
 * onları hiç pişirmez; çağıran anlık çizim yolunu kullanır.
 */
export function monsterPose(monster, time, out) {
  const target = out || poseScratch;
  target.pose = 'idle';
  target.frame = 0;
  target.flash = false;
  if (!monster) return target;
  if (monster.hitFlash > 0) {
    target.pose = 'hurt';
    target.flash = true;
    return target;
  }
  if (monster.windup) {
    const total = monster.windup.total || 0.9;
    const t = Math.max(0, Math.min(1, (monster.windup.t || 0) / total));
    target.pose = 'ready';
    target.frame = t > 0.55 ? 1 : 0;
    return target;
  }
  if ((monster.castUntil || 0) > time) {
    target.pose = 'ready';
    target.frame = Math.floor(time / POSE_FRAME.ready) % 2;
    return target;
  }
  // Yaratık başına faz: sürü aynı anda nefes almasın.
  const phase = Math.abs((monster.x || 0) * 0.09 + (monster.y || 0) * 0.05);
  target.frame = Math.floor((time + phase) / POSE_FRAME.idle) % 2;
  return target;
}

const spriteBox = { w: 0, h: 0, ox: 0, oy: 0 };
const spritePose = { pose: 'idle', frame: 0, flash: false };

/**
 * Yaratığın pişmiş gövde sprite'ını döner (yoksa o kare `null`).
 *
 * `out` kutu ölçülerini alır (çağıran yeniden kullanır). Boss'lar `null`
 * döndürür: taç, kanat, cast kolu ve öfke alevleri anlık çizilir.
 */
export function monsterSprite(monster, time, out) {
  // "Basit modeller" açıksa pişirme yok: çağıran anlık gövdeyi çizer.
  if (setting('simpleModels')) return null;
  if (!monster || monster.boss || monster.worldBoss) return null;
  const pose = monsterPose(monster, time, spritePose);
  const r = Math.max(6, Number(monster.radius) || 12);
  const box = monsterSpriteBox(monster.shape, r, spriteBox);
  // Anahtar yalnız görsel alanları taşır: kimlik, konum ve can girmez.
  const key = `${monster.shape || '?'}:${monster.color || '-'}:${monster.accent || '-'}`
    + `:${Math.round(r * 2)}:${pose.pose}${pose.frame}${pose.flash ? 'f' : ''}`;
  const surface = getModelSprite('monster', key, box.w, box.h, (ctx) => {
    const proxy = {
      ...monster,
      x: box.ox,
      y: box.oy,
      facing: 1,
      walking: false,
      hitFlash: 0,
    };
    const squash = (POSE_SQUASH[pose.pose] || POSE_SQUASH.idle)[pose.frame] || [1, 1];
    ctx.save();
    // Ayaklar yerde kalsın: ölçek taban çizgisinden uygulanır.
    ctx.translate(box.ox, box.oy);
    ctx.scale(squash[0], squash[1]);
    ctx.translate(-box.ox, -box.oy);
    drawMonsterBody(ctx, proxy, (POSE_TIME[pose.pose] || POSE_TIME.idle)[pose.frame] || 0, pose.flash);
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

/**
 * Gövde (anlık yol). Boss'lar ve pişirme bütçesi dolduğunda buradan çizilir.
 */
export function drawMonsterBody(ctx, monster, time, flash) {
  if (monster.worldBoss) {
    drawTitanBody(ctx, monster, time, flash);
    return;
  }
  const { x, y } = monster;
  const r = monster.radius;
  const face = monster.facing || 1;
  const body = flash ? '#eef4fb' : monster.color;
  const accent = flash ? '#ffffff' : monster.accent;
  const dark = hexA('#050b12', 0.55);
  const shape = monster.shape;
  const boss = !!monster.boss;
  const breathe = Math.sin(time * 2.6 + x * 0.01);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (shape === 'wolf') {
    const bob = Math.sin(time * 6 + x * 0.02) * 0.9;
    // Kuyruk
    ctx.strokeStyle = tint(body, 0.72);
    ctx.lineWidth = r * 0.26;
    ctx.beginPath();
    ctx.moveTo(x - face * r * 0.8, y - r * 0.62);
    ctx.quadraticCurveTo(x - face * r * 1.7, y - r * 0.8 + bob, x - face * r * 2.05, y - r * 1.3 + bob);
    ctx.stroke();
    // Patiler
    ctx.strokeStyle = tint(body, 0.58);
    ctx.lineWidth = Math.max(2.6, r * 0.19);
    [[-0.62, 0.4], [0.56, 0.42], [-0.46, -0.05], [0.66, -0.03]].forEach(([lx, ly], i) => {
      const swing = Math.sin(time * 8 + i * 1.6) * r * 0.07;
      ctx.beginPath();
      ctx.moveTo(x + lx * r, y - r * 0.5 + ly * r * 0.25);
      ctx.lineTo(x + lx * r + swing, y - 1);
      ctx.stroke();
    });
    // Gövde
    ctx.fillStyle = bodyGradient(ctx, x, y - r * 1.25, y - r * 0.1, body);
    ctx.beginPath();
    ctx.ellipse(x - face * r * 0.1, y - r * 0.62, r * 1.18, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Sırt tüyleri
    ctx.fillStyle = tint(accent, 0.9);
    for (let i = 0; i < 4; i += 1) {
      const bx = x - face * r * (0.65 - i * 0.32);
      ctx.beginPath();
      ctx.moveTo(bx - r * 0.18, y - r * 1.06);
      ctx.lineTo(bx, y - r * (1.5 - i * 0.03));
      ctx.lineTo(bx + r * 0.18, y - r * 1.06);
      ctx.closePath();
      ctx.fill();
    }
    // Kafa
    const hx = x + face * r * 1.0;
    const hy = y - r * 0.98 + bob * 0.4;
    ctx.fillStyle = bodyGradient(ctx, hx, hy - r * 0.5, hy + r * 0.4, body);
    ctx.beginPath();
    ctx.ellipse(hx, hy, r * 0.52, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // Burun
    ctx.fillStyle = tint(body, 0.8);
    ctx.beginPath();
    ctx.moveTo(hx + face * r * 0.6, hy + r * 0.02);
    ctx.lineTo(hx + face * r * 0.98, hy + r * 0.2);
    ctx.lineTo(hx + face * r * 0.5, hy + r * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.arc(hx + face * r * 0.94, hy + r * 0.18, 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Kulaklar
    ctx.fillStyle = tint(body, 0.85);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + side * r * 0.16, hy - r * 0.3);
      ctx.lineTo(hx + side * r * 0.34, hy - r * 0.92);
      ctx.lineTo(hx + side * r * 0.54, hy - r * 0.26);
      ctx.closePath();
      ctx.fill();
    }
    // Dişler
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(hx + face * r * 0.66, hy + r * 0.3);
    ctx.lineTo(hx + face * r * 0.74, hy + r * 0.52);
    ctx.lineTo(hx + face * r * 0.82, hy + r * 0.28);
    ctx.closePath();
    ctx.fill();
    eyes(ctx, hx + face * r * 0.24, hy + r * 0.02, r * 0.18, Math.max(1.4, r * 0.09), boss ? '#fde68a' : '#f87171', time);
    if (boss) crown(ctx, hx, hy - r * 0.5, r * 0.38, accent);
  } else if (shape === 'goblin') {
    const bob = Math.sin(time * 5 + x * 0.02) * 0.8;
    // Bacaklar
    ctx.strokeStyle = tint(body, 0.6);
    ctx.lineWidth = Math.max(2.6, r * 0.2);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.3, y - r * 0.5);
      ctx.lineTo(x + side * r * 0.42, y - 1);
      ctx.stroke();
    }
    // Gövde
    ctx.fillStyle = bodyGradient(ctx, x, y - r * 1.35, y - r * 0.3, body);
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.85 + bob, r * 0.78, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Deri peştamal
    ctx.fillStyle = hexA('#6b4a2f', 0.9);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - r * 0.42 + bob);
    ctx.lineTo(x + r * 0.5, y - r * 0.42 + bob);
    ctx.lineTo(x + r * 0.34, y - r * 0.08);
    ctx.lineTo(x - r * 0.34, y - r * 0.08);
    ctx.closePath();
    ctx.fill();
    // Kafa
    const hy = y - r * 1.62 + bob;
    ctx.fillStyle = bodyGradient(ctx, x, hy - r * 0.55, hy + r * 0.5, accent);
    ctx.beginPath();
    ctx.ellipse(x, hy, r * 0.62, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // Sivri kulaklar
    ctx.fillStyle = tint(accent, 0.92);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.5, hy - r * 0.18);
      ctx.lineTo(x + side * r * 1.25, hy - r * 0.5);
      ctx.lineTo(x + side * r * 0.52, hy + r * 0.2);
      ctx.closePath();
      ctx.fill();
    }
    eyes(ctx, x, hy - r * 0.02, r * 0.24, Math.max(1.2, r * 0.08), '#fca5a5', time);
    // Dişlek ağız
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.22, hy + r * 0.28);
    ctx.lineTo(x + r * 0.22, hy + r * 0.28);
    ctx.stroke();
    // Hançer
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath();
    ctx.moveTo(x + r * 0.72, y - r * 0.9 + bob);
    ctx.lineTo(x + r * 1.2, y - r * 1.55 + bob);
    ctx.stroke();
    ctx.fillStyle = '#7c4a2d';
    ctx.fillRect(x + r * 0.62, y - r * 1.02 + bob, r * 0.34, r * 0.16);
    if (boss) crown(ctx, x, hy - r * 0.5, r * 0.34, accent);
  } else if (shape === 'skeleton') {
    const bob = Math.sin(time * 4 + x * 0.02) * 1.1;
    // Bacaklar
    ctx.strokeStyle = tint(body, 0.85);
    ctx.lineWidth = Math.max(2.2, r * 0.15);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.22, y - r * 0.6);
      ctx.lineTo(x + side * r * 0.34, y - 1);
      ctx.stroke();
    }
    // Pelerin
    ctx.fillStyle = hexA('#3f1d1d', 0.55);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.75, y - r * 1.35);
    ctx.lineTo(x - r * 1.05, y - r * 0.15);
    ctx.lineTo(x + r * 0.2, y - r * 0.3);
    ctx.closePath();
    ctx.fill();
    // Omurga ve kaburga
    ctx.strokeStyle = body;
    ctx.lineWidth = Math.max(2, r * 0.13);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.35 + bob);
    ctx.lineTo(x, y - r * 0.55);
    ctx.stroke();
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.42, y - r * 1.22 + i * r * 0.17 + bob);
      ctx.quadraticCurveTo(x, y - r * 1.32 + i * r * 0.17 + bob, x + r * 0.42, y - r * 1.22 + i * r * 0.17 + bob);
      ctx.stroke();
    }
    // Leğen
    ctx.fillStyle = tint(body, 0.9);
    rr(ctx, x - r * 0.3, y - r * 0.62, r * 0.6, r * 0.22, 3);
    ctx.fill();
    // Kafatası
    const hy = y - r * 1.62 + bob;
    ctx.fillStyle = bodyGradient(ctx, x, hy - r * 0.4, hy + r * 0.45, accent);
    ctx.beginPath();
    ctx.ellipse(x, hy, r * 0.44, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tint(body, 0.8);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.26, hy + r * 0.24);
    ctx.lineTo(x + r * 0.26, hy + r * 0.24);
    ctx.lineTo(x + r * 0.16, hy + r * 0.44);
    ctx.lineTo(x - r * 0.16, hy + r * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.16, hy - r * 0.02, r * 0.1, r * 0.12, 0, 0, Math.PI * 2);
    ctx.ellipse(x + r * 0.16, hy - r * 0.02, r * 0.1, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = boss ? '#fde68a' : '#7dd3fc';
    ctx.shadowBlur = 6;
    ctx.fillStyle = boss ? '#fde68a' : '#7dd3fc';
    ctx.beginPath();
    ctx.arc(x - r * 0.16, hy - r * 0.02, r * 0.05, 0, Math.PI * 2);
    ctx.arc(x + r * 0.16, hy - r * 0.02, r * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Kılıç
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(2, r * 0.13);
    ctx.beginPath();
    ctx.moveTo(x + r * 0.62, y - r * 0.55);
    ctx.lineTo(x + r * 0.95, y - r * 1.75);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(x + r * 0.44, y - r * 0.75);
    ctx.lineTo(x + r * 0.78, y - r * 0.68);
    ctx.stroke();
    if (boss) crown(ctx, x, hy - r * 0.42, r * 0.3, accent);
  } else if (shape === 'golem') {
    const sway = Math.sin(time * 2 + x * 0.01) * 1.2;
    // Bacaklar
    ctx.fillStyle = tint(body, 0.55);
    rr(ctx, x - r * 0.62, y - r * 0.62, r * 0.44, r * 0.6, 4);
    ctx.fill();
    rr(ctx, x + r * 0.18, y - r * 0.62, r * 0.44, r * 0.6, 4);
    ctx.fill();
    // Gövde
    const grad = ctx.createLinearGradient(x, y - r * 1.85, x, y - r * 0.4);
    grad.addColorStop(0, tint(body, 1.35));
    grad.addColorStop(0.5, body);
    grad.addColorStop(1, tint(body, 0.55));
    ctx.fillStyle = grad;
    rr(ctx, x - r * 0.8, y - r * 1.78, r * 1.6, r * 1.4, 6);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Kollar (iri bloklar)
    ctx.fillStyle = tint(body, 0.78);
    rr(ctx, x - r * 1.42, y - r * 1.6 + sway * 0.3, r * 0.55, r * 1.15, 5);
    ctx.fill();
    ctx.stroke();
    rr(ctx, x + r * 0.87, y - r * 1.6 - sway * 0.3, r * 0.55, r * 1.15, 5);
    ctx.fill();
    ctx.stroke();
    // Gövde çatlakları (iç ışık)
    ctx.strokeStyle = hexA(accent, 0.85);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - r * 1.62);
    ctx.lineTo(x - r * 0.2, y - r * 1.2);
    ctx.lineTo(x - r * 0.42, y - r * 0.92);
    ctx.moveTo(x + r * 0.35, y - r * 1.65);
    ctx.lineTo(x + r * 0.1, y - r * 1.25);
    ctx.lineTo(x + r * 0.4, y - r * 0.8);
    ctx.stroke();
    // Göğüs çekirdeği
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = boss ? 14 : 9;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x, y - r * 1.08, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Kafa
    ctx.fillStyle = tint(body, 0.92);
    rr(ctx, x - r * 0.4, y - r * 2.18, r * 0.8, r * 0.45, 5);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    eyes(ctx, x, y - r * 1.96, r * 0.16, Math.max(1.4, r * 0.07), boss ? '#fde68a' : accent, time);
    if (boss) crown(ctx, x, y - r * 2.18, r * 0.34, accent);
  } else if (shape === 'guardian') {
    const bob = Math.sin(time * 2.4) * 1.4;
    // Pelerin
    const cape = ctx.createLinearGradient(x, y - r * 2.2, x, y);
    cape.addColorStop(0, hexA(accent, 0.55));
    cape.addColorStop(1, hexA(body, 0.15));
    ctx.fillStyle = cape;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.75, y - r * 1.9 + bob);
    ctx.quadraticCurveTo(x - r * 1.55, y - r * 0.9, x - r * 1.1, y - r * 0.05);
    ctx.quadraticCurveTo(x, y - r * 0.35, x + r * 1.1, y - r * 0.05);
    ctx.quadraticCurveTo(x + r * 1.55, y - r * 0.9, x + r * 0.75, y - r * 1.9 + bob);
    ctx.closePath();
    ctx.fill();
    // Bacaklar
    ctx.fillStyle = tint(body, 0.6);
    rr(ctx, x - r * 0.5, y - r * 0.7, r * 0.36, r * 0.68, 4);
    ctx.fill();
    rr(ctx, x + r * 0.14, y - r * 0.7, r * 0.36, r * 0.68, 4);
    ctx.fill();
    // Gövde zırhı
    ctx.fillStyle = bodyGradient(ctx, x, y - r * 1.9, y - r * 0.6, body);
    rr(ctx, x - r * 0.72, y - r * 1.95 + bob, r * 1.44, r * 1.35, 7);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Göğüs plakası çizgileri
    ctx.strokeStyle = hexA(accent, 0.6);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.55, y - r * 1.78 + i * r * 0.26 + bob);
      ctx.lineTo(x + r * 0.55, y - r * 1.78 + i * r * 0.26 + bob);
      ctx.stroke();
    }
    // Omuzluklar ve dikenler
    for (const side of [-1, 1]) {
      ctx.fillStyle = tint(body, 0.85);
      ctx.beginPath();
      ctx.ellipse(x + side * r * 0.85, y - r * 1.82 + bob, r * 0.36, r * 0.3, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.75, y - r * 1.95 + bob);
      ctx.lineTo(x + side * r * 1.15, y - r * 2.5 + bob);
      ctx.lineTo(x + side * r * 1.02, y - r * 1.86 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Miğfer
    const hy = y - r * 2.22 + bob;
    ctx.fillStyle = tint(body, 0.95);
    ctx.beginPath();
    ctx.ellipse(x, hy, r * 0.42, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(x - r * 0.24, hy - r * 0.06, r * 0.48, r * 0.14);
    eyes(ctx, x, hy, r * 0.14, Math.max(1.3, r * 0.06), boss ? '#fde68a' : '#e9d5ff', time);
    if (boss) crown(ctx, x, hy - r * 0.38, r * 0.3, accent);
    // Çift elli balta
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = Math.max(2.4, r * 0.13);
    ctx.beginPath();
    ctx.moveTo(x + r * 1.15, y - r * 0.2);
    ctx.lineTo(x + r * 1.25, y - r * 2.2);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(x + r * 1.25, y - r * 2.15);
    ctx.lineTo(x + r * 1.75, y - r * 1.95);
    ctx.lineTo(x + r * 1.25, y - r * 1.6);
    ctx.lineTo(x + r * 0.9, y - r * 1.9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (shape === 'wraith' || shape === 'wisp') {
    const ghost = shape === 'wisp';
    const bob = Math.sin(time * 2.4 + x * 0.02) * 2.2;
    const sway = Math.sin(time * 3.1) * r * 0.08;
    // Işık halesi
    const halo = ctx.createRadialGradient(x, y - r * 1.5, r * 0.2, x, y - r * 1.5, r * 2.4);
    halo.addColorStop(0, hexA(accent, ghost ? 0.3 : 0.2));
    halo.addColorStop(1, hexA(accent, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y - r * 1.5, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Cübbe
    const robe = ctx.createLinearGradient(x, y - r * 2.4, x, y + r * 0.1);
    robe.addColorStop(0, tint(body, 1.25));
    robe.addColorStop(1, hexA(body, ghost ? 0.35 : 0.55));
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - r * 2.05 + bob);
    ctx.quadraticCurveTo(x - r * 0.45, y - r * 1.2, x - r * 0.85 + sway, y + r * 0.05);
    for (let i = 0; i < 4; i += 1) {
      const px = x - r * 0.85 + (i + 0.5) * r * 0.42 + sway * (i % 2 ? 0.6 : -0.6);
      ctx.lineTo(px, y - r * (i % 2 ? 0.28 : 0.5));
    }
    ctx.quadraticCurveTo(x + r * 0.45, y - r * 1.2, x + r * 0.5, y - r * 2.05 + bob);
    ctx.closePath();
    ctx.fill();
    // Kapüşon
    ctx.fillStyle = tint(body, 0.75);
    ctx.beginPath();
    ctx.ellipse(x, y - r * 2.05 + bob, r * 0.48, r * 0.5, 0, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    ctx.fillStyle = '#050b12';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 1.98 + bob, r * 0.28, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    eyes(ctx, x, y - r * 1.98 + bob, r * 0.14, Math.max(1.2, r * 0.07), ghost ? '#fef08a' : '#c7d2fe', time);
    // Süzülen kristaller
    for (let i = 0; i < 3; i += 1) {
      const ang = time * 1.1 + i * 2.1;
      const cx = x + Math.cos(ang) * r * 1.15;
      const cy = y - r * 1.6 + Math.sin(ang) * r * 0.42;
      ctx.fillStyle = hexA(accent, 0.8);
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3);
      ctx.lineTo(cx + 2.2, cy);
      ctx.lineTo(cx, cy + 3);
      ctx.lineTo(cx - 2.2, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (shape === 'treant') {
    const sway = Math.sin(time * 1.6 + x * 0.01) * r * 0.05;
    // Kökler
    ctx.strokeStyle = '#3b2f22';
    ctx.lineWidth = Math.max(3, r * 0.2);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.25, y - r * 0.3);
      ctx.quadraticCurveTo(x + side * r * 0.9, y - r * 0.05, x + side * r * 1.15, y + 1);
      ctx.stroke();
    }
    // Gövde
    const trunk = ctx.createLinearGradient(x - r * 0.6, y, x + r * 0.6, y);
    trunk.addColorStop(0, '#4a3826');
    trunk.addColorStop(0.5, '#5d452e');
    trunk.addColorStop(1, '#33261a');
    ctx.fillStyle = trunk;
    rr(ctx, x - r * 0.5, y - r * 1.95, r * 1.0, r * 1.9, 5);
    ctx.fill();
    ctx.strokeStyle = hexA('#0b1220', 0.45);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = hexA('#2a1d12', 0.85);
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.28 + i * r * 0.22, y - r * 1.75);
      ctx.quadraticCurveTo(x - r * 0.34 + i * r * 0.22, y - r * 0.9, x - r * 0.24 + i * r * 0.22, y - r * 0.25);
      ctx.stroke();
    }
    // Dallı kollar
    ctx.strokeStyle = '#4a3826';
    ctx.lineWidth = Math.max(3, r * 0.17);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.42, y - r * 1.65);
      ctx.quadraticCurveTo(x + side * r * 1.35, y - r * 1.8, x + side * r * 1.6, y - r * 1.2 + sway);
      ctx.stroke();
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(x + side * r * 1.2, y - r * 1.62);
      ctx.lineTo(x + side * r * 1.35, y - r * 2.1);
      ctx.stroke();
      ctx.lineWidth = Math.max(3, r * 0.17);
    }
    // Taç yapraklar
    for (let i = 0; i < 5; i += 1) {
      const ang = -Math.PI / 2 + (i - 2) * 0.5;
      const cx = x + Math.cos(ang) * r * 1.05;
      const cy = y - r * 2.3 + Math.sin(ang) * r * 0.45;
      ctx.fillStyle = i % 2 ? tint(body, 0.9) : tint(body, 1.25);
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.78, r * 0.55, ang * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = tint(body, 1.4);
    ctx.beginPath();
    ctx.ellipse(x, y - r * 2.42, r * 0.85, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Gövdedeki gözler
    eyes(ctx, x, y - r * 1.55, r * 0.18, Math.max(1.5, r * 0.07), boss ? '#fde68a' : accent, time);
    // Ağız yarığı
    ctx.strokeStyle = '#1c130c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.22, y - r * 1.3);
    ctx.quadraticCurveTo(x, y - r * 1.18, x + r * 0.22, y - r * 1.3);
    ctx.stroke();
    if (boss) crown(ctx, x, y - r * 2.72, r * 0.4, accent);
  } else if (shape === 'hound') {
    const bob = Math.sin(time * 7 + x * 0.02) * 1.1;
    // Kuyruk (alev)
    ctx.fillStyle = hexA(accent, 0.85);
    ctx.beginPath();
    ctx.moveTo(x - face * r * 1.0, y - r * 0.7);
    ctx.quadraticCurveTo(x - face * r * 1.8, y - r * 1.1 - bob, x - face * r * 2.2, y - r * 1.6 - bob);
    ctx.quadraticCurveTo(x - face * r * 1.5, y - r * 0.95, x - face * r * 0.95, y - r * 0.45);
    ctx.closePath();
    ctx.fill();
    // Bacaklar
    ctx.strokeStyle = tint(body, 0.55);
    ctx.lineWidth = Math.max(2.6, r * 0.18);
    [[-0.6, 0.45], [0.55, 0.45], [-0.45, -0.05], [0.65, -0.05]].forEach(([lx, ly], i) => {
      const swing = Math.sin(time * 9 + i * 1.5) * r * 0.07;
      ctx.beginPath();
      ctx.moveTo(x + lx * r, y - r * 0.5 + ly * r * 0.2);
      ctx.lineTo(x + lx * r + swing, y - 1);
      ctx.stroke();
    });
    // Gövde
    ctx.fillStyle = bodyGradient(ctx, x, y - r * 1.2, y - r * 0.15, body);
    ctx.beginPath();
    ctx.ellipse(x - face * r * 0.05, y - r * 0.58, r * 1.22, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Alev yelesi
    ctx.fillStyle = hexA(accent, 0.8);
    for (let i = 0; i < 5; i += 1) {
      const bx = x - face * r * (0.7 - i * 0.3);
      const h = r * (0.5 + Math.sin(time * 6 + i) * 0.1);
      ctx.beginPath();
      ctx.moveTo(bx - r * 0.14, y - r * 0.95);
      ctx.quadraticCurveTo(bx, y - r * 0.95 - h, bx + r * 0.14, y - r * 0.95);
      ctx.closePath();
      ctx.fill();
    }
    // Kafa
    const hx = x + face * r * 1.2;
    const hy = y - r * 0.92;
    ctx.fillStyle = tint(body, 1.1);
    ctx.beginPath();
    ctx.ellipse(hx, hy, r * 0.5, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(hx + face * r * 0.3, hy);
    ctx.lineTo(hx + face * r * 0.9, hy + r * 0.18);
    ctx.lineTo(hx + face * r * 0.28, hy + r * 0.3);
    ctx.closePath();
    ctx.fill();
    eyes(ctx, hx + face * r * 0.08, hy - r * 0.04, r * 0.16, Math.max(1.3, r * 0.07), '#fde68a', time);
    // Kızgın dişler
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.moveTo(hx + face * r * 0.6, hy + r * 0.22);
    ctx.lineTo(hx + face * r * 0.7, hy + r * 0.44);
    ctx.lineTo(hx + face * r * 0.78, hy + r * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'revenant' || shape === 'caster') {
    const isCaster = shape === 'caster';
    const bob = Math.sin(time * 2.2 + x * 0.02) * 1.4;
    // Etek / cübbe
    ctx.fillStyle = bodyGradient(ctx, x, y - r * 1.5, y, body);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y - r * 1.55 + bob);
    ctx.lineTo(x - r * 0.92, y);
    ctx.lineTo(x + r * 0.92, y);
    ctx.lineTo(x + r * 0.55, y - r * 1.55 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Kemer / sargı
    ctx.fillStyle = hexA(accent, 0.7);
    ctx.fillRect(x - r * 0.62, y - r * 0.78 + bob, r * 1.24, r * 0.1);
    // Omuzlar
    ctx.fillStyle = tint(body, 1.2);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.85, y - r * 1.5 + bob);
    ctx.lineTo(x - r * 0.3, y - r * 1.95 + bob);
    ctx.lineTo(x + r * 0.3, y - r * 1.95 + bob);
    ctx.lineTo(x + r * 0.85, y - r * 1.5 + bob);
    ctx.closePath();
    ctx.fill();
    // Kapüşon / kafa
    ctx.fillStyle = tint(body, 0.72);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.42, y - r * 1.6 + bob);
    ctx.quadraticCurveTo(x, y - r * 2.5 + bob, x + r * 0.42, y - r * 1.6 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexA('#050b12', 0.75);
    ctx.beginPath();
    ctx.ellipse(x, y - r * 1.86 + bob, r * 0.22, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    eyes(ctx, x, y - r * 1.87 + bob, r * 0.1, Math.max(1.1, r * 0.055), isCaster ? '#f0abfc' : '#fdba74', time);
    if (isCaster) {
      // Asa ve büyü halkası
      ctx.strokeStyle = '#5b4630';
      ctx.lineWidth = Math.max(2.2, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(x + r * 0.85, y + r * 0.05);
      ctx.lineTo(x + r * 0.85, y - r * 2.3 + bob);
      ctx.stroke();
      const orbR = r * 0.2;
      const orbPulse = 0.75 + 0.25 * Math.sin(time * 4);
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12 * orbPulse;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(x + r * 0.85, y - r * 2.42 + bob, orbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = hexA(accent, 0.35);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y - 2, r * 1.15, r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Kor kıvılcımları
      for (let i = 0; i < 4; i += 1) {
        const ang = time * 1.6 + i * 1.7;
        const cx = x + Math.cos(ang) * r * 0.9;
        const cy = y - r * 1.1 + Math.sin(ang * 1.4) * r * 0.7;
        ctx.fillStyle = hexA(accent, 0.55 + 0.35 * Math.sin(ang * 2));
        ctx.fillRect(cx, cy, 2, 2);
      }
    }
  } else if (shape === 'dragon') {
    const flap = Math.sin(time * 4) * r * 0.22;
    // Kuyruk
    ctx.strokeStyle = tint(body, 0.8);
    ctx.lineWidth = Math.max(3, r * 0.2);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r * 0.7);
    ctx.quadraticCurveTo(x - r * 1.8, y - r * 0.5, x - r * 2.3, y - r * 1.1 + flap * 0.4);
    ctx.stroke();
    // Kanatlar
    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(x, y - r * 1.4, x + side * r * 2, y - r * 2.4);
      grad.addColorStop(0, hexA(body, 0.85));
      grad.addColorStop(1, hexA(accent, 0.45));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.3, y - r * 1.4);
      ctx.quadraticCurveTo(x + side * r * 1.5, y - r * 2.7 - flap * side, x + side * r * 2.2, y - r * 2.1);
      ctx.lineTo(x + side * r * 1.7, y - r * 1.55);
      ctx.quadraticCurveTo(x + side * r * 1.2, y - r * 1.3, x + side * r * 0.6, y - r * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hexA('#050b12', 0.4);
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Kanat kemikleri
      ctx.strokeStyle = hexA(accent, 0.55);
      ctx.lineWidth = 1.4;
      for (let i = 1; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + side * r * 0.45, y - r * 1.3);
        ctx.lineTo(x + side * r * (0.9 + i * 0.5), y - r * (1.9 + i * 0.22) - flap * side * 0.4);
        ctx.stroke();
      }
    }
    // Gövde
    ctx.fillStyle = bodyGradient(ctx, x, y - r * 1.9, y - r * 0.2, body);
    ctx.beginPath();
    ctx.ellipse(x, y - r * 1.05, r * 0.72, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Karın pulları
    ctx.fillStyle = hexA(accent, 0.35);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x, y - r * (0.85 - i * 0.24), r * (0.3 - i * 0.06), r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Boyun ve kafa
    const hx = x + r * 0.18;
    const hy = y - r * 2.15;
    ctx.strokeStyle = body;
    ctx.lineWidth = r * 0.34;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.6);
    ctx.quadraticCurveTo(hx, y - r * 1.95, hx, hy + r * 0.1);
    ctx.stroke();
    ctx.fillStyle = tint(body, 1.15);
    ctx.beginPath();
    ctx.ellipse(hx + r * 0.3, hy, r * 0.5, r * 0.32, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // Boynuzlar
    ctx.fillStyle = accent;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + r * 0.1 + side * r * 0.06, hy - r * 0.2);
      ctx.lineTo(hx + side * r * 0.18, hy - r * 0.82);
      ctx.lineTo(hx + r * 0.28 + side * r * 0.04, hy - r * 0.16);
      ctx.closePath();
      ctx.fill();
    }
    eyes(ctx, hx + r * 0.35, hy - r * 0.02, r * 0.13, Math.max(1.5, r * 0.075), '#fbbf24', time);
    // Ağız ateşi
    ctx.fillStyle = hexA('#f97316', 0.75 + 0.2 * Math.sin(time * 6));
    ctx.beginPath();
    ctx.moveTo(hx + r * 0.62, hy + r * 0.06);
    ctx.lineTo(hx + r * 0.95, hy + r * 0.16);
    ctx.lineTo(hx + r * 0.6, hy + r * 0.24);
    ctx.closePath();
    ctx.fill();
    // Pençeler
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.5, y - r * 0.35);
      ctx.lineTo(x + side * r * 0.55, y - r * 0.05);
      ctx.stroke();
    }
    if (boss) crown(ctx, hx + r * 0.28, hy - r * 0.62, r * 0.32, '#fbbf24');
  } else {
    // Bilinmeyen arketip: yine de katmanlı bir gövde çiz.
    const bob = breathe * 1.2;
    ctx.fillStyle = bodyGradient(ctx, x, y - r * 2, y, body);
    ctx.beginPath();
    ctx.ellipse(x, y - r + bob, r * 0.95, r * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(x, y - r * 1.95 + bob, r * 0.55, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    eyes(ctx, x, y - r * 1.95 + bob, r * 0.2, Math.max(1.2, r * 0.07), '#f87171', time);
  }

  ctx.restore();
}
