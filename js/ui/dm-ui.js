import { blurPanel, focusPanel, registerPanel } from './panels.js';

/**
 * Oyuncularla birebir sohbet penceresi.
 *
 * Sohbet geçmişi `SocialSystem` içinde tutulur; bu sınıf yalnızca gösterir ve
 * gönderir. Bot cevabı geldiğinde pencere açıksa listeye düşer, kapalıysa
 * bildirim olarak görünür.
 */

export class DmUI {
  constructor(game) {
    this.game = game;
    this.modal = document.getElementById('dm-modal');
    this.nameEl = document.getElementById('dm-name');
    this.metaEl = document.getElementById('dm-meta');
    this.iconEl = document.getElementById('dm-icon');
    this.logEl = document.getElementById('dm-log');
    this.form = document.getElementById('dm-form');
    this.input = document.getElementById('dm-input');
    this.bot = null;

    document.querySelectorAll('[data-close="dm-modal"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.send();
    });
    this.input.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      this.close();
    });
    registerPanel('dm', () => this.close());
  }

  isOpen() {
    return !!this.modal && !this.modal.classList.contains('hidden');
  }

  isOpenFor(bot) {
    return this.isOpen() && !!bot && this.bot?.id === bot.id;
  }

  open(bot) {
    if (!bot || !this.modal) return;
    focusPanel('dm');
    this.bot = bot;
    this.game.social.openThread(bot);
    this.modal.classList.remove('hidden');
    this.render();
    setTimeout(() => this.input?.focus(), 40);
  }

  close() {
    if (!this.modal) return;
    this.modal.classList.add('hidden');
    blurPanel('dm');
    this.bot = null;
  }

  send() {
    const text = this.input.value.trim();
    if (!text || !this.bot) return;
    this.input.value = '';
    this.game.social.send(this.bot, text);
    this.render();
    this.input.focus();
  }

  render() {
    const bot = this.bot;
    if (!bot || !this.logEl) return;
    this.iconEl.textContent = bot.icon;
    this.iconEl.style.color = bot.color;
    this.nameEl.textContent = bot.name;
    this.metaEl.textContent = `${bot.clsName} · Sv ${bot.level}`;

    const thread = this.game.social.thread(bot);
    const stick = this.logEl.scrollTop + this.logEl.clientHeight >= this.logEl.scrollHeight - 24;
    this.logEl.innerHTML = '';
    for (const message of thread.messages) {
      const line = document.createElement('div');
      line.className = `dm-line ${message.from === 'me' ? 'me' : 'them'}`;
      const who = document.createElement('span');
      who.className = 'dm-who';
      who.textContent = message.from === 'me' ? 'Sen' : bot.name;
      const body = document.createElement('span');
      body.className = 'dm-text';
      body.textContent = message.text;
      line.appendChild(who);
      line.appendChild(body);
      this.logEl.appendChild(line);
    }
    if (stick) this.logEl.scrollTop = this.logEl.scrollHeight;
  }
}
