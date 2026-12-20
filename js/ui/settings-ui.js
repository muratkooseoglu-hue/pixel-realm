/**
 * Ayarlar paneli: erişilebilirlik, ses, ganimet filtresi ve kayıt yedeği.
 */

import { loadSettings, saveSettings, resetSettings } from '../systems/settings.js';
import { applyTouchScale } from './touch.js';
import { lootSettings, setLootSetting } from '../systems/loot-filter.js';
import { exportSaveText, importSaveText, storagePressure, writeSnapshotFull } from '../systems/save.js';
import { setMusicEnabled, setSoundEnabled, soundEnabled, startMusic } from '../systems/audio.js';
import { focusPanel, blurPanel, registerPanel } from './panels.js';
import { confirmAction } from './dialog.js';

const TOGGLES = [
  { key: 'reducedMotion', label: 'Hareketi azalt', hint: 'Kamera sarsıntısı ve geçiş animasyonları azalır.' },
  { key: 'rarityPatterns', label: 'Nadirlik desenleri', hint: 'Nadirlik rengin yanında desenle de ayrılır (renk körlüğü).' },
  { key: 'lightShafts', label: 'Işık huzmeleri', hint: 'Harita üzerindeki atmosfer ışıkları.' },
  { key: 'ambience', label: 'Ortam müziği', hint: 'Biyoma göre yumuşak, prosedürel müzik.' },
  { key: 'combatHints', label: 'Savaş ipuçları', hint: 'Kritik ve tehlike uyarıları.' },
  { key: 'damageNumbers', label: 'Hasar sayıları', hint: 'Vuruş başına uçan sayıları kapatır (kalabalık savaşta okunabilirlik).' },
  { key: 'lowFx', label: 'Düşük efekt modu', hint: 'Toz/parıltı parçacıklarını ve efekt sayısını azaltır.' },
  { key: 'simpleModels', label: 'Basit modeller', hint: 'Model pişirmeyi kapatır; çok zayıf cihazlarda yedek yol.' },
];

const LOOT_TOGGLES = [
  { key: 'autoSell', label: 'Değersizleri otomatik sat', hint: 'Eşik altındaki eşyalar toplandığı anda altına çevrilir.' },
  { key: 'keepSets', label: 'Zırh parçalarını koru', hint: 'Takım parçaları otomatik satılmaz.' },
];

