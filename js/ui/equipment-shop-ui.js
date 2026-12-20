import { INVENTORY_SIZE } from '../config.js';
import { CLASSES } from '../data/classes.js';
import {
  computeItemValue, generateItem, itemStatsList, itemUsableBy, requirementLabel, slotLabel,
} from '../data/items.js';
import { purchaseBlock } from '../systems/shop-guard.js';
import { createItemTile } from './item-tile.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { fmt } from '../utils.js';
import { icon } from './icons.js';

const KIND_LABELS = {
  sword: 'Kılıç', axe: 'Balta', bow: 'Yay', crossbow: 'Arbalet',
  staff: 'Asa', orb: 'Küre', mace: 'Topuz', relic: 'Relik',
};

// Ustaların vitrininde yalnızca 1. kademe (Sv 1) yaygın silahlar bulunur.
const SHOP_WEAPON_KINDS = ['sword', 'axe', 'bow', 'crossbow', 'staff', 'orb', 'mace', 'relic'];

/**
 * Zırh takımları: her sınıfın her 5 seviyede bir takımı vardır.
 * Zırh ustası yalnızca **yaygın** kalitede ve **30. seviyeye kadar** olan
 * takımları satar; daha üst kademeler ve daha nadir parçalar avdan düşer.
 */
const SHOP_SET_LEVELS = [1, 5, 10, 15, 20, 25, 30];

const ARMOR_FAMILIES = [
  { id: 'heavy', label: 'Ağır Zırh', cls: 'warrior', color: '#fb923c', icon: '🛡' },
  { id: 'leather', label: 'Deri Zırh', cls: 'ranger', color: '#4ade80', icon: '🥋' },
  { id: 'cloth', label: 'Cübbe', cls: 'mage', color: '#a78bfa', icon: '🧥' },
];

const ARMOR_FAMILY_BY_ID = Object.fromEntries(ARMOR_FAMILIES.map((entry) => [entry.id, entry]));

const SET_TITLES = {
  heavy: ['Acemi', 'Demir', 'Çelik', 'Kule', 'Ejder', 'Kanlı', 'Obsidyen'],
  leather: ['Acemi', 'Avcı', 'Gölge', 'Kurt', 'Rüzgar', 'Zehir', 'Ay'],
  cloth: ['Acemi', 'İpek', 'Mistik', 'Yıldız', 'Fırtına', 'Kadim', 'Nova'],
};

const ARMOR_SLOTS = ['armor', 'helm', 'gloves', 'boots', 'belt'];

// Bir sayfa üç takımı birden gösterir: 3 aile × 5 parça = 15 kart.
const PAGE_SIZE = { armor: 15, weapon: 8 };

const SHOP_META = {
  armor: {
    icon: '🛡', title: 'Zırh Ustası', kicker: 'YAYGIN KALİTE · 4 SINIF TAKIMI · Sv 1-30',
    note: 'Bekir yalnızca yaygın kalitede zırh satar ve rafı 30. seviyede biter. Sıradışı ve üstü takımları avda, boss’larda ve zindanda bulursun.',
  },
  weapon: {
    icon: '⚔', title: 'Silah Ustası', kicker: 'YAYGIN KALİTE · 8 SİLAH TÜRÜ · Sv 1',
    note: 'Demir’in tezgâhında yalnızca yaygın kalitede 1. kademe silahlar var. Daha ağır silahlar avdan düşer; ustaya getirdiğin eşyayı demirci geliştirir.',
  },
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];

function tierLabel(tier) {
  return ROMAN[tier] || String(tier + 1);
}

