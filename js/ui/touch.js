/**
 * Dokunmatik kontroller: sanal joystick + eylem düğmeleri.
 *
 * Yalnızca dokunmatik cihazlarda görünür (ilk dokunuşta etkinleşir), masaüstünde
 * hiç görünmez ve klavye/fare davranışını değiştirmez. Joystick `game.touchVector`
 * yazar; game döngüsü bunu klavye girdisiyle birleştirir.
 */

import { setting } from '../systems/settings.js';

export const TOUCH_SIZE_MIN = 56;
export const TOUCH_SIZE_MAX = 80;
export const TOUCH_OPACITY_MIN = 0.3;
/** Joystick ölü bölgesi: parmak titremesi karakteri yürütmez. */
export const TOUCH_DEAD_ZONE = 0.16;
/** Basılı tutunca saldırının yenilenme aralığı (sn). */
export const TOUCH_ATTACK_REPEAT = 0.14;

/**
 * Düğme boyutu/saydamlığı CSS değişkenlerine yazılır.
 *
 * Sabit piksel yerine değişken kullanılıyor: ayar değiştiğinde yeniden çizim
 * gerekmiyor, tarayıcı yalnızca stil değişkenini güncelliyor.
 */
export function applyTouchScale(settings = null) {
  if (typeof document === 'undefined') return;
  const rawSize = Number(settings?.touchSize ?? setting('touchSize'));
  const rawOpacity = Number(settings?.touchOpacity ?? setting('touchOpacity'));
  const size = Number.isFinite(rawSize) ? rawSize : 64;
  const opacity = Number.isFinite(rawOpacity) ? rawOpacity : 0.8;
  const root = document.documentElement;
  root.style.setProperty('--touch-size', `${Math.min(TOUCH_SIZE_MAX, Math.max(TOUCH_SIZE_MIN, size))}px`);
  root.style.setProperty('--touch-opacity', String(Math.min(1, Math.max(TOUCH_OPACITY_MIN, opacity))));
}

export class TouchControls {
  constructor(game) {
    this.game = game;
    this.root = null;
    this.vector = { x: 0, y: 0 };
    this.active = false;
    this.pointerId = null;
    applyTouchScale();
    this.build();
  }

