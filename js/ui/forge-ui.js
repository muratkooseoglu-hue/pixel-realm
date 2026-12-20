import { MAX_UPGRADE, STAT_META } from '../config.js';
import {
  computeItemValue, enchantBonuses, enchantList, enchantTierOdds, getItemStats, itemEffectsList,
  itemStatsList, itemTitle, EFFECT_META, ENCHANT_MAX,
} from '../data/items.js';
import { MATERIALS, materialCount } from '../data/materials.js';
import { enchantSynergyInfo } from '../systems/enchant-synergy.js';
import {
  attemptEnchant, attemptEvolve, attemptReroll, attemptUpgrade, buyForgeStone, FUSE_COST,
  fuseGems, insertGem, meltEquipment, meltJunk, removeGemAt, toggleEnchantLock,
  enchantCost, evolveCost, rerollCost, upgradeCost,
} from '../systems/forge.js';
import {
  GEM_TYPES, gemLabel, gemStatText, gemStashList, meltYield, socketedCount, tierStyle,
  unsocketCost,
} from '../systems/gems.js';
import { createItemTile } from './item-tile.js';
import { ForgeAnim } from './forge-anim.js';
import { confirmAction } from './dialog.js';
import { hideTooltip } from './tooltip.js';
import { fmt, fmt1 } from '../utils.js';
import { icon } from './icons.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';

