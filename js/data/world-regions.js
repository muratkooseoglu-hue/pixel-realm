/**
 * Büyük sahnelerin iç bölgeleri.
 *
 * Her bölge, haritada farklı bir zemin tonu, kendine özgü dekor yoğunluğu ve
 * M ile açılan dünya haritasında bir ad taşır. Oyuncu haritayı gezerken
 * "Kurtlar Vadisi", "Karanlık Orman", "Camlaşmış Orman" gibi yerlerin içinden
 * geçtiğini fark eder.
 */
export const SCENE_REGIONS = {
  town: [
    {
      id: 'market_square', name: 'Pazar Meydanı', x: 900, y: 650, r: 260,
      color: '#fbbf24', tint: '#2d3742', decor: 'camp',
      desc: 'Pazarcı Hakan’ın tezgâhı ve kasabanın en işlek meydanı.',
    },
    {
      id: 'craft_row', name: 'Usta Çarşısı', x: 820, y: 1010, r: 280,
      color: '#93c5fd', tint: '#2c3946', decor: 'camp',
      desc: 'Zırh ve silah ustaları, demirci ve kutsama taşı aynı sırada.',
    },
    {
      id: 'rest_hearth', name: 'Han ve Dinlenme', x: 1010, y: 1190, r: 240,
      color: '#fb923c', tint: '#303741', decor: 'camp',
      desc: 'Güvenli ateş; canın burada hızla yenilenir.',
    },
    {
      id: 'north_grove', name: 'Kuzey Korusu', x: 650, y: 300, r: 360,
      color: '#86efac', tint: '#263a35', decor: 'grove',
      desc: 'Kasabanın kuzeyindeki seyrek ağaçlık ve açık çayır.',
    },
    {
      id: 'east_gate', name: 'Doğu Kapısı', x: 1650, y: 760, r: 300,
      color: '#7dd3fc', tint: '#293945', decor: 'gate',
      desc: 'Fısıldayan Orman’a açılan kapı ve yol taşı.',
    },
    {
      id: 'krypt_road', name: 'Kript Yolu', x: 900, y: 1380, r: 210,
      color: '#a78bfa', tint: '#2b2c3d', decor: 'graves',
      desc: 'Kasabanın altındaki mühürlü mezara inen taş yol.',
    },
  ],
  forest: [
    {
      id: 'wolf_valley', name: 'Kurtlar Vadisi', x: 760, y: 1120, r: 470,
      color: '#f59e0b', tint: '#2b2418', decor: 'wolf',
      desc: 'Kurt inleri, parçalanmış postlar ve eski avcı tuzakları.',
    },
    {
      id: 'whispering_grove', name: 'Fısıldayan Koru', x: 1540, y: 760, r: 470,
      color: '#4ade80', tint: '#193a2a', decor: 'grove',
      desc: 'Yolun ilk açıldığı yer. Rüzgâr yapraklarda konuşuyor gibi.',
    },
    {
      id: 'dark_forest', name: 'Karanlık Orman', x: 2580, y: 520, r: 610,
      color: '#22c55e', tint: '#0f221a', decor: 'dark',
      desc: 'Işığın zor geçtiği yaşlı ağaçlar; gözler karanlıkta parlıyor.',
    },
    {
      id: 'caravan_road', name: 'Kayıp Kervan Yolu', x: 3600, y: 760, r: 540,
      color: '#fbbf24', tint: '#332d1c', decor: 'caravan',
      desc: 'Kırık tekerlekler ve yağmalanmış sandıklar bu yolu işaretliyor.',
    },
    {
      id: 'moss_hollow', name: 'Yosun Çukuru', x: 4040, y: 2420, r: 540,
      color: '#84cc16', tint: '#1e2f1b', decor: 'swamp',
      desc: 'Diz boyu yosun, çürüyen kökler ve parlayan spor halkaları.',
    },
    {
      id: 'moon_glade', name: 'Ay Işığı Açıklığı', x: 2680, y: 1500, r: 500,
      color: '#7dd3fc', tint: '#1c3330', decor: 'moon',
      desc: 'Taş halka, gece boyunca ay ışığını topluyor.',
    },
    {
      id: 'sylvanor_throne', name: 'Sylvanor’un Tahtı', x: 6500, y: 1130, r: 430,
      color: '#f87171', tint: '#2a1d1d', decor: 'throne',
      desc: 'Ormanın sonundaki kök taht. Son bekçi burada uyuyor.',
    },
    {
      id: 'misty_ridge', name: 'Sisli Sırt', x: 5620, y: 2920, r: 760,
      color: '#94a3b8', tint: '#1b2a28', decor: 'swamp',
      desc: 'Ağaçların seyreldiği, sisin yere çöktüğü uzun sırt.',
    },
    {
      id: 'ancient_sea', name: 'Kadim Ağaç Denizi', x: 5780, y: 560, r: 700,
      color: '#10b981', tint: '#0e2019', decor: 'dark',
      desc: 'Ufka kadar uzanan dev ağaçlar; patikalar kayboluyor.',
    },
  ],
  ruins: [
    {
      id: 'dead_gate', name: 'Ölü Şehir Kapısı', x: 520, y: 820, r: 430,
      color: '#94a3b8', tint: '#24222c', decor: 'gate',
      desc: 'Devrilmiş kapı sütunları ve ilk nöbetçi iskeletleri.',
    },
    {
      id: 'archive_district', name: 'Sessiz Arşiv', x: 2600, y: 920, r: 550,
      color: '#c084fc', tint: '#2a2235', decor: 'archive',
      desc: 'Tozlu raflar, kırık yazıtlar ve fısıldayan hayaletler.',
    },
    {
      id: 'bone_fields', name: 'Kemik Tarlaları', x: 2100, y: 1520, r: 520,
      color: '#cbd5e1', tint: '#2e2a30', decor: 'bones',
      desc: 'Yüzlerce kemik aynı yöne, doğuya uzanmış.',
    },
    {
      id: 'grave_valley', name: 'Mezarlar Vadisi', x: 3000, y: 2900, r: 600,
      color: '#5eead4', tint: '#1f2e2c', decor: 'graves',
      desc: 'Eğik mezar taşları ve yerin altından gelen tıkırtılar.',
    },
    {
      id: 'broken_tower', name: 'Devrilmiş Kule', x: 3840, y: 1880, r: 520,
      color: '#f59e0b', tint: '#2d2624', decor: 'tower',
      desc: 'Yarısı toprağa gömülmüş kule; merdivenleri hâlâ ayakta.',
    },
    {
      id: 'guardian_square', name: 'Muhafız Meydanı', x: 6700, y: 1280, r: 440,
      color: '#f87171', tint: '#301d2a', decor: 'throne',
      desc: 'Lanetli Muhafız’ın mühürlediği son meydan.',
    },
    {
      id: 'shattered_walls', name: 'Kırık Surlar', x: 5700, y: 3260, r: 760,
      color: '#a78bfa', tint: '#282235', decor: 'archive',
      desc: 'Şehrin dış surları; taş blokları arasında gizli geçitler var.',
    },
    {
      id: 'forgotten_tower', name: 'Unutulmuş Kule', x: 5800, y: 620, r: 700,
      color: '#fbbf24', tint: '#2b2620', decor: 'tower',
      desc: 'Haritanın kuzeydoğusunda, sisin içinden yükselen tek kule.',
    },
  ],
  ash: [
    {
      id: 'ash_gate', name: 'Kül Kapısı Yolu', x: 520, y: 800, r: 430,
      color: '#fb923c', tint: '#33241c', decor: 'gate',
      desc: 'Harabelerden gelen yolun küllendiği ilk nokta.',
    },
    {
      id: 'ember_road', name: 'Kor Kervanı Yolu', x: 1900, y: 650, r: 520,
      color: '#fbbf24', tint: '#342c1a', decor: 'caravan',
      desc: 'Köz hâlâ parlayan araba kalıntıları yol boyunca uzanıyor.',
    },
    {
      id: 'caster_circle', name: 'Lav Büyücüleri Çemberi', x: 2160, y: 1220, r: 520,
      color: '#ef4444', tint: '#331b1b', decor: 'casters',
      desc: 'Yerde yanan bir çember; lav büyücüleri burada toplanıyor.',
    },
    {
      id: 'glass_forest', name: 'Camlaşmış Orman', x: 3820, y: 2620, r: 570,
      color: '#a3e635', tint: '#252a1d', decor: 'glass',
      desc: 'Patlamayla cama dönmüş ağaçlar, keskin obsidyen yapraklar.',
    },
    {
      id: 'storm_bowl', name: 'Kül Fırtınası Çanağı', x: 2500, y: 3180, r: 520,
      color: '#f97316', tint: '#30211a', decor: 'storm',
      desc: 'Rüzgârın hiç dinmediği, görüşün küle döndüğü çukur.',
    },
    {
      id: 'ash_crater', name: 'Yanmış Düzlük', x: 940, y: 940, r: 420,
      color: '#fb7185', tint: '#331f1c', decor: 'crater',
      desc: 'Ortasında dev bir krater olan kömürleşmiş düzlük.',
    },
    {
      id: 'ashlord_forge', name: 'Kül Lordu’nun Ocağı', x: 6500, y: 1060, r: 450,
      color: '#ef4444', tint: '#341b18', decor: 'throne',
      desc: 'Erimiş örslerle çevrili son ocak; Ashkar burada bekliyor.',
    },
    {
      id: 'obsidian_sea', name: 'Obsidyen Denizi', x: 5620, y: 3260, r: 760,
      color: '#f97316', tint: '#2b1e1a', decor: 'crater',
      desc: 'Siyah camdan dalgalar gibi donmuş lav akıntıları.',
    },
    {
      id: 'ash_valley', name: 'Kül Vadisi', x: 5800, y: 620, r: 700,
      color: '#fbbf24', tint: '#30271b', decor: 'storm',
      desc: 'Rüzgârın külü duvar gibi savurduğu geniş vadi.',
    },
  ],
  frost: [
    {
      id: 'frozen_lake', name: 'Donmuş Göl', x: 1200, y: 520, r: 520,
      color: '#7dd3fc', tint: '#1d3543', decor: 'lake',
      desc: 'Buzun altında kımıldayan gölgeler ve mavi kristaller.',
    },
    {
      id: 'lost_camp', name: 'Kayıp Sefer Kampı', x: 800, y: 1200, r: 480,
      color: '#e2e8f0', tint: '#22303a', decor: 'camp',
      desc: 'Kar altında kalmış çadırlar; ocakta hâlâ sıcak bir taş var.',
    },
    {
      id: 'witch_cove', name: 'Cadı Koyu', x: 2020, y: 1080, r: 480,
      color: '#f0abfc', tint: '#2a2338', decor: 'witch',
      desc: 'Buz üstüne çizilmiş büyüler ve mor ışıklı sunaklar.',
    },
    {
      id: 'glacier_tomb', name: 'Buzul Mezarlığı', x: 3000, y: 2600, r: 580,
      color: '#a5f3fc', tint: '#1e3741', decor: 'graves',
      desc: 'Buzun içinde yüzleri seçilen heykeller ve donmuş lahitler.',
    },
    {
      id: 'white_veil', name: 'Beyaz Perde', x: 4140, y: 1980, r: 520,
      color: '#bae6fd', tint: '#1f3947', decor: 'veil',
      desc: 'Buzdan bir perde; ardında rüzgârın sesi kesiliyor.',
    },
    {
      id: 'frost_throne', name: 'Hükümdar’ın Tahtı', x: 6400, y: 1160, r: 450,
      color: '#38bdf8', tint: '#1b2d42', decor: 'throne',
      desc: 'Donmuş Hükümdar Vharn’ın buz tahtı ve son kapı.',
    },
    {
      id: 'endless_ice', name: 'Sonsuz Buz Alanı', x: 5520, y: 3320, r: 760,
      color: '#7dd3fc', tint: '#1c303d', decor: 'veil',
      desc: 'Ufka uzanan düz buz; ayak izleri arkanda kayboluyor.',
    },
    {
      id: 'northern_lights', name: 'Kuzey Işıkları', x: 5620, y: 620, r: 700,
      color: '#a78bfa', tint: '#202b40', decor: 'witch',
      desc: 'Gökyüzünde mor ve yeşil ışıkların dans ettiği buz sahası.',
    },
  ],
};

