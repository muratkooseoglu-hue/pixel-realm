/**
 * Pixel Realm çevrimiçi varlık sunucusu (ilk aşama).
 *
 * Bu aşamada sunucu OTORİTESİ yalnızca görünürlük ve konum içindir:
 * oyuncular birbirini aynı sahnede görür, konumlar 10 Hz yayınlanır ve
 * ilgi alanı yönetimi sayesinde her istemci yalnızca yakınındaki oyuncuları
 * alır. Savaş/ganimet hâlâ istemcide hesaplanır; kalıcı kayıt istemcide kalır.
 *
 * Protokol (JSON):
 *   C->S { t:'join', name, account, cls, clsName, color, level, x, y, sceneId, facing }
 *   C->S { t:'pos', x, y, sceneId, facing, moving }
 *   C->S { t:'dm', to:<oyuncuId>, text }
 *   S->C { t:'welcome', id, online, tickMs }
 *   S->C { t:'join', p:{ id, name, account, cls, clsName, color, level, x, y, sceneId, facing } }
 *   S->C { t:'leave', id }
 *   S->C { t:'s', p:[[id, x, y, facing, moving]] }
 *   S->C { t:'dm', from:{ id, name, account, cls, clsName, color, level }, text }
 *   S->C { t:'dm-fail', reason:'offline'|'flood' }
 */
import crypto from 'node:crypto';
import { acceptUpgrade } from './ws.mjs';

const TICK_MS = 100;            // 10 Hz — 2D MMO için yeterli, trafiği yarıya indirir
const VIEW_RADIUS = 900;        // piksel; ilgi alanı yarıçapı
const CELL_SIZE = 900;          // uzamsal ızgara hücresi
const MAX_PLAYERS = 4000;
const SILENCE_MS = 30000;       // 30 sn konum gelmezse düşür
const MAX_MESSAGE = 1024;       // bayt; özel mesaj metni dahil
const MAX_MESSAGES_PER_SEC = 40;
const NAME_MAX = 20;
const WORLD_LIMIT = 8000;
const DM_MAX = 180;
const DM_COOLDOWN_MS = 700;

const CLS_IDS = new Set(['warrior', 'ranger', 'mage', 'healer']);
const SCENE_RE = /^[a-z_]{2,20}$/;

function cleanName(raw) {
  const name = String(raw || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, NAME_MAX);
  return name || 'Gezgin';
}

// Hesap kimliği yalnızca arkadaş eklemek için iletilir; bozuksa boş kalır.
function cleanAccount(raw) {
  const value = String(raw || '').trim().slice(0, 16);
  return /^[\p{L}0-9_]{3,16}$/u.test(value) ? value : '';
}

function clampNumber(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function publicPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    account: p.account,
    cls: p.cls,
    clsName: p.clsName,
    color: p.color,
    level: p.level,
    x: Math.round(p.x),
    y: Math.round(p.y),
    sceneId: p.sceneId,
    facing: p.facing,
  };
}

class World {
  constructor() {
    this.players = new Map();
    this.timer = null;
    this.lastTick = Date.now();
  }

