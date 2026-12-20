/**
 * Arayüz simgeleri: tutarlı, tek renkli, ölçeklenebilir SVG.
 * Emoji yerine kullanılır; `currentColor` ile tema rengini alır.
 */

const PATHS = {
  gold: '<circle cx="12" cy="12" r="8.2"/><path d="M12 8.2v7.6M9.6 10.3h4a1.7 1.7 0 0 1 0 3.4h-4"/>',
  potion: '<path d="M10 3h4M10.5 3v3.2L7.4 13a4.6 4.6 0 0 0 4.1 6.7h1a4.6 4.6 0 0 0 4.1-6.7l-3.1-6.8V3"/><path d="M8.2 14.6h7.6"/>',
  hp: '<path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z"/>',
  mana: '<path d="M12 3.5c3.2 3.6 5.4 6.4 5.4 9.1a5.4 5.4 0 0 1-10.8 0C6.6 9.9 8.8 7.1 12 3.5Z"/>',
  attack: '<path d="M20 4l-8.5 8.5M20 4v5M20 4h-5M4 20l4.2-1.1L18 9.2 14.8 6 5.1 15.8 4 20Z"/>',
  armor: '<path d="M12 3l7 2.6v6c0 4.4-3 7.7-7 9.4-4-1.7-7-5-7-9.4v-6L12 3Z"/><path d="M12 8v6"/>',
  crit: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/>',
  speed: '<path d="M4 14a8 8 0 1 1 16 0"/><path d="M12 14l4.2-4.2"/><path d="M4 18h4M16 18h4"/>',
  move: '<path d="M4 20c3-1.5 4.5-4 4.5-7.5V6.5a1.6 1.6 0 0 1 3.2 0V11"/><path d="M11.7 11V5a1.6 1.6 0 0 1 3.2 0v6"/><path d="M14.9 11V7.4a1.6 1.6 0 0 1 3.2 0V15a5 5 0 0 1-5 5h-1.6A5.5 5.5 0 0 1 6 14.5"/>',
  dungeon: '<path d="M4 20V9a8 8 0 0 1 16 0v11"/><path d="M9 20v-6a3 3 0 0 1 6 0v6"/><path d="M2 20h20"/>',
  portal: '<ellipse cx="12" cy="11" rx="4.4" ry="7.4"/><path d="M4 19c2.6-1.6 5.2-2.4 8-2.4s5.4.8 8 2.4"/>',
  waystone: '<path d="M8 21h8l-1.6-5H9.6L8 21Z"/><path d="M12 3l3.6 4.6L12 13 8.4 7.6 12 3Z"/>',
  mastery: '<path d="M12 3l2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8L12 3Z"/>',
  contract: '<path d="M6 3h9l4 4v14H6V3Z"/><path d="M14 3v5h5"/><path d="M9 12h7M9 16h5"/>',
  bag: '<path d="M5 8h14l-1.4 12H6.4L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  anvil: '<path d="M3 9h11a5 5 0 0 1 5 3l2 1v3h-6l-1 3H8l-1-3H3V9Z"/><path d="M8 20h8"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
  journal: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  party: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.2M18 20a5.4 5.4 0 0 0-2.4-4.5"/>',
  save: '<path d="M5 3h11l3 3v15H5V3Z"/><path d="M8 3v6h7V3M8 21v-7h8v7"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.7-6"/><path d="M4 4v5h5"/>',
  clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3.2 2"/>',
  streak: '<path d="M12 3c1 3.4-1.6 4.4-1.6 6.6 0 1.2.8 2 1.6 2 1 0 1.7-.9 1.7-2 1.4 1.4 2.3 3 2.3 4.7A6 6 0 0 1 6 14.3C6 9.6 10 7.4 12 3Z"/>',
  danger: '<path d="M12 4 2.8 20h18.4L12 4Z"/><path d="M12 10v4.4M12 17.4v.2"/>',
  boss: '<path d="M4 8l4 3 4-6 4 6 4-3-2 11H6L4 8Z"/>',
  skull: '<path d="M12 3a7 7 0 0 0-7 7v3l2 2v3h10v-3l2-2v-3a7 7 0 0 0-7-7Z"/><circle cx="9.4" cy="10.4" r="1.2"/><circle cx="14.6" cy="10.4" r="1.2"/>',
  sword: '<path d="M18.5 3.5 9 13l2 2 9.5-9.5V3.5h-2Z"/><path d="M4 20l3.4-.8L10 16.6 7.4 14 4.8 16.6 4 20Z"/>',
  axe: '<path d="M14.5 21 6 8.4"/><path d="M6 8.4 3.6 4.8l3.8-1.4 3 2.6-1 3.4L12.8 12"/><path d="M13 6.6c2.4-1.4 5-1.2 7.4.6-1 2.6-2.8 4.2-5.6 4.8"/>',
  crossbow: '<path d="M4 6c8 1.6 12 5.6 14 14"/><path d="M4 6l3.4 8.6M18 20l-8.6-3.4"/><path d="M9 15l6-6"/><path d="M15 9h4M15 9V5"/>',
  orb: '<circle cx="12" cy="12" r="7"/><path d="M8.6 9.4a4.4 4.4 0 0 1 3-2.6M15 17.2a4.6 4.6 0 0 0 1.8-2.4"/><path d="M12 2.4v1.6M12 20v1.6M2.4 12H4M20 12h1.6"/>',
  relic: '<path d="M12 3.6c2.4 1.8 3.8 3.9 3.8 6.1a3.8 3.8 0 0 1-7.6 0c0-2.2 1.4-4.3 3.8-6.1Z"/><path d="M12 13v7M8.6 20h6.8"/>',
  helm: '<path d="M5 13a7 7 0 0 1 14 0v5h-3.4l-1.2-3.4H9.6L8.4 18H5v-5Z"/><path d="M12 6v3.6"/>',
  armor: '<path d="M8 4 5 6v5.4c0 4.2 3 7.4 7 8.6 4-1.2 7-4.4 7-8.6V6l-3-2-2 2h-4L8 4Z"/><path d="M12 8v8"/>',
  gloves: '<path d="M7 21v-6.4L5.4 10a1.7 1.7 0 0 1 3-1.6L10 11V4.6a1.7 1.7 0 0 1 3.4 0V10l1.2-2.4a1.7 1.7 0 0 1 3 1.6L16 14v7"/><path d="M7 17h9"/>',
  boots: '<path d="M8 3v8.4L5.6 15a3 3 0 0 0 2.6 4.4H18V17l-3-2V3"/><path d="M8 13h4"/>',
  belt: '<path d="M3 9h18v6H3V9Z"/><path d="M9.4 9v6M14.6 9v6"/><rect x="10.4" y="10.4" width="3.2" height="3.2" rx="0.8"/>',
  ring: '<circle cx="12" cy="15" r="5"/><path d="M9.6 10 12 4l2.4 6"/><path d="M12 4v6"/>',
  amulet: '<path d="M7 4c0 4.4 2.2 7 5 7s5-2.6 5-7"/><path d="M12 11v3"/><path d="M12 14l2.6 3.4L12 21l-2.6-3.6L12 14Z"/>',
  material: '<path d="M12 3 4 8v8l8 5 8-5V8l-8-5Z"/><path d="M4 8l8 5 8-5M12 13v8"/>',
  essence: '<path d="M12 3c1.4 3.2.2 4.6-.6 6.2-.7 1.4-.2 3 1.2 3.4 1.4.4 2.6-.7 2.6-2.2 1.6 1.8 2.4 3.6 2.4 5.2A5.6 5.6 0 0 1 6.4 16C6.4 11 10 8.6 12 3Z"/>',
  bow: '<path d="M5 4c6.5 1 11 5.5 12 12"/><path d="M5 4v0M17 16h0"/><path d="M17 16 5 4"/><path d="M8 8.6 4.6 12 8 15.4"/>',
  staff: '<path d="M7 21 15 7"/><circle cx="17" cy="5.4" r="2.6"/>',
  mace: '<path d="M7 21 14 10"/><path d="M14.6 9.2 12.4 6.4l2.8-2.6 3.6 1 1 3.6-2.6 2.8-2.6-2Z"/>',
  quest: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>',
  shield: '<path d="M12 3l7 2.6v6.1c0 4.3-3 7.6-7 9.3-4-1.7-7-5-7-9.3V5.6L12 3Z"/>',
  heart: '<path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z"/>',
  storm: '<path d="M6 16a4 4 0 1 1 .6-8 5 5 0 0 1 9.6 1.4A3.6 3.6 0 0 1 17 16H6Z"/><path d="M13 13l-3 4h3l-1 3 4-5h-3"/>',
  flame: '<path d="M12 3c1.2 3.6-2 4.6-2 7a2 2 0 0 0 4 0c1.6 1.5 2.6 3.3 2.6 5.2A4.6 4.6 0 0 1 12 20a5 5 0 0 1-5-4.8C7 10.2 10.4 7.4 12 3Z"/>',
};

export function icon(name, extraClass = '') {
  const body = PATHS[name];
  if (!body) return '';
  const cls = `ico${extraClass ? ` ${extraClass}` : ''}`;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const ICON_NAMES = Object.keys(PATHS);
