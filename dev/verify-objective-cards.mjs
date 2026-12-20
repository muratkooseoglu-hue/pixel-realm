/**
 * HUD hedef kartları (R23) doğrulaması.
 *
 * Süzme kuralını gerçek adaylarla, HUD bağlantısını kaynak taramasıyla
 * kontrol eder. Tarayıcı gerektirmez.
 */
import { readFileSync } from 'node:fs';
import { MAX_OBJECTIVE_CARDS, objectiveCards } from '../js/systems/objective-cards.js';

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

const card = (source, kind, target, title = source) => ({ source, kind, target, title, desc: '', value: 0 });

// --- Süzme kuralı ----------------------------------------------------------
check('kural iki kart', MAX_OBJECTIVE_CARDS === 2);
check('aday yoksa kart yok', objectiveCards([]).length === 0);
check('boş girdi güvenli', objectiveCards(undefined).length === 0);

{
  const guide = card('guide', 'kills', 3, 'Avlanmaya başla');
  const only = objectiveCards([guide]);
  check('tek aday tek kart', only.length === 1 && only[0].source === 'guide');
}
{
  const guide = card('guide', 'kills', 3, 'Avlanmaya başla');
  const quest = card('quest', 'kills', 3, 'İlk Kan');
  const cards = objectiveCards([guide, quest]);
  check('aynı hedef iki kez gösterilmez', cards.length === 1 && cards[0].source === 'guide');
}
{
  const guide = card('guide', 'kills', 3, 'Avlanmaya başla');
  const quest = card('quest', 'level', 3, 'Acemi Avcı');
  const cards = objectiveCards([guide, quest]);
  check('farklı iki hedef iki kart', cards.length === 2 && cards[1].source === 'quest');
}
{
  const cards = objectiveCards([
    card('guide', 'kills', 3),
    card('quest', 'level', 3),
    card('expedition', 'expedition', 5),
  ]);
  check('üçüncü aday tavanı aşamaz', cards.length === 2 && cards.every((entry) => entry.source !== 'expedition'));
}
{
  const cards = objectiveCards([card('guide', 'kills', 3), card('quest', 'level', 3)], 1);
  check('max parametresi saygı görür', cards.length === 1);
}
{
  const cards = objectiveCards([
    { source: 'quest', kind: 'level', target: 3 },
    card('guide', 'kills', 3),
  ]);
  check('başlıksız aday çizilmez', cards.length === 1 && cards[0].source === 'guide');
}
{
  const cards = objectiveCards([
    card('quest', 'kills', '3'),
    card('expedition', 'kills', 3),
  ]);
  check('hedef sayısı metin olsa da yinelenen hedef düşer', cards.length === 1);
}
{
  const done = objectiveCards([null, undefined, card('quest', 'level', 3)]);
  check('boş adaylar atlanır', done.length === 1);
}

// --- HUD ve veri bağlantıları ----------------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const hud = read('js/ui/hud.js');
const html = read('index.html');
const questline = read('js/systems/questline.js');

check('HUD kural modülünü kullanır', hud.includes("from '../systems/objective-cards.js'") && hud.includes('objectiveCards(candidates)'));
check('HUD tek yerden iki kartı da çizer',
  hud.includes('refreshObjectiveCards()') && hud.includes('paintGuideCard(') && hud.includes('paintQuestCard('));
check('görev ve rehber eski ayrı çizimlerini kaybetti',
  !hud.includes('this.updateQuestTracker();\n      this.refreshGuide();') && hud.includes('updateQuestTracker() {\n    this.refreshObjectiveCards();'));
check('HUD\'da yalnızca iki hedef kartı kabı var',
  (html.match(/id="quest-tracker"/g) || []).length === 1 && (html.match(/id="guide-tracker"/g) || []).length === 1);
check('görev zinciri hedef türü taşır', questline.includes("kind: 'kills'") && questline.includes('kind: quest.kind ||'));

console.log(failed ? `OBJECTIVE_FAIL (${failed})` : `OBJECTIVE_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
