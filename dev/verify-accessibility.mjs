// Savaş okunabilirliği kapısı (revizyon #28 + #30).
// (a) Telegraf desenleri: renk körlüğünde hücum/koni/daire desenle ayrılır.
// (b) Ekran sarsıntısı 0–1 yoğunluk: açık/kapalı ikilemi yerine ölçek.
// Tarayıcı açmaz; ayar normalizasyonunu ve render/kaynak bağlantılarını doğrular.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SETTINGS_DEFAULT, normalizeSettings } from '../js/systems/settings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const render = read('js/world/render.js');
const settingsUi = read('js/ui/settings-ui.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

// ---------- #30: sarsıntı yoğunluğu ----------

ok('varsayılanlar: sarsıntı tam şiddet, desenler kapalı', () => {
  assert.equal(SETTINGS_DEFAULT.screenShake, 1);
  assert.equal(SETTINGS_DEFAULT.telegraphShapes, false);
});

ok('eski boolean ayar yoğunluğa çevrilir', () => {
  assert.equal(normalizeSettings({ screenShake: true }).screenShake, 1);
  assert.equal(normalizeSettings({ screenShake: false }).screenShake, 0);
});

ok('yoğunluk 0–1 aralığına kırpılır', () => {
  assert.equal(normalizeSettings({ screenShake: 0.35 }).screenShake, 0.35);
  assert.equal(normalizeSettings({ screenShake: 1.4 }).screenShake, 1);
  assert.equal(normalizeSettings({ screenShake: -0.5 }).screenShake, 0);
  assert.equal(normalizeSettings({ screenShake: '0.5' }).screenShake, 0.5);
});

ok('bozuk değer güvenli varsayılana döner', () => {
  assert.equal(normalizeSettings({ screenShake: undefined }).screenShake, 1);
  assert.equal(normalizeSettings({ screenShake: 'abc' }).screenShake, 1);
  assert.equal(normalizeSettings({}).screenShake, 1);
});

ok('normalize diğer ayarları bozmaz', () => {
  const next = normalizeSettings({ lowFx: true, musicVolume: 0.2 });
  assert.equal(next.lowFx, true);
  assert.equal(next.musicVolume, 0.2);
  assert.equal(next.reducedMotion, false);
});

ok('render: sarsıntı yoğunlukla çarpılır ve 0–1 kırpılır', () => {
  assert.match(render, /const shakeSetting = Number\(setting\('screenShake'\)\);/);
  assert.match(render, /const shakeIntensity = Number\.isFinite\(shakeSetting\) \? clamp\(shakeSetting, 0, 1\) : 1;/);
  assert.match(render, /const shakeAllowed = shakeIntensity > 0 && !setting\('reducedMotion'\);/);
  assert.match(render, /shakeStrength\(game\.camShake, shakeIntensity\)/);
  // Eski boolean okuma kalmamalı: ayar artık doğrudan doğruluk değeri olarak kullanılmıyor.
  assert.doesNotMatch(render, /setting\('screenShake'\) &&/);
});

// ---------- #28: telegraf desenleri ----------

ok('ayarlar panelinde sarsıntı kaydırıcısı var, boolean kutusu yok', () => {
  assert.match(settingsUi, /data-set="screenShake"/);
  assert.match(settingsUi, /type="range" min="0" max="1" step="0\.1" value="\$\{shakeValue\}"/);
  assert.doesNotMatch(settingsUi, /key: 'screenShake'/);
  assert.match(settingsUi, /if \(key === 'fontScale' \|\| key === 'screenShake' \|\| key === 'touchSize' \|\| key === 'touchOpacity'\) \{\n          value = Number\(value\);/);
});

ok('ayarlar panelinde telegraf deseni anahtarı var', () => {
  assert.match(settingsUi, /key: 'telegraphShapes', label: 'Telegraf desenleri'/);
  assert.match(settingsUi, /settings\.telegraphShapes/);
});

ok('render: desen modu ayardan okunur', () => {
  assert.match(render, /const patterns = setting\('telegraphShapes'\) === true;/);
});

ok('render: hücum şeridi oklarla işaretlenir', () => {
  const lane = render.slice(render.indexOf("w.kind === 'charge'"), render.indexOf("w.kind === 'volley'"));
  assert.ok(lane.indexOf('if (patterns)') > 0);
  assert.match(lane, /for \(let px = 34; px < length; px \+= 46\)/);
});

ok('render: koni yelpaze çizgileriyle ayrılır', () => {
  const cone = render.slice(render.indexOf("w.kind === 'volley'"), render.indexOf('const radius = w.radius || 100;'));
  assert.ok(cone.indexOf('if (patterns)') > 0);
  assert.match(cone, /Math\.cos\(angle\) \* length, Math\.sin\(angle\) \* length/);
});

ok('render: daire türleri iç desenle ayrılır (slam/zone/leap)', () => {
  const circle = render.slice(render.indexOf('const radius = w.radius || 100;'));
  assert.match(circle, /if \(w\.kind === 'slam'\) \{/);
  assert.match(circle, /} else if \(w\.kind === 'zone'\) \{/);
  assert.match(circle, /ctx\.clip\(\);/);
  // Üç tür de aynı kırmızı tonu kullanıyor; desen olmadan ayırt edilemiyordu.
  assert.ok(circle.indexOf('desen') > 0 || circle.indexOf('Desen') > 0 || circle.includes('çarpı'));
});

ok('desenler yalnızca ayar açıkken çizilir (kapalıyken eski görüntü)', () => {
  const blocks = render.match(/if \(patterns\) \{/g) || [];
  assert.equal(blocks.length, 3);
});

console.log(`\nACCESSIBILITY_OK — ${checks} kontrol`);
