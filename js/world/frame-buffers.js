/**
 * Kare başına ayırma yapmayan tamponlar (R91).
 *
 * Sıcak yol (her kare) eskiden çizim listesi için liste + giriş nesnesi, ışık
 * listesi için liste + giriş nesnesi, atmosfer için 1–5 gradyan ve birçok şablon
 * dizesi kuruyordu. Çöp toplayıcı bu birikimi ara sıra tek karede topluyor;
 * savaşta görülen 33–50 ms'lik tek tük takılmaların en olası kaynağı buydu.
 *
 * Buradaki tamponlar nesneleri **yeniden kullanır**: aynı indeksteki giriş her
 * karede aynı nesnedir, yalnız alanları yazılır. Gradyan önbelleği tuval
 * boyutuna bağlıdır; boyut değişince (pencere/ölçek) temizlenir.
 */

const byY = (a, b) => a.y - b.y;

/** Çizim listesi: `{ y, kind, ref }` girişleri havuzdan gelir. */
export function createDrawableBuffer() {
  const list = [];
  const pool = [];
  return {
    list,
    get length() { return list.length; },
    poolSize: () => pool.length,
    reset() { list.length = 0; },
    push(y, kind, ref) {
      const index = list.length;
      let entry = pool[index];
      if (!entry) {
        entry = { y: 0, kind: '', ref: null };
        pool[index] = entry;
      }
      entry.y = y;
      entry.kind = kind;
      entry.ref = ref;
      list.push(entry);
      return entry;
    },
    sort() {
      list.sort(byY);
      return list;
    },
  };
}

/** Işık listesi: `{ x, y, r, color, strength }` girişleri havuzdan gelir. */
export function createLightBuffer() {
  const list = [];
  const pool = [];
  return {
    list,
    get length() { return list.length; },
    poolSize: () => pool.length,
    reset() { list.length = 0; },
    push(x, y, r, color, strength = 1) {
      const index = list.length;
      let entry = pool[index];
      if (!entry) {
        entry = { x: 0, y: 0, r: 0, color: '', strength: 1 };
        pool[index] = entry;
      }
      entry.x = x;
      entry.y = y;
      entry.r = r;
      entry.color = color;
      entry.strength = strength;
      list.push(entry);
      return entry;
    },
  };
}

/** Yalnızca referans tutan lista (mermiler): dizi de yeniden kullanılır. */
export function createRefBuffer() {
  const list = [];
  return {
    list,
    get length() { return list.length; },
    reset() { list.length = 0; },
    push(value) { list.push(value); },
  };
}

/**
 * Boyuta bağlı gradyan önbelleği.
 *
 * `spec` doğrusal için `{ type: 'linear', x0, y0, x1, y1, stops }`, ışınsal
 * için `{ type: 'radial', inner, outer, stops }` — koordinatlar tuval
 * boyutunun oranıdır (0–1), ışınsal yarıçaplar kısa/uzun kenara göre.
 * Renk durakları **sabit** yazılmalı; değişen parlaklık `ctx.globalAlpha` ile
 * verilir, böylece gradyan yeniden kurulmaz.
 *
 * Geometrisi tuval boyutuna bağlı ama oranla anlatılamayan durumlar için
 * `spec.build(ctx, size)` verilebilir; önbellek anahtarı ve boyut temizliği
 * yine burada kalır.
 */
/** Ölçü/spesifikasyondan gradyan kurar (önbellek `build` vermediğinde). */
function buildGradient(ctx, size, spec) {
  let gradient;
  if (spec.type === 'radial') {
    const unit = Math.min(size.w, size.h);
    const span = Math.max(size.w, size.h);
    gradient = ctx.createRadialGradient(
      size.w / 2, size.h / 2, unit * spec.inner,
      size.w / 2, size.h / 2, span * spec.outer,
    );
  } else {
    gradient = ctx.createLinearGradient(
      size.w * spec.x0, size.h * spec.y0,
      size.w * spec.x1, size.h * spec.y1,
    );
  }
  for (const [at, color] of spec.stops) gradient.addColorStop(at, color);
  return gradient;
}

export function createGradientCache() {
  const entries = new Map();
  let width = -1;
  let height = -1;
  let builds = 0;

  return {
    get builds() { return builds; },
    get size() { return entries.size; },
    clear() {
      entries.clear();
      width = -1;
      height = -1;
      builds = 0;
    },
    get(ctx, name, size, spec) {
      if (size.w !== width || size.h !== height) {
        entries.clear();
        width = size.w;
        height = size.h;
      }
      const cached = entries.get(name);
      if (cached) return cached;

      const gradient = typeof spec.build === 'function'
        ? spec.build(ctx, size)
        : buildGradient(ctx, size, spec);
      entries.set(name, gradient);
      builds += 1;
      return gradient;
    },
  };
}
