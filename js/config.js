export const SAVE_KEY = 'pixelrealm.save.v1';
export const SAVE_VERSION = 1;

// Katmanlı dünya: kasaba + 4 bölge + kript + kadim alan
export const MAP = { w: 4600, h: 3400 };
export const INVENTORY_SIZE = 30;
// İksir çantası tavanı; dükkân ve toplu alım aynı sınırı kullanır.
export const POTION_STOCK_MAX = 30;

// Dünya saati (saniye cinsinden tam gün süresi). 20 dk = 1 gün.
export const DAY_LENGTH = 1200;
export const CLOCK_START = 8.5;

export const RARITIES = {
  common: {
    id: 'common', label: 'Sıradan', color: '#9aa7b8', weight: 44,
    affixes: 0, statMult: 1, affixMult: 1, valueMult: 1,
  },
  uncommon: {
    id: 'uncommon', label: 'Sıradışı', color: '#4ade80', weight: 27,
    affixes: 1, statMult: 1.15, affixMult: 1, valueMult: 1.4,
  },
  rare: {
    id: 'rare', label: 'Nadir', color: '#60a5fa', weight: 17,
    affixes: 2, statMult: 1.32, affixMult: 1.15, valueMult: 2.2,
  },
  epic: {
    id: 'epic', label: 'Destansı', color: '#c084fc', weight: 9,
    affixes: 3, statMult: 1.5, affixMult: 1.35, valueMult: 3.6,
  },
  legendary: {
    id: 'legendary', label: 'Efsanevi', color: '#fb923c', weight: 3,
    affixes: 4, statMult: 1.75, affixMult: 1.6, valueMult: 6,
  },
};

export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const SLOT_LABELS = {
  weapon: 'Silah',
  armor: 'Zırh',
  helm: 'Kask',
  ring: 'Yüzük',
  gloves: 'Eldiven',
  boots: 'Bot',
  belt: 'Kemer',
  amulet: 'Kolye',
};

export const EQUIP_SLOTS = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'belt', 'ring', 'amulet'];
export const MAX_UPGRADE = 10;

export const STAT_META = {
  attack: { label: 'Saldırı Gücü', short: 'SAL', icon: 'attack', suffix: '' },
  hp: { label: 'Maksimum Can', short: 'CAN', icon: 'hp', suffix: '' },
  armor: { label: 'Zırh', short: 'ZRH', icon: 'armor', suffix: '' },
  crit: { label: 'Kritik Vuruş Şansı', short: 'KRİ', icon: 'crit', suffix: '%' },
  speed: { label: 'Saldırı Hızı', short: 'HIZ', icon: 'speed', suffix: '%' },
  moveSpeed: { label: 'Hareket Hızı', short: 'YÜR', icon: 'move', suffix: '%' },
  manaRegen: { label: 'Mana Yenilenmesi', short: 'MAN', icon: 'mana', suffix: '/sn' },
};

export const COLORS = {
  player: '#7dd3fc',
  warrior: '#fb923c',
  ranger: '#4ade80',
  mage: '#a78bfa',
  healer: '#5eead4',
  hp: '#ef4444',
  mana: '#3b82f6',
  gold: '#fbbf24',
  crit: '#fde047',
};

// Dünya görünümü: kamera yakınlaşması. Her şey aynı oranda büyür,
// böylece dünya gözde daha geniş ve açık hisseder.
export const VIEW_ZOOM = 1.75;
export const PLAYER_MOVE_SPEED = 195;
export const AUTOSAVE_MS = 10000;
export const POTION_COOLDOWN = 4.5;
