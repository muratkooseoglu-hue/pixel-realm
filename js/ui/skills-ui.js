import {
  MAX_ACTIVE_RANK, RANK_UP_COST, activeRank, activeSkillsFor,
  availableActivePoints, availablePassivePoints, canLearnActive, canSpendTree,
  canUpgradeActive, equipActive, isSkillUnlocked, learnActive, loadoutFor,
  nodeDescription, nodeUnlocked, resetSkillCost, resetSkills, setLoadoutSlot,
  skillBonuses, spendTreePoint, spentActivePoints, spentPassivePoints, swapLoadout, treeRank,
  totalActivePoints, totalPassivePoints, upgradeActive,
} from '../systems/skills.js';
import {
  TREE_BRANCHES, TREE_NODES, effectLine,
} from '../data/passive-tree.js';
import {
  LOADOUT_SIZE, activeName, describeActive, activeDamage, activeValues,
} from '../data/actives.js';
import {
  applyLoadoutPreset, clearLoadoutPreset, presetInfo, saveLoadoutPreset,
} from '../systems/loadout-presets.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { recalcStats } from '../core/player.js';

/**
 * Yetenek paneli (K).
 *
 * Aktif sekmesi her yeteneği tek satırda gösterir: ad, o anki derecenin
 * sayılarıyla açıklama, derece çubukları ve eylem düğmesi. 5. derecede satırın
 * adı ve mekaniği değişir; "evrim" etiketi kullanılmaz.
 *
 * Pasif sekmesi bağlantılı ağacı çizer: düğümler birbirine bağlıdır, bir
 * düğüm açılmadan ardındaki açılamaz.
 */
