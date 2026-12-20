/**
 * Model pişirme çekirdeği (R80 / PLAN-VISUAL adım 1).
 *
 * Bugün oyuncu ve yaratıklar her karede yol, gradyan ve gölge kuruyor
 * (`render.js` `drawPlayer`, `monster-art.js` `drawMonsterBody`). Projede aynı
 * sorun iki yerde zaten çözülmüş: `getShadowSprite()` 64 px lekeyi bir kez
 * üretir, `getGroundChunk()` zemin parçasını bir kez boyayıp LRU'da tutar.
 * Bu modül aynı deseni model ve efekt katmanına taşır: **bir kez pişir, her
 * karede `drawImage` ile çiz.**
 *
 * Kurallar (FPS düşmesin):
 * - Sprite **1×** mantıksal çözünürlükte pişer (dpr/süper örnekleme yok);
 *   ekranda `zoom`/`dpr` ile ölçeklenir, böylece "1080p" kovalanmaz.
 * - Bir karede en çok `BAKE_PER_FRAME` yeni sprite pişer; sıra dışı istek o
 *   karede `null` döner, çağıran eski (anlık) çizim yolunu kullanır. Böylece
 *   ilk karşılaşmada kare atlaması olmaz.
 * - LRU tavanları tür başına sabittir; taşan en eski kayıt düşer.
 */

export const MODEL_LIMITS = { human: 96, monster: 64, fx: 48 };
export const BAKE_PER_FRAME = 2;

/** Anahtar: parçalar `|` ile birleşir; boş parça atlanır, düzen sabittir. */
export function modelKey(parts) {
  const list = Array.isArray(parts) ? parts : [parts];
  const out = [];
  for (const part of list) {
    if (part === null || part === undefined) continue;
    const text = String(part).trim();
    if (!text) continue;
    out.push(text.replace(/\|/g, '/'));
  }
  return out.join('|');
}

function defaultSurface(width, height) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export class ModelCache {
  constructor(options = {}) {
    this.limits = { ...MODEL_LIMITS, ...(options.limits || {}) };
    this.maxBakesPerFrame = Number.isFinite(options.maxBakesPerFrame)
      ? Math.max(0, Math.floor(options.maxBakesPerFrame))
      : BAKE_PER_FRAME;
    this.createSurface = options.createSurface || defaultSurface;
    this.entries = new Map();
    this.frameBakes = 0;
    this.resetCounters();
  }

  resetCounters() {
    this.hits = 0;
    this.misses = 0;
    this.bakes = 0;
    this.deferred = 0;
    this.unavailable = 0;
    this.evictions = 0;
    this.bakeMs = 0;
  }

  /** Her karede bir kez: pişirme bütçesini sıfırlar. */
  beginFrame() {
    this.frameBakes = 0;
  }

  /**
   * Önbellekteki sprite'ı döner; yoksa (bütçe varsa) pişirir.
   * `null` → çağıran o kare eski (anlık) çizim yolunu kullanmalı.
   */
  get(kind, key, width, height, draw) {
    const id = `${kind}|${key}`;
    const cached = this.entries.get(id);
    if (cached) {
      this.hits += 1;
      // LRU tazeleme: sil + sona ekle (Map sırası = kullanım sırası).
      this.entries.delete(id);
      this.entries.set(id, cached);
      return cached;
    }

    this.misses += 1;
    if (this.frameBakes >= this.maxBakesPerFrame) {
      this.deferred += 1;
      return null;
    }
    const surface = this.createSurface(width, height);
    if (!surface || typeof surface.getContext !== 'function') {
      this.unavailable += 1;
      return null;
    }
    const ctx = surface.getContext('2d');
    if (!ctx) {
      this.unavailable += 1;
      return null;
    }
    const start = now();
    draw(ctx, surface);
    this.bakeMs += now() - start;
    this.bakes += 1;
    this.frameBakes += 1;
    this.entries.set(id, surface);
    this.trim(kind);
    return surface;
  }

  /** Tür tavanını uygular: en eski kayıtlar düşer. */
  trim(kind) {
    const limit = Math.max(1, Math.floor(Number(this.limits[kind]) || MODEL_LIMITS[kind] || 1));
    let count = 0;
    for (const id of this.entries.keys()) {
      if (id.startsWith(`${kind}|`)) count += 1;
    }
    while (count > limit) {
      for (const id of this.entries.keys()) {
        if (!id.startsWith(`${kind}|`)) continue;
        this.entries.delete(id);
        count -= 1;
        this.evictions += 1;
        break;
      }
    }
  }

  clear() {
    this.entries.clear();
    this.frameBakes = 0;
    this.resetCounters();
  }

  stats() {
    return {
      hits: this.hits,
      misses: this.misses,
      bakes: this.bakes,
      deferred: this.deferred,
      unavailable: this.unavailable,
      evictions: this.evictions,
      bakeMs: this.bakeMs,
      avgBakeMs: this.bakes ? this.bakeMs / this.bakes : 0,
      size: this.entries.size,
      limits: { ...this.limits },
    };
  }
}

/** Oyunun tek model önbelleği (oturumluk; kayda yazılmaz). */
export const modelCache = new ModelCache();

/** Kısa yol: `getModelSprite('human', key, 64, 80, draw)`. */
export function getModelSprite(kind, key, width, height, draw) {
  return modelCache.get(kind, key, width, height, draw);
}

export function modelStats() {
  return modelCache.stats();
}
