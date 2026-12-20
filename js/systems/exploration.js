import { ZONES } from '../data/regions.js';
import { addDiscovery, addTitle, ensureProgress, hasDiscovered } from './progress.js';
import { dist } from '../utils.js';

export const SITE_TYPES = {
  cave: { icon: '🕳', label: 'Mağara', color: '#a78bfa' },
  altar: { icon: '🗿', label: 'Sunak', color: '#fbbf24' },
  camp: { icon: '⛺', label: 'Kamp', color: '#86efac' },
  journal: { icon: '📜', label: 'Günlük', color: '#fde68a' },
  shrine: { icon: '✨', label: 'Tapınak', color: '#7dd3fc' },
  vault: { icon: '⚰', label: 'Mahzen', color: '#c084fc' },
  rune: { icon: '🔮', label: 'Yazıt', color: '#5eead4' },
};

/**
 * Keşif noktaları: her nokta bir sahneye aittir ve o sahnenin yerel
 * koordinatlarında durur. Başka haritalardaki noktalar görünmez,
 * yaklaşınca fısıltı verir ve 60 birim içinde "E" ile keşfedilir.
 */
export const DISCOVERY_SITES = [
  // Fısıldayan Orman
  {
    id: 'f_camp', scene: 'forest', name: 'Terk Edilmiş Avcı Kampı', type: 'camp', region: 'forest',
    x: 1150, y: 980, radius: 58, xp: 90, points: 5, gold: 20,
    lore: 'Sönmüş ocak, yırtılmış bir çadır ve kurt izleri. Avcılar aceleyle kaçmış.',
    hint: 'Kampın günlüğünde "ağaçların arasında bir göz" yazıyor. Ormanın kuzeyine bak.',
  },
  {
    id: 'f_cave', scene: 'forest', name: 'Kök Mağarası', type: 'cave', region: 'forest',
    x: 700, y: 220, radius: 56, xp: 120, points: 7, title: 'Mağara Kaşifi',
    lore: 'Ağaç kökleri mağaranın ağzını bir kemer gibi örmüş. İçeriden toprak kokusu geliyor.',
    hint: 'Mağara duvarındaki çizimler bir kapıyı anlatıyor: "Kök Kapısı".',
  },
  {
    id: 'f_altar', scene: 'forest', name: 'Yosunlu Sunak', type: 'altar', region: 'forest',
    x: 1720, y: 300, radius: 54, xp: 140, points: 8,
    lore: 'Taş sunağın üstünde solmuş yapraklar ve bir avuç demir tozu var.',
    hint: 'Sunak, ormanın doğusundaki kapının mührünü besliyor. Mührü kırmak için Koru Lordu\'nu yen.',
  },
  {
    id: 'f_journal1', scene: 'forest', name: 'Avcının Günlüğü I', type: 'journal', region: 'forest',
    x: 1700, y: 760, radius: 52, xp: 100, points: 6,
    lore: '"Üçüncü gece. Goblins taş atmaya başladı. Ağaçların arasında bir fener gibi süzülen bir şey var."',
    hint: 'Günlüğün ikinci sayfası harabelerde olmalı.',
  },
  {
    id: 'f_shrine', scene: 'forest', name: 'Ay Işığı Açıklığı', type: 'shrine', region: 'forest',
    x: 1150, y: 520, radius: 52, xp: 110, points: 6,
    lore: 'Çember şeklinde dizilmiş taşlar. Gece burada ay ışığı yere değiyor.',
    hint: 'Harabelerdeki Kan Sunağı, ay ışığıyla konuşan başka bir taş taşıyor.',
  },
  // Lanetli Harabeler
  {
    id: 'r_camp', scene: 'ruins', name: 'Çökmüş Şapel Kampı', type: 'camp', region: 'ruins',
    x: 420, y: 1180, radius: 58, xp: 180, points: 8, gold: 40,
    lore: 'Kırık sütunların arasına kurulmuş bir sefer kampı. Herkes aynı yöne bakmış.',
    hint: 'Kamp defterinde "mühürlü mezar" diye bir not var. Güneybatıya bak.',
  },
  {
    id: 'r_altar', scene: 'ruins', name: 'Kan Sunağı', type: 'altar', region: 'ruins',
    x: 1060, y: 1200, radius: 58, xp: 220, points: 10,
    lore: 'Taşın oluklarında kurumuş kan. Gece yarısı burada bir şeyin fısıldadığı söylenir.',
    hint: 'Sunak yalnızca gece yarısı cevap verir. (23:00 - 02:00 arası dene.)',
  },
  {
    id: 'r_journal2', scene: 'ruins', name: 'Taş Yazıt', type: 'journal', region: 'ruins',
    x: 1720, y: 1180, radius: 52, xp: 200, points: 9,
    lore: '"Muhafız mühürü tutuyor. Mühür kırılırsa kül yolu açılır. Bunu yapan geri dönemez."',
    hint: 'Kül Ovaları\'na giden mühür, harabelerin doğusundaki Lanetli Muhafız\'a bağlı.',
  },
  {
    id: 'r_tomb', scene: 'ruins', name: 'Mühürlü Mezar', type: 'vault', region: 'ruins',
    x: 520, y: 1420, radius: 56, xp: 260, points: 12, title: 'Mezar Fısıltısı',
    lore: 'Kapağında iki yılan ve bir taç kabartması var. İçeriden ritmik bir tıkırtı geliyor.',
    hint: 'Kript\'in en derin katında buna benzer bir lahit var.',
  },
  {
    id: 'r_cave', scene: 'ruins', name: 'Kemik Çukuru', type: 'cave', region: 'ruins',
    x: 1540, y: 1380, radius: 54, xp: 210, points: 9,
    lore: 'Yüzlerce kemik, hepsi aynı yöne, doğuya doğru uzanmış.',
    hint: 'Kemiklerin yönü Kül Kapısı\'nı gösteriyor.',
  },
  // Kül Ovaları
  {
    id: 'a_camp', scene: 'ash', name: 'Kül Kervanı', type: 'camp', region: 'ash',
    x: 420, y: 1120, radius: 58, xp: 320, points: 12, gold: 90,
    lore: 'Yanmış arabalar, erimiş tencereler. Kervan kül fırtınasına yakalanmış.',
    hint: 'Kervan kayıtlarında "erimiş örs" diye bir yer geçiyor.',
  },
  {
    id: 'a_forge', scene: 'ash', name: 'Erimiş Örs', type: 'shrine', region: 'ash',
    x: 1560, y: 1180, radius: 56, xp: 360, points: 14, title: 'Kül Ustası',
    lore: 'Yere gömülü dev bir örs. Dokununca avucunda sıcaklık kalıyor.',
    hint: 'Örs, Kül Lordu\'nun zırhını dövülmüş. Kapıyı açan da o.',
  },
  {
    id: 'a_journal3', scene: 'ash', name: 'Kömür Günlüğü', type: 'journal', region: 'ash',
    x: 900, y: 1080, radius: 52, xp: 300, points: 12,
    lore: '"Üçüncü günlük. Muhafız\'ın mührü kırıldı. Kül Lordu uyandı. Onu durdurmak için buzun içine inmeliyiz."',
    hint: 'Donmuş Yarık\'ta dördüncü bir günlük var.',
  },
  {
    id: 'a_altar', scene: 'ash', name: 'Obsidyen Sunak', type: 'altar', region: 'ash',
    x: 1100, y: 1360, radius: 56, xp: 340, points: 13,
    lore: 'Siyah camdan bir sunak. Üzerinde küllerden yapılmış bir el izi var.',
    hint: 'Sunak, Donmuş Yarık\'ın kapısındaki kül mührünü besliyor.',
  },
  // Donmuş Yarık
  {
    id: 'fr_cave', scene: 'frost', name: 'Buz Mağarası', type: 'cave', region: 'frost',
    x: 420, y: 260, radius: 58, xp: 520, points: 16,
    lore: 'Mağara duvarları mavi buz. İçeride donmuş bir sefer ekibi duruyor.',
    hint: 'Donmuş ekibin haritasında "sessiz nokta" işaretli.',
  },
  {
    id: 'fr_altar', scene: 'frost', name: 'Donmuş Sunak', type: 'altar', region: 'frost',
    x: 1520, y: 480, radius: 58, xp: 560, points: 18,
    lore: 'Buzun içine hapsolmuş bir sunak. Üzerindeki yazı: "Hükümdar uyurken dokunma."',
    hint: 'Hükümdar\'ın kalbi, yarığın güneyindeki taht odasında.',
  },
  {
    id: 'fr_camp', scene: 'frost', name: 'Kayıp Sefer Kampı', type: 'camp', region: 'frost',
    x: 700, y: 1180, radius: 58, xp: 500, points: 16, gold: 220,
    lore: 'Kar altında kalmış çadırlar. Ocakta hâlâ sıcak bir taş var.',
    hint: 'Sefer defteri: "Arena\'nın kapısı Hükümdar\'ın mührüyle kapanmış."',
  },
  {
    id: 'fr_still', scene: 'frost', name: 'Sessiz Nokta', type: 'rune', region: 'frost',
    x: 1480, y: 1320, radius: 54, xp: 620, points: 20, title: 'Sessizlik',
    lore: 'Rüzgar burada duruyor. Kar taneleri havada asılı kalmış gibi.',
    hint: 'Hiç kıpırdamadan durursan, sessizlik seni fark eder.',
  },
  {
    id: 'fr_journal4', scene: 'frost', name: 'Donmuş Günlük', type: 'journal', region: 'frost',
    x: 1080, y: 1420, radius: 52, xp: 540, points: 17,
    lore: '"Dördüncü günlük. Hükümdar\'ın adı Vharn. Onu yalnızca mühürlü tahtında durdurabiliriz."',
    hint: 'Taht, Donmuş Yarık\'ın güneyindeki Kadim Kapı\'nın ardında.',
  },
  // Kript
  {
    id: 'k_tomb', scene: 'krypt', name: 'Kript Muhafızı Lahdi', type: 'vault', region: 'krypt',
    x: 360, y: 620, radius: 56, xp: 240, points: 14, title: 'Kript Fısıltısı',
    lore: 'Lahdin kapağında "Üç kat in, bir kez dön" yazıyor.',
    hint: 'Kript\'in üçüncü katını tamamlarsan lahit açılır.',
  },
  {
    id: 'k_altar', scene: 'krypt', name: 'Karanlık Sunak', type: 'altar', region: 'krypt',
    x: 200, y: 900, radius: 54, xp: 260, points: 15,
    lore: 'Işığı yutan bir sunak. Yaklaşınca derinden bir uğultu duyuluyor.',
    hint: 'Sunak, Kadim Alan\'daki arenanın mührüyle aynı sembolü taşıyor.',
  },
  // Kadim Alan
  {
    id: 's_obelisk', scene: 'sanctum', name: 'Kadim Dikilitaş', type: 'rune', region: 'sanctum',
    x: 700, y: 380, radius: 56, xp: 800, points: 22,
    lore: 'Dikilitaşın üzerindeki yazı: "Dört mühür kırıldığında arena açılır."',
    hint: 'Dört bölge bossunu devirirsen Kadim Arena kapısı açılır.',
  },
  {
    id: 's_throne', scene: 'sanctum', name: 'Boş Taht', type: 'vault', region: 'sanctum',
    x: 700, y: 860, radius: 58, xp: 900, points: 24, title: 'Tahtsız',
    lore: 'Taht boş ama soğuk değil. Birisi az önce kalkmış gibi.',
    hint: 'Arena\'da kazandığın her zafer tahtı biraz daha ısıtıyor.',
  },
  // Büyük haritaların uzak kuşakları: yan yollar ve gizli köşeler
  {
    id: 'f_far_glade', scene: 'forest', name: 'Uzak Koru', type: 'shrine', region: 'forest',
    x: 4260, y: 2420, radius: 58, xp: 180, points: 10,
    lore: 'Ağaçlar burada iki kat sık. Ortada kimsenin basmadığı bir taş halka var.',
    hint: 'Halkanın ortasındaki taş, doğudaki Yosun Çukuru\'na giden gizli patikayı gösteriyor.',
  },
  {
    id: 'r_far_archive', scene: 'ruins', name: 'Yıkık Arşiv', type: 'journal', region: 'ruins',
    x: 4300, y: 2920, radius: 56, xp: 300, points: 14,
    lore: 'Raf kalıntıları arasında tek bir kitap duruyor: "Mühürlerin Soykütüğü".',
    hint: 'Kitap, doğudaki Sessiz Kütüphane\'nin bekçisinden bahsediyor.',
  },
  {
    id: 'r_far_shrine', scene: 'ruins', name: 'Kuru Çeşme', type: 'altar', region: 'ruins',
    x: 4100, y: 920, radius: 54, xp: 280, points: 13,
    lore: 'Çeşmeden su değil, ince kül akıyor. Altındaki oyma hâlâ sıcak.',
    hint: 'Kül, kuzeydoğudaki Mühürlü Kuyu\'nun bağlantısını işaret ediyor.',
  },
  {
    id: 'a_far_obelisk', scene: 'ash', name: 'Kavrulmuş Dikilitaş', type: 'rune', region: 'ash',
    x: 4200, y: 2200, radius: 56, xp: 430, points: 16,
    lore: 'Dikilitaşın yüzeyi erimiş; yazı ancak parmakla izlenerek okunuyor.',
    hint: 'Yazı: "Kor kervanı geçerken yolu kapatma." Doğudaki Kor Kervanı\'na bak.',
  },
  {
    id: 'a_far_camp', scene: 'ash', name: 'Kül Sığınağı', type: 'camp', region: 'ash',
    x: 4080, y: 680, radius: 56, xp: 400, points: 15, gold: 120,
    lore: 'Külün altına kazılmış küçük bir sığınak. İçinde hâlâ sıcak bir yatak var.',
    hint: 'Sığınakta "obsidyen çatlağı" diye çizilmiş bir ok var.',
  },
  {
    id: 'fr_far_veil', scene: 'frost', name: 'Buzul Perdesi', type: 'cave', region: 'frost',
    x: 4140, y: 1980, radius: 58, xp: 700, points: 20, title: 'Perdeyi Aşan',
    lore: 'Buzdan bir perde gibi duran duvarın ardında rüzgârın sesi kesiliyor.',
    hint: 'Perdenin ardındaki mezar, doğudaki Buzul Mezarı\'na açılıyor.',
  },
  // Bölgelere dağılmış yeni keşif izleri
  {
    id: 'f_wolf_hollow', scene: 'forest', name: 'Kurtlar Vadisi İni', type: 'cave', region: 'forest',
    x: 760, y: 1120, radius: 58, xp: 150, points: 8,
    lore: 'Vadinin ortasındaki in, kemiklerle çevrili. İçeriden kısık bir hırıltı geliyor.',
    hint: 'İnin duvarındaki pençe izleri kuzeydoğudaki Karanlık Orman\'ı gösteriyor.',
  },
  {
    id: 'f_dark_gate', scene: 'forest', name: 'Karanlık Orman Sınırı', type: 'rune', region: 'forest',
    x: 2580, y: 520, radius: 56, xp: 190, points: 10,
    lore: 'Ağaçların birden karardığı yerde yosun kaplı bir sınır taşı var. Üzerinde "geri dön" yazıyor.',
    hint: 'Taşın arkasındaki patika doğrudan Kayıp Kervan Yolu\'na çıkıyor.',
  },
  {
    id: 'r_broken_tower', scene: 'ruins', name: 'Devrilmiş Kule', type: 'vault', region: 'ruins',
    x: 3840, y: 1880, radius: 58, xp: 330, points: 15,
    lore: 'Yarısı toprağa gömülmüş kulenin merdivenleri hâlâ ayakta. En tepede bir mühür parlıyor.',
    hint: 'Mühür, doğudaki Muhafız Meydanı\'nın kapısıyla aynı deseni taşıyor.',
  },
  {
    id: 'r_watch_fire', scene: 'ruins', name: 'Kül Gözcüsü Kulesi', type: 'camp', region: 'ruins',
    x: 3200, y: 1500, radius: 56, xp: 320, points: 14, gold: 60,
    lore: 'Kulenin tepesinde sönmemiş bir mangal var. Gözcü, kül ovalarını izlemiş.',
    hint: 'Mangalın yanındaki not: "Kül fırtınası çukurunda yolu kaybetme."',
  },
  {
    id: 'a_glass_forest', scene: 'ash', name: 'Camlaşmış Orman', type: 'shrine', region: 'ash',
    x: 3820, y: 2620, radius: 58, xp: 470, points: 17,
    lore: 'Patlamayla cama dönmüş ağaçlar. Rüzgâr estiğinde kristal yapraklar çınlıyor.',
    hint: 'Kristallerin arasından doğuya giden gizli bir yol var.',
  },
  {
    id: 'a_storm_bowl', scene: 'ash', name: 'Kül Fırtınası Çanağı', type: 'cave', region: 'ash',
    x: 2500, y: 3180, radius: 58, xp: 460, points: 17,
    lore: 'Rüzgârın hiç dinmediği çukur. İçine girenlerin izleri birkaç adımda siliniyor.',
    hint: 'Çukurun merkezindeki taş, Kül Lordu\'nun ocağına giden yolu gösteriyor.',
  },
  {
    id: 'fr_heart_lake', scene: 'frost', name: 'Donmuş Göl\'ün Kalbi', type: 'altar', region: 'frost',
    x: 1200, y: 520, radius: 58, xp: 760, points: 21,
    lore: 'Buzun en kalın olduğu yerde mavi bir kalp gibi atan bir kristal var.',
    hint: 'Kalbin ritmi, güneydeki Buzul Mezarlığı\'yla aynı hızda atıyor.',
  },
  {
    id: 'fr_white_gate', scene: 'frost', name: 'Beyaz Perde Kapısı', type: 'rune', region: 'frost',
    x: 2200, y: 2400, radius: 56, xp: 700, points: 20,
    lore: 'Karın içinden yükselen buz kemer. Altından geçenlerin sesi bir süre duyulmuyor.',
    hint: 'Kemerin üstündeki yazı, doğudaki Beyaz Perde\'yi işaret ediyor.',
  },
  // Haritanın doğu ucundaki yeni kuşaklar
  {
    id: 'f_mist_watch', scene: 'forest', name: 'Sisli Sırt Gözcüsü', type: 'shrine', region: 'forest',
    x: 5620, y: 2920, radius: 58, xp: 230, points: 12,
    lore: 'Sisin içinden yükselen tek taş kule. Tepesinde eski bir gözcü ateşi yanıyor.',
    hint: 'Ateşin yönü doğudaki son bekçi tahtını gösteriyor.',
  },
  {
    id: 'f_root_sea', scene: 'forest', name: 'Kök Denizi', type: 'cave', region: 'forest',
    x: 5780, y: 560, radius: 58, xp: 250, points: 13,
    lore: 'Ağaç kökleri yerin üstünde bir deniz gibi dalgalanıyor. Aralarında bir mağara ağzı var.',
    hint: 'Köklerin altından geçen yol, haritanın doğusuna kestirme çıkıyor.',
  },
  {
    id: 'r_shattered_gate', scene: 'ruins', name: 'Kırık Sur Kapısı', type: 'vault', region: 'ruins',
    x: 5700, y: 3260, radius: 58, xp: 380, points: 16,
    lore: 'Dış surların çökmüş kapısı. Altında mühürlü bir geçit var.',
    hint: 'Geçidin üstündeki kabartma, doğudaki Muhafız Meydanı\'na açılıyor.',
  },
  {
    id: 'r_high_tower', scene: 'ruins', name: 'Unutulmuş Kule', type: 'rune', region: 'ruins',
    x: 5800, y: 620, radius: 56, xp: 400, points: 17,
    lore: 'Sisin içindeki kulenin tepesinde hâlâ yanan bir mühür var.',
    hint: 'Mühür, haritanın doğusundaki son meydanın kilidini gösteriyor.',
  },
  {
    id: 'a_obsidian_wave', scene: 'ash', name: 'Obsidyen Dalgası', type: 'cave', region: 'ash',
    x: 5620, y: 3260, radius: 58, xp: 520, points: 18,
    lore: 'Donmuş lav dalgasının altında bir mağara. İçeride camdan sarkıtlar parlıyor.',
    hint: 'Sarkıtların dizilişi Kül Lordu\'nun ocağına giden yolu gösteriyor.',
  },
  {
    id: 'a_last_kiln', scene: 'ash', name: 'Son Ocak', type: 'camp', region: 'ash',
    x: 5800, y: 620, radius: 56, xp: 500, points: 18, gold: 150,
    lore: 'Kül vadisinin ortasında sönmemiş bir ocak. Etrafında erimiş zırh parçaları var.',
    hint: 'Ocağın yanındaki not: "Ashkar\'ın ocağı daha doğuda."',
  },
  {
    id: 'fr_endless_ice', scene: 'frost', name: 'Sonsuz Buzun Kenarı', type: 'rune', region: 'frost',
    x: 5520, y: 3320, radius: 56, xp: 820, points: 22,
    lore: 'Buzun bitmediği yerde bir yazıt: "Buradan sonrası hükümdarın rüyası."',
    hint: 'Yazıtın gösterdiği yön, doğudaki buz tahtına çıkıyor.',
  },
  {
    id: 'fr_light_altar', scene: 'frost', name: 'Kuzey Işıkları Sunağı', type: 'altar', region: 'frost',
    x: 5620, y: 620, radius: 58, xp: 800, points: 21,
    lore: 'Buzdan sunağın üstünde dans eden mor ve yeşil ışıklar var.',
    hint: 'Işıklar söndüğünde sunağın altındaki kapı açılıyor.',
  },
];

