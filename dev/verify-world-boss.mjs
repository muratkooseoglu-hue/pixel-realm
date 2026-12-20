/**
 * Dünya bossu headless doğrulaması.
 *
 * Zamanlama, hasar tablosu, öfke fazı, ödül kademeleri ve süre dolduğunda
 * verilen kısmi ödülleri gerçek modüller üzerinden çalıştırır. Ölüm/arenada
 * yeniden doğma akışı Game içinde DOM'a bağlı olduğu için kaynak düzeyinde
 * denetlenir.
 *
 * Kullanım: node dev/verify-world-boss.mjs
 */

import fs from 'node:fs';
import { createPlayer } from '../js/core/player.js';
import { ensureProgress } from '../js/systems/progress.js';
import {
  WorldBossSystem,
  WORLD_BOSS_HP,
  WORLD_BOSS_DURATION_MS,
  WORLD_BOSS_NAME,
  WORLD_BOSS_ARENA,
  WORLD_BOSS_SAFE,
  WORLD_BOSS_ROAM,
  WORLD_BOSS_PRE_ANNOUNCE_MS,
  WORLD_BOSS_ADD_CAP,
  WORLD_BOSS_ADD_LIFE,
  worldBossRewardFor,
} from '../js/systems/world-boss.js';
import { SCENES } from '../js/world/scenes.js';

let failures = 0;
function check(name, condition, detail = '') {
  if (condition) {
    console.log(`ok   ${name}`);
  } else {
    failures += 1;
    console.error(`FAIL ${name} ${detail}`);
  }
}

function fakeGame() {
  const player = createPlayer({ name: 'Test Kahraman', cls: 'warrior' });
  ensureProgress(player);
  player.gold = 100;
  player.materials = { forge: 0, essence: 0, evo: 0 };
  player.level = 60;
  const messages = [];
  const game = {
    player,
    sceneId: 'town',
    time: 10,
    monsters: [],
    bots: {
      bots: [
        { id: 'bot-1', name: 'Milis Bir', level: 30, gold: 0, state: 'idle', sceneId: 'forest', x: 0, y: 0 },
        { id: 'bot-2', name: 'Milis İki', level: 25, gold: 0, state: 'dead', sceneId: 'forest', x: 0, y: 0 },
      ],
      createBot: () => null,
      damageBot: () => {},
    },
    chat: { system: (text) => messages.push(text) },
    ui: { toast: () => {} },
    fxCalls: [],
    textCalls: [],
    addFx: (fx) => { game.fxCalls.push(fx); },
    addFloatingText: (x, y, text, color, crit, sceneId) => {
      game.textCalls.push({ x, y, text, color, crit, sceneId });
    },
    save: () => {},
    camShake: null,
    hazards: [],
    damagePlayer: () => { game.damagePlayerCalls += 1; },
    damagePlayerCalls: 0,
    messages,
  };
  game.worldBoss = new WorldBossSystem(game);
  return game;
}

// --- Ödül kademeleri ---
const top1 = worldBossRewardFor(1);
const top3 = worldBossRewardFor(3);
const top5 = worldBossRewardFor(5);
const top10 = worldBossRewardFor(10);
const top20 = worldBossRewardFor(20);
const base = worldBossRewardFor(21);
check('top1 en iyi ödül', top1.gold === 3000 && top1.essence === 8 && top1.evo === 5 && top1.itemRarity === 'epic' && !!top1.title, JSON.stringify(top1));
check('kademeler azalan', [top20, top10, top5, top3, top1].every((reward, index, list) => index === 0 || list[index - 1].gold < reward.gold));
check('top3 nadir eşya', top3.itemRarity === 'rare' && top3.gold === 2000);
check('top10 evrim taşı', top10.evo === 1 && top10.gold === 1000);
check('katılım ödülü var', base.gold === 400 && base.essence === 1 && base.itemRarity === null);
const timedOut = worldBossRewardFor(1, true);
check('süre dolunca ödül yarıya iner', timedOut.gold === 1500 && timedOut.evo === 0 && timedOut.itemRarity === null && timedOut.title === null, JSON.stringify(timedOut));

