/**
 * Demirci atölyesi regresyon kapısı: kırılma riski, Örs Mührü, güvenli basım
 * ve toplu eritme. Çalıştırma: node dev/verify-forge.mjs
 */
import fs from 'node:fs';
import { createPlayer, hydratePlayer } from '../js/core/player.js';
import { MATERIALS, WARD_RATES, rollMaterials } from '../js/data/materials.js';
import { generateItem } from '../js/data/items.js';
import {
  attemptUpgrade, upgradeCost, meltJunk, SAFE_UPGRADE, BULK_MELT_RARITIES,
} from '../js/systems/forge.js';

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

/** Tüm rastgele zarları en yükseğe çeker: başarısızlık garantilenir. */
function forceFailure(fn) {
  const original = Math.random;
  Math.random = () => 0.999;
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

function makeGame() {
  const player = createPlayer({ name: 'Demirci', cls: 'warrior' });
  player.level = 20;
  player.gold = 500_000;
  player.materials = { forge: 99, essence: 5, evo: 5, melt: 0, ward: 0 };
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

const makeItem = (upgrade = 3) => {
  const item = generateItem({ level: 20, rarity: 'rare' });
  item.upgrade = upgrade;
  return item;
};

// ---- 1. Malzeme ve düşüş oranları ----
check('Örs Mührü malzemesi tanımlı', MATERIALS.ward?.name === 'Örs Mührü', MATERIALS.ward?.icon);
check('mühür bosslarda normalden çok daha sık düşer', WARD_RATES.boss > WARD_RATES.normal * 10,
  `${WARD_RATES.normal} / ${WARD_RATES.elite} / ${WARD_RATES.boss}`);
check('mühür elitlerde normalden sık, bosslardan seyrek', WARD_RATES.elite > WARD_RATES.normal && WARD_RATES.elite < WARD_RATES.boss);
check('normal avda mühür neredeyse yok', WARD_RATES.normal <= 0.002, String(WARD_RATES.normal));
const allZero = (() => {
  const original = Math.random;
  Math.random = () => 0;
  try {
    return { boss: rollMaterials({ boss: true, tier: 3, gold: [1, 1] }), normal: rollMaterials({ tier: 1 }) };
  } finally {
    Math.random = original;
  }
})();
check('boss düşüşünde mühür alanı var', 'ward' in allZero.boss && allZero.boss.ward === 1);
check('normal düşüşte mühür alanı var', 'ward' in allZero.normal);

// ---- 2. Maliyet ve risk eğrisi ----
const item = makeItem(3);
const plain = upgradeCost(item);
const safe = upgradeCost(item, { safe: true });
check('başarı şansı hedefle düşer', upgradeCost(makeItem(9)).chance < upgradeCost(makeItem(1)).chance);
check('kırılma şansı başarının tümleyeni', Math.abs(plain.breakChance - (1 - plain.chance)) < 1e-9);
check('güvenli basım daha pahalı altın ister', safe.gold > plain.gold, `${plain.gold} → ${safe.gold}`);
check('güvenli basım ekstra cevher ister', safe.forge === plain.forge + SAFE_UPGRADE.extraForge);
check('güvenli basım başarıyı düşürür', safe.chance < plain.chance, `${plain.chance} → ${safe.chance}`);
check('güvenli basımda başarı tabanı korunur', upgradeCost(makeItem(9), { safe: true }).chance >= SAFE_UPGRADE.minChance);

// ---- 3. Başarısız basım eşyayı yok eder ----
const destroyGame = makeGame();
const doomed = makeItem(3);
destroyGame.player.inventory.push(doomed);
const destroyResult = forceFailure(() => attemptUpgrade(destroyGame, doomed, { ward: false }));
check('başarısız basım eşyayı çantadan siler', destroyGame.player.inventory.length === 0 && !destroyGame.player.inventory.includes(doomed));
check('sonuç kırılmayı bildirir', destroyResult.destroyed === true && destroyResult.success === false);
check('kırılmada altın ve cevher harcanır', destroyGame.player.gold < 500_000 && destroyGame.player.materials.forge === 99 - plain.forge);
check('kırılma sohbete yazılır', destroyGame.chatLines.some((line) => line.includes('kırıldı')), destroyGame.chatLines[destroyGame.chatLines.length - 1]);

// ---- 4. Örs Mührü eşyayı kurtarır ve tükenir ----
const wardGame = makeGame();
const savedByWard = makeItem(3);
wardGame.player.materials.ward = 2;
wardGame.player.inventory.push(savedByWard);
const wardResult = forceFailure(() => attemptUpgrade(wardGame, savedByWard, { ward: true }));
check('mühür eşyayı korur', wardGame.player.inventory.includes(savedByWard) && wardResult.destroyed === false);
check('mühür yalnızca kırılma anında harcanır', wardGame.player.materials.ward === 1);
check('mühür sonucu işaretlenir', wardResult.warded === true);
check('eşya + seviyesini kaybetmez', savedByWard.upgrade === 3);

const noWardGame = makeGame();
const doomed2 = makeItem(3);
noWardGame.player.inventory.push(doomed2);
const noWardResult = forceFailure(() => attemptUpgrade(noWardGame, doomed2, { ward: true }));
check('mühür yoksa koruma uygulanmaz', noWardResult.destroyed === true);

// ---- 5. Güvenli basım korur, mühür harcamaz ----
const safeGame = makeGame();
const safeItem = makeItem(3);
safeGame.player.materials.ward = 3;
safeGame.player.inventory.push(safeItem);
const safeResult = forceFailure(() => attemptUpgrade(safeGame, safeItem, { safe: true, ward: true }));
check('güvenli basım eşyayı korur', safeGame.player.inventory.includes(safeItem) && safeResult.destroyed === false);
check('güvenli basım mühür harcamaz', safeGame.player.materials.ward === 3);
check('güvenli basım yine de kaynak harcar', safeGame.player.gold < 500_000);

// ---- 6. Kuşanılmış eşya kırılınca slot boşalır ----
const equipGame = makeGame();
const equipped = makeItem(2);
equipGame.player.equipment.weapon = equipped;
equipGame.player.inventory.push(makeItem(0)); // çantada başka eşya kalsın
forceFailure(() => attemptUpgrade(equipGame, equipped, { ward: false }));
check('kuşanılmış eşya kırılınca slot boşalır', equipGame.player.equipment.weapon === null);
check('kırılma sonrası statlar yeniden hesaplanır', Number.isFinite(equipGame.player.stats.attack));

// ---- 7. Toplu eritme yalnızca güvenli eşyalara dokunur ----
const meltGame = makeGame();
const junk = generateItem({ level: 5, rarity: 'common' });
const junk2 = generateItem({ level: 5, rarity: 'uncommon' });
const rare = generateItem({ level: 5, rarity: 'rare' });
const upgraded = generateItem({ level: 5, rarity: 'common' });
upgraded.upgrade = 4;
meltGame.player.inventory.push(junk, junk2, rare, upgraded);
const meltResult = meltJunk(meltGame);
check('toplu eritme sıradan ve sıradışıyı eritir', meltResult.count === 2, String(meltResult.count));
check('nadir eşya korunur', meltGame.player.inventory.includes(rare));
check('basılmış eşya korunur', meltGame.player.inventory.includes(upgraded));
check('eritme özü kazandırır', meltGame.player.materials.melt === meltResult.amount && meltResult.amount > 0);
check('toplu eritme listesi dar tutulur', BULK_MELT_RARITIES.length === 2 && !BULK_MELT_RARITIES.includes('rare'));

// ---- 8. Kayıt göçü ve arayüz bağlantıları ----
const legacy = createPlayer({ name: 'Eski', cls: 'mage' });
legacy.materials = { forge: 4, essence: 1, evo: 0, melt: 2 };
delete legacy.materials.ward;
const restored = hydratePlayer(JSON.parse(JSON.stringify(legacy)));
check('eski kayıtta mühür 0 olarak tamamlanır', restored.materials.ward === 0);

const forgeUi = read('js/ui/forge-ui.js');
const html = read('index.html');
check('arayüzde güvenli basım anahtarı var', html.includes('id="forge-safe"') && forgeUi.includes('forge-safe'));
check('arayüzde mühür anahtarı var', html.includes('id="forge-ward"') && forgeUi.includes('forge-ward'));
check('arayüzde toplu eritme düğmesi var', html.includes('id="btn-melt-junk"') && forgeUi.includes('meltJunk'));
check('basım düğmesi kırılma riskini gösterir', forgeUi.includes('kırılma %'));
check('ipucu metni kırılmayı açıklar', forgeUi.includes('kırılır ve yok olur'));
check('demirci sohbeti mühür harcamasını yazar', read('js/systems/forge.js').includes('-1 mühür'));

// ---- 9. Örs animasyonu ----
const anim = read('js/ui/forge-anim.js');
const forgeUiSource = read('js/ui/forge-ui.js');
const audio = read('js/systems/audio.js');
const css = read('styles-extras.css');
check('animasyon modülü var', anim.includes('export class ForgeAnim'));
check('basım çekicin indiği anda çözülür', anim.includes('result = action();'));
check('animasyon sonucu dört duruma ayırır', ['win', 'ward', 'lose', 'safe'].every((kind) => anim.includes(`'${kind}'`)));
check('animasyon kendi eşyalarını çarkta döndürür', anim.includes('wheelIcons') && anim.includes('itemIconName'));
check('animasyon örs ve çekiç çizer', anim.includes('fa-anvil') && anim.includes('fa-hammer'));
check('kıvılcım katmanı var', anim.includes('fa-spark'));
check('animasyon hareket azaltmaya uyar', anim.includes("setting('reducedMotion')") && anim.includes("setting('lowFx')"));
check('demirci animasyonu bağlar', forgeUiSource.includes('new ForgeAnim') && forgeUiSource.includes('this.anim.play('));
check('kapatınca animasyon iptal edilir', forgeUiSource.includes('this.anim?.cancel()'));
check('örs sesleri tanımlı', ['anvilWind', 'anvilWin', 'anvilWard', 'anvilBreak'].every((name) => audio.includes(`${name}:`)));
check('örs stilleri ve kare anahtarları var', css.includes('.forge-anim') && css.includes('@keyframes fa-hammer') && css.includes('@keyframes fa-spark'));
check('stil dosyası azaltılmış hareketi gizler', css.includes('.forge-anim { display: none; }'));

console.log(`\n${failed ? 'FORGE_FAIL' : 'FORGE_OK'} (${passed}/${passed + failed})`);
if (failed) process.exit(1);
