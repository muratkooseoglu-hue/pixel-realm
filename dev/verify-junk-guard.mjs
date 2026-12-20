/**
 * Çöp satışında taş koruması.
 *
 * Çöp filtresi taşları yok sayıyordu: taş yuvaları dolu sıradan bir eşya "çöp"
 * sayılıp taşlarıyla satılıyordu ve sökülen taş geri gelmediği için (R56) taş
 * kalıcı olarak kayboluyordu. Artık `junkProtection()` tek yerde karar verir;
 * çanta panelindeki "Değersizleri sat" ve Eskici Vasil aynı korumayı okur.
 *
 * Çalıştırma: node dev/verify-junk-guard.mjs
 */
import { readFileSync } from 'node:fs';
import { createPlayer } from '../js/core/player.js';
import { generateItem } from '../js/data/items.js';
import {
  junkGold, junkProtection, sellJunk, setLootSetting, shouldAutoSell,
} from '../js/systems/loot-filter.js';

let passed = 0;
let failed = 0;
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failed += 1;
  console.log('FAIL', name, detail);
};

const read = (path) => readFileSync(new URL(`../js/${path}`, import.meta.url), 'utf8');

const plain = generateItem({ level: 1, rarity: 'common', baseId: 'heavy_armor_t0' });
const gemmed = generateItem({ level: 1, rarity: 'common', baseId: 'heavy_armor_t0' });
const upgraded = generateItem({ level: 1, rarity: 'common', baseId: 'heavy_armor_t0' });
const enchanted = generateItem({ level: 1, rarity: 'common', baseId: 'heavy_armor_t0' });
const evolved = generateItem({ level: 1, rarity: 'common', baseId: 'heavy_armor_t0' });
const uncommon = generateItem({ level: 3, rarity: 'uncommon', baseId: 'heavy_armor_t1' });
const rare = generateItem({ level: 5, rarity: 'rare', baseId: 'heavy_armor_t2' });

for (const item of [plain, gemmed, upgraded, enchanted, evolved]) {
  item.sockets = (item.sockets || []).map(() => null);
}
gemmed.sockets[0] = { type: 'kor', tier: 1 };
upgraded.upgrade = 2;
enchanted.enchantCount = 1;
evolved.evolved = true;

// --- Koruma kararı ---------------------------------------------------------
check('düz çöp korunmaz', junkProtection(plain) === null);
check('taşlı eşya korunur', junkProtection(gemmed) === 'gem');
check('geliştirilmiş eşya korunur', junkProtection(upgraded) === 'upgrade');
check('efsunlu eşya korunur', junkProtection(enchanted) === 'enchant');
check('evrimleşmiş eşya korunur', junkProtection(evolved) === 'evolved');
check('nadir eşya korunur', junkProtection(rare) === 'rare');
check('sıradışı çöp sayılır', junkProtection(uncommon) === null);
check('boş eşya güvenli', junkProtection(null) === 'empty');
check('taş koruması kapatılamaz (bilinçli)', junkProtection(gemmed, { keepUpgrades: false, keepRare: false }) === 'gem');
check('geliştirme koruması kapatılabilir', junkProtection(upgraded, { keepUpgrades: false }) === null);
check('nadirlik koruması kapatılabilir', junkProtection(rare, { keepRare: false }) === null);
check('set koruması isteğe bağlı', junkProtection({ rarity: 'common', armorType: 'plate' }, { keepSets: true }) === 'set');

// --- Çanta satışı ----------------------------------------------------------
const player = createPlayer({ name: 'Hurdaci', cls: 'warrior' });
player.inventory = [plain, gemmed, upgraded, enchanted, evolved, uncommon, rare];
const goldBefore = player.gold;
const result = sellJunk(player);
check('yalnızca çöp satılır', result.sold === 2, JSON.stringify(result));
check('korunan eşya sayılır', result.kept === 5, JSON.stringify(result));
check('taşlı eşya çantada kalır', player.inventory.includes(gemmed));
check('geliştirilmiş eşya çantada kalır', player.inventory.includes(upgraded));
check('nadir eşya çantada kalır', player.inventory.includes(rare));
check('düz çöp çantadan düştü', !player.inventory.includes(plain));
check('altın arttı', player.gold > goldBefore && result.gold >= 2, JSON.stringify({ gold: player.gold, before: goldBefore }));
check('taşlı eşyanın taşı kaybolmaz', gemmed.sockets[0]?.type === 'kor');
check('çöp fiyatı en az 1', junkGold(plain) >= 1);
check('boş çantada satış yok', (() => {
  const empty = createPlayer({ name: 'Bos', cls: 'mage' });
  const out = sellJunk(empty);
  return out.sold === 0 && out.kept === 0 && out.gold === 0;
})());

// --- Otomatik satış (av ganimeti) -----------------------------------------
const lootPlayer = createPlayer({ name: 'Avci', cls: 'ranger' });
setLootSetting(lootPlayer, 'autoSell', true);
setLootSetting(lootPlayer, 'keepUpgrades', true);
check('otomatik satış: düz çöp satılır', shouldAutoSell(lootPlayer, plain) === true);
check('otomatik satış: taşlı eşya korunur', shouldAutoSell(lootPlayer, gemmed) === false);
check('otomatik satış: geliştirilmiş korunur', shouldAutoSell(lootPlayer, upgraded) === false);
setLootSetting(lootPlayer, 'keepUpgrades', false);
check('ayar kapatılınca geliştirilmiş satılır', shouldAutoSell(lootPlayer, upgraded) === true);
check('taş koruması ayardan bağımsız', shouldAutoSell(lootPlayer, gemmed) === false);
setLootSetting(lootPlayer, 'minLevel', 5);
check('seviye eşiği hâlâ çalışır', shouldAutoSell(lootPlayer, plain) === false);
setLootSetting(lootPlayer, 'autoSell', false);
check('filtre kapalıyken satış yok', shouldAutoSell(lootPlayer, plain) === false);

// --- Arayüz bağlantısı ----------------------------------------------------
const lootSrc = read('systems/loot-filter.js');
check('taş sayacı paylaşılır', lootSrc.includes("import { socketedCount } from './gems.js'"));
check('korumayı taş sayacı sürer', lootSrc.includes('if (socketedCount(item) > 0) return') && lootSrc.includes("'gem'"));
check('otomatik satış korumayı okur', lootSrc.includes('if (junkProtection(item, {'));
check('çanta satışı korumayı okur', lootSrc.includes('if (junkProtection(item, {'));
check('korunan sayısı döner', lootSrc.includes('kept += 1') && lootSrc.includes('return { gold, sold, kept }'));

const invSrc = read('ui/inventory.js');
check('düğme ipucu taşı söyler', invSrc.includes('taşsız eşyaları satar') && invSrc.includes('taşlı/efsunlu eşyaya dokunmaz'));
check('bildirim korunanı yazar', invSrc.includes('${result.kept} eşya korundu'));

const gameSrc = read('game.js');
check('eskici aynı korumayı kullanır', gameSrc.includes('junkProtection(item, { keepRare: false, keepUpgrades: true })'));
check('eskici korunanı bildirir', gameSrc.includes('değerli eşya korundu'));
check('eskici yalnızca çöpü satar', gameSrc.includes("item.rarity === 'common' && !item.unique"));

console.log(failed ? `JUNK_GUARD_FAIL (${failed})` : `JUNK_GUARD_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
