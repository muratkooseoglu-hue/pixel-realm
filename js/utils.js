export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const lerp = (a, b, t) => a + (b - a) * t;

export const rand = (min, max) => min + Math.random() * (max - min);

export const randInt = (min, max) => Math.floor(min + Math.random() * (max - min + 1));

export const chance = (p) => Math.random() < p;

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const shuffle = (arr) => {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export const dist2 = (ax, ay, bx, by) => {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const round1 = (n) => Math.round(n * 10) / 10;

export const fmt = (n) => Math.round(n).toLocaleString('tr-TR');

export const fmt1 = (n) => {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',');
};

export const fmtSigned = (n) => `${n >= 0 ? '+' : ''}${fmt1(n)}`;

export function weightedPick(entries) {
  // entries: [{ value, weight }]
  const total = entries.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
  if (total <= 0) return entries.length ? entries[0].value : null;
  let roll = Math.random() * total;
  for (const entry of entries) {
    roll -= Math.max(0, entry.weight);
    if (roll <= 0) return entry.value;
  }
  return entries[entries.length - 1].value;
}

export function clampLength(x, y, len) {
  const d = Math.hypot(x, y);
  if (d === 0 || d <= len) return { x, y };
  const s = len / d;
  return { x: x * s, y: y * s };
}

export function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function circleRectCollide(cx, cy, r, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  return dist2(cx, cy, nx, ny) < r * r;
}

export function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// Deterministic PRNG for static world decoration and debug seeding.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let activeSeed = null;

/**
 * Global rastgeleliği sabit bir tohuma bağlar (`?seed=` / debug paneli).
 * Aynı tohum aynı spawn, ganimet ve hasar dizisini üretir. Uygulanan tohumu
 * döndürür; geçersiz değerde hiçbir şey değişmez.
 */
export function setRandomSeed(seed) {
  const value = Math.floor(Number(seed));
  if (!Number.isFinite(value)) return null;
  activeSeed = Math.abs(value) % 4294967296;
  Math.random = mulberry32(activeSeed);
  return activeSeed;
}

/** Etkin tohum; sabitlenmemişse `null`. */
export function randomSeed() {
  return activeSeed;
}
