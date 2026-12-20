import { currentUser } from '../systems/accounts.js';
import {
  FRIEND_LIMIT, addFriend, friendPeer, friendRows, friendsOnline, removeFriend,
} from '../systems/friends.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';

/**
 * Arkadaşlar paneli (Y).
 *
 * Hesap adıyla arkadaş eklenir; liste çevrimiçi olanları üstte gösterir.
 * Çevrimiçi bir arkadaşa doğrudan özel mesaj gönderilebilir. Panel açıkken
 * liste 1,5 saniyede bir tazelenir; giriş kutusu yeniden çizilmez.
 */

const REFRESH_SECONDS = 1.5;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

export class FriendsUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('friends-panel');
    this.body = document.getElementById('friends-body');
    this.note = document.getElementById('friends-note');
    this.form = document.getElementById('friends-form');
    this.input = document.getElementById('friends-input');
    this.refreshAt = 0;

    document.querySelectorAll('[data-close="friends-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    this.form?.addEventListener('submit', (event) => {
      event.preventDefault();
      this.add();
    });
    this.body?.addEventListener('click', (event) => this.onClick(event));
    registerPanel('friends', () => this.close());
  }

  isOpen() {
    return !!this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.game.player) return;
    focusPanel('friends');
    this.panel?.classList.remove('hidden');
    this.render();
    setTimeout(() => this.input?.focus(), 40);
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('friends');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  /** Panel açıkken çevrimiçi durumu tazeler. */
  tick(dt) {
    if (!this.isOpen()) return;
    this.refreshAt -= dt;
    if (this.refreshAt > 0) return;
    this.refreshAt = REFRESH_SECONDS;
    this.render();
  }

  add() {
    const player = this.game.player;
    if (!player || !this.input) return;
    const value = this.input.value.trim();
    const result = addFriend(player, { user: value, name: value });
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.input.value = '';
    this.game.ui.toast(`${result.friend.user} arkadaş listene eklendi.`, 'good');
    this.game.chat?.system(`[Arkadaş] ${result.friend.user} listeye eklendi.`);
    this.game.save();
    this.render();
  }

  onClick(event) {
    const remove = event.target.closest?.('[data-friend-remove]');
    if (remove) {
      this.remove(remove.dataset.friendRemove);
      return;
    }
    const message = event.target.closest?.('[data-friend-message]');
    if (message) {
      this.message(message.dataset.friendMessage);
    }
  }

  remove(user) {
    const result = removeFriend(this.game.player, user);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.ui.toast(`${result.friend.name} arkadaş listenden çıkarıldı.`, 'warn');
    this.game.save();
    this.render();
  }

  message(user) {
    const peer = friendPeer(this.game, user);
    if (!peer) {
      this.game.ui.toast('Oyuncu şu an çevrimiçi değil; mesaj gönderilemez.', 'warn');
      return;
    }
    this.game.dmUI?.open(peer);
  }

  render() {
    const player = this.game.player;
    if (!this.body || !player) return;

    const online = friendsOnline(this.game);
    const rows = friendRows(player, online);
    const onlineCount = rows.filter((row) => row.online).length;
    const self = currentUser();

    if (this.note) {
      this.note.textContent = self
        ? `${self} hesabıyla giriş yapıldı · ${rows.length}/${FRIEND_LIMIT} arkadaş · ${onlineCount} çevrimiçi`
        : `Misafir oturumdasın; arkadaşlar hesap açınca ayrı saklanır · ${rows.length}/${FRIEND_LIMIT}`;
    }

    if (!rows.length) {
      this.body.innerHTML = `
        <div class="friends-empty">
          <p>Henüz arkadaşın yok.</p>
          <p class="micro-hint">Yukarıdaki kutuya arkadaşının hesap adını yazıp Ekle'ye bas. Çevrimiçi oyunculara sağ tıklayarak da ekleyebilirsin.</p>
        </div>
      `;
      return;
    }

    this.body.innerHTML = rows.map((row) => {
      const peer = row.online ? friendPeer(this.game, row.user) : null;
      const name = peer?.name || row.name;
      const meta = row.online
        ? `${peer?.clsName ? `${escapeHtml(peer.clsName)} · ` : ''}Sv ${escapeHtml(peer?.level ?? '—')} · çevrimiçi`
        : 'çevrimdışı';
      return `
        <div class="friends-row${row.online ? ' online' : ''}">
          <span class="fr-dot" aria-hidden="true"></span>
          <div class="fr-main">
            <div class="fr-name">${escapeHtml(name)} <span class="fr-account">@${escapeHtml(row.user)}</span></div>
            <div class="fr-meta">${meta}</div>
          </div>
          ${row.online
            ? `<button type="button" class="btn small" data-friend-message="${escapeHtml(row.user)}">Mesaj</button>`
            : ''}
          <button type="button" class="btn small ghost" data-friend-remove="${escapeHtml(row.user)}" aria-label="${escapeHtml(name)} arkadaş listesinden çıkar">Çıkar</button>
        </div>
      `;
    }).join('');
  }
}
