# Pixel Realm — 3–4 Saatlik Geliştirme Planı

Bu plan, 60 seviye ekipman vitrini, harita doluluğu, düşüş ekonomisi ve pasif ağaç görselleri
taleplerini sırayla ele alır. Her adım kendi kabul kriteriyle biter; bir sonrakine geçmeden
`node --check` ve tarayıcı kontrolü yapılır.

## Durum özeti

| # | Paket | Süre | Durum |
|---|-------|------|-------|
| 1 | 1–60 ekipman basamakları ve dükkân kataloğu | 45 dk | Tamamlandı |
| 2 | Av alanlarını haritanın tamamına yayma | 55 dk | Tamamlandı |
| 3 | Alana özel ganimet ve kademeli düşüş ekonomisi | 30 dk | Tamamlandı |
| 4 | Pasif ağaç yerleşimi ve görsel katman | 45 dk | Tamamlandı |
| 5 | Harita/keşif cilası ve denge turu | 30 dk | Tamamlandı |
| 6 | Uçtan uca oynanış ve performans doğrulaması | 20 dk | Kısmen tamam |
| 7 | Yol ağı, görsel yenileme, dükkân düzeni ve kaydırma çubukları | 60 dk | Tamamlandı |
| 8 | Görsel katman 2: ışık, doku, karakter ve arayüz cilası | 45 dk | Tamamlandı |
| 9 | Karşılaştırma, denge simülasyonu, takım, kodeks, haftalık, rehber, filtre, ayarlar, kayıt, touch, müzik, zindan, boss fazları | 1 gün | Tamamlandı |
| 10 | Görsel derinlik programı — 10 adım | 90 dk | Tamamlandı |
| 11 | Oynanış paketi: efekt katmanı, silah izleri ve vuruş mekanikleri | 60 dk | Tamamlandı |
| 12 | Modelleme, silah efektleri ve savaş hissiyatı (10 adım, FPS bütçeli) | 7–9 saat | Tamamlandı (R80–R89) — `docs/PLAN-VISUAL.md` |

## 1. Ekipman basamakları — tamamlandı

- [x] `TIER_LEVELS` 1, 5, 10 ... 60 olacak şekilde 13 basamağa çıkarıldı.
- [x] 8 silah türünün her biri için 13 farklı silah; 3 zırh ailesi × 5 parça × 13 basamak.
- [x] 40, 45, 50, 55 ve 60. seviye isimleri eklendi; isim çakışması sıfır.
- [x] Zırh ustası 195 parçayı 7 sayfada, silah ustası 104 parçayı 5 sayfada gösteriyor.
- [x] Kartlarda sınıf gereksinimi, kademe ve seviye bilgisi korunuyor.
- **Kabul:** 60. seviye ürünleri vitrinde; her türün 13 basamağı var; isim tekrarı yok.

## 2. Harita doluluğu — tamamlandı

- [x] Av alanı sayısı 21 → 37'ye çıkarıldı.
- [x] Her büyük haritada 9–10 alan; kuzey, güney, doğu, batı ve orta kuşaklar kapsandı.
- [x] Her alana haritanın batı omurgasından yatay, ana yoldan dikey bağlantı eklendi.
- [x] Alan yolları üzerindeki ağaç/kaya gibi engeller temizlendi.
- [x] Yeni alanların hepsine kendi slot boss'u ve kendi özel eşyası tanımlandı.
- **Kabul:** Dört haritada tüm alanlar sınır içinde; yol üstünde engel yok; boss ve özel eşya eksiksiz.

## 3. Düşüş ekonomisi — tamamlandı

- [x] Normal ekipman düşüşü %17 → %8, elit %40 → %24, boss %100 → %90.
- [x] Av alanı çöp eşya ve özel eşya oranları düşürüldü.
- [x] Taş kademesi yaratık seviyesine bağlandı:
  - 1–9: yalnızca T1
  - 10–19: T2'ye kadar
  - 20–34: T3'e kadar
  - 35+: T4
