// Efsun sinerjisi kapısı (revizyon #61).
// 3/6 parça eşikleri, bonus toplamı ve recalcStats entegrasyonu doğrulanır.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CLASSES } from '../js/data/classes.js';
import { equipmentTotals, createPlayer, recalcStats } from '../js/core/player.js';
import {
  ENCHANT_SYNERGIES, SYNERGY_STATS, enchantCounts, enchantSynergyInfo,
} from '../js/systems/enchant-synergy.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const playerSrc = read('js/core/player.js');
const forgeSrc = read('js/ui/forge-ui.js');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const enchant = (stat, value = 5) => ({ stat, tier: 1, value });

/** Sahte oyuncu: yalnızca `equipment` alanı sayılır. */
const withEnchants = (map) => ({
  equipment: Object.fromEntries(
    Object.entries(map).map(([slot, list]) => [slot, { slot, level: 1, stats: {}, sockets: [], enchants: list }]),
  ),
});

ok('sinerji tablosu dört stat, iki kademe', () => {
  assert.deepEqual(SYNERGY_STATS.sort(), ['armor', 'attack', 'crit', 'hp']);
  for (const stat of SYNERGY_STATS) {
    assert.deepEqual(ENCHANT_SYNERGIES[stat].steps, [3, 6]);
    assert.ok(ENCHANT_SYNERGIES[stat].label.length > 4);
    assert.equal(Object.keys(ENCHANT_SYNERGIES[stat].bonus).length, 1);
  }
});

ok('eşik altında uyum yok', () => {
  const info = enchantSynergyInfo(withEnchants({ weapon: [enchant('attack'), enchant('attack')] }));
  assert.equal(info.counts.attack, 2);
  assert.deepEqual(info.active, []);
  assert.equal(info.bonuses.attackPct, 0);
  assert.equal(info.next.stat, 'attack');
  assert.equal(info.next.remaining, 1);
});

ok('üç parça birinci kademeyi açar', () => {
  const info = enchantSynergyInfo(withEnchants({
    weapon: [enchant('attack'), enchant('attack')],
    armor: [enchant('attack')],
  }));
  assert.equal(info.active.length, 1);
  assert.deepEqual(info.active[0], { stat: 'attack', label: 'Keskin Uyum', count: 3, tiers: 1, maxTiers: 2 });
  assert.equal(info.bonuses.attackPct, 2.5);
  assert.equal(info.next.remaining, 3);
});

ok('altı parça ikinci kademeye çıkar, tavan aşılmaz', () => {
  const six = enchantSynergyInfo(withEnchants({
    weapon: [enchant('crit'), enchant('crit')],
    armor: [enchant('crit'), enchant('crit')],
    helm: [enchant('crit'), enchant('crit')],
  }));
  assert.equal(six.active[0].tiers, 2);
  assert.equal(six.bonuses.crit, 3);

  const eight = enchantSynergyInfo(withEnchants({
    weapon: [enchant('crit'), enchant('crit')],
    armor: [enchant('crit'), enchant('crit')],
    helm: [enchant('crit'), enchant('crit')],
    boots: [enchant('crit'), enchant('crit')],
  }));
  assert.equal(eight.active[0].tiers, 2);
  assert.equal(eight.bonuses.crit, 3);
  assert.equal(eight.next, null);
});

ok('birden çok uyum aynı anda açılır ve bonuslar toplanır', () => {
  const info = enchantSynergyInfo(withEnchants({
    weapon: [enchant('attack'), enchant('hp')],
    armor: [enchant('attack'), enchant('hp')],
    helm: [enchant('attack'), enchant('hp')],
  }));
  assert.equal(info.bonuses.attackPct, 2.5);
  assert.equal(info.bonuses.hpPct, 2.5);
  assert.equal(info.active.length, 2);
  assert.equal(info.next.remaining, 3);
});

ok('sinerji dışı efsunlar sayılmaz', () => {
  const info = enchantSynergyInfo(withEnchants({
    weapon: [enchant('speed'), enchant('moveSpeed'), enchant('lifesteal')],
  }));
  assert.deepEqual(info.counts, { attack: 0, hp: 0, armor: 0, crit: 0 });
  assert.equal(info.next, null);
  assert.equal(enchantCounts(withEnchants({ weapon: [enchant('speed')] })).speed, 1);
});

ok('boş/eksik kuşanım çökmez', () => {
  assert.deepEqual(enchantCounts({}).attack, undefined);
  const info = enchantSynergyInfo({ equipment: { weapon: null } });
  assert.deepEqual(info.active, []);
  assert.equal(info.bonuses.attackPct, 0);
  assert.doesNotThrow(() => enchantSynergyInfo({}));
});

ok('recalcStats: üç efsun gerçekten hasara yansır', () => {
  const cls = Object.keys(CLASSES)[0];
  // Bir eşyada en fazla 2 efsun var (ENCHANT_MAX); eşik parçalar arasında birikir.
  // Aynı oyuncu iki kez kurulur: tek fark üçüncü efsunun uyumu açması.
  const build = (stats) => {
    const player = createPlayer({ name: 'Uyum', cls });
    ['weapon', 'armor', 'helm'].forEach((slot, index) => {
      player.equipment[slot] = {
        id: `test-${slot}`, slot, kind: slot === 'weapon' ? 'sword' : undefined,
        level: 1, stats: {}, sockets: [], enchants: [enchant(stats[index])],
      };
    });
    recalcStats(player);
    return player;
  };
  const flatOf = (p) => CLASSES[cls].attack
    + CLASSES[cls].attackPerLevel * (p.level - 1)
    + equipmentTotals(p).attack;

  const off = build(['attack', 'attack', 'hp']);
  const on = build(['attack', 'attack', 'attack']);
  assert.equal(off.enchantSynergy.bonuses.attackPct, 0);
  assert.equal(on.enchantSynergy.bonuses.attackPct, 2.5);

  // Uyumsuz oyuncudan diğer tüm çarpanlar okunur, sonra +%2,5 uygulanır.
  const baseMult = off.stats.attack / flatOf(off) - 1;
  const expected = Math.round(flatOf(on) * (1 + baseMult + 0.025) * 10) / 10;
  assert.ok(Math.abs(on.stats.attack - expected) < 0.2,
    `beklenen ${expected}, gelen ${on.stats.attack}`);
});

ok('player.js: uyum bonusları saldırı/can/zırh/kritike bağlı', () => {
  assert.match(playerSrc, /import \{ enchantSynergyInfo \} from '\.\.\/systems\/enchant-synergy\.js';/);
  assert.match(playerSrc, /player\.enchantSynergy = enchantSyn;/);
  assert.match(playerSrc, /enchantSyn\.bonuses\.attackPct \/ 100/);
  assert.match(playerSrc, /enchantSyn\.bonuses\.hpPct \/ 100/);
  assert.match(playerSrc, /enchantSyn\.bonuses\.armorPct \/ 100/);
  assert.match(playerSrc, /setB\.crit \+ enchantSyn\.bonuses\.crit/);
});

ok('demirci paneli kademe ve sonraki eşiği gösterir', () => {
  assert.match(forgeSrc, /import \{ enchantSynergyInfo \} from '\.\.\/systems\/enchant-synergy\.js';/);
  assert.match(forgeSrc, /const synergy = enchantSynergyInfo\(this\.game\.player\);/);
  assert.match(forgeSrc, /entry\.tiers\}\/\$\{entry\.maxTiers\}/);
  assert.match(forgeSrc, /synergy\.next\.remaining\} efsun daha/);
});

console.log(`\nSYNERGY_OK — ${checks} kontrol`);
