import { RARITIES, STAT_META, SLOT_LABELS } from '../config.js';
import {
  computeItemValue, enchantList, getItemStats, itemEffectsList, itemStatsList, itemTitle, itemIconName,
  slotLabel, itemRequirement,
} from '../data/items.js';
import { CLASSES, canEquip } from '../data/classes.js';
import { GEM_TYPES, gemLabel, gemStatText, tierStyle } from '../systems/gems.js';
import { fmt, fmt1, clamp } from '../utils.js';
import { icon } from './icons.js';
import { setInfoOf, setKeyOf, equippedSets } from '../systems/sets.js';
import { previewSwap } from '../systems/preview.js';
import { compareSummary, lostStatRows } from '../systems/item-compare.js';

let tooltipEl = null;

export function initTooltip() {
  tooltipEl = document.getElementById('tooltip');
}

export function hideTooltip() {
  if (tooltipEl) tooltipEl.classList.add('hidden');
}

export function positionTooltip(event) {
  if (!tooltipEl || tooltipEl.classList.contains('hidden')) return;
  const pad = 16;
  const rect = tooltipEl.getBoundingClientRect();
  let x = event.clientX + pad;
  let y = event.clientY + pad;
  if (x + rect.width > window.innerWidth - 8) x = event.clientX - rect.width - pad;
  if (y + rect.height > window.innerHeight - 8) y = event.clientY - rect.height - pad;
  tooltipEl.style.left = `${clamp(x, 8, window.innerWidth - rect.width - 8)}px`;
  tooltipEl.style.top = `${clamp(y, 8, window.innerHeight - rect.height - 8)}px`;
}

