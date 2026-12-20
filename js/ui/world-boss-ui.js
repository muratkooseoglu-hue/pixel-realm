import { WORLD_BOSS_ARENA, contributionRows, worldBossRewardFor } from '../systems/world-boss.js';
import { CLASSES } from '../data/classes.js';
import { fmt } from '../utils.js';

/**
 * Dünya bossu hasar tablosu (sol panel).
 *
 * Savaş sırasında her 0,3 saniyede tazelenir: boss canı, kalan süre ve hasar
 * veren herkesin sıralaması. Boss öldükten/geri çekildikten sonra 15 saniye
 * sonuç tablosu olarak kalır; yaklaşan boss 10 dakika kala üstteki büyük
 * uyarı bandıyla ve geri sayımla duyurulur.
 */
export class WorldBossUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('world-boss-panel');
    this.nameEl = document.getElementById('wb-name');
    this.stateEl = document.getElementById('wb-state');
    this.timerEl = document.getElementById('wb-timer');
    this.hpFill = document.getElementById('wb-hp-fill');
    this.hpText = document.getElementById('wb-hp-text');
    this.metaEl = document.getElementById('wb-meta');
    this.boardEl = document.getElementById('wb-board');
    this.noteEl = document.getElementById('wb-note');
    this.alertEl = document.getElementById('world-boss-alert');
    this.alertTitle = document.getElementById('wba-title');
    this.alertSub = document.getElementById('wba-sub');
    this.alertTime = document.getElementById('wba-time');
    // Hasar tablosu DOM'u en fazla ~3 kez/sn yeniden kurulur.
    this.boardAt = 0;
  }

  /** Üstteki dev duyuru bandı: yaklaşan boss geri sayımı ve savaş başlangıcı. */
  showAlert(mode, title, sub, timeText) {
    if (!this.alertEl) return;
    const visible = mode !== 'hide';
    this.alertEl.classList.toggle('hidden', !visible);
    if (!visible) return;
    this.alertEl.classList.toggle('live', mode === 'live');
    this.alertTitle.textContent = title;
    this.alertSub.textContent = sub;
    this.alertTime.textContent = timeText;
  }

  isOpen() {
    return !!this.panel && !this.panel.classList.contains('hidden');
  }

  show(visible) {
    this.panel?.classList.toggle('hidden', !visible);
  }

  escape(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** Katkı satırı: sıra, sınıf, hasar, pay ve sıraya göre ödül. */
  row(entry) {
    const share = entry.share * 100;
    const rank = entry.rank;
    const cls = CLASSES[entry.cls];
    const medal = rank === 1 ? '①' : rank === 2 ? '②' : rank === 3 ? '③' : String(rank);
    return `
      <li class="wb-row${entry.isPlayer ? ' self' : ''}${rank <= 3 ? ' top' : ''}">
        <span class="wb-rank">${medal}</span>
        <span class="wb-cls" style="color:${cls?.color || '#9fb6c9'}" title="${cls?.name || 'Savaşçı'}">${cls?.icon || '•'}</span>
        <span class="wb-who">
          <b>${this.escape(entry.name)}</b>
          <small>Sv ${entry.level}${entry.isPlayer ? ' · sen' : ''}${entry.id === this.game.worldBoss?.lastHitId ? ' · son vuruş' : ''}</small>
        </span>
        <span class="wb-dmg">${fmt(Math.round(entry.damage))}<small>%${share.toFixed(1)}</small><small class="wb-tier">≈ ${fmt(entry.reward.gold)} altın</small></span>
      </li>
    `;
  }

  board(rows, timedOut = false) {
    if (!rows.length) return '<li class="wb-empty">Henüz hasar veren yok. İlk vuruşu sen yap!</li>';
    const ranked = contributionRows(rows, timedOut);
    const top = ranked.slice(0, 10);
    const html = top.map((entry) => this.row(entry)).join('');
    const playerIndex = ranked.findIndex((entry) => entry.isPlayer);
    if (playerIndex >= 10) {
      return `${html}<li class="wb-gap">···</li>${this.row(ranked[playerIndex])}`;
    }
    return html;
  }

  refresh(force = false) {
    const system = this.game.worldBoss;
    if (!this.panel || !system) return;
    const boss = system.activeMonster();

    if (boss) {
      this.show(true);
      this.panel.classList.toggle('enraged', !!boss.enraged);
      this.nameEl.textContent = boss.name;
      this.stateEl.textContent = boss.enraged ? 'ÇILGINKEN · %50 hasar direnci' : 'Kıyamet Arenası · Sv 60';
      const elapsed = Date.now() - system.startedAt;
      if (elapsed < 9000) {
        this.showAlert('live', 'DÜNYA BOSSU UYANDI', 'Kıyamet Arenası · savaş başladı', system.timeLeft());
      } else {
        this.showAlert('hide');
      }
      this.timerEl.textContent = system.timeLeft();
      const ratio = Math.max(0, boss.hp / boss.maxHp);
      this.hpFill.style.width = `${ratio * 100}%`;
      this.hpText.textContent = `${fmt(Math.round(boss.hp))} / ${fmt(boss.maxHp)}`;
      // Tablo ve DPS bloğu innerHTML ile yeniden kuruluyor: her 0,3 sn'de
      // reflow üretmemek için en fazla ~3 kez/sn tazelenir. Can, süre ve öfke
      // durumu ise her çağrıda güncellenir.
      const nowMs = Date.now();
      if (force || nowMs - this.boardAt >= 350) {
        this.boardAt = nowMs;
        const rows = system.ranked();
        const total = rows.reduce((sum, entry) => sum + entry.damage, 0);
        const fightSeconds = Math.max(1, (nowMs - system.startedAt) / 1000);
        const dps = total / fightSeconds;
        const playerRank = rows.findIndex((entry) => entry.isPlayer) + 1;
        const projected = playerRank > 0 ? worldBossRewardFor(playerRank) : null;
        this.metaEl.innerHTML = `<span>${rows.length} savaşçı</span><span>${fmt(Math.round(total))} toplam hasar</span><span>${fmt(Math.round(dps))} DPS</span><span>${projected ? `Sıran #${playerRank} · ${fmt(projected.gold)} altın` : 'hasar ver — ödül al'}</span>`;
        this.noteEl.textContent = boss.enraged
          ? 'Öfke fazı: skill döngüsü hızlandı, gelen hasar yarıya indi.'
          : 'Hasar veren herkes ödül alır; ilk 20/10/5/3/1 daha iyi ödül. Ölüm cezasız, güvenli kampta doğulur.';
        this.boardEl.innerHTML = this.board(rows);
      }
      return;
    }

    const result = system.result;
    if (result) {
      this.show(true);
      this.panel.classList.remove('enraged');
      this.nameEl.textContent = 'Kıyamet Bekçisi Karnak';
      this.stateEl.textContent = result.timedOut ? 'Süre doldu · kısmi ödüller' : 'Devrildi · ödüller dağıtıldı';
      this.timerEl.textContent = 'SONUÇ';
      this.showAlert('hide');
      const ratio = result.timedOut ? 0.01 : 0;
      this.hpFill.style.width = `${ratio * 100}%`;
      this.hpText.textContent = result.timedOut ? 'Boss geri çekildi' : 'Boss yenildi';
      const reward = result.reward;
      const rewardText = reward
        ? `${result.playerRank}. sıra · ${fmt(reward.gold)} altın · ${reward.essence} öz · ${reward.forge} cevher${reward.evo ? ` · ${reward.evo} evrim` : ''}`
        : 'Hasar vermedin — ödül yok.';
      this.metaEl.innerHTML = `<span>${result.rows.length} savaşçı</span><span>${fmt(Math.round(result.total))} toplam hasar</span>`;
      this.noteEl.textContent = rewardText;
      this.boardEl.innerHTML = this.board(result.rows, result.timedOut);
      return;
    }

    const countdown = system.countdown();
    if (countdown) {
      this.show(true);
      this.panel.classList.remove('enraged');
      this.nameEl.textContent = 'Dünya Bossu yaklaşıyor';
      this.stateEl.textContent = `${countdown.label} · Kıyamet Arenası`;
      const seconds = Math.max(0, Math.ceil(countdown.ms / 1000));
      const timeText = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      this.timerEl.textContent = timeText;
      this.hpFill.style.width = '0%';
      this.hpText.textContent = 'Hazırlan';
      this.metaEl.innerHTML = '<span>15 dakikalık dünya etkinliği</span><span>Kıyamet Arenası</span>';
      this.noteEl.textContent = 'Kasaba güneydoğusundaki Kıyamet Kapısı\'ndan arenaya geç. Boss doğduğunda canlı hasar tablosu açılır.';
      this.boardEl.innerHTML = '<li class="wb-empty">Boss henüz doğmadı.</li>';
      this.showAlert('soon', 'DÜNYA BOSSU YAKLAŞIYOR', 'Kıyamet Arenası · Kıyamet Kapısı açık', timeText);
      return;
    }

    this.showAlert('hide');
    this.show(false);
  }
}