- [x] İlk haritada T4 taş düşmesi imkânsız hale getirildi.
- **Kabul:** `maxGemTierForLevel` sınırı testte doğru; ilk harita boss'u T1 üretiyor.

## 4. Pasif ağaç — tamamlandı

- [x] Düz sütunlar yerine merkezden dört kola açılan radyal yerleşim.
- [x] Eğrisel bağlantılar, dal renkleri, açık/kapalı/aktif çizgi durumları.
- [x] Düğümlerde dal simgesi, derece noktaları, seçim halkası ve koyu etiket zemini.
- [x] Dal başına harcanan puan göstergesi.
- [x] Düğüme tıklayınca yalnızca seçim; puan harcama ayrı "Puan ver" düğmesinde.
- [x] Mobilde yatay kaydırılabilir ağaç tuvali.
- **Kabul:** Düğümler çakışmıyor, seçim detayı açılıyor, puan verme yanlışlıkla olmuyor.

## 5. Sıradaki: harita ve keşif cilası — 30 dk

- [x] Dünya haritasında av alanı yolları ince çizgi olarak ayrıldı.
- [x] Keşfedilmemiş av alanlarının adları dünya haritasında gizlendi.
- [x] Yeni alanların `hint` metnini av günlüğünde daha belirgin göster (R72).
- [x] Yol kavşaklarına yön tabelası yerleştir.
- [x] Her patika alanın ortasına oturan bir meydanla biter; uçta yol işareti durur.
- **Kabul:** Harita üzerinde tüm alanlara giden yol görünür; av günlüğü 37 alanı listeler.

## 6. Doğrulama — tamamlandı

- [x] Dört haritada FPS ve prop sayısı ölçümü.
- [x] Dükkânda ilk/son sayfa ve kademe sayıları.
- [x] Dükkânda satın alma ve `Satıldı` durumu (R74: altın düştü, satır `Satıldı`
      kaldı; kilitli eşyada altın harcanmıyor).
- [x] 60. seviye ekipmanın kuşanma ve istatistik etkisi (R74: `verify-equip-reqs`
      T13 parçaların saldırı/zırh/canı yükselttiğini ve Sv59'da kilitli olduğunu
      doğruluyor).
- [x] Pasif ağaçta düğüm seçimi ve ayrı "Puan ver" akışı.
- [x] Konsol hatası taraması.
- **Kabul:** Konsol temiz, FPS 55+, kayıt şeması `pixelrealm.save.v1` değişmemiş.

## 7. Yol ağı, görsel yenileme ve dükkân düzeni — tamamlandı

- [x] Av alanı patikaları tek bir ağa bağlandı: her alan en yakın yol düğümüne L çizer,
      kendisi düğüm olur; paralel/kesişen yol yığını kalktı.
- [x] Dört haritada da bütün alanlar yola bağlı (orman 9/9, harabeler 10/10, kül 9/9,
      donmuş 9/9); her alanın girişinde yol işareti, kavşakta yön tabelası var.
- [x] Yaratık ve boss çizimi `js/world/monster-art.js` dosyasına taşındı: katmanlı gövde,
      uzuv, zırh, boynuz, parlayan göz, boss tacı ve kanat/kuyruk detayları.
- [x] Oyuncu görünümü: sınıf zırh paleti, gövde gradyanı, siluet konturu, ışık kenarı ve
      zırh kuşanınca dalgalanan pelerin.
- [x] Arayüz pencerelerinde ince, oyuna uygun kaydırma çubuğu; `scrollbar-gutter: stable`
      ile sayfa zıplaması kalktı.
- [x] Dükkân yeniden düzenlendi: silah ustasında yalnızca yaygın Sv 1 silahları (8 tür),
      zırh ustasında her sınıfın Sv 1–30 arası 7 yaygın takımı (105 parça, 7 sayfa).
      Kartlarda takım başlığı, seviye ve nadirlik şeridi gösteriliyor.
- [x] Alışveriş ve `Satıldı` durumu sayfa değiştirince korunuyor.
- **Kabul:** `dev/verify-map.mjs` ve `dev/verify-shop.mjs` temiz; dükkânda 105 zırh /
  8 silah; satın alma altını düşürüyor ve satır `Satıldı` kalıyor.

