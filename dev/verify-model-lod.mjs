/**
 * LOD, kare hızı ve "Basit modeller" yedeği (PLAN-VISUAL adım 5).
 *
 * Kapı şunları doğrular:
 *  1. LOD kararı: görüş kenarındaki figürde canlı katmanlar atlanır.
 *  2. "Basit modeller" ayarı varsayılan kapalı; açıkken pişirme tamamen durur,
 *     çağıran anlık yola düşer (oyun iki modda da çalışır).
 *  3. NPC figürü de pişer: tezgâh prop'ları için kutu tek yöne genişler.
 *
 * Çalıştırma: node dev/verify-model-lod.mjs
 */
import { readFileSync } from 'node:fs';

// settings.js içe aktarılırken `applySettings()` çalışır; sahte DOM hazır olsun.
globalThis.document = {
  readyState: 'complete',
  documentElement: { dataset: {}, style: { setProperty() {} }, classList: { toggle() {} } },
  createElement: () => {
    const surface = {
      width: 0,
      height: 0,
      getContext: () => new Proxy({}, {
        get(target, prop) {
          if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
            return () => ({ addColorStop() {} });
          }
          if (prop === 'measureText') return () => ({ width: 10 });
          if (prop === 'canvas') return null;
          if (prop in target) return target[prop];
          return () => undefined;
        },
        set(target, prop, value) {
          target[prop] = value;
          return true;
        },
      }),
    };
    return surface;
  },
};
globalThis.localStorage = {
  store: new Map(),
  getItem(key) { return this.store.has(key) ? this.store.get(key) : null; },
  setItem(key, value) { this.store.set(key, String(value)); },
  removeItem(key) { this.store.delete(key); },
};

const { SETTINGS_DEFAULT, setting, saveSettings, resetSettings } = await import('../js/systems/settings.js');
const { modelCache } = await import('../js/world/model-bake.js');
const {
  humanDetail, humanPose, humanSprite,
} = await import('../js/world/figure-art.js');
const { monsterSprite } = await import('../js/world/monster-art.js');

let passed = 0;
let failed = 0;
const check = (name, condition, detail = '') => {
  if (condition) {
    passed += 1;
    return;
  }
  failed += 1;
  console.log('FAIL', name, detail);
};
const read = (path) => readFileSync(new URL(`../js/${path}`, import.meta.url), 'utf8');

// --- LOD kararı -----------------------------------------------------------
const view = { x: 500, y: 400, hw: 120, hh: 220 };
check('merkezdeki figür tam detay', humanDetail(500, 400, view) === 'full');
check('görüş içi tam detay', humanDetail(560, 500, view) === 'full', humanDetail(560, 500, view));
check('görünür figür tam detay', humanDetail(600, 400, view) === 'full', humanDetail(600, 400, view));
check('ekran dışına taşan yatay sprite', humanDetail(618, 400, view) === 'sprite', humanDetail(618, 400, view));
check('ekran dışına taşan dikey sprite', humanDetail(500, 612, view) === 'sprite', humanDetail(500, 612, view));
check('görüş yoksa tam detay', humanDetail(0, 0, null) === 'full');
check('bozuk görüş çökmez', humanDetail(0, 0, {}) === 'full');

// --- Basit modeller -------------------------------------------------------
check('ayar varsayılan kapalı', SETTINGS_DEFAULT.simpleModels === false);
const look = {
  x: 40, y: 90, facing: 1, bob: 0, stride: 0, view: 'side', build: 'hero',
  skin: '#efc9a4', skinShade: '#c9956d', shirt: '#31435a', pants: '#2b3a4c',
  boots: '#1d2735', hair: '#4a3524', hairStyle: 'short', eye: '#2b3a4c',
  spriteKey: ['warrior'],
};
const pose = humanPose(0);
const boxOut = { w: 0, h: 0, ox: 0, oy: 0 };

modelCache.clear();
modelCache.beginFrame();
check('normalde insan pişer', !!humanSprite(look, pose, boxOut) && modelCache.stats().bakes === 1);

saveSettings({ simpleModels: true });
check('ayar okunur', setting('simpleModels') === true);
modelCache.beginFrame();
check('basit modda insan pişmez', humanSprite(look, pose, boxOut) === null, JSON.stringify(modelCache.stats()));
check('basit modda yaratık pişmez', monsterSprite({ shape: 'wolf', radius: 15, x: 1, y: 1, color: '#7e8b9c', accent: '#cbd5e1' }, 0, {}) === null);
check('basit modda sayaç artmaz', modelCache.stats().bakes === 1, JSON.stringify(modelCache.stats()));
resetSettings();
modelCache.beginFrame();
check('ayar kapanınca yeniden pişer', !!humanSprite(look, pose, boxOut), JSON.stringify(modelCache.stats()));

// --- NPC kutusu -----------------------------------------------------------
const npcBox = { w: 0, h: 0, ox: 0, oy: 0 };
modelCache.beginFrame();
humanPose(0, pose);
humanSprite({ ...look, spriteKey: ['forge'], boxPad: { right: 14 } }, pose, npcBox);
check('NPC kutusu prop için genişler', npcBox.w === 50 && npcBox.ox === 18 && npcBox.h === 70, JSON.stringify(npcBox));
check('taban çizgisi kaymaz', npcBox.oy === 67, JSON.stringify(npcBox));

// --- Bağlantı -------------------------------------------------------------
const renderSrc = read('world/render.js');
const artSrc = read('world/figure-art.js');
const uiSrc = read('ui/settings-ui.js');
check('ayar panelinde anahtar var', uiSrc.includes("key: 'simpleModels', label: 'Basit modeller'"));
check('ayar kaydı varsayılanı taşır', read('systems/settings.js').includes('simpleModels: false'));
check('LOD görüşü her karede güncellenir', renderSrc.includes('lodView.x = camera.x + camera.w / 2;'));
check('LOD canlı katmanları keser', renderSrc.includes("const full = humanDetail(opts.x, opts.y, lodView) === 'full';")
  && renderSrc.includes('if (full && typeof opts.liveOver') && renderSrc.includes('if (full && typeof opts.behind'));
check('NPC figürü pişmiş yolu kullanır', renderSrc.includes('const rig = drawHumanOrSprite(ctx, npcOpts, npcPose);'));
check('NPC kutusu prop payı taşır', renderSrc.includes('boxPad: { right: 14 }'));
check('NPC anahtarı role/palet taşır', renderSrc.includes("spriteKey: [role, tunic, accent, hairColor,"));
check('pişirme basit modu kendi içinde keser', artSrc.includes("if (setting('simpleModels')) return null;"));
check('yaratık da basit modu dinler', read('world/monster-art.js').includes("if (setting('simpleModels')) return null;"));
check('anlık yol korunur', artSrc.includes('export function drawHuman('));

console.log(failed ? `MODEL_LOD_FAIL (${failed})` : `MODEL_LOD_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
