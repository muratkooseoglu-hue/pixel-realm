import { ITEM_BASES, TIER_LEVELS } from '../js/data/items.js';

const SET_LEVELS = [1, 5, 10, 15, 20, 25, 30];
const FAMILIES = ['heavy', 'leather', 'cloth'];
const SLOTS = ['armor', 'helm', 'gloves', 'boots', 'belt'];

let missing = 0;
for (const [tier, level] of SET_LEVELS.entries()) {
  for (const family of FAMILIES) {
    for (const slot of SLOTS) {
      const id = `${family}_${slot}_t${tier}`;
      const base = ITEM_BASES.find((entry) => entry.id === id);
      if (!base || base.minLevel !== level) {
        missing += 1;
        console.log('eksik', id, base ? base.minLevel : 'yok');
      }
    }
  }
}
const weapons = ['sword', 'axe', 'bow', 'crossbow', 'staff', 'orb', 'mace', 'relic'];
const weakWeapons = weapons.filter((kind) => !ITEM_BASES.some((entry) => entry.id === `${kind}_t0` && entry.minLevel === 1));
console.log('zi̇rh takimi parcasi:', SET_LEVELS.length * FAMILIES.length * SLOTS.length, 'eksik:', missing);
console.log('t1 silah:', weapons.length, 'eksik:', weakWeapons.length);
console.log('tier seviyeleri:', TIER_LEVELS.join(','));
console.log(missing || weakWeapons.length ? 'SHOP_DATA_FAIL' : 'SHOP_DATA_OK');
