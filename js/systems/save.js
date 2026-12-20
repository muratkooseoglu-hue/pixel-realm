import { SAVE_KEY, SAVE_VERSION } from '../config.js';
import { serializePlayer } from '../core/player.js';
import { currentUser, legacyOwnerKey, saveKeyFor } from './accounts.js';

function storageKey() {
  return currentUser() ? saveKeyFor(currentUser()) : SAVE_KEY;
}

function readFull(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.player) return null;
    if (parsed.version !== SAVE_VERSION) return null;
    return parsed;
  } catch (error) {
    console.warn('Kayıt okunamadı:', error);
    return null;
  }
}

function readEntry(key) {
  return readFull(key)?.player || null;
}

/** Hesabın kendi kaydı yoksa hesapsız oynanmış eski kayda düşülür (yalnızca sahibi). */
function canInheritLegacy(key) {
  if (key === SAVE_KEY) return false;
  return legacyOwnerKey() === key;
}

/** Ana kaydı, pazar ilanlarıyla birlikte döndürür. */
export function loadSnapshotFull() {
  const key = storageKey();
  const own = readFull(key);
  if (own) return own;
  return canInheritLegacy(key) ? readFull(SAVE_KEY) : null;
}

export function loadSnapshotFullFrom(key) {
  return readFull(key);
}

/** GM test karakteri yuvaları: ana kayda dokunmadan sınıf başına ayrı kayıt. */
export function gmSlotKey(slot) {
  const user = currentUser() ? String(currentUser()).toLowerCase() : 'guest';
  return `${SAVE_KEY}::${user}::gm::${slot}`;
}

export function saveSnapshot(player, listings, market) {
  return saveSnapshotTo(storageKey(), player, listings, market);
}

/**
 * Depolama bütçesi ve kota durumu.
 *
 * Tarayıcılar localStorage için genelde 5 MB verir ve değerleri UTF-16
 * saklar; bu yüzden ölçüm karakter sayısı × 2'dir. %85'i geçince oyuncuya
 * dışa aktarma önerilir (kota dolduktan sonra kayıt yazılamaz).
 */
export const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024;
export const STORAGE_WARN_RATIO = 0.85;
let quotaExceeded = false;

export function storageUsage() {
  let used = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('pixelrealm.')) continue;
      const value = localStorage.getItem(key) || '';
      used += (key.length + value.length) * 2;
    }
  } catch {
    return 0;
  }
  return used;
}

export function storagePressure() {
  const used = storageUsage();
  const ratio = used / STORAGE_BUDGET_BYTES;
  return { used, budget: STORAGE_BUDGET_BYTES, ratio, warn: ratio >= STORAGE_WARN_RATIO };
}

/** Son yazma kotaya mı takıldı? Başarılı yazımda sıfırlanır. */
export function saveQuotaExceeded() {
  return quotaExceeded;
}

const BACKUP_SLOTS = ['::backup1', '::backup2', '::backup3'];
const BACKUP_HOUR_MS = 60 * 60 * 1000;

function readRaw(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    // Yedek yazımı başarısız olsa bile asıl kayıt denenir.
    console.warn('Yedek yazılamadı:', key, error?.name || error);
    return false;
  }
}

function snapshotStamp(raw) {
  try {
    return Number(JSON.parse(raw)?.savedAt) || 0;
  } catch {
    return 0;
  }
}

/**
 * Üç kademeli yedek rotasyonu:
 *   backup1 = son iyi kayıt (her yazımda tazelenir)
 *   backup2 = en az bir saat önceki anlık görüntü
 *   backup3 = ondan önceki saatlik anlık görüntü
 * Böylece bozulma geç fark edilse bile saatler öncesine dönülebilir.
 */
function rotateBackups(key, previous) {
  const first = readRaw(`${key}${BACKUP_SLOTS[0]}`);
  if (first && Date.now() - snapshotStamp(first) >= BACKUP_HOUR_MS) {
    const second = readRaw(`${key}${BACKUP_SLOTS[1]}`);
    if (second) writeRaw(`${key}${BACKUP_SLOTS[2]}`, second);
    writeRaw(`${key}${BACKUP_SLOTS[1]}`, first);
  }
  writeRaw(`${key}${BACKUP_SLOTS[0]}`, previous);
}

