import { PORTALS, getScene, isPortalOpen } from '../world/world.js';
import { DISCOVERY_SITES, SITE_TYPES } from '../systems/exploration.js';
import { hasDiscovered } from '../systems/progress.js';
import { regionsFor } from '../data/world-regions.js';
import { spotsFor } from '../data/hunt-spots.js';
import { blurPanel, focusPanel, registerPanel } from './panels.js';

const MAP_W = 980;
const MAP_H = 600;
const MAP_PAD = 52;

function formatNumber(value) {
  return String(Math.round(value));
}

/**
 * M tuşuyla açılan dünya haritası.
 *
 * Harita yalnızca içinde bulunulan sahneyi gösterir; fakat o sahnenin iç
 * bölgelerini (Kurtlar Vadisi, Karanlık Orman...), av alanlarını, keşif
 * izlerini, boss'u ve portalları tek bakışta ortaya koyar. Keşfedilmemiş
 * noktalar isimleriyle değil "?" olarak görünür.
 */
export class WorldMapUI {
  constructor(game) {
    this.game = game;
    this.modal = document.getElementById('worldmap-modal');
    this.canvas = document.getElementById('worldmap-canvas');
    this.side = document.getElementById('worldmap-side');
    this.title = document.getElementById('worldmap-title');
    this.subtitle = document.getElementById('worldmap-subtitle');
    this.refreshTimer = 0;
    this.bind();
    registerPanel('worldmap', () => this.close());
  }

  bind() {
    document.getElementById('btn-map')?.addEventListener('click', () => this.toggle());
    this.game.minimap?.addEventListener('click', () => this.open());
  }

  isOpen() {
    return this.modal && !this.modal.classList.contains('hidden');
  }

  open() {
    if (!this.game.player) return;
    focusPanel('worldmap');
    this.modal?.classList.remove('hidden');
    this.render();
    this.centerOnPlayer();
  }

  /** Dar ekranda harita kaydırılabiliyorsa oyuncunun bulunduğu yere odaklan. */
  centerOnPlayer() {
    const frame = this.canvas?.parentElement;
    const player = this.game.player;
    const scene = getScene();
    if (!frame || !player || !scene) return;
    requestAnimationFrame(() => {
      if (frame.scrollWidth <= frame.clientWidth + 4) return;
      const px = (player.x / scene.w) * this.canvas.clientWidth;
      const py = (player.y / scene.h) * this.canvas.clientHeight;
      frame.scrollLeft = Math.max(0, px - frame.clientWidth / 2);
      frame.scrollTop = Math.max(0, py - frame.clientHeight / 2);
    });
  }

