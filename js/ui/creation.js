import { CLASSES, CLASS_LIST } from '../data/classes.js';
import { drawPortrait } from './portrait.js';
import { icon } from './icons.js';
import {
  GENDERS, SKIN_TONES, HAIR_STYLES, HAIR_COLORS, EYE_COLORS, ACCENTS,
  defaultAppearance, normalizeAppearance,
} from './appearance.js';

export class CreationScreen {
  constructor({ onStart }) {
    this.root = document.getElementById('create-screen');
    this.cardRoot = document.getElementById('class-cards');
    this.nameInput = document.getElementById('create-name');
    this.startButton = document.getElementById('btn-start');
    this.errorEl = document.getElementById('create-error');
    this.onStart = onStart;
    this.selected = 'warrior';
    this.appearance = defaultAppearance('warrior');
    this.buildAppearancePanel();
    this.render();
    this.startButton.addEventListener('click', () => this.submit());
    this.nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.submit();
    });
  }

  /** Görünüm seçenekleri: saç, ten, göz ve vurgu rengi. */
  buildAppearancePanel() {
    const anchor = this.cardRoot;
    const panel = document.createElement('section');
    panel.className = 'look-panel';
    panel.innerHTML = `
      <div class="look-head">
        <h3>Görünüm</h3>
        <span class="look-hint">Seçimlerin hem portrede hem oyun içinde görünür.</span>
      </div>
      <div class="look-body">
        <canvas class="look-preview" width="132" height="132" aria-label="Karakter önizleme"></canvas>
        <div class="look-options" id="look-options"></div>
      </div>
    `;
    anchor.insertAdjacentElement('afterend', panel);
    this.lookPanel = panel;
    this.lookPreview = panel.querySelector('.look-preview');
    this.lookOptions = panel.querySelector('#look-options');
    this.renderLookOptions();
  }

  renderLookOptions() {
    const rows = [
      { key: 'gender', label: 'Cinsiyet', list: GENDERS, swatch: null },
      { key: 'skin', label: 'Ten', list: SKIN_TONES, swatch: 'color' },
      { key: 'hairStyle', label: 'Saç', list: HAIR_STYLES, swatch: null },
      { key: 'hairColor', label: 'Saç Rengi', list: HAIR_COLORS, swatch: 'color' },
      { key: 'eye', label: 'Göz', list: EYE_COLORS, swatch: 'color' },
      { key: 'accent', label: 'Vurgu', list: ACCENTS, swatch: 'color' },
    ];
    this.lookOptions.innerHTML = rows.map((row) => `
      <div class="look-row">
        <span class="look-label">${row.label}</span>
        <div class="look-chips">
          ${row.list.map((option) => {
            const active = this.appearance[row.key] === option.id;
            if (row.key === 'gender' && option.id === 'kadin' && this.appearance.hairStyle === 'short' && !this.genderTouched) {
              // Kadın seçildiğinde saç stili hâlâ varsayılansa uzun saça geç.
              this.appearance.hairStyle = 'long';
            }
            const color = row.key === 'accent' && !option.color
              ? (CLASSES[this.selected]?.color || '#7dd3fc')
              : (option.color || null);
            return `<button type="button" class="look-chip${active ? ' active' : ''}" data-key="${row.key}" data-id="${option.id}">
              ${color ? `<span class="look-swatch" style="background:${color}"></span>` : ''}
              <span>${option.label}</span>
            </button>`;
          }).join('')}
        </div>
      </div>
    `).join('');

    this.lookOptions.querySelectorAll('.look-chip').forEach((button) => {
      button.addEventListener('click', () => {
        if (button.dataset.key === 'hairStyle') this.genderTouched = true;
        this.appearance[button.dataset.key] = button.dataset.id;
        this.renderLookOptions();
        this.drawPreview();
        this.redrawCards();
      });
    });
    this.drawPreview();
  }

  drawPreview() {
    if (!this.lookPreview) return;
    drawPortrait(this.lookPreview, this.selected, { appearance: this.appearance });
  }

  redrawCards() {
    this.cardRoot.querySelectorAll('.cc-portrait').forEach((canvas) => {
      const clsId = canvas.dataset.cls;
      if (clsId) drawPortrait(canvas, clsId, { appearance: this.appearance });
    });
  }

  render() {
    this.cardRoot.innerHTML = '';
    for (const id of CLASS_LIST) {
      const cls = CLASSES[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `class-card${this.selected === id ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="cc-top">
          <canvas class="cc-portrait" data-cls="${id}" width="88" height="88" style="border-color:${cls.color}55"></canvas>
          <div>
            <h3>${cls.name}</h3>
            <div class="cc-role">${cls.role}</div>
          </div>
        </div>
        <p>${cls.desc}</p>
        <div class="cc-stats">
          <div><span>Can</span><b>${cls.hp}</b></div>
          <div><span>Saldırı</span><b>${cls.attack}</b></div>
          <div><span>Zırh</span><b>${cls.armor}</b></div>
          <div><span>Kritik</span><b>${cls.crit}%</b></div>
          <div><span>Menzil</span><b>${cls.range}</b></div>
          <div><span>Silah</span><b>${cls.weaponLabel}</b></div>
        </div>
        <div class="cc-traits">
          <span class="cc-trait up">${cls.strength}</span>
          <span class="cc-trait down">${cls.weakness}</span>
        </div>
        <div class="cc-abilities">
          ${cls.abilities.map((ability) => `<span class="cc-ability">${icon(ability.iconName)} ${ability.name}</span>`).join('')}
        </div>
      `;
      card.addEventListener('click', () => {
        this.selected = id;
        const gender = this.appearance?.gender || 'erkek';
        this.appearance = defaultAppearance(id);
        this.appearance.gender = gender;
        if (gender === 'kadin' && this.appearance.hairStyle === 'short') this.appearance.hairStyle = 'long';
        this.render();
        this.renderLookOptions();
      });
      this.cardRoot.appendChild(card);
    }
    this.redrawCards();
  }

  show() {
    this.root.classList.remove('hidden');
    setTimeout(() => this.nameInput.focus(), 60);
  }

  hide() {
    this.root.classList.add('hidden');
  }

  submit() {
    const name = this.nameInput.value.trim().replace(/\s+/g, ' ');
    if (!/^[\p{L}0-9 _.-]{2,16}$/u.test(name)) {
      this.errorEl.textContent = 'Geçerli bir karakter adı gir (2-16 karakter, harf/rakam).';
      this.errorEl.classList.remove('hidden');
      this.nameInput.focus();
      return;
    }
    this.errorEl.classList.add('hidden');
    this.hide();
    this.onStart({
      name,
      cls: this.selected,
      appearance: normalizeAppearance(this.appearance, this.selected),
    });
  }
}
