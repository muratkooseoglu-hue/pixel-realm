/**
 * Zindan liderlik tablosu (R26) doğrulaması.
 *
 * Risk bazlı en iyi süreleri gerçek kayıt biçimleriyle, panel bağlantısını
 * kaynak taramasıyla kontrol eder.
 */
import { readFileSync } from 'node:fs';
import { dungeonRecords, formatClearTime } from '../js/systems/dungeon-records.js';
import { RISK_LEVELS } from '../js/systems/dungeon.js';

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

const withBest = (bestByRisk) => ({ dungeon: { bestByRisk } });

// --- Kayıt yokken ----------------------------------------------------------
{
  const empty = dungeonRecords({});
  check('kayıt yokken her risk için bir satır var', empty.rows.length === RISK_LEVELS.length);
  check('kayıt yokken süreler boş', empty.rows.every((row) => row.time === null));
  check('kayıt yokken en iyi süre yok', empty.best === null && empty.cleared === 0);
  check('etiket ve ödül çarpanı risk tanımından gelir',
    empty.rows.every((row, index) => row.label === RISK_LEVELS[index].label && row.reward === RISK_LEVELS[index].reward));
}

// --- Dolu kayıt ------------------------------------------------------------
{
  const records = dungeonRecords(withBest({ 0: 300, 1: 250, 2: 410 }));
  check('risk başına süre okunur', records.rows.map((row) => row.time).join(',') === '300,250,410');
  check('en iyi süre en küçüktür', records.best === 250);
  check('kaç riskte rekor olduğu sayılır', records.cleared === 3);
}
{
  const records = dungeonRecords(withBest({ 0: '182', 2: 95 }));
  check('kayıtta metin süre sayıya çevrilir', records.rows[0].time === 182);
  check('eksik risk boş kalır', records.rows[1].time === null && records.rows[2].time === 95);
  check('boş risk sayılmaz', records.cleared === 2 && records.best === 95);
}
{
  const records = dungeonRecords(withBest({ 0: 0, 1: -12, 2: 'abc' }));
  check('sıfır/negatif/bozuk süre rekor sayılmaz', records.rows.every((row) => row.time === null));
}

// --- Süre biçimi -----------------------------------------------------------
check('kısa süre saniye olarak yazılır', formatClearTime(45) === '45 sn');
check('dakika üstü süre mm:ss yazılır', formatClearTime(125) === '2:05');
check('tam dakika sıfır saniyeyle yazılır', formatClearTime(120) === '2:00');
check('boş süre tire ile yazılır', formatClearTime(null) === '—' && formatClearTime(0) === '—');

// --- Panel ve kayıt bağlantıları ------------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const ui = read('js/ui/dungeon-ui.js');
const dungeon = read('js/systems/dungeon.js');
const css = read('styles-extras.css');

check('zindan tamamlanınca risk bazlı rekor yazılır',
  dungeon.includes('progress.dungeon.bestByRisk[risk] = duration'));
check('panel rekor tablosunu çizer',
  ui.includes('dungeonRecords(progress)') && ui.includes('En İyi Temizlik Süreleri'));
check('yeni süre ve en iyi süre gösterilir',
  ui.includes('formatClearTime(row.time)') && ui.includes('formatClearTime(records.best)'));
check('rekor satırı stilleri tanımlı', css.includes('.record-row') && css.includes('.record-time'));

console.log(failed ? `DUNGEON_RECORDS_FAIL (${failed})` : `DUNGEON_RECORDS_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
