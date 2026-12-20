/**
 * "İlerleme" paneli (R22) doğrulaması.
 *
 * Ustalık/kutsama görünüm yardımcılarını gerçek davranışla, panel
 * bağlantılarını kaynak taramasıyla kontrol eder. Tarayıcı gerektirmez.
 */
import { readFileSync } from 'node:fs';
import { blessingRows, masteryProgress, MASTERY_MILESTONES } from '../js/systems/progress-view.js';
import { masteryXpNeeded } from '../js/systems/mastery.js';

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

const player = (overrides = {}) => ({
  gold: 0,
  progress: { mastery: { level: 1, xp: 0, total: 0, sets: {} } },
  ...overrides,
});

// --- Ustalık çubuğu --------------------------------------------------------
{
  const fresh = masteryProgress(player());
  check('yeni oyuncuda ustalık Sv1 ve gerekli XP doğru', fresh.level === 1 && fresh.need === masteryXpNeeded(1), `${fresh.level}/${fresh.need}`);
  check('XP yokken çubuk %0 ve sıradaki eşik Sv10', fresh.pct === 0 && fresh.next?.level === 10);
  check('hiçbir kilometre taşı açık değil', fresh.milestones.every((entry) => !entry.unlocked));

  const half = masteryProgress(player({ progress: { mastery: { level: 1, xp: Math.floor(masteryXpNeeded(1) / 2), total: 55 } } }));
  check('yarım XP çubuğu %50 gösterir', half.pct === 50, String(half.pct));
  check('toplam XP korunur', half.total === 55, String(half.total));

  const mid = masteryProgress(player({ progress: { mastery: { level: 20, xp: 10, total: 5000 } } }));
  check('Sv20 iki eşiği açar', mid.milestones.filter((entry) => entry.unlocked).map((entry) => entry.level).join(',') === '10,20');
  check('sıradaki eşik Sv30, 10 seviye kaldı', mid.next?.level === 30 && mid.next.missing === 10);

  const maxed = masteryProgress(player({ progress: { mastery: { level: 40, xp: 999999, total: 1 } } }));
  check('Sv40 en üst seviye ve çubuk dolu', maxed.maxed && maxed.pct === 100 && maxed.next === null);
  check('dört kilometre taşı da açık', maxed.milestones.length === MASTERY_MILESTONES.length && maxed.milestones.every((entry) => entry.unlocked));

  const broken = masteryProgress({ progress: { mastery: { level: 'abc', xp: -5, total: null } } });
  check('bozuk kayıt güvenli varsayılana düşer', broken.level === 1 && broken.xp === 0 && broken.total === 0);
}

// --- Kutsama satırları -----------------------------------------------------
{
  const empty = blessingRows(player());
  check('dört kutsama satırı üretilir', empty.length === 4 && empty.every((row) => row.level === 0 && !row.maxed));
  const hunt = empty.find((row) => row.id === 'hunt');
  check('Sv0 Avcı Kutsaması 2.500 altın ister', hunt.cost === 2500, String(hunt.cost));
  check('altın yokken satın alınamaz', hunt.affordable === false);
  check('sonraki etki metni gösterilir', hunt.effectText.includes('→') && hunt.nextEffect === '+%1 deneyim');

  const rich = blessingRows(player({ gold: 10000 }));
  check('altın varken bütün kutsamalar alınabilir', rich.every((row) => row.affordable));

  const maxedPlayer = player({ gold: 10000, progress: { blessings: { hunt: 10 } } });
  const maxedHunt = blessingRows(maxedPlayer).find((row) => row.id === 'hunt');
  check('en üst seviyede maliyet yok ve metin "en üst"', maxedHunt.maxed && maxedHunt.cost === Infinity && maxedHunt.effectText.includes('en üst'));
}

// --- Panel bağlantıları ----------------------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('index.html');
const game = read('js/game.js');
const hud = read('js/ui/hud.js');
const collection = read('js/ui/collection-ui.js');
const css = read('styles-extras.css');

check('panel başlığı "İlerleme"', html.includes('<h2>İlerleme</h2>'));
check('dört sekme de HTML\'de tanımlı',
  ['codex', 'weekly', 'bless', 'mastery'].every((tab) => html.includes(`data-ctab="${tab}"`)));
check('eski ayrı kutsama penceresi kaldırıldı', !html.includes('id="bless-modal"'));
check('kutsama taşı aynı panelin kutsama sekmesini açar',
  game.includes("this.collectionUI.open('bless')") && !game.includes('blessUI'));
check('panel kutsama ve ustalık sekmelerini çizer',
  collection.includes('renderBless()') && collection.includes('renderMastery()'));
check('kutsama satın alma panelden yapılır', collection.includes('buyBlessing') && collection.includes('data-bless'));
check('menüdeki ad İlerleme', hud.includes("['btn-collection', 'İlerleme'"));
check('ustalık sekmesi stilleri var', css.includes('.mastery-hero') && css.includes('.milestone-row'));

console.log(failed ? `PROGRESS_PANEL_FAIL (${failed})` : `PROGRESS_PANEL_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