## 8. Görsel katman 2 — tamamlandı

- [x] Zemin döşemeleri 64 → 32/48 px'e indirildi; büyük kare tekrarı kırıldı.
- [x] Ormanda zemin "ağaç arası ışık lekesi" katmanı; haritalarda çiçek, çalı, taş ve
      kül/kristal çeşitliliği artırıldı (orman ~1760, harabeler ~1670, kül ~1620,
      donmuş ~1580 dekor).
- [x] Ekran uzayında biyoma özel ışık huzmeleri (gündüz güçlü, gece söner).
- [x] Yaratıklara kendi aksan renginde hafif hale; oyuncuya yumuşak temas gölgesi.
- [x] Oyuncu yüzü: iki göz, bakış bebeği, saç parlaması, sınıf göğüs amblemi.
- [x] Açık portallarda yörüngede dolaşan kıvılcımlar.
- [x] Eşya kartlarında cam parlaklığı, nadir çerçeve ve üzerine gelince ışık süpürmesi;
      modal çerçevelerinde üst ışık çizgisi, düğmelerde kalkma efekti.
- **Kabul:** Konsol temiz; orman 40 FPS, donmuş yarık 51 FPS (önizleme panelinde,
  tuval arka belleği şişkin olduğu için mutlak değer değil, karşılaştırma amaçlı).

## 9. Oyun değeri paketi — tamamlandı

- [x] **Eşya karşılaştırma**: tooltip'te DPS ve etkin can (EHP) farkı, kuşanınca ne değişir.
- [x] **Denge simülasyonu** (`dev/sim.mjs`): bant başına XP/altın/saat, seviye başına öldürme,
      eşya değeri eğrisi, eşik assert'leri.
- [x] **Takım bonusları** (`systems/sets.js`): 2/4/5 parça eşikleri, aile imzası
      (diken / kritik+hız / şifa+mana), tooltip'te canlı takım durumu.
- [x] **Kodeks** (`systems/codex.js`): yaratık türleri + eşya tabanları, 5 eşikte altın/unvan.
- [x] **Ganimet filtresi** (`systems/loot-filter.js`): eşik altını otomatik satış,
      çantada tek tuşla “Değersizleri sat”.
- [x] **İlk 15 dakika rehberi** (`systems/guide.js`): 6 adım, tek hedef, HUD kartı, atlanabilir;
      15. seviye üstünde otomatik gizlenir.
- [x] **Haftalık hedefler** (`systems/weekly.js`): tarih tohumlu 3 hedef, kayıtlı ilerleme, tek seferlik ödül.
- [x] **Dokunmatik kontroller** (`ui/touch.js`): sanal joystick + saldırı/iksir/yetenek/etkileşim.
- [x] **Prosedürel ortam müziği** (`systems/audio.js`): biyoma göre akor yastığı, savaşta tempo artışı.
- [x] **Ayarlar/erişilebilirlik** (`ui/settings-ui.js`): hareket azaltma, nadirlik desenleri, sarsıntı,
      ışık huzmesi, ses/müzik düzeyi, ganimet filtresi, yazı ölçeği.
- [x] **Kayıt güvenliği** (`systems/save.js`): JSON dışa/içe aktarma, otomatik yedek, sürüm kontrolü.
- [x] **Prosedürel zindan** (`systems/dungeon.js`): tohumlu kat kompozisyonu + 5 modifikatör
      (Karanlık, Veba, Sürü, Açgözlülük, Kırılgan Taş), ödül/tehlike çarpanları.
- [x] **Boss fazları** (`systems/boss-phases.js`): %66 ve %33'te ilan edilen imza hareketi
      (çağırma, halka, lav havuzu, yavaşlatma, yenilenme, öfke).
- [x] Doğrulama: `dev/sim.mjs`, `dev/verify-systems.mjs`, `dev/verify-map.mjs`, `dev/verify-shop.mjs`.

## 10. Görsel derinlik programı — tamamlandı

