// Sohbet/savaş günlüğü süzgeci kapısı (revizyon #17).
// Kanal eşlemesini, süzgeç davranışını ve ChatUI bağlantılarını doğrular.
// Tarayıcı açmaz.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  LOG_FILTERS, channelMatches, filterMessages, matchesFilter, messageChannel,
} from '../js/systems/log-filter.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const msg = (type, text = '') => ({ type, text });

ok('süzgeç kanalları tanımlı ve Tümü başta', () => {
  assert.deepEqual(LOG_FILTERS.map((entry) => entry.id),
    ['all', 'combat', 'loot', 'level', 'social', 'market', 'system']);
  assert.equal(LOG_FILTERS[0].label, 'Tümü');
  for (const entry of LOG_FILTERS) assert.ok(entry.label.length > 0);
});

ok('mesaj türü kanala eşlenir', () => {
  assert.equal(messageChannel(msg('player', 'Selam')), 'social');
  assert.equal(messageChannel(msg('bot', 'Selam')), 'social');
  assert.equal(messageChannel(msg('market', 'Yeni ilan')), 'market');
  assert.equal(messageChannel(msg('loot', 'Kurt dişi düştü')), 'loot');
  assert.equal(messageChannel(msg('level', '2. seviyeye ulaştı')), 'level');
  assert.equal(messageChannel(msg('system', 'Bir şey oldu')), 'system');
  assert.equal(messageChannel(undefined), 'system');
});

ok('sistem etiketleri savaş/ganimet/seviye kanalına düşer', () => {
  const cases = [
    ['[Av] Gölge Kurt ortaya çıktı!', 'combat'],
    ['[Zindan] Kript temizlendi!', 'combat'],
    ['[Arena] Kadim Arena açıldı.', 'combat'],
    ['[Dünya Bossu] Kapı mühürlü.', 'combat'],
    ['[Gizli İn] İn ağzından çıktın.', 'combat'],
    ['[Nadir Av] Kanlı Yele görüldü!', 'combat'],
    ['[Miras] Sandık açıldı.', 'loot'],
    ['[Unvan] Yeni unvan kazandın', 'level'],
    ['[Kilometre Taşı] 10 av tamam', 'level'],
    ['[Günlük] Görev tamamlandı', 'level'],
    ['[Demirci] Basım başarısız', 'system'],
    ['[Klan] Lonca kuruldu', 'system'],
  ];
  for (const [text, expected] of cases) {
    assert.equal(messageChannel(msg('system', text)), expected, text);
  }
  // Etiket boşluk ve büyük/küçük harf duyarsız okunur (Türkçe İ/ı dahil).
  assert.equal(messageChannel(msg('system', '  [AV] x')), 'combat');
  assert.equal(messageChannel(msg('system', '[GİZLİ İN] x')), 'combat');
  assert.equal(messageChannel(msg('system', '[kilometre taşı] x')), 'level');
});

ok('kanal karşılaştırması ve süzgeç doğru', () => {
  assert.equal(channelMatches('combat', 'all'), true);
  assert.equal(channelMatches('combat', undefined), true);
  assert.equal(channelMatches('combat', 'combat'), true);
  assert.equal(channelMatches('combat', 'loot'), false);
  assert.equal(matchesFilter(msg('loot', 'x'), 'loot'), true);
  assert.equal(matchesFilter(msg('loot', 'x'), 'combat'), false);
});

ok('geçmiş süzülürken bozulmaz', () => {
  const messages = [
    msg('system', '[Av] kurt'),
    msg('loot', 'eşya düştü'),
    msg('player', 'selam'),
    msg('system', '[Unvan] yeni'),
  ];
  const combat = filterMessages(messages, 'combat');
  assert.equal(combat.length, 1);
  assert.equal(filterMessages(messages, 'all').length, 4);
  assert.equal(messages.length, 4);
  assert.deepEqual(filterMessages(undefined, 'all'), []);
});

ok('chat-ui.js: süzgeç kutusu ve satır kanalı bağlı', () => {
  const source = read('js/ui/chat-ui.js');
  assert.match(source, /from '\.\.\/systems\/log-filter\.js';/);
  assert.match(source, /id = 'chat-filter'/);
  assert.match(source, /line\.dataset\.channel = messageChannel\(message\);/);
  assert.match(source, /this\.filter = select\.value;/);
  assert.match(source, /classList\.toggle\('is-filtered', !channelMatches\(line\.dataset\.channel, this\.filter\)\)/);
  // Süzgeç yalnızca görünürlük: mesaj listesine filtre uygulanmıyor.
  assert.ok(!/chat\.messages\s*=/.test(source));
});

ok('stiller: seçim kutusu ve gizli satır tanımlı', () => {
  const css = read('styles.css');
  assert.match(css, /\.chat-filter \{/);
  assert.match(css, /\.chat-line\.is-filtered \{ display: none; \}/);
});

console.log(`\nLOG_OK — ${checks} kontrol`);
