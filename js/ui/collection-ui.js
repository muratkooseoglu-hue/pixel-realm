/**
 * İlerleme paneli: Kodeks, Haftalık, Kutsama ve Ustalık tek pencerede.
 *
 * Oyuncu "ne kadar ilerledim" sorusunun tamamını tek yerden görür; kasabadaki
 * Kutsama Taşı da ayrı pencere açmak yerine bu panelin Kutsama sekmesine gelir.
 */

import { codexSummary, MONSTER_MILESTONES, ITEM_MILESTONES } from '../systems/codex.js';
import { weeklyState, claimWeekly } from '../systems/weekly.js';
import { blessingRows, masteryProgress } from '../systems/progress-view.js';
import { buyBlessing } from '../systems/blessings.js';
import { synergyInfo } from '../systems/mastery.js';
import { recalcStats } from '../core/player.js';
import { focusPanel, blurPanel, registerPanel } from './panels.js';
import { RARITIES } from '../config.js';
import { fmt, fmt1 } from '../utils.js';
import { icon } from './icons.js';

const TABS = ['codex', 'weekly', 'bless', 'mastery'];

export class CollectionUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('collection-modal');
    this.tab = 'codex';
    this.body = document.getElementById('collection-body');
    this.tabButtons = [...(this.panel?.querySelectorAll('[data-ctab]') || [])];
    for (const button of this.tabButtons) {
      button.addEventListener('click', () => this.switch(button.dataset.ctab));
    }
    this.body?.addEventListener('click', (event) => {
      const claim = event.target.closest?.('[data-claim]');
      if (claim) {
        const result = claimWeekly(this.game.player, claim.dataset.claim, this.game);
        if (!result.ok) this.game.ui.toast(result.reason, 'bad');
        this.render();
        return;
      }
      const bless = event.target.closest?.('[data-bless]');
      if (bless) this.buyBlessing(bless.dataset.bless);
    });
    this.panel?.querySelectorAll('[data-close="collection-modal"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    registerPanel('collection', () => this.close());
  }

  isOpen() {
    return !!this.panel && !this.panel.classList.contains('hidden');
  }

  open(tab = this.tab) {
    if (!this.panel) return;
    focusPanel('collection');
    this.panel.classList.remove('hidden');
    this.switch(tab);
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('collection');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  switch(tab) {
    this.tab = TABS.includes(tab) ? tab : 'codex';
    for (const button of this.tabButtons) {
      button.classList.toggle('active', button.dataset.ctab === this.tab);
    }
    this.render();
  }

  render() {
    if (!this.body) return;
    if (this.tab === 'weekly') this.body.innerHTML = this.renderWeekly();
    else if (this.tab === 'bless') this.body.innerHTML = this.renderBless();
    else if (this.tab === 'mastery') this.body.innerHTML = this.renderMastery();
    else this.body.innerHTML = this.renderCodex();
  }

  buyBlessing(id) {
    const player = this.game.player;
    if (!player) return;
    const result = buyBlessing(player, id);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    recalcStats(player);
    this.game.hud.refresh();
    this.game.ui.toast(`${result.def.name} ${result.level}. seviyeye çıktı.`, 'legendary');
    this.game.chat.system(`[Kutsama] ${result.def.name} Sv ${result.level} — ${result.def.effect(result.level)}.`);
    this.game.save();
    this.render();
  }

  renderCodex() {
    const player = this.game.player;
    const summary = codexSummary(player);
    const monsterNext = MONSTER_MILESTONES.find((entry) => summary.monsters < entry.need);
    const itemNext = ITEM_MILESTONES.find((entry) => summary.items < entry.need);
    const monsters = Object.values(summary.entries.monsters)
      .sort((a, b) => Number(b.boss) - Number(a.boss) || a.name.localeCompare(b.name, 'tr'));
    const items = Object.values(summary.entries.items)
      .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name, 'tr'));

    const monsterRows = monsters.length
      ? monsters.map((entry) => `
        <div class="codex-row ${entry.boss ? 'boss' : ''}">
          <span class="codex-dot"></span>
          <span class="codex-name">${entry.name}${entry.boss ? ' <em>boss</em>' : ''}</span>
          <span class="codex-count">×${entry.count}</span>
        </div>`).join('')
      : '<p class="muted">Henüz yaratık kaydedilmedi. Avlanmaya başla.</p>';

    const itemRows = items.length
      ? items.map((entry) => `
        <div class="codex-row item r-${entry.rarity}">
          <span class="codex-dot"></span>
          <span class="codex-name">${entry.name}</span>
          <span class="codex-count">Sv ${entry.level} · ×${entry.count}</span>
        </div>`).join('')
      : '<p class="muted">Henüz eşya kaydedilmedi.</p>';

    const rarityKey = (rarity) => RARITIES[rarity] || RARITIES.common;

    return `
      <div class="codex-summary">
        <div class="codex-meter">
          <div class="codex-meter-head"><span>Yaratık türleri</span><b>${summary.monsters} / ${summary.monsterGoal}</b></div>
          <div class="meter"><div class="meter-fill" style="width:${Math.min(100, (summary.monsters / summary.monsterGoal) * 100)}%"></div></div>
          <span class="micro-hint">${monsterNext ? `Sıradaki ödül: ${monsterNext.need} tür · ${fmt(monsterNext.gold)} altın${monsterNext.title ? ` + “${monsterNext.title}”` : ''}` : 'Tüm yaratık ödülleri alındı.'}</span>
        </div>
        <div class="codex-meter">
          <div class="codex-meter-head"><span>Eşya tabanları</span><b>${summary.items} / ${summary.itemGoal}</b></div>
          <div class="meter"><div class="meter-fill gold" style="width:${Math.min(100, (summary.items / summary.itemGoal) * 100)}%"></div></div>
          <span class="micro-hint">${itemNext ? `Sıradaki ödül: ${itemNext.need} taban · ${fmt(itemNext.gold)} altın${itemNext.title ? ` + “${itemNext.title}”` : ''}` : 'Tüm eşya ödülleri alındı.'}</span>
        </div>
        <div class="codex-stat"><span>Boss türü</span><b>${summary.bosses}</b></div>
      </div>
      <div class="codex-columns">
        <section>
          <h3>Yaratıklar <span class="muted">${monsters.length}</span></h3>
          <div class="codex-list">${monsterRows}</div>
        </section>
        <section>
          <h3>Eşyalar <span class="muted">${items.length}</span></h3>
          <div class="codex-list">${itemRows}</div>
        </section>
      </div>
      <p class="micro-hint" style="margin-top:8px">Nadirlik renkleri: ${['common', 'uncommon', 'rare', 'epic', 'legendary'].map((key) => `<span style="color:${rarityKey(key).color}">${rarityKey(key).label}</span>`).join(' · ')}</p>
    `;
  }

  renderWeekly() {
    const player = this.game.player;
    const quests = weeklyState(player);
    const rows = quests.map((quest) => {
      const pct = Math.min(100, (quest.count / quest.target) * 100);
      const ready = quest.count >= quest.target;
      return `
        <div class="weekly-card ${quest.claimed ? 'claimed' : ready ? 'ready' : ''}">
          <div class="weekly-head">
            <span>${quest.label}</span>
            <b>${quest.count} / ${quest.target}</b>
          </div>
          <div class="meter"><div class="meter-fill" style="width:${pct}%"></div></div>
          <div class="weekly-foot">
            <span class="micro-hint">Ödül: ${fmt(quest.reward.gold)} altın · ${fmt(quest.reward.xp)} XP</span>
            ${quest.claimed
              ? '<span class="weekly-done">Alındı</span>'
              : `<button class="btn small ${ready ? 'primary' : ''}" data-claim="${quest.kind}" ${ready ? '' : 'disabled'}>${ready ? 'Ödülü al' : 'Devam ediyor'}</button>`}
          </div>
        </div>`;
    }).join('');
    return `
      <p class="micro-hint">Haftalık hedefler her pazartesi yenilenir ve herkes için aynıdır. İlerleme kayda yazılır.</p>
      <div class="weekly-list">${rows}</div>
    `;
  }

  renderBless() {
    const player = this.game.player;
    const rows = blessingRows(player);
    return `
      <div class="bless-head">
        <span>Kalıcı kutsamalar</span>
        <span class="bless-gold">${icon('gold')} ${fmt(player.gold)}</span>
      </div>
      <div class="bless-grid">
        ${rows.map((row) => `
          <div class="bless-row ${row.maxed ? 'maxed' : ''}">
            <div class="bless-icon">${row.icon}</div>
            <div class="bless-main">
              <div class="bless-name">${row.name} <span>${row.level}/${row.max}</span></div>
              <p class="micro-hint">${row.desc}</p>
              <div class="bless-effect">${row.effectText}</div>
            </div>
            <button type="button" class="btn small ${row.maxed ? '' : 'primary'}" data-bless="${row.id}" ${row.maxed || !row.affordable ? 'disabled' : ''}>
              ${row.maxed ? 'Tamam' : `${fmt(row.cost)} ${icon('gold')}`}
            </button>
          </div>`).join('')}
      </div>
      <p class="micro-hint">Kutsamalar ölümde kaybolmaz. Altınını uzun vadeli güce çevirmenin yolu.</p>
    `;
  }

  renderMastery() {
    const player = this.game.player;
    const mastery = masteryProgress(player);
    const synergy = synergyInfo(player);
    const milestoneRows = mastery.milestones.map((entry) => `
      <div class="milestone-row ${entry.unlocked ? 'on' : ''}">
        <span class="milestone-lv">Sv ${entry.level}</span>
        <span class="milestone-text">${entry.text}</span>
        <span class="milestone-state">${entry.unlocked ? 'Açık' : `${entry.missing} seviye kaldı`}</span>
      </div>`).join('');
    const setRows = synergy.active.length
      ? synergy.active.map((set) => `
        <div class="synergy-row on">
          <span class="synergy-name">${set.name} <em>${set.count}</em></span>
          <span class="synergy-desc">${set.desc}</span>
        </div>`).join('')
      : '<p class="micro-hint">Aktif takım sinerjisi yok. Aynı sınıfa uyumlu veya aynı nadirlikte parçalar kuşan.</p>';
    const xpText = mastery.maxed
      ? 'En üst seviye — ustalık XP birikmeye devam eder.'
      : `${fmt(mastery.xp)} / ${fmt(mastery.need)} XP · toplam ${fmt(mastery.total)} XP`;

    return `
      <div class="mastery-hero">
        <div class="mastery-level">
          <span class="mastery-kicker">Ustalık</span>
          <b>Sv ${mastery.level}</b>
          <span class="muted">/ ${mastery.max}</span>
        </div>
        <div class="mastery-meter">
          <div class="meter"><div class="meter-fill gold" style="width:${mastery.pct}%"></div></div>
          <span class="micro-hint">${xpText}</span>
        </div>
        <div class="mastery-bonus">
          <span class="micro-hint">Kalıcı bonus</span>
          <b>+%${fmt1(synergy.bonuses.damage * 100)} hasar · +%${fmt1(synergy.bonuses.hp * 100)} can · +%${fmt1(synergy.bonuses.armor * 100)} zırh</b>
        </div>
      </div>
      <div class="mastery-columns">
        <section>
          <h3>Kilometre taşları</h3>
          <div class="milestone-list">${milestoneRows}</div>
          <p class="micro-hint">${mastery.next ? `Sıradaki eşik Sv ${mastery.next.level} · ${mastery.next.text}` : 'Bütün ustalık eşikleri açık.'}</p>
        </section>
        <section>
          <h3>Takım sinerjisi</h3>
          <div class="synergy-list">${setRows}</div>
          <p class="micro-hint">Kuşanılan ${synergy.counts.equipped} parça · sınıf uyumlu ${synergy.counts.classCount} · yüksek nadirlik ${synergy.counts.highTier}</p>
        </section>
      </div>
      <p class="micro-hint">Ustalık XP av, zindan ve gizli inlerden gelir; seviye başına küçük ve kalıcı güç verir.</p>
    `;
  }
}
