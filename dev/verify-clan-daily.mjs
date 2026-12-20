/**
 * Klan üye çevrimiçi durumu (R35) ve günlük katkı görevi (R36) doğrulaması.
 *
 * Saf yardımcıları gerçek klan kayıtlarıyla, panel bağlantısını kaynak
 * taramasıyla kontrol eder.
 */
import { readFileSync } from 'node:fs';
import {
  CLAN_DAILY_GOAL, CLAN_DAILY_REWARD, addClanXp, bumpClanDaily,
  claimClanDaily, clanDailyState, clanPresence, donateToClan,
} from '../js/systems/clan.js';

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

function makePlayer(gold = 5000) {
  return {
    name: 'Deneme', cls: 'warrior', level: 12, gold,
    progress: { level: 12, xp: 0, clan: null },
  };
}

function makeClan(members = []) {
  return {
    id: 'clan_test', name: 'Gece Kardeşliği', tag: 'GKB', level: 1, xp: 0, totalXp: 0,
    members: [
      { id: 'self', name: 'Deneme', cls: 'warrior', level: 12, role: 'leader', contribution: 0 },
      ...members,
    ],
    log: [],
  };
}

// --- R35: çevrimiçi durumu ------------------------------------------------
{
  const clan = makeClan([
    { id: 'bot_a', name: 'Ayşe', level: 9, role: 'member', contribution: 40 },
    { id: 'bot_b', name: 'Bora', level: 7, role: 'member', contribution: 10 },
  ]);
  const presence = clanPresence(clan, (id) => id === 'bot_a');
  check('lider her zaman çevrimiçi', presence.rows[0].online === true);
  check('çevrimiçi üye sayılır', presence.rows[1].online === true && presence.rows[2].online === false);
  check('özet sayıları doğru', presence.online === 2 && presence.total === 3);
  check('bozuk/boş klan çökmez', clanPresence(null).total === 0 && clanPresence({}).online === 0);
}
{
  const clan = makeClan([{ id: 'bot_c', name: 'Cem', level: 5, role: 'member' }]);
  check('eşleşmeyen üye çevrimdışı', clanPresence(clan, () => false).rows[1].online === false);
  check('aynı üye iki kez sayılmaz', clanPresence(clan, () => true).online === 2);
}

// --- R36: günlük katkı görevi --------------------------------------------
{
  const player = makePlayer();
  player.progress.clan = makeClan();
  const fresh = clanDailyState(player.progress.clan, '2026-12-01');
  check('yeni gün sıfırdan başlar', fresh.progress === 0 && fresh.goal === CLAN_DAILY_GOAL);
  check('yeni gün ödülü hazır değil', fresh.ready === false && fresh.claimed === false);
}
{
  const player = makePlayer();
  const clan = makeClan();
  clan.daily = { day: '2026-11-30', progress: 40, claimed: true };
  player.progress.clan = clan;
  const next = clanDailyState(clan, '2026-12-01');
  check('gün değişince ilerleme ve talep sıfırlanır', next.progress === 0 && next.claimed === false);
}
{
  const player = makePlayer();
  const clan = makeClan();
  player.progress.clan = clan;
  bumpClanDaily(clan, 15, '2026-12-01');
  const half = clanDailyState(clan, '2026-12-01');
  check('katkı ilerlemeyi artırır', half.progress === 15 && half.ready === false);
  bumpClanDaily(clan, 999, '2026-12-01');
  const full = clanDailyState(clan, '2026-12-01');
  check('ilerleme hedefte durur', full.progress === CLAN_DAILY_GOAL && full.done === true && full.ready === true);
}
{
  const player = makePlayer();
  player.progress.clan = makeClan();
  const early = claimClanDaily(player, '2026-12-01');
  check('görev bitmeden ödül alınamaz', early.ok === false && player.gold === 5000);
}
{
  const player = makePlayer();
  const clan = makeClan();
  player.progress.clan = clan;
  addClanXp(player, 100);
  const state = clanDailyState(clan);
  check('av katkısı günlük görevi ilerletir', state.progress > 0);
  const before = player.gold;
  const xpBefore = clan.totalXp;
  const claim = claimClanDaily(player, state.day);
  check('hazır görev ödül verir', claim.ok === true && claim.gold === CLAN_DAILY_REWARD.gold && claim.xp === CLAN_DAILY_REWARD.xp);
  check('altın ve klan XP hesaba geçer', player.gold === before + CLAN_DAILY_REWARD.gold && clan.totalXp === xpBefore + CLAN_DAILY_REWARD.xp);
  check('ödül bir kez alınır', claimClanDaily(player, state.day).ok === false && player.gold === before + CLAN_DAILY_REWARD.gold);
  check('talep işaretli kalır', clanDailyState(clan, state.day).claimed === true);
}
{
  const player = makePlayer(5000);
  const clan = makeClan();
  player.progress.clan = clan;
  const result = donateToClan(player, 500);
  check('bağış günlük görevi doldurur', result.ok === true && clanDailyState(clan).ready === true);
}
{
  const player = makePlayer();
  check('klansız oyuncuya ödül yok', claimClanDaily(player).ok === false);
}

// --- Panel ve stiller -----------------------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const ui = read('js/ui/clan-ui.js');
const css = read('styles-extras.css');

check('üye satırı çevrimiçi/çevrimdışı gösterir',
  ui.includes('cm-status') && ui.includes('Çevrimiçi') && ui.includes('Çevrimdışı'));
check('başlık çevrimiçi sayısını yazar', ui.includes('clan-online') && ui.includes('presence.online'));
check('günlük görev kartı çizilir',
  ui.includes('Günlük Katkı Görevi') && ui.includes('clanDailyState') && ui.includes('data-clan-claim'));
check('ödül düğmesi bağlı', ui.includes('claimClanDaily') && ui.includes('claimDaily()'));
check('durum noktası ve görev stilleri tanımlı', css.includes('.cm-dot') && css.includes('.clan-daily-foot'));

console.log(failed ? `CLAN_DAILY_FAIL (${failed})` : `CLAN_DAILY_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
