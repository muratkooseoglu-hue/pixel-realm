/**
 * İksirci dükkânı: tek tek alım yerine 1 / 5 / 10 ve \"çantayı doldur\"
 * düğmeleri. Fiyat seviyeye bağlıdır (`game.potionPrice`), toplu alımda
 * birim fiyat değişmez — yalnızca tıklama sayısı azalır.
 */

import { POTION_STOCK_MAX } from '../config.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { icon } from './icons.js';

const BULK = [1, 5, 10];

export class PotionShopUI {
  constructor(game) {
    this.game = game;
    this.host = null;
    this.body = null;
    this.built = false;
    registerPanel('potion-shop', () => this.close());
  }

  isOpen() {
    return !!this.host && !this.host.classList.contains('hidden');
  }

  build() {
    if (this.built || typeof document === 'undefined') return;
    this.built = true;
    const host = document.createElement('div');
    host.id = 'potion-shop';
    host.className = 'modal game-dialog hidden';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-modal', 'true');
    host.setAttribute('aria-labelledby', 'ps-title');
    host.innerHTML = `
      <div class="dialog-card potion-shop-card" data-tone="default">
        <div class="dialog-icon" aria-hidden="true">⚗</div>
        <h3 id="ps-title" class="dialog-title">İksir Dükkânı</h3>
        <p class="dialog-message">${icon('potion')} Can ve manayı yenileyen iksir. Toplu al, savaşta tıklama sayısı azalsın.</p>
        <div class="potion-shop-body" id="potion-shop-body"></div>
        <div class="dialog-actions">
          <button type="button" class="btn ghost" data-buy-close="1">Kapat</button>
        </div>
      </div>`;
    (document.getElementById('hud') || document.body).appendChild(host);
    host.addEventListener('click', (event) => {
      if (event.target === host) {
        this.close();
        return;
      }
      if (event.target.closest?.('[data-buy-close]')) {
        this.close();
        return;
      }
      const button = event.target.closest?.('[data-buy]');
      if (!button) return;
      const count = button.dataset.buy === 'fill' ? POTION_STOCK_MAX : Number(button.dataset.buy) || 1;
      this.game.buyPotions(count);
      this.render();
    });
    this.host = host;
    this.body = host.querySelector('#potion-shop-body');
  }

  open() {
    this.build();
    if (!this.host) return;
    focusPanel('potion-shop');
    this.host.classList.remove('hidden');
    void this.host.offsetWidth;
    this.host.classList.add('show');
    this.render();
  }

  close() {
    if (!this.host) return;
    this.host.classList.remove('show');
    this.host.classList.add('hidden');
    blurPanel('potion-shop');
  }

  render() {
    if (!this.body) return;
    const game = this.game;
    const player = game.player;
    if (!player) {
      this.body.innerHTML = '<p class="micro-hint">Önce bir karakter seç.</p>';
      return;
    }
    const unit = game.potionPrice();
    const free = Math.max(0, POTION_STOCK_MAX - player.potions);
    const rows = BULK.map((count) => {
      const real = Math.min(count, free);
      const affordable = Math.min(real, Math.floor(player.gold / unit));
      const disabled = affordable < 1;
      const label = real < count ? `${count} (yer: ${real})` : `${count}`;
      return `<button class="btn small${count === 5 ? ' primary' : ''}" data-buy="${count}" ${disabled ? 'disabled' : ''}>
        ${label} · ${count * unit} ${icon('gold')}
      </button>`;
    }).join('');
    this.body.innerHTML = `
      <div class="potion-shop-stats">
        <span>Stok: <b>${player.potions}/${POTION_STOCK_MAX}</b></span>
        <span>Birim: <b>${unit} ${icon('gold')}</b></span>
        <span>Kese: <b>${Math.floor(player.gold).toLocaleString('tr-TR')} ${icon('gold')}</b></span>
      </div>
      <div class="potion-shop-row">${rows}</div>
      <div class="potion-shop-row">
        <button class="btn" data-buy="fill" ${free > 0 && player.gold >= unit ? '' : 'disabled'}>
          Çantayı doldur (${free} yer · ${free * unit} ${icon('gold')})
        </button>
      </div>
      <p class="micro-hint">${free === 0
        ? 'Çanta dolu. Önce birkaç iksir iç.'
        : player.gold < unit
          ? `Yetersiz altın: bir iksir ${unit} altın.`
          : 'Toplu alımda birim fiyat aynı kalır; yalnızca daha az tıklarsın.'}</p>
    `;
  }
}
