import { CLASSES, xpNeeded } from '../data/classes.js';
import { ZONES, zoneAt } from '../world/world.js';
import { dangerLabel } from '../data/regions.js';
import { statusList } from '../systems/status.js';
import { clearSnapshot } from '../systems/save.js';
import { currentUser, logout } from '../systems/accounts.js';
import { closeAllPanels } from './panels.js';
import { confirmAction } from './dialog.js';
import { guideState, skipGuide } from '../systems/guide.js';
import { objectiveCards } from '../systems/objective-cards.js';
import { activeRank, activeSkillForSlot, availablePassivePoints, availableSkillPoints, setLoadoutSlot, swapLoadout } from '../systems/skills.js';
import { LOADOUT_SIZE, activeName, describeActive } from '../data/actives.js';
import { fmt } from '../utils.js';
import { drawPortrait } from './portrait.js';
import { icon } from './icons.js';
import { graphicsMode, toggleGraphicsMode } from '../world/tiles.js';
import { playSfx, soundEnabled, toggleSound } from '../systems/audio.js';
import { comboMultiplier } from '../systems/balance.js';
import { COMBO_CYCLE, COMBO_STEPS } from '../systems/combo.js';
import { lastStandInfo, restInfo, weatherCombat } from '../systems/revamp.js';
import { setting } from '../systems/settings.js';
import { autoPotionState } from '../systems/potions.js';
import { ensureRevival, revivalCapped, revivalLevel, revivalMaxed, REVIVAL_XP_PER_POINT } from '../systems/revival.js';

const SOUND_ON_ICON = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4v-5Z"/><path d="M16 9.2a4 4 0 0 1 0 5.6M18.6 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>';
const SOUND_OFF_ICON = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4v-5Z"/><path d="M16.4 9.6l4.2 4.8M20.6 9.6l-4.2 4.8"/></svg>';

export class Hud {
  constructor(game) {
    this.game = game;
    this.el = {
      name: document.getElementById('char-name'),
      clanTag: document.getElementById('char-clan'),
      cls: document.getElementById('char-class'),
      level: document.getElementById('char-level'),
      avatar: document.getElementById('char-avatar'),
      hpFill: document.getElementById('hp-fill'),
      hpText: document.getElementById('hp-text'),
      xpFill: document.getElementById('xp-fill'),
      xpText: document.getElementById('xp-text'),
      manaFill: document.getElementById('mana-fill'),
      manaText: document.getElementById('mana-text'),
      gold: document.getElementById('gold-text'),
      potion: document.getElementById('potion-text'),
      target: document.getElementById('target-frame'),
      tfName: document.getElementById('tf-name'),
      tfLevel: document.getElementById('tf-level'),
      tfHp: document.getElementById('tf-hp'),
      banner: document.getElementById('zone-banner'),
      toasts: document.getElementById('toasts'),
      partyFrame: document.getElementById('party-frame'),
      partyMini: document.getElementById('party-members-mini'),
      partyCount: document.getElementById('party-count'),
      respawn: document.getElementById('respawn-overlay'),
      respawnFill: document.getElementById('respawn-fill'),
      respawnText: document.getElementById('respawn-text'),
      respawnList: document.getElementById('respawn-list'),
      respawnTitle: document.getElementById('respawn-title'),
      respawnDesc: document.getElementById('respawn-desc'),
      abilityBar: document.getElementById('ability-bar'),
      clock: document.getElementById('clock-text'),
      streakChip: document.getElementById('streak-chip'),
      streakText: document.getElementById('streak-text'),
      dangerChip: document.getElementById('danger-chip'),
      dangerText: document.getElementById('danger-text'),
      revampChip: document.getElementById('revamp-chip'),
      revampIcon: document.getElementById('revamp-icon'),
      revampText: document.getElementById('revamp-text'),
      statusRow: document.getElementById('status-row'),
      quest: document.getElementById('quest-tracker'),
      questTitle: document.getElementById('quest-title'),
      questDesc: document.getElementById('quest-desc'),
      questProgress: document.getElementById('quest-progress'),
      questFill: document.getElementById('quest-fill'),
      account: document.getElementById('account-name'),
      comboChip: document.getElementById('combo-chip'),
      comboMult: document.getElementById('combo-mult'),
      comboStep: document.getElementById('combo-step'),
      comboPips: document.getElementById('combo-pips'),
    };
    this.cooldownEls = [];
    this.potionCdEl = null;
    this.refreshTick = 0;
    this.lastZone = null;
    this.bannerTimer = null;
    this.activeToasts = [];
    this.partyRefresh = 0;
    this.lastSig = '';
    this.bind();
  }

