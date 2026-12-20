import { currentUser, validateUserName } from './accounts.js';

/**
 * Arkadaş listesi.
 *
 * Kayıtlar hesap kimliğine (kullanıcı adının küçük harfli biçimi) bağlıdır;
 * karakter adı yalnızca gösterim içindir ve çevrimiçi oyuncudan tazelenir.
 * Liste `player.progress.friends` içinde tutulur ve kayıtla birlikte saklanır.
 */

export const FRIEND_LIMIT = 30;
const NAME_MAX = 20;

/** Hesap kimliğinin karşılaştırma anahtarı (accounts.js ile aynı kural). */
export function friendKey(user) {
  return String(user ?? '').trim().toLowerCase();
}

function displayName(value, fallback) {
  const clean = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, NAME_MAX);
  return clean || fallback;
}

function storeOf(player) {
  if (!player || typeof player !== 'object') return null;
  if (!player.progress || typeof player.progress !== 'object') player.progress = {};
  if (!Array.isArray(player.progress.friends)) player.progress.friends = [];
  return player.progress.friends;
}

/**
 * Kayıtlı listeyi doğrular: geçersiz/bozuk satırları ve yinelenen hesap
 * kimliklerini atar, eksik alanları tamamlar. Değişiklik yoksa diziye dokunmaz.
 */
export function ensureFriends(player) {
  const store = storeOf(player);
  if (!store) return [];
  const seen = new Set();
  const list = [];
  for (const entry of store) {
    const rawUser = typeof entry === 'string' ? entry : entry?.user;
    const key = friendKey(rawUser);
    if (!key || seen.has(key) || !validateUserName(key).ok) continue;
    seen.add(key);
    const stamp = Number(entry?.addedAt);
    list.push({
      user: key,
      name: displayName(typeof entry === 'object' ? entry?.name : '', key),
      addedAt: Number.isFinite(stamp) && stamp > 0 ? stamp : 0,
    });
  }
  if (JSON.stringify(list) !== JSON.stringify(store)) {
    player.progress.friends = list;
    return list;
  }
  return store;
}

export function isFriend(player, user) {
  const key = friendKey(user);
  return !!key && ensureFriends(player).some((friend) => friend.user === key);
}

/**
 * Hesap adıyla arkadaş ekler. Kendi hesabını, geçersiz adları, yinelenenleri
 * ve dolu listeyi reddeder.
 */
export function addFriend(player, { user, name } = {}, selfUser = currentUser()) {
  const check = validateUserName(user);
  if (!check.ok) return { ok: false, code: 'invalid', message: check.message };
  const key = friendKey(check.value);
  if (selfUser && friendKey(selfUser) === key) {
    return { ok: false, code: 'self', message: 'Kendini arkadaş olarak ekleyemezsin.' };
  }
  const list = ensureFriends(player);
  if (list.some((friend) => friend.user === key)) {
    return { ok: false, code: 'exists', message: `${key} zaten arkadaş listende.` };
  }
  if (list.length >= FRIEND_LIMIT) {
    return { ok: false, code: 'full', message: `Arkadaş listesi dolu (en fazla ${FRIEND_LIMIT}).` };
  }
  const friend = { user: key, name: displayName(name, key), addedAt: Date.now() };
  list.push(friend);
  return { ok: true, friend };
}

export function removeFriend(player, user) {
  const key = friendKey(user);
  const list = ensureFriends(player);
  const index = list.findIndex((friend) => friend.user === key);
  if (index < 0) return { ok: false, message: 'Bu hesap arkadaş listende yok.' };
  const [friend] = list.splice(index, 1);
  return { ok: true, friend };
}

/**
 * Görüntülenecek satırlar: çevrimiçiler önce, sonra ada göre. `online` bir
 * küme ya da `(user) => boolean` işlevi olabilir.
 */
export function friendRows(player, online = new Set()) {
  const isOnline = typeof online === 'function' ? online : (value) => online.has(friendKey(value));
  return ensureFriends(player)
    .map((friend) => ({ ...friend, online: !!isOnline(friend.user) }))
    .sort((a, b) =>
      Number(b.online) - Number(a.online)
      || a.name.localeCompare(b.name, 'tr')
      || a.user.localeCompare(b.user));
}

/** Aynı dünyada görünen çevrimiçi hesapların kimlik kümesi. */
export function friendsOnline(game) {
  const keys = new Set();
  for (const remote of game?.net?.remotePlayers || []) {
    const key = friendKey(remote?.account);
    if (key) keys.add(key);
  }
  return keys;
}

/** Hesap kimliğine karşılık gelen çevrimiçi oyuncu kaydı (yoksa null). */
export function friendPeer(game, user) {
  const key = friendKey(user);
  if (!key) return null;
  return (game?.net?.remotePlayers || []).find((remote) => friendKey(remote?.account) === key) || null;
}
