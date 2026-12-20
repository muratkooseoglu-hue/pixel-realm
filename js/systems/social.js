import { CHAT_REPLIES } from '../data/names.js';
import { pick, rand } from '../utils.js';

/**
 * Oyuncular arası özel mesaj (DM) sistemi.
 *
 * Sohbetler oturum boyunca bellekte tutulur; kayıt şeması değişmez. Botlar
 * gelen mesajı anahtar kelimesine göre kısa bir cevapla yanıtlar, böylece
 * sağ tık menüsünden açılan pencere gerçek bir sohbet gibi çalışır.
 */

const DM_REPLY_BANK = {
  selam: [
    'Selam! Ne haber, avlar nasıl gidiyor?',
    'Selam, iyi avlar! Kasabada mı takılıyorsun?',
    'Merhaba! Birlikte avlanacak birini arıyordum.',
  ],
  grup: [
    'Grubumda yer var, davet at.',
    'Grup kurarsan seve seve gelirim.',
    'Birlikte avlanmak iyi olur; davet gönder.',
  ],
  takas: [
    'Takasa açığım, ne teklif ediyorsun?',
    'Çantamdaki eşyalara bakabilirsin, takas penceresini aç.',
    'Eşya takası olur; dengeli bir teklif getir.',
  ],
  nerede: [
    'Kasabadayım, meydanda takılıyorum.',
    'Şu an kasabadayım; harabelere çıkmayı düşünüyorum.',
    'Meydandayım, gelince görüşürüz.',
  ],
  seviye: [
    'Seviyem iş görür, birlikte avlanabiliriz.',
    'Yeni seviye atladım sayılır, gücüm yerinde.',
  ],
  yardim: [
    'Canın azsa kasabadaki ateşin yanında dinlen.',
    'Zorlanırsan iksir taşı, sonra birlikte gidelim.',
  ],
  default: [
    ...CHAT_REPLIES,
    'Anladım, haber ver.',
    'Müsait olunca birlikte gidelim.',
    'İyi, o zaman görüşürüz.',
  ],
};

function replyFor(text) {
  const lower = String(text || '').toLocaleLowerCase('tr');
  if (/selam|merhaba|hey|slm|naber/.test(lower)) return pick(DM_REPLY_BANK.selam);
  if (/grup|parti|davet|birlikte/.test(lower)) return pick(DM_REPLY_BANK.grup);
  if (/takas|trade|eşya|sat|alır/.test(lower)) return pick(DM_REPLY_BANK.takas);
  if (/nerede|konum|harita|kasaba/.test(lower)) return pick(DM_REPLY_BANK.nerede);
  if (/seviye|level|kaç/.test(lower)) return pick(DM_REPLY_BANK.seviye);
  if (/can|iksir|yardım|yardim|zor/.test(lower)) return pick(DM_REPLY_BANK.yardim);
  return pick(DM_REPLY_BANK.default);
}

export class SocialSystem {
  constructor(game) {
    this.game = game;
    this.threads = new Map();
  }

  /**
   * Bir oyuncuyla olan sohbet dizisi. Botlarda ilk açılışta kısa bir
   * karşılama eklenir; çevrimiçi oyuncularda dizi boş başlar (uydurma mesaj yok).
   */
  thread(bot) {
    if (!this.threads.has(bot.id)) {
      this.threads.set(bot.id, {
        botId: bot.id,
        messages: bot.online ? [] : [
          {
            from: 'them',
            text: `Selam ${this.game.player?.name || 'gezgin'}! Bir şey lazım olursa yaz.`,
            time: Date.now(),
          },
        ],
        unread: 0,
      });
    }
    return this.threads.get(bot.id);
  }

  openThread(bot) {
    const thread = this.thread(bot);
    thread.unread = 0;
    return thread;
  }

  send(bot, text) {
    const clean = String(text || '').trim().slice(0, 180);
    if (!bot || !clean) return { ok: false };
    // Çevrimiçi oyuncu: mesaj sunucu üzerinden karşı tarafa iletilir.
    if (bot.online) {
      if (!this.game.net?.sendDm(bot.id, clean)) {
        this.game.ui?.toast('Çevrimiçi bağlantı yok — mesaj gönderilemedi.', 'warn');
        return { ok: false, reason: 'offline' };
      }
      this.thread(bot).messages.push({ from: 'me', text: clean, time: Date.now() });
      this.game.dmUI?.render();
      return { ok: true };
    }
    const thread = this.thread(bot);
    thread.messages.push({ from: 'me', text: clean, time: Date.now() });
    this.game.dmUI?.render();
    this.scheduleReply(bot, clean);
    return { ok: true };
  }

  /** Sunucudan gelen özel mesajı ilgili sohbet dizisine yazar. */
  receiveOnline(peer, text) {
    const clean = String(text || '').trim().slice(0, 180);
    if (!peer?.id || !clean) return;
    const thread = this.thread(peer);
    thread.messages.push({ from: 'them', text: clean, time: Date.now() });
    if (this.game.dmUI?.isOpenFor(peer)) {
      this.game.dmUI.render();
      return;
    }
    thread.unread += 1;
    this.game.ui?.toast(`DM · ${peer.name}: ${clean}`, 'good');
    this.game.chat?.system(`[ÖM] ${peer.name}: ${clean}`);
  }

  scheduleReply(bot, text) {
    const delay = rand(1100, 2600);
    setTimeout(() => {
      if (!this.game.player || bot.state === 'dead') return;
      const thread = this.thread(bot);
      const reply = replyFor(text);
      thread.messages.push({ from: 'them', text: reply, time: Date.now() });
      const open = this.game.dmUI?.isOpenFor(bot);
      if (open) {
        this.game.dmUI.render();
      } else {
        thread.unread += 1;
        this.game.ui.toast(`DM · ${bot.name}: ${reply}`, 'good');
        this.game.chat.bot(`${bot.name} (DM): ${reply}`);
      }
    }, delay);
  }
}
