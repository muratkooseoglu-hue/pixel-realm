export const BOT_NAMES = [
  'Kaan', 'Elif', 'Mert', 'Zeynep', 'Baran', 'Derya', 'Alp', 'Selin',
  'Efe', 'Nilay', 'Kerem', 'Ada', 'Tuna', 'Sude', 'Arda', 'Leyla',
  'Fırat', 'Ezgi', 'Ozan', 'Melis', 'Yiğit', 'Aslı', 'Emre', 'İpek',
];

export const MARKET_SELLER_NAMES = [
  'Tüccar Rıza', 'Gezgin Selin', 'Demirci Oğuz', 'Avcı Mert', 'Bilge Ada',
  'Kervan Başı Kerem', 'Gölge Tuna', 'Simyacı Nilay', 'Eski Asker Baran',
  'Koleksiyoncu Elif', 'Avcı Derya', 'Usta Zeynep',
];

export const BOT_CHAT_LINES = [
  'Orman bölgesinde kurt sürüsü var, dikkatli olun.',
  'Lanetli Harabeler\'de golemler çoğaldı, tek başına girmeyin.',
  'Bu akşam pazar canlı, güzel eşyalar düşüyor.',
  'İskelet şövalyelerden bıktım, zırhım delik deşik.',
  'Bir efsanevi asa görürseniz haber verin.',
  'Seviye 5 oldum, harabelere geçiyorum.',
  'İksir fiyatları arttı mı yine?',
  'Kasabadaki ateşin yanında dinlenmek iyi geliyor.',
  'Grup arıyorum, harabeler için.',
  'Bugün şanslıyım, iki nadir eşya düştü.',
  'Savaşçı oynayan var mı? Zırh paylaşabilirim.',
  'Okçu kritikleri çok tatlı, tavsiye ederim.',
  'Pazardaki fiyatlar fena değil, göz atın.',
  'Büyücü mana sorunu yaşayan varsa iksir taşısın.',
  'Mini-boss gördüm, tek başıma denemem.',
];

export const CHAT_REPLIES = [
  'Katılıyorum.', 'İyi avlar!', 'Dikkat et, orada tehlikeli.', 'Ben de aynısını düşünüyordum.',
  'Pazara bakmanı öneririm.', 'Bol şans!', 'Seviyen kaç?', 'Harabelerde görüşürüz.',
  'Bu akşam çok kalabalık.', 'Güzel eşya düşerse bana da söyle.',
];

export const CLASS_FLAVOR = ['Savaşçı', 'Okçu', 'Büyücü'];

export function randomBotName(used = new Set()) {
  const free = BOT_NAMES.filter((name) => !used.has(name));
  if (!free.length) return `${BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)]}${Math.floor(Math.random() * 90 + 10)}`;
  const name = free[Math.floor(Math.random() * free.length)];
  used.add(name);
  return name;
}
