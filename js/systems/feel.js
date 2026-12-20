/**
 * Vuruş hissi: zamanlama ve kamera vurgusu.
 *
 * Black Desert'taki akıcılığın arkasında iki şey var: (1) bir savuruş biter
 * bitmez basılan sonraki vuruş zinciri kesintisiz sürdürür, (2) her vuruş
 * kamerada küçük bir "yakınlaşma darbesi" bırakır — sarsıntıdan farklı olarak
 * yönü yoktur, ağırlığı vardır.
 *
 * Buradaki hesap **hasarı değiştirmez**. Zamanlama penceresi yalnızca geri
 * bildirim seçer (daha parlak iz, daha güçlü kamera vurgusu); oyuncuya ölçülü
 * bir "temiz girdi" hissi verir, DPS tablosunu kaydırmaz.
 */

/** Önceki savuruş bittikten sonra "temiz" sayılan aralık (saniye). */
export const PERFECT_WINDOW = 0.16;

/** Kamera vurgusunun varsayılan ömrü (saniye); render bununla söndürür. */
export const PUNCH_LIFE = 0.18;

export const PUNCH_BASE = 0.006;

/**
 * Savuruş kilidi: animasyonun iptal edilemeyen kısmı (adım `lock` alanı yoksa).
 * Kilit dolduktan sonra kaçış, yetenek veya hareket animasyonu kesebilir;
 * hasar zaten vuruş anında uygulandığı için iptal DPS'i değiştirmez.
 */
export const LOCK_RATIO = 0.5;

/** Adım süresinden kilit süresini (saniye) türetir; geçersiz sürede 0. */
export function swingLockOf(step, ratio = LOCK_RATIO) {
  const duration = Number(step?.duration);
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  const own = Number.isFinite(step?.lock) ? step.lock : ratio;
  const share = Math.max(0, Math.min(1, own));
  return Math.round(duration * share * 1000) / 1000;
}

/**
 * Savuruş animasyonunu keser. Kilit dolmadıysa (ve `force` yoksa) kesilmez:
 * vuruşun iskeleti tamamlanır, oyuncu "havada asılı" kalmaz. Dönüş değeri
 * animasyonun gerçekten kesilip kesilmediğidir.
 */
export function cancelSwing(player, { force = false, fade = 0.05 } = {}) {
  if (!player) return false;
  const anim = player.attackAnim || 0;
  if (!(anim > 0)) return false;
  if (!force && (player.swingLock || 0) > 0) return false;
  player.attackAnim = Math.min(anim, Math.max(0, fade));
  player.swingLock = 0;
  return true;
}

/**
 * `now` anındaki vuruş, önceki savuruşun bitişine yeterince yakın mı?
 * Geç gelen vuruş (arada bekleme) temiz sayılmaz; negatif boşluk da olmaz.
 */
export function perfectTiming(now, swingEndsAt, window = PERFECT_WINDOW) {
  if (!Number.isFinite(now) || !Number.isFinite(swingEndsAt)) return false;
  const gap = now - swingEndsAt;
  return gap >= 0 && gap <= window;
}

/** Vuruşun ağırlığına göre kamera vurgusu. */
export function punchFor({ crit = false, finisher = false, perfect = false } = {}) {
  const amount = PUNCH_BASE
    + (crit ? 0.012 : 0)
    + (finisher ? 0.016 : 0)
    + (perfect ? 0.008 : 0);
  return { amount: Math.round(amount * 1000) / 1000, life: PUNCH_LIFE };
}

/** Kalan ömre göre 0–1 arası vurgu ölçeği (render her karede çağırır). */
export function punchScale(punch, life = PUNCH_LIFE) {
  if (!punch || !(punch.life > 0) || !(punch.amount > 0)) return 0;
  return punch.amount * Math.min(1, punch.life / life);
}

/** Geri savurmanın ömrü (saniye): darbe donmasından kısa, gözle kaybolur. */
export const RECOIL_LIFE = 0.12;
/** En hafif vuruşta kayma (piksel, dünya birimi). */
export const RECOIL_MIN_PX = 1;
/** Kritik/bitirici vuruşta kayma (piksel, dünya birimi). */
export const RECOIL_MAX_PX = 2;

const RECOIL_NONE = { x: 0, y: 0, life: 0, maxLife: RECOIL_LIFE };
const recoilScratch = { x: 0, y: 0 };

/**
 * Yönlü geri savurma: `origin` vuran, `target` savrulan figür. Kayma vuruş
 * yönünün **tersine** 1–2 px'dir; `weight` (0–1) ağırlığı seçer.
 *
 * Yalnız geri bildirimdir: hasar, menzil veya zamanlama hesabına girmez.
 * Konumlar aynıysa (yön yok) sıfır ömürlü nesne döner, çizim yapılmaz.
 */
export function recoilFor(origin, target, weight = 0.45) {
  const dx = (Number(target?.x) || 0) - (Number(origin?.x) || 0);
  const dy = (Number(target?.y) || 0) - (Number(origin?.y) || 0);
  const len = Math.hypot(dx, dy);
  if (!(len > 0.0001)) return { ...RECOIL_NONE };
  const w = Math.max(0, Math.min(1, Number(weight) || 0));
  const px = RECOIL_MIN_PX + (RECOIL_MAX_PX - RECOIL_MIN_PX) * w;
  return {
    x: (dx / len) * px,
    y: (dy / len) * px,
    life: RECOIL_LIFE,
    maxLife: RECOIL_LIFE,
  };
}

/**
 * Kalan ömre göre piksel ofseti; karesel söner (sonuna doğru yumuşar).
 * `out` yeniden kullanılır: sıcak yolda kare başına yeni nesne yok.
 */
export function recoilOffset(recoil, out = recoilScratch) {
  out.x = 0;
  out.y = 0;
  if (!recoil || !(recoil.life > 0)) return out;
  const maxLife = Number(recoil.maxLife) > 0 ? Number(recoil.maxLife) : RECOIL_LIFE;
  const k = Math.max(0, Math.min(1, Number(recoil.life) / maxLife));
  const ease = k * k;
  out.x = (Number(recoil.x) || 0) * ease;
  out.y = (Number(recoil.y) || 0) * ease;
  return out;
}
