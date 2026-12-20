import { CLASSES } from '../data/classes.js';
import { HUNT_SPOTS } from '../data/hunt-spots.js';
import { icon } from './icons.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { fmt, fmt1 } from '../utils.js';
import { masteryXpNeeded, synergyInfo } from '../systems/mastery.js';
import { skillBonuses } from '../systems/skills.js';
import { xpNeeded } from '../data/classes.js';
import { resonanceLine } from '../systems/resonance.js';
import { huntAttackPct, uniqueBossCount } from '../systems/hunt.js';
import { BLESSINGS, blessingLevel } from '../systems/blessings.js';
import { recalcStats } from '../core/player.js';
import { critMultiplier } from '../systems/balance.js';
import {
  REVIVAL_BRANCHES, REVIVAL_BRANCH_MAX, REVIVAL_XP_PER_POINT,
  branchSpent, ensureRevival, revivalBonuses, revivalCapped, revivalLevel, revivalMaxed, spendRevival,
} from '../systems/revival.js';

/**
 * Karakter stat penceresi (V).
 * Saldırı hızı, hareket hızı, DPS, etkin can gibi türetilmiş değerleri
 * tek yerde gösterir. Miras bölümü Sv60 sonrası puan harcamayı yönetir.
 */
export class StatsUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('stats-panel');
    this.body = document.getElementById('stats-body');
    document.querySelectorAll('[data-close="stats-panel"]').forEach((button) => {
      button.addEventListener('click', () => this.close());
    });
    this.body?.addEventListener('click', (event) => this.onClick(event));
    registerPanel('stats', () => this.close());
  }

  isOpen() {
    return this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.game.player) return;
    focusPanel('stats');
    this.panel?.classList.remove('hidden');
    this.refresh();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('stats');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  onClick(event) {
    const button = event.target.closest?.('[data-revival]');
    if (!button) return;
    const player = this.game.player;
    if (!player) return;
    const branch = button.dataset.revival;
    const def = REVIVAL_BRANCHES.find((entry) => entry.id === branch);
    const result = spendRevival(player, branch);
    if (!result.ok) {
      this.game.ui?.toast(result.message, 'warn');
      return;
    }
    recalcStats(player);
    this.game.hud?.refresh();
    this.game.save?.();
    this.refresh();
    this.game.ui?.toast(`${def?.name || 'Miras'} ${result.spent}/${REVIVAL_BRANCH_MAX} kademe.`, 'good');
  }

  row(label, value, hint = '') {
    return `<div class="stat-row"><span class="k">${label}${hint ? `<em class="stat-hint">${hint}</em>` : ''}</span><span class="v">${value}</span></div>`;
  }

  revivalSection(player) {
    const revival = ensureRevival(player);
    const level = revivalLevel(player);
    const capped = revivalCapped(player);
    const maxed = revivalMaxed(player);
    const bonuses = revivalBonuses(player);
    const locked = player.level < 60;
    const progress = maxed || capped ? 100 : Math.round((revival.xp / REVIVAL_XP_PER_POINT) * 100);
    const branches = REVIVAL_BRANCHES.map((def) => {
      const spent = branchSpent(player, def.id);
      const full = spent >= REVIVAL_BRANCH_MAX;
      const disabled = locked || full || revival.points <= 0;
      const label = full ? 'MAKS' : locked ? 'Sv60' : revival.points > 0 ? '+1' : 'Puan yok';
      return `
        <div class="revival-branch" style="--c:${def.color}">
          <div class="revival-branch-head">
            <b>${def.name}</b>
            <span>${spent}/${REVIVAL_BRANCH_MAX}</span>
          </div>
          <small>${def.per}</small>
          <div class="revival-bar"><i style="width:${(spent / REVIVAL_BRANCH_MAX) * 100}%"></i></div>
          <button type="button" class="btn small" data-revival="${def.id}" ${disabled ? 'disabled' : ''}>${label}</button>
        </div>
      `;
    }).join('');
    return `
      <section class="stats-block stats-wide revival-block">
        <h3>${icon('sparkle')} Miras <span class="revival-total">${level}/30</span></h3>
        <p class="micro-hint">
          ${locked
            ? 'Sv60’a ulaşınca kazanılan XP 2.000’lik dilimlerle Miras puanına dönüşür.'
            : maxed
              ? 'Tüm Miras kademeleri tamamlandı. Bonuslar kalıcıdır.'
              : capped
                ? 'Tüm puanlar kazanıldı; harcanmayı bekliyor.'
                : `Her 2.000 XP +1 puan. Harcanabilir puan: ${revival.points}.`}
        </p>
        <div class="revival-progress">
          <span>${fmt(revival.xp)} / ${fmt(REVIVAL_XP_PER_POINT)} XP</span>
          <div class="revival-bar"><i style="width:${progress}%"></i></div>
        </div>
        <div class="revival-grid">${branches}</div>
        <div class="revival-summary">
          <span>+%${fmt1(bonuses.attackPct)} saldırı</span>
          <span>+%${fmt1(bonuses.hpPct)} can</span>
          <span>+%${fmt1(bonuses.armorPct)} zırh</span>
          <span>+%${fmt1(bonuses.goldPct)} altın</span>
          <span>+%${fmt1(bonuses.dropPct)} düşüş</span>
        </div>
      </section>
    `;
  }

  refresh() {
    if (!this.isOpen()) return;
    const player = this.game.player;
    if (!player) return;
    const stats = player.stats;
    const cls = CLASSES[player.cls];
    const skills = skillBonuses(player);
    const synergy = synergyInfo(player);
    const mastery = player.progress?.mastery || { level: 1, xp: 0 };
    const attacksPerSecond = 1 / Math.max(0.2, stats.attackInterval);
    // Panel, savaş formülüyle aynı kritik çarpanını kullanır. Eskiden sabit
    // 0.85 vardı; bu, gerçek kritik hasarını (Sv60'ta ~2.2x) olduğundan
    // düşük gösteriyordu.
    const critMult = critMultiplier(player.level, (stats.critDamage || 0) / 100);
    const dps = stats.attack * attacksPerSecond
      * (1 + Math.min(75, stats.crit) / 100 * (critMult - 1));
    const effectiveHp = stats.maxHp * (1 + stats.armor / (stats.armor + 60 + 12 * player.level));
    const nextXp = xpNeeded(player.level);
    const revival = ensureRevival(player);
    const revivalLvl = revivalLevel(player);
    const revivalDone = revivalMaxed(player);
    const revivalFull = revivalCapped(player);

    this.body.innerHTML = `
      <div class="stats-head">
        <div class="stats-class" style="--c:${cls.color}">
          ${icon(cls.iconName)}
          <div>
            <b>${player.name}</b>
            <span>${cls.name} · Sv ${player.level}</span>
          </div>
        </div>
        <div class="stats-chips">
          <span class="chip">${icon('gold')} ${fmt(player.gold)}</span>
          <span class="chip">${icon('mastery')} Ustalık ${mastery.level}</span>
          <span class="chip">${icon('sparkle')} Miras ${revivalLvl}/30</span>
          <span class="chip">${icon('sparkle')} ${player.progress?.explorePoints || 0} keşif puanı</span>
        </div>
      </div>

      <div class="stats-columns">
        <section class="stats-block">
          <h3>${icon('attack')} Hücum</h3>
          <div class="stat-list">
            ${this.row('Saldırı gücü', fmt1(stats.attack))}
            ${this.row('Saldırı hızı', `${fmt1(attacksPerSecond)} vuruş/sn`, `${fmt1(stats.attackInterval)} sn aralık`)}
            ${this.row('Saldırı aralığı', `${fmt1(stats.attackInterval)} sn`)}
            ${this.row('Kritik şansı', `%${fmt1(stats.crit)}`)}
            ${this.row('Menzil', `${Math.round(stats.range)} birim`)}
            ${this.row('Tahmini DPS', fmt1(dps), 'kritik ortalamasıyla')}
            ${this.row('Can emme', `%${fmt1(player.effects?.lifesteal || 0)}`)}
            ${this.row('Diken zırhı', `%${fmt1(player.effects?.thorns || 0)}`)}
          </div>
        </section>
        <section class="stats-block">
          <h3>${icon('shield')} Dayanıklılık</h3>
          <div class="stat-list">
            ${this.row('Can', `${Math.ceil(player.hp)} / ${stats.maxHp}`)}
            ${this.row('Mana', `${Math.floor(player.mana)} / ${stats.maxMana}`)}
            ${this.row('Zırh', fmt1(stats.armor))}
            ${this.row('Etkin can', `${fmt(effectiveHp)}`, 'zırh azaltmasıyla')}
            ${this.row('Mana yenilenmesi', `${fmt1(stats.manaRegen)}/sn`)}
            ${this.row('Şifa gücü', `%${fmt1(player.effects?.healPower || 0)}`)}
          </div>
        </section>
        <section class="stats-block">
          <h3>${icon('move')} Hareket</h3>
          <div class="stat-list">
            ${this.row('Hareket hızı', `${fmt1(stats.moveSpeed)} birim/sn`)}
            ${this.row('Yürüyüş bonusu', `+%${fmt1((stats.moveSpeed / 195 - 1) * 100)}`)}
            ${this.row('Saldırı hızı bonusu', `+%${fmt1(stats.speed)}`)}
            ${this.row(player.level >= 60 ? 'Miras durumu' : 'Sonraki seviye', player.level >= 60
              ? (revivalDone ? '30/30 · MAKS' : `${revivalLvl}/30 · ${fmt(revival.xp)} / ${fmt(REVIVAL_XP_PER_POINT)} XP`)
              : `${Math.floor(player.xp)} / ${nextXp} XP`,
            player.level >= 60 ? `${revival.points} harcanabilir puan` : '')}
            ${this.row('Öldürme', `${player.kills}`)}
          </div>
        </section>
      </div>

      ${this.revivalSection(player)}

      <section class="stats-block stats-wide">
        <h3>${icon('mastery')} Kalıcı bonuslar</h3>
        <div class="stats-columns">
          <div class="stat-list">
            ${this.row('Takım sinerjisi', synergy.active.length ? synergy.active.map((set) => set.name).join(', ') : 'Yok')}
            ${this.row('Sinerji hasarı', `+%${fmt1(synergy.bonuses.damage * 100)}`)}
            ${this.row('Sinerji zırhı', `+%${fmt1(synergy.bonuses.armor * 100)}`)}
            ${this.row('Sinerji canı', `+%${fmt1(synergy.bonuses.hp * 100)}`)}
            ${this.row('Kademe rezonansı', resonanceLine(player.resonance))}
            ${this.row('Av koleksiyonu', `${uniqueBossCount(player.progress)}/${HUNT_SPOTS.length} · +%${fmt1(huntAttackPct(player.progress))} saldırı`)}
          </div>
          <div class="stat-list">
            ${this.row('Ustalık', `Sv ${mastery.level} · ${Math.floor(mastery.xp)} / ${masteryXpNeeded(mastery.level)} XP`)}
            ${this.row('Ağaç: saldırı / hız', `+%${fmt1(skills.attackPct)} / +%${fmt1(skills.attackSpeedPct)}`) }
            ${this.row('Ağaç: can / zırh', `+%${fmt1(skills.hpPct)} / +%${fmt1(skills.armorPct)}`) }
            ${this.row('Kritik hasarı bonusu', `+%${fmt1(stats.critDamage || 0)}`, `toplam ${fmt1(critMult)}x`)}
            ${this.row('Yetenek hasarı', `+%${fmt1(stats.abilityPower || 0)}`)}
            ${this.row('Bekleme azaltma', `%${fmt1(stats.cooldownReduction || 0)}`)}
            ${this.row('Gelen hasar azaltma', `%${fmt1(stats.damageReduction || 0)}`)}
            ${this.row('Kutsamalar', BLESSINGS.map((def) => `${def.icon}${blessingLevel(player, def.id)}`).join(' · '))}
          </div>
        </div>
      </section>
      <p class="micro-hint">K ile beceri ağacını, I ile envanteri açabilirsin. Beceri puanları seviye başına 1 gelir.</p>
    `;
  }
}