  /**
   * İkincil eylemleri tek bir açılır menüde toplar. Düğümler taşınır,
   * kimlikleri korunur; böylece mevcut tıklama bağlantıları çalışmaya devam eder.
   */
  buildMenu() {
    const menu = document.getElementById('hud-menu');
    const list = menu?.querySelector('.hm-groups');
    if (!list || list.dataset.built === '1') return;
    // Dört grup: hedefler, karakter, dünya, sistem. Üst barda yalnızca sık
    // kullanılan dört eylem kalır (pazar, grup, çanta, menü); geri kalan her
    // şey tek menüde toplanır ve klavye kısayolu etikette görünür.
    const groups = [
      { title: 'Hedefler', items: [['btn-journal', 'Günlük', 'J'], ['btn-hunt', 'Av Günlüğü', 'B'], ['btn-contracts', 'Sözleşmeler', 'C'], ['btn-collection', 'İlerleme', '']] },
      { title: 'Karakter', items: [['btn-stats', 'Statlar', 'V'], ['btn-skills', 'Beceriler', 'K'], ['btn-forge', 'Demirci', 'F'], ['btn-clan', 'Klan', 'L'], ['btn-friends', 'Arkadaşlar', 'Y'], ['btn-gm', 'GM Paneli', 'H']] },
      { title: 'Dünya', items: [['btn-map', 'Dünya Haritası', 'M'], ['btn-travel', 'Yol Taşları', 'T'], ['btn-dungeon', 'Zindan', 'Z']] },
      { title: 'Sistem', items: [['btn-settings', 'Ayarlar', ''], ['btn-sound', 'Ses', ''], ['btn-gfx', 'Grafik modu', ''], ['btn-save', 'Tuşla kaydet', ''], ['btn-logout', 'Hesaptan çık', ''], ['btn-reset', 'Karakteri sıfırla', '']] },
    ];
    for (const group of groups) {
      const wrap = document.createElement('div');
      wrap.className = 'hm-group';
      const label = document.createElement('span');
      label.className = 'hm-label';
      label.textContent = group.title;
      wrap.appendChild(label);
      for (const [id, text, key] of group.items) {
        const button = document.getElementById(id);
        if (!button) continue;
        button.classList.add('hm-item');
        const holder = document.createElement('span');
        holder.className = 'hm-icon';
        while (button.firstChild) holder.appendChild(button.firstChild);
        button.appendChild(holder);
        button.insertAdjacentHTML('beforeend', `<span class="hm-text">${text}</span>${key ? `<kbd class="hm-key">${key}</kbd>` : ''}`);
        wrap.appendChild(button);
      }
      list.appendChild(wrap);
    }
    list.dataset.built = '1';
  }

