/**
 * Arkadaş listesi doğrulaması: hesap kimliğiyle ekleme/çıkarma, doğrulama,
 * liste sınırı, çevrimiçi sıralama ve kayıt şemasına uyum.
 *
 *   node dev/verify-friends.mjs
 */
import {
  FRIEND_LIMIT, addFriend, ensureFriends, friendKey, friendPeer, friendRows,
  friendsOnline, isFriend, removeFriend,
} from '../js/systems/friends.js';

let checks = 0;
const failures = [];

function check(label, condition) {
  checks += 1;
  if (condition) return true;
  failures.push(label);
  return false;
}

function fakePlayer(progress = {}) {
  return { name: 'Deniz', progress };
}

// Boş oyuncuda liste kurulur.
const player = fakePlayer();
check('ensureFriends boş listeyi kurar', Array.isArray(ensureFriends(player)) && player.progress.friends.length === 0);
check('friendKey küçük harfe indirger', friendKey('  Ayla ') === 'ayla');

// Ekleme ve normalleştirme.
const added = addFriend(player, { user: ' Ayla ', name: '  Ayla  ' }, null);
check('geçerli hesap eklenir', added.ok === true && added.friend.user === 'ayla');
check('görünen ad kırpılır', added.friend.name === 'Ayla');
check('ekleme zamanı sayıdır', Number.isFinite(added.friend.addedAt) && added.friend.addedAt > 0);
check('isFriend büyük/küçük harfe duyarsız', isFriend(player, 'AYLA') === true);

const duplicate = addFriend(player, { user: 'ayla' }, null);
check('yinelenen hesap reddedilir', duplicate.ok === false && duplicate.code === 'exists');

const self = addFriend(player, { user: 'murat' }, 'Murat');
check('kendi hesabını eklemek reddedilir', self.ok === false && self.code === 'self');

const short = addFriend(player, { user: 'ab' }, null);
check('kısa hesap adı reddedilir', short.ok === false && short.code === 'invalid');
const long = addFriend(player, { user: 'a'.repeat(17) }, null);
check('uzun hesap adı reddedilir', long.ok === false && long.code === 'invalid');
const symbol = addFriend(player, { user: 'kötü ad!' }, null);
check('geçersiz karakter reddedilir', symbol.ok === false && symbol.code === 'invalid');

// Liste sınırı.
for (let i = 2; i <= FRIEND_LIMIT; i += 1) {
  addFriend(player, { user: `uyez${i}` }, null);
}
check(`liste ${FRIEND_LIMIT} kayda ulaşır`, ensureFriends(player).length === FRIEND_LIMIT);
const overflow = addFriend(player, { user: 'fazlasi' }, null);
check('dolu liste yeni kaydı reddeder', overflow.ok === false && overflow.code === 'full');

// Çıkarma.
const removed = removeFriend(player, 'Ayla');
check('arkadaş çıkarılır', removed.ok === true && removed.friend.user === 'ayla');
check('çıkarılan artık listede değil', isFriend(player, 'ayla') === false);
const missing = removeFriend(player, 'ayla');
check('olmayan kaydı çıkarmak reddedilir', missing.ok === false);

// Bozuk kayıtlar temizlenir.
const dirty = fakePlayer({
  friends: [
    'eski',
    { user: 'ESKI', name: 'Eski' },
    { user: 'boş' },
    null,
    { user: 'geçersiz!' },
    { user: 'yeni', name: '<b>Yeni</b>', addedAt: '42' },
  ],
});
const cleaned = ensureFriends(dirty);
check('bozuk satırlar atılır', cleaned.length === 3);
check('yinelenen kimlik tekilleşir', cleaned.filter((row) => row.user === 'eski').length === 1);
check('eksik ad kimliğe düşer', cleaned.find((row) => row.user === 'boş')?.name === 'boş');
check('metin zaman damgası sayıya çevrilir', cleaned.find((row) => row.user === 'yeni')?.addedAt === 42);

// Çevrimiçi durum ve sıralama.
const sortPlayer = fakePlayer({
  friends: [
    { user: 'zeynep', name: 'Zeynep' },
    { user: 'bora', name: 'Bora' },
    { user: 'ayla', name: 'Ayla' },
  ],
});
const rows = friendRows(sortPlayer, new Set(['zeynep']));
check('çevrimiçi bayrağı işaretlenir', rows[0].user === 'zeynep' && rows[0].online === true);
check('çevrimiçi kayıt en üstte', rows[0].user === 'zeynep');
check('çevrimdışılar ada göre sıralanır', rows[1].user === 'ayla' && rows[2].user === 'bora');
const fnRows = friendRows(sortPlayer, (user) => user === 'bora');
check('işlev biçiminde çevrimiçi ölçütü çalışır', fnRows[0].user === 'bora');

// Ağdan gelen çevrimiçi hesaplar.
const game = {
  net: {
    remotePlayers: [
      { id: 'p1', name: 'Ayla', account: 'Ayla', level: 12, clsName: 'Savaşçı' },
      { id: 'p2', name: 'Konuk', account: '' },
      { id: 'p3', name: 'Bora', account: 'bora', level: 5, clsName: 'Okçu' },
    ],
  },
};
const online = friendsOnline(game);
check('çevrimiçi hesaplar toplanır', online.has('ayla') && online.has('bora'));
check('boş hesap kimliği yok sayılır', online.size === 2);
check('arkadaşın çevrimiçi kaydı bulunur', friendPeer(game, 'BORA')?.id === 'p3');
check('olmayan arkadaşın kaydı null', friendPeer(game, 'zeynep') === null);
const onlineRows = friendRows(sortPlayer, online);
check('arkadaş listesi ağ durumunu yansıtır', onlineRows[0].online === true && onlineRows[0].user === 'ayla');

// Kayıt şeması: progress bütünüyle saklanır, liste geri yüklenebilir.
const roundTrip = JSON.parse(JSON.stringify({ progress: sortPlayer.progress }));
check('liste kayıt JSON’unda korunur', roundTrip.progress.friends.length === 3);
check('geri yüklenen liste doğrulanır', ensureFriends({ progress: roundTrip.progress }).length === 3);

if (failures.length) {
  console.error(`FRIENDS_FAIL ${failures.length}/${checks}`);
  for (const label of failures) console.error(` - ${label}`);
  process.exit(1);
}
console.log(`FRIENDS_OK ${checks} kontrol`);