  get online() {
    return this.players.size;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const player of this.players.values()) player.conn.close(1001);
    this.players.clear();
  }

  add(conn) {
    if (this.players.size >= MAX_PLAYERS) {
      conn.send(JSON.stringify({ t: 'error', reason: 'full' }));
      conn.close(1013);
      return;
    }
    const id = crypto.randomUUID();
    const player = {
      id,
      conn,
      joined: false,
      name: 'Gezgin',
      account: '',
      cls: 'warrior',
      clsName: 'Savaşçı',
      color: '#7dd3fc',
      level: 1,
      x: 700,
      y: 970,
      sceneId: 'town',
      facing: 1,
      moving: false,
      lastSeen: Date.now(),
      known: new Set(),
      windowStart: Date.now(),
      windowCount: 0,
      chatAt: 0,
    };
    this.players.set(id, player);

    conn.onmessage = (raw) => this.handle(player, raw);
    conn.onclose = () => this.remove(player);
    conn.send(JSON.stringify({ t: 'ready', tickMs: TICK_MS, viewRadius: VIEW_RADIUS }));
  }

  remove(player) {
    if (!this.players.has(player.id)) return;
    this.players.delete(player.id);
    for (const other of this.players.values()) other.known.delete(player.id);
  }

  handle(player, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return;
    const now = Date.now();
    if (now - player.windowStart > 1000) {
      player.windowStart = now;
      player.windowCount = 0;
    }
    player.windowCount += 1;
    if (player.windowCount > MAX_MESSAGES_PER_SEC) return;

    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;

    if (msg.t === 'join') return this.join(player, msg);
    if (msg.t === 'pos') return this.move(player, msg);
    if (msg.t === 'dm') return this.whisper(player, msg);
  }

  join(player, msg) {
    player.name = cleanName(msg.name);
    player.account = cleanAccount(msg.account);
    player.cls =  CLS_IDS.has(msg.cls) ? msg.cls : 'warrior';
    player.clsName = String(msg.clsName || '').slice(0, 24) || 'Gezgin';
    player.color = /^#[0-9a-f]{6}$/i.test(String(msg.color || '')) ? String(msg.color) : '#7dd3fc';
    player.level = Math.round(clampNumber(msg.level, 1, 60));
    player.x = clampNumber(msg.x, 0, WORLD_LIMIT);
    player.y = clampNumber(msg.y, 0, WORLD_LIMIT);
    player.sceneId = SCENE_RE.test(String(msg.sceneId)) ? String(msg.sceneId) : 'town';
    player.facing = msg.facing === -1 ? -1 : 1;
    player.joined = true;
    player.lastSeen = Date.now();
    player.known.clear();
    player.conn.send(JSON.stringify({ t: 'welcome', id: player.id, online: this.players.size }));
  }

  move(player, msg) {
    if (!player.joined) return;
    const scene = String(msg.sceneId);
    if (SCENE_RE.test(scene) && scene !== player.sceneId) {
      player.sceneId = scene;
      player.known.clear();
    }
    const x = clampNumber(msg.x, 0, WORLD_LIMIT);
    const y = clampNumber(msg.y, 0, WORLD_LIMIT);
    player.moving = !!msg.moving || Math.abs(x - player.x) + Math.abs(y - player.y) > 1;
    player.x = x;
    player.y = y;
    player.facing = msg.facing === -1 ? -1 : 1;
    player.lastSeen = Date.now();
  }


  /**
   * Özel mesaj aktarımı: sunucu yalnızca iletir, saklamaz. Hedef çevrimdışıysa
   * gönderene dm-fail döner; saniyede birkaç mesajdan fazlası engellenir.
   */
  whisper(player, msg) {
    if (!player.joined) return;
    const now = Date.now();
    if (now - player.chatAt < DM_COOLDOWN_MS) {
      player.conn.send(JSON.stringify({ t: 'dm-fail', reason: 'flood' }));
      return;
    }
    const text = String(msg.text || '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim()
      .slice(0, DM_MAX);
    if (!text) return;
    const target = this.players.get(String(msg.to || ''));
    if (!target || !target.joined || target === player || target.conn.closed) {
      player.conn.send(JSON.stringify({ t: 'dm-fail', reason: 'offline' }));
      return;
    }
    player.chatAt = now;
    target.conn.send(JSON.stringify({ t: 'dm', from: publicPlayer(player), text }));
  }

  /** Her oyuncuya yalnızca görüş alanındaki oyuncuları gönderir. */
  tick() {
    const now = Date.now();
    const dt = now - this.lastTick;
    this.lastTick = now;
    if (dt > 5000) return; // sistem uykusu: birikmiş ışınlama yapma

    const grid = new Map();
    for (const player of this.players.values()) {
      if (now - player.lastSeen > SILENCE_MS) { player.conn.close(4000); continue; }
      if (!player.joined) continue;
      const key = `${player.sceneId}:${Math.floor(player.x / CELL_SIZE)}:${Math.floor(player.y / CELL_SIZE)}`;
      let bucket = grid.get(key);
      if (!bucket) grid.set(key, bucket = []);
      bucket.push(player);
    }

    const radiusSq = VIEW_RADIUS * VIEW_RADIUS;
    for (const player of this.players.values()) {
      if (!player.joined || player.conn.closed) continue;
      const visible = [];
      const cx = Math.floor(player.x / CELL_SIZE);
      const cy = Math.floor(player.y / CELL_SIZE);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          const bucket = grid.get(`${player.sceneId}:${cx + dx}:${cy + dy}`);
          if (!bucket) continue;
          for (const other of bucket) {
            if (other === player) continue;
            const ox = other.x - player.x;
            const oy = other.y - player.y;
            if (ox * ox + oy * oy <= radiusSq) visible.push(other);
          }
        }
      }

      const seen = new Set();
      for (const other of visible) {
        seen.add(other.id);
        if (player.known.has(other.id)) continue;
        player.known.add(other.id);
        player.conn.send(JSON.stringify({ t: 'join', p: publicPlayer(other) }));
      }
      for (const id of player.known) {
        if (seen.has(id)) continue;
        player.known.delete(id);
        player.conn.send(JSON.stringify({ t: 'leave', id }));
      }

      const frame = visible.map((other) => [
        other.id,
        Math.round(other.x),
        Math.round(other.y),
        other.facing,
        other.moving ? 1 : 0,
      ]);
      player.conn.send(JSON.stringify({ t: 's', p: frame }));
    }
  }
}

/**
 * HTTP sunucusuna /ws yükseltmesini bağlar.
 * Aynı süreçte çalışır: statik dosyalar ve oyun trafiği tek portta.
 */
export function attachGameServer(server, options = {}) {
  const path = options.path || '/ws';
  const world = new World();
  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== path) { socket.destroy(); return; }
    const conn = acceptUpgrade(req, socket, head);
    if (!conn) return;
    world.add(conn);
  });
  world.start();
  return world;
}
