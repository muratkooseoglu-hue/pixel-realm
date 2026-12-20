import { travelNodes, travelBlockReason, travelTo } from '../systems/travel.js';
import { SCENES } from '../world/scenes.js';
import { dangerLabel } from '../data/regions.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';

/**
 * Yol Taşı seyahat paneli (T). Yalnızca açılmış yol taşları seçilebilir;
 * savaş halinde ve zindan içinde seyahat kilitlidir.
 */
export class TravelUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('travel-panel');
    this.body = document.getElementById('travel-body');
    this.status = document.getElementById('travel-status');
    document.querySelectorAll('[data-close="travel-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    registerPanel('travel', () => this.close());
  }

  isOpen() {
    return this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.panel) return;
    focusPanel('travel');
    this.panel.classList.remove('hidden');
    this.refresh();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('travel');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  refresh() {
    if (!this.isOpen() || !this.body) return;
    const game = this.game;
    const player = game.player;
    if (!player) return;

    const nodes = travelNodes(player);
    this.body.innerHTML = nodes.map((node) => {
      const current = node.id === game.sceneId;
      const reason = travelBlockReason(game, node.id);
      return `
        <button class="travel-node${current ? ' current' : ''}${node.unlocked ? '' : ' locked'}"
          data-scene="${node.id}" ${reason ? 'disabled' : ''}>
          <span class="tn-head">
            <span class="tn-name">${node.name}</span>
            <span class="tn-lvl">Sv ${node.levelRange[0]}-${node.levelRange[1]}</span>
          </span>
          <span class="tn-sub">${node.sub}</span>
          <span class="tn-meta">
            ${node.unlocked ? `Tehlike: ${dangerLabel(node.danger)}` : 'Yol taşı kapalı'}
            ${current ? ' · buradasın' : ''}
          </span>
        </button>
      `;
    }).join('');

    this.body.querySelectorAll('[data-scene]').forEach((button) => {
      button.addEventListener('click', () => {
        const result = travelTo(game, button.dataset.scene);
        if (!result.ok) {
          this.setStatus(result.reason || 'Seyahat edilemedi.', 'bad');
          return;
        }
        this.close();
      });
    });

    const unlockedCount = nodes.filter((node) => node.unlocked).length;
    const worldCount = Object.keys(SCENES).filter((id) => id !== 'krypt').length;
    this.setStatus(`Açık yol taşı: ${unlockedCount}/${worldCount}. Taşları haritada bularak aç (E).`, '');
  }

  setStatus(text, tone) {
    if (!this.status) return;
    this.status.textContent = text;
    this.status.className = `panel-note ${tone || ''}`;
  }
}
