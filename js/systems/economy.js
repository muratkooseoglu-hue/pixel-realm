/**
 * Ekonomi telemetrisi: altının nereden geldiği ve nereye gittiği.
 *
 * `player.gold` 60'tan fazla yerde doğrudan değiştiriliyor (av ödülü, pazar,
 * demirci, iksir, onarım, lonca…). Bu yüzden yeni bir `spendGold` çağrısına
 * geçiş hem büyük bir refactor hem de kolay bozulan bir yol olurdu. Bunun
 * yerine altın, oyuncu açılışında **tek bir erişimciye** bağlanır: her okuma
 * aynı değeri görür, her yazma farkı deftere yazar. Çağırıcıların hiçbiri
 * değişmez, defter her zaman bakiyeyi tutar.
 *
 * Kalemler `tagGold(player, 'av')` ile etiketlenebilir; etiketlenmeyen akış
 * "diğer" kovasına düşer. Böylece yeni bir gelir kaynağı eklerken etiket
 * koymayı unutmak ölçümü bozmaz, yalnızca ayrıntıyı kaybettirir.
 *
 * Defter `player.progress.economy` içinde tutulur ve gerçek takvim günüyle
 * (`realDayKey`) sıfırlanır; kayıtla birlikte saklanır.
 */

import { realDayKey } from './daykey.js';

export const OTHER_FLOW = 'diğer';

/** Etiketsiz akışların adı; arayüzde "Diğer" olarak gösterilir. */
export const FLOW_LABELS = {
  av: 'Av ödülü',
  pazar: 'Pazar',
  demirci: 'Demirci',
  iksir: 'İksir',
  tamir: 'Onarım',
  lonca: 'Lonca',
  görev: 'Görev/ödül',
  [OTHER_FLOW]: 'Diğer',
};

function freshLedger(day) {
  return { day, in: 0, out: 0, flows: {} };
}

/** Güncel defter; gün değiştiyse sıfırdan başlar. */
export function goldLedger(player) {
  if (!player?.progress) return freshLedger(realDayKey());
  const today = realDayKey();
  const ledger = player.progress.economy;
  if (!ledger || ledger.day !== today) {
    player.progress.economy = freshLedger(today);
  }
  const current = player.progress.economy;
  if (!current.flows) current.flows = {};
  return current;
}

/**
 * Sıradaki altın değişiminin kalemi. WeakMap'te tutulur: oyuncu nesnesine
 * özellik eklenmez, dolayısıyla kayda serileşmez ve ikinci bir yazma kirletmez.
 */
const pendingReason = new WeakMap();

/** Sıradaki altın değişimini bir kaleme yazar (tek kullanımlık). */
export function tagGold(player, reason) {
  if (!player) return;
  pendingReason.set(player, reason);
}

function recordGold(player, delta) {
  const ledger = goldLedger(player);
  const reason = pendingReason.get(player) || OTHER_FLOW;
  pendingReason.delete(player);
  if (delta > 0) ledger.in += delta;
  else ledger.out -= delta;
  const flow = ledger.flows[reason] || (ledger.flows[reason] = { in: 0, out: 0 });
  if (delta > 0) flow.in += delta;
  else flow.out -= delta;
}

/**
 * Altını erişimciye bağlar. İkinci çağrı zararsızdır (yeniden bağlamaz), böylece
 * sayfa yenileme/sahne geçişi gibi yollarda iki kez yazma olmaz.
 */
export function attachGoldLedger(player) {
  if (!player || !player.progress) return player;
  if (player.__goldLedger) return player;
  let value = Math.round(Number(player.gold) || 0);
  Object.defineProperty(player, 'gold', {
    configurable: true,
    enumerable: true,
    get() { return value; },
    set(next) {
      const amount = Math.round(Number(next) || 0);
      const delta = amount - value;
      value = amount;
      if (delta !== 0) recordGold(player, delta);
    },
  });
  Object.defineProperty(player, '__goldLedger', {
    value: true, writable: false, configurable: true, enumerable: false,
  });
  return player;
}

/** Arayüz için özet: gün, giriş, çıkış, net ve büyük kalemler. */
export function economySummary(player, limit = 3) {
  const ledger = goldLedger(player);
  const flows = Object.entries(ledger.flows)
    .map(([key, flow]) => ({
      key,
      label: FLOW_LABELS[key] || key,
      in: flow.in,
      out: flow.out,
      total: flow.in + flow.out,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
  return {
    day: ledger.day,
    in: ledger.in,
    out: ledger.out,
    net: ledger.in - ledger.out,
    flows,
  };
}

/** Defteri sıfırlar (GM testi ve gün devri). */
export function resetGoldLedger(player) {
  if (!player?.progress) return null;
  player.progress.economy = freshLedger(realDayKey());
  return player.progress.economy;
}
