/**
 * R72–R73 — Av günlüğü detayı ve /av sohbet komutu.
 *
 * Alan satırı artık ipucunu, son boss zamanını ve alanın özel eşyasının
 * toplanıp toplanmadığını gösterir; `/av` en yakın alanı aynı verilerle
 * sohbete yazar. Düşüş oranları (junkChance/uniqueChance) arayüze sızmaz.
 */
import { readFileSync } from 'node:fs';
import { HUNT_SPOTS, spotUnique } from '../js/data/hunt-spots.js';
import { BOSS_EVERY, elapsedText, nearestSpot, ownsSpotUnique, spotDetail } from '../js/systems/hunt.js';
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

// --- Veri bütünlüğü -------------------------------------------------------
check('her av alanı ipucu taşır', HUNT_SPOTS.every((spot) => typeof spot.hint === 'string' && spot.hint.length > 4));
check('her av alanının özel eşyası tanımlı', HUNT_SPOTS.every((spot) => spotUnique(spot)?.name));
check('özel eşya kimliği alanla eşleşir', HUNT_SPOTS.every((spot) => spotUnique(spot).id === spot.unique));
check('bilinmeyen alan için özel eşya null', spotUnique('yok_boyle_alan') === null);
check('bilinmeyen alan ipucusuz detay üretir', spotDetail({}, {})?.hint === '');

// --- Göreli zaman ---------------------------------------------------------
const NOW = 1_700_000_000_000;
check('hiç kesilmemiş boss açık metin yazar', elapsedText(0, NOW) === 'Henüz kesilmedi');
check('bozuk zaman damgası açık metin yazar', elapsedText('abc', NOW) === 'Henüz kesilmedi');
check('gelecekteki damga "az önce" olur', elapsedText(NOW + 5000, NOW) === 'az önce');
check('30 saniye "az önce"', elapsedText(NOW - 30_000, NOW) === 'az önce');
check('5 dakika "5 dk önce"', elapsedText(NOW - 5 * 60_000, NOW) === '5 dk önce');
check('59 dakika sınırı dakika yazar', elapsedText(NOW - 59 * 60_000, NOW) === '59 dk önce');
check('150 dakika "2 sa önce"', elapsedText(NOW - 150 * 60_000, NOW) === '2 sa önce');
check('3 gün "3 gün önce"', elapsedText(NOW - 3 * 86_400_000, NOW) === '3 gün önce');

// --- Satır detayı ---------------------------------------------------------
const spot = HUNT_SPOTS[0];
const state = { seen: true, kills: 3, bossKills: 1, nextBossAt: BOSS_EVERY, lastBossAt: NOW - 5 * 60_000 };
const detail = spotDetail(spot, state, { now: NOW });
check('ipucu alan verisinden gelir', detail.hint === spot.hint);
check('boss\'a kalan av hesaplanır', detail.toBoss === BOSS_EVERY - 3, String(detail.toBoss));
check('ilerleme yüzdesi kalan avdan türetilir', detail.progress === Math.round(((BOSS_EVERY - 5) / BOSS_EVERY) * 100));
check('son boss göreli zamanı yazılır', detail.lastBoss === '5 dk önce');
check('hiç kesilmemiş boss satırda açık yazar', spotDetail(spot, { kills: 0 }, { now: NOW }).lastBoss === 'Henüz kesilmedi');
check('sayaç taşarsa kalan av negatife düşmez', spotDetail(spot, { kills: 99, nextBossAt: BOSS_EVERY }, { now: NOW }).toBoss === 0);
const locked = spotDetail(spot, { nextBossAt: 4, kills: 4 }, { now: NOW });
check('tetiklenmiş boss "boss tetiğinde" durumuna geçer', locked.toBoss === 0 && locked.progress === 100);

