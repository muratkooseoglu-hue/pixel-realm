import { MAP, RARITIES, VIEW_ZOOM } from '../config.js';
import { titleInfo } from '../data/titles.js';
import { PROPS, ROADS, NPCS, ZONES, GATES, PORTALS, isGateOpen, isPortalOpen } from './world.js';
import { DISCOVERY_SITES, SITE_TYPES } from '../systems/exploration.js';
import { hasDiscovered } from '../systems/progress.js';
import { spotsFor } from '../data/hunt-spots.js';
import { appearancePalette } from '../ui/appearance.js';
import { clamp, mulberry32 } from '../utils.js';
import { graphicsMode, onTilesReady, paintRoadTiles, paintZoneTiles } from './tiles.js';
import { drawWeather } from './weather.js';
import { drawMonsterBody, monsterSprite } from './monster-art.js';
import { modelCache } from './model-bake.js';
import { VOLLEY_SPREAD } from '../systems/monster-ai.js';
import { weakPointCore, weakWindowOpen } from '../systems/weakpoint.js';
import {
  drawHuman, humanDetail, humanPose, humanRig, humanSprite, rgba, tone,
} from './figure-art.js';
import { drawSwingTrail } from './swing-fx.js';
import { drawImpact } from './impact-fx.js';
import { drawProjectiles, isProjectile } from './projectile-fx.js';
import { drawPlayerShadow } from './shadow-fx.js';
import {
  createDrawableBuffer, createGradientCache, createLightBuffer, createRefBuffer,
} from './frame-buffers.js';
import { setting } from '../systems/settings.js';
import { punchScale, recoilOffset } from '../systems/feel.js';
import { shakeStrength } from '../systems/shake.js';
import { trailProfile } from '../systems/combo.js';
import {
  bestGearItem, drawGearAura, drawGearMotes, drawHelmet, drawWeaponShape, gearColor, itemTier, itemUpgrade,
} from './gear-render.js';

// ---------- Kare tamponları (R91): sıcak yolda ayırma yok ----------
const frameDrawables = createDrawableBuffer();
const frameProjectiles = createRefBuffer();
const frameLights = createLightBuffer();
const atmosphereGradients = createGradientCache();
const frameSize = { w: 0, h: 0 };

// Atmosfer gradyanları: renk durakları sabit, değişen parlaklık `globalAlpha`
// ile verilir; böylece kare başına gradyan kurulmaz.
const NIGHT_GRADIENT = {
  type: 'linear', x0: 0, y0: 0, x1: 0, y1: 1,
  stops: [[0, 'rgba(14, 26, 58, 1)'], [1, 'rgba(4, 8, 20, 0.85)']],
};
const WARM_DUSK_GRADIENT = {
  type: 'linear', x0: 0, y0: 0, x1: 0.5, y1: 1,
  stops: [[0, 'rgba(255, 130, 70, 1)'], [1, 'rgba(0, 0, 0, 0)']],
};
const WARM_DAWN_GRADIENT = {
  type: 'linear', x0: 0, y0: 0, x1: 0.5, y1: 1,
  stops: [[0, 'rgba(255, 190, 120, 1)'], [1, 'rgba(0, 0, 0, 0)']],
};
const SUN_GRADIENT = {
  type: 'linear', x0: 0, y0: 0, x1: 0, y1: 0.55,
  stops: [[0, 'rgba(255, 244, 214, 1)'], [1, 'rgba(255, 244, 214, 0)']],
};
const VIGNETTE_GRADIENT = {
  type: 'radial', inner: 0.42, outer: 0.78,
  stops: [[0, 'rgba(0, 0, 0, 0)'], [1, 'rgba(0, 0, 0, 0.38)']],
};
const HURT_GRADIENT = {
  type: 'radial', inner: 0.18, outer: 0.66,
  stops: [[0, 'rgba(140, 12, 20, 0)'], [1, 'rgba(150, 14, 22, 1)']],
};

// Bölge tonu: her karede yeni nesne kurulmasın.
const REGION_TINT = {
  forest: 'rgba(20, 60, 40, 0.10)',
  ruins: 'rgba(60, 30, 90, 0.12)',
  ash: 'rgba(120, 40, 10, 0.14)',
  frost: 'rgba(40, 110, 160, 0.14)',
  sanctum: 'rgba(90, 40, 130, 0.16)',
  krypt: 'rgba(20, 20, 50, 0.22)',
};

// ---------- Zemin: parçalı (chunk) offscreen cache ----------
// Parça boyu: 256 denendi ve daha kötü çıktı (parça başına sabit tuval
// maliyeti alan değil tuval sayısıyla büyüyor), 1024'te kalınıyor.
// Ölçümler: docs/AUDIT.md R97.
export const CHUNK_SIZE = 1024;
const CHUNK_BUFFER = 1; // kamera dışında 1 parça tampon
const groundChunks = new Map();
const MAX_CACHED_CHUNKS = 24;
// Parça boyama bütçesi (R98): soğuk sahneye girişte tüm görünür parçalar tek
// karede boyanınca ilk kare 45,9 ms'ye çıkıyordu (A/B, docs/AUDIT.md R97).
// Artık kare başına en fazla GROUND_PAINT_MAX_PER_FRAME parça boyanır ve
// süre GROUND_PAINT_BUDGET_MS ile sınırlanır; henüz boyanmamış parça ucuz bir
// taban dolguyla çizilir, bir sonraki karelerde gerçek doku gelir.
export const GROUND_PAINT_MAX_PER_FRAME = 1;
export const GROUND_PAINT_BUDGET_MS = 6;
const pendingChunks = new Map(); // key -> { cx, cy, d }
let pendingOrder = [];
let pendingDirty = false;
const chunkBaseColors = new Map();
// Karo dokuları yüklendiğinde parçalar yeniden boyanır (klasik moda dönüş anında).
onTilesReady(() => groundChunks.clear());
// Her sahnenin zemin önbelleği ayrıdır; sahne değişince bellek sıfırlanır.
let chunkSceneId = null;

export function setChunkScene(sceneId) {
  if (sceneId === chunkSceneId) return;
  chunkSceneId = sceneId;
  groundChunks.clear();
  pendingChunks.clear();
  pendingOrder.length = 0;
  pendingDirty = false;
  chunkBaseColors.clear();
}

