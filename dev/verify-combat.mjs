/**
 * Savaş hissi (kombo döngüsü) regresyon kapısı.
 *
 * Kontroller: dört adımlı saldırı döngüsü + bitirici, her adımın kendine özgü
 * yay/ağırlık/sarsıntı/sesi, silah profilleri, gövde animasyonunun adım
 * süresini kullanması, HUD adım göstergesi ve hasar formülünün değişmemesi.
 *
 * Çalıştırma: node dev/verify-combat.mjs
 */
import fs from 'node:fs';
import {
  COMBO_CYCLE, COMBO_STEPS, strikeStep, strikeVisual, weaponStrikeProfile,
} from '../js/systems/combo.js';
import { COMBAT, comboMultiplier } from '../js/systems/balance.js';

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

const player = (kind, cls = 'warrior') => ({
  cls,
  equipment: { weapon: kind ? { kind } : null },
});

const range = (values) => Math.max(...values) - Math.min(...values);

// ---- 1. Döngü tanımı ----
check('beş adım tanımlı (dört vuruş + bitirici)', COMBO_STEPS.length === 5, String(COMBO_STEPS.length));
check('döngü uzunluğu dört', COMBO_CYCLE === 4, String(COMBO_CYCLE));
check('adım kimlikleri benzersiz', new Set(COMBO_STEPS.map((s) => s.id)).size === COMBO_STEPS.length);
check('adım adları benzersiz', new Set(COMBO_STEPS.map((s) => s.name)).size === COMBO_STEPS.length);
check('adımlar 1..5 numaralı', COMBO_STEPS.every((s, i) => s.index === i + 1));
check('bitirici son adımdır', COMBO_STEPS[COMBO_STEPS.length - 1].finisher === true);

// ---- 2. Her adım gerçekten farklı hissettiriyor ----
const cycle = COMBO_STEPS.slice(0, COMBO_CYCLE);
check('dört adımın yay açısı farklı', new Set(cycle.map((s) => s.arc)).size === COMBO_CYCLE,
  cycle.map((s) => s.arc).join(' / '));
check('dört adımın yarıçapı farklı', new Set(cycle.map((s) => s.radius)).size === COMBO_CYCLE);
check('dört adımın yön/sapması farklı', new Set(cycle.map((s) => `${s.dir}:${s.lift}:${s.spread}`)).size === COMBO_CYCLE);
check('dört adımın süresi farklı', new Set(cycle.map((s) => s.duration)).size === COMBO_CYCLE);
check('adımların sesi en az iki çeşit', new Set(COMBO_STEPS.map((s) => s.sound)).size >= 2);
check('sarsıntı adım adım artar', cycle.every((s, i) => i === 0 || s.shake > cycle[i - 1].shake),
  cycle.map((s) => s.shake).join(' < '));
check('vuruş donması adım adım artar', cycle.every((s, i) => i === 0 || s.hitStop > cycle[i - 1].hitStop));
check('bitirici en ağır adım', COMBO_STEPS.every((s) => s.finisher || (
  s.weight < COMBO_STEPS[4].weight && s.shake < COMBO_STEPS[4].shake && s.hitStop < COMBO_STEPS[4].hitStop
)));
check('döner vuruş ve bitirici ek yay açar', COMBO_STEPS.find((s) => s.id === 'spin').swirl === true
  && COMBO_STEPS.find((s) => s.id === 'finish').swirl === true);

// ---- 3. Sayaç zinciri ----
const counter = {};
const order = [0, 1, 2, 3, 4].map(() => strikeStep(counter).id);
check('sayaç kesik → ters → döner → yükselen → kesik sırasını izler',
  order.join(',') === 'cut,back,spin,rise,cut', order.join(' → '));
check('sayaç adımı oyuncuya yazılır', counter.comboStep >= 1 && counter.attackStep === 'cut');
check('bitirici sayacı bozmadan son adımı verir', (() => {
  const fresh = {};
  const step = strikeStep(fresh, true);
  return step.id === 'finish' && fresh.comboStep === 5 && fresh.attackStep === 'finish';
})());

// ---- 4. Silah profilleri ----
check('kılıç yay çizer', weaponStrikeProfile(player('sword')).type === 'slash');
check('balta kılıçtan ağır', weaponStrikeProfile(player('axe')).weight > weaponStrikeProfile(player('sword')).weight);
check('topuz temas patlaması bırakır', weaponStrikeProfile(player('mace')).type === 'impact');
check('yay ok fırlatır', weaponStrikeProfile(player('bow')).type === 'arrow');
check('asa mermi gönderir', weaponStrikeProfile(player('staff')).type === 'orb');
check('silahsız oyuncu sınıfına göre iz alır',
  weaponStrikeProfile({ cls: 'ranger', equipment: {} }).type === 'arrow'
  && weaponStrikeProfile({ cls: 'warrior', equipment: {} }).type === 'slash');

