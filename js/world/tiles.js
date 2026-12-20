/**
 * Karo (tileset) katmanı.
 *
 * Kenney "Tiny Town" (CC0) 16px döşemeleri piksel-hassas büyütülerek zemin ve
 * yollara uygulanır. Görsel mod `?gfx=classic` ile eski kod çizimine döner;
 * varsayılan `pixel`. Görsel yüklenemezse çizim otomatik eski yönteme düşer.
 */
const SRC = 'assets/kenney/tilemap_packed.png';
export const TILE_SRC = 16; // kaynak karo boyutu
const COLS = 12;

const image = new Image();
let ready = false;
const readyHandlers = [];

image.addEventListener('load', () => {
  ready = true;
  for (const fn of readyHandlers.splice(0)) {
    try {
      fn();
    } catch (err) {
      console.error('Karo katmanı hazırlık hatası', err);
    }
  }
});
image.addEventListener('error', () => {
  console.warn('Karo görseli yüklenemedi, klasik çizime geçildi:', SRC);
});
image.src = SRC;

export function tilesReady() {
  return ready;
}

export function onTilesReady(fn) {
  if (ready) fn();
  else readyHandlers.push(fn);
}

/** Etkin görsel mod: 'pixel' (karo) veya 'classic' (kodla çizim). */
export function graphicsMode() {
  let fromUrl = null;
  try {
    fromUrl = new URLSearchParams(window.location.search).get('gfx');
  } catch {
    fromUrl = null;
  }
  if (fromUrl === 'classic' || fromUrl === 'pixel') return fromUrl;
  try {
    return localStorage.getItem('pixelrealm.gfx') === 'classic' ? 'classic' : 'pixel';
  } catch {
    return 'pixel';
  }
}

/** Karo modunu değiştirir ve sayfayı tazeler (anında geri dönüş için). */
export function toggleGraphicsMode() {
  const next = graphicsMode() === 'pixel' ? 'classic' : 'pixel';
  try {
    localStorage.setItem('pixelrealm.gfx', next);
  } catch {
    /* depolama kapalıysa yalnızca bu oturum için geçerli olur */
  }
  const url = new URL(window.location.href);
  url.searchParams.delete('gfx');
  window.location.replace(url.toString());
}

// Tiny Town karo indeksleri (12 sütun):
// 48-50 koyu taş, 60-62 açık taş, 0-2 çim, 39-41 toprak, 36-38 kum.
// Sahne başına karo seti, döşeme boyu ve palet örtüsü.
// Daha küçük döşeme aralığı: zemin tekrarı ve büyük kare izlenimi azalır.
const BIOMES = {
  town: { tiles: [48, 49, 50], dst: 32, tint: 0.72 },
  forest: { tiles: [0, 1], dst: 32, tint: 0.7 },
  ruins: { tiles: [48, 49, 50], dst: 48, tint: 0.78 },
  ash: { tiles: [39, 40, 41], dst: 32, tint: 0.72 },
  frost: { tiles: [60, 61, 62], dst: 32, tint: 0.7 },
  sanctum: { tiles: [60, 61, 62], dst: 48, tint: 0.78 },
  krypt: { tiles: [48, 49, 50], dst: 48, tint: 0.82 },
};
const DEFAULT_BIOME = { tiles: [48, 49, 50], dst: 48, tint: 0.72 };
const ROADS = { tiles: [39, 40, 41], dst: 32, tint: '#4b4638', tintAlpha: 0.42 };

function biomeFor(zoneId) {
  return BIOMES[zoneId] || DEFAULT_BIOME;
}

/** Deterministik karo varyantı: aynı kare her zaman aynı dokuyu alır. */
function variantAt(x, y, dst, count) {
  const h = (Math.imul(x / dst, 374761393) + Math.imul(y / dst, 668265263)) >>> 0;
  return (h >>> 7) % count;
}

/**
 * Bir dikdörtgeni döşemelerle boyar ve palet örtüsünü uygular.
 * Koordinatlar dünya uzayındadır; `x0,y0` kırpma başlangıcıdır.
 */
// Döşeme görseli hedef boyuta bir kez ölçeklenir: her karo çizimi 1:1 kopya
// olur (kaynak 16px → 32/48px ölçeklemesi kare başına binlerce kez yapılmaz).
const scaledCache = new Map();
function scaledTileset(dst) {
  const cached = scaledCache.get(dst);
  if (cached) return cached;
  const scale = dst / TILE_SRC;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const sg = canvas.getContext('2d');
  sg.drawImage(image, 0, 0, canvas.width, canvas.height);
  scaledCache.set(dst, canvas);
  return canvas;
}

function paintRect(g, set, x0, y0, x1, y1) {
  if (!ready) return false;
  const { tiles, dst } = set;
  const sheet = scaledTileset(dst);
  const startX = Math.floor(x0 / dst) * dst;
  const startY = Math.floor(y0 / dst) * dst;
  g.save();
  g.beginPath();
  g.rect(x0, y0, x1 - x0, y1 - y0);
  g.clip();
  for (let y = startY; y < y1; y += dst) {
    for (let x = startX; x < x1; x += dst) {
      const index = tiles[variantAt(x, y, dst, tiles.length)];
      const sx = (index % COLS) * dst;
      const sy = Math.floor(index / COLS) * dst;
      g.drawImage(sheet, sx, sy, dst, dst, x, y, dst, dst);
    }
  }
  if (set.tintAlpha != null) {
    // Yol gibi sabit tonlu alanlar
    g.globalAlpha = set.tintAlpha;
    g.fillStyle = set.tint;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
  } else {
    // Bölge zemini: döşemeler sahnenin renk atmosferine çekilir.
    g.globalAlpha = set.tint;
    g.fillStyle = set.tintColor;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  g.globalAlpha = 1;
  g.restore();
  return true;
}

/** Bölge zeminini döşemelerle boyar. */
export function paintZoneTiles(g, zone, x0, y0, x1, y1) {
  const biome = biomeFor(zone.id);
  return paintRect(g, { ...biome, tintColor: zone.ground }, x0, y0, x1, y1);
}

/** Yol gövdesini toprak döşemesiyle boyar. */
export function paintRoadTiles(g, x0, y0, x1, y1) {
  return paintRect(g, ROADS, x0, y0, x1, y1);
}
