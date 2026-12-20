import { RARITIES } from '../config.js';
import { tone } from './figure-art.js';

/**
 * Ekipman görselleri.
 *
 * Her eşya basamağı (tier 0-7) daha uzun, daha süslü ve daha okunur bir
 * siluet kazanır; nadirlik rengi korunur. +6 ve üzeri yükseltmelerde eşya
 * ışımaya, yörünge parçacıklarına ve zemin aurasına başlar; +10'da altın
 * ışınlar eklenir. Çizimler karakterle birlikte ölçeklenen vektör şekillerdir.
 */

const TAU = Math.PI * 2;

/**
 * Malzeme paleti: ahşap, çelik ve sarma tek yerden türetilir. Silah ve kask
 * çizimleri sabit hex yerine bu tonları kullanır; böylece bütün ekipman aynı
 * ışığı alır ve palet dışına çıkmaz.
 */
const MATERIAL = {
  steel: '#e2e8f0',
  steelDim: '#94a3b8',
  gold: '#fcd34d',
  wood: '#6b4a2f',
  woodDark: '#4a3524',
  wrap: '#5b4630',
  leather: '#8a6b47',
};

/** Kademeye göre metal: çelik → parlak çelik → altın. */
function metalOf(tier) {
  return tier >= 6 ? MATERIAL.gold : tier >= 4 ? '#cbd5e1' : MATERIAL.steelDim;
}

/** Kabza: ahşap gövde, üst ışık ve kademeyle artan sargı çizgileri. */
function weaponGrip(ctx, x0, x1, tier) {
  ctx.strokeStyle = MATERIAL.woodDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  ctx.lineTo(x1, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 + 1, -0.85);
  ctx.lineTo(x1 - 0.6, -0.85);
  ctx.stroke();
  const wraps = 2 + Math.min(4, tier);
  ctx.strokeStyle = tier >= 5 ? rgba(MATERIAL.gold, 0.75) : MATERIAL.wrap;
  ctx.lineWidth = 1.1;
  for (let i = 0; i < wraps; i += 1) {
    const t = (i + 1) / (wraps + 1);
    const gx = x0 + (x1 - x0) * t;
    ctx.beginPath();
    ctx.moveTo(gx - 0.85, -1.45);
    ctx.lineTo(gx + 0.85, 1.45);
    ctx.stroke();
  }
}

export function itemTier(item) {
  return item ? Math.max(0, Math.min(7, Math.round(Number(item.tier) || 0))) : 0;
}

export function itemUpgrade(item) {
  return item ? Math.max(0, Math.min(10, Math.round(Number(item.upgrade) || 0))) : 0;
}

export function gearColor(item, fallback = '#94a3b8') {
  return item ? (RARITIES[item.rarity]?.color || fallback) : fallback;
}

