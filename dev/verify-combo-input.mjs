// Kombo girdisi kapısı (revizyon #68–#70): yönle açılan kombo adımları,
// savuruş kilidi + animasyon iptali, silaha özel iz ve katmanlı vuruş sesi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  COMBO_STEPS, OPENERS, openerKey, openerStep, strikeSoundLayers, strikeStep,
  trailProfile, weaponKind,
} from '../js/systems/combo.js';
import { LOCK_RATIO, cancelSwing, swingLockOf } from '../js/systems/feel.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const gameSrc = read('js/game.js');
const renderSrc = read('js/world/render.js');
const swingSrc = read('js/world/swing-fx.js');
const hudSrc = read('js/ui/hud.js');
const audioSrc = read('js/systems/audio.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

// ---- 1. Yön açılışları ----
ok('dört yön açılışı tanımlı ve birbirinden ayrı', () => {
  const keys = Object.keys(OPENERS);
  assert.deepEqual(keys.sort(), ['back', 'forward', 'left', 'right']);
  assert.equal(new Set(keys.map((key) => OPENERS[key].id)).size, 4);
  assert.equal(new Set(keys.map((key) => OPENERS[key].name)).size, 4);
  for (const key of keys) {
    assert.ok(OPENERS[key].name.length > 0);
    assert.ok(OPENERS[key].weight > 0.5 && OPENERS[key].weight < 2);
  }
});

ok('yön anahtarı dikey hareketi önce okur', () => {
  assert.equal(openerKey({ x: 0, y: -1 }), 'forward');
  assert.equal(openerKey({ x: 0, y: 1 }), 'back');
  assert.equal(openerKey({ x: 1, y: 0 }), 'right');
  assert.equal(openerKey({ x: -1, y: 0 }), 'left');
  assert.equal(openerKey({ x: 1, y: -1 }), 'forward');
  assert.equal(openerKey({ x: -1, y: 1 }), 'back');
  assert.equal(openerKey({ x: 0, y: 0 }), null);
  assert.equal(openerKey(null), null);
  assert.equal(openerKey(undefined), null);
});

ok('nötr girdi taban adımı olduğu gibi bırakır', () => {
  const base = COMBO_STEPS[0];
  assert.equal(openerStep(base, null), base);
  assert.equal(openerStep(base, { x: 0, y: 0 }), base);
  assert.equal(openerStep(null, { x: 0, y: -1 }), null);
});

ok('açılış adımı paylaşılan tabloyu değiştirmez', () => {
  const base = COMBO_STEPS[0];
  const opened = openerStep(base, { x: 0, y: -1 });
  assert.equal(base.id, 'cut');
  assert.equal(base.arc, 0.55);
  assert.equal(COMBO_STEPS[0].name, 'Düz Kesik');
  assert.equal(opened.id, 'thrust');
  assert.equal(opened.index, base.index);
  assert.equal(opened.duration, base.duration);
  assert.equal(opened.hitStop, base.hitStop);
  assert.equal(opened.finisher, false);
  assert.equal(opened.opener, 'forward');
  assert.notEqual(opened, base);
});

ok('zincirin yalnızca ilk vuruşu yönle açılır', () => {
  const player = {};
  const first = strikeStep(player, false, { x: 1, y: 0 });
  const second = strikeStep(player, false, { x: 1, y: 0 });
  assert.equal(first.id, 'cleaveR');
  assert.equal(second.id, 'back');
  assert.equal(player.attackStepName, 'Ters Kesik');
});

ok('bitirici yön girdisini yok sayar', () => {
  const player = { strikeCount: 4 };
  const step = strikeStep(player, true, { x: 0, y: -1 });
  assert.equal(step.id, 'finish');
  assert.equal(step.finisher, true);
  assert.equal(player.strikeCount, 0);
});

// ---- 2. Kilit ve animasyon iptali ----
ok('kilit süresi adım süresinden türetilir ve animasyondan kısadır', () => {
  assert.equal(LOCK_RATIO, 0.5);
  assert.equal(swingLockOf(COMBO_STEPS[0]), 0.067);
  assert.equal(swingLockOf(COMBO_STEPS[4]), 0.186);
  for (const step of COMBO_STEPS) {
    const lock = swingLockOf(step);
    assert.ok(lock > 0 && lock < step.duration, `${step.id} kilidi`);
  }
  assert.equal(swingLockOf(null), 0);
  assert.equal(swingLockOf({ duration: 0 }), 0);
  assert.equal(swingLockOf({ duration: 0.2 }), 0.1);
  assert.equal(swingLockOf({ duration: 0.2, lock: 5 }), 0.2);
});

ok('kilit dolmadan iptal reddedilir', () => {
  const player = { attackAnim: 0.2, swingLock: 0.1 };
  assert.equal(cancelSwing(player), false);
  assert.equal(player.attackAnim, 0.2);
  assert.equal(player.swingLock, 0.1);
});

ok('kilit dolunca animasyon kesilir, kilit sıfırlanır', () => {
  const player = { attackAnim: 0.2, swingLock: 0 };
  assert.equal(cancelSwing(player), true);
  assert.ok(player.attackAnim <= 0.05);
  assert.equal(player.swingLock, 0);
  assert.ok(cancelSwing(player) === true || player.attackAnim <= 0.05); // animasyon zaten kısa
});

ok('kaçış kilidi beklemez, animasyon yoksa yine bir şey yapmaz', () => {
  const player = { attackAnim: 0.3, swingLock: 0.2 };
  assert.equal(cancelSwing(player, { force: true }), true);
  assert.ok(player.attackAnim <= 0.05);
  assert.equal(cancelSwing({ attackAnim: 0, swingLock: 0 }, { force: true }), false);
  assert.equal(cancelSwing(null), false);
});

// ---- 3. Silaha özel iz ----
const player = (kind, cls = 'warrior') => ({ cls, equipment: { weapon: kind ? { kind } : null } });

ok('iz profili silah türüne göre renk/kalınlık verir', () => {
  const sword = trailProfile(player('sword'));
  const axe = trailProfile(player('axe'));
  const bow = trailProfile(player('bow'));
  assert.equal(sword.kind, 'sword');
  assert.match(sword.color, /^#[0-9a-f]{6}$/i);
  assert.ok(axe.width > sword.width);
  assert.ok(axe.glow > sword.glow);
  assert.ok(bow.width < sword.width);
  assert.notEqual(axe.color, bow.color);
});

ok('ağır kombo adımı izi kalınlaştırır', () => {
  const base = trailProfile(player('sword'));
  const heavy = trailProfile(player('sword'), COMBO_STEPS[4]);
  assert.ok(heavy.width > base.width);
  assert.ok(heavy.glow > base.glow);
  assert.equal(heavy.alpha, base.alpha);
});

ok('kuşanım yoksa sınıf izi kullanılır', () => {
  assert.equal(weaponKind({ cls: 'ranger', equipment: {} }), 'bow');
  assert.equal(weaponKind({ cls: 'warrior', equipment: {} }), 'sword');
  assert.equal(weaponKind({ cls: 'mage', equipment: {} }), 'orb');
  assert.equal(weaponKind({ cls: 'healer', equipment: {} }), 'staff');
  assert.equal(weaponKind(null), 'orb');
  assert.ok(trailProfile({ cls: 'healer', equipment: {} }).color);
});

// ---- 4. Katmanlı ses ----
ok('silah katmanı taban sesin üstüne biner', () => {
  assert.deepEqual(strikeSoundLayers(player('sword'), COMBO_STEPS[0]), ['swing', 'metal']);
  assert.deepEqual(strikeSoundLayers(player('mace'), COMBO_STEPS[0]), ['swing', 'thud']);
  assert.deepEqual(strikeSoundLayers(player('bow'), COMBO_STEPS[0]), ['swing', 'string']);
  assert.deepEqual(strikeSoundLayers(player('relic'), COMBO_STEPS[0]), ['swing', 'chime']);
});

ok('bitirici sesi korunur, katman tekrarlanmaz', () => {
  const layers = strikeSoundLayers(player('axe'), COMBO_STEPS[4]);
  assert.equal(layers[0], 'finisher');
  assert.equal(new Set(layers).size, layers.length);
  assert.deepEqual(strikeSoundLayers(player('axe'), null), ['swing', 'thud']);
  assert.deepEqual(strikeSoundLayers(null, COMBO_STEPS[0]), ['swing', 'chime']);
});

ok('yeni ses katmanları tanımlı ve kısıtlı', () => {
  for (const name of ['metal', 'thud', 'chime', 'string']) {
    assert.ok(audioSrc.includes(`  ${name}: () => {`), `${name} tanımlı`);
  }
  assert.match(audioSrc, /metal: 0\.04, thud: 0\.05, chime: 0\.05, string: 0\.04,/);
});

// ---- 5. Oyun ve çizim bağlantıları ----
ok('game.js girdi yolunu kombo açılışına verir', () => {
  assert.match(gameSrc, /import \{[^}]*strikeSoundLayers[^}]*\} from '\.\/systems\/combo\.js';/);
  assert.match(gameSrc, /import \{ cancelSwing, perfectTiming, punchFor, recoilFor, swingLockOf \} from '\.\/systems\/feel\.js';/);
  assert.match(gameSrc, /attackInput\(\) \{\n    let x = 0;\n    let y = 0;/);
  assert.match(gameSrc, /strikeStep\(player, finisher, this\.attackInput\(\)\)/);
});

ok('game.js kilidi yazar, söndürür ve iptal eder', () => {
  assert.match(gameSrc, /player\.swingLock = swingLockOf\(step\);/);
  assert.match(gameSrc, /player\.swingLock = Math\.max\(0, \(player\.swingLock \|\| 0\) - dt\);/);
  assert.match(gameSrc, /cancelSwing\(player\);\n    \}\n    player\.bumpTimer/);
  assert.match(gameSrc, /cancelSwing\(player, \{ force: true \}\);/);
});

