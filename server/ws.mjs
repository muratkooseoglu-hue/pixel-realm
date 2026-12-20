/**
 * Sıfır bağımlılıklı WebSocket (RFC 6455) sunucu tarafı.
 *
 * Yalnızca metin çerçeveleri, parçalanma, ping/pong ve kapatma desteklenir.
 * Oyun protokolü küçük JSON mesajları kullandığı için bu kadarı yeterli;
 * böylece proje npm bağımlılığı eklemeden çevrimiçi olur.
 */
import crypto from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_PAYLOAD = 128 * 1024;
const MAX_QUEUE = 1024 * 1024;

export class WsConnection {
  constructor(socket, head) {
    this.socket = socket;
    this.buffer = head && head.length ? Buffer.from(head) : Buffer.alloc(0);
    this.closed = false;
    this.fragments = [];
    this.fragmentOpcode = 0;
    this.onmessage = null;
    this.onclose = null;
    socket.setNoDelay(true);
    socket.on('data', (chunk) => {
      this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
      this.drain();
    });
    socket.on('close', () => this.finish());
    socket.on('error', () => this.finish());
    if (this.buffer.length) this.drain();
  }

  /** Tampondaki tamamlanmış çerçeveleri sırayla işler. */
  drain() {
    while (!this.closed) {
      const frame = this.readFrame();
      if (!frame) return;
      const { fin, opcode, payload } = frame;
      if (opcode === 0x8) { this.close(1000); return; }
      if (opcode === 0x9) { this.writeFrame(0xA, payload); continue; }
      if (opcode === 0xA) continue;
      if (opcode === 0x0) {
        if (!this.fragmentOpcode) { this.close(1002); return; }
        this.fragments.push(payload);
      } else {
        this.fragments = [payload];
        this.fragmentOpcode = opcode;
      }
      if (!fin) continue;
      const data = this.fragments.length === 1 ? this.fragments[0] : Buffer.concat(this.fragments);
      this.fragments = [];
      const kind = this.fragmentOpcode;
      this.fragmentOpcode = 0;
      if (kind === 0x1 && this.onmessage) this.onmessage(data.toString('utf8'));
      else if (kind !== 0x1) this.close(1003);
    }
  }

  /** Bir çerçeve okur; veri eksikse null döner ve tamponu korur. */
  readFrame() {
    const buf = this.buffer;
    if (buf.length < 2) return null;
    const fin = (buf[0] & 0x80) !== 0;
    const opcode = buf[0] & 0x0f;
    const masked = (buf[1] & 0x80) !== 0;
    let length = buf[1] & 0x7f;
    let offset = 2;
    if (length === 126) {
      if (buf.length < 4) return null;
      length = buf.readUInt16BE(2);
      offset = 4;
    } else if (length === 127) {
      if (buf.length < 10) return null;
      const big = buf.readBigUInt64BE(2);
      if (big > BigInt(MAX_PAYLOAD)) { this.close(1009); return null; }
      length = Number(big);
      offset = 10;
    }
    if (length > MAX_PAYLOAD) { this.close(1009); return null; }
    const maskLength = masked ? 4 : 0;
    if (buf.length < offset + maskLength + length) return null;
    let payload = buf.subarray(offset + maskLength, offset + maskLength + length);
    if (masked) {
      const mask = buf.subarray(offset, offset + 4);
      const copy = Buffer.allocUnsafe(length);
      for (let i = 0; i < length; i += 1) copy[i] = payload[i] ^ mask[i & 3];
      payload = copy;
    }
    this.buffer = buf.subarray(offset + maskLength + length);
    return { fin, opcode, payload };
  }

  writeFrame(opcode, payload) {
    if (this.closed || this.socket.destroyed) return;
    const body = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
    const length = body.length;
    let header;
    if (length < 126) {
      header = Buffer.allocUnsafe(2);
      header[1] = length;
    } else if (length < 65536) {
      header = Buffer.allocUnsafe(4);
      header[1] = 126;
      header.writeUInt16BE(length, 2);
    } else {
      header = Buffer.allocUnsafe(10);
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(length), 2);
    }
    header[0] = 0x80 | opcode;
    try {
      this.socket.write(Buffer.concat([header, body]));
    } catch {
      this.finish();
    }
  }

  /** Metin çerçevesi gönderir. Yavaş istemcide birikmeyi sınırlar. */
  send(text) {
    if (this.closed || this.socket.destroyed) return;
    if (this.socket.writableLength > MAX_QUEUE) return;
    this.writeFrame(0x1, text);
  }

  close(code = 1000) {
    if (this.closed) return;
    const payload = Buffer.allocUnsafe(2);
    payload.writeUInt16BE(code, 0);
    this.writeFrame(0x8, payload);
    this.closed = true;
    try { this.socket.end(); } catch { /* yoksay */ }
    this.finish();
  }

  finish() {
    if (this.closed && !this.onclose) return;
    const hadClose = this.closed;
    this.closed = true;
    if (!hadClose || this.onclose) {
      const handler = this.onclose;
      this.onclose = null;
      if (handler) handler();
    }
  }
}

/** HTTP yükseltmesini kabul eder ve bağlantı nesnesi döner. */
export function acceptUpgrade(req, socket, head) {
  const key = req.headers['sec-websocket-key'];
  const upgrade = String(req.headers.upgrade || '').toLowerCase();
  if (!key || upgrade !== 'websocket') {
    socket.destroy();
    return null;
  }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  try {
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n'
      + 'Upgrade: websocket\r\n'
      + 'Connection: Upgrade\r\n'
      + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
  } catch {
    socket.destroy();
    return null;
  }
  return new WsConnection(socket, head);
}
