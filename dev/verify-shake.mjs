/**
 * Savaş sarsıntısı (R71) doğrulaması.
 *
 * Tek kaynak, ölçek, tavan, karesel sönüm ve güçlü-sarsıntı önceliğini gerçek
 * hesapla; tüm çağrı noktalarını kaynak taramasıyla kontrol eder.
 */
import { readFileSync } from 'node:fs';
import { SHAKE_CAP_PX, SHAKE_SCALE, setShake, shakeStrength } from '../js/systems/shake.js';

let passed = 0;
let failed = 0;

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// --- Ölçek, tavan, sönüm ---------------------------------------------------
{
  const game = {};
  const shake = setShake(game, 6, 0.2);
  check('sarsıntı ömrü ve tepe ömrü birlikte yazılır', shake.maxLife === 0.2 && shake.life === 0.2);
  check('yeni sarsıntı tam güçte ölçeklenir', Math.abs(shakeStrength(shake) - Math.min(SHAKE_CAP_PX, 6 * SHAKE_SCALE)) < 1e-9);
  shake.life = 0.1;
  check('yarı ömürde güç dörtte bire iner', Math.abs(shakeStrength(shake) - Math.min(SHAKE_CAP_PX, 6 * SHAKE_SCALE * 0.25)) < 1e-9);
  shake.life = 0;
  check('ömür bitince sarsıntı sıfır', shakeStrength(shake) === 0);
}
{
  const game = {};
  setShake(game, 100, 1);
  check('hiçbir sarsıntı piksel tavanını aşamaz', shakeStrength({ amount: 100, life: 1, maxLife: 1 }) === SHAKE_CAP_PX);
  check('tavan makul (≤ 3 px)', SHAKE_CAP_PX <= 3);
}
{
  const shake = { amount: 4, life: 0.2, maxLife: 0.2 };
  check('yoğunluk 0 sarsıntıyı kapatır', shakeStrength(shake, 0) === 0);
  check('yoğunluk 0,5 yarıya indirir', Math.abs(shakeStrength(shake, 0.5) - shakeStrength(shake, 1) * 0.5) < 1e-9);
}
{
  const game = {};
  setShake(game, 3, 0.2);
  setShake(game, 1, 0.2);
  check('zayıf sarsıntı güçlüyü ezmez', game.camShake.strength === 3);
  setShake(game, 5, 0.2);
  check('daha güçlü sarsıntı devralır', game.camShake.strength === 5);
  game.camShake.life = 0.02;
  setShake(game, 1, 0.1);
  check('bitmek üzere olan sarsıntı yenisiyle değişir', game.camShake.strength === 1);
}
check('boş oyun nesnesi çökmez', setShake(null, 3, 0.2) === null);

// --- Çağrı noktaları ------------------------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const files = {
  game: read('js/game.js'),
  abilities: read('js/systems/abilities.js'),
  monsterAi: read('js/systems/monster-ai.js'),
  worldBoss: read('js/systems/world-boss.js'),
  render: read('js/world/render.js'),
  feel: read('js/systems/feel.js'),
};
const joined = Object.values(files).join('\n');

check('bütün savaş sistemleri tek yardımcıyı kullanır',
  files.game.includes("from './systems/shake.js'") &&
  files.abilities.includes("from './shake.js'") &&
  files.monsterAi.includes("from './shake.js'") &&
  files.worldBoss.includes("from './shake.js'"));
check('doğrudan piksel ataması kalmadı', !/camShake\s*=\s*\{\s*amount/.test(joined));
check('çizim ölçeği ve sönümü yardımcıdan alır',
  files.render.includes('shakeStrength(game.camShake, shakeIntensity)') && !files.render.includes('camShake.life / 0.18'));
check('temel vuruş artık sarsmaz', !files.game.includes('amount: basic ?'));
check('kritik ve bitirici sınırlı sarsıntı kurar',
  files.game.includes('setShake(this, 2.6, 0.16)') && files.game.includes('setShake(this, 2.2, 0.14)'));
check('kamera vurgusu yumuşatıldı', files.feel.includes('PUNCH_BASE = 0.006'));

console.log(failed ? `SHAKE_FAIL (${failed})` : `SHAKE_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
