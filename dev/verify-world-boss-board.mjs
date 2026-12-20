/**
 * Dünya bossu katkı tablosu (R27) doğrulaması.
 *
 * Sıra/pay/ödül hesabını gerçek katılımcı satırlarıyla, panel bağlantısını
 * kaynak taramasıyla kontrol eder.
 */
import { readFileSync } from 'node:fs';
import { contributionRows, worldBossRewardFor } from '../js/systems/world-boss.js';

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

const entry = (id, damage, cls = 'warrior', isPlayer = false) => ({
  id, damage, cls, isPlayer, name: `Oyuncu ${id}`, level: 30,
});

// --- Sıra, pay ve ödül -----------------------------------------------------
{
  const rows = contributionRows([
    entry('a', 300),
    entry('p', 100, 'mage', true),
    entry('b', 100, 'ranger'),
  ]);
  check('sıra hasara göre korunur', rows.map((row) => row.id).join(',') === 'a,p,b');
  check('sıra numarası 1\'den başlar', rows.map((row) => row.rank).join(',') === '1,2,3');
  check('toplam hasar satırlara yazılır', rows[0].total === 500);
  check('hasar payı oranlanır', rows[0].share === 0.6 && rows[1].share === 0.2);
  check('sıraya göre ödül eklenir', rows[0].reward.gold === 3000 && rows[1].reward.gold === 2000 && rows[2].reward.gold === 2000);
  check('oyuncu işareti korunur', rows[1].isPlayer === true && rows[0].isPlayer === false);
  check('sınıf bilgisi korunur', rows[0].cls === 'warrior' && rows[1].cls === 'mage');
}
{
  const rows = contributionRows([entry('a', 0), entry('b', 0)]);
  check('hasar yokken pay sıfırdır', rows.every((row) => row.share === 0 && row.total === 0));
}
{
  const rows = contributionRows([entry('a', -50), entry('b', 100)]);
  check('negatif hasar toplamı bozmaz', rows[0].share === 0 && rows[1].share === 1);
}
{
  const rows = contributionRows([entry('a', 10)]);
  check('tek katılımcı payı %100', rows[0].share === 1);
}

// --- Ödül eşikleri ---------------------------------------------------------
{
  const rows = contributionRows(Array.from({ length: 25 }, (_, index) => entry(String(index), 100 - index)));
  check('ilk 20 dışı taban ödülü alır', rows[20].reward.gold === 400);
  check('ilk 10 evrim kristali alır', rows[9].reward.evo === 1 && rows[10].reward.evo === 0);
  check('ilk 3 eşya ödülü alır', rows[2].reward.itemRarity === 'rare' && rows[3].reward.itemRarity === null);
}
{
  const win = contributionRows([entry('a', 100)], false)[0];
  const out = contributionRows([entry('a', 100)], true)[0];
  check('süre dolunca altın yarıya iner', win.reward.gold === 3000 && out.reward.gold === worldBossRewardFor(1, true).gold);
  check('süre dolunca eşya ve evrim verilmez', out.reward.itemRarity === null && out.reward.evo === 0);
}

// --- Arayüz ve veri bağlantıları ------------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const system = read('js/systems/world-boss.js');
const ui = read('js/ui/world-boss-ui.js');
const css = read('styles-extras.css');

check('katılımcı kaydı sınıf alanını taşır', system.includes('cls: isPlayer ? player.cls : bot.cls'));
check('panel katkı satırlarını kullanır', ui.includes('contributionRows(rows, timedOut)'));
check('satırda sınıf ikonu ve ödül gösterilir',
  ui.includes('CLASSES[entry.cls]') && ui.includes('entry.reward.gold'));
check('pay ve ödül biçimi korunur', ui.includes('entry.share * 100') && ui.includes('wb-tier'));
check('katkı satırı stilleri tanımlı', css.includes('.wb-cls') && css.includes('.wb-tier'));

console.log(failed ? `WORLD_BOSS_BOARD_FAIL (${failed})` : `WORLD_BOSS_BOARD_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
