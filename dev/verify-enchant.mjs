/**
 * Efsun sistemi regresyon kapısı: T1–T10 kademeleri, en fazla iki efsun,
 * yeniden efsunlama, Kilit Mührü ve taş sökme bedeli.
 * Çalıştırma: node dev/verify-enchant.mjs
 */
import fs from 'node:fs';
import { createPlayer, hydratePlayer } from '../js/core/player.js';
import { ENCHANT_RATES, MATERIALS, rollMaterials } from '../js/data/materials.js';
import {
  ENCHANT_MAX, ENCHANT_POOL, ENCHANT_TIER_COUNT, enchantBonuses, enchantList,
  enchantTierColor, enchantTierOdds, enchantValue, ensureEnchants, generateItem, getItemStats,
  itemEffectsList, itemStatsLine, rollEnchantTier,
} from '../js/data/items.js';
import {
  attemptEnchant, attemptReroll, enchantCost, rerollCost, toggleEnchantLock,
} from '../js/systems/forge.js';
import { ensureGems, gemCount, socketGem, unsocketCost, unsocketGem } from '../js/systems/gems.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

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

function withRandom(value, fn) {
  const original = Math.random;
  Math.random = () => value;
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

function makeGame() {
  const player = createPlayer({ name: 'Efsuncu', cls: 'warrior' });
  player.level = 20;
  player.gold = 1_000_000;
  player.materials = { forge: 50, essence: 5, evo: 0, melt: 0, ward: 0, ink: 5, lock: 5 };
  const game = {
    player,
    toasts: [],
    chatLines: [],
    ui: { toast: (message, kind) => game.toasts.push({ message, kind }) },
    chat: {
      system: (line) => game.chatLines.push(line),
      loot: (line) => game.chatLines.push(line),
    },
    hud: { refresh() {} },
    inventoryUI: { render() {} },
    forgeUI: { refresh() {} },
    save() {},
  };
  return game;
}

const makeItem = () => generateItem({ level: 20, rarity: 'rare' });

// ---- 1. Malzemeler ve düşüş oranları ----
check('Efsun Mürekkebi tanımlı', MATERIALS.ink?.name === 'Efsun Mürekkebi', MATERIALS.ink?.icon);
check('Kilit Mührü tanımlı', MATERIALS.lock?.name === 'Kilit Mührü', MATERIALS.lock?.icon);
check('mürekkep ve kilit ayrı malzemeler', MATERIALS.ink.id !== MATERIALS.lock.id);
check('kilit mührü normal avda neredeyse yok', ENCHANT_RATES.lock.normal <= 0.001, String(ENCHANT_RATES.lock.normal));
check('kilit mührü bosslarda belirgin daha sık', ENCHANT_RATES.lock.boss >= ENCHANT_RATES.lock.normal * 10);
check('mürekkep kilitten daha sık düşer', ENCHANT_RATES.ink.normal > ENCHANT_RATES.lock.normal,
  `${ENCHANT_RATES.ink.normal} / ${ENCHANT_RATES.lock.normal}`);
const dropped = withRandom(0, () => rollMaterials({ boss: true, tier: 3, gold: [1, 1] }));
check('boss düşüşünde mürekkep alanı var', dropped.ink === 1);
check('boss düşüşünde kilit alanı var', dropped.lock === 1);
check('normal düşüşte efsun alanları var', (() => {
  const normal = withRandom(0, () => rollMaterials({ tier: 1 }));
  return 'ink' in normal && 'lock' in normal;
})());

// ---- 2. T1–T10 kademeleri ve değer tavanı ----
check('efsun en fazla 2 yuva', ENCHANT_MAX === 2);
check('on efsun kademesi var', ENCHANT_TIER_COUNT === 10);
check('T10 en yüksek efsun değerini verir', enchantValue('attack', 10, 1) === ENCHANT_POOL.attack.max,
  String(enchantValue('attack', 10, 1)));
check('T1 en düşük efsun değerini verir', enchantValue('attack', 1, 1) === ENCHANT_POOL.attack.min);
check('kademe yükseldikçe değer artar', [1, 4, 7, 10].every((tier, index, tiers) => (
  index === 0 || enchantValue('hp', tier, 1) > enchantValue('hp', tiers[index - 1], 1)
)));
check('efsun değerleri eşya seviyesiyle büyür', enchantValue('attack', 10, 60) > enchantValue('attack', 10, 1));
check('T10 saldırı efsunu hâlâ ölçülü', enchantValue('attack', 10, 60) <= 40, String(enchantValue('attack', 10, 60)));
check('T10 can efsunu hâlâ ölçülü', enchantValue('hp', 10, 60) <= 170, String(enchantValue('hp', 10, 60)));
check('kademe zarı T1 ile başlar', withRandom(0, rollEnchantTier) === 1);
check('kademe zarı T10 ile biter', withRandom(0.99999, rollEnchantTier) === 10);
check('her kademenin rengi var', enchantTierColor(1) !== enchantTierColor(10));

// ---- 3. Efsun ekleme ve stat katkısı ----
const addGame = makeGame();
const addItem = makeItem();
addGame.player.inventory.push(addItem);
const first = attemptEnchant(addGame, addItem);
const second = attemptEnchant(addGame, addItem);
const third = attemptEnchant(addGame, addItem);
check('efsun eklenir', first.ok && second.ok, first.message);
check('iki efsundan sonra eklenmez', third.ok === false, third.message);
check('ikinci deneme toz harcamaz', addGame.player.materials.essence === 3, String(addGame.player.materials.essence));
check('en fazla 2 efsun tutulur', ensureEnchants(addItem).length === 2);
check('efsun sayacı diziyle eşleşir', addItem.enchantCount === 2);
check('efsunun kademesi 1–10 arasında', ensureEnchants(addItem).every((entry) => entry.tier >= 1 && entry.tier <= 10));
check('efsun listesi etiket taşır', enchantList(addItem).every((entry) => entry.label && entry.icon));
check('efsun listesi T10 tavanını bildirir', enchantList(addItem).every((entry) => entry.max >= entry.value));
check('efsun listesi açıklama taşır', enchantList(addItem).every((entry) => entry.desc.length > 5));
check('stat efsunu SVG simge adı taşır', enchantList({
  level: 20,
  enchants: [{ id: 'e_crit', stat: 'crit', tier: 5, value: 1.2, locked: false }],
})[0].iconName === 'crit');
check('etki efsunu SVG adı taşımaz', enchantList({
  level: 20,
  enchants: [{ id: 'e_leech2', stat: 'lifesteal', tier: 5, value: 1.2, locked: false }],
})[0].iconName === null);
check('kademe olasılıkları yüzde yüze tamamlanır',
  Math.abs(enchantTierOdds().reduce((sum, entry) => sum + entry.pct, 0) - 100) < 0.1);
check('T1 en olası kademedir', enchantTierOdds()[0].pct > enchantTierOdds()[9].pct);
check('eşya stat satırı ham simge adı basmaz', !/\b(crit|attack|armor)\b/.test(itemStatsLine(addItem)));

const plain = makeItem();
const baseAttack = getItemStats(plain).attack || 0;
plain.enchants = [{ id: 'e_attack', stat: 'attack', tier: 10, value: enchantValue('attack', 10, 20), locked: false }];
plain.enchantCount = 1;
check('efsun statlara eklenir', (getItemStats(plain).attack || 0) === baseAttack + enchantValue('attack', 10, 20));
check('efsun etkisi ayrı toplanır', enchantBonuses({
  enchants: [{ id: 'e_leech', stat: 'lifesteal', tier: 6, value: 1.2, locked: false }],
}).effects.lifesteal > 0);
check('etki efsunu listede görünür', itemEffectsList({
  effects: {},
  enchants: [{ id: 'e_leech', stat: 'lifesteal', tier: 6, value: 1.2, locked: false }],
}).some((entry) => entry.key === 'lifesteal'));

check('efsun ekleme maliyeti toz ister', enchantCost(addItem).essence === 1);
check('dolu eşyanın maliyeti doluyu bildirir', enchantCost(addItem).current === 2 && enchantCost(addItem).max === 2);

// ---- 4. Kilit ve yeniden efsunlama ----
const rerollGame = makeGame();
const rerollItem = makeItem();
rerollItem.enchants = [
  { id: 'keep', stat: 'hp', tier: 8, value: enchantValue('hp', 8, 20), locked: false },
  { id: 'swap', stat: 'armor', tier: 1, value: enchantValue('armor', 1, 20), locked: false },
];
rerollItem.enchantCount = 2;
rerollGame.player.inventory.push(rerollItem);

const noLockYet = attemptReroll(rerollGame, rerollItem);
check('kilitsiz yeniden efsun mürekkep harcar', noLockYet.ok && rerollGame.player.materials.ink === 4);
check('kilitsiz yeniden efsunda kilit harcanmaz', rerollGame.player.materials.lock === 5);

const kept = { ...ensureEnchants(rerollItem)[0] };
const lockResult = toggleEnchantLock(rerollGame, rerollItem, kept.id);
check('efsun kilitlenir', lockResult.ok && ensureEnchants(rerollItem)[0].locked === true);
check('kilitleme bir mühür harcar', rerollGame.player.materials.lock === 4);
const lockSecond = toggleEnchantLock(rerollGame, rerollItem, 'swap');
check('tüm efsunlar kilitlenemez', lockSecond.ok === false, lockSecond.message);

const inkBefore = rerollGame.player.materials.ink;
const lockBefore = rerollGame.player.materials.lock;
const goldBefore = rerollGame.player.gold;
const reroll = withRandom(0, () => attemptReroll(rerollGame, rerollItem));
const afterList = ensureEnchants(rerollItem);
check('yeniden efsun başarılı', reroll.ok && reroll.locked === 1);
check('kilitli efsun değişmez', afterList[0].stat === kept.stat && afterList[0].tier === kept.tier && afterList[0].value === kept.value);
check('kilitsiz efsun değişir', afterList[1].id === 'swap');
check('yeniden efsun mürekkep harcar', rerollGame.player.materials.ink === inkBefore - 1);
check('her yeniden efsunda kilit mühürü harcanır', rerollGame.player.materials.lock === lockBefore - 1);
check('yeniden efsun altın harcar', rerollGame.player.gold < goldBefore);
check('yeniden efsun maliyeti kilit sayısını bildirir', rerollCost(rerollItem, 1).lock === 1);
check('yeniden efsun maliyeti seviyeyle büyür', rerollCost({ level: 60, enchantCount: 2 }, 0).gold > rerollCost({ level: 10, enchantCount: 2 }, 0).gold);

const brokeGame = makeGame();
const brokeItem = makeItem();
brokeItem.enchants = [
  { id: 'b1', stat: 'hp', tier: 4, value: 20, locked: true },
  { id: 'b2', stat: 'attack', tier: 4, value: 5, locked: false },
];
brokeItem.enchantCount = 2;
brokeGame.player.inventory.push(brokeItem);
brokeGame.player.materials.lock = 0;
brokeGame.player.materials.ink = 3;
const noLockMat = attemptReroll(brokeGame, brokeItem);
check('kilit mührü yoksa yeniden efsun engellenir', noLockMat.ok === false);
check('başarısız yeniden efsun mürekkep harcamaz', brokeGame.player.materials.ink === 3);

const noInkGame = makeGame();
const noInkItem = makeItem();
noInkItem.enchants = [{ id: 'i1', stat: 'hp', tier: 3, value: 15, locked: false }];
noInkItem.enchantCount = 1;
noInkGame.player.inventory.push(noInkItem);
noInkGame.player.materials.ink = 0;
const noInk = attemptReroll(noInkGame, noInkItem);
check('mürekkep yoksa yeniden efsun engellenir', noInk.ok === false, noInk.message);
check('tek efsun kilitlenemez', toggleEnchantLock(noInkGame, noInkItem, 'i1').ok === false);

// ---- 5. Taş sökme bedeli ve taşın kaybı ----
const gemGame = makeGame();
const gemPlayer = gemGame.player;
ensureGems(gemPlayer);
gemPlayer.gems.kor[0] = 2;
const gemItem = generateItem({ level: 20, rarity: 'rare' });
gemPlayer.inventory.push(gemItem);
const socketOk = socketGem(gemPlayer, gemItem, 'kor', 1);
check('taş yuvaya takılır', socketOk.ok && gemItem.sockets[0]?.type === 'kor');
check('takılan taş keseden düşer', gemCount(gemPlayer, 'kor', 1) === 1);

const t1Cost = unsocketCost(gemPlayer, gemItem, { tier: 1 });
const t4Cost = unsocketCost(gemPlayer, gemItem, { tier: 4 });
check('taş sökme bedeli taş kademesiyle artar', t4Cost > t1Cost * 2, `${t1Cost} → ${t4Cost}`);
check('taş sökme bedeli eşya seviyesiyle artar',
  unsocketCost(gemPlayer, { level: 60 }, { tier: 1 }) > unsocketCost(gemPlayer, { level: 10 }, { tier: 1 }));

gemPlayer.gold = t1Cost - 1;
const poor = unsocketGem(gemPlayer, gemItem, 0);
check('altın yetmezse taş sökülmez', poor.ok === false && gemItem.sockets[0] !== null);
check('başarısız sökme altın harcamaz', gemPlayer.gold === t1Cost - 1);

gemPlayer.gold = t1Cost + 500;
const removed = unsocketGem(gemPlayer, gemItem, 0);
check('altın ödenince taş sökülür', removed.ok && gemItem.sockets[0] === null);
check('sökme bedeli altından düşer', gemPlayer.gold === 500);
check('sökülen taş kaybolur, keseye dönmez', gemCount(gemPlayer, 'kor', 1) === 1, String(gemCount(gemPlayer, 'kor', 1)));
check('sökme sonucu bedeli bildirir', removed.gold === t1Cost && removed.message.includes('toz oldu'));

// ---- 6. Eski kayıt göçü ve arayüz bağlantıları ----
const legacy = createPlayer({ name: 'Eski', cls: 'warrior' });
const oldItem = generateItem({ level: 10, rarity: 'rare' });
oldItem.enchantCount = 2;
delete oldItem.enchants;
legacy.inventory = [oldItem];
const restored = hydratePlayer(JSON.parse(JSON.stringify(legacy)));
check('eski kayıtta efsun dizisi tamamlanır', Array.isArray(restored.inventory[0].enchants));
const carriedLegacy = createPlayer({ name: 'Taşıyıcı', cls: 'mage' });
carriedLegacy.materials.ink = 3;
carriedLegacy.materials.lock = 2;
const carried = hydratePlayer(JSON.parse(JSON.stringify(carriedLegacy)));
check('mürekkep ve kilit kayıtta korunur', carried.materials.ink === 3 && carried.materials.lock === 2,
  `${carried.materials.ink}/${carried.materials.lock}`);
check('eski efsun sayacı diziyle eşitlenir', restored.inventory[0].enchantCount === restored.inventory[0].enchants.length);

const html = read('index.html');
const forgeUi = read('js/ui/forge-ui.js');
const tooltip = read('js/ui/tooltip.js');
const css = read('styles-extras.css');
check('efsun paneli html içinde', html.includes('id="forge-enchants"'));
check('yeniden efsunla düğmesi html içinde', html.includes('id="btn-reroll"'));
check('düğme yeniden efsunlamaya bağlı', forgeUi.includes('attemptReroll') && forgeUi.includes("getElementById('btn-reroll')"));
check('kilit düğmesi bağlı', forgeUi.includes('toggleEnchantLock') && forgeUi.includes('data-lock'));
check('efsun malzemeleri üst barda', forgeUi.includes("'ink'") && forgeUi.includes("'lock'"));
check('taş sökme onay ister', forgeUi.includes('unsocketCost') && forgeUi.includes("title: 'Taşı sök'"));
check('tooltip efsun kademesini gösterir', tooltip.includes('tt-enchants') && tooltip.includes('T${entry.tier}'));
check('efsun stilleri tanımlı', css.includes('.fe-row') && css.includes('.tt-ench'));
check('kademe çubuğu stilleri tanımlı', css.includes('.fe-bar i.on') && css.includes('.fe-max'));
check('demirci stat simgesini SVG olarak basar', forgeUi.includes('icon(STAT_META[entry.stat].icon)'));
check('demirci efsun satırında ham simge adı kalmaz', !forgeUi.includes('${entry.icon} ${entry.label}'));
check('tooltip efsun simgesini ayırır', tooltip.includes('entry.iconName ? icon(entry.iconName) : entry.icon'));

console.log(`\n${failed ? 'ENCHANT_FAIL' : 'ENCHANT_OK'} (${passed}/${passed + failed})`);
if (failed) process.exit(1);