// --- Zamanlama ---
const timing = fakeGame();
const beforeWindow = timing.worldBoss.nextSpawnInfo(new Date(2026, 0, 1, 12, 10, 0).getTime());
check('sonraki boss :30', beforeWindow.label === '12:30', beforeWindow.label);
const afterWindow = timing.worldBoss.nextSpawnInfo(new Date(2026, 0, 1, 12, 40, 0).getTime());
check('sonraki boss 13:00', afterWindow.label === '13:00', afterWindow.label);
check('ayrı boss haritası var', SCENES.bossarena?.id === 'bossarena' && WORLD_BOSS_ARENA.scene === 'bossarena');
check('arena doğuş noktası haritada', WORLD_BOSS_ARENA.x > 0 && WORLD_BOSS_ARENA.y > 0);
check('güvenli kamp boss Roam dışında', WORLD_BOSS_SAFE.y > WORLD_BOSS_ROAM.y1);
check('duyuru penceresi 10 dakika', WORLD_BOSS_PRE_ANNOUNCE_MS === 600000);
timing.worldBoss.checkSchedule(new Date(2026, 0, 1, 12, 20, 5).getTime());
check('10 dakika önce büyük duyuru', timing.messages.some((line) => line.includes('10 dakika sonra') && line.includes('Kıyamet Arenası')), timing.messages.join(' | '));
check('duyuru boss doğurmaz', timing.worldBoss.active === false);
timing.worldBoss.checkSchedule(new Date(2026, 0, 1, 12, 0, 10).getTime());
check('pencere başında boss doğar', timing.worldBoss.active === true);
check('boss canı 600.000', timing.worldBoss.monster.maxHp === WORLD_BOSS_HP && timing.worldBoss.monster.hp === WORLD_BOSS_HP);
check('boss adı ve seviyesi', timing.worldBoss.monster.name === WORLD_BOSS_NAME && timing.worldBoss.monster.level === 60);
check('boss ağır yürür', timing.worldBoss.monster.rooted === true && timing.worldBoss.monster.speed === 0);
check('15 dakika süre', timing.worldBoss.endsAt - timing.worldBoss.startedAt === WORLD_BOSS_DURATION_MS);
check('botlar arenaya toplanır', timing.bots.bots.every((bot) => bot.sceneId === 'bossarena' && bot.state !== 'dead'));

// --- Hasar tablosu ---
const fight = fakeGame();
fight.worldBoss.summon({ manual: true });
const boss = fight.worldBoss.monster;
fight.worldBoss.recordDamage(boss, 5000, { source: 'player' });
fight.worldBoss.recordDamage(boss, 9000, { source: 'bot', attacker: fight.bots.bots[0] });
fight.worldBoss.recordDamage(boss, 2000, { source: 'player' });
fight.worldBoss.recordDamage(boss, 777, { source: 'other' });
check('oyuncu hasarı birikir', fight.worldBoss.participants.get('player').damage === 7000, String(fight.worldBoss.participants.get('player').damage));
check('bot hasarı ayrı satır', fight.worldBoss.participants.get('bot-1').damage === 9000);
check('yabancı kaynak sayılmaz', fight.worldBoss.participants.size === 2, String(fight.worldBoss.participants.size));
check('sıralama hasara göre', fight.worldBoss.ranked()[0].name === 'Milis Bir');

// --- Öfke fazı ---
boss.hp = Math.floor(boss.maxHp * 0.24);
fight.worldBoss.endsAt = Date.now() + 600000;
fight.worldBoss.update(0.016);
check('can %25 altında çıldırır', fight.worldBoss.enraged === true && boss.damageTakenMult === 0.5);
check('skill döngüsü hızlanır', fight.worldBoss.skillTimer <= 4.2, String(fight.worldBoss.skillTimer));
check('öfke fazı duyurulur', fight.messages.some((line) => line.includes('ÇILDIRDI')));

