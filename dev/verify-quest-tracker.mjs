/**
 * R39 — Görev zinciri göstergesi.
 *
 * Kart "Görev 2/5 · Acemi Avcı" yazmalı; adım numarası zincirdeki gerçek
 * sıradan gelmeli, zincir bitince gösterge kaybolmalı.
 */
import { readFileSync } from 'node:fs';
import { QUESTLINE, Questline } from '../js/systems/questline.js';
import { createPlayer } from '../js/core/player.js';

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

const player = createPlayer({ name: 'Zincir', cls: 'warrior' });
const game = { player };
const questline = new Questline(game);

const first = questline.tracker();
check('ilk adım numarası 1', first.step === 1 && first.total === QUESTLINE.length);
check('ilk adım başlığı doğru', first.title === QUESTLINE[0].title);
check('adım zincir sonuna kadar ilerler', (() => {
  player.progress.questline.index = QUESTLINE.length - 1;
  const last = questline.tracker();
  return last.step === QUESTLINE.length && last.title === QUESTLINE[QUESTLINE.length - 1].title;
})());

player.progress.questline.index = 2;
const third = questline.tracker();
check('orta adım doğru numarayı taşır', third.step === 3 && third.title === QUESTLINE[2].title);
check('ilerleme değeri korunur', third.target === QUESTLINE[2].target && third.value <= third.target);

player.progress.questline.index = QUESTLINE.length;
const done = questline.tracker();
check('zincir bitince gösterge kapanır', done.done === true && done.step === QUESTLINE.length);

const hud = readFileSync(new URL('../js/ui/hud.js', import.meta.url), 'utf8');
check('HUD kartı adımı başlığa yazar', hud.includes('Görev ${quest.step}/${quest.total}'));
check('HUD adım alanını tracker\'dan alır', hud.includes('this.game.questline?.tracker?.()'));

console.log(failed ? `QUEST_TRACKER_FAIL (${failed})` : `QUEST_TRACKER_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
