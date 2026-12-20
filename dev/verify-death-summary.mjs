/**
 * R43 — Ölüm özeti: son üç vuruş ve kaynağı.
 */
import { readFileSync } from 'node:fs';
import { DEATH_HIT_LIMIT, deathHitLines, pushDeathHit } from '../js/systems/death-summary.js';

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

let hits = [];
hits = pushDeathHit(hits, { name: 'Kurt', amount: 20, at: 1 });
hits = pushDeathHit(hits, { name: 'Goblin', amount: 35, at: 2 });
hits = pushDeathHit(hits, { name: 'Kript Bekçisi', amount: 96, at: 8 });
check('üç vuruş tutulur', hits.length === DEATH_HIT_LIMIT);
check('en yeni vuruş sonda', hits[hits.length - 1].name === 'Kript Bekçisi');

hits = pushDeathHit(hits, { name: 'Okçu', amount: 40, at: 9 });
check('dördüncü vuruş en eskiyi düşürür', hits.length === 3 && !hits.some((hit) => hit.name === 'Kurt'));
check('sıra korunur', hits.map((hit) => hit.name).join(',') === 'Goblin,Kript Bekçisi,Okçu');

const before = hits.length;
pushDeathHit(hits, { name: 'Hatalı', amount: 0, at: 10 });
pushDeathHit(hits, null);
check('sıfır/boş vuruş sayılmaz', hits.length === before);

const lines = deathHitLines(hits, 12);
check('üç satır yazılır', lines.length === 3);
check('en yeni vuruş en üstte', lines[0].includes('Okçu'));
check('kaynak ve hasar birlikte yazılır', lines[0].includes('40 hasar') && lines[1].includes('Kript Bekçisi'));
check('süre oyuncu dilinde', lines[0].includes('(3,0 sn önce)'), lines[0]);
check('boş liste çökmez', deathHitLines([], 5).length === 0 && deathHitLines(null, 5).length === 0);

const game = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
check('oyun vuruşları kaydeder', game.includes('pushDeathHit(this.recentHits'));
check('ölüm ekranı yeni özeti kullanır', game.includes('deathHitLines(hits, this.time)'));
check('her iki ölüm yolunda da özet var', (game.match(/\.\.\.this\.damageRecap\(\)/g) || []).length === 2);
check('yeniden doğunca özet temizlenir', (game.match(/this\.recentHits = \[\];/g) || []).length >= 3);

const hud = readFileSync(new URL('../js/ui/hud.js', import.meta.url), 'utf8');
check('HUD özet satırlarını çizer', hud.includes('lastDeath?.lines') && hud.includes('respawnList'));

console.log(failed ? `DEATH_SUMMARY_FAIL (${failed})` : `DEATH_SUMMARY_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