  close() {
    this.modal?.classList.add('hidden');
    blurPanel('worldmap');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  update(dt) {
    if (!this.isOpen()) return;
    this.refreshTimer -= dt;
    if (this.refreshTimer > 0) return;
    this.refreshTimer = 0.4;
    this.render();
  }

  render() {
    if (!this.canvas || !this.game.player) return;
    const scene = getScene();
    if (!scene) return;
    if (this.title) this.title.textContent = `${scene.name} · Dünya Haritası`;
    if (this.subtitle) this.subtitle.textContent = scene.sub || 'Bölgeler, av alanları ve keşif izleri';
    this.renderSide(scene);
    this.renderCanvas(scene);
  }

  renderSide(scene) {
    if (!this.side) return;
    const player = this.game.player;
    const regions = regionsFor(scene.id);
    const sites = DISCOVERY_SITES.filter((site) => (site.scene || site.region) === scene.id);
    const huntSpots = spotsFor(scene.id);
    const progress = {
      found: sites.filter((site) => hasDiscovered(player, site.id)).length,
      total: sites.length,
    };
    const rows = regions.map((region) => {
      const regionSites = sites.filter((site) => Math.hypot(site.x - region.x, site.y - region.y) <= region.r + 80);
      const found = regionSites.filter((site) => hasDiscovered(player, site.id)).length;
      const hunts = huntSpots.filter((spot) => Math.hypot(spot.x - region.x, spot.y - region.y) <= region.r + 60).length;
      const countText = regionSites.length ? `${found}/${regionSites.length}` : hunts ? `${hunts} av` : '';
      return `
        <div class="wm-region">
          <span class="wm-dot" style="--tone:${region.color}"></span>
          <div class="wm-region-text">
            <div class="wm-region-top">
              <span class="wm-region-name">${region.name}</span>
              <span class="wm-region-count">${countText}</span>
            </div>
            <div class="wm-region-desc">${region.desc}</div>
          </div>
        </div>
      `;
    }).join('');
    this.side.innerHTML = `
      <div class="wm-side-head">
        <span class="wm-kicker">KEŞİF HARİTASI</span>
        <h3>${scene.name}</h3>
        <p>${scene.sub || ''}</p>
      </div>
      <div class="wm-progress">
        <div><b>${progress.found}/${progress.total}</b> keşif izi</div>
        <div class="wm-bar"><span style="width:${Math.min(100, Math.round((progress.found / Math.max(1, progress.total)) * 100))}%"></span></div>
        <div><b>${regions.length}</b> bölge</div>
      </div>
      <div class="wm-side-label">BÖLGELER</div>
      <div class="wm-regions">${rows}</div>
      <div class="wm-legend">
        <span><i class="wm-lg player"></i> Sen</span>
        <span><i class="wm-lg boss"></i> Son bekçi</span>
        <span><i class="wm-lg unknown"></i> Keşfedilmemiş iz</span>
        <span><i class="wm-lg hunt"></i> Av alanı</span>
      </div>
    `;
  }

  renderCanvas(scene) {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const player = this.game.player;
    const dpr = 2;
    this.canvas.width = MAP_W * dpr;
    this.canvas.height = MAP_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, MAP_W, MAP_H);

    const scale = Math.min(
      (MAP_W - MAP_PAD * 2) / scene.w,
      (MAP_H - MAP_PAD * 2) / scene.h,
    );
    const ox = (MAP_W - scene.w * scale) / 2;
    const oy = (MAP_H - scene.h * scale) / 2;
    const X = (x) => ox + x * scale;
    const Y = (y) => oy + y * scale;

    const bg = ctx.createLinearGradient(0, 0, MAP_W, MAP_H);
    bg.addColorStop(0, '#0b141c');
    bg.addColorStop(1, '#101b25');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    ctx.save();
    ctx.fillStyle = scene.ground || '#18221e';
    ctx.strokeStyle = 'rgba(148, 197, 230, 0.2)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(ox, oy, scene.w * scale, scene.h * scale, 12);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ox + 2, oy + 2, scene.w * scale - 4, scene.h * scale - 4, 10);
    ctx.clip();

    // İç bölgeler: renkli, yumuşak lekeler.
    for (const region of regionsFor(scene.id)) {
      const cx = X(region.x);
      const cy = Y(region.y);
      const radius = region.r * scale;
      const patch = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
      patch.addColorStop(0, `${region.color}33`);
      patch.addColorStop(0.7, `${region.color}1c`);
      patch.addColorStop(1, `${region.color}00`);
      ctx.fillStyle = patch;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `${region.color}66`;
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Yollar: ana yollar geniş, av alanı patikaları ince görünür.
    for (const road of scene.roads || []) {
      ctx.fillStyle = road._slot ? 'rgba(205, 190, 154, 0.24)' : 'rgba(205, 190, 154, 0.42)';
      ctx.fillRect(X(road.x), Y(road.y), Math.max(1, road.w * scale), Math.max(1, road.h * scale));
    }

    // Av alanları: küçük kılıç işaretleri. Ad yalnızca keşfedilince görünür.
    const knownSpots = this.game.player?.progress?.spots || {};
    for (const spot of spotsFor(scene.id)) {
      const x = X(spot.x);
      const y = Y(spot.y);
      const seen = !!knownSpots[spot.id];
      ctx.fillStyle = `${spot.color}bb`;
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `${spot.color}55`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.stroke();
      if (seen) {
        ctx.font = '500 8px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(226, 238, 248, 0.72)';
        ctx.textAlign = 'center';
        ctx.fillText(spot.name, x, y - 9);
      }
    }

    // Keşif izleri: bulunanlar simgeyle, bulunmayanlar soru işaretiyle.
    for (const site of DISCOVERY_SITES.filter((entry) => (entry.scene || entry.region) === scene.id)) {
      const found = hasDiscovered(player, site.id);
      const x = X(site.x);
      const y = Y(site.y);
      const def = SITE_TYPES[site.type] || SITE_TYPES.shrine;
      ctx.beginPath();
      ctx.arc(x, y, found ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = found ? '#0b1822' : 'rgba(8, 16, 22, 0.7)';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = found ? def.color : 'rgba(148, 163, 184, 0.72)';
      ctx.stroke();
      ctx.fillStyle = found ? def.color : 'rgba(203, 213, 225, 0.78)';
      ctx.font = found ? '700 9px "Segoe UI", sans-serif' : '700 8px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(found ? def.icon : '?', x, y + 0.5);
      if (found) {
        ctx.font = '500 8px "Segoe UI", sans-serif';
        ctx.fillStyle = 'rgba(232, 243, 253, 0.82)';
        ctx.fillText(site.name, x, y - 12);
      }
    }

    // Bölge adları
    for (const region of regionsFor(scene.id)) {
      const cx = X(region.x);
      const cy = Y(region.y);
      const label = region.name.toUpperCase();
      ctx.font = '700 10px "Segoe UI", sans-serif';
      const width = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(6, 12, 18, 0.72)';
      ctx.beginPath();
      ctx.roundRect(cx - width / 2, cy - 8, width, 16, 6);
      ctx.fill();
      ctx.strokeStyle = `${region.color}88`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = region.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy);
    }

    // Portal / geçit
    for (const portal of PORTALS) {
      if (portal.kind !== 'portal' && portal.kind !== 'dungeon') continue;
      const x = X(portal.x);
      const y = Y(portal.y);
      const locked = !!portal.requires && !isPortalOpen(portal);
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = locked ? 'rgba(100, 116, 139, 0.3)' : 'rgba(125, 211, 252, 0.22)';
      ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(148, 163, 184, 0.7)' : '#7dd3fc';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.font = '600 8px "Segoe UI", sans-serif';
      ctx.fillStyle = locked ? 'rgba(148, 163, 184, 0.8)' : '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.fillText(locked ? 'MÜHÜRLÜ' : 'GEÇİT', x, y - 10);
    }

    // Boss
    if (scene.boss) {
      const x = X(scene.boss.x);
      const y = Y(scene.boss.y);
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.55)';
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.font = '700 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fecaca';
      ctx.fillText('☠', x, y + 0.5);
      ctx.font = '700 8px "Segoe UI", sans-serif';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('SON BEKÇİ', x, y - 16);
    }

    // Oyuncu
    const px = X(player.x);
    const py = Y(player.y);
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.14)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 10px "Segoe UI", sans-serif';
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('SEN', px, py - 9);

    ctx.restore();

    // Kenar bilgisi
    ctx.font = '500 9px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(148, 178, 201, 0.72)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${formatNumber(scene.w)} × ${formatNumber(scene.h)} · ${regionsFor(scene.id).length} bölge`, ox, MAP_H - 12);
    ctx.textAlign = 'right';
    ctx.fillText('Keşfedilmemiş izler ? olarak görünür', ox + scene.w * scale, MAP_H - 12);
    ctx.restore();
  }
}
