import { RISK_LEVELS, riskPreview } from '../systems/dungeon.js';
import { dungeonRecords, formatClearTime } from '../systems/dungeon-records.js';
import { arenaBoard } from '../systems/arena-records.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';
import { icon } from './icons.js';

export class DungeonUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('dungeon-panel');
    this.body = document.getElementById('dungeon-body');
    this.title = document.getElementById('dungeon-title');
    this.floor = 0;
    this.mode = 'solo';
    this.bind();
    registerPanel('dungeon', () => this.close());
  }

  bind() {
    document.getElementById('btn-dungeon')?.addEventListener('click', () => this.toggle());
    this.body?.addEventListener('click', (event) => {
      const risk = event.target.closest?.('[data-risk]');
      if (risk) {
        this.game.dungeon.setRisk(Number(risk.dataset.risk));
        return;
      }
      const floor = event.target.closest?.('[data-floor]');
      if (floor) {
        this.floor = Number(floor.dataset.floor);
        this.refresh();
        return;
      }
      const mode = event.target.closest?.('[data-mode]');
      if (mode) {
        this.mode = mode.dataset.mode;
        this.refresh();
        return;
      }
      const enter = event.target.closest?.('[data-enter]');
      if (!enter) return;
      const kind = enter.dataset.enter;
      const ok = this.game.dungeon.enter(kind, {
        floor: this.floor,
        mode: this.mode,
        risk: this.game.dungeon.risk,
      });
      if (ok) this.close();
    });
    document.getElementById('btn-leave-dungeon')?.addEventListener('click', () => {
      if (!this.game.dungeon.active) return;
      this.game.dungeon.exit(true);
      this.close();
    });
  }

  isOpen() {
    return this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    focusPanel('dungeon');
    this.panel?.classList.remove('hidden');
    this.refresh();
  }

  close() {
    this.panel?.classList.add('hidden');
    blurPanel('dungeon');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  refresh() {
    if (!this.isOpen()) return;
    const game = this.game;
    if (!this.body) return;
    const info = game.dungeon.info();
    const leave = document.getElementById('btn-leave-dungeon');
    if (leave) leave.style.display = info ? '' : 'none';
    if (!info) {
      const progress = game.player?.progress;
      const maxFloor = progress?.dungeon?.maxFloor || 1;
      this.floor = Math.min(Math.max(0, this.floor), Math.max(0, maxFloor - 1));
      const canArena = game.dungeon.canEnter('arena', { mode: this.mode });
      const canKrypt = game.dungeon.canEnter('krypt', { floor: this.floor, mode: this.mode });
      const seals = ['treant', 'guardian', 'ashlord', 'frostking']
        .filter((id) => progress?.bosses?.[id]).length;
      const used = game.dungeon.arenaUsedToday();
      const records = dungeonRecords(progress);
      const preview = riskPreview(game.player?.level || 1, game.dungeon.risk);
      const arena = arenaBoard(progress, game.player?.level || 1, game.dungeon.risk);
      const hasParty = game.party?.members?.().length > 0;
      this.title.textContent = 'Zindanlar · Doğrudan Giriş';
      this.body.innerHTML = `
        <div class="d-entry d-direct">
          <div class="d-entry-head"><span>${icon('dungeon')} Kript</span><span class="tag">3 kat</span></div>
          <p class="micro-hint">Portala yürümek zorunda değilsin. Katı, riski ve grubu seç; doğrudan in. Her kat dalga dalga uyanır, üçüncü katta Kat Bekçisi var.</p>
          <div class="d-option-row">
            <span class="d-option-label">Başlangıç katı</span>
            ${[0, 1, 2].map((floor) => `<button class="btn small${floor === this.floor ? ' primary' : ''}" data-floor="${floor}" ${floor + 1 > maxFloor ? 'disabled' : ''}>
              ${floor + 1}. kat${floor + 1 > maxFloor ? ' 🔒' : ''}
            </button>`).join('')}
          </div>
          <div class="d-option-row">
            <span class="d-option-label">Mod</span>
            <button class="btn small${this.mode === 'solo' ? ' primary' : ''}" data-mode="solo">Solo</button>
            <button class="btn small${this.mode === 'group' ? ' primary' : ''}" data-mode="group" ${hasParty ? '' : 'disabled'}>Grup${hasParty ? ` (${game.party.members().length})` : ' · grup yok'}</button>
          </div>
          <div class="d-option-row">
            <span class="d-option-label">Risk</span>
            ${RISK_LEVELS.map((risk) => `<button class="btn small${risk.level === game.dungeon.risk ? ' primary' : ''}" data-risk="${risk.level}">${risk.label} ×${risk.reward}</button>`).join('')}
          </div>
          <div class="d-preview">
            <span class="d-preview-label">${preview.label} önizleme</span>
            <span class="d-preview-val">~${preview.gold.toLocaleString('tr-TR')} altın · ${preview.xp.toLocaleString('tr-TR')} XP</span>
            <span class="d-preview-note">${preview.note} ${preview.rarity} eşya.</span>
          </div>
          <div class="d-enter-row">
            <span class="d-status ${progress?.dungeon?.clears ? 'ok' : ''}">Tamamlanma: ${progress?.dungeon?.clears || 0} · Açık kat: ${maxFloor}/3</span>
            <button class="btn primary" data-enter="krypt" ${canKrypt.ok ? '' : 'disabled'} title="${canKrypt.ok ? 'Kript\'e gir' : canKrypt.reason}">Kript'e Gir</button>
          </div>
          ${canKrypt.ok ? '' : `<p class="micro-hint warn">${canKrypt.reason}</p>`}
        </div>
        <div class="d-entry d-direct">
          <div class="d-entry-head"><span>🏛 Kadim Arena</span><span class="tag">4 dalga</span></div>
          <p class="micro-hint">Dört bölge bossunu yenince açılır. Günde bir kez, dört dalga; süre kaydedilir.</p>
          <div class="d-option-row">
            <span class="d-option-label">Mod</span>
            <button class="btn small${this.mode === 'solo' ? ' primary' : ''}" data-mode="solo">Solo</button>
            <button class="btn small${this.mode === 'group' ? ' primary' : ''}" data-mode="group" ${hasParty ? '' : 'disabled'}>Grup${hasParty ? ` (${game.party.members().length})` : ' · grup yok'}</button>
          </div>
          <div class="d-enter-row">
            <span class="d-status ${used ? 'bad' : seals === 4 ? 'ok' : ''}">Mühür: ${seals}/4 · ${used ? 'bugün kullanıldı' : canArena.ok ? 'hazır' : canArena.reason}</span>
            <button class="btn primary" data-enter="arena" ${canArena.ok ? '' : 'disabled'} title="${canArena.ok ? 'Arena\'ya gir' : canArena.reason}">Arena'ya Gir</button>
          </div>
          <div class="arena-board">
            <div class="d-entry-head"><span>⏱ Arena Süre Liderliği</span><span class="tag">${arena.label}</span></div>
            ${arena.rows.map((row) => `
              <div class="arena-row ${row.you ? 'you' : ''}">
                <span class="arena-rank">${row.rank}</span>
                <span class="arena-name">${row.name}</span>
                <span class="arena-time">${formatClearTime(row.time)}</span>
              </div>`).join('')}
            <p class="micro-hint">${arena.playerRank
              ? `Sen ${arena.playerRank}. sıradasın (${formatClearTime(arena.player.time)}).`
              : 'Henüz bir arena süresi kaydetmedin — dört dalgayı bitir, tabloya gir.'} Tablo her hafta yenilenir.</p>
          </div>
        </div>
        <div class="d-entry d-records">
          <div class="d-entry-head"><span>🏆 En İyi Temizlik Süreleri</span><span class="tag">${records.cleared}/${records.total} risk</span></div>
          ${records.rows.map((row) => `
            <div class="record-row ${row.time ? 'done' : ''}">
              <span class="record-risk">${row.label} <em>ödül ×${row.reward}</em></span>
              <span class="record-time">${row.time ? formatClearTime(row.time) : '—'}</span>
            </div>`).join('')}
          <p class="micro-hint">${records.best
            ? `En hızlı temizlik: ${formatClearTime(records.best)} · her risk kendi rekorunu tutar.`
            : 'Henüz Kript temizliği yok. İlk rekoru sen kır.'}</p>
        </div>
        <p class="micro-hint">Risk ve ödül birlikte artar. En iyi arena süresi: ${progress?.stats?.arenaBest ? `${progress.stats.arenaBest} sn` : '—'}${arena.player ? ` · ${arena.label}: ${formatClearTime(arena.player.time)}` : ''}</p>
      `;
      return;
    }

    const pips = Array.from({ length: info.total }, (_, index) => (
      `<span class="d-pip ${index < info.floor ? 'done' : index === info.floor - 1 ? 'active' : ''}"></span>`
    )).join('');

    this.title.textContent = info.kind === 'krypt' ? 'Kript' : 'Kadim Arena';
    this.body.innerHTML = `
      <div class="d-run">
        <div class="d-run-name">${info.name}</div>
        <div class="d-pips">${pips}</div>
        <div class="d-run-meta">
          <span>Kat ${info.floor}/${info.total}</span>
          <span>Kalan: ${info.alive}</span>
          <span>Süre: ${info.elapsed} sn</span>
        </div>
        <div class="d-run-meta" style="margin-top:4px">
          <span>Risk: ${info.riskLabel}</span>
          <span>Mod: ${info.mode === 'group' ? 'Grup' : 'Solo'}</span>
          <span>Derinlik ödülü: ${info.depthGold} altın · ${info.depthXp} XP</span>
        </div>
        <p class="micro-hint">${info.alive > 0 ? 'Kalan yaratıkları temizle.' : 'Kat temizlendi, sonraki kat açılıyor...'}</p>
      </div>
    `;
  }
}