  build() {
    if (typeof document === 'undefined') return;
    const wrap = document.createElement('div');
    wrap.id = 'touch-controls';
    wrap.className = 'touch-controls hidden';
    wrap.innerHTML = `
      <div class="touch-stick" id="touch-stick">
        <div class="touch-stick-base"></div>
        <div class="touch-stick-knob" id="touch-knob"></div>
      </div>
      <div class="touch-actions">
        <button class="touch-btn attack" id="touch-attack" aria-label="Saldır">⚔</button>
        <button class="touch-btn" id="touch-potion" aria-label="İksir">🧪<span class="touch-badge" id="touch-potion-count">0</span></button>
        <button class="touch-btn small" id="touch-ability" aria-label="Yetenek">✦<span class="touch-badge" id="touch-ability-cd"></span></button>
        <button class="touch-btn small" id="touch-interact" aria-label="Etkileşim">◎</button>
      </div>
    `;
    document.body.appendChild(wrap);
    this.root = wrap;
    this.stick = wrap.querySelector('#touch-stick');
    this.knob = wrap.querySelector('#touch-knob');
    this.attackBtn = wrap.querySelector('#touch-attack');
    this.potionBtn = wrap.querySelector('#touch-potion');
    this.abilityBtn = wrap.querySelector('#touch-ability');
    this.potionCount = wrap.querySelector('#touch-potion-count');
    this.abilityCd = wrap.querySelector('#touch-ability-cd');
    this.bindStick();
    // Saldırı: basılı tutunca tekrarlar (her dokunuşta yeniden basmak gerekmez).
    this.attackBtn?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (this.game.player?.dead) return;
      this.game.touchAttack = 1.2;
      this.startAttackHold();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      this.attackBtn?.addEventListener(type, () => this.stopAttackHold());
    }
    this.potionBtn?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (this.game.player?.dead) return;
      this.game.usePotion?.();
    });
    this.abilityBtn?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (this.game.player?.dead) return;
      this.game.castAbility?.(0);
    });
    wrap.querySelector('#touch-interact')?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.game.interactNearest?.();
    });
    // Dokunmatik cihazı yalnızca gerçek bir dokunuşta ortaya çıkar.
    window.addEventListener('touchstart', () => this.enable(), { passive: true, once: true });
    if (window.matchMedia?.('(pointer: coarse)').matches) this.enable();
  }

  enable() {
    if (this.active) return;
    this.active = true;
    this.root?.classList.remove('hidden');
    this.tick();
  }

  /** Basılı tutarak saldırı: dokunmatikte sürekli vuruş beklentisi. */
  startAttackHold() {
    if (this.attackHold) return;
    this.attackHold = setInterval(() => {
      if (!this.active || this.game.player?.dead) {
        this.stopAttackHold();
        return;
      }
      this.game.touchAttack = 1.2;
    }, TOUCH_ATTACK_REPEAT * 1000);
  }

  stopAttackHold() {
    if (!this.attackHold) return;
    clearInterval(this.attackHold);
    this.attackHold = null;
  }

  /**
   * Düğme durumları: iksir sayısı, bekleme süresi ve ölü/boş görünümü.
   * `game.update` içinde her kare çağrılır; hesaplama yok, yalnızca metin.
   */
  tick() {
    if (!this.active || !this.potionBtn) return;
    const player = this.game.player;
    if (!player) return;
    const dead = !!player.dead;
    this.attackBtn?.classList.toggle('is-disabled', dead);
    this.potionBtn.classList.toggle('is-empty', (player.potions || 0) <= 0);
    this.potionBtn.classList.toggle('is-disabled', dead);
    this.abilityBtn?.classList.toggle('no-mana', false);
    if (this.potionCount) this.potionCount.textContent = String(player.potions || 0);
    if (this.abilityCd) {
      const cd = Number(player.cooldowns?.[0]) || 0;
      this.abilityCd.textContent = cd > 0.05 ? (cd >= 1 ? String(Math.ceil(cd)) : cd.toFixed(1)) : '';
      this.abilityCd.classList.toggle('hidden', cd <= 0.05);
    }
  }

  bindStick() {
    const stick = this.stick;
    if (!stick) return;
    const radius = 54;
    const move = (event) => {
      const rect = stick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = event.clientX - cx;
      let dy = event.clientY - cy;
      const length = Math.hypot(dx, dy);
      // Ölü bölge: küçük titremeler yürüyüşe dönüşmez.
      if (length < radius * TOUCH_DEAD_ZONE) {
        this.knob.style.transform = 'translate(0, 0)';
        this.vector.x = 0;
        this.vector.y = 0;
        this.game.touchVector = null;
        return;
      }
      if (length > radius) {
        dx = (dx / length) * radius;
        dy = (dy / length) * radius;
      }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.vector.x = dx / radius;
      this.vector.y = dy / radius;
      this.game.touchVector = this.vector;
    };
    const release = () => {
      this.pointerId = null;
      this.stopAttackHold();
      this.knob.style.transform = 'translate(0, 0)';
      this.vector.x = 0;
      this.vector.y = 0;
      this.game.touchVector = null;
      stick.classList.remove('active');
    };
    stick.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.pointerId = event.pointerId;
      stick.setPointerCapture?.(event.pointerId);
      stick.classList.add('active');
      move(event);
    });
    stick.addEventListener('pointermove', (event) => {
      if (this.pointerId !== event.pointerId) return;
      move(event);
    });
    stick.addEventListener('pointerup', release);
    stick.addEventListener('pointercancel', release);
    stick.addEventListener('lostpointercapture', release);
  }
}
