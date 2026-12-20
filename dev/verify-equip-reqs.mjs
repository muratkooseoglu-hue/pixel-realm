/**
 * Kuşanma şartları (seviye + sınıf) ve dükkân satın alma kilidi.
 *
 * Veri tarafında `minLevel` ve arayüzde "Sv 30" etiketi vardı; fakat kuşanma
 * yalnızca sınıfı kontrol ediyordu. Bu kapı seviye kilidinin her eşya tabanında
 * uygulandığını, 60. seviye ekipmanın istatistikleri gerçekten yükselttiğini ve
 * dükkânın kilitli eşyayı sattırmadığını doğrular.
 *
 * Çalıştırma: node dev/verify-equip-reqs.mjs
 */
import { readFileSync } from 'node:fs';
import { createPlayer, recalcStats } from '../js/core/player.js';
import { canEquip, equipLevelCheck } from '../js/data/classes.js';
import { ITEM_BASES, generateItem, getItemStats } from '../js/data/items.js';
import { purchaseBlock } from '../js/systems/shop-guard.js';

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
const readRoot = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// --- Seviye kilidi ---------------------------------------------------------
const low = createPlayer({ name: 'Dusuk', cls: 'warrior' });
const sv30Armor = generateItem({ level: 30, rarity: 'common', baseId: 'heavy_armor_t6' });
check('Sv30 zırh üretildi', !!sv30Armor && sv30Armor.level === 30);
const under = canEquip(low, sv30Armor);
check('Sv1 oyuncu Sv30 zırhı kuşanamaz', under.ok === false, JSON.stringify(under));
check('seviye gerekçesi eşyanın seviyesini yazar', /Sv 30/.test(under.reason || ''), under.reason);
check('gerekçe oyuncunun seviyesini yazar', /sen Sv 1/.test(under.reason || ''), under.reason);
check('engel seviyeyi de döndürür', under.level === 30, String(under.level));

low.level = 30;
recalcStats(low);
check('Sv30 oyuncu aynı zırhı kuşanabilir', canEquip(low, sv30Armor).ok === true);

const sv1Cloth = generateItem({ level: 1, rarity: 'common', baseId: 'cloth_armor_t0' });
const wrongClass = canEquip(low, sv1Cloth);
check('sınıf kilidi korunur', wrongClass.ok === false && /giyemez/.test(wrongClass.reason || ''), wrongClass.reason);

const ring = generateItem({ level: 40, rarity: 'common', baseId: 'ring_t8' });
check('yüzükte seviye kilidi sınıf şartı olmadan da çalışır', canEquip(low, ring).ok === false && /Sv 40/.test(canEquip(low, ring).reason || ''));

// --- Her eşya tabanı kendi seviyesinde açılır ------------------------------
const clsFor = (base) => {
  if (base.slot === 'weapon') return base.classReq || 'warrior';
  if (base.armorType === 'heavy') return 'warrior';
  if (base.armorType === 'leather') return 'ranger';
  if (base.armorType === 'cloth') return 'mage';
  return 'warrior';
};
let baseChecked = 0;
let baseUnder = 0;
let baseAt = 0;
for (const base of ITEM_BASES) {
  const need = Math.max(1, Math.round(Number(base.minLevel) || 1));
  const cls = clsFor(base);
  const item = generateItem({ level: need, rarity: 'common', baseId: base.id });
  if (!item) continue;
  baseChecked += 1;
  if (canEquip({ cls, level: need }, item).ok) baseAt += 1;
  if (need > 1 && !canEquip({ cls, level: need - 1 }, item).ok) baseUnder += 1;
}
check('eşya tabanları üretilebiliyor', baseChecked === ITEM_BASES.length, `${baseChecked}/${ITEM_BASES.length}`);
check('her taban kendi seviyesinde kuşanılabilir', baseAt === baseChecked, `${baseAt}/${baseChecked}`);
check('her taban bir seviye altta kilitli', baseUnder === ITEM_BASES.filter((base) => (base.minLevel || 1) > 1).length, String(baseUnder));

// --- 60. seviye ekipmanın istatistik etkisi --------------------------------
const hero = createPlayer({ name: 'Altmis', cls: 'warrior' });
hero.level = 60;
recalcStats(hero);
const before = { ...hero.stats };
const gearIds = ['sword_t12', 'heavy_armor_t12', 'heavy_helm_t12', 'heavy_gloves_t12', 'heavy_boots_t12', 'heavy_belt_t12'];
const gear = gearIds.map((baseId) => generateItem({ level: 60, rarity: 'common', baseId }));
check('T13 parçaların hepsi üretildi', gear.every(Boolean), gearIds.join(','));
check('T13 parçalar Sv60 oyuncuya uygun', gear.every((item) => canEquip(hero, item).ok), gear.map((item) => canEquip(hero, item).reason).join('|'));
check('T13 parçalar Sv59 oyuncuya kilitli', gear.every((item) => !canEquip({ cls: 'warrior', level: 59 }, item).ok));