export function saveSnapshotTo(key, player, listings, market) {
  const data = serializePlayer(player);
  data.listings = listings;
  if (market) data.market = market;
  // Yedekler asıl yazımdan önce döndürülür: yazma kotaya takılsa bile
  // önceki iyi kayıt korunur.
  const previous = readRaw(key);
  if (previous) rotateBackups(key, previous);
  const payload = JSON.stringify({
    version: SAVE_VERSION,
    savedAt: Date.now(),
    player: data,
  });
  try {
    localStorage.setItem(key, payload);
    quotaExceeded = false;
    return true;
  } catch (error) {
    if (error?.name === 'QuotaExceededError') {
      quotaExceeded = true;
      console.warn('Kayıt kotası doldu. Ayarlar > Kaydı dışa aktar ile yedek al.');
    } else {
      console.warn('Kayıt başarısız:', error);
    }
    return false;
  }
}

/**
 * Kaydı taşınabilir JSON metnine çevirir (dışa aktarma).
 * Tarayıcı temizliği veya cihaz değişimi ilerlemeyi silmesin diye.
 */
export function exportSaveText(player, listings, market) {
  const data = serializePlayer(player);
  data.listings = listings;
  if (market) data.market = market;
  return JSON.stringify({
    app: 'pixelrealm',
    version: SAVE_VERSION,
    exportedAt: new Date().toISOString(),
    player: data,
  }, null, 2);
}

/**
 * Dışa aktarılmış metni doğrular ve yüklenebilir anlık görüntüye çevirir.
 * Eski sürümler reddetmek yerine hydratePlayer'ın normalleştirmesine bırakılır.
 */
export function importSaveText(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'Dosya geçerli JSON değil.' };
  }
  const player = parsed?.player || parsed;
  if (!player || !player.cls) return { ok: false, reason: 'Kayıt içinde karakter bulunamadı.' };
  const version = Number(parsed?.version) || 1;
  if (version > SAVE_VERSION) {
    return { ok: false, reason: `Bu kayıt daha yeni bir sürümden (v${version}); oyun güncel değil.` };
  }
  return {
    ok: true,
    version,
    snapshot: { version: SAVE_VERSION, savedAt: Date.now(), player, migratedFrom: version < SAVE_VERSION ? version : null },
  };
}

/** İçe aktarılan kaydı mevcut yuvaya yazar (yedek korunur). */
export function writeSnapshotFull(snapshot) {
  try {
    const key = storageKey();
    const previous = readRaw(key);
    if (previous) rotateBackups(key, previous);
    localStorage.setItem(key, JSON.stringify(snapshot));
    return true;
  } catch (error) {
    console.warn('İçe aktarma başarısız:', error);
    return false;
  }
}

/** En yeni geçerli yedeği döndürür (backup1 → backup2 → backup3 → eski tek yedek). */
export function loadBackupSnapshot() {
  const key = storageKey();
  const slots = BACKUP_SLOTS.map((slot) => `${key}${slot}`).concat(`${key}::backup`);
  for (const slot of slots) {
    try {
      const raw = localStorage.getItem(slot);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed?.player) return parsed;
    } catch {
      // Bozuk yedek atlanır, bir sonraki denenir.
    }
  }
  return null;
}

export function loadSnapshotFrom(key) {
  return readEntry(key);
}

/** Yuva kaydının kısa özeti (yoksa null). */
export function snapshotSummary(key) {
  const player = readEntry(key);
  if (!player) return null;
  return { name: player.name, cls: player.cls, level: player.level };
}

export function loadSnapshot() {
  const key = storageKey();
  const own = readEntry(key);
  if (own) return own;
  // Hesapsız oynanmış eski kayıt yalnızca ilk hesaba devredilir.
  return canInheritLegacy(key) ? readEntry(SAVE_KEY) : null;
}

export function hasSnapshot() {
  return !!loadSnapshot();
}

export function clearSnapshot() {
  const key = storageKey();
  try {
    localStorage.removeItem(key);
    // Karakter sıfırlanınca eski yedekler de silinir: "sıfırla" sonrası
    // eski ilerleme beklenmedik şekilde geri gelmez.
    for (const slot of BACKUP_SLOTS) localStorage.removeItem(`${key}${slot}`);
    localStorage.removeItem(`${key}::backup`);
  } catch (error) {
    console.warn('Kayıt silinemedi:', error);
  }
}