// ---- 5. Görsel birleştirme ----
const sword = player('sword');
const visuals = COMBO_STEPS.map((step) => strikeVisual(sword, step));
check('yakın dövüş ağırlığı adımla büyür', visuals.every((v, i) => i === 0 || v.weight > visuals[i - 1].weight));
// Yükselen darbe bilinçli olarak dardır; her adımın yarıçapı kendine özgüdür.
check('yakın dövüş yarıçapı her adımda farklı', new Set(visuals.slice(0, COMBO_CYCLE).map((v) => v.radius)).size === COMBO_CYCLE);
check('bitirici yayı en geniş', visuals[4].radius > visuals[0].radius * 1.2);
check('yay profili adımla tür değiştirmez', COMBO_STEPS.every((step) => (
  strikeVisual(player('bow'), step).type === 'arrow'
)));
check('menzilli adımda ikinci iz yalnızca döner/bitiricide', (() => {
  const bow = player('bow');
  const trail = COMBO_STEPS.map((step) => strikeVisual(bow, step).trail);
  return trail[0] === 1 && trail[2] > 1 && trail[4] > trail[2];
})());
check('swirl yalnızca yakın dövüşte açılır', strikeVisual(player('bow'), COMBO_STEPS[2]).swirl === false
  && strikeVisual(player('sword'), COMBO_STEPS[2]).swirl === true);

// ---- 6. Ses ve HUD bağlantısı ----
const audio = read('js/systems/audio.js');
const game = read('js/game.js');
const render = read('js/world/render.js');
const hud = read('js/ui/hud.js');
const html = read('index.html');
const css = read('styles-extras.css');
check('savurma sesleri tanımlı', audio.includes('swing:') && audio.includes('swingHeavy:') && audio.includes('finisher:'));
check('savurma sesleri kısıtlı (throttle)', audio.includes('swing: 0.05') && audio.includes('finisher: 0.2'));
check('oyun kombo modülünü kullanır', game.includes("from './systems/combo.js'") && game.includes('strikeStep(player, finisher, this.attackInput())'));
check('eski tek profil fonksiyonu kaldırıldı', !game.includes('function basicStrikeFx'));
check('oyun adım süresini animasyona yazar', game.includes('player.attackAnimMax = step.duration'));
check('oyun adım sesini silah katmanıyla çalar', game.includes('strikeSoundLayers(player, step)'));
check('vuruş donması adımdan, sarsıntı merkezî yardımcıdan gelir',
  game.includes('step.hitStop') && game.includes("from './systems/shake.js'") && game.includes('setShake(this, 2.6'));
check('döner vuruş ayrı efekt üretir', game.includes("type: 'swirl'"));
check('gövde animasyonu adım süresini kullanır', render.includes('player.attackAnimMax || 0.18') && render.includes('player.swingArc'));
check('çizim tarafı swirl efektini tanır', render.includes("fx.type === 'swirl'"));
check('HUD adım etiketi ve noktaları bağlı', hud.includes('COMBO_STEPS') && hud.includes('comboPips') && hud.includes('comboStep'));
check('HUD bitirici vurgusu var', hud.includes("classList.toggle('finisher'"));
check('HTML kombo etiketi ve nokta kapsayıcısı taşır', html.includes('id="combo-step"') && html.includes('id="combo-pips"'));
check('CSS adım noktalarını biçimler', css.includes('.combo-chip .combo-pips i.on') && css.includes('.combo-chip.finisher'));

// ---- 7. Bilinen tuzaklar (regresyon) ----
check('bitiriciden sonra zincir düz kesikle başlar', (() => {
  const p = {};
  strikeStep(p, false);
  strikeStep(p, false);
  strikeStep(p, false);
  strikeStep(p, false);
  strikeStep(p, true);
  return strikeStep(p, false).id === 'cut';
})());
check('kombo penceresi kapanınca adım ve sayaç sıfırlanır', game.includes('this.player.comboStep = 0')
  && game.includes('this.player.strikeCount = 0'));
check('yetenek vuruşu önceki adımın animasyonunu miras almaz',
  game.includes('player.attackAnimMax = 0.18') && game.includes('player.swingArc = 0.55')
  && game.includes('player.swingDir = null'));
check('gövde yönü ile efekt yayı aynı kaynaktan', game.includes('player.swingDir = step.dir')
  && render.includes('player.swingDir ??'));
check('gövde yayı tam daireye dönmez', render.includes('Math.min(1.1, player.swingArc'));
check('HUD bitirici sınıfını adım bayrağından okur', hud.includes("step.finisher === true"));

// ---- 8. Denge değişmedi ----
check('kombo hasar çarpanı aynı', COMBAT.comboDamage === 0.06 && comboMultiplier(5) === 1.3);
check('bitirici hasar koşulu korunur', game.includes('const finisher = power === 1 && this.combo.stacks === 4;'));
check('kombo modülü dış bağımlılık almaz', (() => {
  const source = read('js/systems/combo.js');
  const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
  return imports.every((path) => path.startsWith('.'));
})());

console.log(failed ? `COMBAT_FAIL (${failed})` : `COMBAT_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
