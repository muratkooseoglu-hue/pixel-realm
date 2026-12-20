/**
 * Üçüncü tur tutarlılık düzeltmeleri için davranışsal doğrulama.
 *
 * Kaynak-metin kontrolü yerine gerçek modülleri küçük sahte oyunlarla çalıştırır:
 * günlük in anahtarı, pazar havuzu, bot/parti kalıcılığı, sözleşme metni,
 * günlük bildirimi, kritik tavanı ve seviye eğrisi.
 */

import { createPlayer, hydratePlayer } from '../js/core/player.js';
import { ensureProgress } from '../js/systems/progress.js';
import { Market } from '../js/systems/market.js';
import { BotSystem } from '../js/systems/bots.js';
import { Contracts } from '../js/systems/contracts.js';
import { Dailies } from '../js/systems/dailies.js';
import { xpNeeded } from '../js/data/classes.js';
import { critMultiplier, COMBAT } from '../js/systems/balance.js';
import { saveSnapshot, loadSnapshot } from '../js/systems/save.js';
import { MONSTER_TYPES } from '../js/data/monsters.js';
import { enchantCost, evolveCost, upgradeCost } from '../js/systems/forge.js';
import { volleyHits, VOLLEY_SPREAD } from '../js/systems/monster-ai.js';
import { isWeakHit, openWeakPoint, WEAK_WINDOW } from '../js/systems/weakpoint.js';
import { updateBossPhases } from '../js/systems/boss-phases.js';
import { kryptScale, kryptRunReward } from '../js/systems/dungeon.js';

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

// localStorage sahte katmanı (save.js tarayıcı deposu bekler).
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

// 1. Gizli in gün anahtarı string olarak korunur.
const lairPlayer = { cls: 'warrior', level: 60, progress: { lairs: { day: '2026-11-29', cleared: ['lair_x'], types: ['wolf_den'], clears: 3 } } };
ensureProgress(lairPlayer);
check('gizli in gün anahtarı korunur', lairPlayer.progress.lairs.day === '2026-11-29', String(lairPlayer.progress.lairs.day));
check('gizli in temizlenen listesi korunur', lairPlayer.progress.lairs.cleared.length === 1);

// 2. Pazar havuzu ve endeksi kayıt turunda korunur.
const market = new Market({ player: { level: 60, name: 'Test' } });
market.pool = 1234;
market.saleLog = [{ price: 100 }, { price: 300 }, { price: 200 }];
const restoredMarket = new Market({ player: { level: 60, name: 'Test' } });
restoredMarket.restore(market.serialize());
check('pazar havuzu geri yüklenir', restoredMarket.pool === 1234, String(restoredMarket.pool));
check('pazar endeksi geri yüklenir', restoredMarket.marketIndex() === 200, String(restoredMarket.marketIndex()));

// 3. Pazar dışarıdan altın basmaz (zaman akışı kaldırıldı).
const closedMarket = new Market({
  player: { level: 60, name: 'Test' },
  chat: { market() {} },
  ui: { toast() {} },
});
closedMarket.pool = 1000;
closedMarket.update(120);
check('pazar havuzu zamanla artmaz', closedMarket.pool === 1000, String(closedMarket.pool));

// 4. Dolu çantayla alım reddedilir; para ve eşya değişmez.
const bagPlayer = createPlayer({ name: 'Çanta', cls: 'warrior' });
bagPlayer.inventory = Array.from({ length: 30 }, (_, i) => ({ id: `bag_${i}`, stats: {} }));
let receiveCalled = false;
const bagGame = {
  player: bagPlayer,
  receiveItem: () => { receiveCalled = true; return true; },
  save() {},
  marketUI: { refresh() {} },
  chat: { market() {} },
  ui: { toast() {} },
};
const bagMarket = new Market(bagGame);
bagMarket.listings = [{ id: 'L', isPlayer: false, price: 10, item: { id: 'x', name: 'X', value: 10 } }];
const bagResult = bagMarket.buyListing('L');
check('dolu çantada pazar alımı reddedilir', bagResult.ok === false && !receiveCalled);
check('dolu çantada altın korunur', bagPlayer.gold === 200, String(bagPlayer.gold));

