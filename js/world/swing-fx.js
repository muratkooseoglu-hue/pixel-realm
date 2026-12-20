/**
 * Savurma yayı (PLAN-VISUAL adım 6).
 *
 * Bugüne kadar oyuncunun savurma izi her karede üç `arc` yolu + yuvarlak uç
 * çiziyordu. Bu modül yayı **8 kare** olarak bir kez pişirir; karede kalan iş
 * `translate/rotate/scale/drawImage` olur.
 *
 * Kurallar:
 * - Kare ilerledikçe yay incelir ve solar (kare başına sabit alfa).
 * - Geometri tek: referans yarıçap `SWING_RADIUS`. Silahın yarıçapı farklıysa
 *   sprite ölçeklenir; çizgi kalınlığı da aynı oranda ölçeklenir (oransal
 *   görünüm korunur, ekstra anahtar üretilmez).
 * - Yay `aim = 0` yönünde pişer; ekranda `rotate(aim)` ile döner, `dir < 0`
 *   için ayna (`scale(1, -1)`) uygulanır. Yön ve konum anahtara girmez.
 * - Pişirme bütçesi dolduysa `drawSwingStrokes` eski anlık yolu çizer.
 */

import { modelCache } from './model-bake.js';

export const SWING_FRAMES = 8;
/** Pişirme yarıçapı: en yaygın savaşçı yayı (26 + ağırlık payı). */
export const SWING_RADIUS = 34;
/**
 * Kutu: yay merkezi (ox, oy) = (6, 42). İç yarıçap 34·cos(1,1) ≈ 15, dış
 * yay 38 + uç payı 4 → sağ kenar ~42; ±38 dikey. 1 px pay bırakıldı.
 */
export const SWING_BOX = { w: 48, h: 84, ox: 6, oy: 42 };

/** Geniş yay eşiği: döner vuruş/bitirici ek katmanı bu eşikten sonra girer. */
const WIDE_SPREAD = 0.85;

export function swingTrailKey(trail, heavy, spread, frame) {
  const wide = spread > WIDE_SPREAD ? 'w' : 'n';
  return `${trail.color || '-'}:${heavy ? 1 : 0}:${wide}:${frame}`;
}

/**
 * Yayın pişmiş karesi (yoksa o kare `null` → anlık yol).
 * `trail` = `trailProfile()` çıktısı (color/width/glow/alpha).
 */
export function swingTrailSprite(trail, heavy, spread, frame) {
  const key = swingTrailKey(trail, heavy, spread, frame);
  return modelCache.get('fx', key, SWING_BOX.w, SWING_BOX.h, (c) => {
    const cx = SWING_BOX.ox;
    const cy = SWING_BOX.oy;
    const t = (frame + 0.5) / SWING_FRAMES;
    const half = spread > WIDE_SPREAD ? 1.1 : 0.62;
    c.lineCap = 'round';
    c.strokeStyle = trail.color || '#e2e8f0';
    // Gövde yayı: savurmanın ağırlığı.
    c.globalAlpha = t;
    c.lineWidth = trail.width * (heavy ? 1.3 : 1);
    c.beginPath();
    c.arc(cx, cy, SWING_RADIUS, -half, half);
    c.stroke();
    // Dış parlama: yayın havada kalan soluğu.
    c.globalAlpha = t * 0.38 * (trail.alpha ?? 1);
    c.lineWidth = trail.glow * (heavy ? 1.15 : 1);
    c.beginPath();
    c.arc(cx, cy, SWING_RADIUS - 2, -half * 0.9, half * 0.9);
    c.stroke();
    // Döner vuruş/bitirici: arkada kalan soluk art iz.
    if (spread > 0.9) {
      c.globalAlpha = t * 0.24;
      c.lineWidth = trail.glow * 0.72;
      c.beginPath();
      c.arc(cx, cy, SWING_RADIUS + 4, -half - 0.45, half - 0.35);
      c.stroke();
    }
  });
}

/** Yedek yol: pişirme bütçesi dolduğunda eski anlık yay. */
export function drawSwingStrokes(ctx, px, y, aim, dir, spread, radius, trail, heavy, swingT, color) {
  const a0 = aim - spread * dir;
  const a1 = aim + spread * dir;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.globalAlpha = swingT;
  ctx.lineWidth = trail.width * (heavy ? 1.3 : 1);
  ctx.beginPath();
  ctx.arc(px, y - 18, radius, a0, a1, dir < 0);
  ctx.stroke();
  ctx.globalAlpha = swingT * 0.38 * (trail.alpha ?? 1);
  ctx.lineWidth = trail.glow * (heavy ? 1.15 : 1);
  ctx.beginPath();
  ctx.arc(px, y - 18, radius - 2, aim - spread * 0.9 * dir, aim + spread * 0.9 * dir, dir < 0);
  ctx.stroke();
  if (spread > 0.9) {
    ctx.globalAlpha = swingT * 0.24;
    ctx.lineWidth = trail.glow * 0.72;
    ctx.beginPath();
    ctx.arc(px, y - 18, radius + 4, a0 - 0.45 * dir, a1 - 0.35 * dir, dir < 0);
    ctx.stroke();
  }
}

/**
 * Savurma izini çizer: pişmiş kare varsa döndürülmüş `drawImage`, yoksa
 * anlık yay. `swingT` 1 → savurmanın başı, 0 → sonu.
 */
export function drawSwingTrail(ctx, px, y, aim, dir, spread, radius, trail, heavy, swingT, color) {
  const frame = Math.min(SWING_FRAMES - 1, Math.max(0, Math.floor(swingT * SWING_FRAMES)));
  const sprite = swingTrailSprite(trail, heavy, spread, frame);
  if (!sprite) {
    drawSwingStrokes(ctx, px, y, aim, dir, spread, radius, trail, heavy, swingT, color);
    return false;
  }
  const k = radius / SWING_RADIUS;
  ctx.translate(px, y - 18);
  ctx.rotate(aim);
  if (dir < 0) ctx.scale(1, -1);
  ctx.drawImage(
    sprite,
    -SWING_BOX.ox * k,
    -SWING_BOX.oy * k,
    SWING_BOX.w * k,
    SWING_BOX.h * k,
  );
  return true;
}
