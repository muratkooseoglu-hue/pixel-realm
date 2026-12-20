import { playSfx } from '../systems/audio.js';

/**
 * Oyun içi onay penceresi.
 * -----------------------
 * `window.confirm` tarayıcının kendi kutusunu açıyor ve oyunun arayüzünü
 * (aynı sekmenin üstünde) terk ediyordu. Bu modül aynı sözleşmeyi Promise
 * ile sunar ama tamamen oyunun HTML katmanında çizilir: HUD ile aynı
 * tipografi, aynı köşe yarıçapı, aynı `btn` sınıfları, `--ui-scale` desteği.
 *
 * Özellikler:
 *   - Klavye: Enter onaylar, Escape vazgeçer, Tab iki düğme arasında döner.
 *   - Diyalog açıkken tuşlar oyuna sızmaz (yakalama fazında durdurulur).
 *   - İki istek üst üste gelirse sıraya girer; aynı anda iki kutu açılmaz.
 *   - Kapanınca odak, diyaloğu açan öğeye geri döner.
 */

let host = null;
let active = null;
const queue = [];
let lastFocus = null;

const DEFAULT_ICON = { danger: '⚠', warn: '⚠', default: 'ℹ' };

function ensureHost() {
  if (host && host.isConnected) return host;
  host = document.createElement('div');
  host.id = 'game-dialog';
  host.className = 'modal game-dialog hidden';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-labelledby', 'gd-title');
  host.setAttribute('aria-describedby', 'gd-message');
  host.innerHTML = `
    <div class="dialog-card" data-tone="default">
      <div class="dialog-icon" aria-hidden="true">⚠</div>
      <h3 id="gd-title" class="dialog-title">Onay</h3>
      <p id="gd-message" class="dialog-message"></p>
      <p class="dialog-detail" hidden></p>
      <div class="dialog-actions">
        <button type="button" class="btn ghost dialog-cancel" data-dialog="cancel">Vazgeç</button>
        <button type="button" class="btn primary dialog-confirm" data-dialog="ok">Onayla</button>
      </div>
    </div>`;
  (document.getElementById('hud') || document.body).appendChild(host);
  host.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-dialog]');
    if (button) {
      settle(button.dataset.dialog === 'ok');
      return;
    }
    // Karartmaya tıklamak vazgeçmek sayılır; karta tıklamak hiçbir şey yapmaz.
    if (event.target === host) settle(false);
  });
  return host;
}

function currentButtons() {
  return [...host.querySelectorAll('[data-dialog]')];
}

function onKey(event) {
  if (!active) return;
  // Diyalog açıkken hiçbir kısayol oyuna ulaşmasın (hareket, F, I, Escape...).
  event.stopPropagation();
  if (event.code === 'Escape') {
    event.preventDefault();
    settle(false);
    return;
  }
  if (event.code === 'Enter' || event.code === 'NumpadEnter') {
    event.preventDefault();
    const focus = document.activeElement;
    settle(focus?.dataset?.dialog !== 'cancel');
    return;
  }
  if (event.code === 'Tab') {
    event.preventDefault();
    const buttons = currentButtons();
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement);
    const next = event.shiftKey
      ? (index <= 0 ? buttons.length - 1 : index - 1)
      : (index === buttons.length - 1 ? 0 : index + 1);
    buttons[next].focus();
  }
}

function fill(options) {
  const tone = options.tone || 'default';
  const card = host.querySelector('.dialog-card');
  card.dataset.tone = tone;
  host.querySelector('.dialog-icon').textContent = options.icon || DEFAULT_ICON[tone] || DEFAULT_ICON.default;
  host.querySelector('#gd-title').textContent = options.title || 'Onay';
  host.querySelector('#gd-message').textContent = options.message || '';
  const detail = host.querySelector('.dialog-detail');
  details(detail, options.detail);
  host.querySelector('[data-dialog="ok"]').textContent = options.confirmLabel || 'Onayla';
  host.querySelector('[data-dialog="cancel"]').textContent = options.cancelLabel || 'Vazgeç';
}

function details(el, text) {
  if (text) {
    el.textContent = text;
    el.hidden = false;
  } else {
    el.textContent = '';
    el.hidden = true;
  }
}

function pump() {
  if (active || !queue.length) return;
  if (typeof document === 'undefined') {
    queue.splice(0).forEach((entry) => entry.resolve(false));
    return;
  }
  active = queue.shift();
  ensureHost();
  fill(active.options);
  lastFocus = document.activeElement;
  host.classList.remove('hidden');
  void host.offsetWidth;
  host.classList.add('show');
  document.documentElement.classList.add('dialog-open');
  document.addEventListener('keydown', onKey, true);
  // Yıkıcı işlemlerde güvenli seçenek odaklanır: Enter yanlışlıkla silmesin.
  const target = active.options.tone === 'danger'
    ? host.querySelector('[data-dialog="cancel"]')
    : host.querySelector('[data-dialog="ok"]');
  target?.focus();
  playSfx('click');
}

function settle(result) {
  if (!active) return;
  const { resolve } = active;
  active = null;
  document.removeEventListener('keydown', onKey, true);
  document.documentElement.classList.remove('dialog-open');
  host?.classList.remove('show');
  const hideHost = () => {
    if (!active) {
      host?.classList.add('hidden');
      host?.classList.remove('leaving');
    }
  };
  host?.classList.add('leaving');
  setTimeout(hideHost, 150);
  resolve(result);
  lastFocus?.focus?.();
  lastFocus = null;
  if (queue.length) setTimeout(pump, 170);
}

/**
 * Oyun içi onay kutusu. `true` = onay, `false` = vazgeç.
 *
 * @param {object} options
 * @param {string} options.title       Başlık
 * @param {string} options.message     Ana metin
 * @param {string} [options.detail]    İkincil, daha soluk açıklama
 * @param {string} [options.confirmLabel]
 * @param {string} [options.cancelLabel]
 * @param {'default'|'warn'|'danger'} [options.tone]
 */
export function confirmAction(options = {}) {
  return new Promise((resolve) => {
    queue.push({ options, resolve });
    pump();
  });
}

/** Test ve hata ayıklama için: kutu açık mı? */
export function dialogOpen() {
  return !!active;
}