function rgba(hex, alpha) {
  const raw = String(hex || '').replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const r = parseInt(full.slice(0, 2), 16) || 148;
  const g = parseInt(full.slice(2, 4), 16) || 163;
  const b = parseInt(full.slice(4, 6), 16) || 184;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** En gelişmiş ekipman: aura ve isim etiketi bunun üzerinden seçilir. */
export function bestGearItem(gear) {
  let best = null;
  let score = -1;
  for (const item of Object.values(gear || {})) {
    if (!item) continue;
    const value = itemUpgrade(item) * 12 + itemTier(item) * 2 + (RARITIES[item.rarity]?.valueMult || 0);
    if (value > score) {
      score = value;
      best = item;
    }
  }
  return best;
}

// ---------- Silahlar ----------

function drawSword(ctx, color, tier, len, time = 0) {
  const metal = metalOf(tier);
  // Kabza, topuz ve topuz taşı: silahın elde oturduğu nokta.
  weaponGrip(ctx, -3, 7, tier);
  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.arc(-3.6, 0, 1.9 + tier * 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#0b1220', 0.42);
  ctx.beginPath();
  ctx.arc(-3.6, 0, 0.9 + tier * 0.05, 0, TAU);
  ctx.fill();

  // Balçak: gövdeye doğru kıvrılan kanatlar, uçlarda perçin, ortada taş.
  const guard = 5 + tier * 0.55;
  ctx.strokeStyle = tier >= 5 ? '#fbbf24' : metal;
  ctx.lineWidth = 1.6 + tier * 0.14;
  ctx.beginPath();
  ctx.moveTo(7, -guard);
  ctx.quadraticCurveTo(5.2, -guard * 0.45, 6.6, 0);
  ctx.quadraticCurveTo(5.2, guard * 0.45, 7, guard);
  ctx.stroke();
  ctx.fillStyle = tier >= 5 ? '#fcd34d' : '#cbd5e1';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(6.9, side * guard, 1.1 + tier * 0.08, 0, TAU);
    ctx.fill();
  }

  // Bıçak: kavisli sırt, iki yönlü pah, ince keskin kenar.
  const half = 1.7 + tier * 0.12;
  const tip = len;
  ctx.beginPath();
  ctx.moveTo(8, -half);
  ctx.lineTo(tip - len * 0.3, -half * 0.88);
  ctx.quadraticCurveTo(tip - 1.2, -half * 0.34, tip, 0);
  ctx.quadraticCurveTo(tip - 1.2, half * 0.34, tip - len * 0.3, half * 0.88);
  ctx.lineTo(8, half);
  ctx.closePath();
  const bladeGrad = ctx.createLinearGradient(0, -half, 0, half);
  bladeGrad.addColorStop(0, '#ffffff');
  bladeGrad.addColorStop(0.34, '#e8eff7');
  bladeGrad.addColorStop(0.64, '#b7c4d4');
  bladeGrad.addColorStop(0.88, '#808fa4');
  bladeGrad.addColorStop(1, '#5f6d80');
  ctx.fillStyle = bladeGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(color, 0.85);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Pah ışığı (sırt) ve keskin kenar gölgesi.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(9, -half * 0.74);
  ctx.lineTo(tip - len * 0.32, -half * 0.6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 136, 156, 0.9)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(9, half * 0.62);
  ctx.lineTo(tip - len * 0.32, half * 0.52);
  ctx.stroke();

  // Orta oyuk: bıçağa derinlik verir.
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.5)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(9.5, 0);
  ctx.lineTo(tip - 5, 0);
  ctx.stroke();

  if (tier >= 4) {
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i += 1) {
      const rx = tip * 0.42 + i * 4.2;
      ctx.beginPath();
      ctx.moveTo(rx, -0.9);
      ctx.lineTo(rx + 0.9, 0);
      ctx.lineTo(rx, 0.9);
      ctx.lineTo(rx - 0.9, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (tier >= 6) {
    ctx.fillStyle = color;
    for (let i = 0; i < 4; i += 1) {
      const bx = 10 + i * 3.8;
      ctx.beginPath();
      ctx.moveTo(bx, -half);
      ctx.lineTo(bx + 1.7, -half - 2.3);
      ctx.lineTo(bx + 3.1, -half);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Kayan parıltı: bıçak boyunca yavaşça gezen ince ışık.
  const glint = 11 + ((time * 9 + tier * 4) % Math.max(8, tip - 14));
  ctx.save();
  ctx.globalAlpha = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(time * 5));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(glint, -half * 0.92);
  ctx.lineTo(glint + 1.6, 0);
  ctx.stroke();
  ctx.restore();

  if (tier >= 3) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(6.6, 0, 1.6 + tier * 0.09, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(6.2, -0.5, 0.55, 0, TAU);
    ctx.fill();
  }
}

function drawAxe(ctx, color, tier, len) {
  // Haft: ağaç dokusu, sargı ve boyun bileziği.
  const haft = ctx.createLinearGradient(0, -2, 0, 2);
  haft.addColorStop(0, tone(MATERIAL.wood, 1.32));
  haft.addColorStop(0.52, MATERIAL.wood);
  haft.addColorStop(1, MATERIAL.woodDark);
  ctx.strokeStyle = haft;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(-3, 0);
  ctx.lineTo(len - 3, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-2, -1);
  ctx.lineTo(len - 4, -1);
  ctx.stroke();
  ctx.strokeStyle = MATERIAL.wrap;
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 3; i += 1) {
    const wx = -1 + i * 3;
    ctx.beginPath();
    ctx.moveTo(wx, -1.8);
    ctx.lineTo(wx + 1.2, 1.8);
    ctx.stroke();
  }
  ctx.strokeStyle = metalOf(tier);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(len - 7, -2);
  ctx.lineTo(len - 7, 2);
  ctx.stroke();

  // Balta başı: çift pah, parlak kesme ağzı, perçinli gövde, sakal.
  const s = 5.4 + tier * 0.85;
  ctx.beginPath();
  ctx.moveTo(len - 4, -1.4);
  ctx.quadraticCurveTo(len + s * 0.3, -s * 0.92, len + s, -s * 0.8);
  ctx.quadraticCurveTo(len + s * 1.12, 0, len + s, s * 0.8);
  ctx.quadraticCurveTo(len + s * 0.3, s * 0.92, len - 4, 1.4);
  ctx.closePath();
  const head = ctx.createLinearGradient(len - 4, -s, len + s, s);
  head.addColorStop(0, tone(color, 1.45));
  head.addColorStop(0.46, color);
  head.addColorStop(1, tone(color, 0.52));
  ctx.fillStyle = head;
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 15, 24, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(len + s * 0.82, -s * 0.66);
  ctx.quadraticCurveTo(len + s * 1, 0, len + s * 0.82, s * 0.66);
  ctx.stroke();

  if (tier >= 2) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(len + s * 0.28, side * s * 0.48, 1.2, 0, TAU);
      ctx.fill();
    }
  }
  if (tier >= 4) {
    ctx.fillStyle = tier >= 6 ? '#fcd34d' : color;
    ctx.beginPath();
    ctx.moveTo(len - 1, s * 0.74);
    ctx.lineTo(len + s * 0.34, s * 1.1);
    ctx.lineTo(len + s * 0.62, s * 0.48);
    ctx.closePath();
    ctx.fill();
  }
  if (tier >= 5) {
    ctx.fillStyle = tier >= 6 ? '#fde68a' : 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.arc(len + s * 0.4, 0, 1.9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.35);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(len + s * 0.4, 0, 3.2, 0, TAU);
    ctx.stroke();
  }
  if (tier >= 6) {
    ctx.fillStyle = '#fcd34d';
    ctx.beginPath();
    ctx.moveTo(len + s * 0.2, -s * 0.78);
    ctx.lineTo(len + s * 0.52, -s * 1.22);
    ctx.lineTo(len + s * 0.62, -s * 0.6);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBow(ctx, color, tier, len) {
  const R = 11.5 + tier * 0.8;
  const gripX = 7.5;
  const limb = () => {
    ctx.beginPath();
    ctx.moveTo(gripX, -1.4);
    ctx.bezierCurveTo(gripX + 7.4, -R * 0.42, gripX + 4.6, -R * 0.86, 1.5, -R);
    ctx.moveTo(gripX, 1.4);
    ctx.bezierCurveTo(gripX + 7.4, R * 0.42, gripX + 4.6, R * 0.86, 1.5, R);
  };
  // Gövde: alt ton, ana renk ve üst ışık üst üste çizilir.
  ctx.strokeStyle = tone(color, 0.58);
  ctx.lineWidth = 3.4 + tier * 0.12;
  limb();
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.1 + tier * 0.1;
  limb();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 0.8;
  limb();
  ctx.stroke();

  // Uç yuvaları ve kiriş.
  ctx.fillStyle = metalOf(tier);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(1.5, side * R, 1.5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(1.5, -R);
  ctx.lineTo(1.5, R);
  ctx.stroke();

  // Kabza sargısı.
  ctx.fillStyle = MATERIAL.leather;
  ctx.beginPath();
  ctx.roundRect(gripX - 1.8, -4.6 - tier * 0.2, 4.8, 9.2 + tier * 0.4, 1.6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 3; i += 1) {
    const wy = -3 + i * 2.6;
    ctx.beginPath();
    ctx.moveTo(gripX - 1.3, wy + 1.4);
    ctx.lineTo(gripX + 2.6, wy - 0.2);
    ctx.stroke();
  }

  if (tier >= 2) {
    // Ok yatağı ve ok.
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(gripX + 1, -1.6);
    ctx.lineTo(gripX + 3.4, -1.6);
    ctx.stroke();
  }
  if (tier >= 3) {
    const shaft = gripX + 6 + len * 0.42;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gripX + 2, 0);
    ctx.lineTo(shaft, 0);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(shaft, -2.1);
    ctx.lineTo(shaft + 3.6, 0);
    ctx.lineTo(shaft, 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(gripX + 3.4, 0);
      ctx.lineTo(gripX + 5.4, side * 2.2);
      ctx.lineTo(gripX + 6.2, side * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (tier >= 5) {
    ctx.fillStyle = color;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(1.5, side * R, 2, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = rgba('#ffffff', 0.55);
    ctx.beginPath();
    ctx.arc(1.6, -R * 0.52, 1.1, 0, TAU);
    ctx.fill();
  }
  if (tier >= 6) {
    ctx.strokeStyle = rgba('#fde68a', 0.6);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(gripX + 2.6, -R * 0.9);
    ctx.quadraticCurveTo(gripX + 6.8, -R * 0.5, gripX + 2.6, -R * 0.14);
    ctx.stroke();
  }
}

function drawCrossbow(ctx, color, tier, len) {
  // Gövde: ahşap dipçik, üstte metal nişan rayı, altta kabza.
  const stock = ctx.createLinearGradient(0, -2, 0, 2);
  stock.addColorStop(0, tone(MATERIAL.wood, 1.3));
  stock.addColorStop(0.52, MATERIAL.wood);
  stock.addColorStop(1, MATERIAL.woodDark);
  ctx.strokeStyle = stock;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-3, 0);
  ctx.lineTo(len, 0);
  ctx.stroke();
  ctx.fillStyle = MATERIAL.woodDark;
  ctx.beginPath();
  ctx.roundRect(-4, 1.2, 7, 4.6, 1.2);
  ctx.fill();
  ctx.fillStyle = metalOf(tier);
  ctx.fillRect(len - 12, -1.5, 9, 3);

  // Yay: kalın alt ton + renkli gövde + keskin uç kapakları.
  const span = 8 + tier * 0.8;
  ctx.strokeStyle = tone(color, 0.55);
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(len - 4, -span);
  ctx.quadraticCurveTo(len + 2.4, 0, len - 4, span);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2 + tier * 0.1;
  ctx.beginPath();
  ctx.moveTo(len - 4, -span);
  ctx.quadraticCurveTo(len + 2.4, 0, len - 4, span);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(len - 4, -span);
  ctx.quadraticCurveTo(len + 1.6, 0, len - 4, span);
  ctx.stroke();
  ctx.fillStyle = metalOf(tier);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(len - 5, side * span - 1.6, 3.2, 3.2, 0.8);
    ctx.fill();
  }

  // Kiriş ve cıvata.
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.68)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(len - 4, -span);
  ctx.lineTo(len - 4, span);
  ctx.stroke();
  if (tier >= 3) {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(len - 13, 0);
    ctx.lineTo(len + 9, 0);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(len + 9.5, -1.9);
    ctx.lineTo(len + 13, 0);
    ctx.lineTo(len + 9.5, 1.9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(248, 250, 252, 0.75)';
    ctx.beginPath();
    ctx.moveTo(len - 12, 0);
    ctx.lineTo(len - 9.4, -2.2);
    ctx.lineTo(len - 8.6, -0.3);
    ctx.closePath();
    ctx.fill();
  }
  if (tier >= 5) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(len - 2, 0, 1.9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.32);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(len - 2, 0, 3.7, 0, TAU);
    ctx.stroke();
  }
  if (tier >= 6) {
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 1.3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len - 4, side * span);
      ctx.lineTo(len - 10.5, side * (span + 3));
      ctx.stroke();
    }
  }
}

function drawStaff(ctx, color, tier, len, time = 0) {
  const head = len - 2;
  const radius = 4 + tier * 0.36;
  // Şaft: ahşap gövde, üst ışık ve alt uçta metal bilezik.
  const shaft = ctx.createLinearGradient(0, -1.8, 0, 1.8);
  shaft.addColorStop(0, tone(MATERIAL.wood, 1.4));
  shaft.addColorStop(0.52, MATERIAL.wood);
  shaft.addColorStop(1, MATERIAL.woodDark);
  ctx.strokeStyle = shaft;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(head - 4, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-8, -0.9);
  ctx.lineTo(head - 5, -0.9);
  ctx.stroke();
  ctx.strokeStyle = metalOf(tier);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-9.2, 0);
  ctx.lineTo(-6.4, 0);
  ctx.stroke();

  // Kavrama sargısı ve metal bilezikler.
  ctx.strokeStyle = MATERIAL.wrap;
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 3; i += 1) {
    const wx = -5 + i * 3;
    ctx.beginPath();
    ctx.moveTo(wx, -1.7);
    ctx.lineTo(wx + 1.3, 1.7);
    ctx.stroke();
  }
  if (tier >= 3) {
    ctx.strokeStyle = tier >= 5 ? '#fbbf24' : metalOf(tier);
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 2 + Math.min(2, tier - 3); i += 1) {
      const bx = 0 + i * 6;
      ctx.beginPath();
      ctx.moveTo(bx, -1.7);
      ctx.lineTo(bx, 1.7);
      ctx.stroke();
    }
  }

  // Taşı kavrayan iki pençe: küre havada durmaz.
  ctx.strokeStyle = tier >= 5 ? '#fcd34d' : metalOf(tier);
  ctx.lineWidth = 1.7;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(head - 7.5, side * 1.4);
    ctx.quadraticCurveTo(head - 3, side * (radius + 5.4), head + 2.2, side * 1.1);
    ctx.stroke();
  }

  const glow = ctx.createRadialGradient(head, 0, 0.5, head, 0, radius * 2.2);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.42, color);
  glow.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(head, 0, radius * 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Kristal çekirdek: kesme yüzeyler ve iç ışık.
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? radius : radius * 0.82;
    const px = head + Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.55);
  ctx.beginPath();
  ctx.arc(head - radius * 0.28, -radius * 0.3, radius * 0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.35);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(head - radius * 0.1, -radius * 0.85);
  ctx.lineTo(head + radius * 0.15, 0);
  ctx.lineTo(head - radius * 0.1, radius * 0.85);
  ctx.stroke();

  // Dönen yörünge halkası.
  if (tier >= 2) {
    ctx.strokeStyle = rgba(color, 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(head, 0, radius + 3, (radius + 3) * 0.34, time * 1.3, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.85);
    const a = time * 1.3;
    ctx.beginPath();
    ctx.arc(head + Math.cos(a) * (radius + 3), Math.sin(a) * (radius + 3) * 0.34, 1, 0, TAU);
    ctx.fill();
  }
  if (tier >= 5) {
    ctx.fillStyle = color;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(head + Math.cos(a) * (radius + 2), Math.sin(a) * (radius + 2));
      ctx.lineTo(head + Math.cos(a) * (radius + 5), Math.sin(a) * (radius + 5));
      ctx.lineTo(head + Math.cos(a + 0.32) * (radius + 2), Math.sin(a + 0.32) * (radius + 2));
      ctx.closePath();
      ctx.fill();
    }
  }
  if (tier >= 6) {
    ctx.strokeStyle = rgba('#fde68a', 0.55);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(head, 0, radius + 6, radius + 2.4, -time * 0.7, 0, TAU);
    ctx.stroke();
  }
}

