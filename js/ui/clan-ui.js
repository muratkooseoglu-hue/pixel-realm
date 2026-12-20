import { CLASSES } from '../data/classes.js';
import {
  CLAN_COLORS, CLAN_CREATE_COST, CLAN_DAILY_REWARD, CLAN_EMBLEMS, CLAN_MIN_LEVEL,
  canCreateClan, claimClanDaily, clanBonuses, clanDailyState, clanMemberCap, clanPresence,
  clanRoleLabel, clanXpNeeded, createClan, disbandClan, donateToClan, ensureClan,
  inviteMember, kickMember, selfMember,
} from '../systems/clan.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { recalcStats } from '../core/player.js';
import { weeklyClanBoard } from '../systems/rankings.js';

/**
 * Klan paneli (L).
 *
 * Klan yoksa kuruluş formu: ad, etiket, amblem, renk ve gereksinimler.
 * Klan varsa seviye/deneyim, pasif bonuslar, üyeler ve davet listesi.
 */
export class ClanUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('clan-panel');
    this.body = document.getElementById('clan-body');
    this.draft = { emblem: CLAN_EMBLEMS[0], color: CLAN_COLORS[0].id };
    this.armDisband = false;
    document.querySelectorAll('[data-close="clan-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    this.body?.addEventListener('click', (event) => this.onClick(event));
    registerPanel('clan', () => this.close());
  }

  isOpen() {
    return !!this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.game.player) return;
    focusPanel('clan');
    this.panel?.classList.remove('hidden');
    this.armDisband = false;
    this.render();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('clan');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  onClick(event) {
    const emblem = event.target.closest?.('[data-clan-emblem]');
    if (emblem) {
      this.rememberDraft();
      this.draft.emblem = emblem.dataset.clanEmblem;
      this.render();
      return;
    }
    const color = event.target.closest?.('[data-clan-color]');
    if (color) {
      this.rememberDraft();
      this.draft.color = color.dataset.clanColor;
      this.render();
      return;
    }
    if (event.target.closest?.('[data-create-clan]')) {
      this.create();
      return;
    }
    if (event.target.closest?.('[data-clan-donate]')) {
      this.donate();
      return;
    }
    if (event.target.closest?.('[data-clan-claim]')) {
      this.claimDaily();
      return;
    }
    const kick = event.target.closest?.('[data-clan-kick]');
    if (kick) {
      this.kick(kick.dataset.clanKick);
      return;
    }
    const invite = event.target.closest?.('[data-clan-invite]');
    if (invite) {
      this.invite(invite.dataset.clanInvite);
      return;
    }
    if (event.target.closest?.('[data-clan-disband]')) {
      if (!this.armDisband) {
        this.armDisband = true;
        this.render();
        return;
      }
      const result = disbandClan(this.game.player);
      if (!result.ok) {
        this.game.ui.toast(result.message, 'warn');
        return;
      }
      this.armDisband = false;
      recalcStats(this.game.player);
      this.game.hud.refresh();
      this.game.chat.system(`[Klan] ${result.clan.name} dağıtıldı.`);
      this.game.ui.toast('Klan dağıtıldı.', 'warn');
      this.game.save();
      this.render();
    }
  }

  /** Amblem/renk seçimi formu yeniden çizdiğinde yazılanları korur. */
  rememberDraft() {
    this.draft.name = document.getElementById('clan-name-input')?.value ?? this.draft.name ?? '';
    this.draft.tag = document.getElementById('clan-tag-input')?.value ?? this.draft.tag ?? '';
  }

  create() {
    const player = this.game.player;
    const name = document.getElementById('clan-name-input')?.value || '';
    const tag = document.getElementById('clan-tag-input')?.value || '';
    const result = createClan(player, { name, tag, ...this.draft });
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    recalcStats(player);
    this.game.hud.refresh();
    this.game.chat.system(`[Klan] ${result.clan.name} [${result.clan.tag}] kuruldu!`);
    this.game.ui.toast(`${result.clan.emblem} ${result.clan.name} klanı kuruldu.`, 'legendary');
    this.game.save();
    this.render();
  }

  invite(botId) {
    const bot = this.game.bots.bots.find((entry) => entry.id === botId);
    const result = inviteMember(this.game.player, bot);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.chat.system(`[Klan] ${bot.name} klana katıldı.`);
    this.game.ui.toast(`${bot.name} klana katıldı.`, 'good');
    this.game.save();
    this.render();
  }

  kick(memberId) {
    const result = kickMember(this.game.player, memberId);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    const bot = this.game.bots.bots.find((entry) => entry.id === memberId);
    if (bot) {
      bot.clanId = null;
      bot.clanTag = null;
    }
    this.game.chat.system(`[Klan] ${result.member.name} klandan çıkarıldı.`);
    this.game.ui.toast(`${result.member.name} klandan çıkarıldı.`, 'warn');
    this.game.save();
    this.render();
  }

  donate() {
    const result = donateToClan(this.game.player, 500);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.game.ui.toast(`Kasaya 500 altın bağışladın (+${result.amount || 500} katkı).`, 'good');
    if (result.leveled) {
      recalcStats(this.game.player);
      this.game.hud.refresh();
      this.game.chat.system(`[Klan] ${result.clan.name} ${result.clan.level}. seviyeye yükseldi!`);
      this.game.ui.toast(`Klan ${result.clan.level}. seviyeye yükseldi!`, 'legendary');
    }
    this.game.save();
    this.render();
  }

  claimDaily() {
    const result = claimClanDaily(this.game.player);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    recalcStats(this.game.player);
    this.game.hud.refresh();
    this.game.chat.system(`[Klan] Günlük katkı ödülü: +${result.gold} altın, +${result.xp} klan XP.`);
    this.game.ui.toast(`Günlük klan ödülü alındı: +${result.gold} altın.`, 'legendary');
    this.game.save();
    this.render();
  }

  renderCreate(player) {
    const check = canCreateClan(player);
    const levelOk = (player.level || 1) >= CLAN_MIN_LEVEL;
    const goldOk = (player.gold || 0) >= CLAN_CREATE_COST;
    return `
      <div class="clan-hero">
        <div class="clan-hero-mark">⚔️</div>
        <div>
          <h3>Klanını kur</h3>
          <p class="micro-hint">Klanlar seviye atladıkça üye limitini ve pasif bonusları büyütür. Üyeler av ve bağışla katkı verir; klan seviyesi yükselir.</p>
        </div>
      </div>
      <div class="clan-create">
        <label class="clan-field">Klan Adı
          <input id="clan-name-input" maxlength="18" placeholder="ör. Gece Kardeşliği" autocomplete="off" value="${this.draft.name || ''}" />
        </label>
        <label class="clan-field">Etiket
          <input id="clan-tag-input" maxlength="4" placeholder="GKB" autocomplete="off" value="${this.draft.tag || ''}" />
        </label>
        <div class="clan-field">
          <span>Amblem</span>
          <div class="clan-picks">
            ${CLAN_EMBLEMS.map((emblem) => `<button type="button" class="clan-pick${this.draft.emblem === emblem ? ' active' : ''}" data-clan-emblem="${emblem}">${emblem}</button>`).join('')}
          </div>
        </div>
        <div class="clan-field">
          <span>Renk</span>
          <div class="clan-picks">
            ${CLAN_COLORS.map((color) => `<button type="button" class="clan-color${this.draft.color === color.id ? ' active' : ''}" data-clan-color="${color.id}" style="--clan-color:${color.value}" title="${color.name}"></button>`).join('')}
          </div>
        </div>
        <ul class="clan-reqs">
          <li class="${levelOk ? 'ok' : ''}">${levelOk ? '✓' : '○'} ${CLAN_MIN_LEVEL}. seviye (şu an ${player.level})</li>
          <li class="${goldOk ? 'ok' : ''}">${goldOk ? '✓' : '○'} ${CLAN_CREATE_COST} altın (şu an ${player.gold})</li>
        </ul>
        <button type="button" class="btn primary" data-create-clan ${check.ok ? '' : 'disabled'}>Klan Kur</button>
        ${check.ok ? '' : `<p class="micro-hint">${check.message}</p>`}
      </div>
    `;
  }

  renderClan(player, clan) {
    const bonuses = clanBonuses(clan);
    const need = clanXpNeeded(clan.level);
    const ratio = need > 0 ? Math.min(1, clan.xp / need) : 1;
    const cap = clanMemberCap(clan);
    const self = selfMember(clan);
    const presence = clanPresence(clan, (id) => {
      const bot = this.game.bots.bots.find((entry) => entry.id === id);
      return !!bot && (bot.online === true || bot.state !== 'dead');
    });
    const onlineById = new Map(presence.rows.map((row) => [row.id, row.online]));
    const daily = clanDailyState(clan);
    const bots = this.game.bots.bots;
    const recruits = bots.filter((bot) => bot.state !== 'dead' && !bot.clanId && !clan.members.some((member) => member.id === bot.id));
    // Haftalık sıralama: rakip loncalar hafta tohumundan, oyuncu gerçek sayaçlardan.
    const board = weeklyClanBoard(player);
    return `
      <div class="clan-banner" style="--clan-color:${clan.color}">
        <span class="clan-emblem">${clan.emblem}</span>
        <div class="clan-ident">
          <h3>${clan.name} <span class="clan-banner-tag">[${clan.tag}]</span></h3>
          <span class="micro-hint">Seviye ${clan.level}/${10} · ${clan.members.length}/${cap} üye · toplam ${Math.round(clan.totalXp || 0)} klan XP</span>
          <div class="clan-xp"><div style="width:${ratio * 100}%"></div></div>
          <span class="micro-hint">${need > 0 ? `${Math.round(clan.xp)} / ${need} XP` : 'En üst seviye'}</span>
        </div>
      </div>
      <div class="clan-bonuses">
        <span><b>+%${bonuses.hpPct}</b> can</span>
        <span><b>+%${bonuses.xpPct}</b> deneyim</span>
        <span><b>+%${bonuses.goldPct}</b> altın</span>
      </div>
      <div class="clan-split">
        <section class="clan-section">
          <h4>Üyeler <span class="clan-online">${presence.online}/${presence.total} çevrimiçi</span></h4>
          <div class="clan-members">
            ${clan.members.map((member) => {
              const cls = CLASSES[member.cls] || CLASSES.warrior;
              const isSelf = member.id === self?.id;
              const online = onlineById.get(member.id) === true;
              return `<div class="clan-member${isSelf ? ' self' : ''}">
                <span class="cm-icon" style="color:${cls.color}">${cls.icon}</span>
                <div class="cm-main">
                  <div class="cm-name">${member.name} <span class="lvl">Sv ${member.level ?? '—'}</span></div>
                  <div class="cm-meta">${clanRoleLabel(member.role)} · <span class="cm-status ${online ? 'online' : 'offline'}"><i class="cm-dot"></i>${online ? 'Çevrimiçi' : 'Çevrimdışı'}</span> · katkı ${Math.round(member.contribution || 0)}</div>
                </div>
                ${member.role === 'leader' ? '<span class="clan-leader-tag">Lider</span>'
                  : `<button type="button" class="btn small ghost" data-clan-kick="${member.id}">Çıkar</button>`}
              </div>`;
            }).join('')}
          </div>
          <div class="clan-actions">
            <button type="button" class="btn" data-clan-donate>Kasaya 500 altın bağışla</button>
            <button type="button" class="btn danger" data-clan-disband>${this.armDisband ? 'Emin misin? Klanı dağıt' : 'Klanı dağıt'}</button>
          </div>
        </section>
        <section class="clan-section">
          <h4>Davet Edilebilir Oyuncular</h4>
          <div class="clan-recruits">
            ${recruits.length ? recruits.slice(0, 8).map((bot) => {
              const cls = CLASSES[bot.cls] || CLASSES.warrior;
              return `<div class="clan-member">
                <span class="cm-icon" style="color:${cls.color}">${cls.icon}</span>
                <div class="cm-main">
                  <div class="cm-name">${bot.name} <span class="lvl">Sv ${bot.level}</span></div>
                  <div class="cm-meta">${bot.clsName}</div>
                </div>
                <button type="button" class="btn small primary" data-clan-invite="${bot.id}" ${clan.members.length >= cap ? 'disabled' : ''}>Davet Et</button>
              </div>`;
            }).join('') : '<p class="clan-hint">Davet edilecek oyuncu kalmadı.</p>'}
          </div>
          <p class="micro-hint">Klan üyeleri av sırasında klan deneyimi kazandırır.</p>
        </section>
      </div>
      <section class="clan-section clan-daily">
        <h4>Günlük Katkı Görevi <span class="micro-hint">${daily.day}</span></h4>
        <p class="micro-hint">Bugün klana ${daily.goal} katkı puanı kazandır (av veya kasa bağışı). Ödül: ${CLAN_DAILY_REWARD.gold} altın + ${CLAN_DAILY_REWARD.xp} klan XP.</p>
        <div class="clan-xp clan-daily-bar"><div style="width:${Math.round((daily.progress / daily.goal) * 100)}%"></div></div>
        <div class="clan-daily-foot">
          <span>${daily.progress} / ${daily.goal}${daily.claimed ? ' · ödül alındı' : daily.done ? ' · hazır' : ''}</span>
          ${daily.ready ? '<button type="button" class="btn small primary" data-clan-claim>Ödülü Al</button>'
            : daily.claimed ? '<span class="clan-daily-done">✓ Tamamlandı</span>' : ''}
        </div>
      </section>
      <section class="clan-section">
        <h4>Haftalık Sıralama <span class="micro-hint">${board.week}</span></h4>
        <div class="clan-members">
          ${board.rows.map((row) => `
            <div class="clan-member${row.isPlayer ? ' self' : ''}">
              <span class="cm-icon" style="color:${row.color}">${row.rank}</span>
              <div class="cm-main">
                <div class="cm-name">${row.name} <span class="lvl">[${row.tag}]</span></div>
                <div class="cm-meta">${row.isPlayer ? 'Senin klanın' : 'Rakip lonca'}</div>
              </div>
              <span class="cm-count">${row.score} puan</span>
            </div>`).join('')}
        </div>
        <p class="micro-hint">${board.playerRank
          ? `Klanın ${board.playerRank}. sırada. Puan haftalık av, boss, zindan, ganimet ve geliştirme sayaçlarından gelir.`
          : 'Sıralamaya girmek için klan kur.'}</p>
      </section>
    `;
  }

  render() {
    const player = this.game.player;
    if (!this.body || !player) return;
    const clan = ensureClan(player);
    this.body.innerHTML = clan ? this.renderClan(player, clan) : this.renderCreate(player);
  }
}
