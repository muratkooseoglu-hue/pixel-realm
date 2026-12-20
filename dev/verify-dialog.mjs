/**
 * Oyun içi onay diyaloğu kapısı.
 *
 * Tarayıcının `window.confirm` kutusu sekmeyi kilitler ve oyun arayüzünün
 * dışında görünür. Bu kontrol, `js/ui` altında yerel kutu kalmadığını ve
 * diyaloğun erişilebilirlik/klavye sözleşmesini koruduğunu doğrular.
 *
 * Çalıştırma: node dev/verify-dialog.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const uiDir = new URL('../js/ui/', import.meta.url);
const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`ok   ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed += 1;
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// ---- 1. Yerel kutu kalmadı mı? ----
const files = fs.readdirSync(uiDir).filter((name) => name.endsWith('.js'));
const offenders = files.filter((name) => /\b(?:window\.)?(?:confirm|alert|prompt)\s*\(/.test(fs.readFileSync(new URL(name, uiDir), 'utf8')));
check('arayüzde tarayıcı onay kutusu kalmadı', offenders.length === 0, offenders.join(', ') || 'temiz');

// ---- 2. Modül sözleşmesi ----
const dialog = read('js/ui/dialog.js');
check('diyalog Promise döndürür', dialog.includes('export function confirmAction') && dialog.includes('new Promise'));
check('diyalog HUD katmanına eklenir', dialog.includes("document.getElementById('hud')") && dialog.includes("className = 'modal game-dialog hidden'"));
check('erişilebilir diyalog rolleri var', dialog.includes('aria-modal') && dialog.includes('aria-labelledby') && dialog.includes('aria-describedby'));
check('Escape vazgeçer', dialog.includes("event.code === 'Escape'"));
check('Enter onaylar', dialog.includes("event.code === 'Enter'"));
check('Tab iki düğme arasında döner', dialog.includes("event.code === 'Tab'") && dialog.includes('focus()'));
check('tuşlar oyuna sızmaz', dialog.includes('event.stopPropagation()') && dialog.includes("addEventListener('keydown', onKey, true)"));
check('iki kutu üst üste açılmaz', dialog.includes('const queue = []') && dialog.includes('function pump()'));
check('odak açan öğeye geri döner', dialog.includes('lastFocus?.focus?.()'));
check('yıkıcı işlemde güvenli düğme odaklanır', dialog.includes("options.tone === 'danger'"));
check('karartmaya tıklamak vazgeçer', dialog.includes('event.target === host'));

// ---- 3. Çağrı yerleri ----
const hud = read('js/ui/hud.js');
const forgeUi = read('js/ui/forge-ui.js');
const settings = read('js/ui/settings-ui.js');
check('sıfırlama oyun içi diyaloğu kullanır', hud.includes('confirmAction({') && hud.includes("title: 'Karakteri sıfırla'"));
check('riskli basım onayı oyun içinde', forgeUi.includes("title: 'Riskli basım'") && forgeUi.includes("tone: 'warn'"));
check('eritme onayı oyun içinde', forgeUi.includes("title: 'Eşyayı erit'") && forgeUi.includes("tone: 'danger'"));
check('kayıt içe aktarma onayı oyun içinde', settings.includes("title: 'Kayıt içe aktar'"));

// ---- 4. Stiller ----
const css = read('styles-extras.css');
check('diyalog stilleri var', css.includes('.game-dialog') && css.includes('.dialog-card'));
check('diğer panellerin üstünde çizilir', /\.game-dialog\s*\{[^}]*z-index:\s*120/.test(css));
check('uyarı ve tehlike tonları stillenir', ['warn', 'danger'].every((tone) => css.includes(`data-tone="${tone}"`)));
check('başlık ve metin ölçeği HUD ile aynı', css.includes('.dialog-card') && css.includes('zoom: var(--ui-scale, 1)'));
check('odak halkası görünür', css.includes('.dialog-actions .btn:focus-visible'));
check('metin satır sonlarını korur', css.includes('.dialog-message') && css.includes('white-space: pre-line'));

console.log(`\n${failed ? 'DIALOG_FAIL' : 'DIALOG_OK'} (${passed}/${passed + failed})`);
if (failed) process.exit(1);