Amaç: figür iskeletinin üstüne malzeme, hacim ve ışık tutarlılığı eklemek; her
adım tek bir görsel boşluğu kapatır ve `node --check` + sahne kontrolüyle biter.

| # | Adım | Dosya | Kabul |
|---|------|-------|-------|
| 1 | Yumuşak temas gölgesi: önbellekli radyal leke, tüm harita/yaratık/NPC/bot gölgeleri | `world/render.js` | Gölge kenarı sert değil; her karede gradyan kurulmuyor |
| 2 | Malzeme paleti: çelik/ahşap/sarma tek kaynak, kademeye göre metal | `world/gear-render.js` | Silah ve kasklar aynı ışığı paylaşıyor |
| 3 | Kabza sargısı ve balçak: kademeyle artan sargı, altın geçiş | `world/gear-render.js` | T1 sade, T7 altın sargılı okunuyor |
| 4 | Açık yüzlü kask: kubbe kafatasında biter, göz/ağız görünür | `world/gear-render.js` | Ağır kaskta gözler siperliğin altında kalmıyor |
| 5 | Cübbe/etek: belden aşağı kumaş, yürürken salınım | `world/figure-art.js` | Büyücü/şifacı ve yaşlı NPC etekli |
| 6 | Okçu sadağı: sırtta deri kılıf + üç ok | `world/render.js` | Okçu oyuncu ve bot ayrışıyor |
| 7 | Omuzluk perçinleri ve iç kenar ışığı (T3+) | `world/render.js` | Zırh kademesi omuzda okunuyor |
| 8 | Eşya kartı kademe dili: T7 altın çerçeve, ikon gölgesi | `styles-extras.css` | Kart vitrinde kademeyi gösteriyor |
| 9 | Portre ışığı: yüz hacmi, çene ve boyun gölgesi | `ui/portrait.js` | Portre düz leke değil |
| 10 | Sanat dokümanı ve doğrulama | `docs/ART.md` | `node --check` + `dev/verify-*` temiz |

- [x] 1. Yumuşak temas gölgesi (tek sefer üretilen 64 px leke, ölçeklenerek çizilir).
- [x] 2. `MATERIAL` paleti + `metalOf(tier)`; silah gövdelerinde sabit hex kalmadı.
- [x] 3. `weaponGrip()`: kılıç, balta ve topuz aynı kabza dilini kullanıyor.
- [x] 4. Ağır kask yüksekliği 11 → 7.6, burun koruması kısaldı, alın taşı kubbeye gömüldü.
- [x] 5. `drawHuman` `skirt` / `skirtTrim` seçeneği; kıvrım, etek ucu şeridi ve salınım.
- [x] 6. Ranger oyuncu ve botta sadak; yay teli rengi sınıf vurgusundan geliyor.
- [x] 7. T3+ omuzlukta üç perçin + iç elips; T6+ altın diken korundu.
- [x] 8. `.item-tile.tier-7` altın iç ışık, `tile-icon` gölgesi.
- [x] 9. Yüz ışığı, çene gölgesi ve boyun gölgesi portreye eklendi.
- [x] 10. `docs/ART.md` "Malzeme ve gölge dili" bölümü yazıldı; tüm doğrulamalar koşuldu.

## 11. Oynanış paketi — tamamlandı

- [x] **`ring` efekti çizildi**: 12 yetenek (Kırılmaz İrade, Kutsal Alan, Kartal
      Gözü, Koruyucu Işık, İlahi Zincir...) bu efekti çağırıyordu ama `drawFx`
      içinde karşılığı yoktu; hiçbir şey görünmüyordu. Artık çift katmanlı halka,
      içe sönen dolgu ve yaşam eğrisiyle çiziliyor.
- [x] **`slash` yenilendi**: geniş soluk yol + parlak orta yay + beyaz çekirdek +
      uç parıltısı; `weight` ve `spread` ile yetenek ağırlığı, `flip` ile yön.
      `angle` verilmeyen çağrılar artık NaN üretmiyor.
