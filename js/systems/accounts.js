/**
 * Yerel hesap sistemi.
 *
 * Hesaplar ve şifre özetleri tarayıcıda (localStorage) saklanır; her hesabın
 * kendi kayıt dosyası vardır. Şifreler düz metin tutulmaz: tarayıcı destekliyorsa
 * SHA-256 ile özetlenir.
 */

const ACCOUNTS_KEY = 'pixelrealm.accounts.v1';
const SAVE_BASE = 'pixelrealm.save.v1';
// GM (yönetici) hesapları: bu adlarla açılan hesaplar test panelini açar.
const GM_NAMES = new Set(['gm', 'admin']);
const GM_PASSWORD = 'gm1234';
let activeUser = null;

function emptyStore() {
  return { users: {}, last: null };
}

function readStore() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.users) return emptyStore();
    return { users: parsed.users, last: parsed.last || null };
  } catch (error) {
    console.warn('Hesap listesi okunamadı:', error);
    return emptyStore();
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(store));
    return true;
  } catch (error) {
    console.warn('Hesap listesi yazılamadı:', error);
    return false;
  }
}

function normalizeName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

function isGmName(name) {
  return GM_NAMES.has(normalizeName(name).toLowerCase());
}

/** Aktif (veya verilen) hesap GM mi? */
export function isGmUser(user = activeUser) {
  const key = normalizeName(user).toLowerCase();
  if (!key) return false;
  if (GM_NAMES.has(key)) return true;
  return !!readStore().users[key]?.gm;
}

export function gmQuickCredentials() {
  return { user: 'gm', password: GM_PASSWORD };
}

export function validateUserName(name) {
  const value = normalizeName(name);
  // GM hesapları kısa ad kullanabilir (ör. "gm"); normal adlar 3+ karakter.
  if (isGmName(value)) return { ok: true, value };
  if (!/^[\p{L}0-9_]{3,16}$/u.test(value)) {
    return { ok: false, message: 'Kullanıcı adı 3-16 karakter olmalı; harf, rakam veya _ kullan.' };
  }
  return { ok: true, value };
}

export function validatePassword(password) {
  const value = String(password || '');
  if (value.length < 4) return { ok: false, message: 'Şifre en az 4 karakter olmalı.' };
  if (value.length > 64) return { ok: false, message: 'Şifre en fazla 64 karakter olabilir.' };
  return { ok: true, value };
}

async function hashPassword(user, password) {
  const text = `pixelrealm:v1:${user.toLowerCase()}:${password}`;
  try {
    if (globalThis.crypto?.subtle) {
      const bytes = new TextEncoder().encode(text);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    }
  } catch (error) {
    console.warn('Şifre özeti için kripto kullanılamadı:', error);
  }
  // Kripto yoksa (çok eski tarayıcı) basit bir karma kullanılır.
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a${(hash >>> 0).toString(16)}`;
}

/** Bu hesabın kayıt anahtarı; misafirde eski anahtar korunur. */
export function saveKeyFor(user = activeUser) {
  return user ? `${SAVE_BASE}::${String(user).toLowerCase()}` : SAVE_BASE;
}

const LEGACY_OWNER_KEY = 'pixelrealm.legacyOwner.v1';

/**
 * Hesapsız oynanmış eski kaydı devralacak hesabın kayıt anahtarı.
 * Yalnızca ilk açılan hesap bu kaydı devralır; sonraki hesaplar sıfırdan başlar.
 */
export function legacyOwnerKey() {
  try {
    return localStorage.getItem(LEGACY_OWNER_KEY);
  } catch {
    return null;
  }
}

function claimLegacyOwner(userKey) {
  try {
    if (!localStorage.getItem(LEGACY_OWNER_KEY)) {
      localStorage.setItem(LEGACY_OWNER_KEY, `${SAVE_BASE}::${userKey}`);
    }
  } catch (error) {
    console.warn('Eski kaydın sahibi yazılamadı:', error);
  }
}

export function accountNames() {
  return Object.keys(readStore().users);
}

export async function createAccount({ user, password }) {
  const nameCheck = validateUserName(user);
  if (!nameCheck.ok) return nameCheck;
  const passCheck = validatePassword(password);
  if (!passCheck.ok) return passCheck;
  const store = readStore();
  const key = nameCheck.value.toLowerCase();
  if (store.users[key]) {
    return { ok: false, message: 'Bu kullanıcı adı zaten alınmış. Giriş yapmayı dene.' };
  }
  // İlk hesap, hesapsız oynanmış eski kaydı devralır; yeni hesaplar devralmaz.
  const isFirstAccount = Object.keys(store.users).length === 0;
  const passHash = await hashPassword(nameCheck.value, passCheck.value);
  store.users[key] = {
    user: nameCheck.value,
    pass: passHash,
    createdAt: Date.now(),
    gm: isGmName(nameCheck.value),
  };
  store.last = nameCheck.value;
  if (!writeStore(store)) return { ok: false, message: 'Hesap kaydedilemedi (tarayıcı depolaması kapalı olabilir).' };
  if (isFirstAccount) claimLegacyOwner(key);
  activeUser = nameCheck.value;
  return { ok: true, user: activeUser };
}

export async function loginAccount({ user, password }) {
  const nameCheck = validateUserName(user);
  const passCheck = validatePassword(password);
  if (!nameCheck.ok) return nameCheck;
  if (!passCheck.ok) return { ok: false, message: 'Şifreni gir.' };
  const store = readStore();
  const key = nameCheck.value.toLowerCase();
  const account = store.users[key];
  if (!account) return { ok: false, message: 'Böyle bir hesap yok. Önce hesap oluştur.' };
  const passHash = await hashPassword(account.user, passCheck.value);
  if (passHash !== account.pass) return { ok: false, message: 'Şifre hatalı.' };
  // Eski kayıtlarda GM bayrağı yoksa adına göre tamamlanır.
  if (isGmName(account.user) && !account.gm) account.gm = true;
  store.last = account.user;
  writeStore(store);
  activeUser = account.user;
  return { ok: true, user: activeUser };
}

export function currentUser() {
  return activeUser;
}

export function restoreLastUser() {
  const store = readStore();
  return store.last || null;
}

export function logout() {
  activeUser = null;
}

export function accountExists(user) {
  const name = normalizeName(user).toLowerCase();
  return !!readStore().users[name];
}
