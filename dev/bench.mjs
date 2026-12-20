/**
 * Güncelleme maliyeti ölçümü (tarayıcıdan bağımsız).
 *
 * Amaç: 120 yaratık + 200 efekt + 200 zemin etkisi yüklüyken kare başına
 * **mantık** maliyetini sayıyla görmek. Çizim yok; bu bir FPS ölçümü değildir.
 *
 * Neden ayrı bir koşum takımı: `game.update` DOM'a bağlı (HUD, ses, pano), bu
 * yüzden tarayıcısız çalıştırılamaz. Burada gerçek `updateMonster`,
 * `updateHazards` ve `game.js` içindeki efekt sayacı aynı sırayla çağrılır;
 * stub'lar yalnızca yan etkileri (ses, DOM, ağ) susturur.
 *
 * Bütçe: R6 kabul ölçütü toplam 2 ms. Yavaş makinelerde tek bir ölçüm
 * yanıltıcı olacağı için 3 tur medyanı alınır; betik yalnızca belirgin
 * regresyonda (toplam > 6 ms) hata koduyla çıkar.
 *
 * Çalıştırma: node dev/bench.mjs
 */
import { performance } from 'node:perf_hooks';
import { createPlayer } from '../js/core/player.js';
import { MONSTER_TYPES, createMonster } from '../js/data/monsters.js';
import { updateHazards, updateMonster } from '../js/systems/monster-ai.js';
import { getScene, setScene } from '../js/world/world.js';

const MONSTER_COUNT = 120;
const HAZARD_COUNT = 200;
const FX_COUNT = 200;
const WARMUP_FRAMES = 60;
const MEASURE_FRAMES = 300;
const ROUNDS = 3;
const BUDGET_MS = 2;
const HARD_LIMIT_MS = 6;

// Kasaba güvenli bölgedir: orada hiçbir yaratık hedef seçmez ve ölçüm boş
// döner. Ölçüm, gerçek av alanında (orman) yapılır.
setScene('forest');
const scene = getScene();
// Sahne dikdörtgeni bazı sahnelerde (0,0) köşesiz tanımlı; varsayılan 0.
const centerX = Math.round((scene.x || 0) + scene.w / 2);
const centerY = Math.round((scene.y || 0) + scene.h / 2);

const player = createPlayer({ name: 'Ölçüm', cls: 'warrior' });
player.level = 60;
player.hp = 10_000_000;
player.stats.maxHp = 10_000_000;
player.x = centerX;
player.y = centerY;
player.combatTimer = 60;

const game = {
  player,
  sceneId: 'forest',
  time: 0,
  monsters: [],
  hazards: [],
  fx: [],
  bots: { bots: [], damageBot() {} },
  worldBoss: null,
  market: null,
  addFx() {},
  addFloatingText() {},
  addProjectile() {},
  afterDelay() {},
  damagePlayer() {},
  playerArmor() { return 60; },
  damageMonster(monster, amount) {
    monster.hp = Math.max(1, monster.hp - amount);
  },
  respawnMonster(monster) {
    monster.hp = monster.maxHp;
    monster.dead = false;
  },
  chat: {},
  ui: { update() {}, toast() {} },
  hud: { refresh() {} },
};

/** Ölçüm için karışık arketipler: desen dallarının hepsi her karede çalışsın. */
const TYPES = Object.keys(MONSTER_TYPES);
function spawnMonsters() {
  game.monsters = [];
  for (let i = 0; i < MONSTER_COUNT; i += 1) {
    const typeId = TYPES[i % TYPES.length];
    // Oyuncunun çevresinde halka: hedef menzilde olsun, AI erken çıkmasın.
    const angle = (i / MONSTER_COUNT) * Math.PI * 2;
    const radius = 260 + (i % 5) * 70;
    const monster = createMonster(
      typeId, player.level,
      Math.round(centerX + Math.cos(angle) * radius),
      Math.round(centerY + Math.sin(angle) * radius),
    );
    if (!monster) continue;
    monster.sceneId = game.sceneId;
    monster.homeX = monster.x;
    monster.homeY = monster.y;
    // Yarısı savaşta: hedef seçimi + desen kararı her karede gerçekten çalışsın.
    if (i % 2 === 0) monster.aggroUntil = 1e9;
    game.monsters.push(monster);
  }
}

function seedHazards() {
  game.hazards = [];
  for (let i = 0; i < HAZARD_COUNT; i += 1) {
    game.hazards.push({
      x: centerX + ((i % 20) - 10) * 90,
      y: centerY + (Math.floor(i / 20) - 5) * 90,
      radius: 90,
      dps: 12,
      until: game.time + 1e9,
      delay: 0,
      acc: 0,
      color: '#fb923c',
      sceneId: game.sceneId,
    });
  }
}

function seedFx() {
  game.fx = [];
  for (let i = 0; i < FX_COUNT; i += 1) {
    game.fx.push({ type: 'dust', x: centerX, y: centerY, life: 1e9, maxLife: 1e9 });
  }
}

function frame(dt) {
  const t0 = performance.now();
  game.time += dt;
  for (const monster of game.monsters) {
    if (!monster) continue;
    updateMonster(game, monster, dt);
  }
  const t1 = performance.now();
  updateHazards(game, dt);
  const t2 = performance.now();
  // game.js ile aynı efekt sayacı.
  for (const fx of game.fx) fx.life -= dt;
  game.fx = game.fx.filter((effect) => effect.life > 0);
  const t3 = performance.now();
  return { monsters: t1 - t0, hazards: t2 - t1, fx: t3 - t2, total: t3 - t0 };
}

function round(dt = 1 / 60) {
  spawnMonsters();
  seedHazards();
  seedFx();
  for (let i = 0; i < WARMUP_FRAMES; i += 1) frame(dt);
  const samples = [];
  for (let i = 0; i < MEASURE_FRAMES; i += 1) samples.push(frame(dt));
  const median = (key) => {
    const values = samples.map((sample) => sample[key]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  };
  return {
    monsters: median('monsters'),
    hazards: median('hazards'),
    fx: median('fx'),
    total: median('total'),
  };
}

const rounds = [];
for (let i = 0; i < ROUNDS; i += 1) rounds.push(round());
const avg = (key) => rounds.reduce((sum, entry) => sum + entry[key], 0) / rounds.length;
const result = {
  monsters: avg('monsters'),
  hazards: avg('hazards'),
  fx: avg('fx'),
  total: avg('total'),
};
const verdict = result.total <= BUDGET_MS ? 'UYGUN' : (result.total <= HARD_LIMIT_MS ? 'SINIRDA' : 'AŞILDI');

console.log(`  ${MONSTER_COUNT} yaratık · ${HAZARD_COUNT} zemin etkisi · ${FX_COUNT} efekt · ${MEASURE_FRAMES} kare × ${ROUNDS} tur (medyan)`);
console.log(`  yaratık ${result.monsters.toFixed(3)} ms · zemin ${result.hazards.toFixed(3)} ms · efekt ${result.fx.toFixed(3)} ms`);
console.log(`  toplam ${result.total.toFixed(3)} ms (bütçe ${BUDGET_MS} ms) — ${verdict}`);
console.log(`  BENCH monsters=${result.monsters.toFixed(3)} hazards=${result.hazards.toFixed(3)} fx=${result.fx.toFixed(3)} total=${result.total.toFixed(3)} ${verdict}`);

if (result.total > HARD_LIMIT_MS) {
  console.error(`\nGüncelleme bütçesi aşıldı: ${result.total.toFixed(2)} ms > ${HARD_LIMIT_MS} ms`);
  process.exit(1);
}
