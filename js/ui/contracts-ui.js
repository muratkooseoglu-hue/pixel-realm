import { blurPanel, focusPanel, registerPanel } from './panels.js';

/**
 * Ödüllü sözleşmeler paneli (C). Günlük üç hedef, ilerleme çubukları ve
 * tek tıkla ödül alma.
 */
export class ContractsUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('contracts-panel');
    this.body = document.getElementById('contracts-body');
    this.status = document.getElementById('contracts-status');
    document.querySelectorAll('[data-close="contracts-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    registerPanel('contracts', () => this.close());
    document.getElementById('btn-claim-contracts')?.addEventListener('click', () => {
      const results = this.game.contracts.claimAll();
      const claimed = results.filter((entry) => entry.ok).length;
      this.setStatus(claimed ? `${claimed} sözleşme ödülü alındı.` : 'Alınacak hazır sözleşme yok.', claimed ? 'good' : '');
      this.refresh();
      this.game.hud.refresh();
    });
  }

  isOpen() {
    return this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.panel) return;
    focusPanel('contracts');
    this.panel.classList.remove('hidden');
    this.refresh();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('contracts');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  refresh() {
    if (!this.isOpen() || !this.body) return;
    const list = this.game.contracts.list();
    if (!list.length) {
      this.body.innerHTML = '<p class="panel-note">Bugün için sözleşme yok.</p>';
      return;
    }
    this.body.innerHTML = list.map((entry) => {
      const percent = Math.min(100, Math.round((entry.value / entry.target) * 100));
      const state = entry.claimed ? 'done' : entry.done ? 'ready' : '';
      return `
        <div class="contract-row ${state}">
          <div class="cr-head">
            <span class="cr-name">${entry.name}</span>
            <span class="cr-count">${entry.value} / ${entry.target}</span>
          </div>
          <div class="cr-desc">${entry.desc}</div>
          <div class="cr-bar"><div style="width:${percent}%"></div></div>
          <div class="cr-foot">
            <span class="cr-reward">${entry.goldReward} altın · ${entry.xpReward} XP</span>
            <span class="cr-state">${entry.claimed ? 'Alındı' : entry.done ? 'Hazır!' : `${percent}%`}</span>
          </div>
        </div>
      `;
    }).join('');
    this.setStatus('Sözleşmeler her gün yenilenir. Ödülleri toplamak için aşağıdaki düğmeyi kullan.', '');
  }

  setStatus(text, tone) {
    if (!this.status) return;
    this.status.textContent = text;
    this.status.className = `panel-note ${tone || ''}`;
  }
}
