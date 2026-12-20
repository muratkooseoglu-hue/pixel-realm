/**
 * "Kıyamet Sonrası" revizyon paketi doğrulaması.
 *
 * Saf yardımcıları gerçek davranışla, entegrasyonları kaynak taramasıyla
 * kontrol eder. Tarayıcı gerektirmez: `node dev/verify-revamp.mjs`.
 */
import { readFileSync } from 'node:fs';
import {
  CODEX_MAX_BONUS,
  REST_CAP_SECONDS,
  addRested,
  claimDailyLogin,
  claimWorldBossDaily,
  codexDamageBonus,
  consumeRested,
  ensureRevamp,
  lastStandInfo,
  restInfo,
  weatherCombat,
} from '../js/systems/revamp.js';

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

function makePlayer(overrides = {}) {
  return {
    level: 10,
    gold: 100,
    potions: 1,
    hp: 100,
    stats: { maxHp: 100 },
    materials: { essence: 0 },
    progress: {},
    ...overrides,
  };
}

const DAY = 86400000;
const base = Date.parse('2026-11-20T12:00:00Z');

// --- Dinlenme havuzu -------------------------------------------------------
{
  const player = makePlayer();
  const revamp = ensureRevamp(player);
  check('eski kayıt revamp alanıyla tamamlanır', revamp && player.progress.revamp === revamp);
  check('varsayılan dinlenme sıfırdır', restInfo(player).seconds === 0);

  addRested(player, 600);
  check('kasaba süresi dinlenmeye yazılır', restInfo(player).seconds === 600);
  check('dinlenme yüzdesi %25', restInfo(player).pct === 0.25);

  addRested(player, REST_CAP_SECONDS * 2);
  check('dinlenme 45 dakikada kapanır', restInfo(player).seconds === REST_CAP_SECONDS && restInfo(player).full);

  const consume = consumeRested(player, 400);
  check('av XP\'si dinlenmeden %25 bonus alır', consume.active && consume.bonusXp === 100);
  check('her av 20 sn dinlenme tüketir', consume.usedSeconds === 20 && restInfo(player).seconds === REST_CAP_SECONDS - 20);

  while (restInfo(player).seconds > 0) consumeRested(player, 100);
  check('havuz bitince bonus durur', consumeRested(player, 100).active === false);
}

// --- Günlük giriş serisi ---------------------------------------------------
{
  const player = makePlayer({ gold: 0, potions: 0 });
  const first = claimDailyLogin(player, base);
  const second = claimDailyLogin(player, base + 1000);
  check('günün ilk girişi ödül verir', first && first.streak === 1 && player.gold === first.gold && first.potions === 1);
  check('aynı gün ikinci giriş ödül vermez', second === null && player.gold === first.gold);

  const day2 = claimDailyLogin(player, base + DAY);
  check('ardışık gün seriyi artırır', day2.streak === 2);
  const day3 = claimDailyLogin(player, base + DAY * 2);
  check('3. gün kilometre taşı öz verir', day3.streak === 3 && day3.essence === 1 && day3.milestone);

  const broken = makePlayer();
  claimDailyLogin(broken, base);
  const afterGap = claimDailyLogin(broken, base + DAY * 3);
  check('gün atlanınca seri sıfırlanır', afterGap.streak === 1);
}

// --- Kodeks, hava, son kale ------------------------------------------------
{
  const player = makePlayer();
  check('kodeks bonusu keşif yokken sıfırdır', codexDamageBonus(player) === 0);
  player.progress.codex = { monsters: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`m${i}`, 1])) };
  check('10 tür keşfi %1 hasar verir', Math.abs(codexDamageBonus(player) - 0.01) < 1e-9);
  player.progress.codex.monsters = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`m${i}`, 1]));
  check('kodeks bonusu %8 ile sınırlıdır', codexDamageBonus(player) === CODEX_MAX_BONUS);

  check('kasabada hava etkisi yoktur', weatherCombat('town') === null);
  check('lanetli siste gelen hasar artar', weatherCombat('ruins').incoming > 1);
  check('kıyamet külü hasarı artırır', weatherCombat('bossarena').damage > 1);

  const healthy = makePlayer({ hp: 100 });
  check('son kale yalnızca düşük canda açılır', lastStandInfo(healthy).active === false);
  const low = makePlayer({ hp: 20 });
  const stand = lastStandInfo(low);
  check('son kale hasar ve azaltma verir', stand.active && stand.damage === 0.1 && stand.reduction === 0.06);
}