export class SettingsUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('settings-modal');
    this.body = document.getElementById('settings-body');
    this.panel?.querySelectorAll('[data-close="settings-modal"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    registerPanel('settings', () => this.close());
  }

  isOpen() {
    return !!this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.panel) return;
    focusPanel('settings');
    this.panel.classList.remove('hidden');
    this.render();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('settings');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  render() {
    if (!this.body) return;
    const settings = loadSettings();
    const loot = this.game.player ? lootSettings(this.game.player) : { autoSell: false, keepSets: true };
    const toggleRow = (entry, value, onChange, prefix = 'set') => `
      <label class="set-row">
        <span class="set-text"><b>${entry.label}</b><em>${entry.hint}</em></span>
        <input type="checkbox" data-${prefix}="${entry.key}" ${value ? 'checked' : ''} />
      </label>`;

    const volume = Math.round((settings.musicVolume ?? 0.5) * 100);
    const shakeValue = Math.round((Number(settings.screenShake) || 0) * 10) / 10;
    const touchSize = Math.round(Number(settings.touchSize) || 64);
    const touchOpacity = Number(settings.touchOpacity) || 0.8;
    // Kayıt kotası ölçeri: %85 üzeri dışa aktarma önerisi (R50).
    const storage = storagePressure();
    const storagePct = Math.min(100, Math.round(storage.ratio * 100));
    const storageTone = storagePct >= 95 ? 'bad' : storagePct >= 85 ? 'warn' : '';

    this.body.innerHTML = `
      <section class="set-group">
        <h3>Erişilebilirlik</h3>
        ${TOGGLES.slice(0, 3).map((entry) => toggleRow(entry, settings[entry.key])).join('')}
        <label class="set-row">
          <span class="set-text"><b>Ekran sarsıntısı</b><em>Ağır vuruşlarda kamera titremesinin şiddeti (0 = kapalı).</em></span>
          <input type="range" min="0" max="1" step="0.1" value="${shakeValue}" data-set="screenShake" />
        </label>
        <label class="set-row">
          <span class="set-text"><b>Yazı boyutu</b><em>Arayüz yazılarını büyütür.</em></span>
          <input type="range" min="0.85" max="1.3" step="0.05" value="${settings.fontScale}" data-set="fontScale" />
        </label>
      </section>
      <section class="set-group">
        <h3>Ses</h3>
        ${toggleRow({ key: 'sound', label: 'Ses efektleri', hint: 'Vuruş, ganimet ve arayüz sesleri.' }, soundEnabled(), null, 'sound')}
        ${toggleRow(TOGGLES[3], settings.ambience)}
        <label class="set-row">
          <span class="set-text"><b>Müzik ses düzeyi</b><em>Ortam müziğinin yüksekliği.</em></span>
          <input type="range" min="0" max="100" step="5" value="${volume}" data-set="musicVolume" />
        </label>
      </section>
      <section class="set-group">
        <h3>Savaş ve performans</h3>
        ${TOGGLES.slice(5).map((entry) => toggleRow(entry, settings[entry.key])).join('')}
        ${toggleRow({ key: 'telegraphShapes', label: 'Telegraf desenleri', hint: 'Saldırı alanları renk yerine desenle de ayrılır.' }, settings.telegraphShapes)}
        <label class="set-row">
          <span class="set-text"><b>Otomatik iksir</b><em>Can bu eşiğin altına inince iksir içilir (0 = kapalı).</em></span>
          <select data-set="autoPotion">
            ${[0, 35, 50, 70].map((value) => `<option value="${value}" ${Number(settings.autoPotion) === value ? 'selected' : ''}>${value ? `%${value} altında` : 'Kapalı'}</option>`).join('')}
          </select>
        </label>
      </section>
      <section class="set-group">
        <h3>Ganimet filtresi</h3>
        ${LOOT_TOGGLES.map((entry) => toggleRow(entry, loot[entry.key], null, 'loot')).join('')}
        <label class="set-row">
          <span class="set-text"><b>En düşük nadirlik</b><em>Bu nadirliğin altındaki eşyalar satılır.</em></span>
          <select data-set="minRarity">
            <option value="common" ${loot.minRarity === 'common' ? 'selected' : ''}>Sıradan ve altı</option>
            <option value="uncommon" ${loot.minRarity === 'uncommon' ? 'selected' : ''}>Sıradışı</option>
            <option value="rare" ${loot.minRarity === 'rare' ? 'selected' : ''}>Nadir</option>
          </select>
        </label>
      </section>
      <section class="set-group">
        <h3>Dokunmatik</h3>
        <label class="set-row">
          <span class="set-text"><b>Düğme boyutu</b><em>Dokunmatik düğmeler ve joystick (56–80 px; en küçük düğme 46 px).</em></span>
          <input type="range" min="56" max="80" step="4" value="${touchSize}" data-set="touchSize" />
        </label>
        <label class="set-row">
          <span class="set-text"><b>Düğme saydamlığı</b><em>Dokunmatik katman oyun alanını kapatmasın.</em></span>
          <input type="range" min="0.3" max="1" step="0.05" value="${touchOpacity}" data-set="touchOpacity" />
        </label>
      </section>
      <section class="set-group">
        <h3>Kayıt</h3>
        <div class="save-meter ${storageTone}"><div style="width:${storagePct}%"></div></div>
        <p class="micro-hint">Depolama %${storagePct} dolu (${Math.round(storage.used / 1024)} KB / ${Math.round(storage.budget / 1024)} KB).${storageTone
          ? ' Dışa aktarma önerilir: kota dolduğunda yeni kayıt yazılamaz.'
          : ' İlerleme bu tarayıcıda saklanır; cihaz değiştirmeden önce dışa aktar.'}</p>
        <div class="set-actions">
          <button class="btn primary" id="btn-export-save">Dışa aktar (.json)</button>
          <label class="btn" for="import-save-file">İçe aktar</label>
          <input id="import-save-file" type="file" accept="application/json,.json" hidden />
          <button class="btn ghost" id="btn-reset-settings">Ayarları sıfırla</button>
        </div>
      </section>
    `;

    this.body.querySelectorAll('[data-set]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.set;
        let value = input.type === 'checkbox' ? input.checked : input.value;
        if (key === 'fontScale' || key === 'screenShake' || key === 'touchSize' || key === 'touchOpacity') {
          value = Number(value);
        }
        if (key === 'musicVolume') value = Number(value) / 100;
        if (key === 'autoPotion') value = Number(value);
        if (key === 'minRarity') {
          setLootSetting(this.game.player, 'minRarity', value);
          this.game.save?.();
          return;
        }
        const next = saveSettings({ [key]: value });
        if (key === 'ambience') setMusicEnabled(next.ambience);
        if (key === 'touchSize' || key === 'touchOpacity') applyTouchScale(next);
        if (key === 'reducedMotion' || key === 'lightShafts' || key === 'screenShake') {
          this.game.ui?.toast('Ayar uygulandı.', 'good');
        }
      });
    });

    this.body.querySelectorAll('[data-loot]').forEach((input) => {
      input.addEventListener('change', () => {
        setLootSetting(this.game.player, input.dataset.loot, input.checked);
        this.game.save?.();
      });
    });

    this.body.querySelector('[data-sound]')?.addEventListener('change', (event) => {
      const on = setSoundEnabled(event.target.checked);
      if (on) startMusic();
      this.game.ui?.toast(on ? 'Ses açık.' : 'Ses kapalı.', 'good');
    });

    this.body.querySelector('#btn-reset-settings')?.addEventListener('click', () => {
      resetSettings();
      this.render();
      this.game.ui?.toast('Ayarlar sıfırlandı.', 'good');
    });

    this.body.querySelector('#btn-export-save')?.addEventListener('click', () => {
      const player = this.game.player;
      if (!player) return;
      const text = exportSaveText(player, player.listings || [], this.game.market?.serialize?.());
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pixelrealm-${(player.name || 'karakter').toLowerCase().replace(/\s+/g, '-')}-sv${player.level}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      this.game.ui?.toast('Kayıt dışa aktarıldı.', 'good');
    });

    const fileInput = this.body.querySelector('#import-save-file');
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const text = await file.text();
      const result = importSaveText(text);
      if (!result.ok) {
        this.game.ui?.toast(result.reason, 'bad');
        return;
      }
      const ok = await confirmAction({
        title: 'Kayıt içe aktar',
        message: 'İçe aktarılan kayıt mevcut karakterin yerine geçecek.',
        detail: 'Mevcut karakterin silinmeden önce dışa aktarıldığından emin ol.',
        confirmLabel: 'İçe aktar',
        tone: 'warn',
      });
      if (!ok) return;
      writeSnapshotFull(result.snapshot);
      this.game.ui?.toast('Kayıt içe aktarıldı. Yeniden yükleniyor…', 'good');
      setTimeout(() => window.location.reload(), 900);
    });
  }
}