// --- Ağır yürüyüş ve güvenli kamp ---
const walk = fakeGame();
walk.sceneId = 'bossarena';
walk.worldBoss.summon({ manual: true });
const walker = walk.worldBoss.monster;
walk.player.x = 980;
walk.player.y = 720;
walk.camShake = null;
const startX = walker.x;
walk.worldBoss.update(0.5);
check('boss oyuncuya doğru yürür', walker.x > startX, `${startX} -> ${walker.x}`);
check('yürürken her karede titreme kurulmaz', !walk.camShake);
walk.worldBoss.footstep(walker);
check('ağır adım hâlâ sarsıntı verir', walk.camShake && walk.camShake.amount > 0);
walk.player.x = WORLD_BOSS_SAFE.x;
walk.player.y = WORLD_BOSS_SAFE.y;
const campCalls = walk.damagePlayerCalls;
walk.worldBoss.hitPlayer(walk.player.x, walk.player.y, 500, 500);
check('güvenli kamp hasar almaz', walk.damagePlayerCalls === campCalls);

// --- Devirme ödülü (top 1) ---
const victory = fakeGame();
victory.worldBoss.summon({ manual: true });
victory.worldBoss.recordDamage(victory.worldBoss.monster, 300000, { source: 'player' });
victory.worldBoss.recordDamage(victory.worldBoss.monster, 50000, { source: 'bot', attacker: victory.bots.bots[0] });
victory.worldBoss.finish('killed');
check('boss kapanır', victory.worldBoss.active === false && victory.worldBoss.monster === null);
const dailyGold = 500 + victory.player.level * 20;
check('altın ödülü eklenir', victory.player.gold === 3100 + dailyGold, String(victory.player.gold));
check('günlük ilk av bonusu işaretlenir', victory.player.progress?.revamp?.worldBossDay === new Date().toISOString().slice(0, 10));
check('malzemeler eklenir', victory.player.materials.essence === 8 && victory.player.materials.forge === 2 && victory.player.materials.evo === 5, JSON.stringify(victory.player.materials));
check('epik eşya verilir', victory.player.inventory.length === 1 && victory.player.inventory[0].rarity === 'epic', JSON.stringify(victory.player.inventory.map((item) => item.name)));
check('unvan verilir', (victory.player.progress?.titles || []).includes('Kıyamet Kırıcı'), JSON.stringify(victory.player.progress?.titles));
check('sonuç tablosu saklanır', victory.worldBoss.result?.rows?.length === 2 && victory.worldBoss.result.playerRank === 1);
check('bot altın alır', victory.bots.bots[0].gold > 0, String(victory.bots.bots[0].gold));

// --- Süre dolunca kısmi ödül ---
const timeout = fakeGame();
timeout.worldBoss.summon({ manual: true });
timeout.worldBoss.recordDamage(timeout.worldBoss.monster, 12000, { source: 'player' });
timeout.worldBoss.finish('timeout');
check('süre dolunca altın yarı', timeout.player.gold === 100 + 1500, String(timeout.player.gold));
check('süre dolunca evrim yok', timeout.player.materials.evo === 0);
check('süre dolunca eşya yok', timeout.player.inventory.length === 0);
check('sonuç nedeni timeout', timeout.worldBoss.result?.reason === 'timeout');
check('zamanlanmış boss bayrağı', timeout.messages.some((line) => line.includes('geri çekildi')));

// --- Cast bar, kesme ve açık pencere ---
const caster = fakeGame();
caster.sceneId = 'bossarena';
caster.worldBoss.summon({ manual: true });
const casterBoss = caster.worldBoss.monster;
caster.worldBoss.castQuake(casterBoss);
check('boss büyük skill cast bar başlatır', casterBoss.cast?.kind === 'quake'
  && casterBoss.cast.interruptible === true
  && casterBoss.cast.until > caster.time, JSON.stringify(casterBoss.cast));
