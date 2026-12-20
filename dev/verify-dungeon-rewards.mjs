/**
 * R40–R42 — Zindan ödül önizlemesi, in ödül ölçeği ve arena süre tablosu.
 *
 * Önizleme gerçek tam temizlik formülünden gelir; in ödülü tehlikeyle
 * ölçeklenir; arena tablosu hafta içinde sabit, haftalar arasında değişkendir
 * ve oyuncunun gerçek süresini sıralar.
 */
import { readFileSync } from 'node:fs';
import { RISK_LEVELS, kryptFloorReward, kryptRunReward, riskPreview } from '../js/systems/dungeon.js';
import { lairReward } from '../js/systems/lairs.js';
import { arenaBoard, bestArenaTime, rivalArenaTime } from '../js/systems/arena-records.js';
import { createProgress } from '../js/systems/progress.js';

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

// --- R40: risk önizlemesi -------------------------------------------------
const p0 = riskPreview(20, 0);
const p1 = riskPreview(20, 1);
const p2 = riskPreview(20, 2);
check('risk arttıkça altın önizlemesi artar', p0.gold < p1.gold && p1.gold < p2.gold);
check('risk arttıkça XP önizlemesi artar', p0.xp < p1.xp && p1.xp < p2.xp);
check('risk çarpanı tabloyla aynı', p2.reward === RISK_LEVELS[2].reward && p2.gold === Math.round(p0.gold * RISK_LEVELS[2].reward));
check('Uçurum efsanevi, Normal destansı eşya vaat eder', p2.rarity === 'efsanevi' && p0.rarity === 'destansı');
check('seviye önizlemeyi büyütür', riskPreview(60, 1).gold > riskPreview(10, 1).gold);
check('bozuk seviye çökmez', riskPreview(null, 99).level === 2 && riskPreview('x', -1).level === 0);

// --- R41: in ödülü ölçüm ve ölçekleme ------------------------------------
const plain = lairReward(20, 2, {}, false);
const dangerous = lairReward(20, 2, { danger: 0.25 }, false);
const greedy = lairReward(20, 2, { gold: 1.7 }, false);
const rare = lairReward(20, 2, {}, true);
check('tehlikeli in daha çok altın verir', dangerous.gold > plain.gold);
check('tehlikeli in daha çok XP verir', dangerous.xp > plain.xp);
check('Define değiştiricisi altını büyütür', greedy.gold > plain.gold && greedy.xp === plain.xp);
check('nadir in ödülü daha yüksek', rare.gold > plain.gold && rare.xp > plain.xp);
check('üç yuvalı in iki yuvalıdan fazla verir', lairReward(20, 3, {}, false).gold > plain.gold);
check('seviye ölçeği tek yönlü', lairReward(60, 2, {}, false).gold > lairReward(1, 2, {}, false).gold);
check('bozuk girdi güvenli', lairReward(null, 0, null, false).gold > 0);

// İn tek bir kript katı uzunluğundadır; tam koşuyla değil ortalama kat
// ödülüyle kıyaslanır. Ölçüm her seviyede yazdırılır.
console.log('İN ÖLÇÜMÜ (2 yuva, değiştiricisiz) — in / ortalama kript katı');
const ratios = [];
for (const level of [1, 10, 20, 40, 60]) {
  const lair = lairReward(level, 2, {}, false);
  const floor = kryptFloorReward(level, 0, 1);
  const goldRatio = lair.gold / floor.gold;
  const xpRatio = lair.xp / floor.xp;
  ratios.push({ level, goldRatio, xpRatio });
  console.log(`  Sv${level}: in ${lair.gold}/${lair.xp} · kat ${floor.gold}/${floor.xp} · oran ${goldRatio.toFixed(2)}x / ${xpRatio.toFixed(2)}x`);
}
check('in altını kat bandında (0,5–4x)', ratios.every((row) => row.goldRatio >= 0.5 && row.goldRatio <= 4));
check('in XP’si kat bandında (0,3–3x)', ratios.every((row) => row.xpRatio >= 0.3 && row.xpRatio <= 3));
check('ölçüm tam koşudan farklı birimi kullanır', kryptRunReward(20, 0, 1).xp > kryptFloorReward(20, 0, 1).xp);

// --- R42: arena süre liderlik tablosu ------------------------------------
check('ilerleme modelinde arena alanı var', !!createProgress().arena?.bestByRisk);
const progress = { arena: { bestByRisk: { 0: 74 } }, stats: { arenaBest: 74 } };
const date = new Date('2026-12-01T12:00:00');
const board = arenaBoard(progress, 20, 0, date);
check('beş rakip + oyuncu satırı', board.total === 6 && board.rows.some((row) => row.you));
check('süreler artan sırada', board.rows.every((row, i) => i === 0 || board.rows[i - 1].time <= row.time));
check('oyuncunun sırası gerçek', board.player.time === 74 && board.player.rank === board.rows.find((row) => row.you).rank);
check('aynı hafta tablo sabit', JSON.stringify(arenaBoard(progress, 20, 0, date).rows) === JSON.stringify(board.rows));
check('sonraki hafta tablo değişir',
  JSON.stringify(arenaBoard(progress, 20, 0, new Date('2026-12-09T12:00:00')).rows) !== JSON.stringify(board.rows));
check('risk ayrı tablo tutar', bestArenaTime(progress, 2) === null && arenaBoard(progress, 20, 2, date).player === null);
check('eski arenaBest Normal satırına düşer', bestArenaTime({ stats: { arenaBest: 88 } }, 0) === 88);
check('bozuk süre yok sayılır', bestArenaTime({ arena: { bestByRisk: { 0: 'abc' } }, stats: {} }, 0) === null);
check('rakip süresi seviyeyle hızlanır',
  rivalArenaTime('2026-W49', 'kiran', 60, 0) < rivalArenaTime('2026-W49', 'kiran', 1, 0));

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const ui = read('js/ui/dungeon-ui.js');
const dungeonSrc = read('js/systems/dungeon.js');
check('panel risk önizlemesini çizer', ui.includes('riskPreview') && ui.includes('d-preview'));
check('panel arena tablosunu çizer', ui.includes('arenaBoard') && ui.includes('arena-row'));
check('arena süresi kayda yazılır', dungeonSrc.includes('progress.arena.bestByRisk[risk] = duration'));

console.log(failed ? `DUNGEON_REWARDS_FAIL (${failed})` : `DUNGEON_REWARDS_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