// 5. Bot kimliği/seviyesi/altını/stoğu yeniden yüklemede korunur.
const botPlayer = createPlayer({ name: 'Bot', cls: 'warrior' });
botPlayer.level = 60;
const botGame = {
  player: botPlayer,
  chat: { level() {}, system() {}, loot() {}, bot() {} },
  market: { addBotListing() {} },
  ui: { toast() {} },
};
const bots = new BotSystem(botGame);
bots.spawnAll();
bots.bots[2].level = 33;
bots.bots[2].gold = 999;
bots.bots[2].name = 'Kalıcı Bot';
botPlayer.progress.bots = bots.serialize();
const botsAgain = new BotSystem(botGame);
botsAgain.spawnAll();
check('bot kimliği sabit kalır', botsAgain.bots[2].id === 'bot_2', botsAgain.bots[2].id);
check('bot seviyesi korunur', botsAgain.bots[2].level === 33, String(botsAgain.bots[2].level));
check('bot altını korunur', botsAgain.bots[2].gold === 999, String(botsAgain.bots[2].gold));
check('bot adı korunur', botsAgain.bots[2].name === 'Kalıcı Bot', botsAgain.bots[2].name);
check('bot tam canla doğar', botsAgain.bots[2].hp === botsAgain.bots[2].maxHp);

// 6. Parti ve pazar durumu kayıt turunda korunur.
botPlayer.party = ['bot_2'];
saveSnapshot(botPlayer, [], { pool: 777, saleLog: [] });
const snapshot = loadSnapshot();
const loaded = hydratePlayer(snapshot);
check('parti kayda yazılır', Array.isArray(snapshot.party) && snapshot.party.includes('bot_2'));
check('parti geri yüklenir', loaded.party.includes('bot_2'));
check('pazar havuzu kayıtta tutulur', snapshot.market?.pool === 777, String(snapshot.market?.pool));
check('bot durumu kayıtta tutulur', Object.keys(snapshot.progress?.bots || {}).length === 9);

// 7. Sözleşme metni ölçeklenen hedefle aynı sayıyı gösterir.
const contractPlayer = createPlayer({ name: 'Sözleşme', cls: 'warrior' });
contractPlayer.level = 60;
const contracts = new Contracts({ player: contractPlayer });
const cull = contracts.def('cull');
const cullTarget = contracts.targetFor(cull, 60);
check('sözleşme metni hedefi gösterir', contracts.describe(cull, cullTarget).includes(String(cullTarget)), contracts.describe(cull, cullTarget));
check('sözleşme ödülü seviyeyle büyür', contracts.rewardFor(cull, 60).xp > 3000, String(contracts.rewardFor(cull, 60).xp));

// 8. Günlük görev tamamlandığında yalnızca bir kez bildirilir.
let toastCount = 0;
const dailyPlayer = createPlayer({ name: 'Günlük', cls: 'warrior' });
const dailyGame = {
  player: dailyPlayer,
  ui: { toast() { toastCount += 1; } },
  chat: { system() {} },
  journalUI: { refresh() {} },
};
const dailies = new Dailies(dailyGame);
const dailyData = dailies.ensure();
const quest = dailyData.quests[0];
dailyData.progress[quest.key] = quest.target;
dailies.bump(quest.kind, 0);
dailies.bump(quest.kind, 0);
check('günlük görev bildirimi tekrarlanmaz', toastCount === 1, String(toastCount));

// 9. Kritik tabanı belgelenen tavanı aşmaz.
check('kritik tabanı 2.2 tavanında kalır', critMultiplier(60, 0) === COMBAT.critCap, String(critMultiplier(60, 0)));
check('kritik bonusuyla üst sınır 2.55', Math.abs(critMultiplier(60, 5) - 2.55) < 0.001);

// 10. Seviye eğrisi 13 ekipman kademesine nefes bırakır.
check('Sv60 XP eşiği 90 binin üzerinde', xpNeeded(60) > 90000, String(xpNeeded(60)));
check('seviye eğrisi Sv30-Sv60 arasında 2.5 kattan fazla büyür', xpNeeded(60) / xpNeeded(30) > 2.5);

// 11. Zindan günlük ödül anahtarı kayıt modelinde bulunur.
check('zindan günlük ödül anahtarı var', createPlayer({ name: 'Z', cls: 'warrior' }).progress.dungeon.rewardDay === null);

