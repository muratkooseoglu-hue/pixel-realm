import { INVENTORY_SIZE, RARITIES, SLOT_LABELS } from '../config.js';
import { CLASSES, CLASS_LIST } from '../data/classes.js';
import { gmSlotKey, loadSnapshot, snapshotSummary } from '../systems/save.js';
import { ITEM_BASES, generateItem, itemIconName } from '../data/items.js';
import { recalcStats } from '../core/player.js';
import { SCENES } from '../world/scenes.js';
import { PORTALS } from '../world/world.js';
import { markBossDead } from '../systems/progress.js';
import { ensureSkills } from '../systems/skills.js';
import { ROOT_NODE_ID, TREE_NODES } from '../data/passive-tree.js';
import { activesFor } from '../data/actives.js';
import { unlockWaystone } from '../systems/travel.js';
import { fmt, clamp } from '../utils.js';
import { focusPanel, registerPanel, blurPanel } from './panels.js';
import { icon } from './icons.js';

/**
 * GM (yönetici) paneli.
 *
 * Yalnızca GM hesabıyla giriş yapıldığında görünür. Her eşyayı istediği
 * nadirlik ve seviyede çantaya/kuşanıma verir; altın, malzeme, seviye, beceri,
 * yol taşı, geçit, ışınlanma ve ölümsüzlük gibi test kısayollarını sunar.
 */