// --- Dünya bossu günlük avı ------------------------------------------------
{
  const player = makePlayer({ gold: 0, level: 30 });
  const first = claimWorldBossDaily(player, base);
  const second = claimWorldBossDaily(player, base + 1000);
  check('günün ilk dünya bossu avı altın verir', first && first.gold === 1100 && player.gold === 1100);
  check('aynı gün ikinci av bonus vermez', second === null && player.gold === 1100);
}

// --- Kaynak entegrasyonları ------------------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const game = read('js/game.js');
const monsterAi = read('js/systems/monster-ai.js');
const worldBoss = read('js/systems/world-boss.js');
const bossPhases = read('js/systems/boss-phases.js');
const abilities = read('js/systems/abilities.js');
const events = read('js/systems/events.js');
const hud = read('js/ui/hud.js');
const settingsUi = read('js/ui/settings-ui.js');
const inventory = read('js/ui/inventory.js');
const scenes = read('js/world/scenes.js');
const bossUi = read('js/ui/world-boss-ui.js');
const settings = read('js/systems/settings.js');
const masteries = read('js/systems/mastery.js');
const bots = read('js/systems/bots.js');
const render = read('js/world/render.js');

check('zemin efektleri sahne dışında hasar vermez', monsterAi.includes("h.sceneId !== game.sceneId"));
check('tüm büyük hazard üreticileri sceneId taşır',
  ['world-boss.js', 'boss-phases.js', 'abilities.js', 'events.js', 'monster-ai.js']
    .every((file) => read(`js/systems/${file}`).includes('sceneId')));
check('revampTick ve otomatik iksir tanımlı', game.includes('revampTick(dt, player)') && game.includes('autoPotionTick(player)'));
check('av XP\'si dinlenme bonusuyla birleşir', game.includes('consumeRested(player, amount)') && game.includes('{ fromKill: true }'));
check('vuruşta hava, kodeks ve son kale çarpanı var',
  game.includes('weatherCombat(this.sceneId)') && game.includes('codexDamageBonus(player)') && game.includes('lastStand.damage'));
check('infaz eşiği %8 ve taşma sıçraması var', game.includes('healthRatio <= 0.08') && game.includes('splashOverkill(monster, overkill)'));
check('gelen hasar kaynağı ölüm özetine yazılır', game.includes('trackDamageTaken(sourceMonster, damage)') && game.includes('...this.damageRecap()'));
check('seri kilometre taşları ödül verir', game.includes('checkStreakMilestones()') && game.includes('streakMilestones'));
check('öldürme atılma beklemesini azaltır', game.includes('player.dashCd = Math.max(0, (player.dashCd || 0) - 0.35)'));
check('kombo bitirici can yeniler', game.includes('comboHeal'));
check('gece elit avı ve ganimet çarpanı var', game.includes('monster.nightElite') && game.includes('night ? 0.11 : 0.06'));
check('AI LOD yaratıklarda ve botlarda etkin', game.includes('monster.lodAcc') && bots.includes('bot.lodAcc'));
check('efekt ve yazı üst sınırları düşürüldü', game.includes("setting('lowFx')") && game.includes('this.floatingTexts.length > 40'));
check('telegraph geri sayımı çizilir', render.includes('remain.toFixed(1)') && render.includes('w.total - w.t'));
check('ayarlarda hasar sayısı, düşük efekt ve otomatik iksir var',
  settings.includes('damageNumbers: true') && settings.includes('lowFx: false') && settings.includes('autoPotion: 0') && settingsUi.includes('autoPotion'));
check('HUD hava/dinlenme/son kale çipi bağlı', hud.includes('weatherCombat(this.game.sceneId)') && hud.includes('revampChip'));
check('çantada güç sıralama düğmesi var',
  inventory.includes('btn-sort-bag') && inventory.includes('${mode.label} sırala') && inventory.includes('bagComparator'));
check('Kıyamet Kapısı etkinlik penceresine kilitli',
  scenes.includes("event: 'worldboss'") && worldBoss.includes('isEventWindow') && game.includes('Kıyamet Kapısı mühürlü'));
check('dünya bossu panelinde DPS ve ödül projeksiyonu var', bossUi.includes('DPS') && bossUi.includes('worldBossRewardFor'));
check('son vuruş işareti kaydedilir ve gösterilir', worldBoss.includes('lastHitId') && bossUi.includes('son vuruş'));
check('dünya bossu ödülü seviyeyle ölçeklenir', worldBoss.includes('goldFactor') && worldBoss.includes('goldGain'));
check('ustalık kilometre taşları bonus verir', masteries.includes('level >= 40'));
check('dünya bossu günlük bonusu bitişte verilir', worldBoss.includes('claimWorldBossDaily(player)'));

console.log(failed ? `REVAMP_FAIL (${failed})` : `REVAMP_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
