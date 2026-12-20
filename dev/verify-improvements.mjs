/**
 * Mevcut sistem iyileştirmeleri (30+ revizyon) için regresyon kontrolü.
 *
 * Çalıştırma: node dev/verify-improvements.mjs
 */
import fs from 'node:fs';
import { critMultiplier, COMBAT } from '../js/systems/balance.js';
import { mitigation } from '../js/systems/balance.js';
import { upgradeCost, enchantCost, forgeStonePrice } from '../js/systems/forge.js';
import { blessingCost } from '../js/systems/blessings.js';
import { Market } from '../js/systems/market.js';
import { createPlayer, hydratePlayer } from '../js/core/player.js';
import { generateItem, computeItemValue } from '../js/data/items.js';
import { xpNeeded } from '../js/data/classes.js';
import { ensureProgress, createProgress } from '../js/systems/progress.js';
import { Contracts } from '../js/systems/contracts.js';

const read = (file) => fs.readFileSync(new URL(`../js/${file}`, import.meta.url), 'utf8');
const game = read('game.js');
const monsterAi = read('systems/monster-ai.js');
const combat = read('systems/combat.js');
const hud = read('ui/hud.js');
const marketUi = read('ui/market-ui.js');
const save = read('systems/save.js');
const dungeon = read('systems/dungeon.js');
const dailies = read('systems/dailies.js');
const forge = read('systems/forge.js');

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`ok   ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed += 1;
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1-3: Kritik çarpanı tek kaynak ve tavan.
check('kritik tabanı seviyeyle büyür', critMultiplier(1) < critMultiplier(40));
check('kritik beceri bonusu en fazla %35', critMultiplier(60, 5) === COMBAT.critCap + COMBAT.critBonusCap);
check('kritik hasarı tavanı 2.55', Math.abs(critMultiplier(60, 5) - 2.55) < 0.001);
check('kritik bonusu negatifse yok sayılır', critMultiplier(60, -1) === critMultiplier(60, 0));
check('vuruşta tek kritik kaynağı kullanılır', game.includes('critMultiplier(player.level, critBonus)'));

// 4: Hasar varyansı daraltıldı.
check('hasar varyansı 0.94–1.06', combat.includes('rand(0.94, 1.06)'));

// 5-6: Yaratık AI iyileştirmeleri.
check('öfkeli yaratık hasarı artar', monsterAi.includes('monster.enraged ? monster.attack * 1.12'));
check('menzilli isabet oyun zamanına bağlı', monsterAi.includes('game.afterDelay(0.22') && !/setTimeout\(\(\) => \{\s*if \(targetKind === 'player'/.test(monsterAi));
check('bot zırhı hedefe uygulanır', monsterAi.includes('function targetArmor') && monsterAi.includes('targetArmor(game, targetKind, targetBot)'));
check('hücum engelde durur', /if \(isBlocked\(nx, ny, monster\.radius\) \|\| isTownPoint\(nx, ny\)\) break;/.test(monsterAi));
check('telegraf kesilince bekleme cezası', monsterAi.includes('monster.windupCd = Math.max(monster.windupCd || 0'));
check('zemin hasarı öfke çarpanını kullanır', monsterAi.includes('effectiveAttack(monster) * 0.25'));

// 7-9: Geliştirme/efsun/cevher ekonomisi.
const low = { level: 1, upgrade: 0 };
const high = { level: 60, upgrade: 0 };
check('geliştirme maliyeti seviyeyle artar', upgradeCost(high).gold > upgradeCost(low).gold * 5);
const maxHigh = { level: 60, upgrade: 9 };
check('+10 geç oyunda pahalı', upgradeCost(maxHigh).gold > 5000, `${upgradeCost(maxHigh).gold} altın`);
check('efsun maliyeti seviyeyle artar', enchantCost(high).gold > enchantCost(low).gold * 3);
check('demir cevheri fiyatı seviyeyle artar', forgeStonePrice({ level: 60 }) > forgeStonePrice({ level: 1 }) * 2);
check('demirci bildirimi maliyeti gösterir', forge.includes('altın, -${cost.forge} cevher'));

// 10: İksir fiyatı.
check('iksir fiyatı seviyeye bağlı', game.includes('potionPrice()') && game.includes('25 + Math.max(0, (this.player?.level || 1) - 1) * 2'));

// 11-14: Pazar ekonomisi.
const market = new Market({ player: { level: 60, gold: 0, name: 'Test' } });
check('pazar alıcı havuzu var', market.pool === 2500);
market.saleLog = [100, 200, 300, 400, 500].map((price) => ({ price }));
check('pazar endeksi medyanı verir', market.marketIndex() === 300);
check('pazar ilanları 60. seviyeye kadar', read('systems/market.js').includes('1, 60'));
check('pazar vergisi %5', read('systems/market.js').includes('listing.price * 0.05'));
check('bot alımı havuzdan öder', read('systems/market.js').includes('this.pool -= listing.price'));
check('satış net tutarı bildirir', game.includes('onMarketSale(listing, buyer, net = listing.price)'));

// 15: Çanta dolu davranışı.
check('çanta doluysa eşya altına dönüşür', game.includes('altına dönüştü'));

// 16-17: Ustalık ve kayıt.
check('ustalık XP yaratık seviyesiyle ölçeklenir', game.includes('Math.min(1.4, monster.level / 40)'));
const overflow = hydratePlayer({ name: 'Taşma', cls: 'warrior', level: 60, xp: 9_999_999 });
check('eski kayıtta Sv60 XP Miras puanına dönüşür', overflow && overflow.xp === 0 && overflow.progress.revival.points === 30, overflow ? `${overflow.xp} XP / ${overflow.progress.revival.points} puan` : 'yok');

// 18-20: Günlük ve sözleşme hedefleri.
check('günlük altın hedefi dengelendi', dailies.includes('180 + level * 20'));
const contractGame = { player: createPlayer({ name: 'Sözleşme', cls: 'warrior' }) };
const contracts = new Contracts(contractGame);
const cull = contracts.def('cull');
check('sözleşme hedefi seviyeyle büyür', contracts.targetFor(cull, 60) > contracts.targetFor(cull, 1));
check('sözleşme ödülü hedefle tutarlı', contracts.targetFor(cull, 1) === cull.target);

// 21-22: Zindan rekorları ve arena riski.
const progress = createProgress();
check('zindan rekoru risk bazında tutulur', progress.dungeon.bestByRisk && typeof progress.dungeon.bestByRisk === 'object');
const legacy = { name: 'Eski', cls: 'mage', level: 10, progress: { dungeon: { clears: 2, maxFloor: 2, bestByRisk: { 0: 91, 2: '77' } } } };
const restored = hydratePlayer(legacy);
check('eski kayıt rekoru göç eder', restored.progress.dungeon.bestByRisk['2'] === 77);
check('zindan en iyi süreyi kaydeder', dungeon.includes('progress.dungeon.bestByRisk[risk] = duration'));
check('arena riski dalga seviyesini etkiler', dungeon.includes('randInt(1, 3) + (this.run.risk || 0)'));

// 23-26: Arayüz ve kayıt davranışı.
check('bildirim tekrarı bastırılır', hud.includes('this.lastToast') && hud.includes('< 1500'));
check('pazar ipucu endeks gösterir', marketUi.includes('Endeks:'));
check('ölüm özeti önemsiz kalemleri atar', game.includes('row.amount / total >= 0.02'));
check('sıfırlama yedekleri de siler', /clearSnapshot[\s\S]{0,400}BACKUP_SLOTS/.test(save));

// 27-28: Kutsama ve eşya değeri eğrisi.
const blessPlayer = createPlayer({ name: 'Kutsama', cls: 'healer' });
const first = blessingCost(blessPlayer, 'war');
blessPlayer.progress.blessings.war = 9;
const last = blessingCost(blessPlayer, 'war');
check('kutsama üst kademeleri pahalıdır', last > first * 4, `${first} → ${last}`);
const plain = generateItem({ level: 60, rarity: 'rare' });
// Aynı eşyanın klonu: iki bağımsız rastgele eşya bazen düşük zarlı +10'u
// yüksek zarlı düz eşyayla kıyaslayıp testi rastgele kırıyordu.
const upgraded = JSON.parse(JSON.stringify(plain));
upgraded.upgrade = 10;
check('+10 eşya değeri yükseltmeyi yansıtır', computeItemValue(upgraded) > computeItemValue(plain) * 1.8);

// 29: Stat migrasyonu bozulmuyor.
const survivor = createPlayer({ name: 'Göç', cls: 'ranger' });
ensureProgress(survivor);
check('ilerleme modeli bozulmadan tamamlanır', !!survivor.progress.dungeon.bestByRisk && Array.isArray(survivor.progress.dailies.quests));

// 30: Zırh azaltması hâlâ tek formül.
check('zırh azaltması tek formülden gelir', typeof mitigation(100, 10) === 'number' && mitigation(0, 10) === 1);

// ---- İkinci tur: savaş/parti/AI rötuşları ----
const bossPhases = read('systems/boss-phases.js');
const abilities = read('systems/abilities.js');
const bots = read('systems/bots.js');
const party = read('systems/party.js');
const events = read('systems/events.js');

check('yavaşlatan boss alanı oyuncuyu gerçekten yavaşlatır', bossPhases.includes('slowPlayer: phase.slow ?? 0.45') && monsterAi.includes("addStatus(player, 'slow', { time: now"));
check('boss alan hasarı saldırıyla ölçeklenir', bossPhases.includes('Math.round(monster.attack * 0.22)'));
check('Taht Bekçisi faz kazanır', bossPhases.includes('throneWarden: {') && bossPhases.includes('Taht Mührü'));
check('faz çağrısı yardımcı tavanına uyar', bossPhases.includes('>= 8) break;'));
check('öfke hasarı iki kez çarpılmaz', !game.includes('sourceMonster?.enraged'));
check('yavaşlatma iki kez uygulanmaz', !monsterAi.includes('const slow = monster.status?.slow?.until'));
check('menzilli ok hareketle ıskalanabilir', monsterAi.includes('dist(game.player.x, game.player.y, aimX, aimY) > 70)'));
check('grup botları da on-hit etkisi alır', monsterAi.includes('applyOnHit(game, monster, false, targetBot)'));
check('bot LOD adımı döngüye sızmaz', bots.includes('let dt = frameDt;'));
check('botlar Sv60\'a kadar gelişir', bots.includes('bot.level < 60'));
check('bot istatistikleri doğrusal kalmaz', bots.includes('Math.min(0.9, Math.max(0, bot.level - 1) * 0.02)'));
check('dünya bossu hasarı bot saldırısından gelir', bots.includes('bot.attack * 0.8'));
check('gruba katılan bot seviye yetişir', party.includes('player.level - 4'));
check('yenilmiş bot davet edilemez', party.includes('Bu oyuncu şu an yenilmiş durumda.'));
check('grup XP bonusu ölümle dalgalanmaz', party.includes('this.memberIds().length) * 8'));
check('yetenek menzildeki hedefe geçer', abilities.includes('game.nearestMonster(searchRange)'));
check('sersemletme süresi güvenli', abilities.includes('Number.isFinite(seconds)'));
check('başka sahnedeki olay slotu serbest kalır', events.includes('event.sceneId !== game.sceneId) return false'));

console.log(`\n${failed ? 'IMPROVEMENTS_FAIL' : 'IMPROVEMENTS_OK'} (${passed}/${passed + failed})`);
if (failed) process.exit(1);