function drawOrb(ctx, color, tier, time = 0) {
  const head = 14;
  const radius = 4.6 + tier * 0.5;
  const glow = ctx.createRadialGradient(head, 0, 0.5, head, 0, radius * 2.8);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.4, color);
  glow.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(head, 0, radius * 2.8, 0, TAU);
  ctx.fill();

  // Kesme yüzeyli çekirdek: düz daire yerine kristal hacim.
  const core = ctx.createRadialGradient(head - radius * 0.35, -radius * 0.4, 0.6, head, 0, radius * 1.15);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.35, tone(color, 1.3));
  core.addColorStop(1, tone(color, 0.55));
  ctx.fillStyle = core;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? radius : radius * 0.84;
    const px = head + Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.28);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.22);
  ctx.beginPath();
  ctx.moveTo(head, -radius);
  ctx.lineTo(head, radius);
  ctx.moveTo(head - radius, 0);
  ctx.lineTo(head + radius, 0);
  ctx.stroke();

  // İki zıt yönde dönen halka.
  ctx.strokeStyle = rgba('#ffffff', 0.36);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(head, 0, radius + 3, radius * 0.78, 0.5 + tier * 0.08, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(color, 0.55);
  ctx.beginPath();
  ctx.ellipse(head, 0, radius + 4.4, radius * 0.5, -0.4 - time * 0.9, 0, TAU);
  ctx.stroke();

  const satellites = Math.max(0, tier - 1);
  ctx.fillStyle = color;
  for (let i = 0; i < satellites; i += 1) {
    const a = (i / Math.max(1, satellites)) * TAU + time * 0.6;
    ctx.beginPath();
    ctx.arc(head + Math.cos(a) * (radius + 4), Math.sin(a) * (radius + 2.2), 1.3, 0, TAU);
    ctx.fill();
  }
}

