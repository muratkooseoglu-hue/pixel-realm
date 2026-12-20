/**
 * Çantada seviye kilidi rozeti.
 *
 * R74 seviye şartını kuşanmaya ve dükkâna, R75 pazar ilanına, R76 takas
 * penceresine taşıdı. Çanta panelinde ise yüksek seviye eşya sıradan bir karo
 * gibi duruyordu: oyuncu ancak tıklayıp reddedilince öğreniyordu. Artık karo
 * `locked` sınıfıyla işaretlenir, seviye rozeti sarıya döner ve `title`
 * gerekçeyi yazar. Kural yine tek kaynaktan gelir (`equipLevelCheck`); karo
 * kendi başına karar vermez, gerekçeyi dışarıdan alır.
 *
 * Çalıştırma: node dev/verify-bag-lock.mjs
 */
import { readFileSync } from 'node:fs';
import { createPlayer } from '../js/core/player.js';
import { equipLevelCheck } from '../js/data/classes.js';
import { generateItem } from '../js/data/items.js';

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

// --- Karonun ihtiyaç duyduğu en küçük DOM iskeleti -------------------------
class FakeClassList {
  constructor() { this.set = new Set(); }
  add(...names) { names.forEach((name) => this.set.add(name)); }
  contains(name) { return this.set.has(name); }
  toggle(name, on) { if (on) this.set.add(name); else this.set.delete(name); }
}

class FakeElement {
  constructor(tag) {
    this.tagName = tag;
    this.classList = new FakeClassList();
    this.style = { setProperty: () => {} };
    this.dataset = {};
    this.children = [];
    this.html = '';
    this.listeners = [];
    this.title = '';
  }
  set innerHTML(value) { this.html = String(value); }
  get innerHTML() { return this.html; }
  addEventListener(type, fn) { this.listeners.push([type, fn]); }
  append(...nodes) { this.children.push(...nodes); }
}

globalThis.document = { createElement: (tag) => new FakeElement(tag) };
const { createItemTile } = await import('../js/ui/item-tile.js');

// --- Kural: tek kaynak -----------------------------------------------------
const player = createPlayer({ name: 'Canta', cls: 'warrior' });
const high = generateItem({ level: 30, rarity: 'common', baseId: 'heavy_armor_t6' });
const low = generateItem({ level: 1, rarity: 'common', baseId: 'heavy_armor_t0' });

const block = equipLevelCheck(player, high);
check('Sv1 oyuncuda Sv30 eşya kilitli', block.ok === false, JSON.stringify(block));
check('gerekçe iki seviyeyi yazar', block.reason === 'Bu eşya Sv 30 istiyor (sen Sv 1).', block.reason);
check('kendi seviyesindeki eşya serbest', equipLevelCheck(player, low).ok === true);

// --- Kilitli karo ----------------------------------------------------------
const lockedTile = createItemTile({ player }, high, { locked: block.reason });
check('karo kilitli sınıfı taşır', lockedTile.classList.contains('locked'));
check('seviye rozeti kilitli', lockedTile.innerHTML.includes('class="tile-lv locked"'), lockedTile.innerHTML);
check('seviye rozeti kilidi yazar', lockedTile.innerHTML.includes('🔒 30'), lockedTile.innerHTML);
check('title gerekçeyi taşır', lockedTile.title.includes(block.reason), lockedTile.title);
check('title eşya adını korur', lockedTile.title.includes(high.name), lockedTile.title);
check('kilit sınıfı karonun kök sınıflarını bozmaz', lockedTile.className.includes('item-tile') && lockedTile.className.includes(`r-${high.rarity}`), lockedTile.className);
check('karo yine tıklanabilir (kuşanma denenir)', (() => {
  let clicked = 0;
  const tile = createItemTile({ player }, high, { locked: block.reason, onClick: () => { clicked += 1; } });
  const handler = tile.listeners.find(([type]) => type === 'click')?.[1];
  handler?.({ stopPropagation: () => {} });
  return clicked === 1;
})());

// --- Kilitli olmayan karo --------------------------------------------------
const freeTile = createItemTile({ player }, low);
check('uygun eşyada kilit sınıfı yok', freeTile.classList.contains('locked') === false);
check('uygun eşyada seviye rozeti sade', freeTile.innerHTML.includes('<span class="tile-lv">1</span>'), freeTile.innerHTML);
check('uygun eşyada kilit simgesi yok', !freeTile.innerHTML.includes('🔒'));
check('uygun eşyada title sadece ad', freeTile.title === low.name, freeTile.title);
check('boş gerekçe kilit açmaz', createItemTile({ player }, low, { locked: '' }).classList.contains('locked') === false);
check('bozuk gerekçe çökmez', (() => {
  const tile = createItemTile({ player }, low, { locked: null });
  return tile.classList.contains('locked') === false && tile.title === low.name;
})());
check('eşyasız karo hâlâ güvenli', (() => {
  const tile = createItemTile({ player }, null, { locked: 'x' });
  return tile.className === 'item-tile empty' && !tile.classList.contains('locked');
})());

// --- Çanta paneli bağlantısı ----------------------------------------------
const invSrc = read('ui/inventory.js');
check('çanta kuralı paylaşır', invSrc.includes('equipLevelCheck') && invSrc.includes("from '../data/classes.js'"));
check('çanta her karo için kilit hesaplar', invSrc.includes('const lock = equipLevelCheck(player, item);'));
check('kilit gerekçesi karoya geçer', invSrc.includes('locked: lock.ok ? \'\' : lock.reason,'));
check('kuşanma yolu değişmedi (tıklama hâlâ denenir)', invSrc.includes('onClick: (clicked) => this.equip(clicked)'));
check('kilit kuşanmayı engellemez, oyun reddeder', invSrc.includes('const result = this.game.equipItem(item);'));

const tileSrc = read('ui/item-tile.js');
check('karo gerekçeyi dışarıdan alır', tileSrc.includes('const lockedReason = String(options.locked || \'\');'));
check('karo sınıfı ekler', tileSrc.includes("if (lockedReason) el.classList.add('locked');"));
check('karo kendi kuralını hesaplamaz', !tileSrc.includes('data/classes.js') && !tileSrc.includes('canEquip('));
check('karo seviye rozetini işaretler', tileSrc.includes('tile-lv${lockedReason ? \' locked\' : \'\'}'));

// --- Kilit yalnızca çantada (pazar/takas kendi satırını kullanır) ----------
const others = ['ui/market-ui.js', 'ui/trade-ui.js', 'ui/forge-ui.js', 'ui/equipment-shop-ui.js']
  .filter((path) => read(path).includes('locked:'));
check('diğer paneller karo kilidini kullanmaz', others.length === 0, others.join(','));

// --- CSS ------------------------------------------------------------------
const css = readRoot('styles-extras.css');
check('CSS: seviye rozeti kilidi', /\.item-tile \.tile-lv\.locked \{[^}]*#fbbf24/.test(css));
check('CSS: karo kilidi', /\.item-tile\.locked \{/.test(css));
check('CSS: kilitli simge soluk', /\.item-tile\.locked \.tile-icon \{[^}]*opacity/.test(css));
check('CSS: kilit rengi uyarı sarısı', /rgba\(251, 191, 36/.test(css));

console.log(failed ? `BAG_LOCK_FAIL (${failed})` : `BAG_LOCK_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