function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function paintZoneTerrain(g, zone, rng, ox, oy, size) {
  const x0 = Math.max(zone.x, ox);
  const y0 = Math.max(zone.y, oy);
  const x1 = Math.min(zone.x + zone.w, ox + size);
  const y1 = Math.min(zone.y + zone.h, oy + size);
  if (x1 <= x0 || y1 <= y0) return;
  const area = (x1 - x0) * (y1 - y0);

  g.fillStyle = zone.ground;
  g.fillRect(zone.x, zone.y, zone.w, zone.h);
  // Piksel modunda zemin dokulu döşemelerle boyanır; altındaki detay
  // katmanları (çim tutamları, taşlar, halkalar) aynen üstüne eklenir.
  if (graphicsMode() === 'pixel') paintZoneTiles(g, zone, x0, y0, x1, y1);

  const speckles = Math.min(900, Math.round(area / 900));
  for (let i = 0; i < speckles; i += 1) {
    const x = x0 + rng() * (x1 - x0);
    const y = y0 + rng() * (y1 - y0);
    g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.07)';
    g.fillRect(x, y, 2 + rng() * 6, 1 + rng() * 2);
  }

  if (zone.id === 'town') {
    // Kasaba dışındaki kırlar: çim tutamları ve çakıl taşları.
    for (let i = 0; i < Math.round(area / 4200); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      if (x > 326 && x < 1744 && y > 466 && y < 1424) continue;
      g.strokeStyle = rng() < 0.5 ? 'rgba(96, 136, 104, 0.4)' : 'rgba(74, 108, 90, 0.35)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 2, y - 4 - rng() * 3);
      g.moveTo(x, y);
      g.lineTo(x + 2, y - 3 - rng() * 4);
      g.stroke();
    }
    for (let y = 500; y < 1400; y += 34) {
      for (let x = 350; x < 1720; x += 34) {
        if (x + 34 < x0 || x > x1 || y + 34 < y0 || y > y1) continue;
        const shade = rng();
        g.fillStyle = shade < 0.33 ? '#2d3a35' : shade < 0.66 ? '#31403a' : '#293733';
        g.fillRect(x + 1, y + 1, 31, 31);
      }
    }
    g.fillStyle = 'rgba(56, 72, 62, 0.55)';
    g.beginPath();
    g.arc(900, 790, 152, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(18, 28, 24, 0.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(900, 790, 152, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(10, 16, 22, 0.35)';
    g.lineWidth = 2;
    g.strokeRect(330, 470, 1410, 950);
  } else if (zone.id === 'forest') {
    for (let i = 0; i < Math.round(area / 1600); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.strokeStyle = rng() < 0.5 ? 'rgba(78, 122, 88, 0.28)' : 'rgba(58, 96, 70, 0.25)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rng() * 3 - 1.5, y - 3 - rng() * 4);
      g.stroke();
    }
    for (let i = 0; i < 4; i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.fillStyle = 'rgba(46, 74, 55, 0.35)';
      g.beginPath();
      g.ellipse(x, y, 40 + rng() * 80, 24 + rng() * 44, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // Çim tutamları ve kır çiçekleri: zemin daha canlı görünür.
    for (let i = 0; i < Math.round(area / 5200); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.strokeStyle = rng() < 0.5 ? 'rgba(110, 160, 112, 0.5)' : 'rgba(80, 130, 90, 0.45)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 2, y - 4 - rng() * 3);
      g.moveTo(x, y);
      g.lineTo(x + 2, y - 3 - rng() * 4);
      g.stroke();
    }
    // Ağaç aralarından düşen yumuşak ışık lekeleri: zemine derinlik katar.
    for (let i = 0; i < 5; i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      const r = 30 + rng() * 90;
      const dapple = g.createRadialGradient(x, y, 0, x, y, r);
      dapple.addColorStop(0, 'rgba(214, 255, 186, 0.06)');
      dapple.addColorStop(1, 'rgba(214, 255, 186, 0)');
      g.fillStyle = dapple;
      g.beginPath();
      g.ellipse(x, y, r, r * 0.62, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < Math.round(area / 22000); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.fillStyle = ['rgba(244, 114, 182, 0.5)', 'rgba(253, 224, 71, 0.5)', 'rgba(196, 181, 253, 0.55)'][Math.floor(rng() * 3)];
      g.beginPath();
      g.arc(x, y, 1.4, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < Math.round(area / 26000); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.fillStyle = 'rgba(140, 150, 130, 0.35)';
      g.beginPath();
      g.ellipse(x, y, 2 + rng() * 3, 1.4 + rng() * 2, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  } else if (zone.id === 'ruins') {
    for (let i = 0; i < Math.round(area / 9000); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.strokeStyle = 'rgba(90, 78, 110, 0.18)';
      g.lineWidth = 1;
      g.strokeRect(x, y, 30 + rng() * 40, 22 + rng() * 30);
    }
    const rcx = zone.cx ?? zone.w / 2;
    const rcy = zone.cy ?? zone.h / 2;
    g.fillStyle = 'rgba(64, 55, 84, 0.45)';
    g.beginPath();
    g.arc(rcx, rcy, 260, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      g.strokeStyle = 'rgba(140, 120, 160, 0.16)';
      g.beginPath();
      g.moveTo(rcx + Math.cos(a) * 80, rcy + Math.sin(a) * 80);
      g.lineTo(rcx + Math.cos(a) * 240, rcy + Math.sin(a) * 240);
      g.stroke();
    }
  } else if (zone.id === 'ash') {
    for (let i = 0; i < Math.round(area / 12000); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.fillStyle = 'rgba(20, 12, 10, 0.35)';
      g.beginPath();
      g.ellipse(x, y, 24 + rng() * 40, 12 + rng() * 22, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < Math.round(area / 26000); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.strokeStyle = 'rgba(249, 115, 22, 0.22)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rng() * 40 - 20, y + rng() * 24 - 12);
      g.stroke();
    }
  } else if (zone.id === 'frost') {
    for (let i = 0; i < Math.round(area / 2400); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.fillStyle = rng() < 0.5 ? 'rgba(186, 230, 253, 0.07)' : 'rgba(125, 211, 252, 0.05)';
      g.fillRect(x, y, 2 + rng() * 3, 2 + rng() * 2);
    }
    for (let i = 0; i < Math.round(area / 30000); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.fillStyle = 'rgba(148, 200, 226, 0.09)';
      g.beginPath();
      g.ellipse(x, y, 50 + rng() * 60, 26 + rng() * 30, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  } else if (zone.id === 'sanctum') {
    const scx = zone.cx ?? zone.w / 2;
    const scy = zone.cy ?? zone.h / 2;
    g.strokeStyle = 'rgba(192, 132, 252, 0.13)';
    g.lineWidth = 3;
    for (const radius of [270, 190]) {
      g.beginPath();
      g.arc(scx, scy, radius, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(scx + Math.cos(a) * 190, scy + Math.sin(a) * 190);
      g.lineTo(scx + Math.cos(a) * 270, scy + Math.sin(a) * 270);
      g.stroke();
    }
  } else if (zone.id === 'krypt') {
    g.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    g.lineWidth = 1;
    for (let y = zone.y; y < zone.y + zone.h; y += 64) {
      for (let x = zone.x; x < zone.x + zone.w; x += 64) {
        if (x + 64 < x0 || x > x1 || y + 64 < y0 || y > y1) continue;
        g.strokeRect(x + 2, y + 2, 60, 60);
      }
    }
    for (let i = 0; i < Math.round(area / 12000); i += 1) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      g.fillStyle = 'rgba(0, 0, 0, 0.28)';
      g.beginPath();
      g.ellipse(x, y, 18 + rng() * 30, 10 + rng() * 16, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function paintChunk(cx, cy) {
  const canvas = document.createElement('canvas');
  canvas.width = CHUNK_SIZE;
  canvas.height = CHUNK_SIZE;
  const g = canvas.getContext('2d');
  const ox = cx * CHUNK_SIZE;
  const oy = cy * CHUNK_SIZE;
  const seed = ((cx + 7) * 7919 + (cy + 13) * 104729 + 99117) >>> 0;
  const rng = mulberry32(seed);

  g.save();
  g.beginPath();
  g.rect(0, 0, CHUNK_SIZE, CHUNK_SIZE);
  g.clip();
  g.translate(-ox, -oy);

  // Kır yolu zemini
  g.fillStyle = '#0e1713';
  g.fillRect(ox, oy, CHUNK_SIZE, CHUNK_SIZE);
  // Kır benekleri alanla ölçeklenir; parça boyu değişince yoğunluk sabit kalır.
  const noiseCount = Math.max(16, Math.round(260 * (CHUNK_SIZE * CHUNK_SIZE) / (1024 * 1024)));
  for (let i = 0; i < noiseCount; i += 1) {
    const x = ox + rng() * CHUNK_SIZE;
    const y = oy + rng() * CHUNK_SIZE;
    g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.012)' : 'rgba(0,0,0,0.05)';
    g.fillRect(x, y, 2 + rng() * 4, 1 + rng() * 2);
  }

  for (const zone of Object.values(ZONES)) {
    if (!overlaps(zone.x, zone.y, zone.w, zone.h, ox, oy, CHUNK_SIZE, CHUNK_SIZE)) continue;
    paintZoneTerrain(g, zone, rng, ox, oy, CHUNK_SIZE);
  }

  // Sahne yerleşim alanları: orman açıklığı, donmuş göl, yanmış düzlük.
  // Yumuşak kenarlı zemin yamaları haritayı düzenli ve okunur kılar.
  for (const prop of PROPS) {
    if (prop.type !== 'ruinsFloor') continue;
    const radius = prop.r || 160;
    if (!overlaps(prop.x - radius, prop.y - radius, radius * 2, radius * 2, ox, oy, CHUNK_SIZE, CHUNK_SIZE)) continue;
    const patch = g.createRadialGradient(prop.x, prop.y, radius * 0.15, prop.x, prop.y, radius);
    patch.addColorStop(0, prop.tint || '#2c3a2c');
    patch.addColorStop(0.72, prop.tint || '#2c3a2c');
    patch.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = patch;
    g.beginPath();
    g.arc(prop.x, prop.y, radius, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(prop.x, prop.y, radius * 0.9, 0, Math.PI * 2);
    g.stroke();
  }

  // Yollar
  for (const road of ROADS) {
    if (!overlaps(road.x, road.y, road.w, road.h, ox, oy, CHUNK_SIZE, CHUNK_SIZE)) continue;
    // Yol: iki tonlu taş döşeme + aşınmış orta şerit + belirgin kenarlar
    const horizontal = road.w >= road.h;
    // Piksel modunda yol toprak döşemesiyle boyanır; klasik modda düz dolgu.
    // Not: yol döşemesi tüm yol için başlatılır; döşeme ızgarasını yol
    // köşesine sabitlediği için kesimle daraltmak döşeme desenini kaydırıyordu
    // (piksel farkı ölçüldü). Kırpma zaten parça dışını atıyor.
    const pixelRoad = graphicsMode() === 'pixel'
      && paintRoadTiles(g, road.x, road.y, road.x + road.w, road.y + road.h);
    if (!pixelRoad) {
      g.fillStyle = '#3b3a34';
      g.fillRect(road.x, road.y, road.w, road.h);
    }
    g.fillStyle = 'rgba(196, 186, 160, 0.05)';
    if (horizontal) g.fillRect(road.x + 4, road.y + road.h * 0.3, road.w - 8, road.h * 0.4);
    else g.fillRect(road.x + road.w * 0.3, road.y + 4, road.w * 0.4, road.h - 8);

    const x0 = Math.max(road.x, ox);
    const y0 = Math.max(road.y, oy);
    const x1 = Math.min(road.x + road.w, ox + CHUNK_SIZE);
    const y1 = Math.min(road.y + road.h, oy + CHUNK_SIZE);
    if (!pixelRoad) {
      for (let x = x0; x < x1; x += 24) {
        for (let y = y0; y < y1; y += 20) {
          if (rng() < 0.7) {
            const shade = rng();
            g.fillStyle = shade < 0.33 ? 'rgba(150, 148, 136, 0.3)'
              : shade < 0.66 ? 'rgba(96, 94, 86, 0.35)' : 'rgba(60, 58, 52, 0.4)';
            g.beginPath();
            g.roundRect(x + rng() * 5, y + rng() * 4, 9 + rng() * 4, 6 + rng() * 3, 2);
            g.fill();
          }
        }
      }
    }
    // Kenar taşları ve dış gölge: yol zeminden net ayrılır.
    g.fillStyle = 'rgba(210, 204, 188, 0.12)';
    if (horizontal) {
      g.fillRect(road.x, road.y, road.w, 3);
      g.fillRect(road.x, road.y + road.h - 3, road.w, 3);
    } else {
      g.fillRect(road.x, road.y, 3, road.h);
      g.fillRect(road.x + road.w - 3, road.y, 3, road.h);
    }
    g.strokeStyle = 'rgba(10, 14, 18, 0.42)';
    g.lineWidth = 2;
    g.strokeRect(road.x + 1, road.y + 1, road.w - 2, road.h - 2);
  }

  g.restore();
  return canvas;
}

function chunkKey(cx, cy) {
  return `${cx},${cy}`;
}

export function getGroundChunk(cx, cy) {
  const key = chunkKey(cx, cy);
  const cached = groundChunks.get(key);
  if (cached) {
    groundChunks.delete(key);
    groundChunks.set(key, cached);
    return cached;
  }
  if (!document) return null;
  const canvas = paintChunk(cx, cy);
  groundChunks.set(key, canvas);
  while (groundChunks.size > MAX_CACHED_CHUNKS) {
    const oldest = groundChunks.keys().next().value;
    groundChunks.delete(oldest);
  }
  return canvas;
}

/** Önbellekteki parça; yoksa `null` döner ve boyama istemez (çizim yolu). */
export function peekGroundChunk(cx, cy) {
  const key = chunkKey(cx, cy);
  const cached = groundChunks.get(key);
  if (!cached) return null;
  groundChunks.delete(key);
  groundChunks.set(key, cached);
  return cached;
}

/** Boyanmayı bekleyen parçaların listesine ekler (kare başına bir kez). */
export function requestGroundChunk(cx, cy) {
  const key = chunkKey(cx, cy);
  if (groundChunks.has(key) || pendingChunks.has(key)) return;
  const entry = { cx, cy, d: 0 };
  pendingChunks.set(key, entry);
  pendingOrder.push(entry);
  pendingDirty = true;
}

export function pendingGroundChunkCount() {
  return pendingChunks.size;
}

function orderPendingChunks(centerX, centerY) {
  pendingOrder.length = 0;
  for (const entry of pendingChunks.values()) {
    const dx = entry.cx * CHUNK_SIZE + CHUNK_SIZE / 2 - centerX;
    const dy = entry.cy * CHUNK_SIZE + CHUNK_SIZE / 2 - centerY;
    entry.d = dx * dx + dy * dy;
    pendingOrder.push(entry);
  }
  // Ekrana en yakın parça önce boyanır: kalınan yer hızla netleşir.
  pendingOrder.sort((a, b) => a.d - b.d);
  pendingDirty = false;
}

/**
 * Bekleyen parçaları kare bütçesi içinde boyar; boyanan sayısını döner.
 * `limit` yalnız ölçüm/A-B için verilir (99 = eski davranış: hepsini boya).
 */
export function paintPendingGroundChunks(centerX, centerY, limit = GROUND_PAINT_MAX_PER_FRAME) {
  if (pendingChunks.size === 0) return 0;
  if (pendingDirty) orderPendingChunks(centerX, centerY);
  const started = performance.now();
  let painted = 0;
  while (pendingOrder.length > 0 && painted < limit) {
    if (painted > 0 && performance.now() - started >= GROUND_PAINT_BUDGET_MS) break;
    const entry = pendingOrder.shift();
    const key = chunkKey(entry.cx, entry.cy);
    pendingChunks.delete(key);
    const canvas = paintChunk(entry.cx, entry.cy);
    groundChunks.set(key, canvas);
    while (groundChunks.size > MAX_CACHED_CHUNKS) {
      const oldest = groundChunks.keys().next().value;
      groundChunks.delete(oldest);
    }
    painted += 1;
  }
  // Kalanlar bir sonraki karede güncel kamera merkezine göre sıralanır.
  if (pendingOrder.length > 0) pendingDirty = true;
  return painted;
}

/** Henüz boyanmamış parça için ucuz taban dolgu (tek karelik yer tutucu). */
function drawGroundPlaceholder(ctx, cx, cy) {
  const x = cx * CHUNK_SIZE;
  const y = cy * CHUNK_SIZE;
  const key = chunkKey(cx, cy);
  let color = chunkBaseColors.get(key);
  if (!color) {
    const mx = x + CHUNK_SIZE / 2;
    const my = y + CHUNK_SIZE / 2;
    color = '#0e1713';
    for (const zone of Object.values(ZONES)) {
      if (mx >= zone.x && mx <= zone.x + zone.w && my >= zone.y && my <= zone.y + zone.h) {
        color = zone.ground;
        break;
      }
    }
    chunkBaseColors.set(key, color);
  }
  ctx.fillStyle = color;
  ctx.fillRect(x, y, CHUNK_SIZE, CHUNK_SIZE);
  // Yollar dolguyla da çizilir: yer tutucu kare zemin dokusundan yoksun
  // olsa da yol ağı yerinde görünür (parça dört yol için en fazla dört dolgu).
  ctx.fillStyle = '#3b3a34';
  for (const road of ROADS) {
    if (!overlaps(road.x, road.y, road.w, road.h, x, y, CHUNK_SIZE, CHUNK_SIZE)) continue;
    ctx.fillRect(road.x, road.y, road.w, road.h);
  }
}

/** Eski API (tam harita) — artık kullanılmıyor, uyumluluk için tek parça döner. */
export function getGroundLayer() {
  return getGroundChunk(0, 0);
}

// ---------- Yardımcı çizimler ----------
// Yumuşak temas gölgesi: tek sefer üretilen radyal leke, her gölgede yeniden
// gradyan kurmadan ölçeklenerek çizilir. Kenar sertliği biter, maliyet düşer.
let shadowSprite = null;
function getShadowSprite() {
  if (shadowSprite) return shadowSprite;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
  grad.addColorStop(0.52, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.2)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  shadowSprite = canvas;
  return canvas;
}
function shadow(ctx, x, y, rx, ry, alpha = 0.28) {
  const sprite = getShadowSprite();
  if (!sprite) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha * 1.15);
  ctx.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawNameplate(ctx, x, y, text, color, sub = null) {
  ctx.textAlign = 'center';
  ctx.font = '600 8.5px "Segoe UI", sans-serif';
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(4, 8, 12, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  if (sub) {
    ctx.font = '600 6.5px "Segoe UI", sans-serif';
    ctx.strokeStyle = 'rgba(4, 8, 12, 0.85)';
    ctx.strokeText(sub, x, y + 8);
    ctx.fillStyle = '#c3d6e7';
    ctx.fillText(sub, x, y + 8);
  }
}

/** #rrggbb rengi verilen saydamlıkla rgba() dizesine çevirir. */
function withAlpha(hex, alpha) {
  const value = typeof hex === 'string' ? hex.trim() : '';
  if (!value.startsWith('#') || (value.length !== 7 && value.length !== 4)) {
    return `rgba(191, 219, 254, ${alpha})`;
  }
  const full = value.length === 4
    ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`
    : value;
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Seçili unvanın amblemi. Katman yükseldikçe süs artar:
 * 1 elmas · 2 defne boynuzu · 3 kanatlar · 4 parlıyan taç.
 */
function drawTitleCrest(ctx, x, y, info, time) {
  if (!info) return;
  const pulse = 0.7 + 0.3 * Math.sin(time * 2.4);
  const color = info.color;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (info.tier >= 3) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 14);
    glow.addColorStop(0, withAlpha(color, 0.34 * pulse));
    glow.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = withAlpha(color, 0.9);
  ctx.fillStyle = color;
  ctx.lineWidth = 1.1;

  if (info.motif === 'laurel' || info.motif === 'wings') {
    ctx.globalAlpha = 0.85;
    for (const dir of [-1, 1]) {
      if (info.motif === 'laurel') {
        ctx.beginPath();
        ctx.moveTo(dir * 4.2, 3.6);
        ctx.quadraticCurveTo(dir * 10.6, 0, dir * 4.2, -3.6);
        ctx.stroke();
      } else {
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.moveTo(dir * 3.4, -1.4 + i * 1.5);
          ctx.lineTo(dir * (10.6 - i * 2.2), -5.4 + i * 1.7);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  if (info.motif === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-7.2, 3.4);
    ctx.lineTo(-7.2, -3.4);
    ctx.lineTo(-3.6, 0.4);
    ctx.lineTo(0, -5);
    ctx.lineTo(3.6, 0.4);
    ctx.lineTo(7.2, -3.4);
    ctx.lineTo(7.2, 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.45 + 0.55 * pulse;
    ctx.strokeStyle = withAlpha('#fff7d6', 0.9);
    ctx.beginPath();
    ctx.moveTo(0, -8.4);
    ctx.lineTo(0, -10.6);
    ctx.moveTo(-5.2, -7.8);
    ctx.lineTo(-6.6, -9.4);
    ctx.moveTo(5.2, -7.8);
    ctx.lineTo(6.6, -9.4);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else {
    const r = info.motif === 'chip' ? 2.6 : 3.3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.5);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r * 1.5);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Oyuncu etiketi: yalnızca isim ve seviye. Başın/kaskın üstünde durur,
 * seçili unvan varsa üstünde katmanlı bir amblem taşır.
 */
function drawPlayerPlate(ctx, px, y, player, time) {
  const name = player.name || 'Gezgin';
  const levelText = `Sv ${player.level || 1}`;
  const info = titleInfo(player.progress?.activeTitle);
  const centerY = y - 63;
  const height = 13;
  const padX = 5;
  const gap = 4.5;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '700 9px "Segoe UI", sans-serif';
  const nameW = ctx.measureText(name).width;
  ctx.font = '800 7px "Segoe UI", sans-serif';
  const levelW = ctx.measureText(levelText).width;
  const width = nameW + gap + levelW + padX * 2;
  const x0 = px - width / 2;
  const top = centerY - height / 2;

  roundRect(ctx, x0, top, width, height, 5.5);
  ctx.fillStyle = 'rgba(6, 12, 19, 0.66)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = info ? withAlpha(info.color, 0.6) : 'rgba(147, 197, 253, 0.24)';
  ctx.stroke();

  ctx.font = '700 9px "Segoe UI", sans-serif';
  ctx.fillStyle = info ? info.color : '#dbeafe';
  ctx.fillText(name, x0 + padX, centerY + 0.5);
  ctx.font = '800 7px "Segoe UI", sans-serif';
  ctx.fillStyle = '#fcd34d';
  ctx.fillText(levelText, x0 + padX + nameW + gap, centerY + 0.5);
  ctx.restore();

  drawTitleCrest(ctx, px, top - 7, info, time);
}

function drawHpBar(ctx, x, y, w, ratio, color = '#ef4444') {
  ctx.fillStyle = 'rgba(4, 8, 12, 0.75)';
  roundRect(ctx, x - w / 2 - 1, y - 1, w + 2, 6, 2);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x - w / 2, y, Math.max(1, w * clamp(ratio, 0, 1)), 4, 1.5);
  ctx.fill();
}

// ---------- Dekorlar ----------
function drawProp(ctx, prop, time) {
  switch (prop.type) {
    case 'tree': {
      const { x, y, size } = prop;
      shadow(ctx, x, y + 2, size * 0.7, size * 0.28);
      ctx.fillStyle = '#3b2b20';
      ctx.fillRect(x - 3, y - size * 0.55, 6, size * 0.6);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(x + 1, y - size * 0.55, 2, size * 0.6);
      if (prop.variant === 'pine') {
        for (let i = 0; i < 3; i += 1) {
          const w = size * (1 - i * 0.22);
          ctx.fillStyle = prop.palette[i % prop.palette.length];
          ctx.beginPath();
          ctx.moveTo(x, y - size * (0.7 + i * 0.45));
          ctx.lineTo(x - w, y - size * (0.3 + i * 0.4));
          ctx.lineTo(x + w, y - size * (0.3 + i * 0.4));
          ctx.closePath();
          ctx.fill();
          // Işık alan sol yüz: ağaçlar düz siluet olmaktan çıkar.
          ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
          ctx.beginPath();
          ctx.moveTo(x, y - size * (0.7 + i * 0.45));
          ctx.lineTo(x - w * 0.55, y - size * (0.34 + i * 0.4));
          ctx.lineTo(x - w * 0.1, y - size * (0.3 + i * 0.4));
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillStyle = prop.palette[0];
        ctx.beginPath();
        ctx.arc(x - size * 0.38, y - size * 0.78, size * 0.5, 0, Math.PI * 2);
        ctx.arc(x + size * 0.38, y - size * 0.72, size * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prop.palette[1];
        ctx.beginPath();
        ctx.arc(x, y - size * 1.02, size * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prop.palette[2];
        ctx.beginPath();
        ctx.arc(x - size * 0.16, y - size * 1.18, size * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.beginPath();
        ctx.arc(x - size * 0.24, y - size * 1.26, size * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'bush': {
      shadow(ctx, prop.x, prop.y + 2, prop.size, prop.size * 0.4, 0.22);
      ctx.fillStyle = '#2c4a35';
      ctx.beginPath();
      ctx.ellipse(prop.x, prop.y - prop.size * 0.4, prop.size, prop.size * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a5b42';
      ctx.beginPath();
      ctx.ellipse(prop.x - prop.size * 0.3, prop.y - prop.size * 0.6, prop.size * 0.55, prop.size * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'flower': {
      const { x, y, size } = prop;
      const color = prop.tint || '#fde047';
      const sway = Math.sin(time * 1.7 + x * 0.05) * 1.2;
      ctx.strokeStyle = 'rgba(96, 148, 100, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + sway, y - size);
      ctx.stroke();
      ctx.fillStyle = color;
      for (let i = 0; i < 4; i += 1) {
        const a = i * (Math.PI / 2) + 0.45;
        ctx.beginPath();
        ctx.arc(x + sway + Math.cos(a) * size * 0.42, y - size + Math.sin(a) * size * 0.42, size * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(x + sway, y - size, size * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rock': {
      shadow(ctx, prop.x, prop.y + 3, prop.size * 0.9, prop.size * 0.35);
      ctx.fillStyle = '#4a5560';
      ctx.beginPath();
      ctx.moveTo(prop.x - prop.size, prop.y);
      ctx.lineTo(prop.x - prop.size * 0.6, prop.y - prop.size * 0.9);
      ctx.lineTo(prop.x + prop.size * 0.2, prop.y - prop.size * 1.05);
      ctx.lineTo(prop.x + prop.size, prop.y - prop.size * 0.3);
      ctx.lineTo(prop.x + prop.size * 0.7, prop.y + prop.size * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d6a76';
      ctx.beginPath();
      ctx.moveTo(prop.x - prop.size * 0.5, prop.y - prop.size * 0.7);
      ctx.lineTo(prop.x, prop.y - prop.size);
      ctx.lineTo(prop.x + prop.size * 0.4, prop.y - prop.size * 0.4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'deadTree': {
      shadow(ctx, prop.x, prop.y + 2, prop.size * 0.5, prop.size * 0.2);
      ctx.strokeStyle = '#3f3a45';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(prop.x, prop.y);
      ctx.lineTo(prop.x, prop.y - prop.size);
      ctx.moveTo(prop.x, prop.y - prop.size * 0.6);
      ctx.lineTo(prop.x - prop.size * 0.5, prop.y - prop.size * 0.9);
      ctx.moveTo(prop.x, prop.y - prop.size * 0.75);
      ctx.lineTo(prop.x + prop.size * 0.45, prop.y - prop.size * 1.05);
      ctx.stroke();
      break;
    }
    case 'ruinWall': {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(prop.x + 4, prop.y + 6, prop.w, prop.h);
      ctx.fillStyle = prop.color;
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(prop.x, prop.y, prop.w, 3);
      ctx.strokeStyle = 'rgba(10, 8, 16, 0.4)';
      ctx.lineWidth = 1;
      for (let i = 18; i < prop.w; i += 22) {
        ctx.beginPath();
        ctx.moveTo(prop.x + i, prop.y);
        ctx.lineTo(prop.x + i, prop.y + prop.h);
        ctx.stroke();
      }
      break;
    }
    case 'pillar': {
      shadow(ctx, prop.x, prop.y + 2, 13, 6);
      ctx.fillStyle = '#3a3446';
      ctx.fillRect(prop.x - 10, prop.y - prop.height, 20, prop.height);
      ctx.fillStyle = '#4b4459';
      ctx.fillRect(prop.x - 13, prop.y - prop.height - 5, 26, 6);
      ctx.fillRect(prop.x - 13, prop.y - 4, 26, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(prop.x + 3, prop.y - prop.height, 7, prop.height);
      break;
    }
    case 'tomb': {
      shadow(ctx, prop.x, prop.y + 2, 10, 4);
      ctx.fillStyle = '#4d4759';
      roundRect(ctx, prop.x - 8, prop.y - 20, 16, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#5d5669';
      ctx.fillRect(prop.x - 3, prop.y - 16, 6, 2);
      ctx.fillRect(prop.x - 1, prop.y - 18, 2, 8);
      break;
    }
    case 'rubble': {
      ctx.fillStyle = '#3b3448';
      for (let i = 0; i < 4; i += 1) {
        ctx.fillRect(prop.x + (i % 2) * 7 - 6, prop.y - i * 2, prop.size, 3);
      }
      break;
    }
    case 'building': {
      const { x, y, w, h } = prop;
      const roofH = Math.min(46, Math.max(30, h * 0.42));
      // gölge + taş taban
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + 5, y + 10, w, h);
      ctx.fillStyle = '#3a3f3c';
      ctx.fillRect(x + 2, y + h - 14, w - 4, 14);
      // ahşap gövde
      const wallTop = y + roofH - 16;
      const wallH = y + h - 14 - wallTop;
      ctx.fillStyle = prop.wall;
      ctx.fillRect(x, wallTop, w, wallH);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + w - 20, wallTop, 20, wallH);
      // dikey ahşap kirişler
      ctx.fillStyle = 'rgba(34, 22, 16, 0.42)';
      for (let bx = x + 12; bx < x + w - 10; bx += 32) ctx.fillRect(bx, wallTop, 3, wallH);
      // kafes pencereler: sıcak iç ışık
      ctx.fillStyle = 'rgba(255, 208, 130, 0.85)';
      ctx.fillRect(x + 12, wallTop + 14, 24, 16);
      ctx.fillRect(x + w - 36, wallTop + 14, 24, 16);
      ctx.fillStyle = 'rgba(48, 28, 18, 0.6)';
      for (const wx of [x + 12, x + w - 36]) {
        ctx.fillRect(wx, wallTop + 21, 24, 1.6);
        ctx.fillRect(wx + 11, wallTop + 14, 1.4, 16);
      }
      // kapı
      const doorW = 24;
      ctx.fillStyle = '#241d18';
      ctx.fillRect(x + w / 2 - doorW / 2, y + h - 40, doorW, 26);
      ctx.fillStyle = 'rgba(255, 214, 120, 0.6)';
      ctx.fillRect(x + w / 2 - doorW / 2 + 4, y + h - 36, doorW - 8, 3);
      // tezgâh
      if (prop.buildingType === 'stall') {
        ctx.fillStyle = '#e2cba4';
        for (let i = 0; i < 4; i += 1) {
          ctx.fillRect(x + 16 + i * Math.max(24, (w - 32) / 4), wallTop + 38, 16, 8);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(x + 6, y + h - 24, w - 12, 7);
      }
      // kıvrık kiremitli çatı: saçak uçları yukarı kalkar, mahya tek çizgi
      const eave = 14;
      const top = y - 6;
      const bottom = y + roofH - 12;
      ctx.beginPath();
      ctx.moveTo(x - eave - 8, bottom - 6);
      ctx.quadraticCurveTo(x + w * 0.1, top - 2, x + w / 2, top - 4);
      ctx.quadraticCurveTo(x + w * 0.9, top - 2, x + w + eave + 8, bottom - 6);
      ctx.quadraticCurveTo(x + w + eave - 6, bottom + 4, x + w + eave - 14, bottom + 2);
      ctx.quadraticCurveTo(x + w / 2, bottom - 10, x - eave + 14, bottom + 2);
      ctx.quadraticCurveTo(x - eave + 6, bottom + 4, x - eave - 8, bottom - 6);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = prop.roof;
      ctx.fillRect(x - eave - 10, top - 12, w + eave * 2 + 20, bottom - top + 27);
      ctx.strokeStyle = 'rgba(10, 16, 18, 0.32)';
      ctx.lineWidth = 1;
      for (let i = -eave; i < w + eave; i += 12) {
        ctx.beginPath();
        ctx.moveTo(x + i, top - 6);
        ctx.lineTo(x + i + 3, bottom + 6);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(x - eave, top - 4, w + eave * 2, 3);
      ctx.restore();
      // saçak uçlarındaki mahya süsleri
      ctx.fillStyle = 'rgba(216, 176, 108, 0.9)';
      for (const dir of [-1, 1]) {
        const ex = x + w / 2 + dir * (w / 2 + eave + 4);
        ctx.beginPath();
        ctx.moveTo(ex, bottom - 7);
        ctx.lineTo(ex + dir * 5, bottom - 13);
        ctx.lineTo(ex + dir * 2, bottom - 4);
        ctx.closePath();
        ctx.fill();
      }
      // Etiket
      ctx.textAlign = 'center';
      ctx.font = '600 10px "Segoe UI", sans-serif';
      ctx.fillStyle = 'rgba(230, 240, 250, 0.6)';
      ctx.fillText(prop.label, x + w / 2, y - 16);
      break;
    }
    case 'fountain': {
      const { x, y, r } = prop;
      shadow(ctx, x, y + 4, r + 6, r * 0.45);
      ctx.fillStyle = '#43566a';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d3f52';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, r * 0.78, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4f7691';
      ctx.fillRect(x - 4, y - r * 1.15, 8, r * 0.8);
      ctx.beginPath();
      ctx.arc(x, y - r * 1.1, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, r * 0.5, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'anvil': {
      shadow(ctx, prop.x, prop.y + 2, 17, 6);
      ctx.fillStyle = '#3b3126';
      ctx.fillRect(prop.x - 10, prop.y - 10, 20, 10);
      ctx.fillStyle = '#4a5560';
      roundRect(ctx, prop.x - 15, prop.y - 22, 30, 10, 3);
      ctx.fill();
      ctx.fillStyle = '#5d6a76';
      ctx.beginPath();
      ctx.moveTo(prop.x - 18, prop.y - 23);
      ctx.lineTo(prop.x - 8, prop.y - 23);
      ctx.lineTo(prop.x - 12, prop.y - 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a6b47';
      ctx.lineWidth = 2;
      ctx.save();
      ctx.translate(prop.x + 14, prop.y - 12);
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(10, -4, 5, 8);
      ctx.restore();
      break;
    }
    case 'campfire': {
      ctx.fillStyle = '#3d3a36';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(prop.x + Math.cos(a) * 16, prop.y + Math.sin(a) * 9, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      const flicker = Math.sin(time * 9) * 3;
      ctx.fillStyle = 'rgba(251, 146, 60, 0.18)';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, 46 + flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(prop.x - 9, prop.y);
      ctx.quadraticCurveTo(prop.x - 4, prop.y - 22 - flicker, prop.x, prop.y - 12);
      ctx.quadraticCurveTo(prop.x + 5, prop.y - 26 - flicker, prop.x + 9, prop.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(prop.x - 4, prop.y);
      ctx.quadraticCurveTo(prop.x, prop.y - 13 - flicker * 0.6, prop.x + 4, prop.y);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'statue': {
      ctx.fillStyle = '#3a3448';
      ctx.fillRect(prop.x - 28, prop.y - 8, 56, 20);
      ctx.fillStyle = '#4c4560';
      ctx.fillRect(prop.x - 14, prop.y - 46, 28, 40);
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 52, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(192, 132, 252, 0.35)';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 34, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'torch': {
      ctx.fillStyle = '#3b3126';
      ctx.fillRect(prop.x - 2, prop.y - 34, 4, 34);
      const flicker = Math.sin(time * 8 + prop.x) * 2;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 38, 26 + flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 38, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'barrel': {
      shadow(ctx, prop.x, prop.y + 2, 10, 4);
      ctx.fillStyle = '#5a4530';
      roundRect(ctx, prop.x - 9, prop.y - 20, 18, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#7a5e40';
      ctx.fillRect(prop.x - 9, prop.y - 15, 18, 3);
      ctx.fillRect(prop.x - 9, prop.y - 7, 18, 3);
      break;
    }
    case 'crate': {
      shadow(ctx, prop.x, prop.y + 2, 10, 4);
      ctx.fillStyle = '#6b5236';
      ctx.fillRect(prop.x - 10, prop.y - 18, 20, 18);
      ctx.strokeStyle = '#8a6b47';
      ctx.lineWidth = 2;
      ctx.strokeRect(prop.x - 9, prop.y - 17, 18, 16);
      ctx.beginPath();
      ctx.moveTo(prop.x - 8, prop.y - 16);
      ctx.lineTo(prop.x + 8, prop.y - 2);
      ctx.stroke();
      break;
    }
    case 'sign':
    case 'signpost': {
      ctx.fillStyle = '#4b3a2c';
      ctx.fillRect(prop.x - 2, prop.y - 26, 4, 26);
      ctx.fillStyle = '#7a5d42';
      ctx.fillRect(prop.x - 26, prop.y - 40, 52, 16);
      ctx.fillStyle = '#2a2018';
      ctx.textAlign = 'center';
      ctx.font = '700 8px "Segoe UI", sans-serif';
      if (prop.label) ctx.fillText(prop.label, prop.x, prop.y - 29);
      break;
    }
    case 'fence': {
      const { x, y, w, h } = prop;
      const horizontal = w >= h;
      const length = horizontal ? w : h;
      ctx.fillStyle = '#4a3a2b';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#6b5236';
      for (let i = 0; i <= length; i += 26) {
        if (horizontal) ctx.fillRect(x + i, y - 6, 6, h + 10);
        else ctx.fillRect(x - 2, y + i, w + 4, 6);
      }
      break;
    }
    case 'waystone': {
      const s = 18;
      const glow = 0.45 + Math.sin(time * 2.2) * 0.2;
      ctx.fillStyle = `rgba(125, 211, 252, ${glow * 0.22})`;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 22, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f4d5c';
      ctx.beginPath();
      ctx.moveTo(prop.x - s, prop.y);
      ctx.lineTo(prop.x - s * 0.6, prop.y - 52);
      ctx.lineTo(prop.x + s * 0.6, prop.y - 52);
      ctx.lineTo(prop.x + s, prop.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = prop.active ? '#7dd3fc' : 'rgba(148, 163, 184, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(prop.x, prop.y - 44);
      ctx.lineTo(prop.x + 5, prop.y - 32);
      ctx.lineTo(prop.x, prop.y - 20);
      ctx.lineTo(prop.x - 5, prop.y - 32);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'cliff': {
      ctx.fillStyle = prop.tint || '#20262e';
      ctx.beginPath();
      ctx.moveTo(prop.x - prop.size, prop.y);
      ctx.lineTo(prop.x - prop.size * 0.6, prop.y - prop.size * 1.5);
      ctx.lineTo(prop.x + prop.size * 0.2, prop.y - prop.size * 1.9);
      ctx.lineTo(prop.x + prop.size, prop.y - prop.size * 0.7);
      ctx.lineTo(prop.x + prop.size * 0.8, prop.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(prop.x - prop.size * 0.5, prop.y - prop.size * 1.4, prop.size * 0.7, 3);
      break;
    }
    case 'crystal': {
      const s = prop.size || 14;
      const glow = 0.5 + Math.sin(time * 1.6 + prop.x * 0.02) * 0.18;
      shadow(ctx, prop.x, prop.y + 1, s * 0.8, s * 0.3, 0.22);
      ctx.fillStyle = `rgba(125, 211, 252, ${glow * 0.25})`;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - s, s * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = prop.tint || '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(prop.x, prop.y - s * 2.4);
      ctx.lineTo(prop.x + s * 0.5, prop.y - s * 0.6);
      ctx.lineTo(prop.x, prop.y);
      ctx.lineTo(prop.x - s * 0.5, prop.y - s * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(prop.x, prop.y - s * 2.1);
      ctx.lineTo(prop.x + s * 0.18, prop.y - s * 1.1);
      ctx.lineTo(prop.x, prop.y - s * 0.8);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'iceSpike': {
      const s = prop.size || 10;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.75)';
      for (let i = 0; i < 3; i += 1) {
        const ox = (i - 1) * s * 0.6;
        ctx.beginPath();
        ctx.moveTo(prop.x + ox, prop.y - s * (1.4 + (i === 1 ? 0.7 : 0)));
        ctx.lineTo(prop.x + ox + s * 0.3, prop.y);
        ctx.lineTo(prop.x + ox - s * 0.3, prop.y);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'bonePile': {
      const tint = prop.tint || '#cbbfa6';
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const ox = (i - 1.5) * 5;
        ctx.beginPath();
        ctx.moveTo(prop.x + ox - 5, prop.y - 2 - i * 2);
        ctx.lineTo(prop.x + ox + 5, prop.y - 4 - i * 2);
        ctx.stroke();
      }
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(prop.x + 6, prop.y - 12, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
      ctx.fillRect(prop.x + 4, prop.y - 13, 1.6, 1.6);
      ctx.fillRect(prop.x + 7, prop.y - 13, 1.6, 1.6);
      break;
    }
    case 'lavaCrack': {
      const s = prop.size || 24;
      const pulse = 0.55 + Math.sin(time * 2.4 + prop.x * 0.03) * 0.25;
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(prop.x - s, prop.y);
      ctx.lineTo(prop.x - s * 0.3, prop.y - s * 0.35);
      ctx.lineTo(prop.x + s * 0.25, prop.y + s * 0.1);
      ctx.lineTo(prop.x + s, prop.y - s * 0.5);
      ctx.stroke();
      ctx.strokeStyle = `rgba(254, 215, 170, ${pulse * 0.6})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      break;
    }
    case 'brazier': {
      const color = prop.color || '#fb923c';
      shadow(ctx, prop.x, prop.y + 1, 11, 5);
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(prop.x - 3, prop.y - 20, 6, 20);
      ctx.fillStyle = '#52525b';
      ctx.beginPath();
      ctx.ellipse(prop.x, prop.y - 22, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      const flicker = 0.75 + Math.sin(time * 7 + prop.x) * 0.25;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85 * flicker;
      ctx.beginPath();
      ctx.ellipse(prop.x, prop.y - 28, 6, 9 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 26, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'runeStone': {
      const tint = prop.tint || '#c084fc';
      shadow(ctx, prop.x, prop.y + 1, 12, 5);
      ctx.fillStyle = '#3b3548';
      ctx.beginPath();
      ctx.moveTo(prop.x - 10, prop.y);
      ctx.lineTo(prop.x - 6, prop.y - 34);
      ctx.lineTo(prop.x + 6, prop.y - 36);
      ctx.lineTo(prop.x + 10, prop.y);
      ctx.closePath();
      ctx.fill();
      const glow = 0.55 + Math.sin(time * 2 + prop.x * 0.05) * 0.3;
      ctx.strokeStyle = tint;
      ctx.globalAlpha = glow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 20, 5, 0, Math.PI * 1.5);
      ctx.moveTo(prop.x - 3, prop.y - 12);
      ctx.lineTo(prop.x + 3, prop.y - 12);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    case 'landmark': {
      const { x, y } = prop;
      const color = prop.color || '#7dd3fc';
      const pulse = 0.55 + Math.sin(time * 2.2 + x * 0.02) * 0.25;
      // Keşif noktası ışığı: uzaktan merak uyandırır.
      ctx.save();
      ctx.globalAlpha = 0.14 + pulse * 0.12;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y - 14, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (prop.landmark === 'camp') {
        shadow(ctx, x, y + 2, 22, 8);
        ctx.fillStyle = '#4a3c2a';
        ctx.beginPath();
        ctx.moveTo(x - 20, y);
        ctx.lineTo(x, y - 26);
        ctx.lineTo(x + 20, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6b563a';
        ctx.beginPath();
        ctx.moveTo(x, y - 26);
        ctx.lineTo(x + 20, y);
        ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(x - 3, y - 3, 6, 3);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(x + 26, y - 3, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.landmark === 'cave') {
        shadow(ctx, x, y + 3, 26, 9);
        ctx.fillStyle = '#3d4650';
        ctx.beginPath();
        ctx.moveTo(x - 28, y);
        ctx.quadraticCurveTo(x - 20, y - 34, x, y - 36);
        ctx.quadraticCurveTo(x + 20, y - 34, x + 28, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0b1117';
        ctx.beginPath();
        ctx.arc(x, y - 3, 14, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 14, y - 3, 28, 4);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.45 + pulse * 0.3;
        ctx.beginPath();
        ctx.arc(x, y - 16, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (prop.landmark === 'altar' || prop.landmark === 'shrine') {
        shadow(ctx, x, y + 2, 24, 8);
        ctx.fillStyle = '#4b4750';
        ctx.fillRect(x - 20, y - 10, 40, 10);
        ctx.fillStyle = '#5d5863';
        ctx.fillRect(x - 16, y - 16, 32, 7);
        if (prop.landmark === 'shrine') {
          ctx.fillStyle = '#45414b';
          ctx.fillRect(x - 24, y - 34, 8, 28);
          ctx.fillRect(x + 16, y - 34, 8, 28);
          ctx.fillRect(x - 4, y - 44, 8, 30);
        }
        ctx.globalAlpha = 0.5 + pulse * 0.4;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y - 22, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (prop.landmark === 'journal') {
        shadow(ctx, x, y + 2, 12, 5);
        ctx.fillStyle = '#4b3828';
        ctx.fillRect(x - 2, y - 22, 4, 22);
        ctx.fillStyle = '#6b563a';
        ctx.beginPath();
        ctx.moveTo(x - 12, y - 24);
        ctx.lineTo(x + 12, y - 24);
        ctx.lineTo(x + 9, y - 16);
        ctx.lineTo(x - 9, y - 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e8dcc2';
        ctx.fillRect(x - 8, y - 23, 16, 5);
      } else if (prop.landmark === 'vault') {
        shadow(ctx, x, y + 2, 20, 8);
        ctx.fillStyle = '#4d4759';
        roundRect(ctx, x - 20, y - 24, 40, 26, 6);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.55 + pulse * 0.3;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y - 13, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        // Rune / dikilitaş
        shadow(ctx, x, y + 2, 12, 5);
        ctx.fillStyle = '#3b454e';
        ctx.beginPath();
        ctx.moveTo(x - 9, y);
        ctx.lineTo(x - 5, y - 38);
        ctx.lineTo(x + 5, y - 40);
        ctx.lineTo(x + 9, y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.5 + pulse * 0.4;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y - 31);
        ctx.lineTo(x - 3, y - 21);
        ctx.lineTo(x + 3, y - 16);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // İsim tabelası
      ctx.font = '600 9px "Segoe UI", sans-serif';
      const label = prop.label || prop.name || 'Keşif Noktası';
      const width = Math.min(180, ctx.measureText(label).width + 14);
      ctx.fillStyle = 'rgba(7, 14, 20, 0.8)';
      ctx.beginPath();
      ctx.roundRect(x - width / 2, y - 62, width, 15, 4);
      ctx.fill();
      ctx.strokeStyle = `${color}88`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y - 54.5);
      ctx.restore();
      break;
    }
    case 'trailMarker': {
      // Yolun sonundaki işaret: tema renginde taş, sallanan şerit ve direk.
      const { x, y } = prop;
      const color = prop.color || '#fbbf24';
      const pulse = 0.55 + 0.45 * Math.sin(time * 2.2 + x * 0.01);
      shadow(ctx, x, y + 2, 13, 5);
      ctx.fillStyle = '#4a3826';
      ctx.fillRect(x - 2.6, y - 34, 5.2, 34);
      ctx.fillStyle = '#6b5433';
      ctx.fillRect(x - 2.6, y - 34, 1.8, 34);
      ctx.strokeStyle = '#4a3826';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 2, y - 25);
      ctx.lineTo(x - 13, y - 31);
      ctx.moveTo(x + 2, y - 21);
      ctx.lineTo(x + 13, y - 27);
      ctx.stroke();
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 10 * pulse;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - 45);
      ctx.lineTo(x + 5.4, y - 38);
      ctx.lineTo(x, y - 31);
      ctx.lineTo(x - 5.4, y - 38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = `${color}aa`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y - 29);
      ctx.quadraticCurveTo(x + 9 + Math.sin(time * 3 + x) * 2.4, y - 24, x + 7, y - 15);
      ctx.stroke();
      ctx.fillStyle = color;
      if (prop.theme === 'gold') {
        ctx.beginPath();
        ctx.arc(x, y - 38, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.theme === 'trash') {
        ctx.strokeStyle = '#e8eef7';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - 3, y - 41);
        ctx.lineTo(x + 3, y - 35);
        ctx.moveTo(x - 3, y - 35);
        ctx.lineTo(x + 3, y - 41);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x, y - 41);
        ctx.lineTo(x + 2.6, y - 38);
        ctx.lineTo(x, y - 35);
        ctx.lineTo(x - 2.6, y - 38);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'blossomTree': {
      const { x, y, size } = prop;
      const palette = prop.palette || ['#4a2b34', '#7d4a5c', '#c98ba0', '#f2d3dc'];
      const sway = Math.sin(time * 0.8 + x * 0.01) * 1.8;
      shadow(ctx, x, y + 2, size * 0.72, size * 0.26);
      ctx.strokeStyle = palette[0];
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2.8, size * 0.17);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 2, y - size * 0.5, x + sway * 0.35, y - size * 0.95);
      ctx.moveTo(x + 1, y - size * 0.58);
      ctx.quadraticCurveTo(x - size * 0.4, y - size * 0.78, x - size * 0.74 + sway, y - size * 1.06);
      ctx.moveTo(x + 1, y - size * 0.7);
      ctx.quadraticCurveTo(x + size * 0.4, y - size * 0.92, x + size * 0.7 + sway, y - size * 1.1);
      ctx.moveTo(x + 1, y - size * 0.88);
      ctx.quadraticCurveTo(x - size * 0.16, y - size * 1.2, x - size * 0.1 + sway, y - size * 1.34);
      ctx.stroke();
      // Katmanlı taç: alçak sarkan kümeler + tepe + ışık alan üst yüz.
      const blobs = [
        [-0.76, -1.0, 0.3], [-0.44, -1.26, 0.34], [-0.08, -1.1, 0.36],
        [0.26, -1.3, 0.32], [0.62, -1.06, 0.3], [0.86, -1.16, 0.22],
        [0.04, -1.44, 0.28], [-0.52, -0.84, 0.24], [0.5, -0.86, 0.24],
      ];
      // Taç altı gölgesi: kümeler tek bir şemsiye gibi görünmesin.
      ctx.fillStyle = palette[0];
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.5, y - size * 0.82, size * 0.82, size * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      for (const [bx, by, br] of blobs) {
        ctx.fillStyle = palette[1];
        ctx.beginPath();
        ctx.arc(x + bx * size + sway * 0.6, y + by * size, br * size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.9;
      for (const [bx, by, br] of blobs) {
        ctx.fillStyle = palette[2];
        ctx.beginPath();
        ctx.arc(
          x + bx * size + sway * 0.6 - br * size * 0.2,
          y + by * size - br * size * 0.26,
          br * size * 0.58,
          0, Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = palette[3];
      for (const [bx, by, br] of blobs) {
        ctx.beginPath();
        ctx.arc(
          x + bx * size + sway * 0.6 - br * size * 0.32,
          y + by * size - br * size * 0.42,
          br * size * 0.28,
          0, Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // dökülen taç yaprakları
      ctx.fillStyle = palette[3];
      for (let i = 0; i < 9; i += 1) {
        const px = x + Math.sin(i * 2.1 + x * 0.3) * size * 0.95;
        const py = y + Math.cos(i * 1.7 + y * 0.2) * size * 0.18;
        ctx.fillRect(px, py, 2, 1.4);
      }
      break;
    }
    case 'bamboo': {
      const { x, y } = prop;
      const palette = prop.palette || ['#43663f', '#6d9558', '#a4c47d'];
      const height = prop.size || 54;
      shadow(ctx, x, y + 1, 15, 5, 0.22);
      const stalks = [[-7, 0.86], [0.5, 1.06], [7.5, 0.8]];
      for (let i = 0; i < stalks.length; i += 1) {
        const [ox, scale] = stalks[i];
        const sway = Math.sin(time * 1.1 + x * 0.02 + i * 1.7) * 2.4;
        const h = height * scale;
        ctx.save();
        ctx.translate(x + ox, y);
        ctx.rotate(sway * 0.004);
        ctx.fillStyle = palette[i % palette.length];
        ctx.fillRect(-1.6, -h, 3.2, h);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(-1.6, -h, 1, h);
        ctx.fillStyle = 'rgba(20, 32, 20, 0.4)';
        for (let n = 14; n < h; n += 17) ctx.fillRect(-1.8, -h + n, 3.6, 1.4);
        ctx.fillStyle = palette[2];
        for (let l = 0; l < 4; l += 1) {
          const ly = -h + 5 + l * 4;
          const dir = l % 2 === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.ellipse(dir * (5 + l), ly, 7, 1.7, dir * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      break;
    }
    case 'stoneLantern': {
      const { x, y } = prop;
      const pulse = 0.7 + Math.sin(time * 2.4 + x * 0.05) * 0.2;
      shadow(ctx, x, y + 2, 12, 5);
      ctx.fillStyle = '#4c5150';
      ctx.fillRect(x - 9, y - 7, 18, 7);
      ctx.fillStyle = '#5b605e';
      ctx.fillRect(x - 3.5, y - 26, 7, 20);
      ctx.fillStyle = '#666c69';
      ctx.fillRect(x - 8, y - 30, 16, 5);
      // ışık odası
      ctx.fillStyle = '#3f4442';
      ctx.fillRect(x - 10, y - 40, 20, 11);
      ctx.fillStyle = `rgba(255, 196, 112, ${0.55 + pulse * 0.35})`;
      ctx.fillRect(x - 6.5, y - 38, 13, 7);
      ctx.fillStyle = 'rgba(255, 236, 189, 0.9)';
      ctx.fillRect(x - 4, y - 37, 8, 5);
      // kıvrık taş külah
      ctx.fillStyle = '#4a4f4d';
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 41);
      ctx.quadraticCurveTo(x - 6, y - 48, x, y - 48);
      ctx.quadraticCurveTo(x + 6, y - 48, x + 16, y - 41);
      ctx.quadraticCurveTo(x + 8, y - 39, x, y - 39);
      ctx.quadraticCurveTo(x - 8, y - 39, x - 16, y - 41);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5e6461';
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 44);
      ctx.quadraticCurveTo(x, y - 51, x + 14, y - 44);
      ctx.lineTo(x + 8, y - 41);
      ctx.quadraticCurveTo(x, y - 47, x - 8, y - 41);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7b827e';
      ctx.fillRect(x - 1.4, y - 55, 2.8, 6);
      ctx.beginPath();
      ctx.arc(x, y - 56, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // sıcak ışık havuzu
      const glow = ctx.createRadialGradient(x, y - 36, 0, x, y - 36, 46);
      glow.addColorStop(0, `rgba(255, 196, 120, ${0.16 * pulse})`);
      glow.addColorStop(1, 'rgba(255, 196, 120, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - 36, 46, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'gatehouse': {
      const { x, y } = prop;
      const span = prop.w || 170;
      const color = prop.color || '#6d3b30';
      const roof = prop.roof || '#2f4147';
      const half = span / 2;
      shadow(ctx, x, y + 3, half + 16, 10, 0.24);
      // taş tabanlar
      ctx.fillStyle = '#464b4a';
      ctx.fillRect(x - half - 11, y - 8, 22, 8);
      ctx.fillRect(x + half - 11, y - 8, 22, 8);
      // ahşap direkler
      ctx.fillStyle = color;
      ctx.fillRect(x - half - 5, y - 74, 10, 68);
      ctx.fillRect(x + half - 5, y - 74, 10, 68);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x - half - 5, y - 74, 3, 68);
      ctx.fillRect(x + half - 5, y - 74, 3, 68);
      // kiriş ve payandalar
      ctx.fillStyle = '#4d2a24';
      ctx.fillRect(x - half - 12, y - 76, span + 24, 9);
      ctx.fillStyle = color;
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(x + dir * (half - 6), y - 68);
        ctx.rotate(dir * 0.32);
        ctx.fillRect(0, 0, 26, 5);
        ctx.restore();
      }
      // kiremitli, kıvrık saçak: kalın mahya, yukarı kalkan uçlar
      ctx.fillStyle = '#1d2a30';
      ctx.beginPath();
      ctx.moveTo(x - half - 30, y - 78);
      ctx.quadraticCurveTo(x - half * 0.45, y - 106, x, y - 108);
      ctx.quadraticCurveTo(x + half * 0.45, y - 106, x + half + 30, y - 78);
      ctx.lineTo(x + half + 18, y - 64);
      ctx.quadraticCurveTo(x, y - 88, x - half - 18, y - 64);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(x - half - 28, y - 80);
      ctx.quadraticCurveTo(x - half * 0.45, y - 104, x, y - 106);
      ctx.quadraticCurveTo(x + half * 0.45, y - 104, x + half + 28, y - 80);
      ctx.lineTo(x + half + 16, y - 70);
      ctx.quadraticCurveTo(x, y - 90, x - half - 16, y - 70);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 20, 24, 0.35)';
      ctx.lineWidth = 1;
      for (let i = -half + 6; i <= half - 6; i += 11) {
        ctx.beginPath();
        ctx.moveTo(x + i * 0.9, y - 103 + Math.abs(i) * 0.06);
        ctx.lineTo(x + i, y - 72);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(x - half * 0.45, y - 100, half * 0.9, 2);
      // saçak uç süsleri
      ctx.fillStyle = '#b98a4e';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + dir * (half + 26), y - 79);
        ctx.lineTo(x + dir * (half + 36), y - 90);
        ctx.lineTo(x + dir * (half + 30), y - 74);
        ctx.closePath();
        ctx.fill();
      }
      // kapı tabelası
      if (prop.label) {
        ctx.textAlign = 'center';
        ctx.font = '700 8px "Segoe UI", sans-serif';
        const width = ctx.measureText(prop.label).width + 14;
        ctx.fillStyle = 'rgba(28, 20, 16, 0.88)';
        ctx.beginPath();
        ctx.roundRect(x - width / 2, y - 66, width, 13, 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 168, 96, 0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#f0d9a7';
        ctx.fillText(prop.label, x, y - 56.5);
      }
      break;
    }
    case 'pagoda': {
      const { x, y } = prop;
      const base = prop.w || 150;
      const tint = prop.tint || '#5c3a2e';
      const roof = prop.roof || '#2c3f45';
      shadow(ctx, x, y + 4, base * 0.62, 14, 0.26);
      ctx.fillStyle = '#474b48';
      ctx.fillRect(x - base * 0.55, y - 14, base * 1.1, 14);
      ctx.fillStyle = '#555a56';
      ctx.fillRect(x - base * 0.5, y - 20, base, 7);
      let levelY = y - 20;
      for (let level = 0; level < 3; level += 1) {
        const w = base * (1 - level * 0.2);
        const h = 30 - level * 4;
        ctx.fillStyle = tint;
        ctx.fillRect(x - w * 0.32, levelY - h, w * 0.64, h);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x + w * 0.16, levelY - h, w * 0.16, h);
        ctx.fillStyle = 'rgba(255, 206, 128, 0.85)';
        ctx.fillRect(x - w * 0.1, levelY - h + 7, w * 0.2, h - 12);
        ctx.fillStyle = 'rgba(30, 20, 16, 0.55)';
        ctx.fillRect(x - 1, levelY - h + 7, 2, h - 12);
        ctx.fillRect(x - w * 0.1, levelY - h + 13, w * 0.2, 1.6);
        // kıvrık saçak
        ctx.fillStyle = roof;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.62, levelY - h + 7);
        ctx.quadraticCurveTo(x - w * 0.3, levelY - h - 11, x, levelY - h - 11);
        ctx.quadraticCurveTo(x + w * 0.3, levelY - h - 11, x + w * 0.62, levelY - h + 7);
        ctx.lineTo(x + w * 0.5, levelY - h + 1);
        ctx.quadraticCurveTo(x, levelY - h - 4, x - w * 0.5, levelY - h + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(x - w * 0.35, levelY - h - 6, w * 0.7, 1.6);
        // saçak uçları: kule silueti uzaktan da doğu fantezisi gibi okunur
        ctx.fillStyle = roof;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x + dir * w * 0.6, levelY - h + 7);
          ctx.lineTo(x + dir * w * 0.7, levelY - h - 3);
          ctx.lineTo(x + dir * w * 0.64, levelY - h + 10);
          ctx.closePath();
          ctx.fill();
        }
        levelY -= h + 8;
      }
      // tepe süsü
      ctx.fillStyle = '#c79a52';
      ctx.fillRect(x - 2, levelY - 20, 4, 20);
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x, levelY - 26 + i * 5);
        ctx.lineTo(x + 4, levelY - 22 + i * 5);
        ctx.lineTo(x, levelY - 18 + i * 5);
        ctx.lineTo(x - 4, levelY - 22 + i * 5);
        ctx.closePath();
        ctx.fill();
      }
      if (prop.label) {
        ctx.textAlign = 'center';
        ctx.font = '600 9px "Segoe UI", sans-serif';
        const width = Math.min(190, ctx.measureText(prop.label).width + 14);
        ctx.fillStyle = 'rgba(12, 16, 22, 0.78)';
        ctx.beginPath();
        ctx.roundRect(x - width / 2, levelY - 42, width, 14, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(199, 154, 82, 0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#f0d9a7';
        ctx.textBaseline = 'middle';
        ctx.fillText(prop.label, x, levelY - 34.5);
        ctx.textBaseline = 'alphabetic';
      }
      break;
    }
    case 'lairMouth': {
      // Gizli in ağzı: büyük bir işaret değil, kayaların arasında fark edilen
      // karanlık bir oyuk. Yaklaşınca etkileşim ipucu çıkar.
      const { x, y } = prop;
      const theme = prop.theme || {};
      const accent = prop.color || theme.accent || '#c8b48a';
      const pulse = 0.55 + Math.sin(time * 1.6 + x * 0.03) * 0.2;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1.22, 1.22);
      ctx.translate(-x, -y);
      shadow(ctx, x, y + 2, 54, 16, 0.34);
      ctx.fillStyle = '#2e2a22';
      ctx.beginPath();
      ctx.ellipse(x, y - 4, 54, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38332a';
      ctx.beginPath();
      ctx.ellipse(x, y - 12, 43, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      // kaya kemeri
      ctx.fillStyle = theme.rock || '#4a4b42';
      ctx.beginPath();
      ctx.moveTo(x - 35, y - 3);
      ctx.quadraticCurveTo(x - 31, y - 46, x, y - 50);
      ctx.quadraticCurveTo(x + 31, y - 46, x + 35, y - 3);
      ctx.lineTo(x + 22, y - 1);
      ctx.quadraticCurveTo(x + 20, y - 34, x, y - 38);
      ctx.quadraticCurveTo(x - 20, y - 34, x - 22, y - 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(12, 12, 10, 0.35)';
      ctx.lineWidth = 1;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + side * 27, y - 38);
        ctx.lineTo(x + side * 31, y - 22);
        ctx.stroke();
      }
      // ağız
      ctx.fillStyle = '#06080a';
      ctx.beginPath();
      ctx.ellipse(x, y - 16, 21, 20, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 21, y - 17, 42, 13);
      // içeriden sızan zayıf ışık
      const glow = ctx.createRadialGradient(x, y - 18, 2, x, y - 18, 40);
      glow.addColorStop(0, withAlpha(accent, 0.28 * pulse));
      glow.addColorStop(0.55, withAlpha(accent, 0.08 * pulse));
      glow.addColorStop(1, withAlpha(accent, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - 18, 40, 0, Math.PI * 2);
      ctx.fill();
      // kemik ve kuru dal izleri
      ctx.strokeStyle = '#b9ae94';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 24, y - 2);
      ctx.lineTo(x + 36, y - 8);
      ctx.moveTo(x + 28, y - 7);
      ctx.lineTo(x + 34, y - 1);
      ctx.stroke();
      ctx.fillStyle = '#8f8672';
      ctx.beginPath();
      ctx.arc(x - 30, y - 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1a16';
      ctx.fillRect(x - 32, y - 6, 1.6, 1.6);
      // nadir in: eşikte parlayan rün
      if (prop.rare) {
        ctx.strokeStyle = withAlpha(accent, 0.45 + pulse * 0.4);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y - 3, 12, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 3; i += 1) {
          const a = time * 0.8 + (i / 3) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * 12, y - 3 + Math.sin(a) * 5, 1.4, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
        }
      }
      ctx.restore();
      break;
    }
    case 'banner': {
      const { x, y } = prop;
      const color = prop.color || '#b23a48';
      const height = prop.height || 66;
      const wave = Math.sin(time * 1.8 + x * 0.04) * 3;
      shadow(ctx, x, y + 2, 9, 4);
      ctx.fillStyle = '#4a3524';
      ctx.fillRect(x - 2, y - height, 4, height);
      ctx.fillStyle = '#6b4e33';
      ctx.beginPath();
      ctx.moveTo(x, y - height - 6);
      ctx.lineTo(x + 3.4, y - height - 1);
      ctx.lineTo(x, y - height);
      ctx.lineTo(x - 3.4, y - height - 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + 2, y - height + 6);
      ctx.quadraticCurveTo(x + 16 + wave, y - height + 22, x + 13 + wave, y - height + 46);
      ctx.lineTo(x + 11 + wave, y - height + 54);
      ctx.lineTo(x + 2, y - height + 50);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 244, 214, 0.75)';
      ctx.fillRect(x + 7 + wave * 0.4, y - height + 20, 3, 18);
      break;
    }
    default:
      break;
  }
}

// ---------- Varlıklar ----------
/** NPC'lerin ortak gövdesi: bacak, tunik, kol, boyun ve yüz katmanları. */
function drawNpcFigure(ctx, npc, time, accent) {
  const { x, y } = npc;
  const role = npc.role || 'market';
  // NPC durur: iskelet bob = 0 pişer, nefes tek kaydırma olarak uygulanır.
  const breathe = Math.sin(time * 1.8 + x * 0.01) * 0.8;
  const bob = 0;
  const craft = role === 'forge' || role === 'weapon' || role === 'armor';
  const elder = role === 'journal';
  const tunic = role === 'market' ? accent
    : role === 'potion' ? '#3f6b74'
      : role === 'junk' ? '#5c5142'
        : role === 'journal' ? '#3f4c63'
          : '#6b4a2f';
  const hairColor = elder ? '#e2e8f0' : craft ? '#3b2a1d' : '#4a3a2a';
  const skin = '#efc7a0';

  shadow(ctx, x, y + 2, 15, 6);
  const aura = ctx.createRadialGradient(x, y - 22, 2, x, y - 22, 30);
  aura.addColorStop(0, withAlpha(accent, 0.12));
  aura.addColorStop(1, withAlpha(accent, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y - 22, 30, 0, Math.PI * 2);
  ctx.fill();

  const npcOpts = {
    x,
    y,
    facing: 1,
    bob,
    view: 'front',
    build: craft ? 'stout' : elder ? 'slim' : 'hero',
    skin,
    skinShade: '#c9956d',
    shirt: tunic,
    pants: '#2c3543',
    boots: '#1c2531',
    hair: hairColor,
    hairStyle: elder ? 'long' : role === 'market' ? 'bun' : 'short',
    skirt: role === 'journal' ? '#3f4c63' : null,
    skirtTrim: role === 'journal' ? withAlpha(accent, 0.75) : null,
    beard: craft,
    eye: '#2a2f3a',
    // NPC görünümü role/palete bağlı; tezgâh prop'ları sağa taşar.
    spriteKey: [role, tunic, accent, hairColor, craft ? 'craft' : '-', elder ? 'elder' : '-'],
    boxPad: { right: 14 },
    body(c, r) {
      // Önlük: zanaatkârların göğsünden dizlerine inen deri önlük.
      if (craft) {
        const g = c.createLinearGradient(x - 6, y - 34, x + 6, y - 12);
        g.addColorStop(0, '#6d5033');
        g.addColorStop(1, '#3d2b1b');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x - 5.2, y - 33 + bob);
        c.lineTo(x + 5.2, y - 33 + bob);
        c.lineTo(x + 4.4, y - 12 + bob);
        c.lineTo(x - 4.6, y - 12 + bob);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(10, 8, 6, 0.45)';
        c.lineWidth = 0.8;
        c.stroke();
        c.strokeStyle = 'rgba(255, 214, 150, 0.24)';
        c.beginPath();
        c.moveTo(x - 3.4, y - 32 + bob);
        c.lineTo(x - 3, y - 14 + bob);
        c.stroke();
        c.fillStyle = '#2f2114';
        c.fillRect(x - 5.2, y - 24.4 + bob, 10.4, 1.4);
      }
      // Kemer ve toka.
      c.fillStyle = '#5b4630';
      c.fillRect(x - 7.4, y - 22.4 + bob, 14.8, 2.4);
      c.fillStyle = '#c9a26a';
      c.fillRect(x + 2.4, y - 22.8 + bob, 1.8, 3.2);
      // Tunik eteği: gövde altında kumaş bitişi.
      c.strokeStyle = withAlpha(accent, 0.5);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x - 5.2, y - 27 + bob);
      c.quadraticCurveTo(x, y - 25 + bob, x + 5.2, y - 27 + bob);
      c.stroke();
    },
    over(c, r) {
      if (role === 'forge') {
        // Örs, çekiç ve kor.
        c.fillStyle = '#4b5563';
        c.beginPath();
        c.moveTo(x + 14, y - 6);
        c.lineTo(x + 27, y - 6);
        c.lineTo(x + 24.6, y - 1.4);
        c.lineTo(x + 16.4, y - 1.4);
        c.closePath();
        c.fill();
        c.fillStyle = '#6b7280';
        c.fillRect(x + 16.6, y - 9.6, 8, 3.6);
        c.fillStyle = 'rgba(255, 255, 255, 0.22)';
        c.fillRect(x + 15.6, y - 9.4, 7.4, 0.9);
        c.fillStyle = 'rgba(251, 146, 60, 0.85)';
        c.beginPath();
        c.arc(x + 21, y - 4.4, 1.6, 0, Math.PI * 2);
        c.fill();
        // Çekiç elde.
        c.strokeStyle = '#8a6b47';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(r.hand.x, r.hand.y);
        c.lineTo(r.hand.x + 1.4, r.hand.y - 8);
        c.stroke();
        c.fillStyle = '#9ca3af';
        c.fillRect(r.hand.x + 0.2, r.hand.y - 12, 4.4, 4.2);
        c.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        c.lineWidth = 0.8;
        c.strokeRect(r.hand.x + 0.2, r.hand.y - 12, 4.4, 4.2);
      } else if (role === 'weapon') {
        // Kılıç tezgâhı.
        c.fillStyle = '#4a3a2b';
        c.fillRect(x + 15, y - 4, 3.4, 4);
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(x + 16.8, y - 4);
        c.lineTo(x + 18.4, y - 27);
        c.stroke();
        c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(x + 16.2, y - 5);
        c.lineTo(x + 17.8, y - 26);
        c.stroke();
        c.strokeStyle = '#b45309';
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(x + 13.6, y - 11.6);
        c.lineTo(x + 20.6, y - 13);
        c.stroke();
        // İkinci kılıç: tezgâhın arkasında.
        c.strokeStyle = '#94a3b8';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x + 23, y - 4);
        c.lineTo(x + 24.6, y - 22);
        c.stroke();
        c.strokeStyle = '#b45309';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + 21.4, y - 9.4);
        c.lineTo(x + 26.4, y - 10.6);
        c.stroke();
      } else if (role === 'armor') {
        // Kalkan: dışbükey, perçinli.
        const sx = x + 19;
        const sy = y - 17;
        const g = c.createLinearGradient(sx - 6, sy - 9, sx + 6, sy + 9);
        g.addColorStop(0, '#a8b5c4');
        g.addColorStop(0.55, '#7c8b9c');
        g.addColorStop(1, '#4b5866');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(sx - 6.4, sy - 9);
        c.lineTo(sx + 6.4, sy - 9);
        c.quadraticCurveTo(sx + 7.2, sy + 2, sx, sy + 9);
        c.quadraticCurveTo(sx - 7.2, sy + 2, sx - 6.4, sy - 9);
        c.closePath();
        c.fill();
        c.strokeStyle = withAlpha(accent, 0.9);
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(sx, sy - 6.4);
        c.lineTo(sx, sy + 5.6);
        c.moveTo(sx - 4.2, sy - 1);
        c.lineTo(sx + 4.2, sy - 1);
        c.stroke();
        c.fillStyle = '#e2e8f0';
        for (const [ox, oy] of [[-4.4, -7], [4.4, -7], [0, 6.6]]) {
          c.beginPath();
          c.arc(sx + ox, sy + oy, 0.9, 0, Math.PI * 2);
          c.fill();
        }
      } else if (role === 'market') {
        // Sandık ve tezgâhtaki meyveler.
        c.fillStyle = '#7c5a37';
        c.fillRect(x + 13, y - 13, 13, 11);
        c.fillStyle = '#9a7448';
        c.fillRect(x + 13, y - 13, 13, 2.4);
        c.strokeStyle = '#5b4126';
        c.lineWidth = 1;
        c.strokeRect(x + 13, y - 13, 13, 11);
        c.strokeStyle = '#4a3520';
        c.beginPath();
        c.moveTo(x + 13, y - 8.4);
        c.lineTo(x + 26, y - 8.4);
        c.stroke();
        c.fillStyle = '#f97316';
        for (const [ox, oy, r] of [[16.4, -14.4, 2.3], [20, -15, 2.1], [23.4, -14.2, 1.9]]) {
          c.beginPath();
          c.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = 'rgba(255, 255, 255, 0.4)';
        c.beginPath();
        c.arc(x + 15.8, y - 15.2, 0.7, 0, Math.PI * 2);
        c.fill();
      } else if (role === 'potion') {
        // Elde iksir şişesi, kemerde küçük bir kese.
        const hx = r.hand.x;
        const hy = r.hand.y;
        c.fillStyle = '#7dd3fc';
        c.beginPath();
        c.arc(hx + 1.2, hy - 4, 2.6, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(255, 255, 255, 0.55)';
        c.beginPath();
        c.arc(hx + 0.4, hy - 4.8, 0.8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#334155';
        c.fillRect(hx + 0.6, hy - 8, 1.4, 2.2);
      } else if (role === 'junk') {
        // Çuval ve içinden taşan parçalar.
        c.fillStyle = '#8a6b47';
        c.beginPath();
        c.ellipse(x + 20, y - 5.4, 7.4, 6.2, 0.1, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#a5845c';
        c.beginPath();
        c.ellipse(x + 18.4, y - 7.6, 4, 3, -0.2, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#5b4126';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x + 14.6, y - 9.6);
        c.lineTo(x + 19.6, y - 12.6);
        c.lineTo(x + 24.6, y - 9.4);
        c.stroke();
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(x + 15.6, y - 11);
        c.lineTo(x + 18.4, y - 14.6);
        c.stroke();
      } else if (role === 'journal') {
        // Kitap ve asa.
        c.fillStyle = '#e2e8f0';
        c.beginPath();
        c.moveTo(r.hand.x - 1.6, r.hand.y - 6.4);
        c.lineTo(r.hand.x + 3.8, r.hand.y - 5.2);
        c.lineTo(r.hand.x + 3.2, r.hand.y + 0.8);
        c.lineTo(r.hand.x - 2.2, r.hand.y - 0.4);
        c.closePath();
        c.fill();
        c.strokeStyle = '#7dd3fc';
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(r.hand.x + 1, r.hand.y - 6);
        c.lineTo(r.hand.x + 0.6, r.hand.y);
        c.stroke();
        c.strokeStyle = '#6b5236';
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(x - 15, y);
        c.lineTo(x - 15.6, y - 44);
        c.stroke();
        c.fillStyle = '#7dd3fc';
        c.beginPath();
        c.arc(x - 15.6, y - 46, 2.4, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 0.3;
        c.beginPath();
        c.arc(x - 15.6, y - 46, 5.4, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      }
    },
  };
  ctx.save();
  ctx.translate(0, breathe);
  const rig = drawHumanOrSprite(ctx, npcOpts, npcPose);
  ctx.restore();
  return rig;
}

function drawNpc(ctx, npc, time) {
  const bob = Math.sin(time * 2 + npc.x * 0.01) * 1.1;
  const accent = npc.color || '#fbbf24';
  const role = npc.role || 'market';

  // Nesne olan etkileşimler insan gibi çizilmez.
  if (role === 'rest') {
    shadow(ctx, npc.x, npc.y + 2, 26, 9);
    ctx.fillStyle = '#4a3826';
    for (const angle of [-0.5, 0.5]) {
      ctx.save();
      ctx.translate(npc.x, npc.y - 3);
      ctx.rotate(angle);
      ctx.fillRect(-14, -2.6, 28, 5.2);
      ctx.restore();
    }
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(npc.x - 10, npc.y - 6, 20, 3.4);
    const flick = 0.75 + 0.25 * Math.sin(time * 9) + 0.1 * Math.sin(time * 23);
    const flame = ctx.createRadialGradient(npc.x, npc.y - 14, 1, npc.x, npc.y - 14, 18 * flick);
    flame.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    flame.addColorStop(0.45, 'rgba(251, 146, 60, 0.7)');
    flame.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(npc.x, npc.y - 16, 15 * flick, 20 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(npc.x - 5, npc.y - 8);
    ctx.quadraticCurveTo(npc.x - 1, npc.y - 22 - flick * 4, npc.x + 2, npc.y - 13);
    ctx.quadraticCurveTo(npc.x + 7, npc.y - 20, npc.x + 6, npc.y - 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
    for (let i = 0; i < 4; i += 1) {
      const ember = (time * 18 + i * 13) % 26;
      ctx.fillRect(npc.x - 8 + i * 5 + Math.sin(time + i) * 2, npc.y - 12 - ember, 1.2, 1.2);
    }
    drawNameplate(ctx, npc.x, npc.y - 40, npc.name, '#fde68a');
    ctx.textAlign = 'center';
    ctx.font = '600 9px "Segoe UI", sans-serif';
    ctx.fillStyle = withAlpha(accent, 0.8);
    ctx.fillText(npc.icon, npc.x, npc.y + 18);
    return;
  }
  if (role === 'bless') {
    shadow(ctx, npc.x, npc.y + 2, 22, 8);
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
    const glow = ctx.createRadialGradient(npc.x, npc.y - 22, 2, npc.x, npc.y - 22, 30);
    glow.addColorStop(0, withAlpha(accent, 0.35 * pulse));
    glow.addColorStop(1, withAlpha(accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(npc.x, npc.y - 22, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f3542';
    ctx.beginPath();
    ctx.moveTo(npc.x - 11, npc.y);
    ctx.lineTo(npc.x - 7, npc.y - 34);
    ctx.lineTo(npc.x, npc.y - 42);
    ctx.lineTo(npc.x + 7, npc.y - 34);
    ctx.lineTo(npc.x + 11, npc.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = withAlpha(accent, 0.75 + pulse * 0.25);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(npc.x, npc.y - 33);
    ctx.lineTo(npc.x + 4, npc.y - 26);
    ctx.lineTo(npc.x, npc.y - 19);
    ctx.lineTo(npc.x - 4, npc.y - 26);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(npc.x, npc.y - 52 - pulse * 2);
    ctx.lineTo(npc.x + 3.4, npc.y - 46 - pulse * 2);
    ctx.lineTo(npc.x, npc.y - 40 - pulse * 2);
    ctx.lineTo(npc.x - 3.4, npc.y - 46 - pulse * 2);
    ctx.closePath();
    ctx.fill();
    drawNameplate(ctx, npc.x, npc.y - 60, npc.name, '#fde68a');
    ctx.textAlign = 'center';
    ctx.font = '600 9px "Segoe UI", sans-serif';
    ctx.fillStyle = withAlpha(accent, 0.8);
    ctx.fillText(npc.icon, npc.x, npc.y + 18);
    return;
  }

  drawNpcFigure(ctx, npc, time, accent);
  drawNameplate(ctx, npc.x, npc.y - 59 + bob, npc.name, '#fde68a');
  ctx.textAlign = 'center';
  ctx.font = '600 9px "Segoe UI", sans-serif';
  ctx.fillStyle = withAlpha(accent, 0.8);
  ctx.fillText(npc.icon, npc.x, npc.y + 16);
}

/**
 * Boss halesi: dönen rün halkaları, süzülen taç kristalleri ve güçlü ışık.
 * Uzaktan bile "bu sıradan bir yaratık değil" dedirtir.
 */
function drawBossAura(ctx, monster, time) {
  const { x, y, radius } = monster;
  const world = !!monster.worldBoss;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + x * 0.01);
  const glowColor = world ? '251, 146, 60' : '192, 132, 252';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y - radius * 0.8, radius * 0.2, x, y - radius * 0.8, radius * (world ? 3.6 : 2.6));
  glow.addColorStop(0, `rgba(${glowColor}, ${(world ? 0.22 : 0.16) + pulse * 0.08})`);
  glow.addColorStop(0.55, `rgba(${glowColor}, ${(world ? 0.1 : 0.07) + pulse * 0.05})`);
  glow.addColorStop(1, `rgba(${glowColor}, 0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - radius * 0.8, radius * (world ? 3.6 : 2.6), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dünya bossu arenası: zemine kazınmış dev halka ve dört köşe taşı.
  if (world) {
    ctx.save();
    ctx.translate(x, y + 2);
    ctx.scale(1, 0.4);
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.35 + pulse * 0.25})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 16]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 4.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.18 + pulse * 0.16})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Zemin rün halkaları
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.scale(1, 0.4);
  ctx.rotate(time * 0.5);
  ctx.strokeStyle = `rgba(233, 213, 255, ${0.26 + pulse * 0.22})`;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([radius * 0.55, radius * 0.5]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-time * 1.3);
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(251, 191, 36, ${0.16 + pulse * 0.16})`;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 2.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Süzülen taç kristalleri
  const crownY = y - radius * 2.55;
  for (let i = -1; i <= 1; i += 1) {
    const off = i * radius * 0.55;
    const float = Math.sin(time * 2.6 + i * 1.4) * 2;
    const size = i === 0 ? 5 : 3.6;
    ctx.fillStyle = i === 0 ? '#fde047' : 'rgba(233, 213, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(x + off, crownY - size + float);
    ctx.lineTo(x + off + size * 0.7, crownY + float);
    ctx.lineTo(x + off, crownY + size + float);
    ctx.lineTo(x + off - size * 0.7, crownY + float);
    ctx.closePath();
    ctx.fill();
  }
}

/** Nadir av: altın hale, zemin halkası ve pençe izleri. */
function drawEliteAura(ctx, monster, time) {
  const { x, y, radius } = monster;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + x * 0.05);
  const glowRadius = radius * 1.9 + pulse * 4;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y - radius * 0.9, 0, x, y - radius * 0.9, glowRadius);
  glow.addColorStop(0, `rgba(251, 191, 36, ${0.18 + pulse * 0.1})`);
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - radius * 0.9, glowRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = `rgba(251, 191, 36, ${0.35 + pulse * 0.3})`;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, radius * 1.45, radius * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = `rgba(253, 230, 138, ${0.45 + pulse * 0.4})`;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 5, y - radius * 2.75 - 4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Boss can çubuğu: çerçeve, faz eşikleri ve hareketli parıltı. */
function drawBossBar(ctx, x, y, monster, time) {
  const w = monster.worldBoss ? 260 : 132;
  const h = monster.worldBoss ? 11 : 8;
  const ratio = clamp(monster.hp / monster.maxHp, 0, 1);
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 16, 0.9)';
  roundRect(ctx, x - w / 2 - 2, y - 2, w + 4, h + 4, 3);
  ctx.fill();
  ctx.strokeStyle = monster.worldBoss ? 'rgba(251, 191, 36, 0.85)' : 'rgba(192, 132, 252, 0.75)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const grad = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  if (monster.enraged) {
    grad.addColorStop(0, '#b91c1c');
    grad.addColorStop(0.65, '#f97316');
    grad.addColorStop(1, '#fbbf24');
  } else {
    grad.addColorStop(0, '#6d28d9');
    grad.addColorStop(0.6, '#c084fc');
    grad.addColorStop(1, '#e9d5ff');
  }
  ctx.fillStyle = grad;
  roundRect(ctx, x - w / 2, y, Math.max(1, w * ratio), h, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 10, 16, 0.55)';
  ctx.lineWidth = 1;
  for (const cut of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + w * cut, y);
    ctx.lineTo(x - w / 2 + w * cut, y + h);
    ctx.stroke();
  }
  const shine = (time * 0.22) % 1;
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x - w / 2 + w * shine, y, 4, h);
  ctx.restore();
}

/** Kesilebilir boss skill'i için cast bar; kırmızı = kesilemez. */
function drawBossCastBar(ctx, x, y, monster, time) {
  const cast = monster.cast;
  if (!cast || cast.until <= time) return;
  const w = 240;
  const h = 7;
  const ratio = clamp((cast.until - time) / Math.max(0.001, cast.duration), 0, 1);
  const color = cast.interruptible ? '#7dd3fc' : '#ef4444';
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 16, 0.92)';
  roundRect(ctx, x - w / 2 - 1, y - 1, w + 2, h + 2, 3);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x - w / 2, y, Math.max(1, w * ratio), h, 2);
  ctx.fill();
  ctx.font = '700 7.5px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = cast.interruptible ? '#e0f2fe' : '#fecaca';
  const hint = cast.interruptible ? ' · kesilebilir' : ' · kesilemez';
  ctx.fillText(`${cast.label}${hint}`, x, y - 3);
  ctx.restore();
}

/** Zayıf nokta çekirdeği: 6 saniyelik pencerede boss'un sırtında parlar. */
function drawWeakCore(ctx, monster, time) {
  const core = weakPointCore(monster);
  const remain = Math.max(0, (monster.weakOpenUntil || 0) - time);
  const pulse = 0.6 + 0.4 * Math.sin(time * 9);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(core.x, core.y, 1, core.x, core.y, 30 + pulse * 10);
  glow.addColorStop(0, `rgba(125, 211, 252, ${0.42 + pulse * 0.25})`);
  glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.22)');
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(core.x, core.y, 30 + pulse * 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = `rgba(224, 242, 254, ${0.75 + pulse * 0.25})`;
  ctx.beginPath();
  ctx.arc(core.x, core.y, 6.5 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.lineDashOffset = -time * 18;
  ctx.beginPath();
  ctx.arc(core.x, core.y, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.font = '800 8px "Segoe UI", sans-serif';
  ctx.fillStyle = '#e0f2fe';
  ctx.strokeStyle = 'rgba(8, 16, 24, 0.9)';
  ctx.lineWidth = 3;
  ctx.strokeText(`ZAYIF NOKTA ${remain.toFixed(1)}s`, core.x, core.y - 30);
  ctx.fillText(`ZAYIF NOKTA ${remain.toFixed(1)}s`, core.x, core.y - 30);
  ctx.restore();
}

/** Boss etiketi: dünya bossu ve mini-boss ayrı rozet taşır. */
function drawBossTag(ctx, x, y, time, worldBoss = false) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = worldBoss ? '800 9px "Segoe UI", sans-serif' : '700 8px "Segoe UI", sans-serif';
  const text = worldBoss ? 'DÜNYA BOSS\'U' : 'MİNİ-BOSS';
  const width = ctx.measureText(text).width + 16;
  ctx.fillStyle = worldBoss ? 'rgba(46, 16, 12, 0.96)' : 'rgba(24, 16, 40, 0.92)';
  roundRect(ctx, x - width / 2, y - 8, width, worldBoss ? 14 : 12, 6);
  ctx.fill();
  ctx.strokeStyle = worldBoss
    ? `rgba(251, 191, 36, ${0.5 + pulse * 0.45})`
    : `rgba(192, 132, 252, ${0.4 + pulse * 0.3})`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = worldBoss ? '#fde68a' : '#e9d5ff';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

// Pişmiş yaratık sprite'ının kutu ölçüleri: her çağrıda nesne üretilmez.
const monsterSpriteOut = { w: 0, h: 0, ox: 0, oy: 0 };

function drawMonster(ctx, monster, time, targeted) {
  const { x, y, radius } = monster;
  const wobble = Math.sin(time * 4 + x * 0.02) * (monster.shape === 'golem' ? 1 : 2);
  if (monster.boss) drawBossAura(ctx, monster, time);
  else if (monster.elite) drawEliteAura(ctx, monster, time);
  shadow(ctx, x, y + 2, monster.boss ? radius * 1.35 : radius * 1.1, radius * 0.42, monster.boss ? 0.38 : 0.28);
  // Yaratık halesi: kendi aksan renginde hafif ışık, zeminden ayrıştırır.
  if (!monster.boss) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = monster.elite ? 0.16 : 0.09;
    ctx.fillStyle = monster.accent || '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(x, y - radius * 0.85, radius * 1.25, radius * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  const flash = monster.hitFlash > 0;
  // Pişmiş gövde: karede yalnız `drawImage` + nefes kaydırması. Pişirme
  // bütçesi dolduysa (ilk karşılaşma) o kare eski anlık yol çalışır.
  const sprite = monsterSprite(monster, time, monsterSpriteOut);
  if (sprite) {
    const breathe = setting('reducedMotion')
      ? 0
      : Math.sin(time * 2.6 + x * 0.07 + y * 0.05) * 0.7;
    const dx = x - monsterSpriteOut.ox;
    const dy = y - monsterSpriteOut.oy + breathe;
    if ((monster.facing || 1) < 0) {
      // Tek kare pişer, yön aynalanır: anahtar sayısı yarıya iner.
      ctx.scale(-1, 1);
      ctx.drawImage(sprite, -(dx + monsterSpriteOut.w), dy);
    } else {
      ctx.drawImage(sprite, dx, dy);
    }
  } else {
    drawMonsterBody(ctx, monster, time, flash);
  }
  ctx.restore();

  const showBar = monster.boss || monster.hp < monster.maxHp || targeted;
  const labelY = monster.worldBoss
    ? y - radius * 3.55
    : y - radius * 2.9 - (monster.boss ? 14 : 2);
  if (monster.boss) {
    drawNameplate(ctx, x, labelY - (monster.worldBoss ? 14 : 6), `${monster.name} · Sv ${monster.level}`, monster.worldBoss ? '#fde68a' : '#f3e8ff');
    drawBossBar(ctx, x, labelY + 1, monster, time);
    // Dünya bossu ve bölge boss'ları aynı cast bar dilini konuşur.
    drawBossCastBar(ctx, x, labelY + (monster.worldBoss ? 16 : 14), monster, time);
    // Faz değişiminde açılan sırt çekirdeği: nereye konumlanacağını gösterir.
    if (weakWindowOpen(monster, time)) drawWeakCore(ctx, monster, time);
    drawBossTag(ctx, x, labelY - (monster.worldBoss ? 26 : 22), time, !!monster.worldBoss);
  } else {
    if (showBar) {
      drawHpBar(ctx, x, labelY + 4, monster.elite ? 46 : 38, monster.hp / monster.maxHp, monster.elite ? '#fbbf24' : '#ef4444');
    }
  }
  if (!monster.boss) {
    drawNameplate(
      ctx,
      x,
      labelY,
      `${monster.name} · Sv ${monster.level}`,
      monster.elite ? '#fde68a' : '#fca5a5',
    );
  }
  if (monster.slowUntil > 0) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.5)';
    ctx.beginPath();
    ctx.arc(x + radius, y - radius * 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function rarityColor(item, fallback = '#94a3b8') {
  return item ? (RARITIES[item.rarity]?.color || fallback) : fallback;
}

/** #rrggbb rengini koyulaştırır (factor < 1) veya açar (factor > 1). */
function shadeColor(hex, factor) {
  const value = typeof hex === 'string' ? hex.trim() : '';
  if (!value.startsWith('#') || (value.length !== 7 && value.length !== 4)) return '#8b9bb0';
  const full = value.length === 4
    ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`
    : value;
  const n = parseInt(full.slice(1), 16);
  const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clampByte(((n >> 16) & 255) * factor)}, ${clampByte(((n >> 8) & 255) * factor)}, ${clampByte((n & 255) * factor)})`;
}

/** Sınıf zırh paletleri: kumaş/deri/plaka rengi nadirlikten bağımsızdır. */
const SUIT_PALETTES = {
  warrior: ['#5b3a2e', '#7c4a35', '#9a6244'],
  ranger: ['#2f4a35', '#3f6247', '#567f5c'],
  mage: ['#3b2f6b', '#4c3d8a', '#6a56b0'],
  healer: ['#1f4f52', '#2b6b6b', '#3f8a86'],
};

// Pişmiş insan sprite'ının kutu ölçüleri: her çağrıda nesne üretilmez.
const humanSpriteOut = { w: 0, h: 0, ox: 0, oy: 0 };
const humanPoseOut = { stride: 0, frame: 3 };
// LOD referansı: `renderScene` her karede kameradan günceller.
const lodView = { x: 0, y: 0, hw: 1, hh: 1 };
// NPC'ler durur: tek kare (savurma 0 → orta kare).
const npcPose = { stride: 0, frame: 3 };

/**
 * İnsan gövdesini pişmiş sprite'tan çizer; bütçe yoksa anlık yola düşer.
 *
 * Pişen katman: gövde, bacaklar, etek ve `body` kancası (zırh plakası) —
 * böylece plaka ön kolun altında, doğru sırada kalır. Canlı kalanlar:
 * `behind` (pelerin/sadak) ve `over` (miğfer, omuzluk, silah); bunlar zamana ve
 * donanıma göre değişen ağır katmanlar.
 */
function drawHumanOrSprite(ctx, opts, pose) {
  const sprite = opts.bump ? null : humanSprite(opts, pose, humanSpriteOut);
  if (!sprite) return drawHuman(ctx, opts);
  const rig = humanRig(opts);
  // LOD: görüşün kenarına düşen figürde canlı katmanlar (pelerin/silah) atlanır.
  const full = humanDetail(opts.x, opts.y, lodView) === 'full';
  if (full && typeof opts.behind === 'function') opts.behind(ctx, rig);
  const dx = opts.x - humanSpriteOut.ox;
  const dy = opts.y - humanSpriteOut.oy;
  if ((opts.facing || 1) < 0) {
    // Tek kare pişer, yön aynalanır: anahtar sayısı yarıya iner.
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(sprite, -(dx + humanSpriteOut.w), dy);
    ctx.restore();
  } else {
    ctx.drawImage(sprite, dx, dy);
  }
  // Donanım katmanı sprite'a pişti; karede yalnız silah (savurma fazı) canlı.
  if (full && typeof opts.liveOver === 'function') opts.liveOver(ctx, rig);
  return rig;
}

function drawBot(ctx, bot) {
  const x = bot.x;
  const y = bot.y;
  // İskelet pişer: karede yalnız `drawImage` + nefes kaydırması kalır.
  const breathe = setting('reducedMotion') ? 0 : Math.sin(bot.bob) * 1.1;
  const bob = 0;
  const pose = humanPose(Math.sin((bot.bob || 0) * 2.4) * 0.85, humanPoseOut);
  const stride = pose.stride;
  const moving = !!bot.target;
  const party = !!bot.partyId;
  const facing = bot.facing || 1;
  const accent = bot.color || '#7dd3fc';
  const skin = '#f0cba6';

  shadow(ctx, x, y + 1, 15, 5.8);
  if (party) {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 17, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const helmStyle = bot.cls === 'warrior' ? 'heavy' : bot.cls === 'ranger' ? 'leather' : bot.cls === 'mage' ? 'cloth' : 'none';
  const hair = bot.cls === 'ranger' ? '#3b2a1d' : bot.cls === 'mage' ? '#2b2438' : '#5a4632';

  const botOpts = {
    x,
    y,
    facing,
    bob,
    stride: moving ? stride : 0,
    view: 'side',
    build: bot.cls === 'warrior' ? 'stout' : bot.cls === 'mage' ? 'slim' : 'hero',
    spriteKey: [
      bot.cls, shadeColor(accent, 0.92), shadeColor(accent, 0.78), hair, skin,
      bot.cls === 'mage' || bot.cls === 'healer' ? shadeColor(accent, 0.9) : '-',
    ],
    skin,
    skinShade: '#c9956d',
    shirt: shadeColor(accent, 0.92),
    sleeve: shadeColor(accent, 0.78),
    pants: '#2a3340',
    boots: '#1b2430',
    hair,
    hairStyle: bot.cls === 'ranger' ? 'short' : 'short',
    eye: '#22303f',
    // Pelerin.
    behind(c) {
      // Okçu sadağı: sırtta çapraz duran deri kılıf ve üç ok.
      if (bot.cls === 'ranger') {
        const qx = x - facing * 4.4;
        const qy = y - 32 + bob;
        c.save();
        c.translate(qx, qy);
        c.rotate(-facing * 0.36);
        const qg = c.createLinearGradient(-3.4, 0, 3.4, 0);
        qg.addColorStop(0, '#5b4630');
        qg.addColorStop(1, '#33251a');
        c.fillStyle = qg;
        c.beginPath();
        c.roundRect(-3.2, -9, 6.4, 18, 2.4);
        c.fill();
        c.strokeStyle = 'rgba(5, 11, 18, 0.55)';
        c.lineWidth = 0.8;
        c.stroke();
        c.fillStyle = '#1d1410';
        c.beginPath();
        c.roundRect(-2.9, -9.8, 5.8, 2, 1);
        c.fill();
        for (let i = 0; i < 3; i += 1) {
          const ox = -1.9 + i * 1.9;
          c.strokeStyle = '#a98b63';
          c.lineWidth = 0.9;
          c.beginPath();
          c.moveTo(ox, -8.6);
          c.lineTo(ox - 1.4, -15.4);
          c.stroke();
          c.fillStyle = i === 1 ? '#f8fafc' : '#cbd5e1';
          c.beginPath();
          c.moveTo(ox - 1.4, -15.6);
          c.lineTo(ox - 3.4, -13.2);
          c.lineTo(ox - 0.6, -13.4);
          c.closePath();
          c.fill();
        }
        c.restore();
      }
      const g = c.createLinearGradient(x - 8, y - 36, x + 4, y - 6);
      g.addColorStop(0, shadeColor(accent, 0.82));
      g.addColorStop(1, shadeColor(accent, 0.4));
      c.fillStyle = g;
      c.globalAlpha = 0.85;
      c.beginPath();
      c.moveTo(x - facing * 3, y - 36 + bob);
      c.quadraticCurveTo(x - facing * 12, y - 28, x - facing * 10 + stride * 3, y - 6);
      c.quadraticCurveTo(x - facing * 2, y - 3, x + facing * 4, y - 12);
      c.quadraticCurveTo(x + facing * 6, y - 26, x + facing * 4, y - 35 + bob);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
    },
    skirt: bot.cls === 'mage' || bot.cls === 'healer' ? shadeColor(accent, 0.9) : null,
    body(c, r) {
      // Göğüs plakası ve omuz kayışları.
      const w = r.halfWidth * 1.6;
      const top = y - 34.6 + bob;
      const g = c.createLinearGradient(x - w / 2, top, x + w / 2, top + 12);
      g.addColorStop(0, shadeColor(accent, 1.22));
      g.addColorStop(0.5, shadeColor(accent, 0.98));
      g.addColorStop(1, shadeColor(accent, 0.6));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - w / 2, top + 2.6);
      c.quadraticCurveTo(x, top - 1.6, x + w / 2, top + 2.6);
      c.quadraticCurveTo(x + w / 2, top + 9, x + w * 0.3, top + 12);
      c.quadraticCurveTo(x, top + 13.4, x - w * 0.3, top + 12);
      c.quadraticCurveTo(x - w / 2, top + 9, x - w / 2, top + 2.6);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(5, 11, 18, 0.55)';
      c.lineWidth = 0.9;
      c.stroke();
      c.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      c.beginPath();
      c.moveTo(x - w / 2 + 1.4, top + 2.4);
      c.quadraticCurveTo(x, top - 0.6, x + w / 2 - 1.4, top + 2.4);
      c.stroke();
      c.fillStyle = 'rgba(255, 255, 255, 0.14)';
      c.beginPath();
      c.ellipse(x + w * 0.12, top + 5, w * 0.2, 2, 0.2, 0, Math.PI * 2);
      c.fill();
      // Kemer.
      c.fillStyle = '#5b4630';
      c.fillRect(x - 7, y - 22 + bob, 14, 2.6);
      c.fillStyle = shadeColor(accent, 1.1);
      c.fillRect(x - 1.4, y - 22.4 + bob, 2.8, 3.4);
    },
    // Omuzluk + sınıf başlığı donanıma bağlı, zamandan bağımsız: pişer.
    bakeOver(c, r) {
      // Omuzluklar.
      for (const side of [-1, 1]) {
        const sx = x + side * r.halfWidth;
        const sy = y - 34.4 + bob;
        const g = c.createRadialGradient(sx - 1.2, sy - 1.4, 0.4, sx, sy, 4.2);
        g.addColorStop(0, shadeColor(accent, 1.3));
        g.addColorStop(0.7, shadeColor(accent, 0.92));
        g.addColorStop(1, shadeColor(accent, 0.52));
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(sx, sy, 4.0, 3.6, side * 0.12, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(8, 15, 24, 0.55)';
        c.lineWidth = 1;
        c.stroke();
      }
      // Sınıf başlığı.
      if (bot.cls === 'warrior') {
        const width = 19;
        const g = c.createLinearGradient(x - width / 2, r.head.y - 9, x + width / 2, r.head.y + 1);
        g.addColorStop(0, '#b9c6d4');
        g.addColorStop(0.55, '#8b98a8');
        g.addColorStop(1, '#4b5866');
        c.fillStyle = g;
        c.beginPath();
        c.roundRect(x - width / 2, r.head.y - 8.4, width, 11, 3.4);
        c.fill();
        c.strokeStyle = 'rgba(8, 15, 24, 0.6)';
        c.lineWidth = 1.1;
        c.stroke();
        c.fillStyle = 'rgba(15, 23, 42, 0.78)';
        c.fillRect(x - width / 2 + 2, r.head.y - 4.2, width - 4, 2.4);
        c.fillStyle = '#cbd5e1';
        c.fillRect(x - 1.2, r.head.y - 4.6, 2.4, 7);
        c.fillStyle = '#e2e8f0';
        c.beginPath();
        c.moveTo(x - 4.6, r.head.y - 8.4);
        c.lineTo(x, r.head.y - 12.6);
        c.lineTo(x + 4.6, r.head.y - 8.4);
        c.closePath();
        c.fill();
      } else if (bot.cls === 'ranger') {
        c.fillStyle = '#2c4633';
        c.beginPath();
        c.moveTo(x - 9.4, y - 41 + bob);
        c.quadraticCurveTo(x, y - 57 + bob, x + 9.4, y - 41 + bob);
        c.quadraticCurveTo(x, y - 47.6 + bob, x - 9.4, y - 41 + bob);
        c.fill();
      } else if (bot.cls === 'mage') {
        const hat = c.createLinearGradient(x - 12, y - 56, x + 10, y - 38);
        hat.addColorStop(0, shadeColor(accent, 1.1));
        hat.addColorStop(1, shadeColor(accent, 0.5));
        c.fillStyle = hat;
        c.beginPath();
        c.moveTo(x - 12.4, y - 45.4 + bob);
        c.lineTo(x + 1.2, y - 60 + bob);
        c.lineTo(x + 12.4, y - 45.4 + bob);
        c.closePath();
        c.fill();
        c.fillStyle = shadeColor(accent, 0.62);
        c.fillRect(x - 12.8, y - 47 + bob, 25.6, 2.4);
      } else {
        c.strokeStyle = 'rgba(253, 224, 71, 0.7)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x, y - 55 + bob, 7.6, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
      }
    },
    // Silah savurma fazına bağlı: pişmez, canlı çizilir.
    liveOver(c, r) {
      if (!bot.weapon) return;
      const angle = bot.target
        ? Math.atan2(bot.target.y - bot.y, bot.target.x - bot.x)
        : (facing > 0 ? -0.35 : Math.PI + 0.35);
      drawWeaponShape(
        c,
        r.hand.x + facing * 0.8,
        r.hand.y - 1.2,
        angle + (bot.attackAnim ? Math.sin((bot.attackAnim / 0.2) * Math.PI) * 0.8 : 0),
        bot.weapon,
        bot.cls,
        bot.bob || 0,
      );
    },
    // Anlık yol (pişirme bütçesi dolu) iki katmanı birlikte ister.
    over(c, r) {
      this.bakeOver(c, r);
      this.liveOver(c, r);
    },
  };
  ctx.save();
  ctx.translate(0, breathe);
  drawHumanOrSprite(ctx, botOpts, pose);
  ctx.restore();

  drawNameplate(
    ctx,
    x,
    y - 62 + bob,
    bot.name,
    party ? '#86efac' : bot.color,
    `Sv ${bot.level} · ${bot.clsName}${party ? ' · Grup' : ''}`,
  );
}

function drawPlayer(ctx, player, time) {
  const { x, y } = player;
  const moving = Math.hypot(player.vx || 0, player.vy || 0) > 1;
  const wobble = player.bumpTimer > 0 ? Math.sin(time * 55) * 2.2 : 0;
  const px = x + wobble;
  const facing = player.facing || 1;
  const gear = player.equipment || {};
  const cls = player.cls;
  const clsColor = player.classColor || '#7dd3fc';
  const armorColor = gear.armor ? rarityColor(gear.armor) : clsColor;
  const armorTier = itemTier(gear.armor);
  const armorUpgrade = itemUpgrade(gear.armor);
  const look = appearancePalette(player.progress?.appearance, cls, clsColor);
  const suitPalette = SUIT_PALETTES[cls] || SUIT_PALETTES.warrior;
  const suitColor = suitPalette[Math.min(2, 1 + (gear.armor ? Math.floor(armorTier / 4) : 0))];
  const trimColor = gear.armor ? armorColor : look.accent;
  const bestItem = bestGearItem(gear);
  const pose = humanPose(moving ? Math.sin(time * 11) : 0, humanPoseOut);
  const stride = pose.stride;
  // Nefes tek parça kaydırmadır: gövde, zırh ve silah birlikte salınır.
  // İskelette `bob` 0 pişer; karede maliyeti bir `translate`.
  const breathe = setting('reducedMotion') ? 0 : Math.sin(time * 6) * (moving ? 1.7 : 0.6);
  const bob = 0;
  const female = look.look.gender === 'kadin';
  const plate = gear.armor ? rarityColor(gear.armor) : null;
  const bootTier = itemTier(gear.boots);
  const gloveTier = itemTier(gear.gloves);
  const bootColor = gear.boots ? rarityColor(gear.boots) : '#1d2735';
  const gloveColor = gear.gloves ? rarityColor(gear.gloves) : null;
  const sleeveColor = gear.armor ? shadeColor(suitColor, 0.7) : '#32455c';
  const pantsColor = gear.armor ? shadeColor(suitColor, 0.44) : '#2b3a4c';
  const build = cls === 'warrior' ? 'stout' : (cls === 'mage' || female) ? 'slim' : 'hero';

  // Yumuşak temas gölgesi: karakter zemine oturur, kesik daire gibi durmaz.
  // Gradyan bir kez pişer (world/shadow-fx.js); karede tek `drawImage`.
  drawPlayerShadow(ctx, px, y);
  // Atılma sırasında geride kalan mavi gölgeler.
  if (player.dash) {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#7dd3fc';
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(
        px - player.dash.x * i * 8,
        y - 22 + bob - player.dash.y * i * 8,
        9 - i * 1.6,
        17 - i * 2.4,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }
  // +6 ve üzeri ekipman aurası; nadir ekipmanın ince halesi.
  drawGearAura(ctx, px, y, time, bestItem);
  if (bestItem && (bestItem.rarity === 'epic' || bestItem.rarity === 'legendary')) {
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.07 * Math.sin(time * 2);
    ctx.strokeStyle = gearColor(bestItem);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(px, y + 2, 24, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // 20. seviyeden sonra ince altın halka
  if ((player.level || 1) >= 20) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(px, y + 2, 20, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const humanOpts = {
    x: px,
    y,
    // Atılma sarsıntısı kare başına yeni anahtar üretmesin: o kare anlık yol.
    bump: player.bumpTimer > 0,
    facing,
    bob,
    stride,
    view: 'side',
    build,
    // Pişirme anahtarı: yüz/gövde/ekipman görünümü. Konum, zaman ve kamera
    // anahtara girmez; ekipman değişince kendiliğinden yeni kare pişer.
    spriteKey: [
      cls, build, plate || '-', armorTier, armorUpgrade, suitColor, sleeveColor,
      pantsColor, bootColor, bootTier, gloveColor || '-', look.hair,
      look.look.hairStyle || '-', look.eye, look.skin, look.skinShade,
      look.accent, trimColor, gear.armor ? 1 : 0,
      gear.belt ? rarityColor(gear.belt) : '-',
      // Kask/kolye/yüzük de pişen donanım katmanının parçası.
      gear.helm ? [gear.helm.armorType || '', itemTier(gear.helm), itemUpgrade(gear.helm), rarityColor(gear.helm)].join('.') : '-',
      gear.amulet ? rarityColor(gear.amulet) : '-',
      gear.ring ? rarityColor(gear.ring) : '-',
    ],
    skin: look.skin,
    skinShade: look.skinShade,
    shirt: suitColor,
    sleeve: sleeveColor,
    pants: pantsColor,
    // Cübbe: büyücü ve şifacıda bacakları örten etek; zırh varsa sınıf rengi.
    skirt: cls === 'mage' || cls === 'healer' ? tone(suitColor, 0.94) : null,
    skirtTrim: gear.armor ? withAlpha(trimColor, 0.85) : look.accent,
    boots: bootColor,
    bootTrim: bootTier >= 3 ? withAlpha(bootColor, 0.95) : (bootTier >= 5 ? '#fde68a' : null),
    glove: gloveColor,
    hair: look.hair,
    hairStyle: look.look.hairStyle,
    eye: look.eye,
    // Pelerin: gövdenin arkasında dalgalanır, zırh kuşanınca uzar.
    behind(c) {
      // Okçu sadağı: sırtta çapraz deri kılıf, üç ok ve yay teli izi.
      if (cls === 'ranger') {
        const qx = px - facing * 4.6;
        const qy = y - 33 + bob;
        c.save();
        c.translate(qx, qy);
        c.rotate(-facing * 0.36);
        const qg = c.createLinearGradient(-3.4, 0, 3.4, 0);
        qg.addColorStop(0, '#5f4a33');
        qg.addColorStop(1, '#33251a');
        c.fillStyle = qg;
        c.beginPath();
        c.roundRect(-3.4, -9.4, 6.8, 18.8, 2.6);
        c.fill();
        c.strokeStyle = 'rgba(5, 11, 18, 0.55)';
        c.lineWidth = 0.85;
        c.stroke();
        c.strokeStyle = withAlpha(trimColor, 0.7);
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(-3.2, -2.4);
        c.lineTo(3.2, -3.4);
        c.stroke();
        c.fillStyle = '#1d1410';
        c.beginPath();
        c.roundRect(-3.1, -10.2, 6.2, 2.2, 1.1);
        c.fill();
        for (let i = 0; i < 3; i += 1) {
          const ox = -2 + i * 2;
          c.strokeStyle = '#a98b63';
          c.lineWidth = 0.9;
          c.beginPath();
          c.moveTo(ox, -9);
          c.lineTo(ox - 1.4, -16.4);
          c.stroke();
          c.fillStyle = i === 1 ? '#f8fafc' : withAlpha(trimColor, 0.85);
          c.beginPath();
          c.moveTo(ox - 1.4, -16.6);
          c.lineTo(ox - 3.5, -14);
          c.lineTo(ox - 0.5, -14.2);
          c.closePath();
          c.fill();
        }
        c.restore();
      }
      if (!gear.armor) return;
      const wave = Math.sin(time * 2.4 + stride * 0.9) * 2.2;
      const bottom = y - 3 - Math.max(0, 3 - armorTier) * 3;
      c.save();
      c.globalAlpha = 0.86;
      const g = c.createLinearGradient(px, y - 38 + bob, px, bottom);
      g.addColorStop(0, tone(suitColor, 0.9));
      g.addColorStop(1, tone(suitColor, 0.46));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(px - 6.4, y - 37 + bob);
      c.quadraticCurveTo(px - 12 - facing * 2 + wave, y - 26, px - 10.5 - facing * 3 + wave * 1.4, bottom);
      c.quadraticCurveTo(px - 4, bottom + 3, px + facing * 3.5, bottom - 2);
      c.quadraticCurveTo(px + 7, y - 26, px + 6.4, y - 37 + bob);
      c.closePath();
      c.fill();
      c.globalAlpha = 0.9;
      c.strokeStyle = withAlpha(trimColor, 0.6);
      c.lineWidth = 1;
      c.stroke();
      c.restore();
    },
    // Zırh plakası, göğüs amblemi ve kuşak.
    body(c, r) {
      if (gear.armor) {
        const w = r.halfWidth * 1.72;
        const top = y - 34.8 + bob;
        const g = c.createLinearGradient(px - w / 2, top, px + w / 2, top + 12);
        g.addColorStop(0, tone(plate, 0.78));
        g.addColorStop(0.42, plate);
        g.addColorStop(1, tone(plate, 0.66));
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(px - w / 2, top + 2.6);
        c.quadraticCurveTo(px, top - 1.8, px + w / 2, top + 2.6);
        c.quadraticCurveTo(px + w / 2 + 0.6, top + 8.2, px + w * 0.3, top + 11.6);
        c.quadraticCurveTo(px, top + 13.2, px - w * 0.3, top + 11.6);
        c.quadraticCurveTo(px - w / 2 - 0.6, top + 8.2, px - w / 2, top + 2.6);
        c.closePath();
        c.fill();
        c.strokeStyle = rgba('#050b12', 0.52);
        c.lineWidth = 0.9;
        c.stroke();
        // Üst kenar parlaması ve göğüs ışığı.
        c.strokeStyle = rgba('#ffffff', 0.32);
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(px - w / 2 + 1.4, top + 2.2);
        c.quadraticCurveTo(px, top - 0.8, px + w / 2 - 1.4, top + 2.2);
        c.stroke();
        c.fillStyle = rgba('#ffffff', 0.16);
        c.beginPath();
        c.ellipse(px + w * 0.14, top + 5.2, w * 0.2, 2.2, 0.24, 0, Math.PI * 2);
        c.fill();
        // Zırh basamağı arttıkça katman eklenir.
        if (armorTier >= 1) {
          c.strokeStyle = rgba('#0b1220', 0.34);
          c.lineWidth = 0.9;
          for (const k of [-0.34, 0.34]) {
            c.beginPath();
            c.moveTo(px + w * k, top + 3.4);
            c.lineTo(px + w * k * 1.16, top + 11);
            c.stroke();
          }
        }
        if (armorTier >= 3) {
          c.fillStyle = '#fde68a';
          c.beginPath();
          c.moveTo(px, top + 6.4);
          c.lineTo(px + 2.3, top + 9.2);
          c.lineTo(px, top + 12);
          c.lineTo(px - 2.3, top + 9.2);
          c.closePath();
          c.fill();
          c.fillStyle = plate;
          c.beginPath();
          c.arc(px, top + 9.2, 1.1, 0, Math.PI * 2);
          c.fill();
        }
        if (armorTier >= 4) {
          c.strokeStyle = rgba('#0b1220', 0.36);
          c.lineWidth = 0.8;
          for (let i = 1; i <= 2; i += 1) {
            c.beginPath();
            c.moveTo(px - w * 0.26, top + 9.4 + i * 2.6);
            c.lineTo(px + w * 0.26, top + 9.4 + i * 2.6);
            c.stroke();
          }
        }
        if (armorTier >= 5) {
          // Yüksek yaka: boynu plakayla birleştirir.
          c.fillStyle = tone(plate, 0.9);
          c.beginPath();
          c.moveTo(px - 6.2, y - 39.6 + bob);
          c.lineTo(px, y - 35 + bob);
          c.lineTo(px + 6.2, y - 39.6 + bob);
          c.closePath();
          c.fill();
          c.strokeStyle = rgba('#ffffff', 0.26);
          c.lineWidth = 0.7;
          c.stroke();
        }
        if (armorTier >= 6) {
          c.strokeStyle = rgba('#fde68a', 0.72);
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(px - w * 0.46, top + 3);
          c.quadraticCurveTo(px, top + 12.4, px + w * 0.46, top + 3);
          c.stroke();
        }
        if (armorTier >= 7) {
          c.fillStyle = '#fde68a';
          for (const ox of [-4.2, 0, 4.2]) {
            c.beginPath();
            c.arc(px + ox, top + 12.8, 0.85, 0, Math.PI * 2);
            c.fill();
          }
        }
        if (armorUpgrade >= 6) {
          c.save();
          c.shadowColor = armorUpgrade >= 10 ? '#fde68a' : plate;
          c.shadowBlur = 3 + (armorUpgrade - 6) * 1.6;
          c.strokeStyle = rgba(plate, 0.7);
          c.lineWidth = 1.1;
          c.beginPath();
          c.moveTo(px - w / 2, top + 3);
          c.quadraticCurveTo(px, top + 13.4, px + w / 2, top + 3);
          c.stroke();
          c.restore();
        }
      }
      // Göğüs amblemi: sınıfın simgesi.
      {
        const ex = px + facing * 0.4;
        const ey = y - 24.4 + bob;
        ctx.save();
        ctx.globalAlpha = gear.armor ? 0.95 : 0.7;
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        if (cls === 'warrior') {
          ctx.moveTo(ex, ey - 3.4);
          ctx.lineTo(ex, ey + 3.4);
          ctx.moveTo(ex - 2.1, ey - 1.2);
          ctx.lineTo(ex + 2.1, ey - 1.2);
        } else if (cls === 'ranger') {
          ctx.moveTo(ex - 2.8, ey + 2.6);
          ctx.lineTo(ex + 2.8, ey - 2.6);
          ctx.moveTo(ex + 0.6, ey - 2.6);
          ctx.lineTo(ex + 2.8, ey - 2.6);
          ctx.lineTo(ex + 2.8, ey - 0.4);
        } else if (cls === 'mage') {
          for (let i = 0; i < 3; i += 1) {
            const a = (i * Math.PI) / 3;
            ctx.moveTo(ex - Math.cos(a) * 2.7, ey - Math.sin(a) * 2.7);
            ctx.lineTo(ex + Math.cos(a) * 2.7, ey + Math.sin(a) * 2.7);
          }
        } else {
          ctx.moveTo(ex, ey - 3.2);
          ctx.lineTo(ex, ey + 3.2);
          ctx.moveTo(ex - 2.3, ey);
          ctx.lineTo(ex + 2.3, ey);
        }
        ctx.stroke();
        ctx.restore();
      }
      // Kuşak + toka.
      if (gear.belt) {
        ctx.fillStyle = rarityColor(gear.belt);
      } else {
        ctx.fillStyle = tone(look.accent, 0.86);
      }
      ctx.fillRect(px - 9.4, y - 21.8 + bob, 18.8, 3.1);
      ctx.fillStyle = rgba('#050b12', 0.32);
      ctx.fillRect(px - 9.4, y - 19.2 + bob, 18.8, 1);
      ctx.fillStyle = gear.belt ? tone(rarityColor(gear.belt), 1.25) : '#fcd34d';
      ctx.fillRect(px - 1.6, y - 22.1 + bob, 3.2, 3.6);
      ctx.strokeStyle = rgba('#050b12', 0.5);
      ctx.lineWidth = 0.7;
      ctx.strokeRect(px - 1.6, y - 22.1 + bob, 3.2, 3.6);
      // Kemerden sarkan kese.
      ctx.fillStyle = '#5b4630';
      ctx.beginPath();
      ctx.ellipse(px + 5.4, y - 18 + bob, 2.2, 2.6, 0.2, 0, Math.PI * 2);
      ctx.fill();
    },
    // Omuzluklar, kolye, yüzük ve başlık/miğfer.
    over(c, r) {
      if (cls === 'warrior' || (gear.armor && armorTier >= 2)) {
        const padColor = gear.armor ? plate : '#94a3b8';
        const padSize = 4.1 + (gear.armor ? armorTier * 0.13 : 0);
        for (const side of [-1, 1]) {
          const sx = px + side * r.halfWidth * 0.88;
          const sy = y - 35.2 + bob;
          const g = c.createRadialGradient(sx - padSize * 0.3, sy - padSize * 0.4, 0.5, sx, sy, padSize);
          g.addColorStop(0, tone(padColor, 1.25));
          g.addColorStop(0.7, padColor);
          g.addColorStop(1, tone(padColor, 0.6));
          c.fillStyle = g;
          c.beginPath();
          c.ellipse(sx, sy, padSize, padSize * 0.8, side * 0.16, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = rgba('#080f18', 0.55);
          c.lineWidth = 1;
          c.stroke();
          c.strokeStyle = rgba('#ffffff', 0.3);
          c.lineWidth = 0.8;
          c.beginPath();
          c.arc(sx, sy - 0.4, padSize - 1.2, Math.PI * 0.94, Math.PI * 2.06);
          c.stroke();
          // Kademeli omuzluk: perçin sırası ve iç kenar ışığı.
          if (gear.armor && armorTier >= 3) {
            c.fillStyle = rgba('#ffffff', 0.34);
            for (const [ox, oy] of [[-padSize * 0.48, 0.2], [padSize * 0.48, 0.2], [0, padSize * 0.46]]) {
              c.beginPath();
              c.arc(sx + ox, sy + oy, 0.62, 0, Math.PI * 2);
              c.fill();
            }
            c.strokeStyle = rgba('#0b1220', 0.4);
            c.lineWidth = 0.7;
            c.beginPath();
            c.ellipse(sx, sy + 0.3, padSize * 0.74, padSize * 0.56, side * 0.16, 0, Math.PI * 2);
            c.stroke();
          }
          if (gear.armor && armorTier >= 6) {
            c.strokeStyle = '#fde68a';
            c.lineWidth = 1.2;
            c.beginPath();
            c.moveTo(sx + side * padSize * 0.5, sy - padSize * 0.4);
            c.lineTo(sx + side * (padSize + 0.8), sy - padSize - 1.6);
            c.stroke();
          }
        }
      }
      if (gear.amulet) {
        c.strokeStyle = 'rgba(203, 213, 225, 0.6)';
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(px - 3.2, y - 36.4 + bob);
        c.quadraticCurveTo(px, y - 31 + bob, px + 3.2, y - 36.4 + bob);
        c.stroke();
        c.fillStyle = rarityColor(gear.amulet);
        c.beginPath();
        c.arc(px, y - 30.6 + bob, 2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = rgba('#ffffff', 0.55);
        c.beginPath();
        c.arc(px - 0.6, y - 31.2 + bob, 0.7, 0, Math.PI * 2);
        c.fill();
      }
      if (gear.ring) {
        c.fillStyle = rarityColor(gear.ring);
        c.beginPath();
        c.arc(px + facing * 10.6, y - 22.4 + bob, 1.7, 0, Math.PI * 2);
        c.fill();
      }
      // Sınıf başlığı (kask yoksa).
      if (!gear.helm) {
        if (cls === 'ranger') {
          c.fillStyle = '#2c4633';
          c.beginPath();
          c.moveTo(px - 9.4, y - 41 + bob);
          c.quadraticCurveTo(px, y - 57 + bob, px + 9.4, y - 41 + bob);
          c.quadraticCurveTo(px, y - 47.6 + bob, px - 9.4, y - 41 + bob);
          c.fill();
          c.strokeStyle = 'rgba(15, 23, 42, 0.4)';
          c.lineWidth = 0.8;
          c.stroke();
        } else if (cls === 'mage') {
          const hatGrad = c.createLinearGradient(px - 12, y - 56, px + 10, y - 38);
          hatGrad.addColorStop(0, '#6d28d9');
          hatGrad.addColorStop(1, '#3b1177');
          c.fillStyle = hatGrad;
          c.beginPath();
          c.moveTo(px - 12.4, y - 45.4 + bob);
          c.lineTo(px + 1.2, y - 61 + bob);
          c.lineTo(px + 12.4, y - 45.4 + bob);
          c.quadraticCurveTo(px, y - 42.6 + bob, px - 12.4, y - 45.4 + bob);
          c.closePath();
          c.fill();
          c.fillStyle = '#4c1d95';
          c.fillRect(px - 12.8, y - 47 + bob, 25.6, 2.6);
          c.fillStyle = '#fbbf24';
          c.fillRect(px - 3.4, y - 48.6 + bob, 5.2, 2);
        } else if (cls === 'healer') {
          c.strokeStyle = 'rgba(253, 224, 71, 0.85)';
          c.lineWidth = 2;
          c.beginPath();
          c.arc(px, y - 55 + bob, 8, Math.PI * 1.12, Math.PI * 1.88);
          c.stroke();
          c.globalAlpha = 0.28;
          c.strokeStyle = 'rgba(253, 224, 71, 1)';
          c.lineWidth = 4.4;
          c.stroke();
          c.globalAlpha = 1;
        }
      }
      // Miğfer yalnızca kuşanıldığında çizilir; boş slotta saç ve yüz görünür.
      if (gear.helm) {
        ctx.save();
        ctx.translate(r.head.x, r.head.y - 0.4);
        ctx.scale(0.9, 0.9);
        drawHelmet(ctx, 0, 0, gear.helm, cls, facing);
        ctx.restore();
      }
    },
  };

  ctx.save();
  ctx.translate(0, breathe);
  const rig = drawHumanOrSprite(ctx, humanOpts, pose);

  const aim = player.aimAngle ?? (facing > 0 ? -0.35 : Math.PI + 0.35);
  // Her kombo adımı kendi süresini taşır; savurma yayı da o adıma göre açılır.
  const swingDur = player.attackAnimMax || 0.18;
  const swing = player.attackAnim ? Math.sin((player.attackAnim / swingDur) * Math.PI) * 0.9 : 0;
  drawWeaponShape(
    ctx,
    rig.hand.x + facing * 0.8,
    rig.hand.y - 1.2,
    aim + swing * (facing > 0 ? 1 : -1),
    gear.weapon,
    player.cls,
    time,
  );

  if (player.attackAnim > 0) {
    // Savurma izi: renk/kalınlık silah türünden, yay 8 kare pişmiş (adım 6).
    ctx.save();
    const swingT = player.attackAnim / swingDur;
    const heavy = gear.weapon?.kind === 'axe' || gear.weapon?.kind === 'mace';
    // Kombo adımı kendi yönünü verir; yeteneklerde eski sağ/sol salınımı geçerli.
    const dir = player.swingDir ?? ((player.swingSide || 1) < 0 ? -1 : 1);
    // Gövde yayı tam daireye dönmesin: geniş adımlar 1.1 rad'de sınırlanır.
    const arcSpread = Math.min(1.1, player.swingArc ?? 0.55);
    const arcRadius = ((player.cls === 'warrior' ? 26 : 18) + (heavy ? 3 : 0)) * (player.swingRadius ?? 1);
    const trail = trailProfile(player);
    const color = trail.color || (gear.weapon ? rarityColor(gear.weapon) : '#e2e8f0');
    drawSwingTrail(ctx, px, y, aim, dir, arcSpread, arcRadius, trail, heavy, swingT, color);
    ctx.restore();
  }

  drawGearMotes(ctx, px, y, time, bestItem);
  // Sade etiket: yalnızca isim + seviye; kaskın ve başın önünü kapatmaz.
  drawPlayerPlate(ctx, px, y, player, time);
  if (player.resting) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 6.5px "Segoe UI", sans-serif';
    ctx.fillStyle = '#86efac';
    ctx.fillText('dinleniyor...', px, y + 17);
  }
  if (gloveTier >= 5 && gloveColor) {
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(rig.hand.x, rig.hand.y - 0.4, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFx(ctx, fx) {
  const t = fx.life / fx.maxLife;
  ctx.save();
  ctx.globalAlpha = Math.max(0, t);
  if (fx.type === 'slash') {
    // Savurma izi: geniş soluk yol, parlak orta yay, beyaz çekirdek ve uç parıltısı.
    // `angle` verilmezse yatay kabul edilir; ağırlık/yön silah türünden gelir.
    const angle = Number.isFinite(fx.angle) ? fx.angle : 0;
    const weight = Math.max(0.6, fx.weight || 1);
    const spread = (fx.spread ?? 0.8) * weight;
    const radius = (fx.radius || 34) * weight * (1.15 - t * 0.35);
    const dir = fx.flip ? -1 : 1;
    const a0 = angle - spread * dir;
    const a1 = angle + spread * dir;
    ctx.lineCap = 'round';
    ctx.globalAlpha = Math.max(0, t) * 0.4;
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 10 * weight;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, radius - 3, a0, a1, dir < 0);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, t);
    ctx.lineWidth = 3.4 * weight;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, radius, angle - spread * dir * 0.96, angle + spread * dir * 0.96, dir < 0);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.85);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, radius + 1.5, angle - spread * dir * 0.58, angle + spread * dir * 0.5, dir < 0);
    ctx.stroke();
    ctx.fillStyle = fx.color;
    ctx.beginPath();
    ctx.arc(fx.x + Math.cos(a1) * radius, fx.y + Math.sin(a1) * radius, 1.8 * weight, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.type === 'swirl') {
    // Döner vuruş / bitirici: hedefin çevresinde kapanan iki karşıt yay.
    const spin = (1 - t) * Math.PI * 1.6;
    const radius = (fx.radius || 40) * (0.82 + (1 - t) * 0.42);
    ctx.lineCap = 'round';
    ctx.strokeStyle = fx.color;
    for (let arm = 0; arm < 2; arm += 1) {
      const base = (fx.angle || 0) + spin + arm * Math.PI;
      ctx.globalAlpha = Math.max(0, t) * (arm ? 0.45 : 0.85);
      ctx.lineWidth = arm ? 3 : 5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, radius, base - 1.05, base + 1.05);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, t) * 0.3;
      ctx.lineWidth = arm ? 7 : 11;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, Math.max(2, radius - 3), base - 0.78, base + 0.78);
      ctx.stroke();
    }
  } else if (fx.type === 'ring') {
    // Halka: birçok yeteneğin çağırdığı ama eskiden hiç çizilmeyen efekt.
    const r = fx.radius || 60;
    const grow = 0.78 + (1 - t) * 0.5;
    ctx.lineCap = 'round';
    ctx.globalAlpha = Math.max(0, t) * 0.42;
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 7 * t + 2;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, r * grow * 0.98, r * grow * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, t);
    ctx.lineWidth = 2.2 * t + 0.8;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, r * grow, r * grow * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    // İçe doğru sönen yumuşak dolgu: halka zemine oturur.
    const halo = ctx.createRadialGradient(fx.x, fx.y, 0, fx.x, fx.y, Math.max(1, r * grow));
    halo.addColorStop(0, rgba(fx.color, 0));
    halo.addColorStop(0.72, rgba(fx.color, 0.5));
    halo.addColorStop(1, rgba(fx.color, 0));
    ctx.globalAlpha = Math.max(0, t) * 0.18;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, r * grow, r * grow * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.type === 'impact') {
    // Kritik/infaz teması: 2 kare pişmiş çekirdek + ışınlar (adım 7).
    drawImpact(ctx, fx, t);
  } else if (fx.type === 'nova') {
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 4 * t + 1;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, fx.radius * (1.15 - t), 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.type === 'hit') {
    ctx.fillStyle = fx.color;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + fx.seed;
      const d = (1 - t) * 20;
      ctx.fillRect(fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d, 3, 3);
    }
  } else if (fx.type === 'heal') {
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx.x - 8, fx.y);
    ctx.lineTo(fx.x + 8, fx.y);
    ctx.moveTo(fx.x, fx.y - 8);
    ctx.lineTo(fx.x, fx.y + 8);
    ctx.stroke();
  } else if (fx.type === 'dust') {
    // Koşu/atılma tozu: ayak altında açılan küçük halkalar.
    ctx.fillStyle = fx.color;
    ctx.globalAlpha = Math.max(0, t) * 0.42;
    for (let i = 0; i < 4; i += 1) {
      const angle = (i / 4) * Math.PI * 2 + (fx.seed || 0);
      const spread = (1 - t) * 13;
      ctx.beginPath();
      ctx.arc(
        fx.x + Math.cos(angle) * spread,
        fx.y - (1 - t) * 7 + Math.sin(angle) * spread * 0.35,
        1.3 + (1 - t) * 1.7,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else if (fx.type === 'sparks') {
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 + (fx.seed || 0);
      const inner = (1 - t) * 6;
      const outer = (1 - t) * 26 + 6;
      ctx.beginPath();
      ctx.moveTo(fx.x + Math.cos(angle) * inner, fx.y + Math.sin(angle) * inner);
      ctx.lineTo(fx.x + Math.cos(angle) * outer, fx.y + Math.sin(angle) * outer);
      ctx.stroke();
    }
  } else if (fx.type === 'meteor') {
    // Gökten düşen ateş topu: kuyruk + çekirdek + yere çarpma parıltısı.
    const p = 1 - t;
    const hx = fx.x + (1 - p) * 62;
    const hy = fx.y - (1 - p) * 210;
    const tail = ctx.createLinearGradient(hx, hy, hx - 46, hy - 74);
    tail.addColorStop(0, fx.color);
    tail.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 9 * (0.4 + t * 0.6);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx - 46, hy - 74);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, t) * 0.4;
    ctx.fillStyle = fx.color;
    ctx.beginPath();
    ctx.arc(hx, hy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = Math.max(0, t);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(hx, hy, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.type === 'chain') {
    // Yıldırım zinciri: noktalar arasında kırık çizgi, uçlarda parıltı.
    const points = fx.points || [];
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass += 1) {
      ctx.strokeStyle = pass === 0 ? fx.color : '#f8fafc';
      ctx.lineWidth = pass === 0 ? 4 : 1.4;
      ctx.globalAlpha = Math.max(0, t) * (pass === 0 ? 0.85 : 0.95);
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1];
        const b = points[i];
        const segments = 4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        for (let s = 1; s <= segments; s += 1) {
          const f = s / segments;
          const jitter = s === segments ? 0 : (Math.sin(i * 7.3 + s * 11.7) * 9) * (pass === 0 ? 1 : 0.4);
          const nx = -(b.y - a.y);
          const ny = b.x - a.x;
          const len = Math.hypot(nx, ny) || 1;
          ctx.lineTo(a.x + (b.x - a.x) * f + (nx / len) * jitter, a.y + (b.y - a.y) * f + (ny / len) * jitter);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = Math.max(0, t) * 0.7;
    ctx.fillStyle = fx.color;
    for (const point of points) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fx.type === 'rain') {
    // Alan yağmuru: halka içine düşen çok sayıda ince ok/yağmur çizgisi.
    const p = 1 - t;
    ctx.strokeStyle = fx.color;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i += 1) {
      const angle = i * 2.399;
      const r = Math.sqrt((i + 0.5) / 14) * (fx.radius || 100);
      const bx = fx.x + Math.cos(angle) * r;
      const by = fx.y + Math.sin(angle) * r * 0.6;
      const fall = ((p * 1.6 + i * 0.13) % 1);
      const y = by - 150 + fall * 150;
      ctx.globalAlpha = Math.max(0, t) * (0.75 - fall * 0.4);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx + 5, y - 22);
      ctx.lineTo(bx, y);
      ctx.stroke();
    }
  } else if (fx.type === 'lance') {
    // Boss'un göğsünden çıkan doğrusal yıkım ışını: geniş kor + beyaz çekirdek.
    const dx = fx.toX - fx.fromX;
    const dy = fx.toY - fx.fromY;
    const len = Math.hypot(dx, dy) || 1;
    const width = (fx.width || 26) * (0.55 + t * 0.65);
    const angle = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(fx.fromX, fx.fromY);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, rgba(fx.color, 0.15));
    grad.addColorStop(0.35, fx.color);
    grad.addColorStop(1, 'rgba(255, 251, 235, 0.95)');
    ctx.globalAlpha = Math.max(0, t) * 0.35;
    ctx.fillStyle = fx.color;
    ctx.fillRect(0, -width * 2.2, len, width * 4.4);
    ctx.globalAlpha = Math.max(0, t) * 0.9;
    ctx.fillStyle = grad;
    ctx.fillRect(0, -width * 0.55, len, width * 1.1);
    ctx.globalAlpha = Math.max(0, t);
    ctx.fillStyle = '#fff7ed';
    ctx.fillRect(0, -width * 0.16, len, width * 0.32);
    ctx.restore();
  } else if (fx.type === 'quake') {
    // Yer sarsıntısı: merkezden dışa çatlayan zemin ve toz bulutu.
    const r = fx.radius || 180;
    const grow = 0.25 + (1 - t) * 0.95;
    ctx.strokeStyle = fx.color;
    ctx.lineCap = 'round';
    for (let i = 0; i < 11; i += 1) {
      const a = (i / 11) * Math.PI * 2 + 0.35;
      const reach = r * grow * (0.55 + (i % 4) * 0.12);
      ctx.globalAlpha = Math.max(0, t) * 0.8;
      ctx.lineWidth = 2.6 * t + 0.6;
      ctx.beginPath();
      ctx.moveTo(fx.x + Math.cos(a) * r * 0.06, fx.y + Math.sin(a) * r * 0.03);
      for (let s = 1; s <= 4; s += 1) {
        const f = s / 4;
        const wobble = Math.sin(i * 2.3 + s * 1.7) * r * 0.04;
        ctx.lineTo(
          fx.x + Math.cos(a + wobble * 0.02) * reach * f,
          fx.y + Math.sin(a + wobble * 0.02) * reach * f * 0.5,
        );
      }
      ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, t) * 0.25;
    ctx.fillStyle = fx.color;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, r * grow, r * grow * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = Math.max(0, t) * 0.35;
    ctx.fillStyle = '#d6d3d1';
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + fx.x * 0.01;
      ctx.beginPath();
      ctx.arc(fx.x + Math.cos(a) * r * grow * 0.85, fx.y + Math.sin(a) * r * grow * 0.4, 2 + (1 - t) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fx.type === 'beam') {
    // Gökten inen ışık sütunu ve yerde açılan halka.
    const r = fx.radius || 120;
    const column = ctx.createLinearGradient(fx.x, fx.y - 520, fx.x, fx.y);
    column.addColorStop(0, 'rgba(254, 243, 199, 0)');
    column.addColorStop(0.45, 'rgba(254, 243, 199, 0.45)');
    column.addColorStop(1, fx.color);
    ctx.fillStyle = column;
    ctx.globalAlpha = Math.max(0, t) * 0.8;
    ctx.beginPath();
    ctx.moveTo(fx.x - r * 0.35, fx.y - 520);
    ctx.lineTo(fx.x + r * 0.35, fx.y - 520);
    ctx.lineTo(fx.x + r * 0.75, fx.y);
    ctx.lineTo(fx.x - r * 0.75, fx.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = Math.max(0, t);
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, r * (0.6 + (1 - t) * 0.5), r * 0.34 * (0.6 + (1 - t) * 0.5), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.type === 'vortex') {
    // Girdap: içe doğru kıvrılan yaylar ve merkezde koyu çekirdek.
    const r = fx.radius || 160;
    const spin = (1 - t) * Math.PI * 3;
    ctx.strokeStyle = fx.color;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 4; arm += 1) {
      ctx.globalAlpha = Math.max(0, t) * 0.75;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let s = 0; s <= 22; s += 1) {
        const f = s / 22;
        const radius = r * (1 - f * 0.82);
        const a = spin + arm * (Math.PI / 2) + f * Math.PI * 2.4;
        const x = fx.x + Math.cos(a) * radius;
        const y = fx.y + Math.sin(a) * radius * 0.55;
        if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, t) * 0.5;
    ctx.fillStyle = fx.color;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 10 + (1 - t) * 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.type === 'shock') {
    // Yer sarsıntısı: yerde genişleyen elips + toz halkası.
    const r = fx.radius || 140;
    const grow = 0.35 + (1 - t) * 0.85;
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 3.4 * t + 1;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, r * grow, r * grow * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, t) * 0.28;
    ctx.fillStyle = fx.color;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, r * grow * 0.9, r * grow * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHuntSpots(ctx, game, left, right, top, bottom) {
  const spots = spotsFor(game.sceneId);
  if (!spots.length) return;
  const known = game.player?.progress?.spots || {};
  for (const spot of spots) {
    if (spot.x + spot.radius < left || spot.x - spot.radius > right
      || spot.y + spot.radius < top || spot.y - spot.radius > bottom) continue;
    const seen = !!known[spot.id];
    const seed = spot.id.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
    ctx.save();
    // Zemin lekesi: uzaktan belli belirsiz, yakında alanın karakterini hissettirir.
    const grad = ctx.createRadialGradient(spot.x, spot.y, 12, spot.x, spot.y, spot.radius);
    grad.addColorStop(0, spot.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = seen ? 0.18 : 0.1;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, spot.radius, spot.radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = seen ? 0.65 : 0.35;
    ctx.strokeStyle = spot.color;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([7, 11]);
    ctx.lineDashOffset = -game.time * 9;
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, spot.radius * 0.82, spot.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Tema izleri: kemik (çöp), altın parıltısı, rün (özel eşya).
    for (let i = 0; i < 10; i += 1) {
      const angle = i * 2.399 + (seed % 13) * 0.3;
      const radius = spot.radius * (0.2 + ((i * 37 + seed) % 55) / 100);
      const x = spot.x + Math.cos(angle) * radius;
      const y = spot.y + Math.sin(angle) * radius * 0.58;
      ctx.globalAlpha = seen ? 0.55 : 0.3;
      const theme = spot.theme === 'mixed' ? (i % 2 ? 'trash' : 'gold') : spot.theme;
      if (theme === 'trash') {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x - 3, y - 2);
        ctx.lineTo(x + 3, y + 2);
        ctx.moveTo(x - 3, y + 2);
        ctx.lineTo(x + 3, y - 2);
        ctx.stroke();
      } else if (theme === 'gold') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = spot.color;
        ctx.beginPath();
        ctx.moveTo(x, y - 3);
        ctx.lineTo(x + 2.4, y);
        ctx.lineTo(x, y + 3);
        ctx.lineTo(x - 2.4, y);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (seen) {
      ctx.globalAlpha = 0.9;
      ctx.font = '600 9px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = spot.name.toUpperCase();
      const width = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(8, 14, 20, 0.72)';
      ctx.fillRect(spot.x - width / 2, spot.y - spot.radius * 0.62 - 16, width, 13);
      ctx.strokeStyle = spot.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(spot.x - width / 2, spot.y - spot.radius * 0.62 - 16, width, 13);
      ctx.fillStyle = spot.color;
      ctx.fillText(label, spot.x, spot.y - spot.radius * 0.62 - 9.5);
    }
    ctx.restore();
  }
}

function drawTargetRing(ctx, monster, time, inRange = true) {
  ctx.save();
  ctx.strokeStyle = inRange ? 'rgba(74, 222, 128, 0.9)' : 'rgba(248, 113, 113, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([6, 5]);
  ctx.lineDashOffset = -time * 22;
  ctx.beginPath();
  ctx.ellipse(monster.x, monster.y + 3, monster.radius + 12, (monster.radius + 12) * 0.45, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCombatRange(ctx, game, player) {
  const target = player.target;
  if (!target || target.dead) return;
  const stats = player.stats;
  const distance = Math.hypot(target.x - player.x, target.y - player.y);
  const inRange = distance <= stats.range + target.radius;
  const color = inRange ? 'rgba(74, 222, 128, 0.5)' : 'rgba(248, 113, 113, 0.45)';

  ctx.save();
  ctx.fillStyle = inRange ? 'rgba(74, 222, 128, 0.045)' : 'rgba(248, 113, 113, 0.045)';
  ctx.beginPath();
  ctx.arc(player.x, player.y, stats.range, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([9, 8]);
  ctx.lineDashOffset = -game.time * 26;
  ctx.beginPath();
  ctx.arc(player.x, player.y, stats.range, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y - 8);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.restore();
}

function drawBumpMarker(ctx, bump) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, bump.life / bump.maxLife);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  const s = 6;
  ctx.beginPath();
  ctx.moveTo(bump.x - s, bump.y - s);
  ctx.lineTo(bump.x + s, bump.y + s);
  ctx.moveTo(bump.x + s, bump.y - s);
  ctx.lineTo(bump.x - s, bump.y + s);
  ctx.stroke();
  ctx.restore();
}

export function renderScene(ctx, game) {
  const { camera, canvas, dpr } = game;
  // Vuruş vurgusu: kamera kısa süre yakınlaşır. Yönsüz olduğu için sarsıntıyla
  // çakışmaz; "Hareketi azalt" açıksa hiç uygulanmaz.
  const punch = setting('reducedMotion') ? 0 : punchScale(game.camPunch);
  const zoom = (game.zoom || VIEW_ZOOM) * (1 + punch);
  setChunkScene(game.sceneId || 'town');
  // Dünya, kamera yakınlaşmasıyla birlikte çizilir: karakterler, dekorlar ve
  // döşemeler aynı oranda büyür. Pikseller keskin kalsın diye yumuşatma kapalı.
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, camera.w, camera.h);
  ctx.fillStyle = '#0a1118';
  ctx.fillRect(0, 0, camera.w, camera.h);

  // Sarsıntı artık açık/kapalı değil 0–1 yoğunluk: 0,3 migren hastası için de
  // oynanabilir kalır, 1 tam şiddet. "Hareketi azalt" her durumda kapatır.
  // Ölçek, tavan ve karesel sönüm tek yerde: systems/shake.js.
  const shakeSetting = Number(setting('screenShake'));
  const shakeIntensity = Number.isFinite(shakeSetting) ? clamp(shakeSetting, 0, 1) : 1;
  const shakeAllowed = shakeIntensity > 0 && !setting('reducedMotion');
  const shake = shakeAllowed ? shakeStrength(game.camShake, shakeIntensity) : 0;
  const shakeX = shake ? (Math.random() - 0.5) * shake : 0;
  const shakeY = shake ? (Math.random() - 0.5) * shake : 0;

  ctx.save();
  ctx.translate(Math.round(-camera.x + shakeX), Math.round(-camera.y + shakeY));

  // --- Zemin parçaları: yalnızca görünür alan + 1 parça tampon ---
  const startCx = Math.max(0, Math.floor(camera.x / CHUNK_SIZE) - CHUNK_BUFFER);
  const endCx = Math.min(
    Math.floor((MAP.w - 1) / CHUNK_SIZE),
    Math.floor((camera.x + camera.w) / CHUNK_SIZE) + CHUNK_BUFFER,
  );
  const startCy = Math.max(0, Math.floor(camera.y / CHUNK_SIZE) - CHUNK_BUFFER);
  const endCy = Math.min(
    Math.floor((MAP.h - 1) / CHUNK_SIZE),
    Math.floor((camera.y + camera.h) / CHUNK_SIZE) + CHUNK_BUFFER,
  );
  // Parçalar görünür alandan istendiği sırada kuyruğa girer; boyama bu karede
  // bütçeyle yapılır, boyanmamış parça yer tutucuyla çizilir (R98).
  paintPendingGroundChunks(camera.x + camera.w / 2, camera.y + camera.h / 2);
  for (let cy = startCy; cy <= endCy; cy += 1) {
    for (let cx = startCx; cx <= endCx; cx += 1) {
      const chunk = peekGroundChunk(cx, cy);
      if (chunk) {
        ctx.drawImage(chunk, cx * CHUNK_SIZE, cy * CHUNK_SIZE);
        continue;
      }
      requestGroundChunk(cx, cy);
      drawGroundPlaceholder(ctx, cx, cy);
    }
  }

  const left = camera.x - 140;
  const right = camera.x + camera.w + 140;
  const top = camera.y - 180;
  const bottom = camera.y + camera.h + 180;
  // LOD: figürün görüş merkezine uzaklığı canlı katmanları belirler.
  lodView.x = camera.x + camera.w / 2;
  lodView.y = camera.y + camera.h / 2;
  lodView.hw = camera.w / 2;
  lodView.hh = camera.h / 2;

  drawZoneLabels(ctx, camera);
  drawGates(ctx, game);
  drawPortals(ctx, game, left, right, top, bottom);
  drawDiscoveryMarkers(ctx, game, left, right, top, bottom);
  drawHuntSpots(ctx, game, left, right, top, bottom);
  drawHazards(ctx, game, left, right, top, bottom);
  drawWindupTelegraphs(ctx, game, left, right, top, bottom);
  drawEventMarkers(ctx, game, left, right, top, bottom);

  // Oyuncu yokken de sahne çizilebilir olmalı: karakter değişimi/çıkış arasında
  // `game.player` null olabiliyor ve eskiden `player.target` okunup çöküyordu.
  const player = game.player;
  const target = player && player.target && !player.target.dead ? player.target : null;
  if (target) {
    drawCombatRange(ctx, game, player);
    const distance = Math.hypot(target.x - player.x, target.y - player.y);
    drawTargetRing(ctx, target, game.time, distance <= player.stats.range + target.radius);
  }
  if (game.bump) drawBumpMarker(ctx, game.bump);

  if (game.moveMarker && game.moveMarker.life > 0) {
    const marker = game.moveMarker;
    ctx.save();
    ctx.globalAlpha = clamp(marker.life / marker.maxLife, 0, 1) * 0.7;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(marker.x, marker.y, 12, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const drawables = frameDrawables;
  drawables.reset();
  for (const prop of PROPS) {
    if (prop.x < left || prop.x > right || prop.y < top || prop.y > bottom) continue;
    if (prop.type === 'ruinsFloor') continue;
    drawables.push(prop.sortY || prop.y, 'prop', prop);
  }
  for (const npc of NPCS) {
    if (npc.x < left || npc.x > right || npc.y < top || npc.y > bottom) continue;
    drawables.push(npc.y, 'npc', npc);
  }
  for (const monster of game.monsters) {
    if (monster.dead) continue;
    // Başka haritanın yaratıkları çizilmez (kasabada canavar görünmesini engeller).
    if (monster.sceneId && monster.sceneId !== game.sceneId) continue;
    if (monster.x < left || monster.x > right || monster.y < top || monster.y > bottom) continue;
    if (!monster.revealed) continue;
    drawables.push(monster.y, 'monster', monster);
  }
  for (const bot of game.bots.bots) {
    if (bot.state === 'dead') continue;
    // Başka haritadaki botlar çizilmez.
    if (bot.sceneId && bot.sceneId !== game.sceneId) continue;
    if (bot.x < left || bot.x > right || bot.y < top || bot.y > bottom) continue;
    drawables.push(bot.y, 'bot', bot);
  }
  // Çevrimiçi oyuncular: aynı sahnede ve görüş alanında olanlar bot çizicisiyle çizilir.
  for (const remote of game.net?.remotePlayers || []) {
    if (remote.state === 'dead') continue;
    if (remote.sceneId && remote.sceneId !== game.sceneId) continue;
    if (remote.x < left || remote.x > right || remote.y < top || remote.y > bottom) continue;
    drawables.push(remote.y, 'bot', remote);
  }
  if (player) drawables.push(player.y, 'player', player);

  for (const entry of drawables.sort()) {
    if (entry.kind === 'prop') drawProp(ctx, entry.ref, game.time);
    else if (entry.kind === 'npc') drawNpc(ctx, entry.ref, game.time);
    else if (entry.kind === 'monster') {
      drawMonster(ctx, entry.ref, game.time, target === entry.ref);
      drawMonsterStatus(ctx, entry.ref, game.time);
    } else if (entry.kind === 'bot') drawBot(ctx, entry.ref);
    else if (entry.kind === 'player') {
      // Darbe geri savurması: yönlü 1–2 px kayma. "Hareketi azalt" kapatır.
      const recoil = setting('reducedMotion') ? null : recoilOffset(entry.ref.recoil);
      if (recoil && (recoil.x || recoil.y)) {
        ctx.save();
        ctx.translate(recoil.x, recoil.y);
        drawPlayer(ctx, entry.ref, game.time);
        ctx.restore();
      } else {
        drawPlayer(ctx, entry.ref, game.time);
      }
    }
  }

  // Gece ışıkları: ateşler, meşaleler, kristaller ve portallar çevresini aydınlatır.
  drawNightLights(ctx, game, left, right, top, bottom);

  // Yalnızca görüş alanındaki efektler çizilir (ekran dışı efekt maliyeti sıfır).
  // Mermiler tek tek değil, toplu çizilir: tür+renk+alfa kovası başına tek yol.
  const projectiles = frameProjectiles;
  projectiles.reset();
  for (const fx of game.fx) {
    // Başka sahnede üretilen efekt (ör. arenadaki dünya bossu) çizilmez.
    if (fx.sceneId && fx.sceneId !== game.sceneId) continue;
    const fxX = fx.fromX !== undefined ? (fx.fromX + fx.toX) / 2 : fx.x;
    const fxY = fx.fromY !== undefined ? (fx.fromY + fx.toY) / 2 : fx.y;
    if (fxX < left - 220 || fxX > right + 220 || fxY < top - 220 || fxY > bottom + 220) continue;
    if (isProjectile(fx)) {
      projectiles.push(fx);
      continue;
    }
    drawFx(ctx, fx);
  }
  drawProjectiles(ctx, projectiles.list);

  // hasar sayıları
  for (const text of game.floatingTexts) {
    if (text.sceneId && text.sceneId !== game.sceneId) continue;
    if (text.x < left || text.x > right || text.y < top || text.y > bottom + 160) continue;
    const alpha = clamp(text.life / text.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = text.crit ? '800 12px "Segoe UI", sans-serif' : '700 9px "Segoe UI", sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(3, 7, 11, 0.9)';
    ctx.strokeText(text.text, text.x, text.y);
    ctx.fillStyle = text.color;
    ctx.fillText(text.text, text.x, text.y);
    if (text.crit) {
      ctx.font = '700 6.5px "Segoe UI", sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText('KRİTİK!', text.x, text.y - 10);
    }
    ctx.restore();
  }

  drawQuestMarker(ctx, game);

  if (game.interactPrompt) drawInteractPrompt(ctx, game.interactPrompt, game.time);

  ctx.restore();

  // --- Atmosfer: gün saatine göre ışık, renk ve parçacıklar ---
  const hour = game.hour ?? 12;
  frameSize.w = camera.w;
  frameSize.h = camera.h;
  let night = 0;
  if (hour >= 20 || hour < 5) night = 0.4;
  else if (hour >= 18) night = ((hour - 18) / 2) * 0.4;
  else if (hour < 7) night = ((7 - hour) / 2) * 0.4;
  if (night > 0) {
    ctx.globalAlpha = night;
    ctx.fillStyle = atmosphereGradients.get(ctx, 'night', frameSize, NIGHT_GRADIENT);
    ctx.fillRect(0, 0, camera.w, camera.h);
    ctx.globalAlpha = 1;
  } else {
    // Gün doğumu / gün batımı sıcak ışığı + yumuşak güneş parıltısı
    let warm = 0;
    let warmName = 'warm-dusk';
    let warmSpec = WARM_DUSK_GRADIENT;
    if (hour >= 16.5 && hour < 19.5) {
      warm = ((hour - 16.5) / 3) * 0.22;
    } else if (hour >= 5.5 && hour < 8.5) {
      warm = ((8.5 - hour) / 3) * 0.18;
      warmName = 'warm-dawn';
      warmSpec = WARM_DAWN_GRADIENT;
    }
    if (warm > 0) {
      ctx.globalAlpha = warm;
      ctx.fillStyle = atmosphereGradients.get(ctx, warmName, frameSize, warmSpec);
      ctx.fillRect(0, 0, camera.w, camera.h);
      ctx.globalAlpha = 1;
    }
    if (hour >= 8 && hour <= 17) {
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = atmosphereGradients.get(ctx, 'sun', frameSize, SUN_GRADIENT);
      ctx.fillRect(0, 0, camera.w, camera.h * 0.55);
      ctx.globalAlpha = 1;
    }
  }

  const zoneId = game.currentRegion ? game.currentRegion() : 'wilds';
  const regionTint = REGION_TINT[zoneId];
  if (regionTint) {
    ctx.fillStyle = regionTint;
    ctx.fillRect(0, 0, camera.w, camera.h);
  }

  drawLightShafts(ctx, game, camera);
  drawAmbient(ctx, game);
  drawWeather(ctx, game, camera);

  if (game.events?.bloodmoon) {
    ctx.fillStyle = `rgba(120, 10, 20, ${0.16 + Math.sin(game.time * 2) * 0.04})`;
    ctx.fillRect(0, 0, camera.w, camera.h);
  }

  ctx.fillStyle = atmosphereGradients.get(ctx, 'vignette', frameSize, VIGNETTE_GRADIENT);
  ctx.fillRect(0, 0, camera.w, camera.h);

  if (player && !player.dead && player.hp / player.stats.maxHp < 0.3) {
    const pulse = 0.14 + Math.sin(game.time * 5) * 0.05;
    ctx.fillStyle = `rgba(180, 20, 30, ${pulse})`;
    ctx.fillRect(0, 0, camera.w, camera.h);
  }

  // Hasar anında ekranın kenarları kızarır: darbenin yönü olmasa da ağırlığı hissedilir.
  if (game.hurtFlash > 0.01) {
    const flash = clamp(game.hurtFlash, 0, 1);
    ctx.globalAlpha = 0.55 * flash;
    ctx.fillStyle = atmosphereGradients.get(ctx, 'hurt', frameSize, HURT_GRADIENT);
    ctx.fillRect(0, 0, camera.w, camera.h);
    ctx.globalAlpha = 1;
  }
}

/** Gece yoğunluğu (0 = gündüz, 1 = tam gece). */
function nightFactor(hour) {
  if (hour >= 20 || hour < 5) return 1;
  if (hour >= 18) return (hour - 18) / 2;
  if (hour < 7) return (7 - hour) / 2;
  return 0;
}

const LIGHT_PROPS = {
  campfire: { r: 118, color: '255, 176, 96', flicker: 0.18 },
  brazier: { r: 92, color: '255, 156, 84', flicker: 0.16 },
  torch: { r: 88, color: '255, 186, 110', flicker: 0.2 },
  stoneLantern: { r: 104, color: '255, 198, 126', flicker: 0.06 },
  pagoda: { r: 128, color: '255, 206, 138', flicker: 0.04 },
  gatehouse: { r: 84, color: '255, 188, 120', flicker: 0.04 },
  lavaCrack: { r: 112, color: '255, 122, 60', flicker: 0.1 },
  crystal: { r: 96, color: '125, 211, 252', flicker: 0.08 },
  fountain: { r: 80, color: '147, 197, 253', flicker: 0.04 },
  statue: { r: 70, color: '186, 230, 253', flicker: 0.03 },
};

function hexToRgbList(hex) {
  const value = typeof hex === 'string' ? hex.trim() : '';
  if (!value.startsWith('#') || value.length < 7) return '125, 211, 252';
  const r = parseInt(value.slice(1, 3), 16);
  const g = parseInt(value.slice(3, 5), 16);
  const b = parseInt(value.slice(5, 7), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return '125, 211, 252';
  return `${r}, ${g}, ${b}`;
}

/** Gece ışık havuzları: sıcak ateş ve portal parıltıları. */
function drawNightLights(ctx, game, left, right, top, bottom) {
  const night = nightFactor(game.hour ?? 12);
  if (night <= 0.06) return;
  const time = game.time;
  const lights = frameLights;
  lights.reset();
  for (const prop of PROPS) {
    const conf = LIGHT_PROPS[prop.type];
    if (!conf) continue;
    if (prop.x < left || prop.x > right || prop.y < top || prop.y > bottom) continue;
    const flicker = 1 + Math.sin(time * 6 + prop.x * 0.13) * conf.flicker;
    lights.push(prop.x, prop.y - (prop.type === 'campfire' ? 6 : 10), conf.r * flicker, conf.color);
  }
  for (const npc of NPCS) {
    if (npc.role !== 'rest') continue;
    if (npc.x < left || npc.x > right || npc.y < top || npc.y > bottom) continue;
    lights.push(npc.x, npc.y - 8, 128, '255, 176, 96');
  }
  for (const portal of PORTALS) {
    if (portal.x < left || portal.x > right || portal.y < top || portal.y > bottom) continue;
    lights.push(portal.x, portal.y - 12, 76, hexToRgbList(portal.color));
  }
  // Oyuncunun kendi feneri: gece karakter her zaman okunaklı kalır.
  if (game.player) {
    lights.push(game.player.x, game.player.y - 18, 108, '180, 214, 255', 0.6);
  }
  if (!lights.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const light of lights.list) {
    const strength = light.strength * night;
    const gradient = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.r);
    gradient.addColorStop(0, `rgba(${light.color}, ${0.24 * strength})`);
    gradient.addColorStop(0.45, `rgba(${light.color}, ${0.1 * strength})`);
    gradient.addColorStop(1, `rgba(${light.color}, 0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(light.x, light.y, light.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- Hava / parçacıklar ----------
const AMBIENT = {
  town: { count: 12, kind: 'dust', color: '#fde68a' },
  forest: { count: 26, kind: 'petal', color: '#f0c2ce' },
  ruins: { count: 16, kind: 'dust', color: '#c4b5fd' },
  ash: { count: 22, kind: 'ember', color: '#fb923c' },
  frost: { count: 38, kind: 'snow', color: '#e0f2fe' },
  sanctum: { count: 18, kind: 'dust', color: '#c084fc' },
  krypt: { count: 12, kind: 'dust', color: '#a5b4fc' },
  lair: { count: 16, kind: 'dust', color: '#d6c8a8' },
};

/** Sahneye özel hafif parçacık katmanı (yaprak, kar, kor, toz). */
function drawAmbient(ctx, game) {
  const conf = AMBIENT[game.sceneId];
  if (!conf) return;
  const { camera } = game;
  const t = game.time;
  const wrap = (value, size) => ((value % size) + size) % size;
  ctx.save();
  for (let i = 0; i < conf.count; i += 1) {
    const driftX = conf.kind === 'snow' ? 14 : conf.kind === 'ember' ? 8 : 24;
    const driftY = conf.kind === 'snow' ? 26 : conf.kind === 'ember' ? -18 : 10;
    const x = wrap(i * 137.3 + t * driftX + Math.sin(t * 0.7 + i) * 26, camera.w + 60) - 30;
    const y = wrap(i * 79.1 + t * driftY + Math.cos(t * 0.5 + i * 1.7) * 18, camera.h + 60) - 30;
    ctx.globalAlpha = conf.kind === 'dust' ? 0.2 + Math.sin(t + i) * 0.07 : 0.5;
    ctx.fillStyle = conf.color;
    if (conf.kind === 'leaf' || conf.kind === 'petal') {
      ctx.beginPath();
      ctx.ellipse(x, y, 3.2, 1.6, t * 1.2 + i, 0, Math.PI * 2);
      ctx.fill();
    } else if (conf.kind === 'ember') {
      ctx.globalAlpha *= 0.55;
      ctx.fillRect(x - 2, y - 2, 6, 6);
      ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.55);
      ctx.fillRect(x, y, 2, 2);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, conf.kind === 'snow' ? 1.6 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Gece ateş böcekleri: orman ve kadim alanda hafif yeşil parıltılar.
  const night = nightFactor(game.hour ?? 12);
  if (night > 0.2 && (game.sceneId === 'forest' || game.sceneId === 'sanctum')) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i += 1) {
      const x = wrap(i * 211.7 + Math.sin(t * 0.6 + i) * 60 + t * 6, camera.w + 80) - 40;
      const y = wrap(i * 97.3 + Math.cos(t * 0.5 + i * 2.1) * 40, camera.h + 80) - 40;
      const glow = 0.35 + 0.35 * Math.sin(t * 2.4 + i * 1.3);
      ctx.globalAlpha = glow * night;
      ctx.fillStyle = '#d9f99d';
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = glow * night * 0.22;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

// ---------- Dünya işaretleri ----------
const LIGHT_SHAFTS = {
  town: { color: '255, 238, 198', alpha: 0.05, count: 3 },
  forest: { color: '204, 255, 178', alpha: 0.075, count: 6 },
  ruins: { color: '206, 178, 255', alpha: 0.06, count: 5 },
  ash: { color: '255, 170, 110', alpha: 0.06, count: 5 },
  frost: { color: '198, 232, 255', alpha: 0.075, count: 5 },
  sanctum: { color: '240, 208, 255', alpha: 0.065, count: 4 },
};

// Huzme gradyanları sahne başına sabit: geometri yerel çerçevede kurulur,
// şiddet `globalAlpha` ile verilir; kare başına gradyan yok.
const LIGHT_SHAFT_SPECS = Object.fromEntries(Object.entries(LIGHT_SHAFTS).map(([id, conf]) => [
  id,
  Array.from({ length: conf.count }, (_, i) => {
    const lean = 150 + (i % 2) * 60;
    return {
      key: `${id}-${i}`,
      lean,
      build: (ctx, size) => {
        const gradient = ctx.createLinearGradient(0, 0, lean, size.h);
        gradient.addColorStop(0, `rgba(${conf.color}, 1)`);
        gradient.addColorStop(0.5, `rgba(${conf.color}, 0.42)`);
        gradient.addColorStop(1, `rgba(${conf.color}, 0)`);
        return gradient;
      },
    };
  }),
]));

/**
 * Ağaçların arasından süzülen ışık huzmeleri. Ekran uzayında, katmanlı
 * gradyanlarla çizilir; gündüz güçlü, gece neredeyse kaybolur.
 */
function drawLightShafts(ctx, game, camera) {
  if (!setting('lightShafts') || setting('reducedMotion')) return;
  const conf = LIGHT_SHAFTS[game.sceneId];
  const specs = LIGHT_SHAFT_SPECS[game.sceneId];
  if (!conf || !specs) return;
  const night = nightFactor(game.hour ?? 12);
  const strength = conf.alpha * (1 - night * 0.88);
  if (strength <= 0.006) return;
  const t = game.time;
  const span = camera.w + 340;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < conf.count; i += 1) {
    const spec = specs[i];
    const drift = Math.sin(t * 0.16 + i * 1.9) * 24;
    const baseX = ((i * 317 + 70) % span) - 150 + drift;
    const width = 44 + (i % 3) * 24;
    // Huzme yerel çerçevede çizilir: gradyan kaymadan bağımsız, boyut başına
    // bir kez kurulur. Şiddet globalAlpha'dan gelir.
    ctx.save();
    ctx.translate(baseX, 0);
    ctx.globalAlpha = strength;
    ctx.fillStyle = atmosphereGradients.get(ctx, spec.key, frameSize, spec);
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(width, -24);
    ctx.lineTo(width + spec.lean, camera.h);
    ctx.lineTo(spec.lean, camera.h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawZoneLabels(ctx, camera) {
  for (const zone of Object.values(ZONES)) {
    if (zone.x > camera.x + camera.w + 400 || zone.x + zone.w < camera.x - 400) continue;
    if (zone.y > camera.y + camera.h + 400 || zone.y + zone.h < camera.y - 400) continue;
    const cx = zone.x + zone.w / 2;
    const cy = zone.y + 60;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(224, 240, 255, 0.075)';
    ctx.font = '700 28px "Segoe UI", sans-serif';
    ctx.fillText(zone.label, cx, cy);
    ctx.fillStyle = 'rgba(210, 232, 250, 0.06)';
    ctx.font = '600 10px "Segoe UI", sans-serif';
    ctx.fillText(zone.sub, cx, cy + 16);
    ctx.restore();
  }
}

function drawGates(ctx, game) {
  for (const gate of GATES) {
    const open = isGateOpen(gate.id);
    const cx = gate.x + gate.w / 2;
    const cy = gate.y + gate.h / 2;
    ctx.save();
    if (open) {
      ctx.strokeStyle = `${gate.seal}55`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 10]);
      ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);
      ctx.setLineDash([]);
      ctx.fillStyle = `${gate.seal}18`;
      ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
      ctx.textAlign = 'center';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillStyle = `${gate.seal}cc`;
      ctx.fillText(`${gate.name} · AÇIK`, cx, gate.axis === 'h' ? gate.y - 10 : cy);
    } else {
      const pulse = 0.25 + Math.sin(game.time * 2.2) * 0.08;
      ctx.fillStyle = `${gate.seal}${Math.round(pulse * 255).toString(16).padStart(2, '0')}`;
      ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
      ctx.strokeStyle = gate.seal;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -game.time * 18;
      ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);
      ctx.setLineDash([]);
      ctx.textAlign = 'center';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#fecaca';
      const label = `${gate.name} · MÜHÜRLÜ`;
      ctx.strokeStyle = 'rgba(4, 8, 12, 0.85)';
      ctx.lineWidth = 3;
      const tx = cx;
      const ty = gate.axis === 'h' ? gate.y - 12 : cy;
      ctx.strokeText(label, tx, ty);
      ctx.fillText(label, tx, ty);
    }
    ctx.restore();
  }
}

function drawPortals(ctx, game, left, right, top, bottom) {
  const player = game.player;
  for (const portal of PORTALS) {
    // Gizli inler ışık sütunu çizmez; kaya ağzı dekorun kendisindedir.
    if (portal.kind === 'lair') continue;
    if (portal.x < left || portal.x > right || portal.y < top || portal.y > bottom) continue;
    const open = isPortalOpen(portal);
    const active = portal.kind === 'waystone'
      ? (player?.progress?.waystones || []).includes(portal.id.replace(/^w_/, ''))
      : open;
    const near = player && Math.hypot(player.x - portal.x, player.y - portal.y) < 190;
    const color = active ? (portal.color || '#7dd3fc') : '#f87171';
    const pulse = 0.42 + Math.sin(game.time * 2.6 + portal.x * 0.01) * 0.14;

    ctx.save();
    // Zemin halkası
    ctx.globalAlpha = near ? 0.55 : 0.3;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(portal.x, portal.y + 12, portal.radius * 0.85, portal.radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Yükselen ışık sütunu
    if (portal.kind !== 'waystone') {
      const grad = ctx.createLinearGradient(portal.x, portal.y - 90, portal.x, portal.y + 12);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `${color}55`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(portal.x, portal.y - 34, portal.radius * 0.7, 64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `${color}${active ? 'cc' : '77'}`;
      ctx.lineWidth = 2;
      ctx.setLineDash([9, 7]);
      ctx.lineDashOffset = -game.time * 22;
      ctx.beginPath();
      ctx.ellipse(portal.x, portal.y + 12, portal.radius * 0.85, portal.radius * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Yörüngede dolaşan kıvılcımlar: açık kapı canlı görünür.
      if (active) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i += 1) {
          const a = game.time * 1.35 + i * (Math.PI / 2);
          const sparkX = portal.x + Math.cos(a) * portal.radius * 0.85;
          const sparkY = portal.y + Math.sin(a) * portal.radius * 0.34 - 16 - Math.sin(game.time * 2 + i) * 5;
          ctx.globalAlpha = 0.45 + 0.3 * Math.sin(game.time * 3 + i * 1.7);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(sparkX, sparkY, 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha *= 0.35;
          ctx.beginPath();
          ctx.arc(sparkX, sparkY, 5.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Taş / dikilitaş gövdesi
    if (portal.kind === 'waystone') {
      ctx.fillStyle = '#3f4d5c';
      ctx.beginPath();
      ctx.moveTo(portal.x - 14, portal.y + 12);
      ctx.lineTo(portal.x - 8, portal.y - 40);
      ctx.lineTo(portal.x + 8, portal.y - 40);
      ctx.lineTo(portal.x + 14, portal.y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(portal.x, portal.y - 32);
      ctx.lineTo(portal.x + 6, portal.y - 18);
      ctx.lineTo(portal.x, portal.y - 4);
      ctx.lineTo(portal.x - 6, portal.y - 18);
      ctx.closePath();
      ctx.stroke();
    }

    // Simge + etiket
    ctx.textAlign = 'center';
    ctx.globalAlpha = near ? 1 : 0.8;
    ctx.font = '700 20px "Segoe UI", sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(portal.icon || '◆', portal.x, portal.y - 58 + Math.sin(game.time * 2 + portal.x) * 3);

    // Etiketler yalnızca yaklaşınca veya kapı kilitliyken okunur;
    // uzaktan ekranı yazıyla doldurmaz. Etkileşim ipucu alt köşede zaten var.
    const showLabel = near || !active || portal.kind === 'waystone';
    if (showLabel) {
      ctx.font = near ? '700 12px "Segoe UI", sans-serif' : '700 10px "Segoe UI", sans-serif';
      ctx.globalAlpha = near ? 1 : 0.6;
      ctx.fillStyle = active ? '#e8f4ff' : '#fecaca';
      ctx.strokeStyle = 'rgba(4, 8, 12, 0.85)';
      ctx.lineWidth = 3;
      const label = `${portal.name}${active ? '' : ' · MÜHÜRLÜ'}`;
      ctx.strokeText(label, portal.x, portal.y - 76);
      ctx.fillText(label, portal.x, portal.y - 76);
      if (!active && portal.requires) {
        ctx.font = '600 10px "Segoe UI", sans-serif';
        ctx.fillStyle = '#fca5a5';
        ctx.strokeText(portal.requires.label, portal.x, portal.y - 62);
        ctx.fillText(portal.requires.label, portal.x, portal.y - 62);
      }
    }
    ctx.restore();
  }
}

function drawDiscoveryMarkers(ctx, game, left, right, top, bottom) {
  const player = game.player;
  if (!player) return;
  for (const site of DISCOVERY_SITES) {
    // Yalnızca bu sahnenin keşif noktaları gösterilir; başka haritaların
    // mezarları/mahzenleri burada görünmez.
    if ((site.scene || site.region) !== game.sceneId) continue;
    if (site.x < left || site.x > right || site.y < top || site.y > bottom) continue;
    const found = hasDiscovered(player, site.id);
    const type = SITE_TYPES[site.type];
    const isNearest = game.exploration?.nearest === site;
    const pulse = 0.55 + Math.sin(game.time * 2.4 + site.x * 0.01) * 0.2;
    ctx.save();
    ctx.globalAlpha = found ? 0.22 : 0.9;
    ctx.strokeStyle = type.color;
    ctx.fillStyle = `${type.color}33`;
    ctx.lineWidth = isNearest ? 3 : 2;
    ctx.beginPath();
    ctx.arc(site.x, site.y, isNearest ? 20 + pulse * 4 : 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!found) {
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(site.x, site.y, 30 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.textAlign = 'center';
      ctx.font = '600 9px "Segoe UI", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = 'rgba(4, 8, 12, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(type.label, site.x, site.y - 26);
      ctx.fillText(type.label, site.x, site.y - 26);
    }
    ctx.restore();
  }
}

function drawHazards(ctx, game, left, right, top, bottom) {
  if (!game.hazards) return;
  for (const hazard of game.hazards) {
    if (hazard.sceneId && hazard.sceneId !== game.sceneId) continue;
    if (hazard.x < left || hazard.x > right || hazard.y < top || hazard.y > bottom) continue;
    const delay = Math.max(0, hazard.delay || 0);
    const alpha = delay > 0 ? 0.12 : 0.26 + Math.sin(game.time * 5) * 0.06;
    ctx.save();
    ctx.fillStyle = hazard.color || '#fb923c';
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = Math.min(1, alpha * 2.4);
    ctx.strokeStyle = hazard.color || '#fb923c';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -game.time * 20;
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWindupTelegraphs(ctx, game, left, right, top, bottom) {
  for (const monster of game.monsters) {
    if (monster.dead || !monster.windup) continue;
    if (monster.sceneId && monster.sceneId !== game.sceneId) continue;
    const w = monster.windup;
    if (w.x < left - 300 || w.x > right + 300 || w.y < top - 300 || w.y > bottom + 300) continue;
    const progress = clamp(1 - w.t / Math.max(0.001, w.total), 0, 1);
    // Renk körlüğü: saldırı türü desenle de ayrılır. Kırmızı tonu tek başına
    // ayırt edilemediğinde hücum şeridi, koni ve daire birbirine karışıyordu.
    const patterns = setting('telegraphShapes') === true;
    ctx.save();
    ctx.globalAlpha = 0.25 + progress * 0.5;
    if (w.kind === 'charge') {
      // Hücum hattı: telegraph uzunluğu yaratığın gerçek hücum menzili kadar.
      const angle = Math.atan2(w.aimY - w.y, w.aimX - w.x);
      const length = monster.chargeRange || 340;
      ctx.translate(w.x, w.y);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(248, 113, 113, 0.22)';
      ctx.fillRect(0, -(monster.radius + 4), length, (monster.radius + 4) * 2);
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(0, -(monster.radius + 4), length, (monster.radius + 4) * 2);
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(254, 202, 202, ${progress * 0.5})`;
      ctx.fillRect(0, -(monster.radius + 4), length * progress, (monster.radius + 4) * 2);
      if (patterns) {
        // Şerit boyunca ilerleyen oklar: "buradan geçme".
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 3;
        ctx.setLineDash([]);
        for (let px = 34; px < length; px += 46) {
          ctx.beginPath();
          ctx.moveTo(px - 13, -11);
          ctx.lineTo(px, 0);
          ctx.lineTo(px - 13, 11);
          ctx.stroke();
        }
      }
    } else if (w.kind === 'volley') {
      // Yaylı büyü konisi: hasar da tam bu koniye düşer (volleyHits).
      const angle = Math.atan2(w.aimY - w.y, w.aimX - w.x);
      const length = (monster.range || 260) + 40;
      ctx.translate(w.x, w.y);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(248, 113, 113, 0.20)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, length, -VOLLEY_SPREAD, VOLLEY_SPREAD);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(254, 202, 202, ${progress * 0.45})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, length * progress, -VOLLEY_SPREAD, VOLLEY_SPREAD);
      ctx.closePath();
      ctx.fill();
      if (patterns) {
        // Yelpaze çizgileri: koni genişliği şeritten ayrılsın.
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 2;
        ctx.setLineDash([]);
        for (const angle of [-VOLLEY_SPREAD, -VOLLEY_SPREAD / 2, 0, VOLLEY_SPREAD / 2, VOLLEY_SPREAD]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
          ctx.stroke();
        }
      }
    } else {
      const radius = w.radius || 100;
      ctx.fillStyle = `rgba(248, 113, 113, ${0.12 + progress * 0.18})`;
      ctx.beginPath();
      ctx.arc(w.x, w.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w.x, w.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(w.x, w.y, radius * progress, 0, Math.PI * 2);
      ctx.stroke();
      if (patterns) {
        // Daireler aynı renkte; iç desen türü ayırır: slam çarpı, zone halka,
        // leap yukarı oklar.
        ctx.save();
        ctx.beginPath();
        ctx.arc(w.x, w.y, radius, 0, Math.PI * 2);
        ctx.clip();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([]);
        if (w.kind === 'slam') {
          const d = radius * 0.7;
          ctx.beginPath();
          ctx.moveTo(w.x - d, w.y - d);
          ctx.lineTo(w.x + d, w.y + d);
          ctx.moveTo(w.x + d, w.y - d);
          ctx.lineTo(w.x - d, w.y + d);
          ctx.stroke();
        } else if (w.kind === 'zone') {
          ctx.setLineDash([7, 7]);
          for (let r = radius * 0.32; r < radius; r += radius * 0.3) {
            ctx.beginPath();
            ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        } else {
          for (const offset of [-0.34, 0, 0.34]) {
            const cx = w.x + offset * radius;
            ctx.beginPath();
            ctx.moveTo(cx - 9, w.y + radius * 0.24);
            ctx.lineTo(cx, w.y - radius * 0.06);
            ctx.lineTo(cx + 9, w.y + radius * 0.24);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
    // Geri sayım: oyuncu alanı ne zaman terk edeceğini sayıyla görür.
    const remain = Math.max(0, w.total - w.t);
    if (w.total >= 0.5) {
      ctx.fillStyle = '#fee2e2';
      ctx.strokeStyle = 'rgba(20, 8, 8, 0.9)';
      ctx.lineWidth = 3;
      ctx.font = '800 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(`${remain.toFixed(1)}s`, w.x, w.y - 8);
      ctx.fillText(`${remain.toFixed(1)}s`, w.x, w.y - 8);
    }
    ctx.restore();
  }

  // Toparlanma penceresi: ağır desenden sonra yaratığın etrafında sönen bir
  // yay belirir. Oyuncu cezalandırma aralığını gizli bir formülden değil,
  // ekrandan okur; yay bitince yeni desen başlayabilir.
  for (const monster of game.monsters) {
    if (monster.dead || !(monster.recover > 0)) continue;
    if (monster.sceneId && monster.sceneId !== game.sceneId) continue;
    if (monster.x < left - 80 || monster.x > right + 80 || monster.y < top - 80 || monster.y > bottom + 80) continue;
    const life01 = clamp(monster.recover / Math.max(0.001, monster.recoverTotal || monster.recover), 0, 1);
    ctx.save();
    ctx.strokeStyle = '#fde68a';
    ctx.globalAlpha = 0.45 + life01 * 0.45;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(monster.x, monster.y, monster.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * life01);
    ctx.stroke();
    ctx.restore();
  }
}

// Durum ikonları: sabit tablo + kare başına sayaç. Sıcak yolda dizi kurulmaz.
const STATUS_ICON_CHARS = ['✦', '❄', '☠', '🩸', '·', '!'];
const STATUS_ICON_COLORS = ['#fde047', '#7dd3fc', '#a3e635', '#f87171', '#a3e635', '#fb7185'];
const statusIconSlots = new Uint8Array(6);

function drawMonsterStatus(ctx, monster, time) {
  const status = monster.status || {};
  let count = 0;
  if (status.stun && status.stun.until > time) statusIconSlots[count++] = 0;
  if (status.slow && status.slow.until > time) statusIconSlots[count++] = 1;
  if (status.poison && status.poison.until > time) statusIconSlots[count++] = 2;
  if (status.bleed && status.bleed.until > time) statusIconSlots[count++] = 3;
  if (monster.dots && monster.dots.length) statusIconSlots[count++] = 4;
  if (monster.enraged) statusIconSlots[count++] = 5;
  if (!count) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 11px "Segoe UI", sans-serif';
  const baseY = monster.y - monster.radius * 2.9 - 16;
  const startX = monster.x - (count - 1) * 6;
  for (let i = 0; i < count; i += 1) {
    const slot = statusIconSlots[i];
    ctx.fillStyle = STATUS_ICON_COLORS[slot];
    ctx.fillText(STATUS_ICON_CHARS[slot], startX + i * 12, baseY);
  }
  ctx.restore();
}

function drawEventMarkers(ctx, game, left, right, top, bottom) {
  const events = game.events?.active || [];
  for (const event of events) {
    if (event.sceneId && event.sceneId !== game.sceneId) continue;
    if (event.x < left || event.x > right || event.y < top || event.y > bottom) continue;
    if (event.kind === 'meteor') {
      ctx.save();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.18)';
      ctx.beginPath();
      ctx.arc(event.x, event.y, event.radius || 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#fed7aa';
      ctx.fillText('KRATER', event.x, event.y - (event.radius || 70) - 8);
      ctx.restore();
    } else if (event.kind === 'wanderer' || event.kind === 'stranger') {
      const bob = Math.sin(game.time * 2) * 2;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(event.x, event.y + 2, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = event.kind === 'stranger' ? '#7c3aed' : '#a16207';
      ctx.beginPath();
      ctx.moveTo(event.x, event.y - 40 + bob);
      ctx.lineTo(event.x + 12, event.y + bob);
      ctx.lineTo(event.x - 12, event.y + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(event.x, event.y - 34 + bob, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(event.name, event.x, event.y - 52 + bob);
      ctx.fillStyle = '#c4b5fd';
      ctx.font = '600 9px "Segoe UI", sans-serif';
      ctx.fillText('E ile konuş', event.x, event.y + 16);
      ctx.restore();
    }
  }
}

/**
 * Rehber görevinin yön işareti: hedef ekrandaysa üstünde süzülen elmas,
 * ekran dışındaysa görüş kenarında yön oku.
 */
function drawQuestMarker(ctx, game) {
  const point = game.questObjective ? game.questObjective() : null;
  if (!point) return;
  const { camera } = game;
  const time = game.time;
  const onScreen = point.x > camera.x - 30 && point.x < camera.x + camera.w + 30
    && point.y > camera.y - 30 && point.y < camera.y + camera.h + 30;

  ctx.save();
  if (onScreen) {
    const bob = Math.sin(time * 3) * 3;
    const y = point.y - 16 + bob;
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(time * 3);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y + 6, 11, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = 'rgba(12, 20, 28, 0.8)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(point.x, y - 8.5);
    ctx.lineTo(point.x + 6, y);
    ctx.lineTo(point.x, y + 8.5);
    ctx.lineTo(point.x - 6, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const cx = camera.x + camera.w / 2;
    const cy = camera.y + camera.h / 2;
    const dx = point.x - cx;
    const dy = point.y - cy;
    const angle = Math.atan2(dy, dx);
    const limitX = camera.w * 0.42;
    const limitY = camera.h * 0.38;
    const scale = Math.min(limitX / Math.max(1, Math.abs(dx)), limitY / Math.max(1, Math.abs(dy)));
    const mx = cx + dx * Math.min(1, scale);
    const my = cy + dy * Math.min(1, scale);
    ctx.translate(mx, my);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.55 + 0.3 * Math.sin(time * 4);
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = 'rgba(12, 20, 28, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, 7);
    ctx.lineTo(-6, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawInteractPrompt(ctx, prompt, time) {
  const bob = Math.sin(time * 4) * 3;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '600 11px "Segoe UI", sans-serif';
  const text = prompt.text;
  const width = ctx.measureText(text).width + 18;
  const x = prompt.x;
  const y = prompt.y - 58 + bob;
  ctx.fillStyle = 'rgba(8, 14, 22, 0.82)';
  roundRect(ctx, x - width / 2, y - 14, width, 20, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * Mini harita yalnızca içinde bulunulan sahneyi gösterir. Başka haritalar,
 * girilmemiş zindanlar ve keşfedilmemiş noktalar burada görünmez.
 */
/**
 * Görünüm ölçümü (yalnızca el ile, `?debug=1`): aynı sahneyi N kare çizip
 * render süresinin yüzdeliklerini döner. Çizim yolunu ve kareyi değiştirmez;
 * oyun döngüsünden çağrılmaz — model/FX adımlarının kabul kapısı için ölçüm.
 */
export function viewBench(game, frames = 300, warmup = 60) {
  if (!game || !game.ctx) return null;
  const count = Math.max(1, Math.floor(Number(frames) || 1));
  const warm = Math.max(0, Math.floor(Number(warmup) || 0));
  const startTime = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  // Ölçüm, oyun döngüsünün kare başını taklit eder: pişirme bütçesi her karede
  // sıfırlanmazsa ilk karede pişen 2 sprite dışındaki her şey "ertelendi"
  // sayılır ve ölçüm gerçek oyunu değil, tükenmiş bütçeyi ölçer.
  for (let i = 0; i < warm; i += 1) {
    modelCache.beginFrame();
    renderScene(game.ctx, game);
  }
  const samples = [];
  for (let i = 0; i < count; i += 1) {
    modelCache.beginFrame();
    const start = startTime();
    renderScene(game.ctx, game);
    samples.push(startTime() - start);
  }
  samples.sort((a, b) => a - b);
  const pick = (q) => samples[Math.min(samples.length - 1, Math.max(0, Math.floor(q * (samples.length - 1))))];
  const avg = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  return { frames: count, warmup: warm, p50: pick(0.5), p95: pick(0.95), max: samples[samples.length - 1], avg };
}

export function renderMinimap(canvas, game) {
  const ctx = canvas.getContext('2d');
  const zone = ZONES[game.sceneId] || Object.values(ZONES)[0];
  const player = game.player;
  if (!zone || !player) return;
  const w = canvas.width;
  const h = canvas.height;
  const radius = 1100;
  const scaleX = w / (radius * 2);
  const scaleY = h / (radius * 2);
  const originX = w / 2 - player.x * scaleX;
  const originY = h / 2 - player.y * scaleY;
  const toX = (x) => originX + x * scaleX;
  const toY = (y) => originY + y * scaleY;
  const visible = (x, y) => Math.abs(x - player.x) <= radius && Math.abs(y - player.y) <= radius;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#071018';
  ctx.fillRect(0, 0, w, h);

  // Yerel zemin ve yollar: tüm harita değil, yalnızca çevren.
  ctx.fillStyle = zone.ground;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (const road of ROADS) {
    if (!visible(road.x, road.y) && !visible(road.x + road.w, road.y + road.h)) continue;
    ctx.fillRect(toX(road.x), toY(road.y), Math.max(1, road.w * scaleX), Math.max(1, road.h * scaleY));
  }

  // Yalnızca keşfedilmiş noktalar; görülmemiş sırlar radarda görünmez.
  for (const site of DISCOVERY_SITES) {
    if ((site.scene || site.region) !== zone.id) continue;
    if (!hasDiscovered(game.player, site.id) || !visible(site.x, site.y)) continue;
    ctx.fillStyle = `${SITE_TYPES[site.type].color}cc`;
    ctx.beginPath();
    ctx.arc(toX(site.x), toY(site.y), 2, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const portal of PORTALS) {
    if (portal.kind === 'lair') continue;
    if (!visible(portal.x, portal.y)) continue;
    const active = portal.kind === 'waystone' ? true : isPortalOpen(portal);
    ctx.fillStyle = active ? (portal.color || '#7dd3fc') : '#ef4444';
    ctx.beginPath();
    ctx.arc(toX(portal.x), toY(portal.y), active ? 2.6 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const monster of game.monsters) {
    if (monster.dead || !monster.revealed) continue;
    if (monster.sceneId && monster.sceneId !== zone.id) continue;
    if (!visible(monster.x, monster.y)) continue;
    ctx.fillStyle = monster.slotBoss ? '#fbbf24' : monster.boss ? '#c084fc' : monster.elite ? '#f59e0b' : '#ef4444';
    const size = monster.boss ? 3.6 : 2;
    ctx.fillRect(toX(monster.x) - size / 2, toY(monster.y) - size / 2, size, size);
  }
  for (const npc of NPCS) {
    if (!visible(npc.x, npc.y)) continue;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(toX(npc.x) - 1.5, toY(npc.y) - 1.5, 3, 3);
  }

  // Çevrimiçi oyuncular: radarda yeşil nokta (botlar değil, gerçek kişiler).
  for (const remote of game.net?.remotePlayers || []) {
    if (remote.sceneId && remote.sceneId !== zone.id) continue;
    if (!visible(remote.x, remote.y)) continue;
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.arc(toX(remote.x), toY(remote.y), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Oyuncu ve bakış yönü.
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, h / 2);
  ctx.lineTo(w / 2 + (player.aimAngle ? Math.cos(player.aimAngle) : 0) * 7, h / 2 + (player.aimAngle ? Math.sin(player.aimAngle) : -1) * 7);
  ctx.stroke();

  // Keşif sisi: radarın dışı karanlık.
  const fog = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.24, w / 2, h / 2, Math.max(w, h) * 0.62);
  fog.addColorStop(0, 'rgba(4, 9, 14, 0)');
  fog.addColorStop(0.7, 'rgba(4, 9, 14, 0.38)');
  fog.addColorStop(1, 'rgba(4, 9, 14, 0.86)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

  ctx.fillStyle = 'rgba(10, 16, 24, 0.8)';
  ctx.fillRect(0, 0, w, 15);
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '600 9px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(zone.label || zone.name, 6, 11);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(190, 214, 235, 0.7)';
  ctx.fillText('YEREL RADAR', w - 6, 11);
}