SCENE_REGIONS.sanctum = [
  {
    id: 'ancient_court', name: 'Kadim Avlu', x: 700, y: 600, r: 400,
    color: '#c084fc', tint: '#242535', decor: 'archive',
    desc: 'Dikilitaşlar, sönmüş sunaklar ve arena kapısı.',
  },
  {
    id: 'empty_throne', name: 'Boş Taht', x: 700, y: 860, r: 220,
    color: '#fbbf24', tint: '#2d2b35', decor: 'throne',
    desc: 'Sahipsiz taht; zaferlerle biraz daha ısınıyor.',
  },
];

SCENE_REGIONS.krypt = [
  {
    id: 'crypt_entrance', name: 'Kript Girişi', x: 360, y: 1040, r: 260,
    color: '#94a3b8', tint: '#1f252d', decor: 'graves',
    desc: 'Kasabadan inen basamaklar ve ilk nöbetçi lahitleri.',
  },
  {
    id: 'sealed_hall', name: 'Mühürlü Salon', x: 360, y: 620, r: 340,
    color: '#a78bfa', tint: '#222633', decor: 'archive',
    desc: 'Üç kat aşağı inen mezarın kalbi; kat bekçisi burada.',
  },
];

export function regionsFor(sceneId) {
  return SCENE_REGIONS[sceneId] || [];
}

/** Verilen noktanın içinde bulunduğu (veya en yakın) iç bölgeyi döndürür. */
export function regionAtPosition(sceneId, x, y) {
  const regions = regionsFor(sceneId);
  if (!regions.length) return null;
  let best = null;
  let bestScore = Infinity;
  for (const region of regions) {
    const distance = Math.hypot(x - region.x, y - region.y);
    if (distance <= region.r) {
      const score = distance / region.r;
      if (score < bestScore) {
        best = region;
        bestScore = score;
      }
    }
  }
  return best;
}
