/**
 * Oyun ayarları (cihaz bazlı, localStorage).
 *
 * Kayıt dosyasından ayrı tutulur: aynı hesabı farklı cihazlarda farklı
 * erişilebilirlik tercihleriyle oynamak mümkün olsun. `applySettings` köke
 * veri öznitelikleri ve CSS değişkenleri yazar; render tarafı da bu değerleri
 * okur (ekran sarsıntısı, ışık huzmeleri).
 */

const KEY = 'pixelrealm.settings';

export const SETTINGS_DEFAULT = {
  reducedMotion: false,
  rarityPatterns: false,
  fontScale: 1,
  screenShake: 1,
  telegraphShapes: false,
  // Dokunmatik: düğme boyutu ve katman saydamlığı.
  touchSize: 64,
  touchOpacity: 0.8,
  lightShafts: true,
  ambience: true,
  musicVolume: 0.5,
  combatHints: true,
  showFps: false,
  // Revizyon paketi: savaş okunabilirliği ve otomatik iksir.
  damageNumbers: true,
  lowFx: false,
  // Model pişirmeyi kapatır: zayıf cihazlar için eski anlık çizim yedeği.
  simpleModels: false,
  autoPotion: 0,
};

let cache = null;

/**
 * Kayıtlı değerleri güvenli aralığa çeker.
 *
 * `screenShake` önceden boolean'tı; artık 0–1 yoğunluk. Eski `true` tam
 * şiddete, `false` sıfıra çevrilir, böylece ayar kaybolmaz.
 */
export function normalizeSettings(raw = {}) {
  const next = { ...SETTINGS_DEFAULT, ...(raw || {}) };
  const shake = next.screenShake;
  if (typeof shake === 'boolean') {
    next.screenShake = shake ? 1 : 0;
  } else {
    const value = Number(shake);
    next.screenShake = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
  }
  // Dokunmatik düğme 44 px hedefin altına inmemeli: en küçük ayar 56 px,
  // küçük düğmeler 10 px eksiltildiği için 46 px kalır.
  const size = Number(next.touchSize);
  next.touchSize = Number.isFinite(size)
    ? Math.min(80, Math.max(56, Math.round(size)))
    : SETTINGS_DEFAULT.touchSize;
  const opacity = Number(next.touchOpacity);
  next.touchOpacity = Number.isFinite(opacity)
    ? Math.min(1, Math.max(0.3, Math.round(opacity * 100) / 100))
    : SETTINGS_DEFAULT.touchOpacity;
  return next;
}

export function loadSettings() {
  if (cache) return cache;
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    stored = {};
  }
  cache = normalizeSettings(stored);
  return cache;
}

export function setting(name) {
  return loadSettings()[name];
}

export function saveSettings(patch) {
  cache = normalizeSettings({ ...loadSettings(), ...patch });
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* depolama kapalıysa yalnızca bu oturum geçerli */
  }
  applySettings(cache);
  return cache;
}

export function resetSettings() {
  cache = { ...SETTINGS_DEFAULT };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* yoksay */
  }
  applySettings(cache);
  return cache;
}

export function applySettings(settings = loadSettings()) {
  if (typeof document === 'undefined') return settings;
  const root = document.documentElement;
  root.dataset.reducedMotion = settings.reducedMotion ? '1' : '0';
  root.dataset.rarityPatterns = settings.rarityPatterns ? '1' : '0';
  root.dataset.combatHints = settings.combatHints ? '1' : '0';
  root.style.setProperty('--ui-scale', String(settings.fontScale || 1));
  root.classList.toggle('reduce-motion', !!settings.reducedMotion);
  root.classList.toggle('rarity-patterns', !!settings.rarityPatterns);
  return settings;
}

if (typeof document !== 'undefined') {
  // İlk boyamadan önce değilse de mümkün olan en erken anda uygula.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applySettings(), { once: true });
  } else {
    applySettings();
  }
}
