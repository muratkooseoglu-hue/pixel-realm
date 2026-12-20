/**
 * İlk 15 dakika rehberi.
 *
 * Oyunun sistem sayısı (av, taş, demirci, pasif ağaç, sefer, sözleşme, günlük)
 * ilk oturumda boğucu. Rehber tek seferde tek hedef gösterir; hedef tamamlanınca
 * sıradaki açılır. Tamamlanan adımlar kayda yazılır, eski kayıtlarda rehber
 * kaldığı yerden devam eder (zaten yapılmış işler geriye dönük sayılmaz).
 */

export const GUIDE_STEPS = [
  {
    id: 'firstKills',
    title: 'Avlanmaya başla',
    text: 'Kasabadan ayrıl ve 3 yaratık öldür. (WASD ile yürü, sol tık ile saldır.)',
    target: 3,
    kind: 'kills',
    tab: 'Dünya',
  },
  {
    id: 'equipLoot',
    title: 'Ganimeti kuşan',
    text: 'Düşen bir eşyayı çantandan (I) kuşan.',
    target: 1,
    kind: 'equips',
    tab: 'Çanta',
  },
  {
    id: 'visitForge',
    title: 'Demirciyi gör',
    text: 'Kasabadaki Demirci Oğuz’u aç (F) ve eşyanı geliştirmeyi incele.',
    target: 1,
    kind: 'forge',
    tab: 'Karakter',
  },
  {
    id: 'firstBoss',
    title: 'İlk boss',
    text: 'Bir bölge boss’unu devir; yol taşı ve sandık açılır.',
    target: 1,
    kind: 'boss',
    tab: 'Dünya',
  },
  {
    id: 'firstDungeon',
    title: 'Zindana in',
    text: 'Kript’e gir (Z) ve ilk katı temizle.',
    target: 1,
    kind: 'dungeon',
    tab: 'Dünya',
  },
  {
    id: 'openJournal',
    title: 'Günlüğü aç',
    text: 'Günlük (J) panelinden günlük görevleri ve haftalık hedefleri gör.',
    target: 1,
    kind: 'journal',
    tab: 'Günlük',
  },
  // Mikro-eğitimler: savaşın iki temel okuma becerisi kendi anında öğretilir.
  // Kart, oyuncu o hamleyi gerçekten yaptığında ilerler; önceden anlatılmaz.
  {
    id: 'firstCombo',
    title: 'Bitiriciyi tamamla',
    text: 'Beş vuruşluk zinciri tamamla: bitirici daha geniş yay, daha ağır sarsıntı ve küçük can yenilemesi verir.',
    target: 1,
    kind: 'combo',
    tab: 'Dünya',
  },
  {
    id: 'firstWeakpoint',
    title: 'Zayıf noktayı vur',
    text: 'Boss fazında açılan parlak çekirdeğe nişan al; vuruş ×1,5 hasar verir ve bonusu 6 saniye sürer.',
    target: 1,
    kind: 'weakpoint',
    tab: 'Dünya',
  },
];

export function ensureGuide(player) {
  const progress = player.progress || (player.progress = {});
  const guide = progress.guide && typeof progress.guide === 'object' ? progress.guide : {};
  guide.step = Math.max(0, Math.min(GUIDE_STEPS.length, Number(guide.step) || 0));
  guide.counts = guide.counts && typeof guide.counts === 'object' ? guide.counts : {};
  guide.done = Array.isArray(guide.done) ? guide.done : [];
  guide.hidden = !!guide.hidden;
  // Deneyimli karakterlerde rehber kartı açılmaz: yeni oyuncuya ayrılmış bir akış.
  if (!guide.hidden && guide.step < GUIDE_STEPS.length && (player.level >= 15 || (player.kills || 0) >= 40)) {
    guide.hidden = true;
  }
  progress.guide = guide;
  return guide;
}

export function guideEvent(player, kind, amount = 1) {
  if (!player) return null;
  const guide = ensureGuide(player);
  if (guide.step >= GUIDE_STEPS.length) return null;
  const step = GUIDE_STEPS[guide.step];
  if (!step || step.kind !== kind) return null;
  guide.counts[kind] = (guide.counts[kind] || 0) + amount;
  if (guide.counts[kind] >= step.target) {
    guide.done.push(step.id);
    guide.step += 1;
    guide.counts[kind] = 0;
  }
  return step;
}

export function guideState(player) {
  const guide = ensureGuide(player);
  if (guide.step >= GUIDE_STEPS.length) return { finished: true, step: null, index: guide.step, total: GUIDE_STEPS.length };
  const step = GUIDE_STEPS[guide.step];
  return {
    finished: false,
    hidden: guide.hidden,
    index: guide.step,
    total: GUIDE_STEPS.length,
    step,
    count: guide.counts[step.kind] || 0,
    progress: Math.min(1, (guide.counts[step.kind] || 0) / step.target),
  };
}

export function skipGuide(player) {
  const guide = ensureGuide(player);
  guide.hidden = true;
  return guide;
}