ok('yetenek savuruşu yalnızca kilit dolunca keser', () => {
  const at = gameSrc.indexOf('if (ready) {');
  assert.ok(at > 0);
  const block = gameSrc.slice(at, at + 260);
  assert.match(block, /cancelSwing\(player\);/);
  assert.doesNotMatch(block, /force: true/);
});

ok('oyun katmanlı sesi döngüyle çalar', () => {
  assert.match(gameSrc, /for \(const sound of strikeSoundLayers\(player, step\)\) playSfx\(sound\);/);
  assert.doesNotMatch(gameSrc, /playSfx\(step\.sound\)/);
});

ok('render silaha özel izi kullanır', () => {
  assert.match(renderSrc, /import \{ trailProfile \} from '\.\.\/systems\/combo\.js';/);
  assert.match(renderSrc, /const trail = trailProfile\(player\);/);
  // Çizim adım 6'da `world/swing-fx.js`e taşındı; kalınlık/parlama orada.
  assert.match(swingSrc, /c\.lineWidth = trail\.width \* \(heavy \? 1\.3 : 1\);/);
  assert.match(swingSrc, /c\.lineWidth = trail\.glow \* \(heavy \? 1\.15 : 1\);/);
});

ok('HUD açılış adını gösterir', () => {
  assert.match(hudSrc, /game\.player\?\.attackStepName \|\| step\.name/);
});

ok('hasar formülü değişmedi', () => {
  assert.doesNotMatch(gameSrc, /attack \*= .*(opener|swingLock|cancelSwing)/);
  assert.doesNotMatch(gameSrc, /(opener|swingLock)\s*\*\s*attack/);
  assert.match(gameSrc, /const finisher = power === 1 && this\.combo\.stacks === 4;/);
});

console.log(`\nCOMBO_INPUT_OK — ${checks} kontrol`);