/** Kasabadaki iki ekipman ustası: zırh ve silah. */
export class EquipmentShopUI {
  constructor(game) {
    this.game = game;
    this.modal = document.getElementById('shop-modal');
    this.body = document.getElementById('shop-body');
    this.title = document.getElementById('shop-title');
    this.subtitle = document.getElementById('shop-subtitle');
    this.badge = document.getElementById('shop-badge');
    this.gold = document.getElementById('shop-gold');
    this.type = 'armor';
    this.page = 1;
    this.stock = new Map();
    this.body?.addEventListener('click', (event) => {
      const buy = event.target.closest?.('[data-buy-shop]');
      if (buy && !buy.disabled) {
        this.buy(buy.dataset.buyShop);
        return;
      }
      const pageButton = event.target.closest?.('[data-shop-page]');
      if (!pageButton || pageButton.disabled) return;
      this.goToPage(Number(pageButton.dataset.shopPage));
    });
    document.querySelectorAll('[data-close="shop-modal"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    registerPanel('shop', () => this.close());
  }

  isOpen() {
    return this.modal && !this.modal.classList.contains('hidden');
  }

  open(type = 'armor') {
    if (!this.game.player) return;
    const next = type === 'weapon' ? 'weapon' : 'armor';
    if (next !== this.type) this.page = 1;
    this.type = next;
    focusPanel('shop');
    this.ensureStock();
    this.modal.classList.remove('hidden');
    this.render();
  }

  pageCount() {
    const rows = this.ensureStock();
    return Math.max(1, Math.ceil(rows.length / PAGE_SIZE[this.type]));
  }

  goToPage(page) {
    const total = this.pageCount();
    const next = Math.max(1, Math.min(total, Math.round(page) || 1));
    if (next === this.page) return;
    this.page = next;
    this.render();
    this.body?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  close() {
    this.modal?.classList.add('hidden');
    blurPanel('shop');
  }

  stockKey() {
    return this.type;
  }

  ensureStock() {
    const key = this.stockKey();
    if (this.stock.has(key)) return this.stock.get(key);
    const rows = [];
    if (this.type === 'weapon') {
      // Sekiz silah türünün tamamı, hepsi yaygın ve 1. kademe.
      for (const kind of SHOP_WEAPON_KINDS) {
        const item = generateItem({ level: 1, rarity: 'common', baseId: `${kind}_t0` });
        if (!item) continue;
        rows.push({
          item, sold: false, setKey: 'weapons', setLabel: 'Yaygın Silahlar',
          setNote: 'Tüm sınıflar · Sv 1', setColor: '#93c5fd', setIcon: '⚔',
        });
      }
    } else {
      // Üç aile × yedi seviye takımı; her takım beş parça.
      SHOP_SET_LEVELS.forEach((level, tier) => {
        for (const family of ARMOR_FAMILIES) {
          const title = SET_TITLES[family.id]?.[tier] || 'Usta';
          const setKey = `${family.id}_t${tier}`;
          const setLabel = `${title} ${family.label} Takımı`;
          for (const slot of ARMOR_SLOTS) {
            const item = generateItem({
              level,
              rarity: 'common',
              baseId: `${family.id}_${slot}_t${tier}`,
            });
            if (!item) continue;
            rows.push({
              item,
              sold: false,
              setKey,
              setLabel,
              setNote: `${CLASSES[family.cls].name} · Sv ${level} · 5 parça`,
              setColor: family.color,
              setIcon: family.icon,
            });
          }
        }
      });
    }
    this.stock.set(key, rows);
    return rows;
  }

  priceFor(item) {
    return Math.max(30, Math.round(computeItemValue(item) * 1.5));
  }

  buy(itemId) {
    const player = this.game.player;
    if (!player) return;
    const row = this.ensureStock().find((entry) => entry.item.id === itemId && !entry.sold);
    if (!row) return;
    // Seviye ve sınıf şartı satın almadan önce uygulanır: kilitli eşya için
    // altın harcanmaz, çanta dolmaz.
    const block = purchaseBlock(player, row.item);
    if (block) {
      this.game.ui.toast(block, 'warn');
      return;
    }
    const price = this.priceFor(row.item);
    if (player.gold < price) {
      this.game.ui.toast(`Yeterli altın yok (${fmt(price)} gerekli).`, 'warn');
      return;
    }
    if (player.inventory.length >= INVENTORY_SIZE) {
      this.game.ui.toast('Çantan dolu. Önce yer aç.', 'warn');
      return;
    }
    player.gold -= price;
    player.inventory.push(row.item);
    row.sold = true;
    this.game.ui.toast(`${row.item.name} satın alındı (-${fmt(price)} altın).`, 'good');
    this.game.chat.system(`${SHOP_META[this.type].title}: "${row.item.name} artık senin. İyi avlar."`);
    this.game.hud.refresh();
    this.game.inventoryUI.render();
    this.game.save();
    this.render();
  }

  statsHtml(item) {
    const entries = itemStatsList(item).slice(0, 3);
    return entries.map((entry) => `
      <span class="shop-stat"><b>+${entry.value}${entry.suffix}</b> ${entry.label}</span>
    `).join('');
  }

  cardHtml(row) {
    const item = row.item;
    const price = this.priceFor(item);
    const typeLabel = item.slot === 'weapon' ? (KIND_LABELS[item.kind] || 'Silah') : slotLabel(item);
    const tier = Math.max(0, Math.min(12, Math.round(Number(item.tier) || 0)));
    const canAfford = this.game.player.gold >= price;
    const req = requirementLabel(item);
    const usable = itemUsableBy(item, this.game.player.cls);
    const block = purchaseBlock(this.game.player, item);
    return `
      <article class="shop-item r-${item.rarity} ${row.sold ? 'sold' : ''}">
        <div class="shop-item-visual">
          <div class="shop-tile-holder" data-item-id="${item.id}"></div>
          <span class="shop-tier">Kademe ${tierLabel(tier)}</span>
        </div>
        <div class="shop-item-main">
          <div class="shop-item-top">
            <h4 class="r-${item.rarity}">${item.name}</h4>
            <span class="shop-type">${typeLabel}</span>
            ${req ? `<span class="shop-req ${usable ? 'ok' : ''}">${req}</span>` : ''}
          </div>
          <div class="shop-stats">${this.statsHtml(item)}</div>
          ${block ? `<div class="shop-lock" title="${block}">🔒 ${block}</div>` : ''}
          <div class="shop-item-foot">
            <span class="shop-level">Sv ${item.level}</span>
            <span class="shop-price ${canAfford ? '' : 'poor'}">${icon('gold')} ${fmt(price)}</span>
            <button type="button" class="btn small primary" data-buy-shop="${item.id}" ${row.sold || !canAfford || block ? 'disabled' : ''}${block ? ` title="${block}"` : ''}>
              ${row.sold ? 'Satıldı' : block ? 'Kilitli' : 'Satın Al'}
            </button>
          </div>
        </div>
      </article>
    `;
  }

  setHeaderHtml(row, count) {
    return `
      <div class="shop-set-head" style="--set-color:${row.setColor}">
        <span class="shop-set-icon">${row.setIcon}</span>
        <div class="shop-set-text">
          <strong>${row.setLabel}</strong>
          <span>${row.setNote} · ${count} parça</span>
        </div>
      </div>
    `;
  }

  render() {
    const player = this.game.player;
    if (!player || !this.body) return;
    const meta = SHOP_META[this.type];
    const rows = this.ensureStock();
    const totalPages = this.pageCount();
    this.page = Math.max(1, Math.min(totalPages, this.page || 1));
    const size = PAGE_SIZE[this.type];
    const start = (this.page - 1) * size;
    const pageRows = rows.slice(start, start + size);
    if (this.title) this.title.textContent = meta.title;
    if (this.subtitle) this.subtitle.textContent = meta.kicker;
    if (this.badge) this.badge.textContent = meta.icon;
    if (this.gold) this.gold.innerHTML = `${icon('gold')} ${fmt(player.gold)}`;

    // Aynı takıma ait kartlar tek başlık altında toplanır.
    const groups = [];
    for (const row of pageRows) {
      const last = groups[groups.length - 1];
      if (last && last.key === row.setKey) {
        last.rows.push(row);
      } else {
        groups.push({ key: row.setKey, row, rows: [row] });
      }
    }

    const pageButtons = Array.from({ length: totalPages }, (_, index) => {
      const page = index + 1;
      const label = this.type === 'armor' ? `Sv ${SHOP_SET_LEVELS[index] ?? page}` : String(page);
      return `<button type="button" class="shop-page-btn ${page === this.page ? 'active' : ''}" data-shop-page="${page}" ${page === this.page ? 'aria-current="page"' : ''}>${label}</button>`;
    }).join('');

    const setCount = this.type === 'armor' ? rows.length / 5 : 1;
    this.body.innerHTML = `
      <div class="shop-banner">
        <span>${CLASSES[player.cls].name} · ${setCount} takım · ${rows.length} parça</span>
        <span>${this.type === 'armor' ? `Takım seviyesi ${SHOP_SET_LEVELS[this.page - 1] ?? '-'}` : 'Yaygın vitrin'} · Sayfa ${this.page}/${totalPages}</span>
      </div>
      <div class="shop-groups">
        ${groups.map((group) => `
          ${this.setHeaderHtml(group.row, group.rows.length)}
          <div class="shop-grid">${group.rows.map((row) => this.cardHtml(row)).join('')}</div>
        `).join('')}
      </div>
      ${totalPages > 1 ? `<nav class="shop-pager" aria-label="Dükkân sayfaları">
        <button type="button" class="shop-page-step" data-shop-page="${this.page - 1}" ${this.page <= 1 ? 'disabled' : ''}>‹ Önceki</button>
        <div class="shop-page-nums">${pageButtons}</div>
        <button type="button" class="shop-page-step" data-shop-page="${this.page + 1}" ${this.page >= totalPages ? 'disabled' : ''}>Sonraki ›</button>
      </nav>` : ''}
      <p class="shop-note">${meta.note}</p>
    `;
    for (const row of pageRows) {
      const holder = this.body.querySelector(`.shop-tile-holder[data-item-id="${row.item.id}"]`);
      if (holder) holder.appendChild(createItemTile(this.game, row.item, { equipped: false }));
    }
  }
}
