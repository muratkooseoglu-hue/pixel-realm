/**
 * Çevrimiçi istemci: konum gönderir, diğer oyuncuları alır ve yumuşatır.
 *
 * Sunucu yoksa veya bağlantı koparsa oyun çevrimdışı devam eder; bu katman
 * isteğe bağlıdır (?online=0 ile tamamen kapatılabilir).
 */
import { CLASSES } from '../data/classes.js';
import { currentUser } from '../systems/accounts.js';

const SEND_INTERVAL = 0.1;   // 10 Hz
const STALE_MS = 3000;
const RETRY_MIN = 1500;
const RETRY_MAX = 15000;

export class NetClient {
  constructor(game) {
    this.game = game;
    this.remotes = new Map();
    this.remotePlayers = [];
    this.ws = null;
    this.ready = false;
    this.online = 0;
    this.sendTimer = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.retry = 0;
    this.retryTimer = null;
    this.disabled = new URLSearchParams(window.location.search).get('online') === '0';
    this.playerId = null;
  }

  /** Oyuna giriş yapıldığında çağrılır; yeniden girişte kimliği tazeler. */
  start() {
    if (this.disabled || !this.game.player) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) this.sendJoin();
      return;
    }
    this.connect();
  }

  connect() {
    if (this.disabled) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let socket;
    try {
      socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
    } catch {
      this.scheduleRetry();
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      this.retry = 0;
      this.sendJoin();
    };

    socket.onmessage = (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      this.handle(msg);
    };

    socket.onclose = () => {
      const wasReady = this.ready;
      this.ready = false;
      this.ws = null;
      this.clearRemotes();
      if (wasReady) {
        this.game.chat?.system('Çevrimiçi bağlantı koptu; yeniden bağlanılıyor…');
      }
      this.scheduleRetry();
    };

    socket.onerror = () => {
      try { socket.close(); } catch { /* yoksay */ }
    };
  }

  scheduleRetry() {
    if (this.disabled || this.retryTimer || !this.game.player) return;
    const delay = Math.min(RETRY_MAX, RETRY_MIN * (2 ** Math.min(3, this.retry)));
    this.retry += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, delay);
  }

  send(payload) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try { this.ws.send(JSON.stringify(payload)); } catch { /* yoksay */ }
  }

  sendJoin() {
    const player = this.game.player;
    if (!player) return;
    const cls = CLASSES[player.cls] || CLASSES.warrior;
    this.send({
      t: 'join',
      name: player.name,
      account: currentUser() || '',
      cls: player.cls,
      clsName: cls.name,
      color: cls.color,
      level: player.level,
      x: player.x,
      y: player.y,
      sceneId: this.game.sceneId,
      facing: player.facing || 1,
    });
  }

  /** Çevrimiçi oyuncuya özel mesaj gönderir. Bağlantı yoksa false döner. */
  sendDm(peerId, text) {
    if (!this.ready || !this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    const clean = String(text || '').trim().slice(0, 180);
    if (!peerId || !clean) return false;
    this.send({ t: 'dm', to: peerId, text: clean });
    return true;
  }

  /** Sunucudan gelen oyuncu bilgisinden menü/sohbet için ortak kayıt üretir. */
  peerInfo(data) {
    const cls = CLASSES[data?.cls] || null;
    return {
      id: data?.id,
      name: String(data?.name || 'Gezgin'),
      account: String(data?.account || ''),
      cls: data?.cls,
      clsName: String(data?.clsName || cls?.name || 'Gezgin'),
      color: /^#[0-9a-f]{6}$/i.test(String(data?.color || '')) ? data.color : (cls?.color || '#7dd3fc'),
      icon: cls?.icon || '👤',
      level: Number(data?.level) || 1,
      x: data?.x,
      y: data?.y,
      sceneId: data?.sceneId,
      state: 'idle',
      online: true,
      moving: false,
      facing: data?.facing === -1 ? -1 : 1,
      lastAt: Date.now(),
    };
  }

  sendPos() {
    const player = this.game.player;
    if (!player) return;
    const moving = Math.abs(player.x - this.lastX) + Math.abs(player.y - this.lastY) > 0.8;
    this.lastX = player.x;
    this.lastY = player.y;
    this.send({
      t: 'pos',
      x: Math.round(player.x),
      y: Math.round(player.y),
      sceneId: this.game.sceneId,
      facing: player.facing === -1 ? -1 : 1,
      moving,
    });
  }

  handle(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'welcome') {
      this.ready = true;
      this.playerId = msg.id;
      this.online = Number(msg.online) || 0;
      this.clearRemotes();
      this.game.chat?.system(`Çevrimiçi: ${this.online} oyuncu aynı dünyada.`);
      return;
    }
    if (msg.t === 'join' && msg.p) {
      const data = msg.p;
      const remote = this.peerInfo(data);
      Object.assign(remote, {
        tx: data.x,
        ty: data.y,
        bob: Math.random() * Math.PI * 2,
        target: null,
        partyId: null,
        hp: 100,
        maxHp: 100,
        attackAnim: 0,
      });
      this.remotes.set(remote.id, remote);
      this.syncList();
      return;
    }
    if (msg.t === 'dm' && msg.from?.id) {
      const known = this.remotes.get(msg.from.id);
      const peer = known ? { ...known, ...this.peerInfo({ ...msg.from, x: known.x, y: known.y }) } : this.peerInfo(msg.from);
      this.game.social?.receiveOnline(peer, msg.text);
      return;
    }
    if (msg.t === 'dm-fail') {
      const text = msg.reason === 'flood'
        ? 'Çok hızlı yazıyorsun — bir saniye bekle.'
        : 'Oyuncu çevrimdışı görünüyor, mesaj iletilemedi.';
      this.game.ui?.toast(text, 'warn');
      return;
    }
    if (msg.t === 'leave') {
      if (this.remotes.delete(msg.id)) this.syncList();
      return;
    }
    if (msg.t === 's' && Array.isArray(msg.p)) {
      for (const row of msg.p) {
        const remote = this.remotes.get(row[0]);
        if (!remote) continue;
        remote.tx = row[1];
        remote.ty = row[2];
        remote.facing = row[3] === -1 ? -1 : 1;
        remote.moving = row[4] === 1;
        remote.target = remote.moving ? { x: remote.tx, y: remote.ty } : null;
        remote.lastAt = Date.now();
      }
    }
  }

  syncList() {
    this.remotePlayers = [...this.remotes.values()];
  }

  clearRemotes() {
    this.remotes.clear();
    this.remotePlayers = [];
  }

  /** Her karede: gönderim temposu, yumuşatma ve bayat kayıt temizliği. */
  tick(dt) {
    if (!this.ready) return;
    this.sendTimer += dt;
    if (this.sendTimer >= SEND_INTERVAL) {
      this.sendTimer = 0;
      this.sendPos();
    }

    let changed = false;
    const now = Date.now();
    for (const remote of this.remotes.values()) {
      if (now - remote.lastAt > STALE_MS) {
        this.remotes.delete(remote.id);
        changed = true;
        continue;
      }
      const k = Math.min(1, dt * 12);
      remote.x += (remote.tx - remote.x) * k;
      remote.y += (remote.ty - remote.y) * k;
      remote.bob += dt * (remote.moving ? 9 : 2);
      if (remote.target) {
        remote.target.x = remote.tx;
        remote.target.y = remote.ty;
      }
    }
    if (changed) this.syncList();
  }
}
