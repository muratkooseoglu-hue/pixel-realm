// Dokunmatik ayarları kapısı (revizyon #65).
// Düğme boyutu/saydamlık ayarları, 44 px hedefi ve CSS değişken bağlantısı.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SETTINGS_DEFAULT, normalizeSettings } from '../js/systems/settings.js';
import { TOUCH_ATTACK_REPEAT, TOUCH_DEAD_ZONE, TOUCH_OPACITY_MIN, TOUCH_SIZE_MAX, TOUCH_SIZE_MIN } from '../js/ui/touch.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const css = read('styles-extras.css');
const touch = read('js/ui/touch.js');
const settingsUi = read('js/ui/settings-ui.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

ok('varsayılanlar: 64 px düğme, 0,8 saydamlık', () => {
  assert.equal(SETTINGS_DEFAULT.touchSize, 64);
  assert.equal(SETTINGS_DEFAULT.touchOpacity, 0.8);
});

ok('boyut 56–80 aralığına kırpılır', () => {
  assert.equal(normalizeSettings({ touchSize: 40 }).touchSize, 56);
  assert.equal(normalizeSettings({ touchSize: 120 }).touchSize, 80);
  assert.equal(normalizeSettings({ touchSize: 60 }).touchSize, 60);
  assert.equal(normalizeSettings({ touchSize: '48' }).touchSize, 56);
  assert.equal(normalizeSettings({ touchSize: 63.6 }).touchSize, 64);
  assert.equal(normalizeSettings({}).touchSize, 64);
});

ok('saydamlık 0,3–1 aralığına kırpılır', () => {
  assert.equal(normalizeSettings({ touchOpacity: 0.1 }).touchOpacity, 0.3);
  assert.equal(normalizeSettings({ touchOpacity: 2 }).touchOpacity, 1);
  assert.equal(normalizeSettings({ touchOpacity: 0.5 }).touchOpacity, 0.5);
  assert.equal(normalizeSettings({ touchOpacity: '0.75' }).touchOpacity, 0.75);
  assert.equal(normalizeSettings({}).touchOpacity, 0.8);
});

ok('en küçük düğme 44 px hedefinin altına inmez', () => {
  assert.ok(TOUCH_SIZE_MIN >= 56);
  assert.ok(TOUCH_SIZE_MAX <= 96);
  assert.ok(TOUCH_SIZE_MIN - 10 >= 44, 'küçük düğme 44 px altına düşmemeli');
  assert.ok(TOUCH_OPACITY_MIN > 0 && TOUCH_OPACITY_MIN < 0.5);
});

ok('CSS değişkenleri düğme, joystick ve küçük düğmelere bağlı', () => {
  assert.match(css, /\.touch-btn \{\n  width: var\(--touch-size, 64px\); height: var\(--touch-size, 64px\);/);
  assert.match(css, /opacity: var\(--touch-opacity, 0\.8\);/);
  assert.match(css, /\.touch-btn\.small \{\n  width: calc\(var\(--touch-size, 64px\) - 10px\);/);
  assert.match(css, /width: calc\(var\(--touch-size, 64px\) \* 2\);/);
  assert.match(css, /grid-template-columns: repeat\(2, var\(--touch-size, 64px\)\);/);
});

ok('touch.js: ayarı CSS değişkenine yazar, açılışta uygular', () => {
  assert.match(touch, /export function applyTouchScale\(settings = null\)/);
  assert.match(touch, /root\.style\.setProperty\('--touch-size'/);
  assert.match(touch, /root\.style\.setProperty\('--touch-opacity'/);
  assert.match(touch, /applyTouchScale\(\);\n    this\.build\(\);/);
});

ok('ayarlar panelinde iki kaydırıcı var', () => {
  assert.match(settingsUi, /<h3>Dokunmatik<\/h3>/);
  assert.match(settingsUi, /data-set="touchSize"/);
  assert.match(settingsUi, /data-set="touchOpacity"/);
  assert.match(settingsUi, /min="56" max="80" step="4"/);
  assert.match(settingsUi, /min="0\.3" max="1" step="0\.05"/);
});

ok('kaydırıcı değişimi anında uygulanır', () => {
  assert.match(settingsUi, /if \(key === 'touchSize' \|\| key === 'touchOpacity'\) applyTouchScale\(next\);/);
  assert.match(settingsUi, /key === 'touchSize' \|\| key === 'touchOpacity'\) \{/);
  assert.match(settingsUi, /import \{ applyTouchScale \} from '\.\/touch\.js';/);
});

// --- R49: dokunmatik iyileştirmeleri ------------------------------------
ok('joystick ölü bölgesi tanımlı ve makul', () => {
  assert.ok(TOUCH_DEAD_ZONE >= 0.05 && TOUCH_DEAD_ZONE <= 0.3);
  assert.match(touch, /radius \* TOUCH_DEAD_ZONE/);
});

ok('saldırı basılı tutunca tekrarlar', () => {
  assert.ok(TOUCH_ATTACK_REPEAT > 0.05 && TOUCH_ATTACK_REPEAT < 0.4);
  assert.match(touch, /startAttackHold\(\)/);
  assert.match(touch, /setInterval\(/);
  assert.match(touch, /stopAttackHold\(\)/);
});

ok('iksir sayısı ve yetenek beklemesi rozet olarak görünür', () => {
  assert.match(touch, /touch-potion-count/);
  assert.match(touch, /touch-ability-cd/);
  assert.match(touch, /tick\(\)/);
  assert.match(read('js/game.js'), /this\.touch\?\.tick\?\.\(dt\)/);
});

ok('ölü/boş durum ve güvenli alan stilleri var', () => {
  assert.match(css, /\.touch-badge \{/);
  assert.match(css, /\.touch-btn\.is-disabled/);
  assert.match(css, /env\(safe-area-inset-bottom/);
});

console.log(`\nMOBILE_OK — ${checks} kontrol`);
