import { INVENTORY_SIZE } from '../config.js';
import { equipLevelCheck } from '../data/classes.js';
import { createItemTile } from './item-tile.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';

/**
 * Metin2 tarzı iki taraflı takas penceresi.
 *
 * Sol: senin 3×2 teklif alanın, çantan ve altın teklifin.
 * Sağ: karşı tarafın teklif alanı, çantası ve altın teklifi.
 * İki taraf da "Tamam"a basınca kilitlenir; 3 saniyelik geri sayımdan sonra
 * takas tamamlanır. Teklif değişirse kilitler açılır.
 */

const OFFER_CELLS = 6;

/**
 * Karşı tarafın seviye üstü eşyaları için görünür satır metni.
 *
 * Takas bilinçli olarak engellenmez (pazar ile aynı karar): oyuncu ileride
 * kuşanmak için şimdiden alabilir ya da başka bir karakteri için saklayabilir.
 * Satır, eşya teklife girmeden önce de görünsün diye karşı çantanın tamamını
 * tarar; kural tek kaynaktan (`equipLevelCheck`) okunur.
 */
export function tradeLevelWarning(player, items = []) {
  if (!player) return '';
  const over = (items || []).filter((item) => !equipLevelCheck(player, item).ok);
  if (!over.length) return '';
  const shown = over.slice(0, 3).map((item) => `${item.name} (Sv ${item.level})`).join(', ');
  const rest = over.length > 3 ? ` +${over.length - 3}` : '';
  return `🔒 ${over.length} eşya seviyeni aşıyor: ${shown}${rest}. Takas serbest; eşya çantanda bekler.`;
}