- [x] **`impact` efekti**: kritik vuruş ve infaz için beyaz çekirdek, sekiz ışın
      ve ince şok halkası. Kritikler artık normal vuruş kıvılcımıyla aynı değil.
- [x] **Silaha özel temel vuruş**: kılıç/balta yay, topuz/relik temas, yay ve
      arbalet ok, asa/küre mermi; renk ve ağırlık silah türünden geliyor.
- [x] **Savurma yönü**: ardışık vuruşlarda yay sağ/sol değişiyor; gövdedeki
      savurma izi de aynı yönü izliyor.
- [x] **Kombo bitirici**: 5. vuruşta +%20 hasar, halka, "KOMBO!" ve sarsıntı.
- [x] **İnfaz**: %10 can altındaki normal yaratık kritikle anında düşüyor.
- [x] **Mükemmel kaçınma**: atılma dokunulmazlığında sıyrılan vuruş 2.5 sn
      +%18 kritik ve mana iadesi veriyor; HUD anında güncelleniyor.
- [x] Ağır yeteneklere `weight` verildi (Ağır Vuruş 1.5, Alev Topu 1.25,
      Arkana Mızrağı 1.3, Zehirli Ok 1.1, Kasırga 0.9).
- [x] `docs/BALANCE.md` vuruş mekanikleri ve `docs/ART.md` efekt dili güncellendi.

## 12. Modelleme, silah efektleri ve savaş hissiyatı — tamamlandı

Plan `docs/PLAN-VISUAL.md`; adım adım sonuçlar `docs/AUDIT.md` tur notlarında,
kapılar `dev/verify-*.mjs` içinde. On adımın hepsi tek tek ölçülüp kapatıldı.

| Adım | Ne yapıldı | Ölçüm (p50 / p95) |
|---|---|---|
| 1 | Pişirme çekirdeği `ModelCache` + `viewBench` (R80) | taban ölçüldü: 30 yaratık 10,4–11,6 ms |
| 2 | Yaratık gövdesi: 5 poz karesi, boss anlık (R81) | 3,9–4,1 → **2,2 / 5,2–5,4 ms** |
| 3 | İnsan iskeleti tek kaynak + pişmiş figür (R82) | 4,5–4,7 → **2,3–2,4 / 4,8–6,4 ms** |
| 4 | Katmanlı ekipman pişti (R83) | 4,6 → **2,1 / 2,9–3,0 ms** |
| 5 | LOD + "Basit modeller" + NPC pişirmesi (R84) | 2,3–2,6 → **1,0–1,4 ms** |
| 6 | Pişmiş savurma yayı, 8 kare (R85) | 1,2 → **0,9–1,0 / 1,6–2,0 ms** |
| 7 | Pişmiş temas karesi + kritik varyantı (R86) | 2,5 → **2,0 / 6,0–6,5 ms** |
| 8 | Mermiler kova başına tek yol (R87; sprite yolu ölçümle reddedildi) | 2,7 → **2,3 / 5,2 ms** |
| 9 | Vuruş hissiyatı: yönlü geri savurma, donma/hazırlık kapıda (R88) | savurma 2 px → 6.387 piksel; `reducedMotion` 0 |
| 10 | Sıcak yol denetimi: gölge pişti, 1× kanıtı, tavanlar (R89) | pişmiş 0 gradyan/kare; p95 farkı yok |

- **Kapılar:** `verify-model-bake` (36), `verify-monster-model` (39),
  `verify-human-model` (52), `verify-human-gear-model` (19), `verify-model-lod` (26),
  `verify-slash-fx` (38), `verify-impact-fx` (51), `verify-projectile-fx` (57),
  `verify-impact-feel` (15), `verify-visual-budget` (14), `verify-frame-alloc` (23).
  Toplam **65 kapı, 0 hata**; `SIM_OK`; `dev/bench.mjs` **0,223 ms** (bütçe 2 ms).
- **Dokunulmayanlar:** hasar formülü, `SAVE_VERSION`, `swingLock`/kombo sayacı,
  kayıt biçimi. Hissiyat ve efektler yalnız geri bildirim katmanı.
