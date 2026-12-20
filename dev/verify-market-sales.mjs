/**
 * Pazar satış geçmişi ve fiyat önerisi (R33–R34) doğrulaması.
 *
 * Satış günlüğü özetini gerçek kayıtlarla, panel ve kayıt bağlantılarını
 * kaynak taramasıyla kontrol eder.
 */
import { readFileSync } from 'node:fs';
import { saleStats } from '../js/systems/market-sales.js';

let passed = 0;
let failed = 0;

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const sale = (price, tax, at, name = 'Eşya') => ({
  item: { name, rarity: 'rare' }, price, tax, at, buyer: 'Bot',
});

// --- Boş günlük ------------------------------------------------------------
{
  const empty = saleStats([]);
  check('boş günlük sıfır özet verir', empty.count === 0 && empty.total === 0 && empty.net === 0);
  check('boş günlükte son satış yok', empty.last.length === 0);
  check('bozuk günlük çökmez', saleStats(null).count === 0 && saleStats('abc').count === 0);
}

// --- Özet ------------------------------------------------------------------
{
  const stats = saleStats([sale(100, 5, 1000), sale(200, 10, 2000), sale(300, 15, 3000)]);
  check('satış sayısı sayılır', stats.count === 3);
  check('toplam ve vergi toplanır', stats.total === 600 && stats.taxTotal === 30);
  check('vergi sonrası net doğru', stats.net === 570);
  check('ortalama ve medyan doğru', stats.avg === 200 && stats.median === 200);
  check('son satışlar yeniden eskiye sıralanır', stats.last[0].price === 300 && stats.last[2].price === 100);
  check('satır adı ve nadirliği korunur', stats.last[0].name === 'Eşya' && stats.last[0].rarity === 'rare');
}
{
  const stats = saleStats([
    sale(100, 5, 1), sale(100, 5, 2), sale(100, 5, 3), sale(900, 5, 4),
  ]);
  check('çift sayıda medyan üst ortayı alır', stats.median === 100);
}
{
  const stats = saleStats([
    sale(100, 500, 1),
    { price: 0, tax: 1, item: { name: 'Sıfır' } },
    { price: -50, item: { name: 'Eksi' } },
    { price: 'abc', item: { name: 'Bozuk' } },
    null,
  ]);
  check('geçersiz satırlar yok sayılır', stats.count === 1 && stats.total === 100);
  check('vergi fiyatı aşamaz', stats.taxTotal === 100 && stats.net === 0);
}

// --- Son beş sınırı --------------------------------------------------------
{
  const log = Array.from({ length: 8 }, (_, index) => sale(100 + index, 5, index));
  const stats = saleStats(log);
  check('geçmiş en fazla beş satır gösterir', stats.last.length === 5);
  check('en yeni satış başta', stats.last[0].price === 107);
  check('özet tüm günlüğü sayar', stats.count === 8 && stats.total === 828);
}

// --- Panel, kayıt ve fiyat önerisi ----------------------------------------
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const market = read('js/systems/market.js');
const ui = read('js/ui/market-ui.js');
const css = read('styles-extras.css');

check('satış günlüğü vergi ve zamanla yazılır',
  market.includes('saleLog.push({ item: listing.item, price: listing.price, buyer, tax, at: Date.now() })'));
check('günlük kayda yazılır ve geri yüklenir',
  market.includes('saleLog: this.saleLog.slice(-20)') && market.includes('Array.isArray(state.saleLog)'));
check('ilanlar sekmesi satış geçmişini çizer',
  ui.includes('saleStats(this.market?.saleLog)') && ui.includes('Satış Geçmişi') && ui.includes('renderSaleHistory'));
check('özet ve son beş satır gösterilir',
  ui.includes('stats.count') && ui.includes('stats.avg') && ui.includes('stats.taxTotal') && ui.includes('stats.last.map'));
check('fiyat önerisi piyasa endeksiyle karşılaştırılır',
  ui.includes('marketIndex') && ui.includes('Endeks:') && ui.includes('delta >= 0'));
check('geçmiş satırı stilleri tanımlı', css.includes('.sale-history') && css.includes('.sale-row'));

console.log(failed ? `MARKET_SALES_FAIL (${failed})` : `MARKET_SALES_OK (${passed + failed})`);
process.exitCode = failed ? 1 : 0;