// 12. Kaynak düzeyinde kalan tutarlılıklar.
import { readFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
check('yaratık başka sahnedeki botu hedeflemez', read('../js/systems/monster-ai.js').includes('bot.sceneId !== game.sceneId'));
check('av günlüğü menüye taşınır', read('../js/ui/hud.js').includes("['btn-hunt', 'Av Günlüğü', 'B']"));
check('canvas klavye odağı kazanır', read('../index.html').includes('tabindex="0"') && read('../index.html').includes('role="application"'));
check('pazar zaman akışı kaldırıldı', !read('../js/systems/market.js').includes('this.pool + dt * 2'));
check('parti yakını aynı sahneyle sınırlı', read('../js/systems/party.js').includes('bot.sceneId === this.game.sceneId'));
check('başka sahne daveti reddedilir', read('../js/systems/party.js').includes('Bu oyuncu başka bir bölgede.'));
check('panel saldırı hızını iki kez saymaz', !read('../js/ui/stats-ui.js').includes('stats.speed + skills.attackSpeedPct'));
check('panel DPS kritik çarpanını savaş formülünden alır', read('../js/ui/stats-ui.js').includes('critMultiplier(player.level'));
check('altın hedefleri tek yoldan beslenir', read('../js/game.js').includes('trackGold(value)') && read('../js/systems/dungeon.js').includes('game.addGold'));
check('bölge boss\'ları da cast bar açar', read('../js/systems/monster-ai.js').includes('monster.cast = {') && read('../js/systems/monster-ai.js').includes('clearBossCast(monster)'));
check('cast bar tüm boss\'larda çizilir', !read('../js/world/render.js').includes('if (monster.worldBoss) drawBossCastBar'));
check('menü dört grupta toplanır', (read('../js/ui/hud.js').match(/title: '(Hedefler|Karakter|Dünya|Sistem)'/g) || []).length === 4);
check('dünya bossu öfkeyle zayıf nokta açar', read('../js/systems/world-boss.js').includes('openWeakPoint(this.game, boss)'));
check('can/mana çubukları ekran okuyucuya açık', read('../index.html').includes('id="hp-bar" role="progressbar"') && read('../index.html').includes('id="mana-bar" role="progressbar"'));
check('çubuk yüzdeleri her yenilemede güncellenir', read('../js/ui/hud.js').includes("setAttribute('aria-valuenow'"));
check('Kript XP ölçeği seviyeyle büyür', kryptScale(1).xp === 1.4 && Math.abs(kryptScale(60).xp - 25) < 0.001);
check('Kript altın ölçeği daha yavaş büyür', Math.abs(kryptScale(60).gold - 4) < 0.001);
check('tam Kript koşusu Sv60\'ta 100k XP üstü', kryptRunReward(60, 0, 1).xp > 100000);
check('risk ödülü çarpar', kryptRunReward(60, 2, 1).xp > kryptRunReward(60, 0, 1).xp);
check('kat ödülü ölçeği kullanır', read('../js/systems/dungeon.js').includes('floor.reward.gold * 0.5 * mult * scale.gold'));
check('parti paneli çevrimiçi oyuncuları listeler', read('../js/ui/party-ui.js').includes('remotePlayers') && read('../js/ui/party-ui.js').includes('dmUI?.open'));
check('sohbet komutları yerel yanıtlanır', read('../js/ui/chat-ui.js').includes('command(text)') && read('../js/ui/chat-ui.js').includes(`['yardim', 'help', '?']`));
check('yardım ekranı zayıf noktayı anlatır', read('../index.html').includes('Zayıf nokta'));
check('yardım ekranı sohbet komutlarını listeler', read('../index.html').includes('<kbd>/zar [yüz]</kbd>'));
check('ekran okuyucu duyuru bölgesi var', read('../index.html').includes('id="sr-alerts"') && read('../styles-extras.css').includes('.sr-only'));
check('düşük can duyurusu 6 saniyede sınırlı', read('../js/ui/hud.js').includes('now - (this.srLowAt || -99) >= 6'));

// 13. Boss ödül sıralaması: son boss, alt seviye boss'lardan az XP vermez.
const bossRatio = (type) => type.xp / type.hp;
check('Boş Taht Bekçisi Kül Lordu\'ndan çok XP verir', MONSTER_TYPES.throneWarden.xp > MONSTER_TYPES.ashlord.xp * 3, String(MONSTER_TYPES.throneWarden.xp));
check('Boş Taht Bekçisi Donmuş Hükümdar\'dan çok XP verir', MONSTER_TYPES.throneWarden.xp > MONSTER_TYPES.frostking.xp, `${MONSTER_TYPES.throneWarden.xp} > ${MONSTER_TYPES.frostking.xp}`);
const bossTypes = Object.values(MONSTER_TYPES).filter((type) => type.boss && type.id !== 'worldTitan');
const weakestBoss = bossTypes.reduce((worst, type) => (bossRatio(type) < bossRatio(worst) ? type : worst));
check('hiçbir boss XP/can oranında 0.24\'un altına düşmez', bossRatio(weakestBoss) >= 0.24, `${weakestBoss.id} ${bossRatio(weakestBoss).toFixed(3)}`);

// 14. Demirci maliyetleri hem seviye hem eşya kademesiyle büyür.
const earlyUpgrade = upgradeCost({ level: 1, upgrade: 9 }).gold;
const lateUpgrade = upgradeCost({ level: 60, upgrade: 9 }).gold;
check('Sv60 +10 maliyeti erken oyunun 5 katından fazla', lateUpgrade > earlyUpgrade * 5, `${earlyUpgrade} → ${lateUpgrade}`);
check('Sv60 +10 maliyeti saatlik altın akışına göre anlamlı', lateUpgrade > 15000, `${lateUpgrade} altın`);
check('efsun maliyeti seviyeyle büyür', enchantCost({ level: 60 }).gold > enchantCost({ level: 1 }).gold * 4, `${enchantCost({ level: 1 }).gold} → ${enchantCost({ level: 60 }).gold}`);
check('evrim maliyeti seviyeyle büyür', evolveCost({ level: 60 }).gold >= evolveCost({ level: 1 }).gold * 5, `${evolveCost({ level: 1 }).gold} → ${evolveCost({ level: 60 }).gold}`);

// 15. Yaylı saldırı hasarı telegraph konisiyle aynı alana düşer.
const volleyCaster = { x: 0, y: 0, range: 260 };
check('yaylı saldırı önündeki hedefi vurur', volleyHits(volleyCaster, 0, { x: 200, y: 0 }));
check('yaylı saldırı arkasındaki hedefi ıskalar', !volleyHits(volleyCaster, 0, { x: -200, y: 0 }));
check('yaylı saldırı menzil dışını ıskalar', !volleyHits(volleyCaster, 0, { x: 400, y: 0 }));
check('yaylı saldırı koni kenarını vurur', volleyHits(volleyCaster, 0, {
  x: 200 * Math.cos(VOLLEY_SPREAD * 0.8),
  y: 200 * Math.sin(VOLLEY_SPREAD * 0.8),
}));
check('yaylı saldırı koni dışını ıskalar', !volleyHits(volleyCaster, 0, {
  x: 200 * Math.cos(1.0),
  y: 200 * Math.sin(1.0),
}));

// 16. Zayıf nokta: faz değişiminde açılan çekirdek, doğru konumdan %50 hasar.
const weakBoss = { x: 100, y: 100, radius: 30, facing: 1 };
check('pencere kapalıyken zayıf vuruş yok', !isWeakHit(weakBoss, { x: 70, y: 83 }, 5));
openWeakPoint({ time: 10 }, weakBoss);
check('faz çekirdeği zamanla açılır', weakBoss.weakOpenUntil === 10 + WEAK_WINDOW);
check('çekirdekten vuruş sayılır', isWeakHit(weakBoss, { x: 74, y: 84 }, 12));
check('ön taraftan vuruş sayılmaz', !isWeakHit(weakBoss, { x: 130, y: 100 }, 12));
check('pencere kapanınca bonus biter', !isWeakHit(weakBoss, { x: 74, y: 84 }, 10 + WEAK_WINDOW + 0.1));

const phaseBoss = {
  boss: true, typeId: 'treant', name: 'Koru Lordu', baseName: 'Koru Lordu', hp: 60, maxHp: 100,
  x: 200, y: 200, radius: 30, facing: 1, attack: 40, attackCd: 1.2, sceneId: 'forest', phaseState: { done: 0 },
};
const phaseGame = {
  time: 20, hazards: [], monsters: [phaseBoss], sceneId: 'forest',
  chat: { system() {} }, addFloatingText() {}, addFx() {},
};
updateBossPhases(phaseGame, phaseBoss);
check('boss fazı çekirdeği açar', (phaseBoss.weakOpenUntil || 0) === 20 + WEAK_WINDOW);
check('faz hasarı zayıf noktayla ödüllendirilir', isWeakHit(phaseBoss, { x: 200 - 30 * 0.85, y: 200 - 30 * 0.55 }, 21.5));
check('faz hasarı ön taraftan ödüllendirilmez', !isWeakHit(phaseBoss, { x: 200 + 30 * 0.85, y: 200 - 30 * 0.55 }, 21.5));

console.log('');
if (failures.length) {
  console.log(`CONSISTENCY_FAIL (${passed}/${passed + failures.length})`);
  process.exit(1);
}
console.log(`CONSISTENCY_OK (${passed})`);