  bind() {
    this.buildMenu();
    this.initGuide();
    document.getElementById('btn-inventory').addEventListener('click', () => this.game.inventoryUI.toggle());
    document.getElementById('btn-market').addEventListener('click', () => this.game.marketUI.open('buy'));
    document.getElementById('btn-party').addEventListener('click', () => this.game.partyUI.open());
    document.getElementById('btn-clan')?.addEventListener('click', () => this.game.clanUI.toggle());
    document.getElementById('btn-friends')?.addEventListener('click', () => this.game.friendsUI?.toggle());
    document.getElementById('btn-forge').addEventListener('click', () => this.game.openForge());
    document.getElementById('btn-travel')?.addEventListener('click', () => this.game.travelUI.toggle());
    document.getElementById('btn-contracts')?.addEventListener('click', () => this.game.contractsUI.toggle());
    document.getElementById('btn-skills')?.addEventListener('click', () => this.game.skillsUI.toggle());
    document.getElementById('btn-stats')?.addEventListener('click', () => this.game.statsUI.toggle());
    document.getElementById('btn-gm')?.addEventListener('click', () => this.game.gmUI.toggle());
    document.getElementById('btn-collection')?.addEventListener('click', () => {
      this.game.collectionUI?.toggle();
    });
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      this.game.settingsUI?.toggle();
    });
    const gfxBtn = document.getElementById('btn-gfx');
    if (gfxBtn) {
      const pixel = graphicsMode() === 'pixel';
      gfxBtn.classList.toggle('is-on', pixel);
      gfxBtn.title = pixel ? 'Grafik: piksel (klasik görünüme dön)' : 'Grafik: klasik (piksel görünüme geç)';
      gfxBtn.addEventListener('click', () => toggleGraphicsMode());
    }
    const soundBtn = document.getElementById('btn-sound');
    if (soundBtn) {
      const paint = () => {
        const on = soundEnabled();
        soundBtn.classList.toggle('is-off', !on);
        soundBtn.title = on ? 'Ses açık — kapat' : 'Ses kapalı — aç';
        const holder = soundBtn.querySelector('.hm-icon');
        if (holder) holder.innerHTML = on ? SOUND_ON_ICON : SOUND_OFF_ICON;
        else soundBtn.innerHTML = on ? SOUND_ON_ICON : SOUND_OFF_ICON;
      };
      paint();
      soundBtn.addEventListener('click', () => {
        toggleSound();
        paint();
        playSfx('click');
      });
    }
    document.getElementById('btn-logout')?.addEventListener('click', () => {
      this.game.save();
      logout();
      window.location.reload();
    });
    document.getElementById('btn-save').addEventListener('click', () => {
      if (!this.game.player) return;
      this.game.save();
      this.toast('Oyun kaydedildi.', 'good');
    });
    document.getElementById('btn-reset').addEventListener('click', async () => {
      const ok = await confirmAction({
        title: 'Karakteri sıfırla',
        message: 'Karakterin ve tüm ilerlemen silinecek.',
        detail: 'Bu işlem geri alınamaz; kayıt yedekleri de temizlenir.',
        confirmLabel: 'Sıfırla',
        tone: 'danger',
      });
      if (!ok) return;
      this.game.resetting = true;
      clearSnapshot();
      window.location.reload();
    });
    // Üst bar menüsü: ikincil butonlar tek bir açılır panelde toplanır.
    const menu = document.getElementById('hud-menu');
    const menuBtn = document.getElementById('btn-menu');
    const setMenu = (open) => {
      if (!menu || !menuBtn) return;
      menu.classList.toggle('hidden', !open);
      menuBtn.classList.toggle('active', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    };
    menuBtn?.addEventListener('click', (event) => {
      event.stopPropagation();
      setMenu(menu.classList.contains('hidden'));
    });
    menu?.addEventListener('click', (event) => {
      if (event.target.closest('button')) setMenu(false);
    });
    document.addEventListener('click', (event) => {
      if (!menu || menu.classList.contains('hidden')) return;
      if (menu.contains(event.target) || menuBtn?.contains(event.target)) return;
      setMenu(false);
    });
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape') setMenu(false);
      const tag = document.activeElement?.tagName;
      if (event.key === '?' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        document.getElementById('help-modal')?.classList.remove('hidden');
      }
    });

    // Yardım penceresi: kontroller tek yerde, kısa ve gruplu.
    const help = document.getElementById('help-modal');
    document.getElementById('btn-help')?.addEventListener('click', () => {
      help?.classList.remove('hidden');
    });

    document.querySelectorAll('[data-close]').forEach((button) => {
      button.addEventListener('click', () => {
        closeAllPanels();
        document.getElementById(button.dataset.close)?.classList.add('hidden');
      });
    });
  }

  setPlayer(player) {
    const cls = CLASSES[player.cls];
    if (this.el.account) this.el.account.textContent = currentUser() || 'Misafir';
    document.getElementById('btn-gm')?.classList.toggle('hidden', !player.gm);
    this.el.name.textContent = player.name;
    this.el.cls.textContent = cls.name;
    this.el.cls.style.color = cls.color;
    this.el.cls.style.borderColor = `${cls.color}66`;
    this.el.cls.style.background = `${cls.color}14`;
    this.el.avatar.textContent = '';
    this.el.avatar.style.color = cls.color;
    const portrait = document.createElement('canvas');
    portrait.width = 96;
    portrait.height = 96;
    portrait.className = 'avatar-canvas';
    this.el.avatar.appendChild(portrait);
    drawPortrait(portrait, player.cls, { level: player.level, appearance: player.progress?.appearance });
    this.buildAbilities();
    this.refresh();
    this.refreshPartyFrame();
  }

  refreshPartyFrame() {
    const game = this.game;
    const player = game.player;
    if (!player || !game.party) return;
    const members = game.party.members();
    this.el.partyFrame.classList.toggle('hidden', members.length === 0);
    const xpBonus = game.party.xpBonus();
    this.el.partyCount.textContent = `${game.party.size()}/4${xpBonus ? ` · +%${xpBonus} XP` : ''}`;
    const rows = [
      `<div class="pm-row self">
        <div class="pm-line"><span class="pm-icon">${CLASSES[player.cls].icon}</span><span class="pm-name">${player.name}</span><span class="pm-lv">Sv ${player.level}</span></div>
        <div class="pm-hp"><div style="width:${Math.max(0, (player.hp / player.stats.maxHp) * 100)}%"></div></div>
      </div>`,
    ];
    for (const bot of members) {
      rows.push(`<div class="pm-row">
        <div class="pm-line"><span class="pm-icon">${bot.icon}</span><span class="pm-name">${bot.name}</span><span class="pm-lv">Sv ${bot.level}</span></div>
        <div class="pm-hp"><div style="width:${Math.max(0, (bot.hp / bot.maxHp) * 100)}%"></div></div>
      </div>`);
    }
    this.el.partyMini.innerHTML = rows.join('');
  }

  buildAbilities() {
    const player = this.game.player;
    if (!player) return;
    this.el.abilityBar.innerHTML = '';
    this.cooldownEls = [];
    this.abilityEls = [];
    this.abilityDefs = [];

    // 9 yuvalı çubuk: oyuncunun kuşandığı aktif yetenekler (1-9).
    for (let index = 0; index < LOADOUT_SIZE; index += 1) {
      const base = activeSkillForSlot(player, index);
      const ability = base
        ? {
          ...base,
          name: activeName(base, activeRank(player, base.id)),
          desc: describeActive(base, activeRank(player, base.id)),
        }
        : null;
      const button = document.createElement('button');
      button.className = `ability${ability ? '' : ' ability-empty'}`;
      button.style.setProperty('--ability-color', ability?.color || 'rgba(148, 163, 184, 0.55)');
      button.title = ability
        ? `${ability.name} — ${ability.desc} (${ability.cd}s, ${ability.mana} mana)`
        : 'Boş yuva — K ile bir yetenek kuşan';
      button.innerHTML = `
        <span class="ab-icon">${ability ? ability.icon : '＋'}</span>
        <span class="ab-key">${index + 1}</span>
        <span class="ab-mana">${ability ? ability.mana : ''}</span>
        <div class="ab-cd hidden"></div>
      `;
      button.dataset.slot = String(index);
      button.draggable = true;
      button.addEventListener('click', () => this.game.castAbility(index));
      button.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        this.clearAbility(index);
      });
      button.addEventListener('dragstart', (event) => {
        event.dataTransfer?.setData('text/plain', String(index));
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      });
      button.addEventListener('dragover', (event) => {
        event.preventDefault();
      });
      button.addEventListener('drop', (event) => {
        event.preventDefault();
        const from = Number(event.dataTransfer?.getData('text/plain'));
        this.moveAbility(from, index);
      });
      this.el.abilityBar.appendChild(button);
      this.cooldownEls.push(button.querySelector('.ab-cd'));
      this.abilityEls.push(button);
      this.abilityDefs.push(ability);
    }

    const potionButton = document.createElement('button');
    potionButton.className = 'ability potion-slot';
    potionButton.title = 'İksir iç (R) — Can ve mana yeniler';
    potionButton.innerHTML = `
      <span class="ab-icon">${icon('potion')}</span>
      <span class="ab-key">R</span>
      <div class="ab-cd hidden"></div>
    `;
    potionButton.addEventListener('click', () => this.game.usePotion());
    this.el.abilityBar.appendChild(potionButton);
    this.potionCdEl = potionButton.querySelector('.ab-cd');

    // Atılma: Shift ile aynı işi yapan tıklanabilir kısayol.
    const dashButton = document.createElement('button');
    dashButton.className = 'ability dash-slot';
    dashButton.title = 'Atılma (Shift) — kısa süreli sıyrılma';
    dashButton.innerHTML = `
      <span class="ab-icon">${icon('move')}</span>
      <span class="ab-key">⇧</span>
      <div class="ab-cd hidden"></div>
    `;
    dashButton.addEventListener('click', () => this.game.tryDash());
    this.el.abilityBar.appendChild(dashButton);
    this.dashCdEl = dashButton.querySelector('.ab-cd');
  }

  /** HUD'da iki yetenek yuvasını yer değiştirir (sürükle-bırak). */
  moveAbility(from, to) {
    const player = this.game.player;
    if (!player || !Number.isFinite(from) || !Number.isFinite(to) || from === to) return;
    const result = swapLoadout(player, from, to);
    if (!result.ok) {
      this.game.ui.toast(result.message, 'warn');
      return;
    }
    this.buildAbilities();
    this.game.save?.();
    this.game.ui.toast(`Yetenek yuvaları: ${from + 1} ⇄ ${to + 1}.`, 'good');
  }

  /** Sağ tık: yuvayı boşalt. */
  clearAbility(index) {
    const player = this.game.player;
    if (!player) return;
    const result = setLoadoutSlot(player, index, null);
    if (!result.ok) return;
    this.buildAbilities();
    this.game.save?.();
    this.game.ui.toast(`${index + 1}. yetenek yuvası boşaltıldı.`, 'warn');
  }

  initGuide() {
    document.getElementById('guide-skip')?.addEventListener('click', () => {
      if (!this.game.player) return;
      skipGuide(this.game.player);
      this.refreshGuide();
      this.game.save?.();
    });
    this.refreshGuide();
  }

  /** Rehber kartını hedef kartları kuralından geçirir. */
  refreshGuide() {
    this.refreshObjectiveCards();
  }

  /**
   * Hedef kartları: rehber, görev zinciri ve bölge seferi adaylarından en fazla
   * iki tanesi çizilir. Aynı hedef (tür + hedef sayısı) iki kez gösterilmez.
   */
  refreshObjectiveCards() {
    const player = this.game.player;
    if (!player) return;
    const candidates = [];

    const guide = guideState(player);
    if (!guide.finished && !guide.hidden && guide.step) {
      candidates.push({
        source: 'guide',
        kind: guide.step.kind,
        title: guide.step.title,
        desc: guide.step.text,
        value: guide.count,
        target: Math.max(1, guide.step.target || 1),
        pct: guide.progress,
      });
    }

    const quest = this.game.questline?.tracker?.();
    if (quest && !quest.done) {
      candidates.push({
        source: 'quest',
        kind: quest.kind || 'questline',
        // Hangi adımda olduğunu kartın başlığı söyler: "Görev 2/5 · Acemi Avcı".
        title: quest.step && quest.total ? `Görev ${quest.step}/${quest.total} · ${quest.title}` : quest.title,
        desc: quest.desc,
        value: quest.value,
        target: Math.max(1, quest.target || 1),
      });
    }

    const expedition = this.game.expeditions?.current?.();
    const step = expedition ? this.game.expeditions.stepFor(expedition.id) : null;
    if (expedition && step) {
      const progress = this.game.expeditions.progress(expedition.id);
      candidates.push({
        source: 'expedition',
        kind: 'expedition',
        title: expedition.title,
        desc: step.title,
        value: progress.current,
        target: Math.max(1, progress.total || 1),
      });
    }

    const cards = objectiveCards(candidates);
    this.paintGuideCard(cards.find((card) => card.source === 'guide'));
    this.paintQuestCard(cards.find((card) => card.source !== 'guide'));
  }

  paintGuideCard(card) {
    const box = document.getElementById('guide-tracker');
    if (!box) return;
    box.classList.toggle('hidden', !card);
    if (!card) return;
    const title = document.getElementById('guide-title');
    const desc = document.getElementById('guide-desc');
    const count = document.getElementById('guide-count');
    const fill = document.getElementById('guide-fill');
    if (title) title.textContent = card.title;
    if (desc) desc.textContent = card.desc || '';
    if (count) count.textContent = `${Math.floor(card.value)}/${card.target}`;
    if (fill) fill.style.width = `${Math.round(Math.max(0, Math.min(1, card.value / card.target)) * 100)}%`;
  }

  paintQuestCard(card) {
    const el = this.el.quest;
    if (!el) return;
    el.classList.toggle('hidden', !card);
    if (!card) return;
    el.classList.toggle('is-expedition', card.source === 'expedition');
    if (this.el.questTitle) this.el.questTitle.textContent = card.title;
    if (this.el.questDesc) this.el.questDesc.textContent = card.desc || '';
    if (this.el.questProgress) {
      this.el.questProgress.textContent = card.target > 1 ? `${card.value}/${card.target}` : '';
    }
    if (this.el.questFill) {
      this.el.questFill.style.width = `${Math.max(0, Math.min(100, (card.value / card.target) * 100))}%`;
    }
  }

  refresh() {
    const player = this.game.player;
    if (!player) return;
    const stats = player.stats;
    const hpRatio = Math.max(0, Math.min(1, player.hp / stats.maxHp));
    const manaRatio = Math.max(0, Math.min(1, player.mana / stats.maxMana));
    const revival = ensureRevival(player);
    const revivalLvl = revivalLevel(player);
    const revivalDone = revivalMaxed(player);
    const revivalFull = revivalCapped(player);
    const need = player.level >= 60 ? REVIVAL_XP_PER_POINT : xpNeeded(player.level);
    const xpRatio = player.level >= 60
      ? (revivalFull ? 1 : Math.max(0, Math.min(1, revival.xp / need)))
      : Math.max(0, Math.min(1, player.xp / need));

    // Aynı değerlerle gereksiz DOM yazımı yapılmaz (kare başına maliyet düşer).
    const skillPoints = availableSkillPoints(player);
    const passivePoints = availablePassivePoints(player);
    const weather = weatherCombat(this.game.sceneId);
    const rest = restInfo(player);
    const lastStand = lastStandInfo(player);
    const sig = `${Math.ceil(player.hp)}|${Math.floor(player.mana)}|${Math.floor(player.xp)}|${player.level}|${player.gold}|${player.potions}|${this.game.streak?.count || 0}|${this.game.sceneId}|${Math.floor((this.game.hour || 0) * 12)}|${skillPoints}|${player.progress?.clan?.tag || ''}|${weather?.id || ''}|${rest.seconds > 0 ? Math.ceil(rest.seconds) : 0}|${lastStand.active}|${revival.xp}|${revival.points}|${revivalLvl}|${revivalDone}`;
    if (sig === this.lastSig) {
      this.refreshObjectiveCards();
      return;
    }
    this.lastSig = sig;

    if (this.el.clanTag) {
      const clan = player.progress?.clan;
      this.el.clanTag.textContent = clan ? `[${clan.tag}]` : '';
      this.el.clanTag.classList.toggle('hidden', !clan);
      if (clan) this.el.clanTag.title = `${clan.name} · Sv ${clan.level}`;
    }

    this.el.hpFill.style.width = `${hpRatio * 100}%`;
    this.el.hpText.textContent = `${Math.ceil(player.hp)} / ${stats.maxHp}`;
    this.el.manaFill.style.width = `${manaRatio * 100}%`;
    this.el.manaText.textContent = `${Math.floor(player.mana)} / ${stats.maxMana}`;
    // Ekran okuyucu: can/mana çubukları yüzde olarak da okunabilir.
    const hpBar = document.getElementById('hp-bar');
    const autoPotion = autoPotionState(player.hp, stats.maxHp, setting('autoPotion'));
    const autoLow = autoPotion.low;
    if (hpBar) {
      hpBar.setAttribute('aria-valuenow', String(Math.round(hpRatio * 100)));
      hpBar.setAttribute('aria-valuetext', `${Math.ceil(player.hp)} / ${stats.maxHp} can`);
      // Otomatik iksir eşiği: can çubuğu eşik altında nabız atar.
      hpBar.classList.toggle('auto-pot-warn', autoLow);
      hpBar.title = autoPotion.active
        ? `Otomatik iksir eşiği: %${autoPotion.threshold}${autoLow ? ' — eşik altındasın' : ''}`
        : '';
    }
    const potionChip = document.querySelector('.stat-chip.potion');
    if (potionChip) {
      potionChip.classList.toggle('is-empty', player.potions <= 0);
      potionChip.classList.toggle('auto-pot-low', autoLow);
      potionChip.title = autoPotion.active
        ? `İksir (R) · otomatik eşik %${autoPotion.threshold}${player.potions <= 0 ? ' · iksir yok' : ''}`
        : 'İksir (R)';
      if (autoLow && player.potions <= 0 && (this.game.time - (this.lastPotWarnAt || -99)) > 12) {
        this.lastPotWarnAt = this.game.time;
        this.toast('İksirin bitti: otomatik iksir devre dışı.', 'warn');
      }
    }
    const manaBar = document.getElementById('mana-bar');
    if (manaBar) {
      manaBar.setAttribute('aria-valuenow', String(Math.round(manaRatio * 100)));
      manaBar.setAttribute('aria-valuetext', `${Math.floor(player.mana)} / ${stats.maxMana} mana`);
    }
    // Ekran okuyucu: düşük canı en fazla 6 saniyede bir duyur (spam yok).
    if (!this.srAlerts) this.srAlerts = document.getElementById('sr-alerts');
    if (this.srAlerts) {
      const now = this.game.time || 0;
      if (player.hp > 0 && hpRatio <= 0.3 && now - (this.srLowAt || -99) >= 6) {
        this.srLowAt = now;
        this.srAlerts.textContent = `Can düşük: ${Math.ceil(player.hp)} / ${stats.maxHp}. İksir iç (R).`;
      } else if (hpRatio > 0.45 && this.srLowAt !== undefined && now - this.srLowAt > 1) {
        this.srLowAt = undefined;
        this.srAlerts.textContent = 'Can toparlandı.';
      }
    }
    this.el.xpFill.style.width = `${xpRatio * 100}%`;
    this.el.xpText.textContent = player.level >= 60
      ? (revivalDone
        ? 'Miras 30/30 · MAKS'
        : revivalFull
          ? `Miras ${revivalLvl}/30 · tüm puanlar kazanıldı`
          : `Miras ${revivalLvl}/30 · ${fmt(revival.xp)} / ${fmt(REVIVAL_XP_PER_POINT)} XP · ${revival.points} puan`)
      : `Sv ${player.level} · ${fmt(Math.floor(player.xp))} / ${fmt(need)} XP · %${Math.round(xpRatio * 100)}`;
    this.el.level.textContent = `Sv ${player.level}`;
    this.el.gold.textContent = fmt(player.gold);
    this.el.potion.textContent = player.potions;
    const skillBtn = document.getElementById('btn-skills');
    if (skillBtn) {
      skillBtn.classList.toggle('has-points', skillPoints > 0 || passivePoints > 0);
      skillBtn.title = skillPoints > 0 || passivePoints > 0
        ? `Yetenekler (K) · ${skillPoints} yetenek, ${passivePoints} pasif puan`
        : 'Yetenekler (K)';
    }
    this.refreshObjectiveCards();

    const game = this.game;
    if (this.el.clock) {
      const hour = game.hour ?? 12;
      const hh = String(Math.floor(hour)).padStart(2, '0');
      const mm = String(Math.floor((hour % 1) * 60)).padStart(2, '0');
      this.el.clock.textContent = `${hh}:${mm}`;
    }
    if (this.el.streakChip) {
      const count = game.streak?.count || 0;
      this.el.streakChip.classList.toggle('hidden', count < 2);
      if (this.el.streakText) this.el.streakText.textContent = count;
    }
    if (this.el.dangerChip) {
      const zone = game.currentZone ? game.currentZone() : null;
      const danger = zone?.danger || 0;
      this.el.dangerChip.classList.toggle('hidden', danger < 1.5);
      if (this.el.dangerText) this.el.dangerText.textContent = danger >= 1.5 ? dangerLabel(danger) : '—';
      this.el.dangerChip.classList.toggle('severe', danger >= 2.6);
    }
    if (this.el.revampChip) {
      const bits = [];
      if (weather) bits.push(`${weather.icon} ${weather.name}`);
      if (rest.seconds > 0) bits.push(`Dinlenme ${rest.seconds >= 60 ? `${Math.ceil(rest.seconds / 60)}dk` : `${Math.ceil(rest.seconds)}sn`}`);
      if (lastStand.active) bits.push('Son Kale');
      this.el.revampChip.classList.toggle('hidden', !bits.length);
      this.el.revampChip.classList.toggle('bad', lastStand.active);
      if (bits.length) {
        if (this.el.revampIcon) this.el.revampIcon.textContent = weather?.icon || '✦';
        if (this.el.revampText) this.el.revampText.textContent = bits.join(' · ');
        const hints = [];
        if (weather) hints.push(`${weather.name}: ${weather.hint}`);
        if (rest.seconds > 0) hints.push(`Dinlenme havuzu: ${rest.seconds >= 60 ? `${Math.ceil(rest.seconds / 60)} dk` : `${Math.ceil(rest.seconds)} sn (az kaldı)`} · av XP'si +%25`);
        if (lastStand.active) hints.push('Son Kale: +%10 hasar, -%6 gelen hasar');
        this.el.revampChip.title = hints.join(' | ');
      }
    }
  }

  update(dt) {
    const game = this.game;
    const player = game.player;
    if (!player) return;

    this.refreshTick -= dt;
    if (this.refreshTick <= 0) {
      this.refreshTick = 0.12;
      this.refresh();
    }

    // Yetenek bekleme süreleri
    const abilities = this.abilityDefs || [];
    for (let i = 0; i < abilities.length; i += 1) {
      const cdEl = this.cooldownEls[i];
      const ability = abilities[i];
      if (!cdEl) continue;
      const remaining = player.cooldowns[i] || 0;
      if (remaining > 0.05) {
        cdEl.classList.remove('hidden');
        cdEl.textContent = remaining >= 1 ? Math.ceil(remaining) : remaining.toFixed(1);
      } else {
        cdEl.classList.add('hidden');
      }
      const btn = cdEl.parentElement;
      btn.classList.toggle('no-mana', !!ability && player.mana < ability.mana);
      btn.title = ability
        ? `${ability.name} — ${ability.desc} (${ability.mana} mana)`
        : 'Boş yuva — K ile bir yetenek kuşan';
    }
    if (this.potionCdEl) {
      if (player.potionCd > 0.05) {
        this.potionCdEl.classList.remove('hidden');
        this.potionCdEl.textContent = Math.ceil(player.potionCd);
      } else {
        this.potionCdEl.classList.add('hidden');
      }
    }
    if (this.dashCdEl) {
      const dashCd = player.dashCd || 0;
      if (dashCd > 0.05) {
        this.dashCdEl.classList.remove('hidden');
        this.dashCdEl.textContent = dashCd >= 1 ? Math.ceil(dashCd) : dashCd.toFixed(1);
      } else {
        this.dashCdEl.classList.add('hidden');
      }
      this.dashCdEl.parentElement.classList.toggle('is-dashing', !!player.dash);
    }

    // Hedef
    const target = player.target;
    if (target && !target.dead) {
      this.el.target.classList.remove('hidden');
      this.el.tfName.textContent = target.name;
      this.el.tfLevel.textContent = `Sv ${target.level}`;
      this.el.tfHp.style.width = `${Math.max(0, (target.hp / target.maxHp) * 100)}%`;
    } else {
      this.el.target.classList.add('hidden');
    }

    // Bölge
    const zoneId = zoneAt(player.x, player.y);
    if (zoneId !== this.lastZone) {
      this.lastZone = zoneId;
      const name = ZONES[zoneId]?.name || 'Kır Yolu';
      this.showZone(name);
    }

    // Durum etkileri
    if (this.el.statusRow) {
      this.statusTimer = (this.statusTimer || 0) - dt;
      if (this.statusTimer <= 0) {
        this.statusTimer = 0.25;
        const list = statusList(player, game.time);
        this.el.statusRow.innerHTML = list.map((entry) => (
          `<span class="status-pill" style="--tone:${entry.tone}" title="${entry.label}">${entry.icon} ${Math.ceil(entry.remaining)}</span>`
        )).join('');
        this.el.statusRow.classList.toggle('hidden', list.length === 0);
        const buffs = [];
        if (player.buffs.atkUntil > game.time) buffs.push(`<span class="status-pill buff" style="--tone:#f97316">${icon('attack')} +35%</span>`);
        if (player.buffs.windUntil > game.time) buffs.push(`<span class="status-pill buff" style="--tone:#38bdf8">${icon('move')} +hız</span>`);
        if (player.buffs.evadeUntil > game.time) buffs.push(`<span class="status-pill buff" style="--tone:#86efac">${icon('speed')} sıyırma</span>`);
        if (player.shield.amount > 0) buffs.push(`<span class="status-pill buff" style="--tone:#7dd3fc">${icon('shield')} ${Math.round(player.shield.amount)}</span>`);
        if (player.mercyUntil > game.time) buffs.push(`<span class="status-pill buff" style="--tone:#fbbf24" title="Yenilgi sonrası toparlanma: %30 daha az hasar">${icon('sparkle')} ${Math.ceil(player.mercyUntil - game.time)}</span>`);
        if (player.fatigueUntil > game.time) buffs.push(`<span class="status-pill debuff" style="--tone:#f97316" title="Sarsıntı: verilen hasar %12 azalır">${icon('attack')} -%12 · ${Math.ceil(player.fatigueUntil - game.time)}</span>`);
        if (buffs.length) this.el.statusRow.innerHTML += buffs.join('');
      }
    }

    // Kombo göstergesi: 2 vuruştan sonra hasar çarpanı görünür.
    if (this.el.comboChip) {
      const stacks = game.combo?.stacks || 0;
      const active = stacks >= 2;
      this.el.comboChip.classList.toggle('hidden', !active);
      if (active && this.el.comboMult) {
        const mult = comboMultiplier(stacks);
        this.el.comboMult.textContent = `x${mult.toFixed(2)}`;
        this.el.comboChip.classList.toggle('hot', stacks >= 4);
        // Zincir adımı: sıradaki vuruşun adı ve dolan adım noktaları.
        const stepIndex = Math.min(COMBO_STEPS.length - 1, Math.max(0, (game.player?.comboStep || 1) - 1));
        const step = COMBO_STEPS[stepIndex];
        const filled = Math.min(COMBO_CYCLE, stacks);
        const sig = `${step.id}|${filled}|${game.player?.attackStep || ''}`;
        if (sig !== this.comboSig) {
          this.comboSig = sig;
          if (this.el.comboStep) this.el.comboStep.textContent = game.player?.attackStepName || step.name;
          if (this.el.comboPips) {
            this.el.comboPips.innerHTML = COMBO_STEPS.slice(0, COMBO_CYCLE).map((entry, index) => (
              `<i class="${index < filled ? 'on' : ''}${entry.id === game.player?.attackStep ? ' now' : ''}"></i>`
            )).join('');
          }
          this.el.comboChip.classList.toggle('finisher', step.finisher === true);
        }
      }
    }

    // Grup çerçevesi
    this.partyRefresh -= dt;
    if (this.partyRefresh <= 0) {
      this.partyRefresh = 0.35;
      this.refreshPartyFrame();
    }

    // Yenilme ekranı
    if (player.dead) {
      this.el.respawn.classList.remove('hidden');
      const ratio = Math.max(0, game.deathTimer / game.deathDuration);
      this.el.respawnFill.style.width = `${ratio * 100}%`;
      this.el.respawnText.textContent = `${Math.max(0, Math.ceil(game.deathTimer))} sn`;
      // Ölüm cezaları: yalnızca bir kez yazılır, her karede DOM'a dokunulmaz.
      const lines = game.lastDeath?.lines || [];
      const worldBossDeath = !!game.lastDeath?.worldBoss;
      if (this.el.respawnTitle && this.lastDeathMode !== worldBossDeath) {
        this.lastDeathMode = worldBossDeath;
        this.el.respawnTitle.textContent = worldBossDeath ? 'Dünya Bossu Seni Biçti' : 'Yenildin';
        if (this.el.respawnDesc) {
          this.el.respawnDesc.textContent = worldBossDeath
            ? 'Arenada yeniden doğuyorsun — ölüm cezası yok.'
            : 'Kasabadaki dinlenme alanında gözlerini açıyorsun.';
        }
      }
      const sig = lines.join('|');
      if (this.el.respawnList && sig !== this.lastDeathSig) {
        this.lastDeathSig = sig;
        this.el.respawnList.innerHTML = lines.map((line) => `<li>${line}</li>`).join('');
      }
    } else {
      this.el.respawn.classList.add('hidden');
      this.lastDeathSig = '';
      this.lastDeathMode = null;
    }
  }

  /** Geriye dönük çağrılar için: kartları yeniden çizer. */
  updateQuestTracker() {
    this.refreshObjectiveCards();
  }

  showZone(name) {
    this.el.banner.textContent = name;
    this.el.banner.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.el.banner.classList.remove('show'), 2600);
  }

  toast(text, type = '') {
    // Aynı bildirim 1,5 sn içinde tekrar ederse yeni kutu açılmaz: kalabalık
    // avda aynı ganimet satırı üst üste yığılmaz.
    const now = performance.now();
    if (this.lastToast && this.lastToast.text === text && now - this.lastToast.at < 1500) return;
    this.lastToast = { text, at: now };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = text;
    this.el.toasts.appendChild(el);
    this.activeToasts.push(el);
    while (this.activeToasts.length > 3) {
      const oldest = this.activeToasts.shift();
      oldest?.remove();
    }
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => {
        el.remove();
        this.activeToasts = this.activeToasts.filter((entry) => entry !== el);
      }, 320);
    }, 2400);
  }
}