casterBoss.status = { stun: { until: caster.time + 0.8 } };
caster.worldBoss.update(0.016);
check('sersemletme cast\'ı keser', casterBoss.cast === null);
check('kesme kuyruğu iptal eder', caster.worldBoss.queue.length === 0);
check('kesme açık pencere açar', caster.worldBoss.isExposed());
check('kesme duyurulur', caster.messages.some((line) => line.includes('kesildi')));

const unstoppable = fakeGame();
unstoppable.sceneId = 'bossarena';
unstoppable.worldBoss.summon({ manual: true });
unstoppable.worldBoss.castAdds(unstoppable.worldBoss.monster);
unstoppable.worldBoss.monster.status = { stun: { until: unstoppable.time + 0.8 } };
unstoppable.worldBoss.update(0.016);
check('kesilemez skill sersemletmeyle bozulmaz', unstoppable.worldBoss.monster.cast?.interruptible === false);

// --- Efektlerin sahneye hapsedilmesi ---
const effects = fakeGame();
effects.worldBoss.summon({ manual: true });
check('boss doğuş efektleri arenaya etiketli', effects.fxCalls.length >= 3
  && effects.fxCalls.every((fx) => fx.sceneId === 'bossarena'), JSON.stringify(effects.fxCalls.map((fx) => fx.sceneId)));
effects.sceneId = 'town';
effects.worldBoss.say('test');
effects.worldBoss.castQuake(effects.worldBoss.monster);
check('kasabadan üretilen boss efekti de arena etiketli', effects.fxCalls.every((fx) => fx.sceneId === 'bossarena'));
const beamStart = effects.fxCalls.length;
effects.worldBoss.castBeam(effects.worldBoss.monster);
const beamFx = effects.fxCalls.slice(beamStart);
const beamRing = beamFx.find((fx) => fx.type === 'ring');
check('kasabadaki oyuncu beam hedefi olmaz', beamRing
  && beamRing.x === effects.worldBoss.monster.x
  && beamRing.y === effects.worldBoss.monster.y + 180, JSON.stringify(beamRing));
check('boss uçan yazısı arenaya etiketli', effects.textCalls.length > 0
  && effects.textCalls.every((entry) => entry.sceneId === 'bossarena'), JSON.stringify(effects.textCalls.map((entry) => entry.sceneId)));

