/**
 * R38 — Günlük görev çeşitliliği (zindan / arena / boss).
 *
 * Günün üç hedefinden tam biri büyük etkinlik olmalı; arena mührü açılmadan
 * arena görevi çıkmamalı; ilerleme sayaçları doğru anahtara yazılmalı.
 */
import { readFileSync } from 'node:fs';
import { buildQuests, Dailies } from '../js/systems/dailies.js';
import { realDayKey } from '../js/systems/daykey.js';
import { createPlayer } from '../js/core/player.js';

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

const MAJORS = ['dungeon', 'arena', 'boss'];
const unlocked = { arena: true };
const sets = [];
for (let seed = 1; seed <= 120; seed += 1) sets.push(buildQuests(12, seed * 977, unlocked));

check('her gün üç hedef üretilir', sets.every((set) => set.length === 3));
check('aynı gün içinde tür tekrarı yok',
  sets.every((set) => new Set(set.map((quest) => quest.kind)).size === 3));
check('tam bir büyük etkinlik var',
  sets.every((set) => set.filter((quest) => MAJORS.includes(quest.kind)).length === 1));
const majorsSeen = new Set(sets.flat().filter((quest) => MAJORS.includes(quest.kind)).map((quest) => quest.kind));
check('zindan/arena/boss günler arasında dönüşür',
  MAJORS.every((kind) => majorsSeen.has(kind)), [...majorsSeen].join(','));

const locked = [];
for (let seed = 1; seed <= 120; seed += 1) locked.push(buildQuests(12, seed * 977, { arena: false }));
check('mühür yoksa arena görevi çıkmaz',
  locked.every((set) => set.every((quest) => quest.kind !== 'arena')));
check('mühür yokken yine bir büyük etkinlik var',
  locked.every((set) => set.filter((quest) => MAJORS.includes(quest.kind)).length === 1));

const arenaQuest = sets.flat().find((quest) => quest.kind === 'arena');
const bossQuest = sets.flat().find((quest) => quest.kind === 'boss');
check('arena hedefi tek koşu', arenaQuest?.target === 1 && arenaQuest?.key === 'arenas');
check('boss hedefi tek av', bossQuest?.target === 1 && bossQuest?.key === 'bosses');
check('büyük etkinlik ödülü dolu', arenaQuest.reward.gold > 0 && arenaQuest.reward.xp > 0);

// --- İlerleme sayaçları ---------------------------------------------------
const player = createPlayer({ name: 'Günlük', cls: 'warrior' });
player.level = 12;
const game = { player, chat: null, journalUI: null, ui: null };
const dailies = new Dailies(game);
const state = dailies.ensure();
state.day = realDayKey();
state.quests = [arenaQuest];
state.progress = { arenas: 0 };
state.claimed = [];
state.notified = [];
dailies.bump('arena', 1);
// ensureProgress her çağrıda dailies nesnesini tazeler; sonucu kayıttan oku.
const after = player.progress.dailies;
check('arena bitişi görevi ilerletir', after.progress.arenas === 1);
check('tamamlanan görev bildirilir', after.notified.includes(arenaQuest.id));
dailies.bump('boss', 1);
check('boss sayacı ayrı anahtarda', after.progress.bosses === undefined || after.progress.bosses === 0);

// --- Eski havuzdan kalan set ---------------------------------------------
const minor = sets.flat().find((quest) => !MAJORS.includes(quest.kind));
function legacyGame(progressValue) {
  const legacy = createPlayer({ name: 'Eski', cls: 'warrior' });
  legacy.level = 12;
  legacy.progress.dailies = {
    day: realDayKey(), quests: [minor], claimed: [], notified: [], progress: { [minor.key]: progressValue },
  };
  return { player: legacy, chat: null, journalUI: null, ui: null };
}
const staleGame = legacyGame(0);
const refreshed = new Dailies(staleGame).ensure();
check('ilerlemesiz eski set büyük etkinlikle yenilenir',
  refreshed.quests.some((quest) => MAJORS.includes(quest.kind)));
const busyGame = legacyGame(2);
const kept = new Dailies(busyGame).ensure();
check('ilerleme varsa gün ortasında set korunur',
  kept.quests.length === 1 && kept.quests[0].kind === minor.kind);

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const gameSrc = read('js/game.js');
const dungeonSrc = read('js/systems/dungeon.js');
check('bölge bossu günlük sayacı besler', gameSrc.includes("this.dailies.bump('boss', 1)"));
check('arena bitişi günlük sayacı besler', dungeonSrc.includes("bump?.('arena', 1)"));

console.log(failed ? `DAILY_VARIETY_FAIL (${failed})` : `DAILY_VARIETY_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
