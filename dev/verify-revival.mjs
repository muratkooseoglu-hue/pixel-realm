/**
 * Miras (Sv60 sonrası) doğrulaması: XP dönüşümü, 30 puan tavanı, üç dal,
 * stat bonusları, eski kayıt göçü ve kayıt turu.
 */

import { createPlayer, hydratePlayer, recalcStats } from '../js/core/player.js';
import { ensureProgress } from '../js/systems/progress.js';
import { saveSnapshot, loadSnapshot } from '../js/systems/save.js';
import {
  REVIVAL_BRANCH_MAX, REVIVAL_TOTAL_POINTS, REVIVAL_XP_PER_POINT,
  addRevivalXp, branchSpent, ensureRevival, revivalBonuses, revivalCapped,
  revivalLevel, revivalMaxed, spendRevival,
} from '../js/systems/revival.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

let passed = 0;
const failures = [];
function check(label, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`ok   ${label}${detail ? ` (${detail})` : ''}`);
  } else {
    failures.push(label);
    console.log(`FAIL ${label}${detail ? ` (${detail})` : ''}`);
  }
}

const player = createPlayer({ name: 'Miras', cls: 'warrior' });
ensureProgress(player);
check('Miras varsayılan olarak boş', revivalLevel(player) === 0 && ensureRevival(player).points === 0);
check('Miras XP eşiği 2.000', REVIVAL_XP_PER_POINT === 2000);

let gain = addRevivalXp(player, 1999);
check('2.000 XP altı puan üretmez', gain.pointsGained === 0 && ensureRevival(player).xp === 1999, String(ensureRevival(player).xp));
gain = addRevivalXp(player, 1);
check('2.000 XP tam olunca 1 puan verir', gain.pointsGained === 1 && ensureRevival(player).points === 1);
check('kullanılan XP havuzdan düşer', ensureRevival(player).xp === 0);

addRevivalXp(player, 29 * REVIVAL_XP_PER_POINT);
check('toplam 30 puana kadar birikir', ensureRevival(player).points === REVIVAL_TOTAL_POINTS, String(ensureRevival(player).points));
check('30 puanda yeni puan üretilmez', revivalCapped(player) && !revivalMaxed(player));
gain = addRevivalXp(player, 5000);
check('tavan sonrası XP yutulmaz', gain.pointsGained === 0 && ensureRevival(player).xp === 0);

for (let i = 0; i < REVIVAL_BRANCH_MAX; i += 1) spendRevival(player, 'war');
for (let i = 0; i < REVIVAL_BRANCH_MAX; i += 1) spendRevival(player, 'endurance');
for (let i = 0; i < REVIVAL_BRANCH_MAX; i += 1) spendRevival(player, 'fortune');
check('her dal 10 kademe alır', branchSpent(player, 'war') === 10
  && branchSpent(player, 'endurance') === 10
  && branchSpent(player, 'fortune') === 10);
check('Miras 30/30 tamamlanır', revivalLevel(player) === 30 && revivalMaxed(player));
check('dolu dala puan harcanamaz', spendRevival(player, 'war').ok === false);
check('geçersiz dal reddedilir', spendRevival(player, 'yok').ok === false);

const bonuses = revivalBonuses(player);
check('Savaş 10 kademe +%12 saldırı', bonuses.attackPct === 12, String(bonuses.attackPct));
check('Dayanıklılık 10 kademe +%14 can / +%8 zırh', bonuses.hpPct === 14 && bonuses.armorPct === 8);
check('Talih 10 kademe +%25 altın / +%10 düşüş', bonuses.goldPct === 25 && bonuses.dropPct === 10);

// Statlara gerçekten yansıyor mu?
const fighter = createPlayer({ name: 'Savaşçı', cls: 'warrior' });
fighter.level = 60;
recalcStats(fighter);
const before = { attack: fighter.stats.attack, hp: fighter.stats.maxHp, armor: fighter.stats.armor };
addRevivalXp(fighter, 10 * REVIVAL_XP_PER_POINT);
for (let i = 0; i < 5; i += 1) spendRevival(fighter, 'war');
for (let i = 0; i < 5; i += 1) spendRevival(fighter, 'endurance');
recalcStats(fighter);
check('Miras saldırıyı artırır', fighter.stats.attack > before.attack, `${before.attack} → ${fighter.stats.attack}`);
check('Miras canı artırır', fighter.stats.maxHp > before.hp, `${before.hp} → ${fighter.stats.maxHp}`);
check('Miras zırhı artırır', fighter.stats.armor > before.armor, `${before.armor} → ${fighter.stats.armor}`);
check('Miras bonusları player üzerinde görünür', fighter.revival.attackPct === 5);

// Eski Sv60 kaydı: biriken XP kaybolmaz, Miras puanına dönüşür.
const legacy = hydratePlayer({ name: 'Eski', cls: 'warrior', level: 60, xp: 10_000 });
check('eski Sv60 XP sıfırlanır', legacy.xp === 0, String(legacy.xp));
check('eski XP Miras puanına dönüşür', legacy.progress.revival.points === 5, String(legacy.progress.revival.points));
check('göç bir kez işaretlenir', legacy.progress.revival.seeded === true);
const legacyAgain = hydratePlayer(legacy);
check('ikinci yüklemede tekrar puan verilmez', legacyAgain.progress.revival.points === 5, String(legacyAgain.progress.revival.points));

// Kayıt turu.
legacy.progress.revival.xp = 750;
saveSnapshot(legacy, [], { pool: 900, saleLog: [] });
const loaded = loadSnapshot();
check('Miras kayda yazılır', loaded?.progress?.revival?.points === 5, String(loaded?.progress?.revival?.points));
check('Miras XP kayda yazılır', loaded?.progress?.revival?.xp === 750, String(loaded?.progress?.revival?.xp));
check('Miras dalları kayda yazılır', loaded?.progress?.revival?.spent?.war === 0);

// Kaynak düzeyi bağlantılar.
import { readFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const game = read('../js/game.js');
check('Sv60 XP Miras havuzuna gider', game.includes('addRevivalXp(player, overflow)'));
check('Miras altın bonusu av altınına girer', game.includes("player.revival?.goldPct"));
check('Miras düşüş bonusu malzemeye girer', game.includes('rollMaterials(monster, player.revival?.dropPct'));
check('stat panelinde Miras harcama düğmesi var', read('../js/ui/stats-ui.js').includes('data-revival='));
check('HUD Miras barını gösterir', read('../js/ui/hud.js').includes('Miras ${revivalLvl}/30'));

console.log('');
if (failures.length) {
  console.log(`REVIVAL_FAIL (${passed}/${passed + failures.length})`);
  process.exit(1);
}
console.log(`REVIVAL_OK (${passed})`);
