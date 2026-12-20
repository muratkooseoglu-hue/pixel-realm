/**
 * Oyuncu temas gölgesi (PLAN-VISUAL adım 10 — sıcak yol denetimi).
 *
 * Gölge, oyuncu çiziminin içinde her karede yeniden kuruluyordu:
 * `createRadialGradient` + `ellipse` + `fill`. Renk durakları ve yarıçap sabit
 * olduğu için gradyanın kendisi hiç değişmiyor — yalnız konumu değişiyor.
 *
 * Bu modül aynı deseni uygular ("pişir, sonra çiz"): gradyan **bir kez** 44×17
 * bir yüzeye pişer, karede kalan iş tek `drawImage`. Pişirme bütçesi doluysa
 * (`modelCache` o kare `null` döner) eski anlık yol birebir çalışır, yani gölge
 * hiçbir karede kaybolmaz.
 *
 * Pişirme **1×** mantıksal çözünürlükte: yüzey 44×17, `dpr` ile çarpılmıyor.
 */

import { getModelSprite } from './model-bake.js';
import { setting } from '../systems/settings.js';

export const SHADOW_W = 44;
export const SHADOW_H = 17;
export const SHADOW_CX = 22;
export const SHADOW_CY = 8.5;

const SHADOW_STOPS = [
  [0, 'rgba(2, 6, 10, 0.54)'],
  [0.55, 'rgba(2, 6, 10, 0.26)'],
  [1, 'rgba(2, 6, 10, 0)'],
];

/** Pişirme: aynı gradyan ve elips, kendi yüzeyinde. */
export function paintPlayerShadow(ctx) {
  const grad = ctx.createRadialGradient(SHADOW_CX, SHADOW_CY, 2, SHADOW_CX, SHADOW_CY, 22);
  for (const [at, color] of SHADOW_STOPS) grad.addColorStop(at, color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(SHADOW_CX, SHADOW_CY, 22, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Anlık yol: pişirme yoksa (bütçe dolu / "Basit modeller") aynı gölge. */
function drawShadowInline(ctx, px, baseY) {
  const footShadow = ctx.createRadialGradient(px, baseY + 3, 2, px, baseY + 3, 22);
  for (const [at, color] of SHADOW_STOPS) footShadow.addColorStop(at, color);
  ctx.fillStyle = footShadow;
  ctx.beginPath();
  ctx.ellipse(px, baseY + 3, 22, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Gölgeyi çizer. `true` → pişmiş sprite kullanıldı, `false` → anlık yol.
 * Konum eşlemesi: sprite merkezi (22, 8.5), dünya noktası (px, baseY + 3).
 */
export function drawPlayerShadow(ctx, px, baseY) {
  if (setting('simpleModels')) {
    drawShadowInline(ctx, px, baseY);
    return false;
  }
  const sprite = getModelSprite('fx', 'player-shadow', SHADOW_W, SHADOW_H, paintPlayerShadow);
  if (!sprite) {
    drawShadowInline(ctx, px, baseY);
    return false;
  }
  ctx.drawImage(sprite, px - SHADOW_CX, baseY + 3 - SHADOW_CY);
  return true;
}
