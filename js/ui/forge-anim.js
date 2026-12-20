import { itemIconName } from '../data/items.js';
import { playSfx } from '../systems/audio.js';
import { setting } from '../systems/settings.js';
import { icon } from './icons.js';

/**
 * Demirci örs animasyonu.
 * -----------------------
 * Knight Online'daki örs ekranının mantığından (eşyaların hızla dönmesi,
 * çekicin inmesi, sonucun mühürlenmesi) esinlenir ama tamamen kendine özgü:
 * çevrede oyuncunun kendi eşyaları bir "kader çarkı" gibi döner, çekiç
 * örsün üstünde iki kez savrulur, kıvılcımlar merkezden fışkırır ve sonuç
 * altın / mavi mühür / kırık kırmızı olarak damgalanır.
 *
 * Zaman çizelgesi:
 *   0 ms    karartma + çark dönmeye başlar (hafif rüzgar sesi)
 *   620 ms  çekiç iner, gerçek basım çözülür (anvil sesi)
 *   840 ms  sonuç damgası + renk geçişi
 *   1.740 ms sahne söner, demirci tazelenir
 *
 * `reducedMotion` veya `lowFx` açıksa animasyon atlanır; basım anında çözülür.
 */

const TIMING = { windup: 620, strike: 220, reveal: 900, fade: 380 };

function motionAllowed() {
  if (typeof window === 'undefined') return false;
  if (setting('reducedMotion') || setting('lowFx')) return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

function anvilSvg() {
  return `
    <svg class="fa-anvil" viewBox="0 0 200 130" aria-hidden="true">
      <defs>
        <linearGradient id="fa-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#9fb0c1"/><stop offset="0.55" stop-color="#5c6b7a"/>
          <stop offset="1" stop-color="#2c3946"/>
        </linearGradient>
      </defs>
      <path d="M22 42h78c14 0 24 6 31 16l10 14h-44l-6 16H60l-6-16H22z" fill="url(#fa-steel)"/>
      <path d="M78 42h22l-4 46H82z" fill="#465565"/>
      <path d="M62 88h64l10 30H52z" fill="#3a4756"/>
      <path d="M46 118h96" stroke="#8fa2b4" stroke-width="7" stroke-linecap="round"/>
    </svg>
  `;
}

function hammerSvg() {
  return `
    <svg class="fa-hammer" viewBox="0 0 120 120" aria-hidden="true">
      <rect x="46" y="52" width="10" height="56" rx="4" fill="#7c4a21"/>
      <rect x="46" y="52" width="4" height="56" rx="2" fill="#a9682f" opacity="0.7"/>
      <rect x="28" y="26" width="52" height="32" rx="6" fill="#93a4b5"/>
      <rect x="28" y="26" width="52" height="10" rx="5" fill="#c7d6e3"/>
      <rect x="34" y="36" width="40" height="6" rx="3" fill="#6d7f90" opacity="0.6"/>
    </svg>
  `;
}

function wheelIcons(player) {
  const items = [
    ...Object.values(player?.equipment || {}).filter(Boolean),
    ...(player?.inventory || []),
  ];
  const wheel = [];
  for (let i = 0; i < 8; i += 1) {
    const item = items.length ? items[i % items.length] : null;
    wheel.push(item ? itemIconName(item) : 'sparkle');
  }
  return wheel;
}

function buildOverlay(item, wheel) {
  const el = document.createElement('div');
  el.className = 'forge-anim';
  el.setAttribute('aria-hidden', 'true');
  const chips = wheel.map((name, i) => (
    `<span class="fa-chip" style="--i:${i}">${icon(name)}</span>`
  )).join('');
  const sparks = Array.from({ length: 16 }, (_, i) => (
    `<span class="fa-spark" style="--a:${i * 22.5}deg;--d:${i % 3}"></span>`
  )).join('');
  el.innerHTML = `
    <div class="fa-stage">
      <div class="fa-glow"></div>
      <div class="fa-ring"></div>
      <div class="fa-wheel">${chips}</div>
      <div class="fa-item">
        <span class="fa-icon">${icon(itemIconName(item))}</span>
        <span class="fa-plus">+${item.upgrade || 0}</span>
      </div>
      <div class="fa-sparks">${sparks}</div>
      ${anvilSvg()}
      ${hammerSvg()}
      <div class="fa-flash"></div>
    </div>
    <div class="fa-banner">DÖVÜLÜYOR…</div>
  `;
  return el;
}

export class ForgeAnim {
  constructor(game) {
    this.game = game;
    this.card = document.querySelector('#forge-modal .forge-card');
    this.busy = false;
    this.el = null;
    this.timers = [];
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  cancel() {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers = [];
    this.el?.remove();
    this.el = null;
    this.busy = false;
  }

  /**
   * Basımı sahneler. `action()` gerçek `attemptUpgrade` çağrısıdır ve tam
   * çekicin indiği anda çalışır; sonuç animasyonun rengini belirler.
   */
  play({ item, safe, action, onDone }) {
    if (this.busy) return null;
    if (!this.card || !motionAllowed()) {
      const immediate = action();
      onDone?.(immediate);
      return immediate;
    }

    this.busy = true;
    this.el = buildOverlay(item, wheelIcons(this.game.player));
    this.card.appendChild(this.el);
    void this.el.offsetWidth;
    this.el.classList.add('active');
    playSfx('anvilWind');

    let result = null;
    this.later(() => {
      if (!this.el) return;
      playSfx('anvil');
      this.el.classList.add('strike');
      result = action();
      this.later(() => this.finish(result, item, safe, onDone), TIMING.strike);
    }, TIMING.windup);

    return null;
  }

  finish(result, item, safe, onDone) {
    if (!this.el) return;
    const ok = result && result.ok !== false;
    const kind = !ok ? 'reject'
      : result.success ? 'win'
        : result.warded ? 'ward'
          : result.destroyed ? 'lose'
            : safe ? 'safe' : 'lose';
    this.el.classList.add(kind);
    this.el.classList.add('locked');

    const banner = this.el.querySelector('.fa-banner');
    if (banner) {
      banner.textContent = {
        win: `+${item.upgrade || 1} · YÜKSELDİ`,
        ward: 'MÜHÜR KORUDU',
        lose: 'EŞYA KIRILDI',
        safe: 'GÜVENLİ BASIM',
        reject: 'OLMADI',
      }[kind] || 'TAMAM';
    }

    playSfx({
      win: 'anvilWin', ward: 'anvilWard', lose: 'anvilBreak', safe: 'anvilWard', reject: 'click',
    }[kind] || 'click');

    const fadeDelay = !ok ? 420 : TIMING.reveal;
    this.later(() => {
      this.el?.classList.add('out');
      this.later(() => {
        this.el?.remove();
        this.el = null;
        this.busy = false;
        onDone?.();
      }, TIMING.fade);
    }, fadeDelay);
  }
}
