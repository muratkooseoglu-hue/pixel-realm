/**
 * Yeni sistemlerin headless doğrulaması.
 *
 * Oyun kodunun DOM'a dokunmayan kısımlarını (takım bonusları, eşya önizlemesi,
 * kodeks, haftalık hedefler) gerçek modüller üzerinden çalıştırır.
 * Kullanım: node dev/verify-systems.mjs
 */

import { createPlayer } from '../js/core/player.js';
import { generateItem } from '../js/data/items.js';
import { ensureProgress } from '../js/systems/progress.js';
import { setBonuses, setInfoOf, setKeyOf, equippedSets } from '../js/systems/sets.js';
import { previewSwap } from '../js/systems/preview.js';
import { markMonster, markItem, codexSummary } from '../js/systems/codex.js';
import { weeklyState, trackWeekly, claimWeekly, weekKey } from '../js/systems/weekly.js';

let failures = 0;
function check(name, condition, detail = '') {
  if (condition) {
    console.log(`ok   ${name}`);
  } else {
    failures += 1;
    console.error(`FAIL ${name} ${detail}`);
  }
}

// --- Takım bonusları ---
const player = createPlayer({ name: 'Test', cls: 'warrior' });
ensureProgress(player);
for (const slot of ['armor', 'helm', 'gloves', 'boots', 'belt']) {
  player.equipment[slot] = generateItem({ level: 30, rarity: 'common', baseId: `heavy_${slot}_t6` });
}
const sets = equippedSets(player);
check('beş parça tek takım', sets.length === 1 && sets[0].count === 5, JSON.stringify(sets.map((s) => [s.id, s.count])));
check('takım anahtarı kademe taşır', setKeyOf(player.equipment.armor) === 'heavy_t6');
check('takım adı üretilir', !!setInfoOf('heavy_t6')?.name, setInfoOf('heavy_t6')?.name);
const bonuses = setBonuses(player);
check('5 parça diken bonusu', bonuses.thorns === 8, String(bonuses.thorns));
check('4 parça hasar bonusu', bonuses.damagePct === 5, String(bonuses.damagePct));
// 5 parçada imza bonusu da zırh eklediği için 2 parça değeri 3'ten büyük olabilir.
check('2 parça zırh/can bonusu', bonuses.armorPct >= 3 && bonuses.hpPct === 2, `${bonuses.armorPct}/${bonuses.hpPct}`);

// --- Eşya değişim önizlemesi ---
const better = generateItem({ level: 45, rarity: 'common', baseId: 'sword_t9' });
const preview = previewSwap(player, better);
check('önizleme üretilir', !!preview, 'preview null');
if (preview) {
  check('daha iyi silah DPS artırır', preview.after.dps > preview.before.dps, `${preview.before.dps} → ${preview.after.dps}`);
  check('yüzde hesabı tutarlı', Number.isFinite(preview.pct.dps) && preview.pct.dps > 0, String(preview.pct.dps));
}
const sameItem = previewSwap(player, player.equipment.weapon);
check('aynı eşya için önizleme yok', sameItem === null);

// --- Kodeks ---
const beforeCodex = codexSummary(player).monsters;
const monster = { typeId: 'testWolf', baseName: 'Test Kurdu', level: 5, boss: false };
const firstMark = markMonster(player, monster);
markMonster(player, monster);
const summary = codexSummary(player);
check('yeni tür kaydedilir', firstMark.isNew && summary.monsters === beforeCodex + 1);
check('aynı tür tek kayıt', Object.keys(summary.entries.monsters).filter((id) => id === 'testWolf').length === 1);
check('sayaç artar', summary.entries.monsters.testWolf.count === 2, String(summary.entries.monsters.testWolf.count));
markItem(player, { baseId: 'test_sword_t0', baseName: 'Test Kılıcı', level: 1, rarity: 'common' });
check('eşya tabanı kaydedilir', codexSummary(player).items === 1);

// --- Haftalık hedefler ---
check('hafta anahtarı biçimli', /^\d{4}-W\d{2}$/.test(weekKey(new Date('2026-11-28T10:00:00Z'))), weekKey(new Date('2026-11-28T10:00:00Z')));
const quests = weeklyState(player);
check('üç haftalık hedef', quests.length === 3, String(quests.length));
check('hedefler farklı türde', new Set(quests.map((q) => q.kind)).size === quests.length);
const target = quests[0];
trackWeekly(player, target.kind, target.target);
const after = weeklyState(player).find((q) => q.kind === target.kind);
check('ilerleme hedefe ulaşır', after.count === after.target, `${after.count}/${after.target}`);
const goldBefore = player.gold;
const claim = claimWeekly(player, target.kind);
check('ödül alınır', claim.ok === true, claim.reason || '');
check('ödül altın ekler', player.gold === goldBefore + claim.reward.gold);
const again = claimWeekly(player, target.kind);
check('aynı ödül iki kez alınamaz', again.ok === false);

if (failures) {
  console.error(`\nSYSTEMS_FAIL (${failures})`);
  process.exit(1);
}
console.log('\nSYSTEMS_OK');
