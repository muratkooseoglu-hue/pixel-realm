import { CLASSES } from '../data/classes.js';
import { dist } from '../utils.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';

export class PartyUI {
  constructor(game) {
    this.game = game;
    this.modal = document.getElementById('party-modal');
    this.listEl = document.getElementById('party-list');
    this.nearbyEl = document.getElementById('party-nearby');
    this.sizeEl = document.getElementById('party-size');
    this.bonusEl = document.getElementById('party-bonus');
    document.querySelectorAll('[data-close="party-modal"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    document.getElementById('btn-party-disband')?.addEventListener('click', () => {
      const result = this.game.party.disband();
      if (!result.ok) this.game.ui.toast(result.message, 'warn');
      this.render();
    });
    registerPanel('party', () => this.close());
  }

  isOpen() {
    return !this.modal.classList.contains('hidden');
  }

  open() {
    focusPanel('party');
    if (!this.game.player) return;
    this.modal.classList.remove('hidden');
    this.render();
  }

  close() {
    this.modal.classList.add('hidden');
    blurPanel('party');
  }

  refresh() {
    if (this.isOpen()) this.render();
    this.game.hud.refreshPartyFrame();
  }

  render() {
    const game = this.game;
    const player = game.player;
    if (!player) return;

    this.sizeEl.textContent = `${game.party.size()}/4`;
    if (this.bonusEl) {
      const bonus = game.party.xpBonus();
      this.bonusEl.textContent = bonus ? `+%${bonus} XP` : '';
      this.bonusEl.classList.toggle('hidden', !bonus);
    }
    this.listEl.innerHTML = '';

    const selfRow = document.createElement('div');
    selfRow.className = 'party-row self';
    selfRow.innerHTML = `
      <div class="pr-icon" style="color:${CLASSES[player.cls].color}">${CLASSES[player.cls].icon}</div>
      <div class="pr-info">
        <div class="pr-name">${player.name} <span class="lvl">Sv ${player.level}</span></div>
        <div class="pr-meta">${CLASSES[player.cls].name} · Sen</div>
        <div class="pr-hp"><div style="width:${Math.max(0, (player.hp / player.stats.maxHp) * 100)}%"></div></div>
      </div>
    `;
    this.listEl.appendChild(selfRow);

    const members = game.party.memberList();
    if (!members.length) {
      const hint = document.createElement('p');
      hint.className = 'party-hint';
      hint.textContent = 'Henüz grup üyen yok. Sağdaki yakın oyunculardan davet göndererek 4 kişilik grup kurabilirsin.';
      this.listEl.appendChild(hint);
    }
    for (const bot of members) {
      const row = document.createElement('div');
      row.className = 'party-row';
      row.innerHTML = `
        <div class="pr-icon" style="color:${bot.color}">${bot.icon}</div>
        <div class="pr-info">
          <div class="pr-name">${bot.name} <span class="lvl">Sv ${bot.level}</span></div>
          <div class="pr-meta">${bot.clsName}${bot.cls === 'healer' ? ' · Şifacı' : ''}${bot.state === 'dead' ? ' · Yenildi' : ''}</div>
          <div class="pr-hp"><div style="width:${Math.max(0, (bot.hp / bot.maxHp) * 100)}%"></div></div>
        </div>
      `;
      const kick = document.createElement('button');
      kick.className = 'btn small ghost';
      kick.textContent = 'Çıkar';
      kick.addEventListener('click', () => {
        game.party.kick(bot.id);
        this.render();
      });
      row.appendChild(kick);
      this.listEl.appendChild(row);
    }

    this.nearbyEl.innerHTML = '';
    const nearby = game.party.nearby(950).sort((a, b) =>
      dist(player.x, player.y, a.x, a.y) - dist(player.x, player.y, b.x, b.y));
    if (!nearby.length) {
      this.nearbyEl.innerHTML = '<p class="party-hint">Yakında davet edilebilecek yoldaş yok. Çevrimiçi oyuncuların üstüne sağ tıklayarak özel mesaj atabilirsin; grup daveti çevrimiçi oyuncularda henüz desteklenmiyor.</p>';
    }
    for (const bot of nearby) {
      const row = document.createElement('div');
      row.className = 'party-row';
      const hpRatio = Math.max(0, (bot.hp / bot.maxHp) * 100);
      row.innerHTML = `
        <div class="pr-icon" style="color:${bot.color}">${bot.icon}</div>
        <div class="pr-info">
          <div class="pr-name">${bot.name} <span class="lvl">Sv ${bot.level}</span></div>
          <div class="pr-meta">${bot.clsName} · ${Math.round(dist(player.x, player.y, bot.x, bot.y))} birim</div>
          <div class="pr-hp"><div style="width:${hpRatio}%"></div></div>
        </div>
      `;
      const invite = document.createElement('button');
      invite.className = 'btn small primary';
      invite.textContent = 'Davet Et';
      invite.disabled = game.party.size() >= 4;
      invite.addEventListener('click', () => {
        const result = game.party.invite(bot);
        if (!result.ok) {
          game.ui.toast(result.message, 'warn');
          return;
        }
        this.render();
      });
      row.appendChild(invite);
      this.nearbyEl.appendChild(row);
    }

    // Çevrimiçi oyuncular: sunucudan gelen gerçek kişiler. Grup/takas ağ
    // üzerinde senkronize olmadığı için yalnızca mesaj düğmesi sunulur.
    const remotes = (game.net?.remotePlayers || [])
      .filter((remote) => remote && remote.id)
      .map((remote) => ({
        ...remote,
        x: remote.x ?? remote.tx ?? 0,
        y: remote.y ?? remote.ty ?? 0,
        offline: !!remote.sceneId && remote.sceneId !== game.sceneId,
      }))
      .filter((remote) => !remote.offline)
      .sort((a, b) => dist(player.x, player.y, a.x, a.y) - dist(player.x, player.y, b.x, b.y));
    if (remotes.length) {
      const head = document.createElement('p');
      head.className = 'party-hint';
      head.textContent = `Çevrimiçi oyuncular (${remotes.length}) — mesaj gönderebilirsin; grup daveti henüz ağ üzerinde yok.`;
      this.nearbyEl.appendChild(head);
    }
    for (const remote of remotes) {
      const row = document.createElement('div');
      row.className = 'party-row remote';
      row.innerHTML = `
        <div class="pr-icon" style="color:${remote.color || '#7dd3fc'}">👤</div>
        <div class="pr-info">
          <div class="pr-name">${remote.name || 'Gezgin'} <span class="lvl">Sv ${remote.level || 1}</span> <span class="tag online-tag">Çevrimiçi</span></div>
          <div class="pr-meta">${remote.clsName || 'Gezgin'} · ${Math.round(dist(player.x, player.y, remote.x, remote.y))} birim</div>
        </div>
      `;
      const message = document.createElement('button');
      message.className = 'btn small';
      message.textContent = 'Mesaj';
      message.addEventListener('click', () => {
        this.game.dmUI?.open({ ...remote, online: true, icon: '👤' });
      });
      row.appendChild(message);
      this.nearbyEl.appendChild(row);
    }
  }
}
