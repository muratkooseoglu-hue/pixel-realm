/**
 * R50 — Kayıt kotası hatırlatıcısı.
 *
 * Depolama kullanımı pixelrealm anahtarlarından ölçülür (UTF-16: ×2),
 * %85'te uyarı başlar. Kota hatası yazımı başarısız sayar ve bayrağı kaldırır;
 * başarılı yazım bayrağı temizler.
 */
import { readFileSync } from 'node:fs';
import { createPlayer } from '../js/core/player.js';
import {
  STORAGE_BUDGET_BYTES, STORAGE_WARN_RATIO,
  saveQuotaExceeded, saveSnapshotTo, storagePressure, storageUsage,
} from '../js/systems/save.js';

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

// localStorage benzetimi: kota hatası `failQuota` ile açılır.
const store = new Map();
let failQuota = false;
globalThis.localStorage = {
  get length() { return store.size; },
  key: (index) => [...store.keys()][index] ?? null,
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => {
    if (failQuota) {
      const error = new Error('kotaya takıldı');
      error.name = 'QuotaExceededError';
      throw error;
    }
    store.set(key, String(value));
  },
  removeItem: (key) => store.delete(key),
};

check('bütçe 5 MB', STORAGE_BUDGET_BYTES === 5 * 1024 * 1024 && STORAGE_WARN_RATIO === 0.85);
store.set('pixelrealm.test', '12345');
store.set('baska.anahtar', 'x'.repeat(5000));
const usage = storageUsage();
check('yalnızca pixelrealm anahtarları sayılır', usage === ('pixelrealm.test'.length + 5) * 2, String(usage));
check('boş depoda baskı yok', storagePressure().warn === false);

store.set('pixelrealm.big', 'x'.repeat(2_300_000));
const pressure = storagePressure();
check('büyük kayıtta baskı uyarır', pressure.warn === true && pressure.ratio > STORAGE_WARN_RATIO);
check('oran bütçeye göre hesaplanır',
  Math.abs(pressure.ratio - usage / STORAGE_BUDGET_BYTES) > 0.1 && pressure.ratio < 2);
store.delete('pixelrealm.big');

const player = createPlayer({ name: 'Kota', cls: 'warrior' });
failQuota = true;
const failedWrite = saveSnapshotTo('pixelrealm.save.v1::test', player, [], null);
check('kota hatasında yazım başarısız', failedWrite === false);
check('kota bayrağı kalkar', saveQuotaExceeded() === true);
failQuota = false;
const success = saveSnapshotTo('pixelrealm.save.v1::test', player, [], null);
check('yer açılınca yazım başarılı', success === true);
check('başarılı yazım bayrağı temizler', saveQuotaExceeded() === false);

const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const settingsUi = readFileSync(new URL('../js/ui/settings-ui.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles-extras.css', import.meta.url), 'utf8');
check('oyun kota hatasında hatırlatır',
  gameSrc.includes('remindStorageQuota()') && gameSrc.includes('saveQuotaExceeded()'));
check('açılışta depolama baskısı yoklanır', gameSrc.includes('checkStoragePressure()'));
check('ayarlar paneli ölçeri çizer',
  settingsUi.includes('storagePressure') && settingsUi.includes('save-meter'));
check('ölçer stilleri var', css.includes('.save-meter.warn'));

console.log(failed ? `SAVE_QUOTA_FAIL (${failed})` : `SAVE_QUOTA_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