export const TOTAL_SITES = DISCOVERY_SITES.length;

export class Exploration {
  constructor(game) {
    this.game = game;
    this.nearest = null;
    this.hinted = new Set();
    this.stageIndex = 0;
  }

  reset() {
    this.nearest = null;
    this.hinted.clear();
    this.stageIndex = 0;
  }

  sitesHere() {
    const sceneId = this.game.sceneId;
    return DISCOVERY_SITES.filter((site) => (site.scene || site.region) === sceneId);
  }

  update() {
    const game = this.game;
    const player = game.player;
    this.nearest = null;
    if (!player || player.dead) return;

    let bestDist = Infinity;
    for (const site of this.sitesHere()) {
      if (hasDiscovered(player, site.id)) continue;
      const d = dist(player.x, player.y, site.x, site.y);
      if (d < 300 && !this.hinted.has(site.id)) {
        this.hinted.add(site.id);
        const zone = game.currentZone();
        game.ui.toast(`Yakında bir şey var: ${SITE_TYPES[site.type].label} izi (${zone?.name || ''})`, 'warn');
        game.addFx({ type: 'nova', x: site.x, y: site.y - 8, radius: 50, color: SITE_TYPES[site.type].color, life: 0.8 });
      }
      if (d <= site.radius + 30 && d < bestDist) {
        bestDist = d;
        this.nearest = site;
      }
    }
  }

