/**
 * Çevrimiçi katman testi: sunucuyu ayrı portta başlatır, iki istemci bağlar,
 * birbirlerini görmelerini ve ilgi alanı dışına çıkınca kaybolmalarını doğrular.
 *
 *   node dev/verify-online.mjs
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.VERIFY_PORT) || 5199;
const HTTP_URL = `http://127.0.0.1:${PORT}/api/online`;
const WS_URL = `ws://127.0.0.1:${PORT}/ws`;

let checks = 0;
const failures = [];

function check(label, condition) {
  checks += 1;
  if (condition) return true;
  failures.push(label);
  return false;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(fn, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await sleep(25);
  }
  return false;
}

class TestClient {
  constructor(label) {
    this.label = label;
    this.messages = [];
    this.ws = new WebSocket(WS_URL);
    this.ws.onmessage = (event) => {
      try { this.messages.push(JSON.parse(event.data)); } catch { /* yoksay */ }
    };
  }

  open() {
    return waitFor(() => this.ws.readyState === WebSocket.OPEN);
  }

  send(payload) {
    this.ws.send(JSON.stringify(payload));
  }

  join(values) {
    this.send({
      t: 'join',
      name: this.label,
      cls: 'warrior',
      clsName: 'Savaşçı',
      color: '#fb923c',
      level: 7,
      x: 700,
      y: 970,
      sceneId: 'town',
      facing: 1,
      ...values,
    });
  }

  move(values) {
    this.send({ t: 'pos', sceneId: 'town', facing: 1, moving: true, ...values });
  }

  find(predicate) {
    return this.messages.some(predicate);
  }

  close() {
    try { this.ws.close(); } catch { /* yoksay */ }
  }
}

const server = spawn(process.execPath, ['serve.mjs'], {
  cwd: root,
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (chunk) => { serverLog += chunk.toString(); });
server.stderr.on('data', (chunk) => { serverLog += chunk.toString(); });

let cleanupDone = false;
function cleanup() {
  if (cleanupDone) return;
  cleanupDone = true;
  try { server.kill(); } catch { /* yoksay */ }
}

function finish() {
  cleanup();
  if (failures.length) {
    console.error(`ONLINE_FAIL ${failures.length}/${checks}`);
    for (const item of failures) console.error(` - ${item}`);
    if (serverLog.trim()) console.error(serverLog.trim());
    process.exit(1);
  }
  console.log(`ONLINE_OK ${checks} kontrol`);
  process.exit(0);
}

process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(1); });

async function main() {
  const up = await waitFor(async () => {
    try {
      const response = await fetch(HTTP_URL);
      return response.ok;
    } catch {
      return false;
    }
  }, 8000);
  if (!check('sunucu /api/online yanıtı', up)) return finish();

  const online = await (await fetch(HTTP_URL)).json();
  check('/api/online sayacı sıfırdan başlar', online.online === 0);

  const a = new TestClient('Ayla');
  check('A bağlandı', await a.open());
  check('A hazır mesajı aldı', await waitFor(() => a.find((m) => m.t === 'ready')));

  a.join({ account: 'ayla' });
  check('A welcome aldı', await waitFor(() => a.find((m) => m.t === 'welcome')));
  a.move({ x: 700, y: 970 });

  const b = new TestClient('Bora');
  check('B bağlandı', await b.open());
  await waitFor(() => b.find((m) => m.t === 'ready'));
  b.join({ x: 760, y: 1000, account: 'bora' });
  check('B welcome aldı', await waitFor(() => b.find((m) => m.t === 'welcome')));
  b.move({ x: 760, y: 1000 });

  check('A, B\'nin katılımını gördü', await waitFor(() => a.find((m) => m.t === 'join' && m.p?.name === 'Bora')));
  check('B, A\'nın katılımını gördü', await waitFor(() => b.find((m) => m.t === 'join' && m.p?.name === 'Ayla')));

  const positionInside = await waitFor(() => a.find((m) => m.t === 's' && m.p?.length === 1));
  check('A anlık görüntüde B\'yi alıyor', positionInside);

  const joined = a.messages.find((m) => m.t === 'join' && m.p?.name === 'Bora');
  check('Katılım mesajı sınıf ve seviye taşır', joined?.p?.level === 7 && joined?.p?.cls === 'warrior');
  check('Katılım mesajı hesap kimliği taşır', joined?.p?.account === 'bora');
  check('DM gönderen hesap kimliği taşır', b.messages.find((m) => m.t === 'join' && m.p?.name === 'Ayla')?.p?.account === 'ayla');

  // --- Özel mesaj aktarımı ---
  const aPeer = b.messages.find((m) => m.t === 'join' && m.p?.name === 'Ayla');
  check('B, A\'nın kimliğini biliyor', !!aPeer?.p?.id);
  a.send({ t: 'dm', to: joined?.p?.id, text: 'selam Bora' });
  check('DM hedefe ulaşıyor', await waitFor(() => b.find((m) => m.t === 'dm' && m.text === 'selam Bora')));
  const dm = b.messages.find((m) => m.t === 'dm' && m.text === 'selam Bora');
  check('DM gönderen bilgisi taşır', dm?.from?.name === 'Ayla' && dm?.from?.id === aPeer?.p?.id);

  a.send({ t: 'dm', to: joined?.p?.id, text: 'peş peşe' });
  check('Hızlı ardıl DM engellenir', await waitFor(() => a.find((m) => m.t === 'dm-fail' && m.reason === 'flood')));

  await sleep(800);
  a.messages.length = 0;
  a.send({ t: 'dm', to: 'olmayan-oyuncu', text: 'kimse var mı' });
  check('Çevrimdışı hedefe DM reddedilir', await waitFor(() => a.find((m) => m.t === 'dm-fail' && m.reason === 'offline')));

  // İlgi alanı: B görüş yarıçapının çok dışına çıkar.
  a.messages.length = 0;
  b.move({ x: 6000, y: 6000 });
  check('A, B için ayrılma mesajı aldı', await waitFor(() => a.find((m) => m.t === 'leave' && m.id === joined?.p?.id)));
  // Ayrılma mesajından SONRAKİ kareler bakar: önceki kareler oyuncuyu
  // meşru olarak taşıyor olabilir (yarış değil, sıra).
  const leaveAt = a.messages.findIndex((m) => m.t === 'leave' && m.id === joined?.p?.id);
  const stillThere = leaveAt >= 0 && a.messages.slice(leaveAt)
    .some((m) => m.t === 's' && m.p?.some((row) => row[0] === joined?.p?.id));
  check('Uzak oyuncu anlık görüntüden düştü', leaveAt >= 0 && !stillThere);

  // Sahne ayrımı: B başka sahneye geçince de görünmez.
  b.move({ x: 760, y: 1000, sceneId: 'forest' });
  check('Sahne değişince tekrar görünmüyor', await waitFor(async () => {
    await sleep(150);
    return !b.messages.slice(-4).some((m) => m.t === 's' && m.p?.length > 0);
  }, 1500));

  const before = (await (await fetch(HTTP_URL)).json()).online;
  a.close();
  b.close();
  await sleep(300);
  const after = (await (await fetch(HTTP_URL)).json()).online;
  check('/api/online bağlantı kapanınca düşer', before === 2 && after === 0);

  finish();
}

main().catch((error) => {
  failures.push(`beklenmeyen hata: ${error?.message || error}`);
  finish();
});
