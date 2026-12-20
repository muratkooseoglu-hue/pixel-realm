/**
 * Yetenek çubuğu kısayol setleri (R24) doğrulaması.
 *
 * Kaydet/yükle/sil davranışını gerçek oyuncu durumuyla, kayıt şemasını ve
 * arayüz bağlantılarını kaynak taramasıyla kontrol eder.
 */
import { readFileSync } from 'node:fs';
import {
  applyLoadoutPreset, clearLoadoutPreset, presetInfo, saveLoadoutPreset,
} from '../js/systems/loadout-presets.js';
import { ensureSkills, loadoutFor, LOADOUT_PRESET_COUNT } from '../js/systems/skills.js';
import { ensureProgress } from '../js/systems/progress.js';
import { LOADOUT_SIZE } from '../js/data/actives.js';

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

const makePlayer = () => ({ cls: 'warrior', level: 20, progress: {} });

// --- Varsayılanlar ve kayıt şeması ----------------------------------------
{
  const player = makePlayer();
  ensureProgress(player);
  check('eski kayıt boş set listesiyle tamamlanır', Array.isArray(player.progress.skills.presets) && player.progress.skills.presets.length === 0);
  const state = ensureSkills(player);
  check('set listesi üç yuvaya normalize edilir', state.presets.length === LOADOUT_PRESET_COUNT && state.presets.every((entry) => entry === null));
  const info = presetInfo(player);
  check('üç set de boş ve çubuk kaydedilebilir', info.length === 3 && info.every((row) => !row.saved) && info[0].canSave);
}

// --- Kaydet / yükle / sil --------------------------------------------------
{
  const player = makePlayer();
  const original = loadoutFor(player).slice();
  const save = saveLoadoutPreset(player, 0);
  check('mevcut çubuk sete kaydedilir', save.ok && save.count === original.filter(Boolean).length);
  check('set özeti dolu görünür', presetInfo(player)[0].saved && presetInfo(player)[0].count === save.count);

  player.progress.skills.loadout = Array.from({ length: LOADOUT_SIZE }, () => null);
  ensureSkills(player);
  check('çubuk boşaltılabildi', loadoutFor(player).every((id) => id === null));

  const load = applyLoadoutPreset(player, 0);
  check('set çubuğa geri yüklenir', load.ok && load.restored === save.count && load.dropped === 0);
  check('yüklenen çubuk setle aynı', JSON.stringify(loadoutFor(player)) === JSON.stringify(original));
}
{
  const player = makePlayer();
  ensureSkills(player);
  player.progress.skills.loadout = Array.from({ length: LOADOUT_SIZE }, () => null);
  const save = saveLoadoutPreset(player, 1);
  check('boş çubuk kaydedilmez', !save.ok && save.message.includes('boş'));
  const load = applyLoadoutPreset(player, 1);
  check('boş sete yükleme reddedilir', !load.ok);
  const clear = clearLoadoutPreset(player, 1);
  check('boş set silinemez', !clear.ok);
}
{
  const player = makePlayer();
  const save = saveLoadoutPreset(player, 2);
  check('üçüncü set kaydedilir', save.ok);
  const clear = clearLoadoutPreset(player, 2);
  check('set silinir', clear.ok && presetInfo(player)[2].saved === false);
  check('geçersiz set indeksi reddedilir',
    !saveLoadoutPreset(player, 5).ok && !applyLoadoutPreset(player, -1).ok && !clearLoadoutPreset(player, 'x').ok);
}

// --- Kapanan yetenek atlanır, set silinmez --------------------------------
{
  const player = makePlayer();
  ensureSkills(player);
  // Varsayılan üç yetenek her yüklemede açık tutulur; bu yüzden sonradan
  // öğrenilen bir yeteneği kapatıp setin onu atladığını sınıyoruz.
  player.progress.skills.active.ground_slam = 1;
  player.progress.skills.ranks.ground_slam = 1;
  ensureSkills(player);
  player.progress.skills.loadout[3] = 'ground_slam';
  const before = loadoutFor(player).slice();
  saveLoadoutPreset(player, 0);
  const removed = 'ground_slam';
  player.progress.skills.active[removed] = false;
  const load = applyLoadoutPreset(player, 0);
  check('kapanan yetenek atlanır ve sayılır', load.ok && load.dropped === 1, JSON.stringify(load));
  check('açık yetenekler geri gelir', loadoutFor(player).filter(Boolean).length === before.filter(Boolean).length - 1);
  check('set silinmedi', presetInfo(player)[0].saved && presetInfo(player)[0].count === before.filter(Boolean).length);
  check('çubukta kapanan yetenek yok', !loadoutFor(player).includes(removed));
}

// --- Arayüz ve kayıt bağlantıları -----------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const progress = read('js/systems/progress.js');
const skills = read('js/systems/skills.js');
const ui = read('js/ui/skills-ui.js');
const css = read('styles-extras.css');

check('kayıt şeması setleri taşır', progress.includes('presets: []') && progress.includes('saved.skills?.presets'));
check('skills set listesini normalize eder', skills.includes('LOADOUT_PRESET_COUNT') && skills.includes('state.presets = Array.from'));
check('arayüz üç işlemi de bağlar',
  ui.includes('data-preset-save') && ui.includes('data-preset-load') && ui.includes('data-preset-clear'));
check('arayüz kaydettikten sonra HUD çubuğunu tazeler',
  ui.includes('applyLoadoutPreset') && ui.includes('this.game.hud.buildAbilities()'));
check('set stilleri tanımlı', css.includes('.preset-card') && css.includes('.preset-row'));

console.log(failed ? `PRESET_FAIL (${failed})` : `PRESET_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