  discoverNearest() {
    if (!this.nearest) return null;
    return this.discover(this.nearest);
  }

  discover(site) {
    const game = this.game;
    const player = game.player;
    if (!player || !site) return null;
    if (!addDiscovery(player, site.id)) return null;
    ensureProgress(player);

    const zone = ZONES[site.region] || game.currentZone();
    const xp = Math.round(site.xp * (1 + (zone?.order || 1) * 0.18));
    player.progress.explorePoints += site.points || 0;
    if (site.gold) player.gold += site.gold;
    game.gainXp(xp);
    game.addFx({ type: 'nova', x: site.x, y: site.y - 10, radius: 90, color: SITE_TYPES[site.type].color, life: 0.9 });
    game.addFloatingText(site.x, site.y - 70, `+${xp} XP · +${site.points || 0} keşif`, '#7dd3fc', false);
    game.chat.system(`[Keşif] ${site.name} bulundu! +${xp} XP, +${site.points || 0} keşif puanı.`);
    game.ui.toast(`Keşif: ${site.name} (+${xp} XP)`, 'good');
    game.dailies.bump('discover', 1);
    game.dailies.bump('explore', site.points || 0);
    game.contracts?.onDiscover();
    game.dailies.checkMilestones();

    if (site.title) {
      const granted = addTitle(player, site.title);
      if (granted) {
        game.chat.system(`[Unvan] Yeni unvan kazandın: ${site.title}`);
        game.ui.toast(`Yeni unvan: ${site.title}`, 'legendary');
      }
    }
    if (site.hint) {
      setTimeout(() => {
        if (this.game.player) this.game.chat.system(`[İpucu] ${site.hint}`);
      }, 700);
    }

    this.checkStages();
    game.save();
    game.journalUI?.refresh();
    return site;
  }

