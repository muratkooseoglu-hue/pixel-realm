/**
 * Kare bütçesi ölçümü.
 *
 * Yalnızca `?debug=1` açıkken beslenir; oyun döngüsündeki ek maliyet iki
 * `performance.now()` çağrısıdır. Ortalama FPS yanıltıcıdır (tek bir 80 ms'lik
 * kare 60 FPS ortalamasında kaybolur), bu yüzden yüzdelikler tutulur:
 * p50 "tipik kare", p95 "her 20 karede bir", p99 "takılma".
 *
 * Bütçeler 60 Hz hedefe göre: kare 16,7 ms, güncelleme 6 ms, çizim 10 ms.
 * Tarayıcıda ölçüm yapılmadan önbellek/optimizasyon eklenmez; bu modül
 * `dev/bench-world-boss.mjs` gibi tarayıcısız ölçümlerin tamamlayıcısıdır.
 */

export const FRAME_BUDGET_MS = 16.7;
export const UPDATE_BUDGET_MS = 6;
export const RENDER_BUDGET_MS = 10;
export const SAMPLE_WINDOW = 300;
// 60 Hz vsync'te kareler 16,6–16,9 ms arasında okunur (zamanlayıcı kuantumu).
// Ham 16,7 eşiği, kilitli 60 FPS'te bile her altı kareden birini "düştü"
// sayıyordu; tolerans yalnızca bu ölçüm gürültüsünü eler, gerçek takılmayı
// (bir sonraki tazeleme aralığı) yakalamaya devam eder.
export const FRAME_TOLERANCE_MS = 1.5;
export const FRAME_DROP_MS = FRAME_BUDGET_MS + FRAME_TOLERANCE_MS;

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

function summarize(values) {
  if (!values.length) {
    return { p50: 0, p95: 0, p99: 0, max: 0, avg: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const total = values.reduce((sum, value) => sum + value, 0);
  return {
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    max: sorted[sorted.length - 1],
    avg: total / values.length,
  };
}

export class PerfMonitor {
  constructor(window = SAMPLE_WINDOW) {
    this.window = Math.max(1, window);
    this.frames = [];
    this.cursor = 0;
    this.total = 0;
    this.dropped = 0;
  }

  /** `frameMs` gerçek kare süresi; `updateMs`/`renderMs` aynı karenin işlem süreleri. */
  sample(frameMs, updateMs = 0, renderMs = 0) {
    const entry = {
      frame: Number(frameMs) || 0,
      update: Number(updateMs) || 0,
      render: Number(renderMs) || 0,
    };
    if (this.frames.length < this.window) {
      this.frames.push(entry);
    } else {
      this.frames[this.cursor % this.window] = entry;
    }
    this.cursor += 1;
    this.total += 1;
    if (entry.frame > FRAME_DROP_MS) this.dropped += 1;
    return entry;
  }

  reset() {
    this.frames = [];
    this.cursor = 0;
    this.total = 0;
    this.dropped = 0;
  }

  stats() {
    const frame = summarize(this.frames.map((entry) => entry.frame));
    const update = summarize(this.frames.map((entry) => entry.update));
    const render = summarize(this.frames.map((entry) => entry.render));
    const size = this.frames.length;
    return {
      samples: size,
      total: this.total,
      dropped: this.dropped,
      dropRate: this.total ? this.dropped / this.total : 0,
      frame,
      update,
      render,
      overFrame: frame.p95 > FRAME_DROP_MS,
      overUpdate: update.p95 > UPDATE_BUDGET_MS,
      overRender: render.p95 > RENDER_BUDGET_MS,
    };
  }

  /** Tek satır özet: p95'ler bütçeyi aşarsa "AŞILDI" döner. */
  summaryLine() {
    const stats = this.stats();
    if (!stats.samples) return 'ölçüm yok';
    const verdict = stats.overFrame || stats.overUpdate || stats.overRender ? 'AŞILDI' : 'UYGUN';
    return `kare ${stats.frame.p50.toFixed(1)}/${stats.frame.p95.toFixed(1)} ms · `
      + `güncelleme ${stats.update.p95.toFixed(1)} · çizim ${stats.render.p95.toFixed(1)} · ${verdict}`;
  }

  /** Dışa aktarılabilir rapor (konsola kopyalamak için). */
  report() {
    const stats = this.stats();
    return {
      budget: { frame: FRAME_BUDGET_MS, update: UPDATE_BUDGET_MS, render: RENDER_BUDGET_MS },
      ...stats,
      generatedAt: new Date().toISOString(),
    };
  }
}
