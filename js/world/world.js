import { MAP } from '../config.js';
import { ZONES as REGION_META } from '../data/regions.js';
import { circleRectCollide, pointInRect } from '../utils.js';
import { SCENES, SCENE_IDS, buildScene } from './scenes.js';

export { SCENES, SCENE_IDS };

/**
 * Sahne yöneticisi.
 *
 * Oyun tek bir devasa harita yerine ayrı sahnelerde geçer. Aktif sahnenin
 * dekorları, çarpışma ızgarası, NPC'leri ve portalları burada tutulur;
 * sahne değişince MAP sınırları ve ZONES içeriği de değişir.
 */

export const WORLD_BOUNDS = MAP;

export let PROPS = [];
export let OBSTACLES = [];
export let ROADS = [];
export let NPCS = [];
export let PORTALS = [];
export let GATES = [];
export let ZONES = {};
export let TOWN = { x: 0, y: 0, w: 0, h: 0 };
export let CURRENT_SCENE = null;

// Eski isim uyumluluğu: tıklanabilir dünya girişleri artık portallardır.
export const INTERACTABLES = [];

// ---------- Uzamsal ızgara ----------
const CELL = 220;
let GRID = new Map();
const gateOpen = new Set();

function cellsFor(x, y, w, h) {
  const keys = [];
  const x0 = Math.floor(x / CELL);
  const x1 = Math.floor((x + w) / CELL);
  const y0 = Math.floor(y / CELL);
  const y1 = Math.floor((y + h) / CELL);
  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cy = y0; cy <= y1; cy += 1) keys.push(`${cx},${cy}`);
  }
  return keys;
}

function registerObstacle(ob) {
  OBSTACLES.push(ob);
  const x = ob.shape === 'rect' ? ob.x : ob.x - ob.r;
  const y = ob.shape === 'rect' ? ob.y : ob.y - ob.r;
  const w = ob.shape === 'rect' ? ob.w : ob.r * 2;
  const h = ob.shape === 'rect' ? ob.h : ob.r * 2;
  for (const key of cellsFor(x, y, w, h)) {
    if (!GRID.has(key)) GRID.set(key, []);
    GRID.get(key).push(ob);
  }
}

function blockedAt(x, y, pad = 0, checkGates = true) {
  if (x < pad || y < pad || x > MAP.w - pad || y > MAP.h - pad) return true;
  const keys = cellsFor(x - pad - 4, y - pad - 4, (pad + 4) * 2, (pad + 4) * 2);
  const seen = new Set();
  for (const key of keys) {
    const bucket = GRID.get(key);
    if (!bucket) continue;
    for (const ob of bucket) {
      if (seen.has(ob)) continue;
      seen.add(ob);
      if (ob.shape === 'rect') {
        if (circleRectCollide(x, y, pad + 4, ob)) return true;
      } else if (Math.hypot(ob.x - x, ob.y - y) < ob.r + pad + 4) {
        return true;
      }
    }
  }
  if (checkGates) {
    for (const gate of GATES) {
      if (gateOpen.has(gate.id)) continue;
      if (circleRectCollide(x, y, pad + 4, gate)) return true;
    }
  }
  return false;
}

// ---------- Sahne değişimi ----------
function zoneOf(scene) {
  const meta = REGION_META[scene.id] || {};
  return {
    id: scene.id,
    name: scene.name,
    order: scene.order ?? meta.order ?? 0,
    safe: !!scene.safe,
    dungeon: !!scene.dungeon,
    x: 0,
    y: 0,
    w: scene.w,
    h: scene.h,
    ground: scene.ground,
    detail: scene.detail,
    label: scene.label || scene.name,
    sub: scene.sub || '',
    levelRange: scene.levelRange || meta.levelRange || [1, 60],
    danger: scene.danger ?? meta.danger ?? 1,
    regen: scene.regen ?? meta.regen ?? 0.6,
    boss: scene.boss?.id || null,
    cx: scene.id === 'town' ? 690 : scene.id === 'ruins' ? 1060 : scene.id === 'sanctum' ? 700 : Math.round(scene.w / 2),
    cy: scene.id === 'town' ? 900 : scene.id === 'ruins' ? 980 : scene.id === 'sanctum' ? 600 : Math.round(scene.h / 2),
  };
}

/** Aktif sahneyi yükler. Aynı sahne tekrar istenirse yeniden üretmez. */
export function setScene(id) {
  const scene = buildScene(id) || buildScene('town');
  CURRENT_SCENE = scene;

  MAP.w = scene.w;
  MAP.h = scene.h;

  PROPS = scene.props;
  ROADS = scene.roads;
  NPCS = scene.npcs;
  PORTALS = scene.portals;

  INTERACTABLES.length = 0;
  for (const portal of PORTALS) INTERACTABLES.push(portal);

  ZONES = { [scene.id]: zoneOf(scene) };
  TOWN = scene.safe
    ? { x: 300, y: 500, w: 880, h: 700 }
    : { x: 0, y: 0, w: 0, h: 0 };

  OBSTACLES = [];
  GRID = new Map();
  for (const prop of PROPS) {
    if (prop.obstacle) registerObstacle(prop.obstacle);
  }

  GATES = [];
  for (const portal of PORTALS) {
    if (!portal.requires) continue;
    GATES.push({
      id: portal.id,
      name: portal.name,
      x: portal.x - 52,
      y: portal.y - 40,
      w: 104,
      h: 80,
      axis: 'h',
      seal: portal.color || '#f87171',
      hint: portal.requires.label || 'Bölge bekçisini yen',
    });
  }
  // Mühürsüz harita sınırları için görünmez geçit yok.
  return scene;
}

