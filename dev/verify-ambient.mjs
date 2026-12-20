/**
 * Ortam ses katmanları (R32) doğrulaması.
 *
 * Gündüz/gece/tehlike/savaş karışımını gerçek saat ve tehlike değerleriyle,
 * ses motoru bağlantısını kaynak taramasıyla kontrol eder.
 */
import { readFileSync } from 'node:fs';
import { ambientMix, isNight } from '../js/systems/ambient.js';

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

// --- Gece sınırları --------------------------------------------------------
check('20:00 gecedir', isNight(20) === true);
check('19:59 gündüzdür', isNight(19.99) === false);
check('05:59 gecedir', isNight(5.99) === true);
check('06:00 gündüzdür', isNight(6) === false);
check('öğlen gündüzdür', isNight(12) === false);
check('bozuk saat güvenli', isNight('abc') === false);

// --- Karışım ---------------------------------------------------------------
{
  const day = ambientMix({ hour: 12, scene: 'town', danger: 0 });
  check('kasaba gündüzü yalnızca gündüz katmanı', day.day === 0.2 && day.night === 0 && day.danger === 0 && day.combat === 0);
  check('kasaba gündüzünde toplam makul', day.total === 0.2);
}
{
  const town = ambientMix({ hour: 22, scene: 'town', danger: 0 });
  check('kasaba gecesi gece katmanına geçer', town.day === 0 && town.night === 0.14 && town.isNight);
}
{
  const safe = ambientMix({ hour: 12, scene: 'town', danger: 4 });
  check('güvenli bölgede tehlike katmanı yok', safe.danger === 0);
  const arena = ambientMix({ hour: 22, scene: 'arena', danger: 4 });
  check('arenada da tehlike katmanı yok', arena.danger === 0);
}
{
  check('tehlike 1 tabanında katman yok', ambientMix({ danger: 1, scene: 'forest' }).danger === 0);
  check('tehlike 2,1 yarı güç verir', ambientMix({ danger: 2.1, scene: 'forest' }).danger === 0.15);
  check('tehlike 3,2 tavana ulaşır', ambientMix({ danger: 3.2, scene: 'forest' }).danger === 0.3);
  check('çok yüksek tehlike tavanı aşmaz', ambientMix({ danger: 9, scene: 'forest' }).danger === 0.3);
}
{
  const fight = ambientMix({ hour: 12, scene: 'forest', danger: 3.2, inCombat: true });
  check('savaş katmanı eklenir', fight.combat === 0.12);
  check('katman toplamı 0,7 tavanını aşmaz', fight.total <= 0.7);
  const nightFight = ambientMix({ hour: 23, scene: 'forest', danger: 3.2, inCombat: true });
  check('gece + tehlike + savaş toplamı sınırda', nightFight.total <= 0.7);
}
{
  const broken = ambientMix({ danger: 'abc', scene: 'forest' });
  check('bozuk tehlike taban kabul edilir', broken.danger === 0);
}

// --- Ses motoru ve oyun bağlantısı ----------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const audio = read('js/systems/audio.js');
const game = read('js/game.js');

check('ses motoru dört katmanı kurar',
  ['day: ambientNoiseLayer', 'night: ambientNoiseLayer', 'danger: ambientToneLayer', 'combat: ambientNoiseLayer']
    .every((line) => audio.includes(line)));
check('katmanlar yumuşak geçişle uygulanır', audio.includes('export function updateAmbient') && audio.includes('setTargetAtTime'));
check('ses kapatılınca katmanlar söner', audio.includes('export function stopAmbient') && audio.includes('stopAmbient();'));
check('oyun saati, bölge ve savaş durumu karışıma girer',
  game.includes('ambientMix({') && game.includes('danger: this.currentZone()?.danger ?? 1') && game.includes('inCombat: fighting'));
check('karışım düzenli aralıkla güncellenir', game.includes('updateAmbient(ambientMix({'));

console.log(failed ? `AMBIENT_FAIL (${failed})` : `AMBIENT_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
