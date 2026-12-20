import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { addFriend, isFriend } from '../systems/friends.js';
import { dist } from '../utils.js';

/**
 * Oyuncuya sağ tıklanınca açılan hızlı menü: özel mesaj, grup daveti ve takas.
 *
 * Menü sahne üzerinde imlecin yanında belirir; başka bir yere tıklamak,
 * Escape veya sahne değişimi kapatır. Panel yöneticisine kayıtlıdır, böylece
 * envanter gibi bir panel açılınca kendiliğinden kapanır.
 */

export class PlayerMenuUI {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('player-menu');
    this.bot = null;
    this.onDocumentDown = (event) => {
      if (!this.isOpen()) return;
      if (this.el.contains(event.target)) return;
      this.close();
    };
    document.addEventListener('mousedown', this.onDocumentDown, true);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.close();
    });
    registerPanel('player-menu', () => this.close());
  }

  isOpen() {
    return !!this.el && !this.el.classList.contains('hidden');
  }

  close() {
    if (!this.el) return;
    this.el.classList.add('hidden');
    this.el.innerHTML = '';
    this.bot = null;
    blurPanel('player-menu');
  }

  open(bot, clientX, clientY) {
    const player = this.game.player;
    if (!this.el || !player || !bot || bot.state === 'dead') return;
    this.bot = bot;

    // Çevrimiçi oyuncular: grup ve takas henüz ağ üzerinde senkronize değil.
    const online = !!bot.online;
    const distance = Math.round(dist(player.x, player.y, bot.x, bot.y));
    const inParty = online ? false : this.game.party.isMember(bot);
    const partyFull = this.game.party.size() >= this.game.party.maxSize;
    const tooFar = distance > 900;

    this.el.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'pmenu-head';
    head.innerHTML = `
      <span class="pmenu-badge" style="color:${bot.color}">${bot.icon || '👤'}</span>
      <div class="pmenu-ident">
        <div class="pmenu-name">${bot.name}</div>
        <div class="pmenu-meta">${bot.clsName} · Sv ${bot.level} · ${distance} birim${online ? ' · çevrimiçi' : ''}</div>
      </div>
    `;
    this.el.appendChild(head);

    this.action('💬', 'Özel Mesaj', online ? 'Sunucu üzerinden gerçek oyuncuya yaz' : 'Birebir sohbet penceresi aç', false, () => {
      this.close();
      this.game.dmUI?.open(bot);
    });

    if (online && bot.account) {
      const added = isFriend(player, bot.account);
      this.action(
        added ? '★' : '☆',
        added ? 'Arkadaş Listende' : 'Arkadaş Ekle',
        added ? `@${bot.account} zaten listende` : `@${bot.account} hesabını arkadaş listene ekle`,
        added,
        () => {
          const result = addFriend(player, { user: bot.account, name: bot.name });
          if (!result.ok) this.game.ui.toast(result.message, 'warn');
          else {
            this.game.ui.toast(`${bot.name} arkadaş listene eklendi.`, 'good');
            this.game.save();
            this.game.friendsUI?.render();
          }
          this.close();
        },
      );
    }

    if (online) {
      this.action('👥', 'Gruba Davet Et', 'Çevrimiçi grup daveti henüz yok', true, () => {});
      this.action('🤝', 'Takas Teklif Et', 'Çevrimiçi takas henüz yok', true, () => {});
    } else {
      this.action(
        '👥',
        inParty ? 'Gruptan Çıkar' : 'Gruba Davet Et',
        inParty ? 'Oyuncu gruptan ayrılsın' : (partyFull ? 'Grup dolu (en fazla 4 kişi)' : '4 kişilik gruba katılsın'),
        !inParty && (partyFull || tooFar),
        () => {
          if (inParty) {
            this.game.party.kick(bot.id);
            this.game.ui.toast(`${bot.name} gruptan çıkarıldı.`, 'warn');
          } else {
            const result = this.game.party.invite(bot);
            if (!result.ok) this.game.ui.toast(result.message, 'warn');
          }
          this.close();
        },
      );

      this.action(
        '🤝',
        'Takas Teklif Et',
        tooFar ? 'Oyuncu takas için çok uzakta' : 'İki taraflı takas penceresi aç',
        tooFar,
        () => {
          this.close();
          this.game.tradeUI?.open(bot);
        },
      );
    }

    this.el.classList.remove('hidden');
    this.position(clientX, clientY);
    focusPanel('player-menu');
  }

  action(glyph, label, hint, disabled, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pmenu-action';
    button.disabled = !!disabled;
    button.innerHTML = `
      <span class="pmenu-glyph">${glyph}</span>
      <span class="pmenu-label">
        <b>${label}</b>
        <small>${hint}</small>
      </span>
    `;
    button.addEventListener('click', onClick);
    this.el.appendChild(button);
  }

  position(x, y) {
    const rect = this.el.getBoundingClientRect();
    const left = Math.max(8, Math.min(x, window.innerWidth - rect.width - 10));
    const top = Math.max(8, Math.min(y, window.innerHeight - rect.height - 10));
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
  }
}
