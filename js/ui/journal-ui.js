import { SITE_TYPES, DISCOVERY_SITES } from '../systems/exploration.js';
import { ZONES } from '../data/regions.js';
import { hasDiscovered } from '../systems/progress.js';
import { EGGS } from '../systems/eggs.js';
import { LAIR_TYPES } from '../systems/lairs.js';
import { sortTitles } from '../data/titles.js';
import { icon } from './icons.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';

const TABS = [
  { id: 'explore', label: 'Keşif' },
  { id: 'expedition', label: 'Sefer' },
  { id: 'daily', label: 'Günlük' },
  { id: 'mile', label: 'Kilometre' },
  { id: 'titles', label: 'Unvanlar' },
];

export class JournalUI {
  constructor(game) {
    this.game = game;
    this.tab = 'explore';
    this.panel = document.getElementById('journal-panel');
    this.body = document.getElementById('journal-body');
    this.tabs = document.getElementById('journal-tabs');
    this.summary = document.getElementById('journal-summary');
    this.titleEl = document.getElementById('journal-title');
    this.bind();
    registerPanel('journal', () => this.close());
  }

  bind() {
    document.getElementById('btn-journal')?.addEventListener('click', () => this.toggle());
    this.tabs?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-jtab]');
      if (!button) return;
      this.tab = button.dataset.jtab;
      this.renderTabs();
      this.renderBody();
    });
    this.body?.addEventListener('click', (event) => {
      const claim = event.target.closest('[data-claim]');
      if (claim) {
        this.game.dailies.claim(claim.dataset.claim);
        this.renderBody();
        return;
      }
      const title = event.target.closest('[data-title]');
      if (title) {
        const player = this.game.player;
        if (!player) return;
        player.progress.activeTitle = title.dataset.title;
        this.game.hud.refresh();
        this.game.save();
        this.renderBody();
      }
    });
  }

  isOpen() {
    return this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    focusPanel('journal');
    this.panel?.classList.remove('hidden');
    this.refresh();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('journal');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  refresh() {
    if (!this.isOpen()) return;
    this.renderTabs();
    this.renderBody();
    this.renderSummary();
  }

  renderSummary() {
    if (!this.summary) return;
    const player = this.game.player;
    if (!player) return;
    const progress = this.game.exploration.progress();
    const title = player.progress.activeTitle ? ` · ${player.progress.activeTitle}` : '';
    this.summary.textContent = `Keşif %${progress.percent} (${progress.found}/${progress.total}) · ${progress.points} puan${title}`;
  }

  renderTabs() {
    if (!this.tabs) return;
    this.tabs.querySelectorAll('[data-jtab]').forEach((button) => {
      button.classList.toggle('active', button.dataset.jtab === this.tab);
    });
  }

  renderBody() {
    if (!this.body) return;
    const player = this.game.player;
    if (!player) return;
    if (this.tab === 'explore') this.body.innerHTML = this.exploreHtml(player);
    else if (this.tab === 'expedition') this.body.innerHTML = this.expeditionHtml();
    else if (this.tab === 'daily') this.body.innerHTML = this.dailyHtml();
    else if (this.tab === 'mile') this.body.innerHTML = this.milestoneHtml();
    else this.body.innerHTML = this.titlesHtml(player);
  }

  exploreHtml(player) {
    const rows = [];
    for (const zone of Object.values(ZONES)) {
      const sites = DISCOVERY_SITES.filter((site) => site.region === zone.id);
      if (!sites.length) continue;
      const found = sites.filter((site) => hasDiscovered(player, site.id)).length;
      const here = this.game.sceneId === zone.id;
      const unlocked = (player.progress?.waystones || []).includes(zone.id);
      // Henüz girilmemiş bölgelerin adı ve içeriği gösterilmez.
      if (!here && !unlocked && found === 0) continue;
      rows.push(`<div class="j-zone"><span class="j-zone-name">${here || unlocked ? zone.name : 'Keşfedilen bölge'}</span><span class="j-zone-count">${found}/${sites.length}</span></div>`);
      for (const site of sites) {
        const known = hasDiscovered(player, site.id);
        const type = SITE_TYPES[site.type];
        rows.push(`
          <div class="j-site ${known ? 'found' : 'unknown'}">
            <span class="j-icon" style="color:${type.color}">${known ? type.icon : '·'}</span>
            <div class="j-text">
              <div class="j-name">${known ? site.name : 'Keşfedilmemiş ' + type.label.toLowerCase()}</div>
              <div class="j-sub">${known ? site.lore : 'Bu bölgede bir iz var. Yaklaş ve E ile keşfet.'}</div>
            </div>
            <span class="j-pts">${known ? `+${site.points}` : '?'}</span>
          </div>
        `);
      }
    }
    const eggsFound = player.progress.eggs.length;
    rows.push(`<div class="j-divider">Sırlar · ${eggsFound}/${EGGS.length + LAIR_TYPES.length} keşif</div>`);
    for (const egg of EGGS) {
      const found = player.progress.eggs.includes(egg.id);
      rows.push(`
        <div class="j-site ${found ? 'found' : 'unknown'}">
          <span class="j-icon" style="color:#c084fc">${found ? '🥚' : '·'}</span>
          <div class="j-text">
            <div class="j-name">${found ? egg.name : 'Gizli sır'}</div>
            <div class="j-sub">${found ? `Sır çözüldü — ${egg.title || egg.name}.` : egg.hint}</div>
          </div>
        </div>
      `);
    }

    // Gizli inler: yalnızca bulunmuş türler ortaya çıkar; bulunmamışlar için
    // yalnızca bölgenin ipucu gösterilir (keşif sürprizi korunur).
    const lairState = player.progress.lairs || { clears: 0, types: [] };
    const clearedTypes = lairState.types || [];
    const hiddenTypes = LAIR_TYPES.filter((lair) => lair.scene === this.game.sceneId);
    const foundElsewhere = LAIR_TYPES.filter((lair) => lair.scene !== this.game.sceneId
      && clearedTypes.includes(lair.id));
    const listed = [...hiddenTypes, ...foundElsewhere];
    if (listed.length) {
      rows.push(`<div class="j-divider">Gizli İnler · ${lairState.clears || 0} temizlendi</div>`);
      for (const lair of listed) {
        const found = clearedTypes.includes(lair.id);
        rows.push(`
          <div class="j-site ${found ? 'found' : 'unknown'}">
            <span class="j-icon" style="color:${found ? lair.color : '#64748b'}">${found ? '⛰' : '·'}</span>
            <div class="j-text">
              <div class="j-name">${found ? lair.name : 'Gizli in'}</div>
              <div class="j-sub">${found ? `Temizlendi — ${lair.title} unvanı.` : lair.hint}</div>
            </div>
          </div>
        `);
      }
    }
    return rows.join('');
  }

  expeditionHtml() {
    const list = this.game.expeditions?.list?.() || [];
    if (!list.length) return '<p class="micro-hint">Sefer bulunamadı.</p>';
    const done = list.filter((entry) => entry.done).length;
    const rows = [`<div class="j-divider">Bölge seferleri · ${done}/${list.length} tamamlandı</div>`];
    for (const expedition of list) {
      const total = expedition.steps.length;
      const here = this.game.sceneId === expedition.zone;
      rows.push(`
        <div class="j-exp ${expedition.done ? 'done' : here ? 'active' : ''}">
          <div class="j-exp-head">
            <span class="j-exp-chapter">${expedition.chapter}</span>
            <span class="j-exp-zone">${ZONES[expedition.zone]?.name || expedition.zone}</span>
          </div>
          <div class="j-exp-title">${expedition.title}</div>
          <div class="j-exp-tag">${expedition.tagline}</div>
          <div class="j-bar"><div style="width:${Math.round((expedition.index / total) * 100)}%"></div></div>
          <div class="j-exp-steps">
            ${expedition.steps.map((step, index) => {
              const state = expedition.done || index < expedition.index ? 'done' : index === expedition.index ? 'current' : 'locked';
              return `<div class="j-exp-step ${state}">
                <span class="j-exp-mark">${state === 'done' ? '✓' : state === 'current' ? '◆' : '·'}</span>
                <span class="j-exp-name">${step.title}</span>
              </div>`;
            }).join('')}
          </div>
          ${expedition.done
            ? '<div class="j-exp-reward ok">Sefer tamamlandı — bölge unvanı kazanıldı.</div>'
            : `<div class="j-exp-reward">Ödül: ${expedition.reward.gold || 0} altın · ${expedition.reward.xp || 0} XP${expedition.reward.title ? ` · ${expedition.reward.title} unvanı` : ''}</div>`}
          ${!expedition.done && here && expedition.steps[expedition.index]
            ? `<div class="j-exp-hint">${expedition.steps[expedition.index].hint}</div>`
            : ''}
        </div>
      `);
    }
    rows.push('<p class="micro-hint">Sefer adımları keşif ve boss hedeflerinden oluşur. Sıradaki adım dünyada elmas işaretiyle gösterilir.</p>');
    return rows.join('');
  }

  dailyHtml() {
    const snapshot = this.game.dailies.snapshot();
    const rows = ['<div class="j-divider">Bugünün hedefleri · 3 hedef</div>'];
    for (const quest of snapshot.quests) {
      const percent = Math.min(100, Math.round((quest.amount / quest.target) * 100));
      const state = quest.claimed ? 'Alındı' : quest.done ? 'Ödülü al' : `${quest.amount}/${quest.target}`;
      rows.push(`
        <div class="j-quest ${quest.claimed ? 'done' : quest.done ? 'ready' : ''}">
          <span class="j-icon">${quest.icon}</span>
          <div class="j-text">
            <div class="j-name">${quest.title}</div>
            <div class="j-bar"><div style="width:${percent}%"></div></div>
            <div class="j-sub">${quest.label} · ${state} · ${quest.reward.gold || 0} ${icon('gold')} / ${quest.reward.xp || 0} XP</div>
          </div>
          ${quest.done && !quest.claimed ? `<button class="btn small primary" data-claim="${quest.id}">Al</button>` : ''}
        </div>
      `);
    }
    return rows.join('');
  }

  milestoneHtml() {
    const snapshot = this.game.dailies.snapshot();
    return snapshot.milestones.map((milestone) => {
      const percent = Math.min(100, Math.round((milestone.value / milestone.target) * 100));
      return `
        <div class="j-quest ${milestone.done ? 'done' : ''}">
          <span class="j-icon">${milestone.done ? '✅' : '◆'}</span>
          <div class="j-text">
            <div class="j-name">${milestone.label}</div>
            <div class="j-bar"><div style="width:${percent}%"></div></div>
            <div class="j-sub">${milestone.desc} · ${milestone.value}/${milestone.target} · ${milestone.reward.gold} ${icon('gold')}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  titlesHtml(player) {
    const active = player.progress.activeTitle;
    const titles = sortTitles(player.progress.titles);
    const rows = [];
    if (!titles.length) {
      rows.push('<p class="micro-hint">Henüz unvan kazanmadın. Keşif noktalarını bul, sırları çöz, kilometre taşlarını tamamla.</p>');
    }
    let lastTier = null;
    for (const title of titles) {
      if (title.tier !== lastTier) {
        rows.push(`<div class="j-divider">${title.label} · ${title.rank}</div>`);
        lastTier = title.tier;
      }
      const on = active === title.name;
      rows.push(`
        <button class="j-title tier-${title.tier} ${on ? 'active' : ''}" data-title="${title.name}">
          <span class="j-title-emblem">${title.glyph}</span>
          <span class="j-title-text">
            <span class="j-title-name">${title.name}</span>
            <span class="j-title-src">${title.source}</span>
          </span>
          <span class="j-title-state">${on ? 'Seçili' : 'Seç'}</span>
        </button>
      `);
    }
    if (titles.length) {
      rows.push('<p class="micro-hint">Seçtiğin unvan karakterinin üstünde amblem olarak görünür. Unvan ne kadar zorsa amblem o kadar süslüdür.</p>');
    }
    return rows.join('');
  }
}