export class GmUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('gm-panel');
    this.listEl = document.getElementById('gm-item-list');
    this.searchEl = document.getElementById('gm-search');
    this.slotEl = document.getElementById('gm-slot');
    this.rarityEl = document.getElementById('gm-rarity');
    this.levelEl = document.getElementById('gm-level');
    this.itemsTab = document.getElementById('gm-items');
    this.cheatsTab = document.getElementById('gm-cheats');
    this.cheatsEl = document.getElementById('gm-cheats-body');
    this.charactersTab = document.getElementById('gm-characters');
    this.charactersEl = document.getElementById('gm-characters-body');
    this.sceneEl = document.getElementById('gm-scene');
    this.tab = 'items';

    this.panel?.querySelectorAll('[data-close="gm-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    this.panel?.querySelectorAll('[data-gtab]').forEach((button) => {
      button.addEventListener('click', () => this.setTab(button.dataset.gtab));
    });

    this.searchEl?.addEventListener('input', () => this.renderItems());
    this.slotEl?.addEventListener('change', () => this.renderItems());
    this.listEl?.addEventListener('click', (event) => {
      const row = event.target.closest('.gm-item');
      if (!row) return;
      const give = event.target.closest('[data-give]');
      const equip = event.target.closest('[data-equip]');
      if (!give && !equip) return;
      this.grant(row.dataset.base, !!equip);
    });

    this.cheatsEl?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-cheat]');
      if (!button) return;
      this.runCheat(button.dataset.cheat);
    });
    this.cheatsEl?.addEventListener('change', (event) => {
      const toggle = event.target.closest('[data-toggle]');
      if (!toggle) return;
      this.setToggle(toggle.dataset.toggle, toggle.checked);
    });
    this.charactersEl?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-character]');
      if (!button) return;
      this.switchCharacter(button.dataset.character);
    });

    registerPanel('gm', () => this.close());
  }

  isOpen() {
    return !!this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    const player = this.game.player;
    if (!player?.gm) {
      this.game.ui?.toast('GM paneli yalnızca GM hesabında açılır.', 'warn');
      return;
    }
    focusPanel('gm');
    this.panel.classList.remove('hidden');
    this.renderItems();
    this.renderCheats();
    this.renderCharacters();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('gm');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  setTab(tab) {
    this.tab = tab === 'cheats' || tab === 'characters' ? tab : 'items';
    this.panel?.querySelectorAll('[data-gtab]').forEach((button) => {
      button.classList.toggle('active', button.dataset.gtab === this.tab);
    });
    this.itemsTab?.classList.toggle('hidden', this.tab !== 'items');
    this.cheatsTab?.classList.toggle('hidden', this.tab !== 'cheats');
    this.charactersTab?.classList.toggle('hidden', this.tab !== 'characters');
    if (this.tab === 'cheats') this.renderCheats();
    if (this.tab === 'characters') this.renderCharacters();
  }

  switchCharacter(slot) {
    const result = this.game.switchCharacter(slot);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.ui.toast(`${result.player.name} karakterine geçildi.`, 'good');
    this.game.chat?.system(`[GM] ${result.player.name} karakteri yüklendi.`);
  }

  renderCharacters() {
    if (!this.charactersEl) return;
    const activeSlot = this.game.characterSlot || 'main';
    const main = loadSnapshot();
    const rows = [];
    const row = (slot, label, summary, cls) => {
      const clsDef = cls ? CLASSES[cls] : null;
      const info = summary
        ? `${summary.name} · ${CLASSES[summary.cls]?.name || summary.cls} · Sv ${summary.level}`
        : (clsDef ? `${clsDef.name} · henüz oluşturulmadı` : 'Kayıt yok');
      const action = slot === activeSlot
        ? '<span class="gm-tag">Açık</span>'
        : `<button class="gm-btn primary" data-character="${slot}" type="button">${summary ? 'Geç' : 'Oluştur'}</button>`;
      rows.push(`
        <div class="gm-item gm-character${slot === activeSlot ? ' active' : ''}">
          <span class="gm-item-icon">${clsDef ? clsDef.icon : '⭐'}</span>
          <div class="gm-item-main">
            <b>${label}</b>
            <span>${info}</span>
          </div>
          ${action}
        </div>
      `);
    };

    row('main', 'Ana karakter', main, main?.cls);
    for (const cls of CLASS_LIST) {
      row(cls, `${CLASSES[cls].name} test karakteri`, snapshotSummary(gmSlotKey(cls)), cls);
    }

    this.charactersEl.innerHTML = `
      <div class="gm-block">
        <h3>Karakterler</h3>
        <p class="micro-hint">Her sınıf için ayrı test yuvası vardır. Geçmeden önce açık karakter kendi yuvasına kaydedilir; ana karakterin kaydı bozulmaz.</p>
        <div class="gm-item-list gm-character-list">${rows.join('')}</div>
      </div>
      <p class="micro-hint">Test karakterleri 60. seviyede, tüm aktif yetenekleri açık ve 5'li çubuğa kuşanmış olarak başlar.</p>
    `;
  }

  currentOptions() {
    const level = clamp(Math.round(Number(this.levelEl?.value) || 60), 1, 60);
    const rarity = RARITIES[this.rarityEl?.value] ? this.rarityEl.value : 'legendary';
    return { level, rarity };
  }

  grant(baseId, equip) {
    const player = this.game.player;
    if (!player) return;
    const { level, rarity } = this.currentOptions();
    const item = generateItem({ level, rarity, baseId });
    if (!item) {
      this.game.ui.toast('Eşya üretilemedi.', 'bad');
      return;
    }
    if (equip) {
      player.equipment[item.slot] = item;
      recalcStats(player);
      player.hp = player.stats.maxHp;
      player.mana = player.stats.maxMana;
      this.game.ui.toast(`${item.name} kuşanıldı (Sv ${item.level}, ${RARITIES[rarity].label}).`, 'legendary');
      this.game.hud.refresh();
      this.game.inventoryUI.render();
      this.game.statsUI?.refresh?.();
      this.game.save();
      return;
    }
    if (player.inventory.length >= INVENTORY_SIZE) {
      this.game.ui.toast('Çanta dolu. Önce biraz yer aç.', 'bad');
      return;
    }
    player.inventory.push(item);
    this.game.ui.toast(`${item.name} çantaya eklendi (Sv ${item.level}, ${RARITIES[rarity].label}).`, 'good');
    this.game.inventoryUI.render();
    this.game.save();
  }

  renderItems() {
    if (!this.listEl) return;
    const query = (this.searchEl?.value || '').toLocaleLowerCase('tr').trim();
    const slot = this.slotEl?.value || 'all';
    const bases = ITEM_BASES.filter((base) => {
      if (slot !== 'all' && base.slot !== slot) return false;
      if (!query) return true;
      const name = base.name.toLocaleLowerCase('tr');
      return name.includes(query) || base.id.includes(query);
    });
    if (!bases.length) {
      this.listEl.innerHTML = '<p class="micro-hint">Eşleşen eşya yok.</p>';
      return;
    }
    this.listEl.innerHTML = bases.map((base) => `
      <div class="gm-item" data-base="${base.id}">
        <span class="gm-item-icon">${icon(itemIconName(base), 'tile-svg')}</span>
        <div class="gm-item-main">
          <b>${base.name}</b>
          <span>${SLOT_LABELS[base.slot] || base.slot} · T${base.tier + 1} · Sv ${base.minLevel}+</span>
        </div>
        <button class="gm-btn" data-give type="button">Çantaya</button>
        <button class="gm-btn primary" data-equip type="button">Kuşan</button>
      </div>
    `).join('');
  }

  renderCheats() {
    const player = this.game.player;
    if (!this.cheatsEl || !player) return;
    const sceneOptions = Object.values(SCENES)
      .map((scene) => `<option value="${scene.id}">${scene.name}</option>`)
      .join('');
    this.cheatsEl.innerHTML = `
      <div class="gm-block">
        <h3>Kaynaklar</h3>
        <div class="gm-actions">
          <button class="gm-btn" data-cheat="gold" type="button">+1.000.000 altın</button>
          <button class="gm-btn" data-cheat="potions" type="button">99 iksir</button>
          <button class="gm-btn" data-cheat="materials" type="button">999 malzeme</button>
          <button class="gm-btn" data-cheat="level60" type="button">Seviye 60</button>
          <button class="gm-btn" data-cheat="heal" type="button">Can ve manayı doldur</button>
          <button class="gm-btn" data-cheat="skills" type="button">Becerileri fulle</button>
        </div>
      </div>
      <div class="gm-block">
        <h3>Dünya</h3>
        <div class="gm-actions">
          <button class="gm-btn primary" data-cheat="worldboss" type="button">Dünya bossunu çağır (15 dk)</button>
          <button class="gm-btn" data-cheat="waystones" type="button">Tüm yol taşlarını aç</button>
          <button class="gm-btn" data-cheat="gates" type="button">Tüm geçitleri aç</button>
          <button class="gm-btn" data-cheat="killall" type="button">Bu haritadaki rakipleri öldür</button>
          <button class="gm-btn" data-cheat="save" type="button">Şimdi kaydet</button>
        </div>
        <div class="gm-teleport">
          <select id="gm-scene" class="gm-select">${sceneOptions}</select>
          <button class="gm-btn primary" data-cheat="teleport" type="button">Işınlan</button>
        </div>
      </div>
      <div class="gm-block">
        <h3>Modlar</h3>
        <div class="gm-toggles">
          <label><input type="checkbox" data-toggle="god" ${player.gmGod ? 'checked' : ''}/> Ölümsüzlük</label>
          <label><input type="checkbox" data-toggle="oneshot" ${player.gmOneShot ? 'checked' : ''}/> Tek vuruşta öldür</label>
          <label><input type="checkbox" data-toggle="fast" ${player.gmFast ? 'checked' : ''}/> Süper hareket hızı</label>
        </div>
      </div>
      <p class="micro-hint">Değişiklikler anında kaydedilir. Modlar yeniden yüklemede kapanır.</p>
    `;
    this.sceneEl = document.getElementById('gm-scene');
    if (this.sceneEl) this.sceneEl.value = this.game.sceneId;
  }

  setToggle(key, value) {
    const player = this.game.player;
    if (!player) return;
    if (key === 'god') {
      player.gmGod = value;
      this.game.ui.toast(value ? 'Ölümsüzlük açıldı.' : 'Ölümsüzlük kapandı.', 'good');
    } else if (key === 'oneshot') {
      player.gmOneShot = value;
      this.game.ui.toast(value ? 'Tek vuruş modu açıldı.' : 'Tek vuruş modu kapandı.', 'good');
    } else if (key === 'fast') {
      player.gmFast = value;
      this.game.ui.toast(value ? 'Süper hız açıldı.' : 'Süper hız kapandı.', 'good');
    }
  }

  runCheat(id) {
    const game = this.game;
    const player = game.player;
    if (!player) return;
    switch (id) {
      case 'gold':
        player.gold += 1000000;
        game.ui.toast(`Altın: ${fmt(player.gold)}.`, 'legendary');
        break;
      case 'potions':
        player.potions = Math.max(player.potions, 99);
        game.ui.toast('İksir: 99.', 'good');
        break;
      case 'materials':
        player.materials.forge = Math.max(player.materials.forge || 0, 999);
        player.materials.essence = Math.max(player.materials.essence || 0, 999);
        player.materials.evo = Math.max(player.materials.evo || 0, 999);
        game.ui.toast('Malzemeler 999 yapıldı.', 'good');
        break;
      case 'level60':
        player.level = 60;
        player.xp = 0;
        recalcStats(player);
        player.hp = player.stats.maxHp;
        player.mana = player.stats.maxMana;
        game.ui.toast('Seviye 60. Tüm eşya basamakları açık.', 'legendary');
        game.chat?.system('[GM] Seviye 60 yapıldı.');
        break;
      case 'heal':
        player.hp = player.stats.maxHp;
        player.mana = player.stats.maxMana;
        player.status = {};
        game.ui.toast('Can ve mana dolduruldu.', 'good');
        break;
      case 'skills': {
        const state = ensureSkills(player);
        state.tree = { [ROOT_NODE_ID]: 1 };
        for (const node of TREE_NODES) {
          if (node.kind === 'root') continue;
          state.tree[node.id] = node.maxRank;
        }
        for (const def of activesFor(player.cls)) {
          state.active[def.id] = 1;
          state.ranks[def.id] = 5;
        }
        recalcStats(player);
        player.hp = player.stats.maxHp;
        player.mana = player.stats.maxMana;
        game.hud.buildAbilities();
        game.ui.toast('Tüm yetenekler son biçiminde, ağaç dolu (puan aşımı GM).', 'legendary');
        break;
      }
      case 'waystones':
        for (const sceneId of ['forest', 'ruins', 'ash', 'frost', 'sanctum']) {
          unlockWaystone(player, sceneId);
        }
        game.travelUI?.refresh?.();
        game.ui.toast('Tüm yol taşları açıldı (T).', 'good');
        break;
      case 'worldboss': {
        if (game.worldBoss?.summon({ manual: true })) {
          game.ui.toast('Dünya bossu çağrıldı — hasar tablosu sol panelde.', 'legendary');
        } else {
          game.ui.toast('Dünya bossu zaten aktif.', 'warn');
        }
        break;
      }
      case 'gates':
        for (const portal of PORTALS) {
          if (portal.requires?.boss) markBossDead(player, portal.requires.boss, portal.id);
        }
        game.applyGateStates();
        game.ui.toast('Tüm boss geçitleri açıldı.', 'good');
        break;
      case 'killall': {
        const targets = game.monsters.filter((monster) => !monster.dead
          && (!monster.sceneId || monster.sceneId === game.sceneId));
        for (const monster of targets) {
          game.damageMonster(monster, monster.hp + 999999, { source: 'player', crit: true });
        }
        game.ui.toast(`${targets.length} rakip öldürüldü (ganimetler verildi).`, 'legendary');
        break;
      }
      case 'teleport': {
        const target = document.getElementById('gm-scene')?.value;
        if (target && game.goToScene(target)) {
          game.ui.toast(`${SCENES[target]?.name || target} bölgesine ışınlandın.`, 'good');
          this.renderCheats();
        }
        return;
      }
      case 'save':
        game.save();
        game.ui.toast('Oyun kaydedildi.', 'good');
        return;
      default:
        return;
    }
    game.hud.refresh();
    game.inventoryUI.render();
    game.statsUI?.refresh?.();
    game.skillsUI?.refresh?.();
    game.journalUI?.refresh?.();
    game.save();
  }
}
