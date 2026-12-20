import { randomSeed, setRandomSeed } from '../utils.js';
import { economySummary } from '../systems/economy.js';
import { modelCache } from '../world/model-bake.js';

/**
 * Geliştirici paneli.
 *
 * Yalnızca `?debug=1` ile açılır ve F3 ile gizlenip gösterilir. Oyuncu verisini
 * değiştirmez: kare süresi, varlık sayıları, kamera ve savaş hissi sayaçlarını
 * gösterir; tohumu değiştirerek spawn/ganimet dizisini yeniden üretir.
 */
export class DebugUI {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('debug-panel');
    this.body = document.getElementById('dbg-body');
    this.fpsEl = document.getElementById('dbg-fps');
    this.seedEl = document.getElementById('dbg-seed');
    this.timer = 0;

    document.getElementById('dbg-close')?.addEventListener('click', () => this.close());
    document.getElementById('dbg-reseed')?.addEventListener('click', () => this.applySeed());
    this.seedEl?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      this.applySeed();
    });
  }

  get enabled() {
    return this.game.debugEnabled === true;
  }

  isOpen() {
    return !!this.panel && !this.panel.classList.contains('hidden');
  }

  open() {
    if (!this.enabled || !this.panel) return;
    this.panel.classList.remove('hidden');
    if (this.seedEl && document.activeElement !== this.seedEl) {
      this.seedEl.value = randomSeed() ?? '';
    }
    this.render();
  }

  close() {
    this.panel?.classList.add('hidden');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  /** Tohumu uygular; sonraki spawn, ganimet ve hasar zarları bu diziden gelir. */
  applySeed() {
    const raw = (this.seedEl?.value || '').trim();
    const seed = Number(raw);
    if (!raw || !Number.isFinite(seed)) {
      this.game.ui?.toast('Geçerli bir tohum sayısı gir.', 'warn');
      return;
    }
    const applied = setRandomSeed(seed);
    if (applied === null) {
      this.game.ui?.toast('Tohum uygulanamadı.', 'bad');
      return;
    }
    this.seedEl.value = applied;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('debug', '1');
      url.searchParams.set('seed', String(applied));
      window.history.replaceState(null, '', url);
    } catch {
      // Adres çubuğu güncellenemezse oyun çalışmaya devam eder.
    }
    this.game.ui?.toast(`Tohum ${applied} uygulandı: yeni spawn ve ganimet dizisi.`, 'good');
    this.render();
  }

  update(dt) {
    if (!this.isOpen()) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.2;
    this.render();
  }

  render() {
    const game = this.game;
    const player = game.player;
    if (!this.body || !player) return;
    if (this.fpsEl) this.fpsEl.textContent = `FPS ${Math.round(game.fps || 0)}`;

    const hour = Math.floor(game.clock || 0).toString().padStart(2, '0');
    const minute = Math.floor(((game.clock || 0) % 1) * 60).toString().padStart(2, '0');
    const alive = game.monsters.filter(
      (monster) => !monster.dead && (!monster.sceneId || monster.sceneId === game.sceneId),
    ).length;
    const speed = Math.round(Math.hypot(player.vx || 0, player.vy || 0));
    const combo = 1 + Math.min(5, game.combo?.stacks || 0) * 0.06;
    const perf = game.perf?.stats?.() ?? null;
    const perfLine = perf?.samples ? game.perf.summaryLine() : 'ölçüm yok';
    const perfDrops = perf?.total
      ? `${perf.dropped}/${perf.total} kare · %${Math.round(perf.dropRate * 100)}`
      : '—';
    // Model önbelleği: isabet/ıska, pişirme maliyeti ve tavan doluluğu.
    const model = modelCache.stats();
    const modelLine = model.bakes || model.hits || model.size
      ? `${model.hits} isabet / ${model.misses} ıska · ${model.bakes} pişirme · ${model.bakeMs.toFixed(2)} ms · kova ${model.size}`
      : '—';

    // Ekonomi: bugünün giriş/çıkışı ve en büyük kalemler.
    const money = economySummary(player, 3);
    const flowLine = money.flows.length
      ? money.flows.map((flow) => `${flow.label} +${flow.in}/-${flow.out}`).join(' · ')
      : 'kayıt yok';

    const rows = [
      ['Kare', `${(game.frameMs || 0).toFixed(1)} ms · zoom ${game.zoom}`],
      ['Kese', `+${money.in} / -${money.out} · net ${money.net >= 0 ? '+' : ''}${money.net}`],
      ['Akış', flowLine],
      ['Bütçe', perfLine],
      ['Ölçüm', perfDrops],
      ['Model', modelLine],
      ['Sahne', `${game.sceneId} · ${alive} canlı`],
      ['Konum', `${Math.round(player.x)}, ${Math.round(player.y)} · ${speed} px/sn`],
      ['Can', `${Math.round(player.hp)} / ${player.stats.maxHp} · mana ${Math.round(player.mana)}`],
      ['Kamera', `${Math.round(game.camera.x)}, ${Math.round(game.camera.y)} · ${Math.round(game.camera.w)}×${Math.round(game.camera.h)}`],
      ['Saat', `${hour}:${minute} · gün ${(game.dayIndex || 0) + 1}`],
      ['Nesne', `fx ${game.fx.length} · yazı ${game.floatingTexts.length} · bot ${game.bots?.bots?.length ?? 0}`],
      ['Hissiyat', `hitStop ${(game.hitStop || 0).toFixed(2)} · flash ${(game.hurtFlash || 0).toFixed(2)}`],
      ['Kombo', `x${combo.toFixed(2)} · seri ${game.streak?.count || 0}`],
      ['Hedef', player.target?.name || '—'],
    ];

    this.body.innerHTML = rows
      .map(([key, value]) => `<div class="dbg-row"><span>${key}</span><b>${value}</b></div>`)
      .join('');

    if (this.seedEl && document.activeElement !== this.seedEl) {
      this.seedEl.value = randomSeed() ?? '';
    }
  }
}