export class TradeUI {
  constructor(game) {
    this.game = game;
    this.modal = document.getElementById('trade-modal');
    this.whoEl = document.getElementById('trade-who');
    this.metaEl = document.getElementById('trade-meta');
    this.bagEl = document.getElementById('trade-bag');
    this.mineOfferEl = document.getElementById('trade-mine-offer');
    this.stockEl = document.getElementById('trade-stock');
    this.theirOfferEl = document.getElementById('trade-their-offer');
    this.mineCountEl = document.getElementById('trade-mine-count');
    this.theirCountEl = document.getElementById('trade-their-count');
    this.theirWarnEl = document.getElementById('trade-their-warn');
    this.mineGoldEl = document.getElementById('trade-mine-gold');
    this.goldAllBtn = document.getElementById('trade-gold-all');
    this.theirGoldEl = document.getElementById('trade-their-gold');
    this.mineLockEl = document.getElementById('trade-mine-lock');
    this.theirLockEl = document.getElementById('trade-their-lock');
    this.statusEl = document.getElementById('trade-status');
    this.countdownEl = document.getElementById('trade-countdown');
    this.confirmBtn = document.getElementById('trade-confirm');
    this.cancelBtn = document.getElementById('trade-cancel');

    document.querySelectorAll('[data-close="trade-modal"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    this.cancelBtn?.addEventListener('click', () => this.close());
    this.confirmBtn?.addEventListener('click', () => {
      const session = this.game.trade.session;
      if (!session) return;
      if (session.myLock) this.game.trade.unlock();
      else this.game.trade.lock();
      this.render();
    });
    this.mineGoldEl?.addEventListener('input', () => {
      this.game.trade.setGold(this.mineGoldEl.value);
    });
    this.goldAllBtn?.addEventListener('click', () => {
      this.game.trade.setGold(this.game.player?.gold || 0);
      this.render();
    });
    registerPanel('trade', () => this.close());
  }

  isOpen() {
    return !!this.modal && !this.modal.classList.contains('hidden');
  }

  open(bot) {
    if (!this.modal) return;
    if (!this.game.trade.open(bot)) {
      this.game.ui.toast('Takas başlatılamadı.', 'warn');
      return;
    }
    focusPanel('trade');
    this.modal.classList.remove('hidden');
    this.render();
  }

  close() {
    if (!this.modal) return;
    const hadSession = this.game.trade.hasSession();
    this.modal.classList.add('hidden');
    blurPanel('trade');
    if (hadSession) this.game.trade.cancel();
  }

  renderOfferGrid(target, items, side) {
    if (!target) return;
    target.innerHTML = '';
    for (const item of items) {
      target.appendChild(createItemTile(this.game, item, {
        selected: true,
        onClick: () => {
          if (side === 'mine') this.game.trade.toggleMine(item.id);
          else this.game.trade.toggleTheirs(item.id);
        },
      }));
    }
    for (let index = items.length; index < OFFER_CELLS; index += 1) {
      const cell = document.createElement('div');
      cell.className = 'trade-cell-empty';
      cell.textContent = '＋';
      target.appendChild(cell);
    }
  }

  renderBag(target, items, side, emptyText) {
    if (!target) return;
    target.innerHTML = '';
    if (!items.length) {
      target.innerHTML = `<p class="trade-hint">${emptyText}</p>`;
      return;
    }
    for (const item of items) {
      target.appendChild(createItemTile(this.game, item, {
        selected: false,
        badge: null,
        onClick: () => {
          if (side === 'mine') this.game.trade.toggleMine(item.id);
          else this.game.trade.toggleTheirs(item.id);
        },
      }));
    }
  }

  render() {
    const session = this.game.trade.session;
    const player = this.game.player;
    if (!session || !player) return;
    const bot = session.bot;
    const mineItems = player.inventory.filter((item) => session.mine.has(item.id));
    const theirItems = (bot.tradeStock || []).filter((item) => session.theirs.has(item.id));

    this.whoEl.textContent = bot.name;
    if (this.metaEl) {
      this.metaEl.textContent = `${bot.clsName} · Sv ${bot.level} · Kasasında ${Math.round(bot.gold || 0)} altın`;
    }

    const mineValue = this.game.trade.value(session.mine, 'mine') + session.myGold;
    const theirValue = this.game.trade.value(session.theirs, 'theirs') + session.theirGold;
    this.mineCountEl.textContent = `${session.mine.size}/${OFFER_CELLS} eşya · ≈${mineValue} değer`;
    this.theirCountEl.textContent = `${session.theirs.size}/${OFFER_CELLS} eşya · ≈${theirValue} değer`;

    this.renderOfferGrid(this.mineOfferEl, mineItems, 'mine');
    this.renderOfferGrid(this.theirOfferEl, theirItems, 'theirs');
    this.renderBag(this.bagEl, player.inventory, 'mine', 'Çantan boş.');
    this.renderBag(this.stockEl, bot.tradeStock || [], 'theirs', `${bot.name} takas için eşya ayırmamış.`);

    // Seviyesi yetmeyen karşı eşyaları sessiz kalmasın: takas engellenmez,
    // yalnızca eşyanın çantada bekleyeceği önceden söylenir.
    if (this.theirWarnEl) {
      const warning = tradeLevelWarning(player, bot.tradeStock || []);
      this.theirWarnEl.textContent = warning;
      this.theirWarnEl.classList.toggle('hidden', !warning);
    }

    if (this.mineGoldEl && document.activeElement !== this.mineGoldEl) {
      this.mineGoldEl.value = String(session.myGold);
    }
    if (this.mineGoldEl) this.mineGoldEl.max = String(Math.max(0, player.gold || 0));
    if (this.goldAllBtn) this.goldAllBtn.disabled = !(player.gold > 0);
    if (this.theirGoldEl) this.theirGoldEl.textContent = String(session.theirGold);

    this.mineLockEl.textContent = session.myLock ? '✓ Kilitli' : 'Açık';
    this.mineLockEl.classList.toggle('locked', session.myLock);
    this.theirLockEl.textContent = session.theirLock ? '✓ Kilitli' : 'Açık';
    this.theirLockEl.classList.toggle('locked', session.theirLock);

    this.statusEl.textContent = session.status || `Çantan ${player.inventory.length}/${INVENTORY_SIZE}.`;
    this.statusEl.classList.toggle('ready', session.myLock && session.theirLock);

    const counting = session.countdown > 0;
    this.countdownEl.classList.toggle('hidden', !counting);
    if (counting) this.countdownEl.textContent = String(session.countdown);

    this.confirmBtn.textContent = session.myLock ? 'Onayı Geri Al' : 'Tamam';
    this.confirmBtn.classList.toggle('locked', session.myLock);
    this.confirmBtn.disabled = counting;
  }
}