- **Kare hızı (R90):** gerçek `requestAnimationFrame` dağılımı, sekme görünürken
  ölçüldü — boşta **60,1 FPS** (p95 16,8 ms, 20 s'de 0 kare >33 ms), ağır efekt
  yükünde **60,0 FPS** (tek kare >33 ms), sürdürülebilir savaşta **58,8 FPS**
  (karelerin %1,7'si >33 ms, en uzun 50,4 ms). Yöntem, tablo ve sınırlar
  `docs/AUDIT.md` "Gerçek kare hızı ölçümü (R90)".
- **Kare başına ayırma (R91):** savaş takılmalarının en olası kaynağı olan
  kare başına dizi/nesne/gradyan üretimi kaldırıldı (`world/frame-buffers.js`):
  çizim listesi, ışık listesi ve mermi listesi havuzdan; atmosfer katmanları
  önbellekli gradyan + `globalAlpha`; yaratık durum ikonları sabit tablo;
  `processTimed` yerinde ayıklama. Ölçüm: `renderScene` gövdesinden gelen gradyan
  **2 → 0**, karedeki toplam 27 → 25; güneş/gün batımı/hasar kenarı pikselde
  **birebir aynı**, gecede en büyük fark 5/255. Ayrıntı `docs/AUDIT.md`
  "Kare başına ayırma (R91)". (Toplam sayılar için düzeltme: R93.)
- **Ölçüm düzeltmesi (R93, kod yok):** R91/R92 tarayıcı ölçümleri elle
  `renderScene` çağırırken `modelCache.beginFrame()`i atlıyordu; pişirme bütçesi
  tükenince oyuncu her kare canlı iskeletle çizildi. Düzeltilmiş kararlı durumda
  kare başına gradyan **2** (silah katmanı + av noktası); `renderScene` gövdesi ve
  huzmeler gerçekten 0. Senkron kare maliyeti: `renderScene` p50 1,1 / p99 9,6 ms,
  `update` p50 0,2 / p99 1,3 ms; 8 ms üstü 11/800 kare, hepsi çizimde. Ayırmayı
  azaltmanın sıçrama sıklığını düşürdüğü ilk 400 karelik koşuda görülemedi
  (R94'te 500 karelik koşularla düzeltildi). Ayrıntı `docs/AUDIT.md` R93.
- **Takılma ayrıştırması (R94, kod yok):** `ctx` sarmalanıp 2 ms üstü boşluklar
  kaydedildi. Sıçrama tek çizim işleminde değil, kare içi duraklamada (kare
  başında 9 ms; `shadow` içinde 7,6–9,1 ms). Zemin parçası boyama sürekli kaynak
  değil. **Ayırma 3× sıçrama veriyor:** 500 karede efektsiz 5, yeniden kullanılan
  24 efekt 6, her karede yeniden kurulan 24 efekt **16** (en uzun 128 ms). R93'ün
  "gösterilemedi" sonucu böylece düzeltildi; R91/R92 yönü destekleniyor.
- **Savaş yolunda ayırma (R95):** `fx`/`floatingTexts` yerinde ayıklanıyor
  (`filter` her karede yeni dizi kuruyordu); görev hedefi tek geçişli taramaya
  geçti (yeniden kullanılan nokta nesnesi, kapanış yok). Ölçüm: `questObjective`
  **45,55 → 3,17 µs/çağrı**, hedef eski algoritmayla birebir aynı. Ayrıntı
  `docs/AUDIT.md` R95.
- **Dayanıklılık (R96, kod yok):** 3.000 kare savaş soak'ı **0 ihlal** (NaN,
  liste tavanı, dizi kimliği, görev noktası). Kare bütçesi (2.000 kare):
  ortalama **1,71 ms**, p99 7,4 ms, 60 Hz bütçesini aşan **4/2000 (%0,2)**.
  Yaratık sayısı 4.000 karede 97'de sabit; yığın dalgalanıyor, monoton artış yok.
  Ayrıntı `docs/AUDIT.md` R96.
- **Render dayanıklılığı (R97):** oyuncu null iken `renderScene` çökmesi
  giderildi (kapı 20 kontrol). Ağır sahneler ölçüldü: kasaba avg 1,91 ms
  (p99 10,4), boss arenası (2 boss, 21 bot) avg 1,15 ms (0 aşım). Sahne
  girişinde ~45 ms takılma zemin parçası tuvallerinden; tuval boyu/havuz
  denemeleri geri alındı. Döşemeler önceden ölçeklenir (karo başına medyan
  3,1 → 1,7 ms). Ayrıntı `docs/AUDIT.md` R97.
- **Sahne girişi bütçesi (R98):** zemin parçaları artık çizim sırasında
  senkron boyanmıyor; görünür parçalar kuyruğa giriyor ve karede **en fazla 1**
  parça (süre sınırı 6 ms) boyanıyor, ekrana en yakın parça önce. Boyanmamış
  parça ucuz taban dolgu + yol dolgusuyla çiziliyor (yer tutucu). Ölçüm
  (7 tur, dönüşümlü): en kötü karenin sıcak kareye göre ek yükü **66 → 26 ms**
  (medyan); giriş 5 kareye yayılıyor. 5 kare sonunda çıktı eski yolla
  **bayt bayt aynı** (3.686.400 baytın 0'ı farklı); yer tutucu kare geçici
  olarak farklı (gözle incelenmedi). Ayrıntı `docs/AUDIT.md` R98.
- **Sıradaki (R99):** parça boyamayı sahne geçiş kararması sırasında önceden
  yapmak (yer tutucu kare hiç görünmesin) ve tek karelik 26 ms'lik ek yükü
  ölçümle daha da düşürmek; ayrıca vuruş başına `weaponStrikeProfile` /
  `strikeSoundLayers` ayırmaları.
- **Işık huzmeleri (R92):** huzmeler yerel çerçevede çiziliyor; gradyanları
  sahne+indeks başına bir kez kurulup önbellekten geliyor, şiddet `globalAlpha`
  ile veriliyor. `drawLightShafts` kare başına **6 → 0** gradyan; premultipli
  alanda en büyük fark **1/255**. Ayrıntı `docs/AUDIT.md` "Işık huzmeleri (R92)".
  (Kararlı durumda toplam kare başına gradyan 2 — düzeltme: R93.)
- **Hâlâ ölçülmeyen:** takılmaların kaynağı LoAF ile ayrıştırılamadı (sekme gizli,
  rAF 3 s'de 0 kare) ve R91'in kare hızına etkisi ölçülmedi — yalnız ayırmaların
  kalktığı ve çıktının aynı kaldığı gösterildi. Görsellerin gözle incelemesi de
  yok (piksel sondası kullanıldı, ekran görüntüsü alınmadı).

## Dokunulmayacaklar

- `SAVE_VERSION = 1` ve `pixelrealm.save.v1` anahtarı.
- Savaşçı Sv1 temel değerleri (208 can, 24 saldırı, 19 zırh).
- Mevcut bölge adları ve boss kilit mantığı.
- Forum (`app/`, `components/`) dosyaları.

## Tur: oyuncu takası, beceri çubuğu ve klan (tamamlandı)

- [x] **Metin2 tarzı takas**: iki yan panel, 3×2 teklif ızgarası, ayrı altın
      alanları, "Tamam" kilidi ve iki taraf kilitlenince 3 saniyelik geri
      sayım; teklif değişince kilitler açılıyor. Bot düşük teklifi reddediyor,
      yüksek teklifi altınla dengeliyor.
- [x] **9 yuvalı yetenek çubuğu**: `LOADOUT_SIZE = 9`, tuşlar 1–9. Panelde yuva
      seçip kuşanma, yuvalar arası sürükle-bırak ve × ile boşaltma; HUD'da
      sürükle-bırak sıralama ve sağ tıkla temizleme. Eski 5 elemanlı kayıtlar
      `ensureSkills` ile 9'a tamamlanıyor.
- [x] **Zenginleştirilmiş ağaç**: her kola 3 düğüm (halka 1 küçük düğüm, halka 4
      iki notable) eklendi; 41 düğüm. Konumlar artık düğümdeki `ring`/`slot`
      alanından üretiliyor; dört çeyrek ızgara düzeni etiket çakışması
      bırakmıyor.
- [x] **Klan sistemi**: kuruluş (Sv 5 + 2.500 altın), seviye/XP, üye limiti,
      amblem/renk, lider–üye rolleri, bot daveti, katkı, kasa bağışı, dağıtma;
      seviye başına can/XP/altın bonusu `recalcStats` ve ganimet akışına bağlı.
      `progress.clan` kayda göç ediyor; HUD'da klan etiketi, menüde ve L
      tuşunda panel.
- [x] **Grup cilası**: her ek üye için +%8 deneyim (en fazla %24), bonus
      göstergesi ve "Grubu dağıt" düğmesi.
- [x] `dev/verify-features.mjs`: ağaç/çubuk/klan/takas için 33 kontrol.

## Tur: dünya bossu (tamamlandı)

- [x] **Zamanlanmış boss**: gerçek saatle :00/:30, 15 dk, 10 dk önce büyük
      duyuru + 5./1. dk hatırlatması; GM panelinde "Dünya bossunu çağır".
- [x] **Ayrı harita**: Kıyamet Arenası (`bossarena`), kasabadan Kıyamet
      Kapısı ile giriş; kuzeyde taht, güneyde güvenli kamp.
- [x] **Devasa kuşatma hedefi**: 600.000 can, Sv 60, devasa titan gövdesi;
      ağır yürüyüş + adım sarsıntısı, dört skill'lik döngü (sarsıntı,
      göktaşı, ışın, milis) ve %25'te öfke fazı (yarı hasar, hızlı döngü).
- [x] **Canlı hasar tablosu**: sol panelde ilk 10 + oyuncunun kendi satırı,
      can barı, süre ve katılımcı sayısı; boss ölünce 15 sn sonuç tablosu.
- [x] **Kademeli ödüller**: katılım/20/10/5/3/1 için altın, cevher, öz, evrim,
      nadir/epik eşya ve "Kıyamet Kırıcı" unvanı; süre dolunca %50.
- [x] **Cezasız ölüm**: arenada 5 sn sonra güvenli kampta doğuş, altın/XP
      kaybı yok, 5 sn koruma; boss canı sıfırlanmaz.
- [x] **Bot katılımı**: 9 yerleşik bot + 12 milis arenaya toplanır, boss'a
      hasar verir ve tabloya girer; etkinlik sonunda milisler kaldırılır.
- [x] `dev/verify-world-boss.mjs`: 46 kontrol (ödül, zamanlama, duyuru,
      ayrı harita, ağır yürüyüş, güvenli kamp, tablo, öfke, ölüm akışı).

## Tur: Kıyamet Sonrası — 30 revizyon (tamamlandı)

- [x] **Boss hasar sızıntısı**: hazard'lara `sceneId`; `updateHazards` sahne
      dışı efekti simüle etmez. Kasabada boss skill'i hasar vermez.
- [x] **Savaş**: mükemmel kaçınma iadesi, %8 infaz, taşma sıçraması, Son Kale,
      kombo şifası, seri 10/25/50/100 ödülleri, av sonrası atılma iadesi,
      telegraph geri sayımı.
- [x] **İlerleme**: dinlenme havuzu (%25 XP), günlük giriş serisi, kodeks hasarı,
      ustalık 10/20/30/40 kilometre taşları.
- [x] **Ekonomi/dünya**: otomatik iksir, günlük boss ilk avı, etkinlik dışı
      kapalı Kıyamet Kapısı, boss DPS/ödül/son vuruş, hava, gece eliti, ölüm
      özeti, çanta güç sıralaması, seviyeye ölçekli boss altını.
- [x] **Performans**: yaratık ve bot AI LOD, FX/yazı bütçesi, düşük efekt modu,
      hasar sayısı anahtarı, HUD durum çipi.
- [x] `docs/REVAMP.md` (30 madde) ve `dev/verify-revamp.mjs` (46 kontrol).