export class ForgeUI {
  constructor(game) {
    this.game = game;
    this.modal = document.getElementById('forge-modal');
    this.grid = document.getElementById('forge-items');
    this.materialsEl = document.getElementById('forge-materials');
    this.selectedEl = document.getElementById('forge-selected');
    this.statsEl = document.getElementById('forge-stats');
    this.socketsEl = document.getElementById('forge-sockets');
    this.enchantsEl = document.getElementById('forge-enchants');
    this.gemsEl = document.getElementById('forge-gems');
    this.hintEl = document.getElementById('forge-hint');
    this.upgradeBtn = document.getElementById('btn-upgrade');
    this.enchantBtn = document.getElementById('btn-enchant');
    this.rerollBtn = document.getElementById('btn-reroll');
    this.evolveBtn = document.getElementById('btn-evolve');
    this.meltBtn = document.getElementById('btn-melt');
    this.buyBtn = document.getElementById('btn-buy-forge');
    this.meltJunkBtn = document.getElementById('btn-melt-junk');
    this.safeEl = document.getElementById('forge-safe');
    this.wardEl = document.getElementById('forge-ward');
    this.safeWrap = document.getElementById('forge-safe-wrap');
    this.wardWrap = document.getElementById('forge-ward-wrap');
    this.tabsEl = document.getElementById('forge-tabs');
    this.tabInfo = document.getElementById('forge-tab-info');
    this.selectedId = null;
    this.tab = 'upgrade';
    this.anim = new ForgeAnim(game);

    this.tabsEl?.addEventListener('click', (event) => {
      const button = event.target.closest?.('[data-forge-tab]');
      if (!button) return;
      this.tab = button.dataset.forgeTab;
      this.render();
    });

    this.upgradeBtn.addEventListener('click', async () => {
      if (this.anim.busy) return;
      const item = this.findItem();
      if (!item) return;
      const safe = !!this.safeEl?.checked;
      const ward = !safe && materialCount(this.game.player, 'ward') > 0
        && this.wardEl?.checked !== false;
      if (!safe && !ward && this.equippedIds().has(item.id)) {
        const ok = await confirmAction({
          title: 'Riskli basım',
          message: `${itemTitle(item)} kuşanılmış durumda.`,
          detail: 'Başarısız basımda eşya KIRILIP yok olacak. Devam edilsin mi?',
          confirmLabel: 'Yine de bas',
          tone: 'warn',
        });
        if (!ok) return;
        if (this.findItem() !== item) return;
      }
      this.anim.play({
        item,
        safe,
        action: () => attemptUpgrade(this.game, item, { safe, ward }),
        onDone: () => this.render(),
      });
    });
    this.safeEl?.addEventListener('change', () => this.render());
    this.wardEl?.addEventListener('change', () => this.render());
    this.meltJunkBtn?.addEventListener('click', () => {
      const result = meltJunk(this.game);
      if (!result.ok) this.game.ui.toast(result.message, 'warn');
      this.render();
    });
    this.enchantBtn.addEventListener('click', () => {
      const item = this.findItem();
      if (!item) return;
      attemptEnchant(this.game, item);
      this.render();
    });
    this.rerollBtn?.addEventListener('click', async () => {
      const item = this.findItem();
      if (!item) return;
      const list = enchantList(item);
      if (!list.length) {
        this.game.ui.toast('Önce Efsun Tozu ile bir efsun ekle.', 'warn');
        return;
      }
      const locked = list.filter((entry) => entry.locked).length;
      const cost = rerollCost(item, locked);
      const ok = await confirmAction({
        title: 'Yeniden efsunla',
        message: locked
          ? `${locked} kilitli efsun korunacak, diğerleri yeniden çekilecek.`
          : 'Tüm efsunlar yeniden çekilecek; iyi bir efsunu kaybedebilirsin.',
        detail: `${cost.gold} altın · 1 Efsun Mürekkebi${cost.lock ? ` · ${cost.lock} Kilit Mührü` : ''}`,
        confirmLabel: 'Efsunla',
        tone: 'warn',
      });
      if (!ok) return;
      if (this.findItem() !== item) return;
      attemptReroll(this.game, item);
      this.render();
    });
    this.enchantsEl?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-lock]');
      if (!button) return;
      const item = this.findItem();
      if (!item) return;
      toggleEnchantLock(this.game, item, button.dataset.lock);
      this.render();
    });
    this.evolveBtn.addEventListener('click', () => {
      const item = this.findItem();
      if (!item) return;
      attemptEvolve(this.game, item);
      this.render();
    });
    this.meltBtn?.addEventListener('click', async () => {
      if (this.anim.busy) return;
      const item = this.findItem();
      if (!item) return;
      const amount = meltYield(item);
      const gems = socketedCount(item);
      const ok = await confirmAction({
        title: 'Eşyayı erit',
        message: `${itemTitle(item)} kalıcı olarak yok olacak.`,
        detail: `+${amount} Ergitme Özü${gems ? ` · ${gems} taş keseye döner` : ''}`,
        confirmLabel: 'Erit',
        tone: 'danger',
      });
      if (!ok) return;
      if (this.findItem() !== item) return;
      const result = meltEquipment(this.game, item);
      if (result.ok) this.selectedId = null;
      this.render();
    });
    this.buyBtn.addEventListener('click', () => {
      buyForgeStone(this.game);
      this.render();
    });

    // Taş yuvaları ve kese: olay delegasyonu tek yerde.
    this.socketsEl?.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-unsocket]');
      if (!button) return;
      const item = this.findItem();
      if (!item) return;
      const index = Number(button.dataset.unsocket);
      const gem = (item.sockets || [])[index];
      if (!gem) return;
      const cost = unsocketCost(this.game.player, item, gem);
      const ok = await confirmAction({
        title: 'Taşı sök',
        message: `${gemLabel(gem.type, gem.tier)} yuvadan çıkarılacak ve parçalanacak.`,
        detail: `Bedel: ${fmt(cost)} altın. Sökülen taş keseye dönmez.`,
        confirmLabel: `Sök (−${fmt(cost)})`,
        tone: 'danger',
      });
      if (!ok) return;
      if (this.findItem() !== item) return;
      removeGemAt(this.game, item, index);
      this.render();
    });
    this.gemsEl?.addEventListener('click', (event) => {
      const fuse = event.target.closest('[data-fuse]');
      if (fuse) {
        fuseGems(this.game, fuse.dataset.fuse, Number(fuse.dataset.tier));
        this.render();
        return;
      }
      const chip = event.target.closest('[data-gem]');
      if (!chip) return;
      const item = this.findItem();
      if (!item) {
        this.game.ui.toast('Taşı takmak için önce bir eşya seç.', 'warn');
        return;
      }
      insertGem(this.game, item, chip.dataset.gem, Number(chip.dataset.tier));
      this.render();
    });

    document.querySelectorAll('[data-close="forge-modal"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    registerPanel('forge', () => this.close());
  }

  isOpen() {
    return !this.modal.classList.contains('hidden');
  }

  open() {
    if (!this.game.player) return;
    focusPanel('forge');
    this.modal.classList.remove('hidden');
    this.render();
  }

  close() {
    this.anim?.cancel();
    this.modal.classList.add('hidden');
    hideTooltip();
    blurPanel('forge');
  }

  refresh() {
    if (this.isOpen()) this.render();
  }

  findItem() {
    const player = this.game.player;
    if (!player || !this.selectedId) return null;
    return player.inventory.find((item) => item.id === this.selectedId)
      || Object.values(player.equipment).find((item) => item && item.id === this.selectedId)
      || null;
  }

  allItems() {
    const player = this.game.player;
    if (!player) return [];
    const equipped = Object.values(player.equipment).filter(Boolean);
    return [...equipped, ...player.inventory];
  }

  equippedIds() {
    return new Set(Object.values(this.game.player.equipment).filter(Boolean).map((item) => item.id));
  }

  render() {
    const player = this.game.player;
    if (!player) return;
    if (this.selectedId && !this.findItem()) this.selectedId = null;
    this.tabsEl?.querySelectorAll('[data-forge-tab]').forEach((button) => {
      button.classList.toggle('active', button.dataset.forgeTab === this.tab);
    });
    if (this.tabInfo) {
      this.tabInfo.textContent = {
        upgrade: '+ Basım: başarısız deneme eşyayı kırar. Güvenli Basım veya Örs Mührü eşyayı korur.',
        enchant: `Efsunlama: en fazla ${ENCHANT_MAX} efsun. Kademe T1–T10; T10 en yüksek değeri verir. Kilit Mührü iyi efsunu korur.`,
        gems: 'Taş & Yuva: taşları yuvaya tak; sökmek ağır altın ister ve sökülen taş parçalanır.',
        evolve: 'Evrim: +10 eşyayı kalıcı olarak güçlendirir ve slota özel etki kazandırır.',
      }[this.tab] || '';
    }

    this.materialsEl.innerHTML = `
      <span class="mat-chip">${icon('gold')} ${fmt(player.gold)}</span>
      <span class="mat-chip" style="color:#cbd5e1">⛏ ${materialCount(player, 'forge')}</span>
      <span class="mat-chip" style="color:#c084fc">✴ ${materialCount(player, 'essence')}</span>
      <span class="mat-chip" style="color:#fb923c">💎 ${materialCount(player, 'evo')}</span>
      <span class="mat-chip" style="color:#fbbf24" title="Ergitme Özü">🔩 ${materialCount(player, 'melt')}</span>
      <span class="mat-chip" style="color:#7dd3fc" title="Örs Mührü: başarısız basımda eşyayı korur">🧿 ${materialCount(player, 'ward')}</span>
      <span class="mat-chip" style="color:#38bdf8" title="Efsun Mürekkebi: efsunları yeniden çeker">🖋 ${materialCount(player, 'ink')}</span>
      <span class="mat-chip" style="color:#f472b6" title="Kilit Mührü: bir efsunu korur, her yeniden efsunda harcanır">🔐 ${materialCount(player, 'lock')}</span>
    `;

    this.renderGrid();
    this.renderDetail();
    this.renderEnchants(this.findItem());
    this.renderGems();
    this.applyTabVisibility();
  }

  applyTabVisibility() {
    const showUpgrade = this.tab === 'upgrade';
    const showEnchant = this.tab === 'enchant';
    const showEvolve = this.tab === 'evolve';
    const showGems = this.tab === 'gems';
    if (this.upgradeBtn) this.upgradeBtn.hidden = !showUpgrade;
    if (this.meltBtn) this.meltBtn.hidden = !showUpgrade;
    if (this.meltJunkBtn) this.meltJunkBtn.hidden = !showUpgrade;
    if (this.safeWrap) this.safeWrap.hidden = !showUpgrade;
    if (this.wardWrap) this.wardWrap.hidden = !showUpgrade;
    if (this.enchantBtn) this.enchantBtn.hidden = !showEnchant;
    if (this.rerollBtn) this.rerollBtn.hidden = !showEnchant;
    if (this.enchantsEl) this.enchantsEl.hidden = !showEnchant;
    if (this.evolveBtn) this.evolveBtn.hidden = !showEvolve;
    if (this.socketsEl) this.socketsEl.hidden = !showGems;
    if (this.gemsEl) this.gemsEl.hidden = !showGems;
    if (this.buyBtn) this.buyBtn.hidden = !showUpgrade;
  }

  renderGrid() {
    const items = this.allItems();
    const equipped = this.equippedIds();
    this.grid.innerHTML = '';
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.style.gridColumn = '1 / -1';
      empty.textContent = 'Çantanda geliştirilecek eşya yok. Avlanarak eşya topla.';
      this.grid.appendChild(empty);
      return;
    }
    for (const item of items) {
      const tile = createItemTile(this.game, item, {
        selected: item.id === this.selectedId,
        badge: equipped.has(item.id) ? 'E' : null,
        onClick: () => {
          this.selectedId = item.id;
          this.render();
        },
      });
      this.grid.appendChild(tile);
    }
  }

  /** Efsun simgesi: temel statlarda SVG adı, etkilerde emoji gelir. */
  enchantIcon(entry) {
    return entry.iconName ? icon(entry.iconName) : entry.icon;
  }

  renderEnchants(item) {
    const el = this.enchantsEl;
    if (!el) return;
    if (!item) {
      el.innerHTML = '';
      return;
    }
    const list = enchantList(item);
    const highOdds = enchantTierOdds()
      .filter((entry) => entry.tier >= 6)
      .reduce((sum, entry) => sum + entry.pct, 0);
    const head = `<div class="fe-head"><span>Efsunlar</span><span class="fe-cap">${list.length}/${ENCHANT_MAX} · T1–T10</span></div>`;
    if (!list.length) {
      el.innerHTML = `${head}<p class="fe-empty">Efsun yuvası boş. Efsun Tozu ile T1–T10 arası rastgele bir efsun ekle. T6 ve üstü gelme şansı %${fmt1(highOdds)}.</p>`;
      return;
    }
    const rows = list.map((entry) => {
      const segments = Array.from({ length: 10 }, (_, index) => `<i class="${index < entry.tier ? 'on' : ''}"></i>`).join('');
      return `
      <div class="fe-row ${entry.locked ? 'locked' : ''}">
        <span class="fe-tier" style="--tc:${entry.color}">T${entry.tier}</span>
        <span class="fe-main">
          <span class="fe-stat" style="--tc:${entry.color}" title="${entry.desc} · T10 tavanı +${entry.max}${entry.suffix}">
            ${this.enchantIcon(entry)} ${entry.label}
            <em class="fe-max">tavan ${entry.max}${entry.suffix}</em>
          </span>
          <span class="fe-bar" style="--tc:${entry.color}" title="T${entry.tier} / T${10}">${segments}</span>
        </span>
        <span class="fe-value">+${entry.value}${entry.suffix}</span>
        <button type="button" class="fe-lock ${entry.locked ? 'on' : ''}" data-lock="${entry.id}"
          title="${entry.locked ? 'Kilidi aç (mühür geri gelmez)' : `Kilitlemek 1 Kilit Mührü harcar (elinde ${materialCount(this.game.player, 'lock')})`}">
          ${entry.locked ? '🔒 Kilitli' : '🔓 Kilitle'}
        </button>
      </div>`;
    }).join('');
    const bonuses = enchantBonuses(item);
    const totals = [
      ...Object.entries(bonuses.stats).map(([stat, value]) => (
        `${STAT_META[stat]?.label || stat} +${value}${STAT_META[stat]?.suffix || ''}`
      )),
      ...Object.entries(bonuses.effects).map(([key, value]) => (
        `${EFFECT_META[key]?.label || key} +${value}${EFFECT_META[key]?.suffix || ''}`
      )),
    ];
    // Uyum: aynı efsunun kaç parçada biriktiği ve bir sonraki eşik.
    const synergy = enchantSynergyInfo(this.game.player);
    const synergyLine = synergy.active.length
      ? synergy.active
        .map((entry) => `<span class="fe-syn">${entry.label} <b>${entry.tiers}/${entry.maxTiers}</b></span>`)
        .join(' ')
      : '<span class="fe-empty">Aynı efsundan 3 parça: uyum bonusu açılır.</span>';
    const nextLine = synergy.next
      ? `<em class="fe-cap">${synergy.next.label}: ${synergy.next.remaining} efsun daha → +tier</em>`
      : '';
    el.innerHTML = `${head}<div class="fe-list">${rows}</div>
      ${totals.length ? `<div class="fe-total"><span>Efsun katkısı</span><span>${totals.join(' · ')}</span></div>` : ''}
      <div class="fe-total fe-synergy"><span>Uyum</span><span>${synergyLine} ${nextLine}</span></div>
      <p class="fe-note">Yeniden efsunlama yalnızca kilitsiz efsunları değiştirir; kilitli her efsun için 1 Kilit Mührü harcanır. T6 ve üstü şansı %${fmt1(highOdds)}.</p>`;
  }

  renderSockets(item) {
    if (!this.socketsEl) return;
    if (!item) {
      this.socketsEl.innerHTML = '';
      return;
    }
    const sockets = item.sockets || [];
    const filled = socketedCount(item);
    const slots = sockets.map((gem, index) => {
      if (!gem) return '<span class="fs-slot empty" title="Boş yuva — keseden bir taş seç">+</span>';
      const def = GEM_TYPES[gem.type];
      const style = tierStyle(gem.tier);
      return `<button type="button" class="fs-slot filled" data-unsocket="${index}" style="--gc:${style.color}"
        title="${gemLabel(gem.type, gem.tier)} · ${gemStatText(gem.type, gem.tier)} ${def?.desc || ''} — sökmek için tıkla">
        <span class="fs-icon">${def?.icon || '◆'}</span>
        <span class="fs-tier" style="color:${style.color}">${style.label}</span>
      </button>`;
    }).join('');
    this.socketsEl.innerHTML = `
      <div class="fs-head">
        <span>Taş Yuvaları</span>
        <span class="fs-cap">${filled}/${sockets.length} dolu</span>
      </div>
      <div class="fs-row">${slots}</div>
    `;
  }

  renderGems() {
    if (!this.gemsEl) return;
    const player = this.game.player;
    const list = gemStashList(player);
    const melt = materialCount(player, 'melt');
    if (!list.length) {
      this.gemsEl.innerHTML = `
        <div class="fg-head"><span>Taş Kesesi</span><span class="fg-melt">🔩 ${melt}</span></div>
        <p class="micro-hint">Henüz taşın yok. Taşlar avdan düşer; T3 ve T4 çok nadirdir.</p>
      `;
      return;
    }
    const chips = list.map((entry) => {
      const canFuse = entry.tier < 4 && entry.count >= FUSE_COST.count && melt >= FUSE_COST.melt;
      return `<div class="fg-chip-wrap">
        <button type="button" class="fg-chip" data-gem="${entry.type}" data-tier="${entry.tier}"
          style="--gc:${entry.style.color}"
          title="${entry.def.name} ${entry.style.label} · ${gemStatText(entry.type, entry.tier)} ${entry.def.desc}. Eşyaya takmak için tıkla.">
          <span class="fg-icon">${entry.def.icon}</span>
          <span class="fg-name">${entry.def.name}</span>
          <span class="fg-tier">${entry.style.label}</span>
          <span class="fg-count">×${entry.count}</span>
        </button>
        ${canFuse ? `<button type="button" class="fg-fuse" data-fuse="${entry.type}" data-tier="${entry.tier}"
          title="${FUSE_COST.count} taşı birleştir → T${entry.tier + 1} (${FUSE_COST.melt} Ergitme Özü)">↑</button>` : ''}
      </div>`;
    }).join('');
    this.gemsEl.innerHTML = `
      <div class="fg-head"><span>Taş Kesesi</span><span class="fg-melt" title="Ergitme Özü">🔩 ${melt}</span></div>
      <div class="fg-list">${chips}</div>
      <p class="micro-hint">Taşa tıkla: seçili eşyanın ilk boş yuvasına takılır. 3 aynı taş + ${FUSE_COST.melt} öz bir üst kademeyi verir.</p>
    `;
  }

  renderDetail() {
    const player = this.game.player;
    const item = this.findItem();
    this.statsEl.innerHTML = '';
    this.selectedEl.classList.toggle('muted', !item);
    this.renderSockets(item);

    if (!item) {
      this.selectedEl.textContent = 'Bir eşya seç';
      this.statsEl.innerHTML = '<div class="muted" style="font-size:11px">Eşya seçildiğinde geliştirme, efsun, eritme ve taş yuvaları görünür.</div>';
      this.upgradeBtn.disabled = true;
      this.enchantBtn.disabled = true;
      this.evolveBtn.disabled = true;
      if (this.meltBtn) this.meltBtn.disabled = true;
      this.upgradeBtn.innerHTML = '+ Bas';
      this.enchantBtn.innerHTML = 'Efsunla';
      if (this.rerollBtn) {
        this.rerollBtn.disabled = true;
        this.rerollBtn.innerHTML = 'Yeniden Efsunla';
      }
      this.enchantBtn.disabled = true;
      this.evolveBtn.innerHTML = 'Evrimleştir';
      if (this.meltBtn) this.meltBtn.innerHTML = 'Erit';
      this.hintEl.textContent = 'Eşyanı eriterek Ergitme Özü kazanabilirsin; öz taş birleştirmede kullanılır. Taşlar T1-T4 arasında düşer, T4 en güçlüsüdür.';
      return;
    }

    const stats = getItemStats(item);
    const safe = !!this.safeEl?.checked;
    const canUpgrade = !item.evolved && (item.upgrade || 0) < MAX_UPGRADE;
    const enchants = enchantList(item);
    const rows = [
      ['Nadirlik', item.rarity, 'rarity'],
      ['Geliştirme', item.evolved ? `✦ Evrimleşmiş (+${item.upgrade})` : `+${item.upgrade} / 10`, 'upgrade'],
      ['Efsun', `${enchants.length} / ${ENCHANT_MAX}`, 'enchant'],
      ['Değer', `${fmt(computeItemValue(item))} ${icon('gold')}`, 'value'],
    ];
    for (const enchant of enchants) {
      rows.push([
        `${this.enchantIcon(enchant)} ${enchant.label} ${enchant.locked ? '🔒' : ''}`,
        `T${enchant.tier} · +${enchant.value}${enchant.suffix} <em class="fe-cap">(tavan ${enchant.max}${enchant.suffix})</em>`,
        'enchant',
      ]);
    }
    for (const entry of itemStatsList(item)) {
      rows.push([`${icon(STAT_META[entry.stat].icon)} ${entry.label}`, `+${entry.value}${entry.suffix}`, 'stat']);
    }
    for (const effect of itemEffectsList(item)) {
      rows.push([`${effect.icon} ${effect.label}`, `+${effect.value}${effect.suffix}`, 'effect']);
    }
    if (canUpgrade) {
      const preview = getItemStats({ ...item, upgrade: (item.upgrade || 0) + 1 });
      const delta = Object.entries(preview)
        .filter(([key, value]) => value > (stats[key] || 0))
        .slice(0, 2)
        .map(([key, value]) => `${STAT_META[key]?.short || key} +${Math.round((value - (stats[key] || 0)) * 10) / 10}`)
        .join(' · ');
      if (delta) rows.push(['Sonraki kademe', delta, 'upgrade']);
    }

    this.selectedEl.innerHTML = `
      <span class="r-${item.rarity}">${itemTitle(item)}</span>
      <div class="muted" style="font-size:10.5px;font-weight:400;margin-top:2px">Seviye ${item.level} · ${item.slot}</div>
    `;
    this.statsEl.innerHTML = rows.map(([label, value, kind]) => `
      <div class="forge-stat ${kind === 'effect' ? 'effect' : ''}">
        <span class="k">${label}</span>
        <span class="v">${kind === 'rarity' ? item.rarity.toLocaleUpperCase('tr') : value}</span>
      </div>
    `).join('') + (item.effects && Object.keys(item.effects).length
      ? `<div class="micro-hint" style="padding-top:2px">${itemEffectsList(item).map((effect) => effect.desc).join(' ')}</div>`
      : '');

    const up = upgradeCost(item, { safe });
    const en = enchantCost(item);
    const ev = evolveCost(item);
    const riskText = safe
      ? 'kırılmaz'
      : `kırılma %${Math.round(up.breakChance * 100)}`;
    const wardCount = materialCount(player, 'ward');
    const wardActive = !safe && wardCount > 0 && this.wardEl?.checked !== false;
    if (this.wardWrap) {
      this.wardWrap.classList.toggle('unavailable', wardCount <= 0);
      this.wardWrap.title = wardCount > 0
        ? `${wardCount} Örs Mührü var: başarısız basımda biri harcanır, eşya korunur.`
        : 'Örs Mührü yok. Normal yaratıklarda çok seyrek, bosslarda daha sık düşer.';
    }
    if (this.wardEl) this.wardEl.disabled = wardCount <= 0 || safe;
    if (this.safeEl) this.safeEl.checked = safe;
    const upLabel = this.wardEl?.nextElementSibling?.querySelector?.('small');
    if (upLabel) upLabel.textContent = `${wardCount} adet`;
    this.upgradeBtn.disabled = !canUpgrade;
    this.upgradeBtn.innerHTML = canUpgrade
      ? `+ Bas → +${up.next} <small>${up.gold} ${icon('gold')} · ${up.forge} ${icon('anvil')} · Başarı %${Math.round(up.chance * 100)} · ${riskText}${wardActive ? ' · mühür hazır' : ''}</small>`
      : item.evolved
        ? 'Evrimleşmiş eşya (+ basılamaz)'
        : 'Maksimum +10 · Evrimleştir';

    const canEnchant = enchants.length < ENCHANT_MAX;
    this.enchantBtn.disabled = !canEnchant;
    this.enchantBtn.innerHTML = canEnchant
      ? `Efsunla (${enchants.length}/${ENCHANT_MAX}) <small>${en.gold} ${icon('gold')} · 1 ${icon('sparkle')} Efsun Tozu · T1–T10 rastgele efsun</small>`
      : `Efsun sınırı doldu (${ENCHANT_MAX}/${ENCHANT_MAX})`;

    if (this.rerollBtn) {
      const locked = enchants.filter((entry) => entry.locked).length;
      const re = rerollCost(item, locked);
      const hasInk = materialCount(player, 'ink') >= re.ink;
      const hasLock = re.lock === 0 || materialCount(player, 'lock') >= re.lock;
      this.rerollBtn.disabled = !enchants.length || !hasInk || !hasLock || player.gold < re.gold;
      this.rerollBtn.innerHTML = enchants.length
        ? `Yeniden Efsunla <small>${fmt(re.gold)} ${icon('gold')} · ${re.ink} 🖋${re.lock ? ` · ${re.lock} 🔐` : ''}${hasInk && hasLock ? '' : ' · malzeme eksik'}</small>`
        : 'Yeniden Efsunla <small>önce efsun ekle</small>';
    }

    const canEvolve = !item.evolved && (item.upgrade || 0) >= 10;
    this.evolveBtn.disabled = !canEvolve;
    this.evolveBtn.innerHTML = item.evolved
      ? '✦ Evrimleşmiş'
      : canEvolve
        ? `Evrimleştir <small>${ev.gold} ${icon('gold')} · 1 ${icon('mastery')} Evrim Kristali · büyük güç + yeni özellik</small>`
        : `Evrim için +10 gerekli <small>${fmt(ev.gold)} ${icon('gold')} · 1 ${icon('mastery')} · Şu an +${item.upgrade || 0}</small>`;

    if (this.meltBtn) {
      const amount = meltYield(item);
      const gems = socketedCount(item);
      this.meltBtn.disabled = false;
      this.meltBtn.innerHTML = `Erit <small>+${amount} 🔩 ${gems ? `· ${gems} taş geri` : ''}</small>`;
      this.meltBtn.title = `Eşyayı yok edip ${amount} Ergitme Özü kazan.${gems ? ` Üzerindeki ${gems} taş keseye döner.` : ''}`;
    }

    const chanceText = canUpgrade
      ? `+${up.next} için başarı %${Math.round(up.chance * 100)}; başarısızlıkta eşya ${safe ? 'korunur (güvenli basım)' : wardActive ? 'mühürle korunur' : 'kırılır ve yok olur'}.`
      : 'Evrimleşmiş eşyalar geliştirilemez.';
    this.hintEl.textContent = `${chanceText} Malzemen: ⛏ ${materialCount(player, 'forge')} · ✴ ${materialCount(player, 'essence')} · 💎 ${materialCount(player, 'evo')} · 🔩 ${materialCount(player, 'melt')} · 🧿 ${wardCount} · 🖋 ${materialCount(player, 'ink')} · 🔐 ${materialCount(player, 'lock')}.`;
  }
}
