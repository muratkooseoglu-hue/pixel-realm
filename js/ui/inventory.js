import { INVENTORY_SIZE, SLOT_LABELS, STAT_META } from '../config.js';
import { equipLevelCheck, xpNeeded } from '../data/classes.js';
import { createItemTile } from './item-tile.js';
import { hideTooltip } from './tooltip.js';
import { fmt, fmt1 } from '../utils.js';
import { icon } from './icons.js';
import { masteryXpNeeded, synergyInfo } from '../systems/mastery.js';
import { setProgressRows } from '../systems/sets.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { sellJunk } from '../systems/loot-filter.js';
import {
  BAG_FILTERS, BAG_SORTS, bagComparator, bagViewCount, filterBag,
} from '../systems/bag-view.js';

export class InventoryUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('inventory-panel');
    this.bagGrid = document.getElementById('bag-grid');
    this.bagCount = document.getElementById('bag-count');
    this.statsEl = document.getElementById('char-panel-stats');
    this.equipSlots = {};
    document.querySelectorAll('.equip-slot').forEach((el) => {
      this.equipSlots[el.dataset.slot] = el;
      el.addEventListener('click', () => this.unequip(el.dataset.slot));
    });
    document.querySelectorAll('[data-close="inventory-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    registerPanel('inventory', () => this.close());
    // Görünüm durumu oturumluktur; kayda yazılmaz, çantayı değiştirmez.
    this.bagFilter = 'all';
    this.bagSort = 'power';
    this.initBagTools();
  }

  /** Çanta araçları: filtre, sıralama ve tek tuşla değersizleri sat. */
  initBagTools() {
    const header = this.bagCount?.parentElement;
    if (!header || document.getElementById('btn-sell-junk')) return;
    const button = document.createElement('button');
    button.id = 'btn-sell-junk';
    button.className = 'btn small';
    button.textContent = 'Değersizleri sat';
    button.title = 'Çantadaki sıradan/sıradışı, geliştirilmemiş ve taşsız eşyaları satar (taşlı/efsunlu eşyaya dokunmaz)';
    button.addEventListener('click', () => {
      const result = sellJunk(this.game.player, { game: this.game });
      if (!result.sold) {
        this.game.ui.toast('Satılacak değersiz eşya yok.', 'warn');
        return;
      }
      const keptText = result.kept ? ` · ${result.kept} eşya korundu` : '';
      this.game.ui.toast(`+${fmt(result.gold)} altın · ${result.sold} eşya satıldı${keptText}`, 'good');
      this.render();
      this.game.hud.refresh();
      this.game.save?.();
    });
    header.appendChild(button);

    const sortButton = document.createElement('button');
    sortButton.id = 'btn-sort-bag';
    sortButton.className = 'btn small';
    sortButton.title = 'Her tıklamada sıradaki kipe geçer: güç → değer → nadirlik';
    sortButton.addEventListener('click', () => {
      const player = this.game.player;
      if (!player) return;
      const mode = BAG_SORTS.find((entry) => entry.id === this.bagSort) || BAG_SORTS[0];
      player.inventory.sort(bagComparator(mode.id));
      // Sıradaki tıklama bir sonraki kipe geçer; ilk tıklama "Güç"tür.
      this.bagSort = BAG_SORTS[(BAG_SORTS.indexOf(mode) + 1) % BAG_SORTS.length].id;
      this.syncBagTools();
      this.render();
      this.game.ui.toast(`Çanta ${mode.label.toLowerCase()} sıralandı.`, 'good');
      this.game.save?.();
    });
    header.appendChild(sortButton);
    this.sortButton = sortButton;
    this.buildBagFilters(header);
    this.syncBagTools();
  }

  /** Tür filtreleri: çantayı silah/zırh/takı/diğer olarak daraltır. */
  buildBagFilters(header) {
    if (!header || document.getElementById('bag-filters')) return;
    const row = document.createElement('div');
    row.id = 'bag-filters';
    row.className = 'bag-filters';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Çanta filtresi');
    for (const filter of BAG_FILTERS) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'bag-chip';
      chip.dataset.filter = filter.id;
      chip.textContent = filter.label;
      chip.title = filter.id === 'all' ? 'Bütün eşyaları göster' : `${filter.label} eşyalarını göster`;
      chip.addEventListener('click', () => {
        this.bagFilter = filter.id;
        this.syncBagTools();
        this.render();
      });
      row.appendChild(chip);
    }
    header.insertAdjacentElement('afterend', row);
    this.filterRow = row;
  }

  /** Filtre yongalarının ve sıralama düğmesinin görünümünü duruma eşitler. */
  syncBagTools() {
    if (this.filterRow) {
      for (const chip of this.filterRow.querySelectorAll('.bag-chip')) {
        const active = chip.dataset.filter === this.bagFilter;
        chip.classList.toggle('active', active);
        chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
    if (this.sortButton) {
      const mode = BAG_SORTS.find((entry) => entry.id === this.bagSort) || BAG_SORTS[0];
      this.sortButton.textContent = `${mode.label} sırala`;
    }
  }

  isOpen() {
    return !this.panel.classList.contains('hidden');
  }

  open() {
    focusPanel('inventory');
    this.panel.classList.remove('hidden');
    this.render();
  }

  close() {
    this.panel.classList.add('hidden');
    hideTooltip();
    blurPanel('inventory');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  render() {
    const player = this.game.player;
    if (!player) return;
    this.renderEquipment(player);
    this.renderBag(player);
    this.renderStats(player);
  }

  renderEquipment(player) {
    for (const [slot, el] of Object.entries(this.equipSlots)) {
      const content = el.querySelector('.slot-content');
      content.innerHTML = '';
      const item = player.equipment[slot];
      el.classList.toggle('filled', !!item);
      el.title = item ? `${item.name} — çıkarmak için tıkla` : `${SLOT_LABELS[slot]} boş`;
      if (item) {
        content.appendChild(createItemTile(this.game, item, {
          equipped: true,
          onClick: () => this.unequip(slot),
        }));
      }
    }
  }

  renderBag(player) {
    this.bagGrid.innerHTML = '';
    const items = filterBag(player.inventory, this.bagFilter);
    const count = bagViewCount(player.inventory, this.bagFilter);
    if (this.bagCount) {
      this.bagCount.textContent = count.filtered
        ? `${count.shown} / ${count.total} gösteriliyor · ${INVENTORY_SIZE} yuva`
        : `${count.total} / ${INVENTORY_SIZE}`;
    }
    for (let i = 0; i < INVENTORY_SIZE; i += 1) {
      const item = items[i];
      if (item) {
        // Seviye kilidi karosunda görünür; tıklama yine denenir ve oyun
        // kuşanmayı kendi kuralıyla reddeder (tek kaynak `equipLevelCheck`).
        const lock = equipLevelCheck(player, item);
        this.bagGrid.appendChild(createItemTile(this.game, item, {
          locked: lock.ok ? '' : lock.reason,
          onClick: (clicked) => this.equip(clicked),
        }));
      } else {
        this.bagGrid.appendChild(createItemTile(this.game, null));
      }
    }
  }

  renderStats(player) {
    const stats = player.stats;
    const synergy = synergyInfo(player);
    const mastery = player.progress?.mastery || { level: 1, xp: 0 };
    const masteryNeed = masteryXpNeeded(mastery.level || 1);
    const setText = synergy.active.length
      ? synergy.active.map((set) => `${set.name} (${set.count})`).join(' · ')
      : 'Takım bonusu yok';
    const rows = [
      ['Sınıf', `${player.name} · ${player.level}. seviye`],
      ['Can', `${Math.ceil(player.hp)} / ${stats.maxHp}`],
      ['Mana', `${Math.floor(player.mana)} / ${stats.maxMana}`],
      ['Saldırı Gücü', fmt1(stats.attack)],
      ['Zırh', fmt1(stats.armor)],
      ['Kritik Vuruş', `%${fmt1(stats.crit)}`],
      ['Saldırı Hızı', stats.speed > 0 ? `+%${fmt1(stats.speed)}` : '—'],
      ['Saldırı Aralığı', `${fmt1(stats.attackInterval)} sn`],
      ['Menzil', `${Math.round(stats.range)} birim`],
      ['Hareket Hızı', `${fmt1(stats.moveSpeed)} birim/sn`],
      ['Mana Yenilenmesi', `${fmt1(stats.manaRegen)} /sn`],
      ['Can Emme', `%${fmt1(player.effects?.lifesteal || 0)}`],
      ['Diken Zırhı', `%${fmt1(player.effects?.thorns || 0)}`],
      ['Şifa Gücü', `%${fmt1(player.effects?.healPower || 0)}`],
      ['Sonraki Seviye', `${Math.floor(player.xp)} / ${xpNeeded(player.level)} XP`],
      ['Ustalık', `Sv ${mastery.level} · ${Math.floor(mastery.xp)} / ${masteryNeed} ustalık XP`],
      ['Takım Sinerjisi', setText],
      ['Sinerji Bonusu', `hasar +%${fmt1(synergy.bonuses.damage * 100)} · zırh +%${fmt1(synergy.bonuses.armor * 100)} · can +%${fmt1(synergy.bonuses.hp * 100)}`],
      ['Altın', `${fmt(player.gold)} ${icon('gold')}`],
      ['Malzeme', `${icon('anvil')} ${player.materials.forge} · ${icon('sparkle')} ${player.materials.essence} · ${icon('mastery')} ${player.materials.evo} · 🧿 ${player.materials.ward || 0} · 🖋 ${player.materials.ink || 0} · 🔐 ${player.materials.lock || 0}`],
      ['Açık Yol Taşı', `${(player.progress?.waystones || []).length}`],
      ['Öldürme', `${player.kills}`],
    ];
    // Takım paneli: kuşanılan takımlar, aktif eşikler ve sonraki eşiğe kalan.
    const sets = setProgressRows(player);
    const setPanel = `<div class="set-panel">
      <div class="set-panel-head">Zırh Takımları</div>
      ${sets.length ? sets.map((row) => `
        <div class="set-row">
          <div class="set-row-head"><span>${row.name}</span><b>${row.count}/${row.parts}</b></div>
          ${row.active.map((text) => `<div class="set-bonus on">✔ ${text}</div>`).join('')}
          ${row.next
            ? `<div class="set-bonus off">${row.next.missing} parça daha → ${row.next.text}</div>`
            : '<div class="set-bonus full">Bütün eşikler açık</div>'}
        </div>`).join('')
        : '<div class="set-bonus off">Kuşanılmış zırh takımı yok — 2/4/5 parça eşikleri.</div>'}
    </div>`;

    this.statsEl.innerHTML = rows.map(([key, value]) => `
      <div class="stat-row"><span class="k">${key}</span><span class="v">${value}</span></div>
    `).join('') + setPanel;
  }

  equip(item) {
    const result = this.game.equipItem(item);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'bad');
      return;
    }
    this.game.noteEvent?.('equips');
    this.render();
    this.game.hud.refresh();
  }

  unequip(slot) {
    const result = this.game.unequip(slot);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'bad');
      return;
    }
    this.render();
    this.game.hud.refresh();
  }
}
