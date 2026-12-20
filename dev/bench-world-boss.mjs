/**
 * Dünya bossu CPU ölçümü (tarayıcıdan bağımsız).
 *
 * Amaç: arena kalabalığının güncelleme maliyetini sayıyla görmek. Bu bir FPS
 * ölçümü değildir; çizim yok. Yalnızca `bots.update` (bot AI) ve boss'un
 * yardımcı çağırma döngüsü ölçülür.
 *
 * Çalıştırma: node dev/bench-world-boss.mjs
 */
import { performance } from 'node:perf_hooks';
import { createPlayer } from '../js/core/player.js';
import { BotSystem } from '../js/systems/bots.js';
import { WorldBossSystem, WORLD_BOSS_MILITIA, WORLD_BOSS_NAME } from '../js/systems/world-boss.js';
import { createMonster } from '../js/data/monsters.js';

const player = createPlayer({ name: 'Ölçüm', cls: 'warrior' });
player.level = 60;
player.hp = 1_000_000;
player.stats.maxHp = 1_000_000;
player.stats.range = 180;
player.x = 800;
player.y = 520;

const game = {
  player,
  sceneId: 'bossarena',
  time: 0,
  monsters: [],
  hazards: [],
  chat: { bot() {}, system() {}, level() {}, loot() {}, market() {} },
  ui: { toast() {} },
  hud: { refresh() {} },
  addFx() {},
  addFloatingText() {},
  damageMonster(monster, amount) {
    monster.hp = Math.max(1, monster.hp - amount);
    this.worldBoss?.recordDamage(monster, amount, {});
  },
  world: { bounds: { w: 1600, h: 1400 } },
  lootApi: { randomRareReward() { return { name: 'ölçüm' }; } },
};

const bots = new BotSystem(game);
game.bots = bots;
bots.spawnAll();

const worldBoss = new WorldBossSystem(game);
game.worldBoss = worldBoss;

const boss = createMonster('worldTitan', 60, 800, 520, { danger: 1 });
boss.name = WORLD_BOSS_NAME;
boss.sceneId = 'bossarena';
boss.worldBoss = true;
boss.boss = true;
boss.maxHp = 1_000_000_000;
boss.hp = 1_000_000_000;
boss.respawnTimer = Infinity;
game.monsters.push(boss);

worldBoss.active = true;
worldBoss.monster = boss;
worldBoss.startedAt = Date.now();
worldBoss.endsAt = Date.now() + 15 * 60 * 1000;
worldBoss.gatherBots();

function measureBots(sceneId, frames = 600) {
  game.sceneId = sceneId;
  player.x = 800;
  player.y = 520;
  // Isınma: JIT ve ilk kare maliyeti ölçüme karışmasın.
  for (let i = 0; i < 120; i += 1) {
    game.time += 1 / 60;
    bots.update(1 / 60);
  }
  const start = performance.now();
  for (let i = 0; i < frames; i += 1) {
    game.time += 1 / 60;
    bots.update(1 / 60);
  }
  return (performance.now() - start) / frames;
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

console.log(`Bot sayısı: ${bots.bots.length} (${WORLD_BOSS_MILITIA} milis dahil)`);

// Aynı süreçte üst üste ölçüm GC gürültüsü taşır: üç tur alıp ortadaki değer
// kullanılır. Bu bir FPS ölçümü değil, güncelleme (CPU) maliyetidir.
const arenaRuns = [];
const awayRuns = [];
for (let round = 0; round < 3; round += 1) {
  arenaRuns.push(measureBots('bossarena'));
  awayRuns.push(measureBots('town'));
}
const arenaCost = median(arenaRuns);
const awayCost = median(awayRuns);
console.log(`Arena, oyuncu arenada: ${arenaCost.toFixed(3)} ms/kare (turlar: ${arenaRuns.map((v) => v.toFixed(3)).join(' / ')})`);
console.log(`Arena, oyuncu kasabada: ${awayCost.toFixed(3)} ms/kare (turlar: ${awayRuns.map((v) => v.toFixed(3)).join(' / ')})`);

// A/B: LOD kapatıldığında (eski davranış) aynı botlar her karede tam AI çalıştırır.
function measureNoLod(frames = 600) {
  for (let i = 0; i < 120; i += 1) {
    game.time += 1 / 60;
    for (let index = 0; index < bots.bots.length; index += 1) {
      bots.fightWorldBoss(bots.bots[index], boss, 1 / 60, index);
    }
  }
  const start = performance.now();
  for (let i = 0; i < frames; i += 1) {
    game.time += 1 / 60;
    for (let index = 0; index < bots.bots.length; index += 1) {
      bots.fightWorldBoss(bots.bots[index], boss, 1 / 60, index);
    }
  }
  return (performance.now() - start) / frames;
}
const noLodRuns = [measureNoLod(), measureNoLod(), measureNoLod()];
console.log(`LOD kapalı (eski): ${median(noLodRuns).toFixed(3)} ms/kare (turlar: ${noLodRuns.map((v) => v.toFixed(3)).join(' / ')})`);

// Yardımcı çağırma döngüsü: 15 dakikada kaç yaratık birikiyor?
for (let cast = 0; cast < 30; cast += 1) {
  game.time += 30;
  worldBoss.castAdds(boss);
  game.time += 1;
  worldBoss.processQueue();
}
boss.hp = 900_000_000;
const alive = game.monsters.filter((monster) => monster !== boss && !monster.dead).length;
const dead = game.monsters.filter((monster) => monster !== boss && monster.dead).length;
console.log(`30 yardımcı çağrısı sonrası: ${alive} canlı, ${dead} ölü kayıt, toplam ${game.monsters.length}`);

const capLine = alive <= 6 ? 'ADD_CAP_OK' : 'ADD_CAP_ASILDI';
console.log(`arena=${arenaCost.toFixed(3)}ms away=${awayCost.toFixed(3)}ms adds=${alive} ${capLine}`);