function drawMace(ctx, color, tier, len) {
  // Haft ve boyun bileziği.
  weaponGrip(ctx, -3, len - 5, tier);
  ctx.strokeStyle = metalOf(tier);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(len - 8, 0);
  ctx.lineTo(len - 4, 0);
  ctx.stroke();

  const head = len - 1;
  const radius = 4.6 + tier * 0.36;
  // Dikenler: alttan tabanla başlayan koni biçimli çıkıntılar.
  const spikes = 4 + Math.floor(tier / 2) * 2;
  ctx.fillStyle = tier >= 5 ? '#fcd34d' : '#cbd5e1';
  for (let i = 0; i < spikes; i += 1) {
    const a = (i / spikes) * TAU + Math.PI / spikes;
    const tipX = head + Math.cos(a) * (radius + 3.2);
    const tipY = Math.sin(a) * (radius + 3.2);
    const baseA = radius * 0.78;
    ctx.beginPath();
    ctx.moveTo(head + Math.cos(a - 0.34) * baseA, Math.sin(a - 0.34) * baseA);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(head + Math.cos(a + 0.34) * baseA, Math.sin(a + 0.34) * baseA);
    ctx.closePath();
    ctx.fill();
  }

  const glow = ctx.createRadialGradient(head, 0, 0.5, head, 0, radius * 2);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.48, color);
  glow.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(head, 0, radius * 2, 0, TAU);
  ctx.fill();

  // Topuz başı: çokgen gövde, üst ışık, çevresinde metal kuşak.
  const headGrad = ctx.createRadialGradient(head - radius * 0.3, -radius * 0.35, 0.8, head, 0, radius * 1.1);
  headGrad.addColorStop(0, tone(color, 1.35));
  headGrad.addColorStop(0.6, color);
  headGrad.addColorStop(1, tone(color, 0.55));
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const px = head + Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 15, 24, 0.5)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(head, 0, radius + 1.2, 0, TAU);
  ctx.stroke();

  if (tier >= 4) {
    ctx.fillStyle = tier >= 6 ? '#fde68a' : 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(head, 0, radius * 0.34, 0, TAU);
    ctx.fill();
  }
}