// --- Ölüm/arenada yeniden doğma akışı (kaynak denetimi) ---
const gameSource = fs.readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const renderSource = fs.readFileSync(new URL('../js/world/render.js', import.meta.url), 'utf8');
check('fx varsayılan olarak sahneye bağlanır', gameSource.includes('const sceneId = fx.sceneId || this.sceneId'));
check('uçan yazı sahneye bağlanır', gameSource.includes('sceneId: sceneId || this.sceneId'));
check('sahne geçişi eski efektleri temizler', /this\.hazards = \[\];[\s\S]{0,120}this\.fx = \[\];[\s\S]{0,80}this\.floatingTexts = \[\];/.test(gameSource));
check('render başka sahnenin efektini çizmez', renderSource.includes('fx.sceneId !== game.sceneId'));
check('render başka sahnenin yazısını çizmez', renderSource.includes('text.sceneId !== game.sceneId'));
check('render başka sahnenin zemin etkisini çizmez', renderSource.includes('hazard.sceneId !== game.sceneId'));
check('render başka sahnenin telegraph\'ını çizmez', renderSource.includes('monster.sceneId !== game.sceneId'));
check('render boss cast barını çizer', renderSource.includes('drawBossCastBar') && renderSource.includes("cast.interruptible ? '#7dd3fc'"));
check('hasar açık pencerede artar', gameSource.includes('this.worldBoss?.isExposed?.()') && gameSource.includes('damage * 1.5'));
check('dünya bossu ölümü cezasız', /inBossArena[\s\S]{0,800}this\.deathTimer = 5/.test(gameSource));
check('arena doğuşu güvenli kampta', /death\.worldBoss[\s\S]{0,1200}nearestFreePoint\(WORLD_BOSS_SAFE\.x/.test(gameSource));
check('ölümde altın/XP kaybı yok', /worldBoss: true,\s*goldPct: 0,\s*xpLoss: 0/.test(gameSource));
check('normal ölüm dünya bossunu sıfırlamaz', /monster\.dead \|\| !monster\.boss \|\| monster\.worldBoss/.test(gameSource));

// --- Performans: yardımcı sınırı, ömür ve temizlik ---
const perf = fakeGame();
perf.worldBoss.summon({ manual: true });
const perfBoss = perf.worldBoss.monster;
for (let i = 0; i < 12; i += 1) {
  perf.time += 2;
  perf.worldBoss.castAdds(perfBoss);
  // Çağırma 0.45 sn sonra düşer: sıra gerçekten işlenmeli.
  perf.time += 1;
  perf.worldBoss.processQueue();
  perf.worldBoss.pruneAdds(perfBoss);
}
const summoned = perf.monsters.filter((monster) => monster.summonedBy === perfBoss.id && !monster.dead);
check('yardımcı sayısı sınırı aşmaz', summoned.length <= WORLD_BOSS_ADD_CAP, String(summoned.length));
check('yardımcılar ömürlü ve yeniden doğmaz', summoned.length > 0
  && summoned.every((monster) => monster.despawnAt > 0 && monster.respawnTimer === Infinity));
const expireAt = Math.max(...summoned.map((monster) => monster.despawnAt || 0)) + 1;
perf.time = expireAt;
perf.worldBoss.pruneAdds(perfBoss);
check('süresi dolan yardımcı temizlenir', perf.monsters.filter((monster) => monster.summonedBy === perfBoss.id).length === 0,
  String(perf.monsters.length));
check('yardımcı ömrü tanımlı', WORLD_BOSS_ADD_LIFE === 45 && WORLD_BOSS_ADD_CAP === 6);

const bossModuleSource = fs.readFileSync(new URL('../js/systems/world-boss.js', import.meta.url), 'utf8');
const botsModuleSource = fs.readFileSync(new URL('../js/systems/bots.js', import.meta.url), 'utf8');
const monsterAiSource = fs.readFileSync(new URL('../js/systems/monster-ai.js', import.meta.url), 'utf8');
const bossUiSource = fs.readFileSync(new URL('../js/ui/world-boss-ui.js', import.meta.url), 'utf8');
check('yardımcı temizliği güncellemede çağrılır', bossModuleSource.includes('this.pruneAdds(boss)'));
check('çağırılan yaratık yeniden doğmaz', monsterAiSource.includes('if (monster.summonedBy)')
  && monsterAiSource.includes('monster.respawnTimer = Infinity'));
check('botlar arena dışında LOD ile simüle edilir', botsModuleSource.includes('bossArenaUnwatched')
  && botsModuleSource.includes('bot.bossLodAcc'));
check('bot yuva indeksi döngüden gelir', botsModuleSource.includes('this.fightWorldBoss(bot, worldBoss, dt, index)')
  && !botsModuleSource.includes('this.bots.indexOf(bot)'));
check('bot vuruş efekti yalnızca arenada', botsModuleSource.includes('this.game.sceneId === boss.sceneId'));
check('hasar tablosu DOM tazelemesi sınırlı', bossUiSource.includes('nowMs - this.boardAt >= 350'));

if (failures) {
  console.error(`\nWORLD_BOSS_FAIL (${failures})`);
  process.exit(1);
}
console.log('\nWORLD_BOSS_OK');