  checkStages() {
    const player = this.game.player;
    if (!player) return;
    const percent = this.progress().percent;
    const stages = [
      { at: 25, title: 'Yol Bulucu' },
      { at: 50, title: 'Kâşif' },
      { at: 75, title: 'Haritacı' },
      { at: 100, title: 'Dünya Gezgini' },
    ];
    for (const stage of stages) {
      if (percent >= stage.at && !player.progress.titles.includes(stage.title)) {
        addTitle(player, stage.title);
        this.game.chat.system(`[Keşif] %${stage.at} tamamlandı — yeni unvan: ${stage.title}`);
        this.game.ui.toast(`Keşif %${stage.at}: ${stage.title}`, 'legendary');
      }
    }
  }

  progress() {
    const player = this.game.player;
    const found = player ? DISCOVERY_SITES.filter((site) => hasDiscovered(player, site.id)).length : 0;
    return {
      found,
      total: TOTAL_SITES,
      percent: Math.round((found / TOTAL_SITES) * 100),
      points: player?.progress?.explorePoints || 0,
    };
  }

  regionProgress(regionId) {
    const player = this.game.player;
    const sites = DISCOVERY_SITES.filter((site) => (site.scene || site.region) === regionId);
    const found = sites.filter((site) => hasDiscovered(player, site.id)).length;
    return { found, total: sites.length };
  }
}