// --- Özel eşya durumu -----------------------------------------------------
const bare = spotDetail(spot, state, { now: NOW });
check('toplanmamış özel eşya oran sızdırmadan yazılır', bare.uniqueLabel === 'Özel eşya: henüz düşmedi' && bare.owned === false);
const ownedDetail = spotDetail(spot, state, { now: NOW, owned: true });
check('toplanmış özel eşya adıyla yazılır', ownedDetail.uniqueLabel === `Özel eşya: ${spotUnique(spot).name} ✓`);

const player = createPlayer({ name: 'Avcı', cls: 'warrior' });
check('boş çantada özel eşya yok', ownsSpotUnique(player, spot.id) === false);
check('oyuncusuz çağrı güvenli', ownsSpotUnique(null, spot.id) === false && ownsSpotUnique(player, null) === false);
player.inventory.push({ id: 'x1', spotUnique: spot.id });
check('çantadaki özel eşya bulunur', ownsSpotUnique(player, spot.id) === true);
player.inventory.length = 0;
player.equipment.ring = { id: 'x2', spotUnique: spot.id };
check('kuşanılmış özel eşya bulunur', ownsSpotUnique(player, spot.id) === true);
check('başka alanın eşyası sayılmaz', ownsSpotUnique(player, HUNT_SPOTS[1].id) === false);

// --- En yakın alan --------------------------------------------------------
const first = HUNT_SPOTS.find((s) => s.scene === 'forest');
const second = HUNT_SPOTS.find((s) => s.scene === 'forest' && s.id !== first.id);
const near = nearestSpot(HUNT_SPOTS, 'forest', first.x + 10, first.y);
check('aynı sahnedeki en yakın alan seçilir', near?.spot.id === first.id);
check('mesafe yuvarlanır', near?.distance === 10, String(near?.distance));
check('alan yarıçapı içinde "içindesin"', near?.inside === true);
const pair = [first, second];
const far = nearestSpot(pair, 'forest', first.x + first.radius + 50, first.y);
check('yarıçap dışında "uzakta"', far?.inside === false && far?.distance > first.radius, String(far?.distance));
check('yakın alan gerçekten en yakın olandır',
  nearestSpot(pair, 'forest', second.x, second.y)?.spot.id === second.id);
check('alakasız sahne null döner', nearestSpot(HUNT_SPOTS, 'town', 0, 0) === null);
check('boş liste null döner', nearestSpot([], 'forest', 0, 0) === null && nearestSpot(null, 'forest', 0, 0) === null);

// --- Arayüz bağlantısı ----------------------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const huntUi = read('js/ui/hunt-ui.js');
const chatSrc = read('js/ui/chat-ui.js');
const css = read('styles-extras.css');
check('av satırı ipucu sınıfını basar', huntUi.includes('hr-hint') && huntUi.includes('detail.hint'));
check('av satırı özel eşya etiketini basar', huntUi.includes('detail.uniqueLabel') && huntUi.includes('hr-unique'));
check('av satırı son boss zamanını basar', huntUi.includes('Son boss: ${detail.lastBoss}'));
check('av satırı boss ilerlemesini tek yerden okur', huntUi.includes('detail.progress') && !huntUi.includes('nextBossAt - state.kills'));
check('düşüş oranları arayüze sızmaz', !huntUi.includes('uniqueChance') && !huntUi.includes('junkChance'));
check('satır kendi eşya kontrolünü yapar', huntUi.includes('ownsSpotUnique(player, spot.id)'));
check('/av komutu en yakın alanı kullanır', chatSrc.includes("['av', 'hunt', 'alan']") && chatSrc.includes('nearestSpot(HUNT_SPOTS'));
check('/av ipucu ve son boss yazar', chatSrc.includes('İpucu: ${detail.hint}') && chatSrc.includes('Son boss: ${detail.lastBoss}'));
check('/yardim listesi /av içerir', chatSrc.includes('/konum · /av · /yardim'));
check('CSS ipucu ve özel eşya kuralları var', css.includes('.hr-hint {') && css.includes('.hr-unique.owned'));

console.log(failed ? `HUNT_JOURNAL_FAIL (${failed})` : `HUNT_JOURNAL_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