export function showItemTooltip(event, item, game, options = {}) {
  if (!tooltipEl || !item || !game || !game.player) return;
  const rarity = RARITIES[item.rarity] || RARITIES.common;
  const player = game.player;
  const equippedItem = player.equipment?.[item.slot] || null;
  const isEquipped = options.equipped || (equippedItem && equippedItem.id === item.id);
  const compare = !isEquipped ? equippedItem : null;
  const compareStats = compare ? getItemStats(compare) : null;
  const stats = getItemStats(item);
  const reqClass = itemRequirement(item);
  const requirement = canEquip(player, item);

  const statRows = itemStatsList(item).map((entry) => {
    let deltaHtml = '';
    if (compareStats) {
      const delta = Math.round((stats[entry.stat] - (compareStats[entry.stat] || 0)) * 10) / 10;
      if (delta !== 0) {
        deltaHtml = `<span class="tt-delta ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '▲' : '▼'}${fmt1(Math.abs(delta))}${entry.suffix}</span>`;
      }
    }
    return `<div class="tt-stat">
      <span>${icon(STAT_META[entry.stat].icon)} ${entry.label}</span>
      <span class="v">+${entry.value}${entry.suffix} ${deltaHtml}</span>
    </div>`;
  }).join('');

  // Kuşanılanda olup yenide olmayan statlar kayıp olarak yazılır; aksi halde
  // "+40 can" gibi bir kayıp tooltip'te hiç görünmüyordu.
  const lostRows = compare
    ? lostStatRows(item, compare).map((entry) => `
      <div class="tt-stat lost">
        <span>${icon(STAT_META[entry.stat]?.icon || 'sparkle')} ${entry.label}</span>
        <span class="v">+0${entry.suffix} <span class="tt-delta down">▼${fmt1(entry.current)}${entry.suffix}</span></span>
      </div>`).join('')
    : '';
  const summary = compare ? compareSummary(item, compare) : null;

  const effectRows = itemEffectsList(item).map((effect) => `
    <div class="tt-effect" title="${effect.desc || ''}">
      <span>${effect.icon} ${effect.label}</span>
      <span class="v">+${effect.value}${effect.suffix}</span>
    </div>
  `).join('');

  const badges = [
    item.upgrade ? `<span class="tt-badge up">+${item.upgrade} Geliştirilmiş</span>` : '',
    item.enchantCount ? `<span class="tt-badge enchant">Efsun ×${item.enchantCount}</span>` : '',
    item.evolved ? '<span class="tt-badge evolved">✦ Evrimleşmiş</span>' : '',
  ].join('');

  const enchantRows = enchantList(item).map((entry) => `
    <span class="tt-ench" style="--tc:${entry.color}" title="${entry.desc ? `${entry.desc} ` : ''}T10 tavanı +${entry.max}${entry.suffix} · ${entry.locked ? 'Kilitli: yeniden efsunda korunur' : 'Kilitsiz: yeniden efsunlanabilir'}">
      <b>T${entry.tier}</b> ${entry.iconName ? icon(entry.iconName) : entry.icon} ${entry.label} +${entry.value}${entry.suffix}${entry.locked ? ' 🔒' : ''}
    </span>
  `).join('');

  const sockets = item.sockets || [];
  const socketRows = sockets.map((gem) => {
    if (!gem) return '<span class="tt-gem empty">◇ boş yuva</span>';
    const def = GEM_TYPES[gem.type];
    const style = tierStyle(gem.tier);
    return `<span class="tt-gem" style="--gc:${style.color}" title="${gemLabel(gem.type, gem.tier)} · ${def?.desc || ''}">${def?.icon || '◆'} ${def?.name || 'Taş'} ${style.label} <b>${gemStatText(gem.type, gem.tier)}</b></span>`;
  }).join('');

  const compareBlock = compare
    ? `<div class="tt-compare">
        Kuşanılan: <span class="r-${compare.rarity}">${itemTitle(compare)}</span>
        <span class="tt-compare-sum">${summary.up} iyileşme · ${summary.down} kayıp</span>
        <div style="margin-top:3px">${itemStatsList(compare).map((entry) => `${icon(STAT_META[entry.stat].icon)} ${entry.value}${entry.suffix}`).join(' · ') || 'Stat yok'}</div>
        ${Object.entries(compare.effects || {}).length
          ? `<div style="margin-top:2px">${itemEffectsList(compare).map((effect) => `${effect.icon} ${effect.value}${effect.suffix}`).join(' · ')}</div>`
          : ''}
      </div>`
    : '';

  // Seviye şartı sınıf şartı olmayan yüzük/kolyede de geçerli: engel varsa
  // "tüm sınıflar" satırı yerine gerekçe yazılır.
  const reqBlock = !requirement.ok
    ? `<div class="tt-req bad">✖ ${requirement.reason}</div>`
    : reqClass
      ? `<div class="tt-req good">✔ ${CLASSES[player.cls].name} için uygun</div>`
      : '<div class="tt-req good">✔ Tüm sınıflar kullanabilir</div>';

  // Takım bilgisi: bu parçanın ait olduğu set ve eşik durumu.
  const setKey = setKeyOf(item);
  let setBlock = '';
  if (setKey) {
    const info = setInfoOf(setKey);
    const equippedCount = (equippedSets(player).find((entry) => entry.id === setKey)?.count) || 0;
    // Aynı slotu değiştiriyorsa parça sayısı artmaz; boş/başka takımın slotuna takılıyorsa artar.
    const slotKey = setKeyOf(player.equipment?.[item.slot]);
    const count = Math.min(5, equippedCount + (isEquipped || slotKey === setKey ? 0 : 1));
    const rows = info.bonuses.map((bonus) => {
      const active = count >= bonus.need;
      return `<div class="tt-set-row ${active ? 'on' : 'off'}"><span>(${bonus.need}) ${bonus.text}</span><span>${active ? '✔' : '—'}</span></div>`;
    }).join('');
    setBlock = `<div class="tt-set">
      <div class="tt-set-head">Takım · ${info.name} <b>${count}/5</b></div>
      ${rows}
    </div>`;
  }

  // Değişim önizlemesi: DPS ve etkin can farkı.
  const preview = !isEquipped ? previewSwap(player, item) : null;
  const pctText = (value) => `${value > 0 ? '+' : ''}${fmt1(value)}%`;
  const previewBlock = preview
    ? `<div class="tt-preview">
        <div class="tt-preview-row"><span>Hasar/sn</span><span class="v">${fmt(Math.round(preview.after.dps))} <em class="${preview.pct.dps >= 0 ? 'up' : 'down'}">${pctText(preview.pct.dps)}</em></span></div>
        <div class="tt-preview-row"><span>Etkin can</span><span class="v">${fmt(Math.round(preview.after.ehp))} <em class="${preview.pct.ehp >= 0 ? 'up' : 'down'}">${pctText(preview.pct.ehp)}</em></span></div>
        <div class="tt-preview-row"><span>Can · Zırh</span><span class="v">${fmt(Math.round(preview.after.maxHp))} · ${fmt1(preview.after.armor)}</span></div>
      </div>`
    : '';

  const footer = isEquipped
    ? 'Kuşanılan eşya · Çıkarmak için tıkla'
    : requirement.ok ? 'Kuşanmak için tıkla' : 'Kuşanamaz';

  tooltipEl.innerHTML = `
    <div class="tt-head">
      <span class="tt-icon">${icon(itemIconName(item))}</span>
      <div style="min-width:0">
        <div class="tt-title r-${item.rarity}">${itemTitle(item)}</div>
        <div class="tt-sub">
          <span>Sv ${item.level}</span>
          <span class="tt-tag">${SLOT_LABELS[item.slot] || slotLabel(item)}</span>
          <span class="tt-tag" style="color:${rarity.color}; border-color:${rarity.color}55">${rarity.label}</span>
        </div>
        ${badges ? `<div class="tt-badges">${badges}</div>` : ''}
      </div>
    </div>
    <div class="tt-divider"></div>
    <div class="tt-stats">${statRows + lostRows || '<div class="muted">Stat yok</div>'}</div>
    ${effectRows ? `<div class="tt-stats" style="margin-top:5px">${effectRows}</div>` : ''}
    ${enchantRows ? `<div class="tt-enchants">${enchantRows}</div>` : ''}
    ${socketRows ? `<div class="tt-gems">${socketRows}</div>` : ''}
    ${setBlock}
    ${previewBlock}
    ${compareBlock}
    ${reqBlock}
    <div class="tt-foot">
      Değer: <span class="tt-value">${fmt(computeItemValue(item))} ${icon('gold')}</span> · ${footer}
    </div>
  `;
  tooltipEl.classList.remove('hidden');
  positionTooltip(event);
}
