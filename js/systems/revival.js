/**
 * Miras — Sv60 sonrası hesap/karakter ilerlemesi.
 *
 * Sv60'ta normal XP tavanı biter; kazanılan XP 2.000'lik dilimlerle Miras
 * puanına dönüşür. Üç dalın her biri en fazla 10 kademe alır (toplam 30).
 * Puanlar oyuncu tarafından stat panelinden harcanır; bonuslar anında
 * `recalcStats` ile uygulanır. Kayıt modeli `player.progress.revival`
 * altındadır ve eski kayıtlarda güvenli varsayılanlarla tamamlanır.
 */

export const REVIVAL_XP_PER_POINT = 2000;
export const REVIVAL_BRANCH_MAX = 10;
export const REVIVAL_TOTAL_POINTS = 30;

export const REVIVAL_BRANCHES = [
  {
    id: 'war',
    name: 'Savaş',
    icon: 'attack',
    color: '#f87171',
    per: '+%1 saldırı',
    desc: 'Her kademe saldırı gücünü artırır; 10. kademede +%2 ek gelir.',
  },
  {
    id: 'endurance',
    name: 'Dayanıklılık',
    icon: 'shield',
    color: '#60a5fa',
    per: '+%1,2 can · +%0,8 zırh',
    desc: 'Her kademe can ve zırhı artırır; 10. kademede +%2 ek can gelir.',
  },
  {
    id: 'fortune',
    name: 'Talih',
    icon: 'sparkle',
    color: '#fbbf24',
    per: '+%2 altın · +%1 düşüş',
    desc: 'Her kademe av altınını ve malzeme düşüşünü artırır; 10. kademede +%5 ek altın gelir.',
  },
];

const BRANCH_IDS = REVIVAL_BRANCHES.map((branch) => branch.id);

function whole(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : fallback;
}

export function createRevival() {
  return {
    xp: 0,
    points: 0,
    spent: { war: 0, endurance: 0, fortune: 0 },
    seeded: false,
  };
}

/** Kayıttan gelen Miras durumunu güvenli sınırlara çeker. */
export function normalizeRevival(raw) {
  // Mevcut nesneyi yerinde temizle: `ensureRevival` her çağrıldığında yeni
  // nesne üretmek, XP eklerken tutulan referansı bayatlatıyordu.
  const state = raw && typeof raw === 'object' ? raw : createRevival();
  state.xp = Math.max(0, Math.floor(Number(state.xp) || 0));
  state.points = Math.min(REVIVAL_TOTAL_POINTS, whole(state.points));
  state.spent = state.spent && typeof state.spent === 'object' ? state.spent : {};
  for (const id of BRANCH_IDS) {
    state.spent[id] = Math.min(REVIVAL_BRANCH_MAX, whole(state.spent[id]));
  }
  // Bozuk kayıtta toplam 30'u aşan puanları kırp.
  let over = state.points + revivalSpentRaw(state) - REVIVAL_TOTAL_POINTS;
  if (over > 0) {
    for (const id of BRANCH_IDS) {
      while (over > 0 && state.spent[id] > 0) {
        state.spent[id] -= 1;
        over -= 1;
      }
    }
    state.points = Math.max(0, state.points - over);
  }
  state.seeded = state.seeded === true;
  return state;
}

function revivalSpentRaw(state) {
  return BRANCH_IDS.reduce((sum, id) => sum + (state.spent?.[id] || 0), 0);
}

export function ensureRevival(player) {
  if (!player) return createRevival();
  player.progress = player.progress && typeof player.progress === 'object' ? player.progress : {};
  player.progress.revival = normalizeRevival(player.progress.revival);
  return player.progress.revival;
}

/** Harcanmış toplam kademe = görünen Miras seviyesi (0–30). */
export function revivalLevel(player) {
  return revivalSpentRaw(ensureRevival(player));
}

/** Kalan puan + harcanmış kademe 30'a ulaştıysa yeni puan üretilmez. */
export function revivalCapped(player) {
  const state = ensureRevival(player);
  return revivalSpentRaw(state) + state.points >= REVIVAL_TOTAL_POINTS;
}

/** Tüm 30 kademe harcandıysa Miras tamamlanmıştır. */
export function revivalMaxed(player) {
  return revivalSpentRaw(ensureRevival(player)) >= REVIVAL_TOTAL_POINTS;
}

export function revivalXpToNext(player) {
  const state = ensureRevival(player);
  if (revivalCapped(player)) return 0;
  return Math.max(0, REVIVAL_XP_PER_POINT - state.xp);
}

/**
 * Sv60'ta kazanılan XP'yi Miras havuzuna ekler.
 * @returns {{pointsGained:number, points:number, xp:number, capped:boolean}}
 */
export function addRevivalXp(player, amount) {
  const state = ensureRevival(player);
  const gained = { pointsGained: 0, points: state.points, xp: state.xp, capped: revivalCapped(player) };
  if (revivalCapped(player)) {
    state.xp = 0;
    return gained;
  }
  state.xp += Math.max(0, Math.floor(Number(amount) || 0));
  while (state.xp >= REVIVAL_XP_PER_POINT && !revivalCapped(player)) {
    state.xp -= REVIVAL_XP_PER_POINT;
    state.points += 1;
    gained.pointsGained += 1;
  }
  if (revivalCapped(player)) state.xp = 0;
  gained.points = state.points;
  gained.xp = state.xp;
  gained.capped = revivalCapped(player);
  return gained;
}

/** Bir Miras puanını seçilen dala harcar. */
export function spendRevival(player, branchId) {
  const state = ensureRevival(player);
  if (!BRANCH_IDS.includes(branchId)) {
    return { ok: false, message: 'Geçersiz Miras dalı.' };
  }
  if (state.points <= 0) {
    return { ok: false, message: 'Harcanacak Miras puanı yok.' };
  }
  if (state.spent[branchId] >= REVIVAL_BRANCH_MAX) {
    return { ok: false, message: 'Bu dal en üst kademede.' };
  }
  state.points -= 1;
  state.spent[branchId] += 1;
  return { ok: true, branch: branchId, spent: state.spent[branchId], points: state.points };
}

/** Stat hesaplarına giren tavanlı Miras bonusları. */
export function revivalBonuses(player) {
  const spent = ensureRevival(player).spent;
  const war = spent.war || 0;
  const endurance = spent.endurance || 0;
  const fortune = spent.fortune || 0;
  return {
    attackPct: war + (war >= REVIVAL_BRANCH_MAX ? 2 : 0),
    hpPct: endurance * 1.2 + (endurance >= REVIVAL_BRANCH_MAX ? 2 : 0),
    armorPct: endurance * 0.8,
    goldPct: fortune * 2 + (fortune >= REVIVAL_BRANCH_MAX ? 5 : 0),
    dropPct: fortune,
  };
}

export function branchSpent(player, branchId) {
  return ensureRevival(player).spent?.[branchId] || 0;
}