function drawRelic(ctx, color, tier, len, time = 0) {
  const head = len - 6;
  const size = 6 + tier * 0.6;
  const glow = ctx.createRadialGradient(head, 0, 1, head, 0, size * 2.5);
  glow.addColorStop(0, rgba('#ffffff', 0.85));
  glow.addColorStop(0.5, rgba(color, 0.55));
  glow.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(head, 0, size * 2.5, 0, TAU);
  ctx.fill();

  // Dış kabuk ve iç mühür: iki katmanlı elmas.
  ctx.fillStyle = tone(color, 0.75);
  ctx.beginPath();
  ctx.moveTo(head, -size);
  ctx.lineTo(head + size * 0.86, 0);
  ctx.lineTo(head, size);
  ctx.lineTo(head - size * 0.86, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const inner = ctx.createLinearGradient(head, -size, head, size);
  inner.addColorStop(0, '#ffffff');
  inner.addColorStop(0.5, tone(color, 1.2));
  inner.addColorStop(1, tone(color, 0.7));
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.moveTo(head, -size * 0.66);
  ctx.lineTo(head + size * 0.52, 0);
  ctx.lineTo(head, size * 0.66);
  ctx.lineTo(head - size * 0.52, 0);
  ctx.closePath();
  ctx.fill();

  // Mühür çizgisi: ortada parlayan dikey damar.
  ctx.strokeStyle = rgba('#ffffff', 0.8);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(head, -size * 0.5);
  ctx.lineTo(head, size * 0.5);
  ctx.stroke();

  if (tier >= 3) {
    ctx.strokeStyle = rgba(color, 0.75);
    ctx.lineWidth = 1.1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(head + side * size * 0.9, -3);
      ctx.quadraticCurveTo(head + side * (size + 3), 0, head + side * size * 0.9, 3);
      ctx.stroke();
    }
  }
  if (tier >= 5) {
    // Yörüngede dönen tılsım taşları.
    ctx.fillStyle = tier >= 6 ? '#fde68a' : color;
    for (let i = 0; i < 3; i += 1) {
      const a = time * 1.2 + (i / 3) * TAU;
      ctx.beginPath();
      ctx.arc(head + Math.cos(a) * (size + 3.4), Math.sin(a) * (size + 3.4), 1.2, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba('#fde68a', 0.5);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(head, 0, size + 4.8, size * 0.55, -time * 0.6, 0, TAU);
    ctx.stroke();
  }
}

function drawWeaponAura(ctx, color, len, upgrade, time) {
  if (upgrade < 6) return;
  const center = (len + 6) * 0.55;
  const level = upgrade - 5;
  ctx.save();
  if (upgrade >= 7) {
    ctx.strokeStyle = rgba(color, 0.3 + 0.12 * Math.sin(time * 3));
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(center, 0, 9 + level * 1.2, 3.4 + level * 0.5, 0, 0, TAU);
    ctx.stroke();
  }
  const count = 3 + level;
  for (let i = 0; i < count; i += 1) {
    const a = time * (1.4 + i * 0.12) + i * (TAU / count);
    const px = center + Math.cos(a) * (8 + level * 0.9);
    const py = Math.sin(a) * (4.5 + level * 0.55);
    const size = 0.9 + level * 0.14 + (Math.sin(time * 4 + i) + 1) * 0.3;
    ctx.globalAlpha = 0.4 + 0.4 * (Math.sin(time * 3 + i) * 0.5 + 0.5);
    ctx.fillStyle = upgrade >= 10 ? '#fde68a' : color;
    ctx.beginPath();
    ctx.arc(px, py, size, 0, TAU);
    ctx.fill();
  }
  if (upgrade >= 10) {
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 5);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const a = i * (Math.PI / 2) + time * 0.5;
      ctx.beginPath();
      ctx.moveTo(center + Math.cos(a) * (7 + level), Math.sin(a) * (4 + level * 0.4));
      ctx.lineTo(center + Math.cos(a) * (15 + level), Math.sin(a) * (9 + level * 0.6));
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawWeaponShape(ctx, x, y, angle, weapon, cls, time = 0) {
  const color = gearColor(weapon);
  const kind = weapon?.kind || (cls === 'ranger' ? 'bow' : cls === 'mage' ? 'staff' : cls === 'healer' ? 'mace' : 'sword');
  const tier = itemTier(weapon);
  const upgrade = itemUpgrade(weapon);
  const len = 18 + tier * 1.7;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (upgrade >= 6 || weapon?.evolved) {
    ctx.shadowColor = upgrade >= 10 ? '#fde68a' : color;
    ctx.shadowBlur = 4 + Math.max(0, upgrade - 6) * 2.4 + (weapon?.evolved ? 3 : 0);
  }

  if (kind === 'sword') drawSword(ctx, color, tier, len, time);
  else if (kind === 'axe') drawAxe(ctx, color, tier, len);
  else if (kind === 'bow') drawBow(ctx, color, tier, len);
  else if (kind === 'crossbow') drawCrossbow(ctx, color, tier, len);
  else if (kind === 'staff') drawStaff(ctx, color, tier, len, time);
  else if (kind === 'orb') drawOrb(ctx, color, tier, time);
  else if (kind === 'mace') drawMace(ctx, color, tier, len);
  else if (kind === 'relic') drawRelic(ctx, color, tier, len, time);

  drawWeaponAura(ctx, color, len, upgrade, time);
  ctx.restore();
}

// ---------- Kask ----------

export function drawHelmet(ctx, x, y, helm, cls, facing = 1) {
  const type = helm?.armorType || (cls === 'warrior' ? 'heavy' : cls === 'ranger' ? 'leather' : 'cloth');
  const tier = itemTier(helm);
  const upgrade = itemUpgrade(helm);
  const color = helm
    ? gearColor(helm)
    : (cls === 'warrior' ? '#64748b' : cls === 'ranger' ? '#475569' : cls === 'healer' ? '#2dd4bf' : '#7c3aed');

  ctx.save();
  if (upgrade >= 6 || helm?.evolved) {
    ctx.shadowColor = upgrade >= 10 ? '#fde68a' : color;
    ctx.shadowBlur = 3 + Math.max(0, upgrade - 6) * 2;
  }

  if (type === 'heavy') {
    const width = 18 + tier * 0.7;
    // Kask kafatasını sarar, yüzü açık bırakır: gözler ve ağız görünür kalır.
    const height = 7.6 + tier * 0.34;
    const dome = ctx.createLinearGradient(x - width / 2, y - 10 - tier * 0.3, x + width / 2, y - 1);
    dome.addColorStop(0, tone(color, 1.38));
    dome.addColorStop(0.46, color);
    dome.addColorStop(1, tone(color, 0.54));
    roundRect(ctx, x - width / 2, y - 10 - tier * 0.3, width, height, 3.4);
    ctx.fillStyle = dome;
    ctx.fill();
    ctx.strokeStyle = 'rgba(8, 15, 24, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // üst parlaklık
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - width / 2 + 3, y - 8.4 - tier * 0.3);
    ctx.lineTo(x + width / 2 - 3, y - 8.4 - tier * 0.3);
    ctx.stroke();
    // siperlik
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(x - width / 2 + 2, y - 5.4, width - 4, 2.4);
    // burun koruması: kısa kalır, ağzı kapatmaz
    ctx.fillStyle = metalOf(tier);
    ctx.beginPath();
    ctx.roundRect(x - 1.2, y - 3.4, 2.4, 5 + tier * 0.3, 1);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.4);
    ctx.fillRect(x - 1.2, y - 3.1, 0.7, 4.2);
    // yanak plakaları
    if (tier >= 2) {
      ctx.fillStyle = rgba('#0f172a', 0.4);
      for (const side of [-1, 1]) {
        ctx.fillRect(x + side * (width / 2 - 2.4) - (side > 0 ? 2.6 : 0), y - 4, 2.6, 5.4);
      }
    }
    // tepe çıkıntısı
    if (tier >= 3) {
      ctx.fillStyle = tier >= 6 ? '#fcd34d' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 9 - tier * 0.3);
      ctx.lineTo(x, y - 14 - tier * 0.7);
      ctx.lineTo(x + 5, y - 9 - tier * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    // boynuzlar
    if (tier >= 4) {
      ctx.strokeStyle = tier >= 6 ? '#fcd34d' : '#e2e8f0';
      ctx.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + side * (width / 2 - 1.5), y - 8);
        ctx.quadraticCurveTo(x + side * (width / 2 + 6), y - 13, x + side * (width / 2 + 5), y - 20 - tier * 0.5);
        ctx.stroke();
      }
    }
    // alın taşı: kubbeye gömülü altın yuva, havada durmaz
    if (tier >= 5) {
      ctx.fillStyle = '#fcd34d';
      ctx.beginPath();
      ctx.roundRect(x - 3.2, y - 8.8 - tier * 0.2, 6.4, 3.1, 1.4);
      ctx.fill();
      ctx.fillStyle = tone(color, 0.7);
      ctx.beginPath();
      ctx.arc(x, y - 7.2 - tier * 0.2, 1.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.62);
      ctx.beginPath();
      ctx.arc(x - 0.5, y - 7.7 - tier * 0.2, 0.55, 0, TAU);
      ctx.fill();
    }
    if (tier >= 7) {
      ctx.strokeStyle = rgba('#fde68a', 0.75);
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + side * (width / 2 - 3), y - 8);
        ctx.quadraticCurveTo(x + side * (width / 2 + 7), y - 6, x + side * (width / 2 + 6), y + 2);
        ctx.stroke();
      }
    }
  } else if (type === 'leather') {
    const hood = ctx.createLinearGradient(x - 9, y - 11, x + 9, y + 1);
    hood.addColorStop(0, tone(color, 1.32));
    hood.addColorStop(1, tone(color, 0.58));
    ctx.fillStyle = hood;
    ctx.beginPath();
    ctx.arc(x, y - 2, 9 + tier * 0.3, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 9 - tier * 0.3, y - 2, 18 + tier * 0.6, 3);
    // yüz maskesi
    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.fillRect(x - 5, y - 3, 10, 3);
    if (tier >= 3) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 5);
      ctx.lineTo(x + 7, y - 5);
      ctx.stroke();
    }
    if (tier >= 4) {
      // tüy
      ctx.strokeStyle = tier >= 6 ? '#fbbf24' : '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 6, y - 8);
      ctx.quadraticCurveTo(x + 13, y - 16, x + 10, y - 22);
      ctx.stroke();
    }
    if (tier >= 5) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y - 9, 1.6, 0, TAU);
      ctx.fill();
    }
    if (tier >= 7) {
      // boynuz/anten
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + side * 6, y - 8);
        ctx.quadraticCurveTo(x + side * 9, y - 17, x + side * 13, y - 19);
        ctx.stroke();
      }
    }
  } else {
    const height = 20 + tier * 0.8;
    const clothGrad = ctx.createLinearGradient(x - 9, y - 12, x + 8, y);
    clothGrad.addColorStop(0, tone(color, 1.36));
    clothGrad.addColorStop(1, tone(color, 0.6));
    ctx.fillStyle = clothGrad;
    ctx.beginPath();
    ctx.moveTo(x - 8 - tier * 0.2, y - 2);
    ctx.lineTo(x - 6, y - 12);
    ctx.lineTo(x + 1, y - height);
    ctx.lineTo(x + 7, y - 11);
    ctx.lineTo(x + 8 + tier * 0.2, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 6);
    ctx.lineTo(x, y - height + 5);
    ctx.lineTo(x + 2, y - 6);
    ctx.closePath();
    ctx.fill();
    if (tier >= 3) {
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 4);
      ctx.lineTo(x + 8, y - 4);
      ctx.stroke();
    }
    if (tier >= 5) {
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(x, y - 4, 1.8, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(x, y - 4, 4, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (tier >= 7) {
      ctx.strokeStyle = rgba('#c4b5fd', 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y - height + 3, 7, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- Karakter aurası (+6 ve üzeri) ----------

export function drawGearAura(ctx, x, y, time, item) {
  const upgrade = itemUpgrade(item);
  if (upgrade < 6) return;
  const color = upgrade >= 10 ? '#fde68a' : gearColor(item, '#7dd3fc');
  const level = upgrade - 5;
  const pulse = Math.sin(time * 2.4) * 0.5 + 0.5;
  const radius = 20 + level * 2.4 + pulse * 2;

  ctx.save();
  const glow = ctx.createRadialGradient(x, y, 3, x, y, radius);
  glow.addColorStop(0, rgba(color, 0.22 + level * 0.035));
  glow.addColorStop(0.7, rgba(color, 0.08));
  glow.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, radius, radius * 0.42, 0, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = rgba(color, 0.28 + level * 0.06);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, radius * 0.82, radius * 0.34, 0, 0, TAU);
  ctx.stroke();

  if (upgrade >= 8) {
    ctx.strokeStyle = rgba(color, 0.5);
    ctx.lineWidth = 1.4;
    const ticks = 8 + level;
    for (let i = 0; i < ticks; i += 1) {
      const a = (i / ticks) * TAU + time * 0.6;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (radius * 0.62), y + 1 + Math.sin(a) * (radius * 0.26));
      ctx.lineTo(x + Math.cos(a) * (radius * 0.78), y + 1 + Math.sin(a) * (radius * 0.33));
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawGearMotes(ctx, x, y, time, item) {
  const upgrade = itemUpgrade(item);
  if (upgrade < 6) return;
  const color = upgrade >= 10 ? '#fde68a' : gearColor(item, '#7dd3fc');
  const level = upgrade - 5;
  const count = 3 + level;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const phase = time * (0.7 + i * 0.06) + i * 1.7;
    const rise = ((phase % 2.2) / 2.2);
    const px = x + Math.cos(phase * 2.1) * (10 + level);
    const py = y - 6 - rise * (24 + level * 2);
    const alpha = (1 - rise) * (0.35 + level * 0.09);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, 1 + (1 - rise) * 0.9, 0, TAU);
    ctx.fill();
  }
  if (upgrade >= 10) {
    // Baş üstünde altın kıvılcımlar (tek çizgi yerine yumuşak parıltı).
    for (let i = 0; i < 3; i += 1) {
      const phase = time * 1.6 + i * 1.9;
      const offset = Math.sin(phase) * 8;
      ctx.globalAlpha = 0.3 + 0.35 * (Math.sin(phase * 2) * 0.5 + 0.5);
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(x + offset, y - 50 - i * 5);
      ctx.lineTo(x + offset + 1.6, y - 47 - i * 5);
      ctx.lineTo(x + offset, y - 44 - i * 5);
      ctx.lineTo(x + offset - 1.6, y - 47 - i * 5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}
