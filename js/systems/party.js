import { CLASSES } from '../data/classes.js';
import { dist } from '../utils.js';

export class PartySystem {
  constructor(game) {
    this.game = game;
    this.maxSize = 4;
  }

  get player() {
    return this.game.player;
  }

  memberIds() {
    return this.player?.party || [];
  }

  members() {
    const bots = this.game.bots.bots;
    return this.memberIds()
      .map((id) => bots.find((bot) => bot.id === id))
      .filter((bot) => bot && bot.state !== 'dead');
  }

  isMember(bot) {
    return this.memberIds().includes(bot.id);
  }

  size() {
    return 1 + this.members().length;
  }

  /**
   * Grup başına deneyim payı: her ek üye %8, en fazla %24.
   * Bonus grup *kadrosuna* göre hesaplanır; bir üye ölünce bonus aniden
   * düşmez (oyuncu savaşın ortasında cezalandırılmaz).
   */
  xpBonus() {
    return Math.min(24, Math.max(0, this.memberIds().length) * 8);
  }

  /** Grubu dağıtır: tüm botlar ayrılır. */
  disband() {
    if (this.size() <= 1) return { ok: false, message: 'Dağıtılacak bir grup yok.' };
    this.leaveAll();
    this.game.chat.system('Grup dağıtıldı.');
    this.game.ui.toast('Grup dağıtıldı.', 'warn');
    return { ok: true };
  }

  nearby(radius = 900) {
    const player = this.player;
    if (!player) return [];
    return this.game.bots.bots.filter((bot) =>
      bot.state !== 'dead'
      && !bot.partyId
      // Aynı koordinatlar farklı sahnelerde olabilir; davet listesi yalnızca
      // oyuncunun bulunduğu sahnenin botlarını göstermeli.
      && bot.sceneId === this.game.sceneId
      && dist(player.x, player.y, bot.x, bot.y) <= radius);
  }

  invite(bot) {
    const player = this.player;
    if (!player || !bot) return { ok: false, message: 'Davet edilecek oyuncu bulunamadı.' };
    if (bot.partyId) return { ok: false, message: 'Bu oyuncu zaten bir grupta.' };
    if (this.size() >= this.maxSize) return { ok: false, message: 'Grup dolu (en fazla 4 kişi).' };
    if (bot.state === 'dead') return { ok: false, message: 'Bu oyuncu şu an yenilmiş durumda.' };
    if (bot.sceneId !== this.game.sceneId) return { ok: false, message: 'Bu oyuncu başka bir bölgede.' };
    if (dist(player.x, player.y, bot.x, bot.y) > 950) return { ok: false, message: 'Oyuncu çok uzakta.' };

    // Davet edilen bot oyuncunun seviyesine yaklaşır (en fazla 4 seviye geride):
    // geç oyunda gruba katılan Sv10 bot tamamen dekor kalmasın.
    const catchUp = Math.max(1, Math.min(60, player.level - 4));
    const leveled = bot.level < catchUp;
    if (leveled) {
      bot.level = catchUp;
      this.game.bots.applyStats(bot);
      bot.hp = bot.maxHp;
    }

    player.party.push(bot.id);
    bot.partyId = 'player';
    bot.target = null;
    bot.state = 'idle';
    bot.wanderTimer = 0;
    this.game.chat.system(`${bot.name} gruba katıldı. (${CLASSES[bot.cls].name}, Sv ${bot.level})`);
    if (leveled) this.game.chat.system(`${bot.name} grubun tecrübesiyle ${bot.level}. seviyeye yükseldi.`);
    this.game.ui.toast(`${bot.name} gruba katıldı.`, 'good');
    this.game.partyUI.refresh();
    return { ok: true };
  }

  kick(botId) {
    const player = this.player;
    if (!player) return;
    const bot = this.game.bots.bots.find((entry) => entry.id === botId);
    player.party = player.party.filter((id) => id !== botId);
    if (bot) {
      bot.partyId = null;
      bot.target = null;
      bot.state = 'idle';
      this.game.chat.system(`${bot.name} gruptan ayrıldı.`);
    }
    this.game.partyUI.refresh();
  }

  leaveAll() {
    for (const id of [...this.memberIds()]) this.kick(id);
  }

  memberList() {
    const bots = this.game.bots.bots;
    return this.memberIds()
      .map((id) => bots.find((bot) => bot.id === id))
      .filter(Boolean);
  }

  mostInjured(radius = 420) {
    const player = this.player;
    if (!player) return null;
    const candidates = [{ kind: 'player', ref: player, ratio: player.hp / player.stats.maxHp }];
    for (const bot of this.members()) {
      if (dist(player.x, player.y, bot.x, bot.y) > radius) continue;
      candidates.push({ kind: 'bot', ref: bot, ratio: bot.hp / bot.maxHp });
    }
    candidates.sort((a, b) => a.ratio - b.ratio);
    return candidates[0] || null;
  }
}