for (const item of gear) {
  if (!item) continue;
  hero.equipment[item.slot] = item;
}
recalcStats(hero);
check('60. seviye ekipman saldırıyı yükseltir', hero.stats.attack > before.attack, `${before.attack} -> ${hero.stats.attack}`);
check('60. seviye ekipman zırhı yükseltir', hero.stats.armor > before.armor, `${before.armor} -> ${hero.stats.armor}`);
check('60. seviye ekipman canı yükseltir', hero.stats.maxHp > before.maxHp, `${before.maxHp} -> ${hero.stats.maxHp}`);
check('can yeni tavana kırpılır', hero.hp <= hero.stats.maxHp);

const t1Sword = generateItem({ level: 60, rarity: 'common', baseId: 'sword_t0' });
const t13Sword = gear.find((item) => item && item.slot === 'weapon');
check('T13 silah T1 silahtan güçlü', getItemStats(t13Sword).attack > getItemStats(t1Sword).attack,
  `${getItemStats(t1Sword).attack} / ${getItemStats(t13Sword).attack}`);
const t1Armor = generateItem({ level: 60, rarity: 'common', baseId: 'heavy_armor_t0' });
const t13Armor = gear.find((item) => item && item.slot === 'armor');
check('T13 zırh T1 zırhtan güçlü', getItemStats(t13Armor).armor > getItemStats(t1Armor).armor,
  `${getItemStats(t1Armor).armor} / ${getItemStats(t13Armor).armor}`);

// --- Dükkân satın alma kilidi ---------------------------------------------
const fresh = { cls: 'warrior', level: 5 };
const blockLevel = purchaseBlock(fresh, sv30Armor);
check('dükkân seviye altındaki eşyayı sattırmaz', /Sv 30/.test(blockLevel || ''), String(blockLevel));
check('dükkân uygun eşyayı engellemez', purchaseBlock({ cls: 'warrior', level: 30 }, sv30Armor) === null);
check('sınıf farkı satın almayı engellemez (takas/pazar)', purchaseBlock({ cls: 'mage', level: 30 }, sv30Armor) === null);
check('seviye şartı tek kaynaktan gelir', equipLevelCheck({ level: 1 }, sv30Armor).need === 30 && equipLevelCheck({ level: 1 }, sv30Armor).have === 1);
check('dükkân eksik girdide güvenli', purchaseBlock(null, sv30Armor) === 'Eşya bulunamadı.' && purchaseBlock(fresh, null) === 'Eşya bulunamadı.');

// --- Arayüz bağlantısı ----------------------------------------------------
const shopSrc = read('ui/equipment-shop-ui.js');
const tooltipSrc = read('ui/tooltip.js');
const gameSrc = read('game.js');
const css = readRoot('styles-extras.css');
check('dükkân satın almada kilidi uygular',
  shopSrc.includes('purchaseBlock(player, row.item)')
  && shopSrc.indexOf('purchaseBlock(player, row.item)') < shopSrc.indexOf('player.gold -= price'));
check('dükkân kartında kilidi gösterir', shopSrc.includes('purchaseBlock(this.game.player, item)') && shopSrc.includes('shop-lock'));
check('dükkân kilitli düğmeyi pasifleştirir', shopSrc.includes("row.sold || !canAfford || block ? 'disabled'"));
check('sınıf kontrolü tek kaynaktan gelir', shopSrc.includes('itemUsableBy(item, this.game.player.cls)') && !shopSrc.includes('classAllowedFor'));
check('canEquip seviye kontrolünü paylaşır', read('data/classes.js').includes('const levelCheck = equipLevelCheck(player, item)'));
check('kuşanma envanterden önce kontrol edilir',
  gameSrc.indexOf('canEquip(player, item)') > -1
  && gameSrc.indexOf('canEquip(player, item)') < gameSrc.indexOf('player.inventory.splice(index, 1)'));
check('tooltip seviye engelini yazar', tooltipSrc.includes('!requirement.ok') && tooltipSrc.includes('requirement.reason'));
check('tooltip kuşanılamaz eşyada tıklama vaat etmez', tooltipSrc.includes("requirement.ok ? 'Kuşanmak için tıkla' : 'Kuşanamaz'"));
check('CSS kilit satırı var', css.includes('.shop-lock {'));

console.log(failed ? `EQUIP_REQS_FAIL (${failed})` : `EQUIP_REQS_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
