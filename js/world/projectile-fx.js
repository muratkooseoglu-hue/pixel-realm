/**
 * Mermi toplu çizimi (PLAN-VISUAL adım 8).
 *
 * İlk denenen yol pişmiş sprite'tı: mermi bir kez 1× üretilip her karede
 * `translate/rotate/drawImage` ile çizilecekti. Tarayıcı ölçümü bunu çürüttü:
 * kamera `zoom = 1,75` olduğu için sprite her karede yeniden örnekleniyor ve
 * 200 mermide pişmiş yol (3,0–3,1 ms) anlık yoldan (2,6–2,9 ms) **yavaş**
 * kalıyor. Sprite ayrıca 1,75× büyütüldüğü için kenarları yumuşatıyordu.
 *
 * Doğru kazanç yolu kurmakta değil, yol sayısını azaltmakta: mermiler tek tek
 * çizilmiyor, **tür + renk + alfa kovası** başına tek yol olarak toplanıyor.
 * 200 mermi aynı renkte 600 yerine 2 çizim çağrısı yapar; geometri eski
 * çizimle birebir aynıdır (keskin kenar, döndürme yok).
 *
 * Kurallar:
 * - Alfa 4 kademede toplanır (`PROJ_ALPHA_STEPS`). Mermi ömrü 240 ms olduğu
 *   için kademe farkı görünmez; `globalAlpha` kova başına bir kez kurulur.
 * - Kuyruk eski formülle mesafeye bağlıdır (`0,18 × atış mesafesi`).
 * - Pişirme/önbellek yok: kare başına durum değişikliği yalnız kova sayısı
 *   kadar. Çağıran `globalAlpha`yı `save/restore` ile geri alır.
 */

export const PROJ_ALPHA_STEPS = 4;
export const PROJECTILE_TYPES = ['arrow', 'orb', 'poison', 'fire'];

const TAU = Math.PI * 2;

export function isProjectile(fx) {
  const type = fx && fx.type;
  return type === 'arrow' || type === 'orb' || type === 'poison' || type === 'fire';
}

/** Alfa kademesi: `t` 1 → en parlak kova, 0 → en sönük kova. */
export function projectileAlpha(t) {
  const clamped = Math.max(0, Math.min(1, t));
  const step = Math.min(PROJ_ALPHA_STEPS - 1, Math.floor(clamped * PROJ_ALPHA_STEPS));
  return (step + 1) / PROJ_ALPHA_STEPS;
}

/** Merminin o karedeki konumu ve atış vektörü (eski lerp ile aynı). */
export function projectilePlace(fx) {
  const t = fx.maxLife ? Math.max(0, Math.min(1, fx.life / fx.maxLife)) : 0;
  const p = 1 - t;
  return {
    t,
    x: fx.fromX + (fx.toX - fx.fromX) * p,
    y: fx.fromY + (fx.toY - fx.fromY) * p,
    dx: fx.toX - fx.fromX,
    dy: fx.toY - fx.fromY,
  };
}

/**
 * Mermileri toplu çizer. Dönen değer kova sayısıdır (kapı/ölçüm için).
 * `list` görüş alanına süzülmüş fx dizisidir.
 */
export function drawProjectiles(ctx, list) {
  if (!Array.isArray(list) || !list.length) return 0;
  const buckets = new Map();
  for (const fx of list) {
    const item = projectilePlace(fx);
    const alpha = projectileAlpha(item.t);
    const key = `${fx.type}|${fx.color || '-'}|${alpha}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { type: fx.type, color: fx.color, alpha, items: [] };
      buckets.set(key, bucket);
    }
    bucket.items.push(item);
  }

  ctx.save();
  for (const bucket of buckets.values()) {
    ctx.globalAlpha = bucket.alpha;
    if (bucket.type === 'arrow') {
      // Gövde: 26 px çizgi (eski geometri).
      ctx.strokeStyle = bucket.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const it of bucket.items) {
        const len = Math.hypot(it.dx, it.dy) || 1;
        const cos = it.dx / len;
        const sin = it.dy / len;
        ctx.moveTo(it.x - cos * 26, it.y - sin * 26);
        ctx.lineTo(it.x, it.y);
      }
      ctx.stroke();
      // Uç: (5, 0) / (−5, ±4) üçgeni.
      ctx.fillStyle = bucket.color;
      ctx.beginPath();
      for (const it of bucket.items) {
        const len = Math.hypot(it.dx, it.dy) || 1;
        const cos = it.dx / len;
        const sin = it.dy / len;
        ctx.moveTo(it.x + cos * 5, it.y + sin * 5);
        ctx.lineTo(it.x - cos * 5 - sin * 4, it.y - sin * 5 + cos * 4);
        ctx.lineTo(it.x - cos * 5 + sin * 4, it.y - sin * 5 - cos * 4);
        ctx.closePath();
      }
      ctx.fill();
      continue;
    }
    // Küre: gövde (1), hale (0,45), kuyruk (0,55) — alfalar oransal.
    const body = bucket.type === 'fire' ? 10 : 6;
    const halo = bucket.type === 'fire' ? 18 : 12;
    ctx.fillStyle = bucket.color;
    ctx.beginPath();
    for (const it of bucket.items) {
      ctx.moveTo(it.x + body, it.y);
      ctx.arc(it.x, it.y, body, 0, TAU);
    }
    ctx.fill();
    ctx.globalAlpha = bucket.alpha * 0.45;
    ctx.beginPath();
    for (const it of bucket.items) {
      ctx.moveTo(it.x + halo, it.y);
      ctx.arc(it.x, it.y, halo, 0, TAU);
    }
    ctx.fill();
    ctx.globalAlpha = bucket.alpha * 0.55;
    ctx.strokeStyle = bucket.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const it of bucket.items) {
      ctx.moveTo(it.x, it.y);
      ctx.lineTo(it.x - it.dx * 0.18, it.y - it.dy * 0.18);
    }
    ctx.stroke();
  }
  ctx.restore();
  return buckets.size;
}
