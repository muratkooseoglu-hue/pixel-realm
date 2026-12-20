import { LOG_FILTERS, channelMatches, matchesFilter, messageChannel } from '../systems/log-filter.js';
import { HUNT_SPOTS } from '../data/hunt-spots.js';
import { nearestSpot, ownsSpotUnique, spotDetail, spotState } from '../systems/hunt.js';

export class ChatUI {
  constructor(chat, game) {
    this.chat = chat;
    this.game = game;
    this.log = document.getElementById('chat-log');
    this.form = document.getElementById('chat-form');
    this.input = document.getElementById('chat-input');
    this.filter = 'all';

    chat.onMessage((message) => this.append(message));
    this.buildFilter();

    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.send();
    });
  }

  /** Günlük süzgeci: kanal seçimi yalnızca görünürlüğü değiştirir. */
  buildFilter() {
    const head = this.log?.parentElement?.querySelector('.chat-head');
    if (!head || document.getElementById('chat-filter')) return;
    const select = document.createElement('select');
    select.id = 'chat-filter';
    select.className = 'chat-filter';
    select.title = 'Günlüğü türe göre süz (savaş, ganimet, seviye…)';
    select.setAttribute('aria-label', 'Sohbet günlüğü süzgeci');
    for (const filter of LOG_FILTERS) {
      const option = document.createElement('option');
      option.value = filter.id;
      option.textContent = filter.label;
      select.appendChild(option);
    }
    select.addEventListener('change', () => {
      this.filter = select.value;
      this.applyFilter();
    });
    head.appendChild(select);
  }

  /** Seçili kanala uymayan satırları gizler; geçmiş silinmez. */
  applyFilter() {
    if (!this.log) return;
    for (const line of this.log.children) {
      line.classList.toggle('is-filtered', !channelMatches(line.dataset.channel, this.filter));
    }
    this.log.scrollTop = this.log.scrollHeight;
  }

  append(message) {
    const prefixes = {
      system: 'Sistem',
      market: 'Pazar',
      loot: 'Sistem',
      level: 'Sistem',
      player: 'Sen',
      bot: '',
    };
    const prefix = prefixes[message.type];

    const line = document.createElement('div');
    line.className = `chat-line ${message.type}`;
    line.dataset.channel = messageChannel(message);
    if (!matchesFilter(message, this.filter)) line.classList.add('is-filtered');

    if (prefix) {
      const tag = document.createElement('span');
      tag.className = 'chat-system-prefix';
      tag.textContent = `[${prefix}]`;
      line.appendChild(tag);
      line.appendChild(document.createTextNode(' '));
    }

    const body = document.createElement('span');
    body.textContent = message.text;
    line.appendChild(body);

    this.log.appendChild(line);
    while (this.log.children.length > 110) {
      this.log.removeChild(this.log.firstChild);
    }
    if (!line.classList.contains('is-filtered')) this.log.scrollTop = this.log.scrollHeight;
  }

  send() {
    const text = this.input.value.trim();
    if (!text) return;
    const player = this.game.player;
    if (!player) return;
    this.input.value = '';
    this.input.blur();
    // Eğik çizgi komutları sohbete gitmez, yerel olarak yanıtlanır.
    if (text.startsWith('/')) {
      this.command(text);
      return;
    }
    this.game.chat.player(`${player.name}: ${text}`);
    this.game.onPlayerChat(text);
  }

  command(text) {
    const game = this.game;
    const player = game.player;
    const [raw, ...rest] = text.slice(1).split(/\s+/);
    const cmd = String(raw || '').toLowerCase();
    const rest_ = rest.join(' ').trim();

    if (['yardim', 'help', '?'].includes(cmd)) {
      game.chat.system('Komutlar: /zaman · /kim · /zar [yüz] · /konum · /av · /yardim');
      return;
    }
    if (['zaman', 'time'].includes(cmd)) {
      const hour = game.hour ?? 12;
      const hh = String(Math.floor(hour)).padStart(2, '0');
      const mm = String(Math.floor((hour % 1) * 60)).padStart(2, '0');
      const zone = game.currentZone?.()?.name || 'Bilinmeyen bölge';
      game.chat.system(`Saat ${hh}:${mm} · ${zone}`);
      return;
    }
    if (['kim', 'who'].includes(cmd)) {
      const online = (game.net?.remotePlayers || []).filter((r) => r && r.id);
      const nearby = game.party?.nearby?.(1_000) || [];
      const parts = [];
      if (online.length) parts.push(`çevrimiçi: ${online.map((r) => `${r.name} (Sv ${r.level || 1})`).join(', ')}`);
      if (nearby.length) parts.push(`yakındaki yoldaşlar: ${nearby.map((b) => `${b.name} (Sv ${b.level})`).join(', ')}`);
      game.chat.system(parts.length ? parts.join(' · ') : 'Bu bölgede başka oyuncu görünmüyor.');
      return;
    }
    if (['zar', 'roll', 'dice'].includes(cmd)) {
      const sides = Math.max(2, Math.min(1000, Number(rest_) || 100));
      const value = 1 + Math.floor(Math.random() * sides);
      game.chat.system(`🎲 ${player.name} zar attı: ${value} / ${sides}`);
      return;
    }
    if (['konum', 'pos', 'nerede'].includes(cmd)) {
      game.chat.system(`Konum: ${Math.round(player.x)}, ${Math.round(player.y)} · ${game.sceneId}`);
      return;
    }
    if (['av', 'hunt', 'alan'].includes(cmd)) {
      const near = nearestSpot(HUNT_SPOTS, game.sceneId, player.x, player.y);
      if (!near) {
        game.chat.system('Bu bölgede av alanı yok. Ormana, harabelere, küle veya donmuş yarığa git.');
        return;
      }
      const spot = near.spot;
      const state = spotState(player.progress, spot.id);
      const detail = spotDetail(spot, state, { owned: ownsSpotUnique(player, spot.id) });
      const where = near.inside ? 'alanın içindesin' : `${near.distance} px uzakta`;
      game.chat.system(`[Av] ${spot.name} · Sv ${spot.level[0]}–${spot.level[1]} · ${where} · ${detail.toBoss === 0 ? 'boss tetiğinde' : `${detail.toBoss} av sonra boss`} · Son boss: ${detail.lastBoss}`);
      if (detail.hint) game.chat.system(`[Av] İpucu: ${detail.hint}`);
      return;
    }
    game.chat.system(`Bilinmeyen komut: /${cmd} — /yardim yaz.`);
  }
}
