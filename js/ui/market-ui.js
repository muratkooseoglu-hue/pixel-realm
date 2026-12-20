import { CLASSES, CLASS_LIST, equipLevelCheck } from '../data/classes.js';
import { RARITIES, RARITY_ORDER, SLOT_LABELS } from '../config.js';
import { itemUsableBy, itemStatsLine, itemTitle, requirementLabel, slotLabel, suggestedPrice } from '../data/items.js';
import { createItemTile } from './item-tile.js';
import { hideTooltip } from './tooltip.js';
import { fmt } from '../utils.js';
import { icon } from './icons.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { saleStats } from '../systems/market-sales.js';
import { equipFilterNote, splitByEquip } from '../systems/market-equip-filter.js';

function saleTime(at) {
  const value = Number(at);
  if (!value) return '';
  return new Date(value).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

export class MarketUI {
  constructor(game) {
    this.game = game;
    this.market = game.market;
    this.modal = document.getElementById('market-modal');
    this.tabButtons = Array.from(document.querySelectorAll('#market-tabs button'));
    this.tabs = {
      buy: document.getElementById('market-buy'),
      sell: document.getElementById('market-sell'),
      mine: document.getElementById('market-mine'),
    };
    this.listEl = document.getElementById('market-list');
    this.myListingsEl = document.getElementById('my-listings');
    this.searchEl = document.getElementById('market-search');
    this.rarityEl = document.getElementById('filter-rarity');
    this.classEl = document.getElementById('filter-class');
    this.slotEl = document.getElementById('filter-slot');
    this.sortEl = document.getElementById('filter-sort');
    this.equipEl = document.getElementById('filter-equip');
    this.hiddenByEquip = 0;
    this.sellGrid = document.getElementById('sell-grid');
    this.sellSelectedEl = document.getElementById('sell-selected');
    this.sellPriceEl = document.getElementById('sell-price');
    this.sellHintEl = document.getElementById('sell-hint');
    this.listButton = document.getElementById('btn-list-item');

    this.activeTab = 'buy';
    this.selectedSellId = null;
    this.priceTouched = false;

    this.populateFilters();
    this.bind();
    registerPanel('market', () => this.close());
  }

  populateFilters() {
    for (const rarityId of RARITY_ORDER) {
      const option = document.createElement('option');
      option.value = rarityId;
      option.textContent = RARITIES[rarityId].label;
      this.rarityEl.appendChild(option);
    }
    for (const id of CLASS_LIST) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = CLASSES[id].name;
      this.classEl.appendChild(option);
    }
    for (const [id, label] of Object.entries(SLOT_LABELS)) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = label;
      this.slotEl.appendChild(option);
    }
  }

  bind() {
    for (const button of this.tabButtons) {
      button.addEventListener('click', () => this.setTab(button.dataset.mtab));
    }
    document.querySelectorAll('[data-close="market-modal"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });

    this.searchEl.addEventListener('input', () => this.renderBuy());
    this.rarityEl.addEventListener('change', () => this.renderBuy());
    this.classEl.addEventListener('change', () => this.renderBuy());
    this.slotEl.addEventListener('change', () => this.renderBuy());
    this.sortEl.addEventListener('change', () => this.renderBuy());
    this.equipEl?.addEventListener('change', () => this.renderBuy());

    this.sellPriceEl.addEventListener('input', () => {
      this.priceTouched = true;
      this.updateSellButton();
    });

    this.listButton.addEventListener('click', () => {
      const player = this.game.player;
      if (!player) return;
      const item = player.inventory.find((entry) => entry.id === this.selectedSellId);
      if (!item) {
        this.game.ui.toast('Önce bir eşya seç.', 'warn');
        return;
      }
      const result = this.market.listPlayerItem(item, this.sellPriceEl.value);
      if (!result.ok) {
        this.game.ui.toast(result.message, 'bad');
        return;
      }
      this.selectedSellId = null;
      this.priceTouched = false;
      this.game.hud.refresh();
      this.game.inventoryUI.render();
      this.render();
    });
  }

  isOpen() {
    return !this.modal.classList.contains('hidden');
  }

  open(tab = 'buy') {
    focusPanel('market');
    this.modal.classList.remove('hidden');
    this.setTab(tab);
    this.render();
  }

  close() {
    this.modal.classList.add('hidden');
    hideTooltip();
    blurPanel('market');
  }

  setTab(tab) {
    if (!this.tabs[tab]) return;
    this.activeTab = tab;
    for (const button of this.tabButtons) {
      button.classList.toggle('active', button.dataset.mtab === tab);
    }
    for (const [id, el] of Object.entries(this.tabs)) {
      el.classList.toggle('hidden', id !== tab);
    }
    if (tab === 'sell') this.renderSell();
    if (tab === 'mine') this.renderMine();
    if (tab === 'buy') this.renderBuy();
  }

  refresh() {
    if (this.isOpen()) this.render();
  }

  render() {
    this.renderBuy();
    this.renderSell();
    this.renderMine();
  }

  filteredListings() {
    const search = this.searchEl.value.trim().toLocaleLowerCase('tr');
    const rarity = this.rarityEl.value;
    const cls = this.classEl.value;
    const slot = this.slotEl.value;
    const sort = this.sortEl.value;

    let listings = this.market.listings.filter((listing) => !listing.isPlayer);
    if (search) listings = listings.filter((listing) => listing.item.name.toLocaleLowerCase('tr').includes(search));
    if (rarity) listings = listings.filter((listing) => listing.item.rarity === rarity);
    if (slot) listings = listings.filter((listing) => listing.item.slot === slot);
    if (cls) {
      listings = listings.filter((listing) => itemUsableBy(listing.item, cls));
    }

    // Yalnızca kuşanılabilir (R78): ilanlar seviyeye göre ikiye bölünür,
    // gizlenen sayı listenin üstündeki notta yazar. Kural `equipLevelCheck`.
    const split = splitByEquip(this.game.player, listings, this.equipEl?.checked);
    this.hiddenByEquip = split.hidden.length;
    listings = split.visible;

    if (sort === 'price-asc') listings.sort((a, b) => a.price - b.price);
    else if (sort === 'price-desc') listings.sort((a, b) => b.price - a.price);
    else if (sort === 'level') listings.sort((a, b) => b.item.level - a.item.level);
    else listings.sort((a, b) => b.createdAt - a.createdAt);

    return listings.slice(0, 80);
  }

  renderBuy() {
    this.listEl.innerHTML = '';
    const listings = this.filteredListings();
    const noteText = equipFilterNote(this.equipEl?.checked ? this.hiddenByEquip : 0);
    if (noteText) {
      const note = document.createElement('div');
      note.className = 'filter-note';
      note.textContent = noteText;
      this.listEl.appendChild(note);
    }
    if (!listings.length) {
      this.listEl.innerHTML = '<div class="empty-state">Bu filtrelere uygun ilan yok. Botlar kısa süre içinde yeni eşya koyacak.</div>';
      return;
    }
    const player = this.game.player;
    for (const listing of listings) {
      const row = document.createElement('div');
      row.className = 'listing';

      // Seviyesi yetmeyen ilan sessizce satılmasın: dükkândaki kilidin pazar
      // karşılığı burada uyarı olarak durur. Pazar bilinçli olarak engellemez
      // (oyuncu ileride kuşanmak için önceden alabilir, ilan süresi dolabilir).
      const lock = player ? equipLevelCheck(player, listing.item) : { ok: true, reason: '' };

      const tile = createItemTile(this.game, listing.item);
      tile.style.aspectRatio = '1';

      const info = document.createElement('div');
      info.className = 'l-info';
      info.innerHTML = `
        <div class="l-name r-${listing.item.rarity}">${itemTitle(listing.item)}</div>
        <div class="l-meta">
          <span class="l-sv${lock.ok ? '' : ' locked'}">Sv ${listing.item.level}</span>
          <span>${slotLabel(listing.item)}</span>
          <span>${requirementLabel(listing.item) || 'Tüm sınıflar'}</span>
        </div>
        <div class="l-stat">${itemStatsLine(listing.item)}</div>
        ${lock.ok ? '' : `<div class="l-lock">🔒 ${lock.reason} Çantanda bekler.</div>`}
      `;

      const priceBlock = document.createElement('div');
      priceBlock.style.textAlign = 'right';
      priceBlock.innerHTML = `
        <div class="l-price">${fmt(listing.price)} ${icon('gold')}</div>
        <div class="l-seller">${listing.sellerName}</div>
      `;

      const buyButton = document.createElement('button');
      buyButton.className = 'btn small buy';
      buyButton.textContent = 'Satın Al';
      buyButton.disabled = !player || player.gold < listing.price;
      if (!lock.ok) buyButton.title = `${lock.reason} Yine de satın alabilirsin; eşya çantanda bekler.`;
      buyButton.addEventListener('click', () => {
        const result = this.market.buyListing(listing.id);
        if (!result.ok) {
          this.game.ui.toast(result.message, 'bad');
          return;
        }
        this.game.hud.refresh();
        this.game.inventoryUI.render();
        this.render();
      });

      row.append(tile, info, priceBlock, buyButton);
      this.listEl.appendChild(row);
    }
  }

  renderSell() {
    const player = this.game.player;
    if (!player) return;
    const item = player.inventory.find((entry) => entry.id === this.selectedSellId) || null;
    if (!item) this.selectedSellId = null;

    this.sellGrid.innerHTML = '';
    if (!player.inventory.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.style.gridColumn = '1 / -1';
      empty.textContent = 'Çantan boş. Avlanarak eşya topla.';
      this.sellGrid.appendChild(empty);
    } else {
      for (const entry of player.inventory) {
        const tile = createItemTile(this.game, entry, {
          selected: entry.id === this.selectedSellId,
          onClick: () => {
            const changed = this.selectedSellId !== entry.id;
            this.selectedSellId = entry.id;
            if (changed) {
              this.sellPriceEl.value = String(suggestedPrice(entry));
              this.priceTouched = false;
            }
            this.renderSell();
          },
        });
        this.sellGrid.appendChild(tile);
      }
    }

    if (item) {
      this.sellSelectedEl.innerHTML = `<span class="r-${item.rarity}">${item.name}</span><br><span class="muted">${itemStatsLine(item)}</span>`;
      // Piyasa endeksi: son satışların medyanı ve önerilen fiyatın sapması.
      const index = this.market?.marketIndex?.();
      const suggested = suggestedPrice(item);
      const delta = index ? Math.round(((suggested - index) / index) * 100) : 0;
      const deltaText = index ? ` (${delta >= 0 ? '+' : ''}${delta}%)` : '';
      const indexText = index ? ` · Endeks: ${fmt(index)} altın` : ' · Endeks oluşuyor';
      this.sellHintEl.textContent = `Önerilen: ${fmt(suggested)} altın${deltaText} · Piyasa değeri: ${fmt(item.value)} altın${indexText}`;
    } else {
      this.sellSelectedEl.textContent = 'Eşya seçilmedi';
      this.sellSelectedEl.classList.add('muted');
      this.sellHintEl.textContent = 'Önerilen: —';
      if (!this.priceTouched) this.sellPriceEl.value = '100';
    }
    this.updateSellButton();
  }

  updateSellButton() {
    const price = Number(this.sellPriceEl.value);
    this.listButton.disabled = !this.selectedSellId || !Number.isFinite(price) || price < 1;
  }

  renderMine() {
    this.myListingsEl.innerHTML = '';
    const listings = this.market.playerListings();
    if (!listings.length) {
      this.myListingsEl.innerHTML = '<div class="empty-state">Henüz ilanın yok. "Sat" sekmesinden çantandaki bir eşyayı pazara koyabilirsin.</div>';
      this.myListingsEl.appendChild(this.renderSaleHistory());
      return;
    }
    for (const listing of listings) {
      const row = document.createElement('div');
      row.className = 'listing';

      const tile = createItemTile(this.game, listing.item, { equipped: false });

      const info = document.createElement('div');
      info.className = 'l-info';
      info.innerHTML = `
        <div class="l-name r-${listing.item.rarity}">${itemTitle(listing.item)}</div>
        <div class="l-meta">
          <span>Sv ${listing.item.level}</span>
          <span>${slotLabel(listing.item)}</span>
          <span>Satışta</span>
        </div>
        <div class="l-stat">${itemStatsLine(listing.item)}</div>
      `;

      const priceBlock = document.createElement('div');
      priceBlock.style.textAlign = 'right';
      priceBlock.innerHTML = `<div class="l-price">${fmt(listing.price)} ${icon('gold')}</div>`;

      const cancelButton = document.createElement('button');
      cancelButton.className = 'btn small ghost';
      cancelButton.textContent = 'İptal Et';
      cancelButton.addEventListener('click', () => {
        const result = this.market.cancelListing(listing.id);
        if (!result.ok) {
          this.game.ui.toast(result.message, 'bad');
          return;
        }
        this.game.hud.refresh();
        this.game.inventoryUI.render();
        this.render();
      });

      row.append(tile, info, priceBlock, cancelButton);
      this.myListingsEl.appendChild(row);
    }
    this.myListingsEl.appendChild(this.renderSaleHistory());
  }

  renderSaleHistory() {
    const stats = saleStats(this.market?.saleLog);
    const section = document.createElement('section');
    section.className = 'sale-history';
    const rows = stats.last.map((row) => `
        <div class="sale-row">
          <span class="sale-item r-${row.rarity}">${row.name}</span>
          <span class="sale-buyer">${row.buyer}</span>
          <span class="sale-price">${fmt(row.price)} ${icon('gold')}</span>
          <span class="sale-time">${saleTime(row.at)}</span>
        </div>`).join('');
    section.innerHTML = `
      <div class="sale-head"><h3>Satış Geçmişi</h3><span class="micro-hint">son 20 satış · vergi sonrası net</span></div>
      ${stats.count ? `
        <div class="sale-stats">
          <span><b>${stats.count}</b> satış</span>
          <span>Ort. <b>${fmt(stats.avg)}</b></span>
          <span>Medyan <b>${fmt(stats.median)}</b></span>
          <span>Net <b>${fmt(stats.net)}</b> · vergi ${fmt(stats.taxTotal)}</span>
        </div>
        <div class="sale-list">${rows}</div>`
        : '<p class="micro-hint">Henüz satış yok. İlan verdiğin eşya bot alıcı bulduğunda burada listelenir.</p>'}
    `;
    return section;
  }
}