export class SkillsUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('skills-panel');
    this.body = document.getElementById('skills-body');
    this.pointsEl = document.getElementById('skills-points');
    this.resetButton = document.getElementById('btn-reset-skills');
    this.tab = 'active';
    this.selectedNode = null;
    this.selectedSlot = null;
    document.querySelectorAll('[data-close="skills-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    this.resetButton?.addEventListener('click', () => {
      const result = resetSkills(this.game.player);
      if (!result.ok) {
        this.game.ui.toast(result.message, 'warn');
        return;
      }
      recalcStats(this.game.player);
      this.game.hud.refresh();
      this.game.hud.buildAbilities();
      this.game.inventoryUI.render();
      this.game.ui.toast(`Yetenekler sıfırlandı (-${result.cost} altın).`, 'good');
      this.game.save();
      this.refresh();
    });
    this.body?.addEventListener('click', (event) => {
      const tab = event.target.closest?.('[data-skills-tab]');
      if (tab) {
        this.tab = tab.dataset.skillsTab;
        this.refresh();
        return;
      }
      const learn = event.target.closest?.('[data-learn-active]');
      if (learn) {
        this.learn(learn.dataset.learnActive);
        return;
      }
      const upgrade = event.target.closest?.('[data-upgrade-active]');
      if (upgrade) {
        this.upgrade(upgrade.dataset.upgradeActive);
        return;
      }
      const equip = event.target.closest?.('[data-equip]');
      if (equip) {
        this.equip(equip.dataset.equip);
        return;
      }
      const clear = event.target.closest?.('[data-clear-slot]');
      if (clear) {
        this.clearSlot(Number(clear.dataset.clearSlot));
        return;
      }
      const presetSave = event.target.closest?.('[data-preset-save]');
      if (presetSave) {
        this.savePreset(Number(presetSave.dataset.presetSave));
        return;
      }
      const presetLoad = event.target.closest?.('[data-preset-load]');
      if (presetLoad) {
        this.loadPreset(Number(presetLoad.dataset.presetLoad));
        return;
      }
      const presetClear = event.target.closest?.('[data-preset-clear]');
      if (presetClear) {
        this.clearPreset(Number(presetClear.dataset.presetClear));
        return;
      }
      const slot = event.target.closest?.('[data-slot]');
      if (slot) {
        this.selectSlot(Number(slot.dataset.slot));
        return;
      }
      const spend = event.target.closest?.('[data-spend-node]');
      if (spend) {
        this.spendNode(spend.dataset.spendNode);
        return;
      }
      const node = event.target.closest?.('[data-tree-node]');
      if (node) {
        this.selectedNode = node.dataset.treeNode;
        this.body.querySelectorAll('[data-tree-node]').forEach((entry) => {
          entry.classList.toggle('selected', entry.dataset.treeNode === this.selectedNode);
          entry.setAttribute('aria-pressed', String(entry.dataset.treeNode === this.selectedNode));
        });
        this.renderTreeDetail();
      }
    });
    // Yuvalar arası sürükle-bırak: yetenek çubuğunu kullanıcı sıralar.
    this.body?.addEventListener('dragstart', (event) => {
      const slot = event.target.closest?.('[data-slot]');
      if (!slot) return;
      event.dataTransfer?.setData('text/plain', slot.dataset.slot);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      slot.classList.add('dragging');
    });
    this.body?.addEventListener('dragend', (event) => {
      event.target.closest?.('[data-slot]')?.classList.remove('dragging');
    });
    this.body?.addEventListener('dragover', (event) => {
      const slot = event.target.closest?.('[data-slot]');
      if (!slot) return;
      event.preventDefault();
      slot.classList.add('drop-target');
    });
    this.body?.addEventListener('dragleave', (event) => {
      event.target.closest?.('[data-slot]')?.classList.remove('drop-target');
    });
    this.body?.addEventListener('drop', (event) => {
      const slot = event.target.closest?.('[data-slot]');
      if (!slot) return;
      event.preventDefault();
      slot.classList.remove('drop-target');
      const from = Number(event.dataTransfer?.getData('text/plain'));
      this.moveSlot(from, Number(slot.dataset.slot));
    });
    registerPanel('skills', () => this.close());
  }

  isOpen() {
    return this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.game.player) return;
    focusPanel('skills');
    this.panel?.classList.remove('hidden');
    this.refresh();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('skills');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  learn(id) {
    const player = this.game.player;
    const result = learnActive(player, id);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    const equipped = equipActive(player, id);
    this.game.hud.refresh();
    this.game.hud.buildAbilities();
    this.game.save();
    this.refresh();
    this.game.ui.toast(
      equipped.ok
        ? `${result.def.icon} ${result.def.name} açıldı ve ${equipped.slot + 1}. yuvaya kuşanıldı.`
        : `${result.def.icon} ${result.def.name} açıldı.`,
      'good',
    );
  }

  upgrade(id) {
    const player = this.game.player;
    const result = upgradeActive(player, id);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.hud.refresh();
    this.game.save();
    this.refresh();
    if (result.becameFinal) {
      this.game.ui.toast(`${result.finalName}: yetenek yeni bir biçime büründü.`, 'legendary');
      this.game.chat?.system(`[Yetenek] ${result.def.name} artık ${result.finalName}.`);
    } else {
      const dmg = activeDamage(result.def, result.rank);
      this.game.ui.toast(`${result.def.name} ${result.rank}. dereceye çıktı${dmg ? ` (%${dmg} hasar)` : ''}.`, 'good');
    }
  }

  equip(id) {
    const player = this.game.player;
    // Panelde bir yuva seçiliyse yetenek tam o yuvaya yerleşir.
    const target = this.selectedSlot;
    const result = target != null
      ? setLoadoutSlot(player, target, id)
      : equipActive(player, id);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.selectedSlot = null;
    this.game.hud.buildAbilities();
    this.game.save();
    this.refresh();
    if (!result.already) {
      const slot = result.slot ?? target;
      this.game.ui.toast(`${result.def.name} ${slot + 1}. yuvaya kuşanıldı.`, 'good');
    }
  }

  selectSlot(index) {
    if (!Number.isFinite(index)) return;
    this.selectedSlot = this.selectedSlot === index ? null : index;
    this.refresh();
  }

  moveSlot(from, to) {
    const player = this.game.player;
    if (!Number.isFinite(from) || !Number.isFinite(to) || from === to) return;
    const result = swapLoadout(player, from, to);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.hud.buildAbilities();
    this.game.save();
    this.refresh();
    this.game.ui.toast(`Yuvalar yer değiştirdi: ${from + 1} ⇄ ${to + 1}.`, 'good');
  }

  clearSlot(slot) {
    const player = this.game.player;
    const result = setLoadoutSlot(player, slot, null);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.hud.buildAbilities();
    this.game.save();
    this.refresh();
    this.game.ui.toast(`${slot + 1}. yuva boşaltıldı.`, 'warn');
  }

  refreshHint() {
    if (this.selectedSlot == null) return 'Kuşanılacak yuvayı seçmek için bir yuvaya tıkla.';
    return `${this.selectedSlot + 1}. yuva seçili: aşağıdan bir yeteneğin “Kuşan” düğmesine bas.`;
  }

  spendNode(id) {
    const player = this.game.player;
    this.selectedNode = id;
    const result = spendTreePoint(player, id);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      this.refresh();
      return;
    }
    recalcStats(player);
    this.game.hud.refresh();
    this.game.inventoryUI.render();
    this.game.save();
    this.refresh();
    this.game.ui.toast(`${result.node.name} ${result.rank}/${result.node.maxRank} · ${effectLine(result.node, result.rank)}.`, 'good');
  }

  savePreset(index) {
    const result = saveLoadoutPreset(this.game.player, index);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.save();
    this.refresh();
    this.game.ui.toast(`Set ${index + 1} kaydedildi · ${result.count} yetenek.`, 'good');
  }

  loadPreset(index) {
    const result = applyLoadoutPreset(this.game.player, index);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.hud.buildAbilities();
    this.game.save();
    this.refresh();
    const dropped = result.dropped ? ` · ${result.dropped} yetenek artık açık değil` : '';
    this.game.ui.toast(`Set ${index + 1} yüklendi · ${result.restored} yetenek${dropped}.`, 'good');
  }

  clearPreset(index) {
    const result = clearLoadoutPreset(this.game.player, index);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.save();
    this.refresh();
    this.game.ui.toast(`Set ${index + 1} silindi.`, 'warn');
  }

  renderLoadout(player) {
    const slots = loadoutFor(player);
    const defs = activeSkillsFor(player);
    const presets = presetInfo(player);
    return `
      <div class="loadout">
        <div class="loadout-head">
          <span class="loadout-title">Yetenek Çubuğu</span>
          <span class="micro-hint">1–${LOADOUT_SIZE} tuşları · sürükle-bırak ile sırala</span>
        </div>
        <div class="loadout-slots">
          ${slots.map((id, index) => {
            const def = defs.find((entry) => entry.id === id);
            const target = this.selectedSlot === index ? ' target' : '';
            if (!def) {
              return `
                <button type="button" class="loadout-slot empty${target}" data-slot="${index}"
                  draggable="true" title="${index + 1}. yuva — seçmek veya eşya bırakmak için tıkla">
                  <span class="lo-key">${index + 1}</span>
                  <span class="lo-plus">＋</span>
                  <span class="lo-name">Boş</span>
                </button>
              `;
            }
            const rank = activeRank(player, id);
            return `
              <button type="button" class="loadout-slot filled${target}" data-slot="${index}" draggable="true"
                style="--ability-color:${def.color}"
                title="${activeName(def, rank)} · ${rank}/${MAX_ACTIVE_RANK} — seçmek için tıkla, başka yuvaya sürükle">
                <span class="lo-key">${index + 1}</span>
                <span class="lo-clear" data-clear-slot="${index}" title="Yuvayı boşalt">×</span>
                <span class="lo-icon">${def.icon}</span>
                <span class="lo-name">${activeName(def, rank)}</span>
              </button>
            `;
          }).join('')}
        </div>
        <p class="micro-hint loadout-hint">${this.refreshHint()}</p>
        <div class="loadout-presets">
          <div class="loadout-head">
            <span class="loadout-title">Kısayol Setleri</span>
            <span class="micro-hint">Çubuğu kaydet, tek tıkla geri yükle</span>
          </div>
          <div class="preset-row">
            ${presets.map((preset) => `
              <div class="preset-card ${preset.saved ? 'saved' : ''}">
                <div class="preset-name">Set ${preset.index + 1}
                  <span>${preset.saved ? `${preset.count} yetenek` : 'boş'}</span>
                </div>
                <div class="preset-actions">
                  <button type="button" class="btn small" data-preset-save="${preset.index}" ${preset.canSave ? '' : 'disabled'}>
                    ${preset.saved ? 'Üzerine yaz' : 'Kaydet'}
                  </button>
                  ${preset.saved
                    ? `<button type="button" class="btn small primary" data-preset-load="${preset.index}">Yükle</button>
                       <button type="button" class="btn small ghost" data-preset-clear="${preset.index}" title="Seti sil" aria-label="Set ${preset.index + 1} sil">×</button>`
                    : ''}
                </div>
              </div>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  renderPips(rank, color) {
    return `<span class="sr-pips" style="--pip:${color}" title="${rank}/${MAX_ACTIVE_RANK}">
      ${Array.from({ length: MAX_ACTIVE_RANK }, (_, index) => `<i class="${index < rank ? 'on' : ''}"></i>`).join('')}
    </span>`;
  }

  renderActiveRow(player, def) {
    const unlocked = isSkillUnlocked(player, def.id);
    const slot = loadoutFor(player).indexOf(def.id);
    const rank = activeRank(player, def.id);
    const check = canLearnActive(player, def.id);
    const up = canUpgradeActive(player, def.id);
    const levelLocked = (player.level || 1) < def.level;
    const name = unlocked ? activeName(def, rank) : def.name;
    const desc = unlocked ? describeActive(def, rank) : def.desc.replace(/\{(\w+)\}/g, (m, k) => {
      const base = activeValues(def, 1)[k];
      return base !== undefined ? String(base) : m;
    });
    const nextDesc = unlocked && rank < MAX_ACTIVE_RANK ? describeActive(def, rank + 1) : '';
    let action;
    if (!unlocked) {
      action = `<button type="button" class="skill-action learn" data-learn-active="${def.id}" ${check.ok ? '' : 'disabled'}>
          ${levelLocked ? `Sv ${def.level} gerekli` : `Aç · ${def.cost || 1} p`}
        </button>`;
    } else if (rank < MAX_ACTIVE_RANK) {
      action = `<button type="button" class="skill-action upgrade" data-upgrade-active="${def.id}" ${up.ok ? '' : 'disabled'}
          title="Sonraki derece: ${nextDesc.replace(/"/g, '&quot;')}">Yükselt · ${RANK_UP_COST} p</button>`;
    } else {
      action = '<span class="skill-action maxed">En üst derece</span>';
    }
    return `
      <article class="skill-row${unlocked ? '' : ' locked'}${slot >= 0 ? ' equipped' : ''}${rank >= MAX_ACTIVE_RANK ? ' final' : ''}"
        style="--ability-color:${def.color}">
        <span class="sr-icon">${def.icon}</span>
        <div class="sr-main">
          <div class="sr-top">
            <b class="sr-name">${name}</b>
            <span class="sr-role">${unlocked && rank >= MAX_ACTIVE_RANK ? 'Yeni biçim' : def.role}</span>
            ${unlocked ? this.renderPips(rank, def.color) : `<span class="sr-level">Sv ${def.level}</span>`}
          </div>
          <p class="sr-desc">${desc}</p>
          <div class="sr-meta">
            <span>${def.cd} sn · ${def.mana} mana</span>
            ${unlocked ? `<span>Derece ${rank}/${MAX_ACTIVE_RANK}${rank >= MAX_ACTIVE_RANK ? ' · son biçim' : ''}</span>` : ''}
            ${unlocked && rank < MAX_ACTIVE_RANK ? `<span class="sr-next">5. derece: ${def.final?.name || 'yeni biçim'}</span>` : ''}
          </div>
        </div>
        <div class="sr-actions">
          ${action}
          ${unlocked ? (this.selectedSlot != null
            ? `<button type="button" class="skill-action" data-equip="${def.id}">${this.selectedSlot + 1}. yuvaya kuşan</button>`
            : slot >= 0
              ? `<button type="button" class="skill-action equipped" data-slot="${slot}">Yuvada · ${slot + 1}</button>`
              : `<button type="button" class="skill-action" data-equip="${def.id}">Kuşan</button>`) : ''}
        </div>
      </article>
    `;
  }

  renderActiveTab(player) {
    const defs = activeSkillsFor(player);
    const points = availableActivePoints(player);
    return `
      ${this.renderLoadout(player)}
      <div class="skill-rows">
        ${defs.map((def) => this.renderActiveRow(player, def)).join('')}
      </div>
      <p class="micro-hint">
        Her seviye 1 yetenek puanı verir. Yeteneği açmak kendi bedelini, her derece ${RANK_UP_COST} puan ister.
        Derece yükseldikçe açıklamadaki hasar yüzdeleri büyür; 5. derecede yetenek yeni adını ve mekaniğini alır.
        Elindeki puan: <b>${points}</b>.
      </p>
    `;
  }

  // ---------- Pasif ağaç ----------

  /**
   * Ağacı dört çeyreğe yerleştirir: her kol kendi çeyreğinde bir ızgara
   * oluşturur (halka = satır, kol = sütun). Etiketler 86 px genişliğinde
   * olduğu için sütun aralığı 92, satır aralığı 64 birimdir; düğümler
   * birbirine ve panel kenarına taşmaz.
   */
  treePositions() {
    if (this._treePositions) return this._treePositions;
    const anchors = {
      war: { x: 315, y: 320, dx: 106, dy: -64 },
      guard: { x: 315, y: 480, dx: 106, dy: 64 },
      swift: { x: 685, y: 480, dx: 106, dy: 64 },
      arcana: { x: 685, y: 320, dx: 106, dy: -64 },
    };
    const layout = { core: { x: 500, y: 400 } };
    for (const [branchId, anchor] of Object.entries(anchors)) {
      for (const node of TREE_NODES.filter((entry) => entry.branch === branchId)) {
        const ring = Math.max(1, Math.min(5, Number(node.ring) || 1));
        const slot = Math.max(-1, Math.min(1, Number(node.slot) || 0));
        layout[node.id] = {
          x: anchor.x + slot * anchor.dx,
          y: anchor.y + (ring - 1) * anchor.dy,
        };
      }
    }
    this._treePositions = layout;
    return layout;
  }

  renderTreeLines(player) {
    const lines = [];
    const layout = this.treePositions();
    for (const node of TREE_NODES) {
      const reqs = [...(node.req || []), ...(node.reqAny || [])];
      for (const reqId of reqs) {
        const from = TREE_NODES.find((entry) => entry.id === reqId);
        if (!from) continue;
        const a = layout[from.id];
        const b = layout[node.id];
        if (!a || !b) continue;
        const lit = treeRank(player, from.id) > 0 && treeRank(player, node.id) > 0;
        const reachable = treeRank(player, from.id) > 0;
        const color = TREE_BRANCHES[node.branch]?.color || '#31506a';
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const length = Math.max(1, Math.hypot(dx, dy));
        const bend = (node.branch === 'war' || node.branch === 'arcana' ? 1 : -1) * Math.min(24, length * 0.08);
        const mx = (a.x + b.x) / 2 + (-dy / length) * bend;
        const my = (a.y + b.y) / 2 + (dx / length) * bend;
        lines.push(`<path class="tree-link ${lit ? 'lit' : reachable ? 'reachable' : 'locked'}"
          style="--branch:${color}" d="M ${a.x} ${a.y} Q ${Math.round(mx)} ${Math.round(my)} ${b.x} ${b.y}" />`);
      }
    }
    return lines.join('');
  }

  renderTreeNodes(player) {
    return TREE_NODES.map((node) => {
      const rank = treeRank(player, node.id);
      const owned = rank > 0;
      const unlocked = nodeUnlocked(player, node.id);
      const full = rank >= node.maxRank;
      const branch = TREE_BRANCHES[node.branch] || TREE_BRANCHES.war;
      const check = canSpendTree(player, node.id);
      const short = !check.ok && unlocked && (availablePassivePoints(player) < node.cost);
      const classes = ['tree-node', `kind-${node.kind}`, owned ? 'owned' : '', full ? 'full' : '',
        unlocked ? 'open' : 'closed', short ? 'short' : '', this.selectedNode === node.id ? 'selected' : ''];
      const label = node.kind === 'root' ? node.name : `${node.name}`;
      const costLabel = node.kind === 'root' ? 'başlangıç' : `${node.cost}p · ${rank}/${node.maxRank}`;
      const pos = this.treePositions()[node.id] || { x: node.x, y: node.y };
      const pips = node.kind === 'root' ? '' : `<span class="tn-pips">${Array.from({ length: node.maxRank }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`).join('')}</span>`;
      const glyph = node.kind === 'root' ? '✦' : node.kind === 'keystone' ? branch.icon : node.kind === 'notable' ? '◆' : '•';
      return `
        <button type="button" class="${classes.join(' ')}" data-tree-node="${node.id}"
          style="left:${pos.x / 10}%;top:${pos.y / 8}%;--branch:${branch.color}"
          aria-pressed="${this.selectedNode === node.id}"
          title="${label} — ${nodeDescription(node, rank)} ${costLabel}${check.ok ? '' : ` (${check.message})`}">
          <span class="tn-dot">${glyph}</span>
          <span class="tn-label">${label}</span>
          ${pips}
          <span class="tn-rank">${node.kind === 'root' ? '' : `${rank}/${node.maxRank}`}</span>
        </button>
      `;
    }).join('');
  }

  renderTreeDetail() {
    const el = this.body?.querySelector('#tree-detail');
    if (!el || !this.selectedNode) return;
    const node = TREE_NODES.find((entry) => entry.id === this.selectedNode);
    const player = this.game.player;
    if (!node || !player) return;
    const rank = treeRank(player, node.id);
    const branch = TREE_BRANCHES[node.branch] || TREE_BRANCHES.war;
    el.style.setProperty('--branch', branch.color);
    const check = canSpendTree(player, node.id);
    const available = availablePassivePoints(player);
    const maxed = rank >= node.maxRank;
    const reqNames = [...(node.req || []), ...(node.reqAny || [])]
      .map((id) => TREE_NODES.find((entry) => entry.id === id))
      .filter(Boolean)
      .map((entry) => {
        const ok = treeRank(player, entry.id) > 0;
        return `<span class="td-req ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${entry.name}</span>`;
      }).join('');
    const stateLabel = maxed ? 'En üst derece'
      : check.ok ? `Açılabilir · ${node.cost} puan`
        : check.message;
    const nextLine = maxed ? 'Tamamlandı' : (rank > 0 ? effectLine(node, rank + 1) : effectLine(node, 1));
    el.innerHTML = `
      <div class="td-head" style="--branch:${branch.color}">
        <b>${node.name}</b>
        <span>${node.kind === 'root' ? 'Başlangıç' : `${node.kind === 'keystone' ? 'Keystone' : node.kind === 'notable' ? 'Notable' : 'Küçük düğüm'} · ${node.cost}p / derece · ${rank}/${node.maxRank}`}</span>
      </div>
      <p>${nodeDescription(node, rank)}${node.flavor ? ` <em>${node.flavor}</em>` : ''}</p>
      <div class="td-effects">
        <span>Şu an: <b>${rank > 0 ? effectLine(node, rank) : 'etkisiz'}</b></span>
        <span>Sonraki: <b>${nextLine}</b></span>
      </div>
      ${reqNames ? `<div class="td-reqs"><span>Bağlantı:</span>${reqNames}</div>` : ''}
      <div class="td-foot">
        <span class="td-state ${check.ok ? 'ok' : maxed ? 'max' : 'locked'}">${stateLabel} · ${available} puan boşta</span>
        ${!maxed ? `<button type="button" class="btn small primary td-spend" data-spend-node="${node.id}" ${check.ok ? '' : 'disabled'}>
          ${node.cost} puan ver
        </button>` : ''}
      </div>
    `;
  }

  renderPassiveTab(player) {
    const bonuses = skillBonuses(player);
    const available = availablePassivePoints(player);
    const invested = spentPassivePoints(player);
    const summary = [
      ['Saldırı', bonuses.attackPct],
      ['Can', bonuses.hpPct],
      ['Zırh', bonuses.armorPct],
      ['Mana', bonuses.manaPct],
      ['Kritik', bonuses.crit],
      ['Kritik hasarı', bonuses.critDamage],
      ['Yetenek hasarı', bonuses.abilityPower],
      ['Bekleme azaltma', bonuses.cooldownReduction],
      ['Hasar azaltma', bonuses.damageReduction],
      ['Can emme', bonuses.lifesteal],
      ['Diken', bonuses.thorns],
      ['Şifa gücü', bonuses.healPower],
    ].filter(([, value]) => Math.abs(value) > 0.001);
    const branchSpent = Object.fromEntries(Object.keys(TREE_BRANCHES).map((id) => [id,
      TREE_NODES.filter((node) => node.branch === id).reduce((sum, node) => sum + treeRank(player, node.id), 0),
    ]));
    if (!this.selectedNode) this.selectedNode = 'core';
    return `
      <div class="passive-head">
        <div>
          <span class="passive-title">Pasif Ağaç</span>
          <p class="micro-hint">Düğümler bağlantılıdır; birini açmadan ardındaki açılmaz. Keystone'lar güçlü ama bedellidir.</p>
        </div>
        <span class="passive-pool"><b>${available}</b> / ${totalPassivePoints(player)}</span>
      </div>
      <div class="tree-legend">
        ${Object.entries(TREE_BRANCHES).map(([id, branch]) => `<span style="--branch:${branch.color}">${branch.icon} ${branch.name} <b>${branchSpent[id]}</b></span>`).join('')}
        <span class="micro-hint">Harcanan: ${invested} puan</span>
      </div>
      <div class="tree-wrap">
        <div class="tree-canvas">
          <span class="tree-branch-tag" style="--branch:${TREE_BRANCHES.war.color};left:4%;top:2%">⚔️ Savaş</span>
          <span class="tree-branch-tag" style="--branch:${TREE_BRANCHES.guard.color};left:3%;bottom:2%">🛡️ Savunma</span>
          <span class="tree-branch-tag" style="--branch:${TREE_BRANCHES.swift.color};right:3%;bottom:2%">💨 Çeviklik</span>
          <span class="tree-branch-tag" style="--branch:${TREE_BRANCHES.arcana.color};right:4%;top:2%">🔮 Odak</span>
          <svg class="tree-links" viewBox="0 0 1000 800" preserveAspectRatio="none" aria-hidden="true">
            ${this.renderTreeLines(player)}
          </svg>
          ${this.renderTreeNodes(player)}
        </div>
      </div>
      <div class="tree-detail" id="tree-detail">
        <p class="micro-hint">Bir düğüme tıkla; etkisini, sonraki derecesini ve bağlantılarını burada gör.</p>
      </div>
      ${summary.length ? `<div class="tree-summary">
        ${summary.map(([label, value]) => `<span><b>${label}</b> ${value > 0 ? '+' : ''}${Math.round(value * 10) / 10}%</span>`).join('')}
      </div>` : ''}
      <p class="micro-hint">Sıfırlama tüm ağacı ve yetenek derecelerini temizler.</p>
    `;
  }

  refresh() {
    if (!this.isOpen()) return;
    const player = this.game.player;
    if (!player) return;
    const activeAvailable = availableActivePoints(player);
    const passiveAvailable = availablePassivePoints(player);
    this.pointsEl.innerHTML = `
      <span class="skill-points-big">${activeAvailable}<small>yetenek</small></span>
      <span class="skill-points-big passive">${passiveAvailable}<small>pasif</small></span>
      <span class="muted">/ ${totalActivePoints(player)} yetenek · ${totalPassivePoints(player)} pasif puan
        <em class="skill-point-split">(${spentActivePoints(player)} aktif, ${spentPassivePoints(player)} pasif harcandı)</em>
      </span>
    `;
    this.resetButton.textContent = `Yetenekleri sıfırla (${resetSkillCost(player)} altın)`;
    this.resetButton.disabled = spentActivePoints(player) === 0 && spentPassivePoints(player) === 0;

    document.querySelectorAll('[data-skills-tab]').forEach((button) => {
      button.classList.toggle('active', button.dataset.skillsTab === this.tab);
    });

    const activeDefs = activeSkillsFor(player);
    const unlockedCount = activeDefs.filter((def) => isSkillUnlocked(player, def.id)).length;
    this.body.innerHTML = `
      <div class="skills-tabs">
        <button type="button" data-skills-tab="active" class="${this.tab === 'active' ? 'active' : ''}">
          Aktif Yetenekler <span class="tab-count">${unlockedCount}/${activeDefs.length}</span>
        </button>
        <button type="button" data-skills-tab="passive" class="${this.tab === 'passive' ? 'active' : ''}">
          Pasif Ağaç <span class="tab-count">${passiveAvailable}</span>
        </button>
      </div>
      ${this.tab === 'active' ? this.renderActiveTab(player) : this.renderPassiveTab(player)}
    `;
    if (this.tab === 'passive') this.renderTreeDetail();
  }
}
