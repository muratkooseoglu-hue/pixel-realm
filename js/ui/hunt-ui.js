import { HUNT_SPOTS, SLOT_BOSSES } from '../data/hunt-spots.js';
import { SCENES } from '../world/scenes.js';
import { collectionTier, huntAttackPct, slotBossSummonCost, spotState, spotDetail, ownsSpotUnique, uniqueBossCount } from '../systems/hunt.js';
import { icon } from './icons.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';

/**
 * Av Günlüğü (B): keşfedilen alanları, slot boss koleksiyonunu ve
 * uzaktan boss çağırma bedelini gösterir. Görülmemiş alanların adı gizlidir.
 */
export class HuntUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('hunt-panel');
    this.body = document.getElementById('hunt-body');
    this.summary = document.getElementById('hunt-summary');
    this.panel?.addEventListener('click', (event) => {
      const summon = event.target.closest?.('[data-summon]');
      if (!summon) return;
      const result = this.game.summonSlotBoss(summon.dataset.summon);
      if (!result.ok) this.game.ui.toast(result.message, 'warn');
      this.refresh();
    });
    document.getElementById('btn-hunt')?.addEventListener('click', () => this.toggle());
    document.querySelectorAll('[data-close="hunt-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    registerPanel('hunt', () => this.close());
  }

  isOpen() {
    return this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.game.player) return;
    focusPanel('hunt');
    this.panel?.classList.remove('hidden');
    this.refresh();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('hunt');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  refresh() {
    if (!this.isOpen()) return;
    const player = this.game.player;
    if (!player || !this.body) return;
    const unique = uniqueBossCount(player.progress);
    const tier = collectionTier(player.progress);
    if (this.summary) {
      this.summary.innerHTML = `
        <span class="hunt-stat"><b>${unique}/${HUNT_SPOTS.length}</b> farklı slot boss</span>
        <span class="hunt-stat"><b>+%${huntAttackPct(player.progress).toFixed(1)}</b> kalıcı saldırı</span>
        <span class="hunt-stat" style="color:${tier?.color || '#8fb4cf'}">${tier ? tier.label : 'Koleksiyon başlamadı'}</span>
      `;
    }
    const groups = [];
    for (const [sceneId, scene] of Object.entries(SCENES)) {
      if (scene.dungeon || scene.safe) continue;
      const spots = HUNT_SPOTS.filter((spot) => spot.scene === sceneId);
      if (!spots.length) continue;
      const seen = spots.filter((spot) => spotState(player.progress, spot.id).seen);
      if (!seen.length) continue;
      groups.push(`
        <section class="hunt-group">
          <h3>${scene.name} <span>${seen.length}/${spots.length}</span></h3>
          ${spots.map((spot) => this.spotCard(player, spot)).join('')}
        </section>
      `);
    }
    this.body.innerHTML = groups.length
      ? groups.join('')
      : `<div class="empty-state">Henüz av alanı keşfetmedin. ${icon('move')} Dünyayı gez; bir alana girince otomatik olarak günlüğe eklenir.</div>`;
  }

  spotCard(player, spot) {
    const state = spotState(player.progress, spot.id);
    const def = SLOT_BOSSES[spot.id];
    const cost = slotBossSummonCost(spot);
    const detail = spotDetail(spot, state, { owned: ownsSpotUnique(player, spot.id) });
    const known = state.seen;
    const percent = detail.progress;
    if (!known) {
      return `<div class="hunt-row locked"><span class="hr-unknown">Keşfedilmemiş av alanı</span></div>`;
    }
    return `
      <div class="hunt-row">
        <div class="hr-main">
          <div class="hr-top">
            <b>${spot.name}</b>
            <span class="hr-level">Sv ${spot.level[0]}–${spot.level[1]}</span>
            <span class="hr-theme">${this.themeLabel(spot.theme)}</span>
          </div>
          <div class="hr-boss">
            <span class="hr-boss-name">${def ? def.name : "Alan boss'u"}</span>
            <span class="hr-pattern">${def ? def.pattern : ''}</span>
          </div>
          ${detail.hint ? `<div class="hr-hint">${detail.hint}</div>` : ''}
          ${detail.uniqueLabel ? `<div class="hr-unique${detail.owned ? ' owned' : ''}">${detail.uniqueLabel}</div>` : ''}
          <div class="hr-progress"><i style="width:${percent}%"></i></div>
          <div class="hr-meta">
            <span>Av: ${state.kills}</span>
            <span>Boss: ${state.bossKills}</span>
            <span>${detail.toBoss === 0 ? 'Boss tetiğinde' : `${detail.toBoss} av sonra boss`}</span>
            <span>Son boss: ${detail.lastBoss}</span>
          </div>
        </div>
        <button type="button" class="btn small" data-summon="${spot.id}" title="Boss'u bulunduğu alana çağır">
          Çağır <small>${cost} ${icon('gold')}</small>
        </button>
      </div>
    `;
  }

  themeLabel(theme) {
    return { trash: 'Çöp yağmuru', gold: 'Altın avı', relic: 'Özel eşya', mixed: 'Karışık' }[theme] || theme;
  }
}
