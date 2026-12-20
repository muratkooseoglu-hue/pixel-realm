// Haftalık lonca sıralaması kapısı (revizyon #63).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { weekKey } from '../js/systems/weekly.js';
import {
  RIVAL_CLANS, SCORE_WEIGHTS, rivalScore, weeklyClanBoard, weeklyScore,
} from '../js/systems/rankings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const clanUi = readFileSync(join(root, 'js/ui/clan-ui.js'), 'utf8');

let checks = 0;
function ok(label, fn) {
  fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
}

const THIS_WEEK = weekKey();
const playerWith = (counts, clan = null) => ({
  level: 30,
  progress: {
    weekly: { key: THIS_WEEK, counts, claimed: [] },
    clan: clan ? { name: 'Test Klanı', tag: 'TST', color: '#facc15', ...clan } : null,
  },
});

ok('beş rakip lonca, hepsi renkli ve etiketli', () => {
  assert.equal(RIVAL_CLANS.length, 5);
  const ids = new Set(RIVAL_CLANS.map((clan) => clan.id));
  assert.equal(ids.size, 5);
  for (const clan of RIVAL_CLANS) {
    assert.ok(clan.name.length > 3);
    assert.match(clan.color, /^#[0-9a-f]{6}$/i);
    assert.equal(clan.tag.length, 3);
  }
});

ok('oyuncu puanı gerçek haftalık sayaçlardan gelir', () => {
  const player = playerWith({ slay: 10, boss: 2, dungeon: 1, loot: 5, forge: 1 });
  const expected = 10 * SCORE_WEIGHTS.slay + 2 * SCORE_WEIGHTS.boss + SCORE_WEIGHTS.dungeon
    + 5 * SCORE_WEIGHTS.loot + SCORE_WEIGHTS.forge;
  assert.equal(weeklyScore(player), expected);
  assert.equal(weeklyScore(playerWith({})), 0);
  assert.equal(weeklyScore(null), 0);
});

ok('boss ve zindan, öldürmekten daha değerli', () => {
  assert.ok(SCORE_WEIGHTS.boss > SCORE_WEIGHTS.dungeon);
  assert.ok(SCORE_WEIGHTS.dungeon > SCORE_WEIGHTS.forge);
  assert.ok(SCORE_WEIGHTS.forge > SCORE_WEIGHTS.loot);
  assert.ok(SCORE_WEIGHTS.loot >= SCORE_WEIGHTS.slay);
  const slayer = weeklyScore(playerWith({ slay: 50 }));
  const raider = weeklyScore(playerWith({ boss: 1, dungeon: 1 }));
  assert.ok(raider > slayer);
});

ok('rakip puanı hafta içinde sabit', () => {
  const week = '2026-W10';
  assert.equal(rivalScore(week, 'demir', 30), rivalScore(week, 'demir', 30));
  assert.equal(rivalScore(week, 'demir', 30), rivalScore(week, 'demir', 30, 999));
});

ok('rakip puanı haftalar ve loncalar arasında değişir', () => {
  const a = rivalScore('2026-W10', 'demir', 30);
  const b = rivalScore('2026-W11', 'demir', 30);
  const c = rivalScore('2026-W10', 'gece', 30);
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  const scores = RIVAL_CLANS.map((clan) => rivalScore('2026-W10', clan.id, 30));
  assert.ok(new Set(scores).size >= 4, 'beş rakip neredeyse hiç aynı puanda olmamalı');
});

ok('yüksek seviye daha yüksek taban puan', () => {
  const low = ['demir', 'gece', 'tuz', 'kadim', 'kor'].map((id) => rivalScore('2026-W10', id, 10));
  const high = ['demir', 'gece', 'tuz', 'kadim', 'kor'].map((id) => rivalScore('2026-W10', id, 60));
  const sum = (list) => list.reduce((total, value) => total + value, 0);
  assert.ok(sum(high) > sum(low) * 1.5);
});

ok('tablo azalan sırada ve sıra numaraları ardışık', () => {
  const board = weeklyClanBoard(playerWith({ slay: 200 }, {}), new Date());
  assert.equal(board.week, THIS_WEEK);
  assert.equal(board.rows.length, RIVAL_CLANS.length + 1);
  for (let i = 1; i < board.rows.length; i += 1) {
    assert.ok(board.rows[i - 1].score >= board.rows[i].score);
    assert.equal(board.rows[i].rank, i + 1);
  }
  assert.equal(board.rows[0].rank, 1);
});

ok('oyuncunun klanı tabloya girer ve sırası bildirilir', () => {
  const strong = weeklyClanBoard(playerWith({ boss: 200, dungeon: 200 }, {}), new Date());
  const row = strong.rows.find((entry) => entry.isPlayer);
  assert.ok(row);
  assert.equal(row.name, 'Test Klanı');
  assert.equal(row.rank, 1);
  assert.equal(strong.playerRank, 1);

  const weak = weeklyClanBoard(playerWith({}, {}), new Date());
  assert.equal(weak.rows.find((entry) => entry.isPlayer).rank, weak.rows.length);
  assert.equal(weak.playerRank, weak.rows.length);
});

ok('klan yoksa yalnızca rakipler listelenir', () => {
  const board = weeklyClanBoard(playerWith({ slay: 40 }), new Date());
  assert.equal(board.rows.length, RIVAL_CLANS.length);
  assert.equal(board.playerRank, null);
  assert.ok(board.rows.every((row) => !row.isPlayer));
});

ok('klan paneli tabloyu ve sırayı yazar', () => {
  assert.match(clanUi, /import \{ weeklyClanBoard \} from '\.\.\/systems\/rankings\.js';/);
  assert.match(clanUi, /const board = weeklyClanBoard\(player\);/);
  assert.match(clanUi, /Haftalık Sıralama/);
  assert.match(clanUi, /row\.score\} puan/);
  assert.match(clanUi, /Klanın \$\{board\.playerRank\}\. sırada/);
});

console.log(`\nRANKINGS_OK — ${checks} kontrol`);
