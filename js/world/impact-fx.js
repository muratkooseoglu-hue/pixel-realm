/**
 * Temas karesi (PLAN-VISUAL adım 7).
 *
 * Darbe her karede radyal gradyan + 8 ışın + şok halkası kuruyordu (10 yol).
 * Bu modül aynı görünümü **2 kare** olarak bir kez pişirir; karede kalan iş
 * `translate/rotate/drawImage` olur.
 *
 * Kurallar:
 * - Referans yarıçap `IMPACT_REF`; darbe yarıçapı farklıysa sprite ölçeklenir.
 *   Bu yüzden yarıçap anahtara girmez.
 * - Işın dizilimi `seed` ile döner; dönme çizim anında `rotate(seed)` ile
 *   verilir, anahtara girmez.
 * - Kare seçimi büyümeye göre: darbe doğarken küçük/dar (kare 0), sönerken
 *   geniş (kare 1). Büyüme oranı zaten `size` ölçeğinde, kareler yalnız ışın
 *   uzunluğu ve çekirdek yumuşaklığını taşır.
 * - Kritik varyantı ayrı anahtar: çekirdek daha beyaz, ışınlar daha parlak,
 *   halka daha kalın.
 * - Pişirme bütçesi dolduysa `drawImpactCore` eski anlık yolu çizer.
 */

import { modelCache } from './model-bake.js';

export const IMPACT_FRAMES = 2;
/** Pişirme yarıçapı: mace/relic darbelerinin ortalası. */
export const IMPACT_REF = 18;
/** Karelerin büyüme değerleri (`g = 1 - t`): doğuş ve sönüş. */
export const IMPACT_GROWTH = [0.28, 0.76];
/**
 * Kutu: en geniş nokta `size(1)·(0.9+0.85) = 50,4` (ışın ucu) + çizgi payı.
 * Merkez kutunun ortasında (54, 54).
 */
export const IMPACT_BOX = { w: 108, h: 108, ox: 54, oy: 54 };
/** Aynı anda çizilen kıvılcım sayısı üst sınırı (game.js `addFx`). */
export const SPARK_CAP = 16;

const REF_SIZE = (g) => IMPACT_REF * (0.65 + g * 0.95);

/** `#rrggbb` → aynı renk, sıfır alfa (gradyan kuyruğu). */
function zero(hex) {
  const text = String(hex || '#ffffff').replace('#', '');
  const full = text.length === 3 ? text.split('').map((ch) => ch + ch).join('') : text;
  const n = Number.parseInt(full.slice(0, 6), 16);
  if (!Number.isFinite(n)) return 'rgba(255, 255, 255, 0)';
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, 0)`;
}

export function impactKey(color, crit, frame) {
  return `${color || '-'}:${crit ? 'c' : 'n'}:${frame}`;
}

/**
 * Temasın pişmiş karesi (yoksa o kare `null` → anlık yol).
 * Alfalar çizim anındaki `globalAlpha`ya göre **oransal** pişer:
 * çekirdek 1, ışınlar 0,89, halka 0,556 (eski kodun 0,9 / 0,8 / 0,5'i).
 */
export function impactSprite(color, crit, frame) {
  const key = impactKey(color, crit, frame);
  return modelCache.get('fx', key, IMPACT_BOX.w, IMPACT_BOX.h, (c) => {
    const cx = IMPACT_BOX.ox;
    const cy = IMPACT_BOX.oy;
    const g = IMPACT_GROWTH[frame] ?? IMPACT_GROWTH[0];
    const size = REF_SIZE(g);
    const tint = color || '#fde047';
    const core = c.createRadialGradient(cx, cy, 0, cx, cy, size);
    core.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    core.addColorStop(crit ? 0.42 : 0.34, tint);
    core.addColorStop(1, zero(tint));
    c.globalAlpha = 1;
    c.fillStyle = core;
    c.beginPath();
    c.arc(cx, cy, size, 0, Math.PI * 2);
    c.fill();
    c.lineCap = 'round';
    c.strokeStyle = tint;
    c.globalAlpha = crit ? 0.95 : 0.888;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const inner = size * 0.36;
      const outer = size * (0.9 + g * 0.85);
      c.lineWidth = i % 2 ? 1.1 : 2;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      c.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      c.stroke();
    }
    c.globalAlpha = crit ? 0.62 : 0.556;
    c.lineWidth = crit ? 2.2 : 1.4;
    c.beginPath();
    c.arc(cx, cy, size * 1.12, 0, Math.PI * 2);
    c.stroke();
  });
}

/** Yedek yol: eski anlık temas (birebir aynı geometri). `t` 1 → doğuş. */
export function drawImpactCore(ctx, fx, t) {
  const size = (fx.radius || IMPACT_REF) * (0.65 + (1 - t) * 0.95);
  const core = ctx.createRadialGradient(fx.x, fx.y, 0, fx.x, fx.y, Math.max(1, size));
  core.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  core.addColorStop(0.34, fx.color);
  core.addColorStop(1, zero(fx.color));
  ctx.globalAlpha = Math.max(0, t) * 0.9;
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.strokeStyle = fx.color;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + (fx.seed || 0);
    const inner = size * 0.36;
    const outer = size * (0.9 + (1 - t) * 0.85);
    ctx.globalAlpha = Math.max(0, t) * 0.8;
    ctx.lineWidth = i % 2 ? 1.1 : 2;
    ctx.beginPath();
    ctx.moveTo(fx.x + Math.cos(a) * inner, fx.y + Math.sin(a) * inner);
    ctx.lineTo(fx.x + Math.cos(a) * outer, fx.y + Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.globalAlpha = Math.max(0, t) * 0.5;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, size * 1.12, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Teması çizer: pişmiş kare varsa döndürülmüş `drawImage`, yoksa anlık yol.
 * Dönen değer pişmiş yolun kullanıldığını söyler (kapı/ölçüm için).
 */
export function drawImpact(ctx, fx, t) {
  const g = 1 - Math.min(1, Math.max(0, t));
  const frame = g < 0.5 ? 0 : 1;
  const sprite = impactSprite(fx.color, !!fx.crit, frame);
  if (!sprite) {
    drawImpactCore(ctx, fx, t);
    return false;
  }
  const size = (fx.radius || IMPACT_REF) * (0.65 + g * 0.95);
  const k = size / REF_SIZE(IMPACT_GROWTH[frame]);
  ctx.save();
  ctx.globalAlpha = Math.max(0, t) * 0.9;
  ctx.translate(fx.x, fx.y);
  ctx.rotate(fx.seed || 0);
  ctx.drawImage(
    sprite,
    -IMPACT_BOX.ox * k,
    -IMPACT_BOX.oy * k,
    IMPACT_BOX.w * k,
    IMPACT_BOX.h * k,
  );
  ctx.restore();
  return true;
}
