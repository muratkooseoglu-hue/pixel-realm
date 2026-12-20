import { itemIconName, itemTitle } from '../data/items.js';
import { socketedCount } from '../systems/gems.js';
import { showItemTooltip, hideTooltip, positionTooltip } from './tooltip.js';
import { icon } from './icons.js';

const TYPE_LABELS = {
  sword: 'Kılıç', axe: 'Balta', bow: 'Yay', crossbow: 'Arbalet',
  staff: 'Asa', orb: 'Küre', mace: 'Topuz', relic: 'Relik',
  armor: 'Zırh', helm: 'Kask', gloves: 'Eldiven', boots: 'Bot',
  belt: 'Kemer', ring: 'Yüzük', amulet: 'Kolye',
};

const TYPE_ACCENTS = {
  sword: ['#fbbf24', '#b45309'], axe: ['#fb923c', '#7c2d12'],
  bow: ['#4ade80', '#15803d'], crossbow: ['#a3e635', '#3f6212'],
  staff: ['#a78bfa', '#6d28d9'], orb: ['#60a5fa', '#1d4ed8'],
  mace: ['#fde047', '#a16207'], relic: ['#f0abfc', '#a21caf'],
  armor: ['#60a5fa', '#1e40af'], helm: ['#c084fc', '#6b21a8'],
  gloves: ['#4ade80', '#166534'], boots: ['#22d3ee', '#155e75'],
  belt: ['#f472b6', '#9d174d'], ring: ['#facc15', '#854d0e'],
  amulet: ['#a78bfa', '#5b21b6'],
};

function tierOf(item) {
  return Math.max(0, Math.min(7, Math.round(Number(item?.tier) || 0)));
}

export function createItemTile(game, item, options = {}) {
  const el = document.createElement('div');
  if (!item) {
    el.className = 'item-tile empty';
    return el;
  }
  const kind = item.slot === 'weapon' ? item.kind : item.slot;
  const typeLabel = TYPE_LABELS[kind] || 'Eşya';
  const [accent, accent2] = TYPE_ACCENTS[kind] || ['#93c5fd', '#1e3a8a'];
  const tier = tierOf(item);
  el.className = `item-tile r-${item.rarity} type-${kind || 'item'} tier-${tier}`;
  el.dataset.type = typeLabel;
  el.dataset.tier = String(tier + 1);
  el.style.setProperty('--tile-accent', accent);
  el.style.setProperty('--tile-accent-2', accent2);
  if (options.selected) el.classList.add('selected');
  if (item.evolved) el.classList.add('evolved');
  // Seviyesi yetmeyen eşya çantada sessizce durmasın: karo kilitli işaretlenir
  // ve neden tooltip'te değil, doğrudan `title` içinde yazar. Kural dışarıdan
  // gelir (`equipLevelCheck`); karo kendi başına kural hesaplamaz.
  const lockedReason = String(options.locked || '');
  if (lockedReason) el.classList.add('locked');
  el.title = lockedReason ? `${itemTitle(item)} — ${lockedReason}` : itemTitle(item);

  const marks = [
    item.enchantCount ? `<span class="tile-enchant">✦${item.enchantCount}</span>` : '',
    socketedCount(item) ? `<span class="tile-gems">◆${socketedCount(item)}</span>` : '',
  ].filter(Boolean).join('');

  el.innerHTML = `
    <span class="tile-glow"></span>
    <span class="tile-icon">${icon(itemIconName(item), 'tile-svg')}</span>
    <span class="tile-type">${typeLabel}</span>
    <span class="tile-tier">T${tier + 1}</span>
    <span class="tile-lv${lockedReason ? ' locked' : ''}">${lockedReason ? '🔒 ' : ''}${item.level}</span>
    ${item.upgrade ? `<span class="tile-up">+${item.upgrade}</span>` : (options.badge ? `<span class="tile-badge">${options.badge}</span>` : '')}
    ${item.evolved ? '<span class="tile-evo">✦</span>' : ''}
    ${marks ? `<span class="tile-marks">${marks}</span>` : ''}
  `;

  el.addEventListener('mouseenter', (event) => {
    showItemTooltip(event, item, game, { equipped: !!options.equipped });
  });
  el.addEventListener('mousemove', positionTooltip);
  el.addEventListener('mouseleave', hideTooltip);

  if (options.onClick) {
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      hideTooltip();
      options.onClick(item);
    });
  }
  return el;
}