export function getScene() {
  return CURRENT_SCENE;
}

export function sceneEntry(id, fallback) {
  const def = SCENES[id];
  if (!def) return fallback || { x: 700, y: 970 };
  return { ...def.entry, ...(fallback || {}) };
}

// ---------- Geçit durumu ----------
export function setGateStates(map = {}) {
  gateOpen.clear();
  for (const [id, open] of Object.entries(map || {})) {
    if (open) gateOpen.add(id);
  }
}

export function isGateOpen(id) {
  return gateOpen.has(id);
}

export function openGate(id) {
  gateOpen.add(id);
}

/** Portalın önündeki mühür açık mı? */
export function isPortalOpen(portal) {
  if (!portal) return false;
  if (!portal.requires) return true;
  return gateOpen.has(portal.id);
}

// ---------- Sorgular ----------
export function zoneAt(x, y) {
  for (const zone of Object.values(ZONES)) {
    if (pointInRect(x, y, zone)) return zone.id;
  }
  return CURRENT_SCENE?.id || 'wilds';
}

export function isTownPoint(x, y) {
  return pointInRect(x, y, TOWN);
}

export function isBlocked(x, y, radius = 13) {
  return blockedAt(x, y, radius);
}

export function findFreeSpot(area, radius = 22) {
  for (let i = 0; i < 80; i += 1) {
    const x = area.x + Math.random() * area.w;
    const y = area.y + Math.random() * area.h;
    if (isTownPoint(x, y)) continue;
    if (isBlocked(x, y, radius + 14)) continue;
    return { x, y };
  }
  return { x: area.x + area.w / 2, y: area.y + area.h / 2 };
}

export function resolveCircleCollision(prevX, prevY, x, y, radius) {
  let nx = x;
  let ny = y;
  if (isBlocked(nx, prevY, radius)) nx = prevX;
  if (isBlocked(prevX, ny, radius)) ny = prevY;
  return { x: nx, y: ny };
}

function closestObstaclePoint(x, y) {
  let best = null;
  let bestDist = Infinity;
  const keys = cellsFor(x - 90, y - 90, 180, 180);
  const seen = new Set();
  for (const key of keys) {
    const bucket = GRID.get(key);
    if (!bucket) continue;
    for (const ob of bucket) {
      if (seen.has(ob)) continue;
      seen.add(ob);
      let px;
      let py;
      if (ob.shape === 'rect') {
        px = Math.max(ob.x, Math.min(x, ob.x + ob.w));
        py = Math.max(ob.y, Math.min(y, ob.y + ob.h));
      } else {
        const angle = Math.atan2(y - ob.y, x - ob.x) || 0;
        px = ob.x + Math.cos(angle) * ob.r;
        py = ob.y + Math.sin(angle) * ob.r;
      }
      const d = Math.hypot(px - x, py - y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: px, y: py, dist: d };
      }
    }
  }
  return best;
}

const DEFLECTIONS = [0, 30, -30, 62, -62, 90, -90];

/**
 * Alt adımlı, köşelerde kaydıran hareket. Takılmayı azaltır ve çarpma noktası döndürür.
 */
export function moveWithCollision(x, y, dx, dy, radius = 12) {
  // Bir engelin içine doğmuş/ışınlanmışsa ilk hareketten önce kendini
  // en yakın boş alana taşı. Aksi halde her yön çarpıştığı için oyuncu
  // olduğu yerde kilitleniyordu.
  if (isBlocked(x, y, radius)) {
    const escape = nearestFreePoint(x, y, radius, 220);
    x = escape.x;
    y = escape.y;
  }
  const length = Math.hypot(dx, dy);
  if (length < 0.0001) return { x, y, blocked: false, bump: null };

  const steps = Math.max(1, Math.ceil(length / 5));
  const stepX = dx / steps;
  const stepY = dy / steps;
  let cx = x;
  let cy = y;
  let blocked = false;
  let bump = null;

  for (let i = 0; i < steps; i += 1) {
    let moved = false;
    for (const deg of DEFLECTIONS) {
      const a = (deg * Math.PI) / 180;
      const vx = stepX * Math.cos(a) - stepY * Math.sin(a);
      const vy = stepX * Math.sin(a) + stepY * Math.cos(a);
      const nx = cx + vx;
      const ny = cy + vy;
      if (isBlocked(nx, ny, radius)) continue;
      cx = nx;
      cy = ny;
      moved = true;
      break;
    }
    if (!moved) {
      blocked = true;
      const point = closestObstaclePoint(cx, cy);
      if (point) bump = point;
      break;
    }
  }

  const intended = Math.hypot(dx, dy);
  const along = ((cx - x) * dx + (cy - y) * dy) / intended;
  if (!blocked && along < intended * 0.4) {
    const point = closestObstaclePoint(cx, cy);
    if (point) {
      blocked = true;
      bump = point;
    }
  }

  return { x: cx, y: cy, blocked, bump };
}

export function nearestFreePoint(x, y, radius = 13, maxRadius = 140) {
  if (!isBlocked(x, y, radius)) return { x, y };
  for (let r = 18; r <= maxRadius; r += 12) {
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (!isBlocked(px, py, radius)) return { x: px, y: py };
    }
  }
  return { x, y };
}

// Başlangıç sahnesi
setScene('town');
