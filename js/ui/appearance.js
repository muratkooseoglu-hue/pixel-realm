/**
 * Karakter görünümü (saç, ten, göz, vurgu rengi).
 * Hem karakter oluşturma portresinde hem de oyun içi canvas çiziminde
 * aynı veri kullanılır. Kayıt: player.progress.appearance.
 */

export const GENDERS = [
  { id: 'kadin', label: 'Kadın' },
  { id: 'erkek', label: 'Erkek' },
];

export const SKIN_TONES = [
  { id: 'light', label: 'Açık', color: '#f6dcc2', shade: '#e2bd9d' },
  { id: 'warm', label: 'Buğday', color: '#f3d3b3', shade: '#dfb894' },
  { id: 'tan', label: 'Esmer', color: '#d69a69', shade: '#bf8354' },
  { id: 'deep', label: 'Koyu', color: '#9a6741', shade: '#7d5233' },
];

export const HAIR_STYLES = [
  { id: 'short', label: 'Kısa' },
  { id: 'long', label: 'Uzun' },
  { id: 'bun', label: 'Topuz' },
  { id: 'mohawk', label: 'Sivri' },
];

export const HAIR_COLORS = [
  { id: 'brown', label: 'Kahve', color: '#3b2a1d' },
  { id: 'black', label: 'Siyah', color: '#1f2937' },
  { id: 'blonde', label: 'Sarı', color: '#d9b060' },
  { id: 'silver', label: 'Gümüş', color: '#dbe3ef' },
  { id: 'ember', label: 'Kızıl', color: '#9a3412' },
  { id: 'violet', label: 'Mor', color: '#7c3aed' },
];

export const EYE_COLORS = [
  { id: 'dark', label: 'Koyu', color: '#1f2937' },
  { id: 'blue', label: 'Mavi', color: '#2563eb' },
  { id: 'green', label: 'Yeşil', color: '#15803d' },
  { id: 'amber', label: 'Kehribar', color: '#b45309' },
];

export const ACCENTS = [
  { id: 'class', label: 'Sınıf Rengi', color: null },
  { id: 'crimson', label: 'Kızıl', color: '#e11d48' },
  { id: 'azure', label: 'Gökmavi', color: '#38bdf8' },
  { id: 'jade', label: 'Yeşim', color: '#34d399' },
  { id: 'gold', label: 'Altın', color: '#fbbf24' },
  { id: 'violet', label: 'Mor', color: '#a78bfa' },
];

const DEFAULT_HAIR = { warrior: '#3b2a1d', ranger: '#3f3222', mage: '#dbe3ef', healer: '#d9b060' };

export function defaultAppearance(clsId = 'warrior') {
  return {
    gender: 'erkek',
    skin: 'warm',
    hairStyle: clsId === 'mage' ? 'long' : 'short',
    hairColor: clsId === 'ranger' ? 'brown' : clsId === 'mage' ? 'silver' : clsId === 'healer' ? 'blonde' : 'brown',
    eye: 'dark',
    accent: 'class',
  };
}

function pick(list, id, fallback) {
  return list.find((entry) => entry.id === id) || list.find((entry) => entry.id === fallback) || list[0];
}

/** Kayıttan gelen görünümü güvenli hale getirir (eski kayıtlar için varsayılan). */
export function normalizeAppearance(saved, clsId = 'warrior') {
  const base = defaultAppearance(clsId);
  const source = saved && typeof saved === 'object' ? saved : {};
  return {
    gender: pick(GENDERS, source.gender, base.gender).id,
    skin: pick(SKIN_TONES, source.skin, base.skin).id,
    hairStyle: pick(HAIR_STYLES, source.hairStyle, base.hairStyle).id,
    hairColor: pick(HAIR_COLORS, source.hairColor, base.hairColor).id,
    eye: pick(EYE_COLORS, source.eye, base.eye).id,
    accent: pick(ACCENTS, source.accent, base.accent).id,
  };
}

/** Çizim için hazır renk paleti. */
export function appearancePalette(appearance, clsId, clsColor) {
  const look = normalizeAppearance(appearance, clsId);
  const skin = pick(SKIN_TONES, look.skin, 'warm');
  const hair = pick(HAIR_COLORS, look.hairColor, 'brown');
  const eye = pick(EYE_COLORS, look.eye, 'dark');
  const accent = pick(ACCENTS, look.accent, 'class');
  return {
    look,
    skin: skin.color,
    skinShade: skin.shade,
    hair: hair.color || DEFAULT_HAIR[clsId] || '#3b2a1d',
    eye: eye.color,
    accent: accent.color || clsColor || '#7dd3fc',
  };
}
