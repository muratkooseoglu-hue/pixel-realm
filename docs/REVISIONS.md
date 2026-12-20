# Pixel Realm — 50 revizyon defteri

Sıra numarası iş sırasıdır; numara değişmez. Her madde tek başına doğrulanabilir
olacak kadar küçük tutuldu. Durum: **✅ bitti**, **🔜 sırada**, **⏸ beklemede**.

| # | Revizyon | Durum | Doğrulama |
|---|----------|-------|-----------|
| 1 | Çevrimiçi katman (`server/ws.mjs`, `js/net/client.js`, niyet aktarımı) | ✅ | `verify-online` 20 kontrol |
| 2 | Çevrimiçi oyuncuya sağ tık menüsü + gerçek özel mesaj | ✅ | `verify-online` |
| 3 | Boss ödül inversiyonu: `throneWarden` XP 9.600 → 21.000 | ✅ | `verify-consistency` |
| 4 | Demirci maliyetleri kademe ölçekli (`forgeTier`) | ✅ | `verify-shop` |
| 5 | Minimap'te çevrimiçi oyuncular | ✅ | `verify-map` |
| 6 | `volley` gerçek koni + telegraph aynı sabit | ✅ | `verify-consistency` |
| 7 | Sim'e TTD/dayanma/iksir sütunları | ✅ | `dev/sim.mjs` |
| 8 | İksir damlası %10 → %14 | ✅ | `SIM_OK` |
| 9 | Bölge bossu cast bar + sersemletmede kesme | ✅ | `verify-consistency` |
| 10 | Menü 4 gruba indirildi, üst bar sadeleşti | ✅ | `verify-consistency` |
| 11 | Zayıf nokta çekirdeği (bölge bossları, fazda 6 sn, ×1,5) | ✅ | `verify-consistency` (56) |
| 12 | Dünya bossu öfke penceresi (çekirdek + kesme birlikte) | ✅ | `verify-consistency` (59) |
| 13 | Can/mana `progressbar` + `aria-live` rozetleri | ✅ | `verify-consistency` (59) |
| 14 | Kript XP/altın seviye ölçekleme + sim zindan tablosu | ✅ | `verify-consistency` (64), `SIM_OK` |
| 15 | Parti panelinde çevrimiçi oyuncular + mesaj düğmesi | ✅ | `verify-consistency` (67) |
| 16 | Sohbet komutları (`/kim`, `/zaman`, `/zar`, `/konum`, `/yardim`) | ✅ | `verify-consistency` |
| 17 | Savaş günlüğüne tür filtresi (hasar/ganimet/seviye) | ✅ | `verify-log-filter` (7) |
| 18 | Hasar sayılarını kümülatif popup'ta birleştirme | ✅ | `verify-damage-stack` (9) |
| 19 | Envanter sıralama ve filtre (nadirlik/tür/değer) | ✅ | `verify-bag-view` (9) |
| 20 | Kuşanılmış eşyayla karşılaştırma tooltip'i | ✅ | `verify-item-compare` (6) |
| 21 | Set bonusu önizleme paneli | ✅ | `verify-sets` (8) |
| 22 | Koleksiyon/Kutsama/Ustalık tek "İlerleme" paneli + sekmeler | ✅ | `verify-progress-panel` (24) |
| 23 | HUD'da en fazla iki hedef kartı kuralı | ✅ | `verify-objective-cards` (16) |
| 24 | Beceri yükü kaydetme (kısayol setleri) | ✅ | `verify-loadout-presets` (23) |
| 25 | Yardım ekranına savaş okuma ve sohbet komutları bölümleri | ✅ | `verify-consistency` |
| 26 | Zindan liderlik tablosu (`bestByRisk` görünür) | ✅ | `verify-dungeon-records` (19) |
| 27 | Dünya bossu katkı tablosu (`entryFor` verisi UI'da) | ✅ | `verify-world-boss-board` (20) |
| 28 | Telegraphta renk körlüğü modu (şekil + renk) | ✅ | `verify-accessibility` (13) |
| 29 | Ekran okuyucu düşük can duyurusu (6 sn sınırlı, `#sr-alerts`) | ✅ | `verify-consistency` |
| 30 | Ekran sarsıntısı yoğunluk ayarı (kapalı/açık değil, 0–1) | ✅ | `verify-accessibility` (13) |
| 31 | Ekonomi telemetrisi (altın giriş/çıkış) + debug paneli | ✅ | `verify-economy` (13) — #62 ile uygulandı |
| 32 | Ortam ses katmanları arası geçiş (gündüz/gece/tehlike) | ✅ | `verify-ambient` (24) |
| 33 | Pazar: teklif geçmişi ve satış istatistiği | ✅ | `verify-market-sales` (21) |
| 34 | Pazar: son satışlardan fiyat önerisi | ✅ | `verify-market-sales` (endeks karşılaştırması) |
| 35 | Lonca üye listesi + çevrimiçi durumu | ✅ | `verify-clan-daily` (24) |
| 36 | Lonca günlük katkı görevi | ✅ | `verify-clan-daily` (24) |
| 37 | Arkadaş listesi (hesap kimliğiyle, çevrimiçi durum) | ✅ | `verify-friends` (31), `verify-online` (22) |
| 38 | Günlük görev çeşitliliği (zindan/arena/boss) | ✅ | `verify-daily-variety` (16) |
| 39 | Görev zinciri göstergesi (hangi adımdayım) | ✅ | `verify-quest-tracker` (8) |
| 40 | Zindan risk seçiminde ödül önizlemesi | ✅ | `verify-dungeon-rewards` (29) |
| 41 | İn (lair) ödül ölçümü ve ölçekleme | ✅ | `verify-dungeon-rewards` (ölçüm tablosu) |
| 42 | Arena süre liderlik tablosu | ✅ | `verify-dungeon-rewards` |
| 43 | Ölüm özeti: son üç vuruş ve kaynağı | ✅ | `verify-death-summary` (15) |
| 44 | Toplu iksir alımı (tüccar/demirci) | ✅ | `verify-potions` (19) |
| 45 | Otomatik iksir eşiği için görsel uyarı | ✅ | `verify-potions`, `verify-mobile` |
| 46 | Rehber: cast bar, kesme ve zayıf nokta dersleri (yardım ekranında) | ✅ | `verify-consistency` |
| 47 | Render kare bütçesi ölçümü (`?debug=1`) | ✅ | `verify-perf` (12) |
| 48 | Sabit katman önbelleği (zemin döşemesi) | ✅ | ölçüldü: çizim p95 8,9 ms (bütçe 10) · `verify-perf` (13) |
| 49 | Dokunmatik kontroller (mobil) iyileştirmesi | ✅ | `verify-mobile` (12) |
| 50 | Kayıt kotası hatırlatıcısı (dışa aktarma önerisi) | ✅ | `verify-save-quota` (13) |
| 51 | Demirci: başarısız basım eşyayı kırar + Örs Mührü koruması | ✅ | `verify-forge` |
| 52 | Demirci: Güvenli Basım, toplu eritme ve risk önizlemesi | ✅ | `verify-forge` (38) |
| 53 | Demirci örs animasyonu (kader çarkı, çekiç, kıvılcım, sonuç damgası) | ✅ | `verify-forge` (50) |
| 54 | Tarayıcı onay kutuları → oyun içi erişilebilir diyalog | ✅ | `verify-dialog` |
| 55 | Demirci: efsun kademeleri (T1–T10), yeniden efsunlama ve efsun kilidi | ✅ | `verify-enchant` (69) |
| 56 | Demirci: taş sökme bedeli + sökülen taşın yok olması | ✅ | `verify-enchant` |
| 57 | Demirci: stat satırlarındaki ham simge adları düzeltildi; efsun panelinde kademe çubuğu, T10 tavanı ve toplam katkı | ✅ | `verify-enchant` (81) |
| 58 | Savaş hissi: dört adımlı kombo döngüsü, adım başına farklı vuruş izi/ses/sarsıntı, döner vuruş yayı ve HUD adım göstergesi | ✅ | `verify-combat` (53) |
| 59 | Dünya bossu optimizasyonu: yardımcı sınırı/ömrü, ölü yardımcının yeniden doğmaması, bot LOD'u ve hasar tablosu DOM sınırı | ✅ | `verify-world-boss`, `dev/bench-world-boss.mjs` |
| 60 | Düşman desenleri: arketip başına yedek desen + görünür toparlanma penceresi | ✅ | `verify-patterns` (13) |
| 61 | Efsun sinerjileri: aynı efsundan 3/6 parça kademeli uyum bonusu | ✅ | `verify-synergy` (10) |
| 62 | Ekonomi telemetrisi: altın erişimcisi + giriş/çıkış defteri (debug paneli) | ✅ | `verify-economy` (13) |
| 63 | Haftalık lonca sıralaması: rakip loncalar + oyuncunun gerçek haftalık puanı | ✅ | `verify-rankings` (10) |
| 64 | Mikro-eğitimler: bitirici ve zayıf nokta dersleri o anda açılır | ✅ | `verify-tutorials` (9) |
| 65 | Dokunmatik: düğme boyutu (56–80 px) ve saydamlık ayarı | ✅ | `verify-mobile` (8) |
| 66 | Güncelleme bütçesi ölçümü (`dev/bench.mjs`, 120 yaratık × 200 zemin × 200 efekt) | ✅ | `verify-bench` (6) |
| 67 | Vuruş hissi: temiz zincir zamanlaması + kamera vurgusu | ✅ | `verify-feel` (8) |
| 68 | Kombo açılışları: basılı yöne göre ilk vuruş (saplama / süpürme / geri çekilme) | ✅ | `verify-combo-input` (23) |
| 69 | Animasyon iptali: `swingLock` kilidi + kaçış/yetenek/hareketle kesme | ✅ | `verify-combo-input` |
| 70 | Silaha özel iz (renk/kalınlık) + katmanlı vuruş sesi | ✅ | `verify-combo-input` |
| 71 | Savaş sarsıntısı ölçeklendi: tek kaynak, 3 px tavan, karesel sönüm, temel vuruşta titreme yok | ✅ | `verify-shake` (18) |
| 72 | Av günlüğü alan satırı: ipucu, son boss zamanı ve özel eşya durumu | ✅ | `verify-hunt-journal` (44) |
| 73 | `/av` sohbet komutu: en yakın alan, ipucu ve boss sayacı | ✅ | `verify-hunt-journal` |
| 74 | Seviye şartı kuşanmada ve dükkânda uygulanıyor (`equipLevelCheck`, `purchaseBlock`) | ✅ | `verify-equip-reqs` (34) |
| 75 | Pazar ilanlarında seviye şartı uyarısı (kilit satırı + düğme ipucu) | ✅ | `verify-market-level` (28) |
| 76 | Takas penceresinde karşı çantanın seviye üstü eşyaları için görünür uyarı satırı | ✅ | `verify-trade-level` (27) |
| 77 | Çantada seviye kilidi rozeti (kilitli `tile-lv`, kesikli çerçeve, gerekçeli `title`) | ✅ | `verify-bag-lock` (31) |
| 78 | Pazar: "yalnızca kuşanılabilir" filtresi + gizlenen ilan notu | ✅ | `verify-market-equip-filter` (31) |
| 79 | Çöp satışında taş koruması (çanta düğmesi + Eskici Vasil, tek kural `junkProtection`) | ✅ | `verify-junk-guard` (39) |
| 80 | Model pişirme çekirdeği (`ModelCache`, LRU + kare bütçesi) + `viewBench` görünüm ölçümü + panelde **Model** satırı | ✅ | `verify-model-bake` (36) |
| 81 | Yaratık gövdesi pişmiş poz kareleri (duruyor 2 / hazırlık 2 / hasar 1), boss anlık; 30 yaratıkta p95 **5,2–5,4 ms** | ✅ | `verify-monster-model` (39) |
| 82 | İnsan iskeleti tek kaynak (`humanRig`) + pişmiş figür (7 kare, 34×62 kutu); pelerin/miğfer/silah canlı; 10 insanda p95 **10,0–10,9 → 4,8–6,4 ms** | ✅ | `verify-human-model` (52) |
| 83 | Katmanlı ekipman pişti (omuzluk/kolye/yüzük/başlık/miğfer; kutu 36×70); pelerin+silah canlı; 10 insanda p95 **6,7–8,6 → 2,9–3,0 ms** | ✅ | `verify-human-gear-model` (19) |
| 84 | LOD (%95 görüş sınırı) + "Basit modeller" yedeği + NPC pişirmesi (50×70); kasabada p95 **2,3–2,6 → 1,0–1,4 ms** | ✅ | `verify-model-lod` (26) |
| 85 | Pişmiş savurma yayı (`swing-fx.js`, 8 kare, döndürülerek çizilir); savururken p95 **2,1 → 1,6–2,0 ms** | ✅ | `verify-slash-fx` (38) |
| 86 | Pişmiş temas karesi (`impact-fx.js`, 2 kare + kritik varyantı, kıvılcım tavanı 16); 24 temasta p95 **7,3–7,8 → 6,0–6,5 ms** | ✅ | `verify-impact-fx` (51) |
| 87 | Mermiler toplu çizilir (`projectile-fx.js`: tür+renk+alfa kovası başına tek yol); 200 mermide p50 **2,7 → 2,3 ms**. Sprite denemesi ölçümle reddedildi (2,6–2,9 → 3,0–3,1 ms) | ✅ | `verify-projectile-fx` (57) |
| 88 | Vuruş hissiyatı: yönlü geri savurma (1–2 px, 0,12 sn, karesel sönüm; "Hareketi azalt" kapatır) + hazırlık karesi/darbe donması kapıya bağlandı | ✅ | `verify-impact-feel` (15) |
| 89 | Sıcak yol denetimi: oyuncu temas gölgesi pişti (`world/shadow-fx.js`; karede 1 gradyan + elips yolu → 1 `drawImage`), 1× sprite kanıtı ve LRU tavanları kapıda | ✅ | `verify-visual-budget` (14) |

## Notlar

- **68–70 notu:** kombo artık iki katmanlı: **ne basıldığı** (yön) ve **ne zaman
  basıldığı** (kilit). Yön açılışı yalnızca zincirin ilk vuruşunda okunur; sonraki
  adımlar döngüyü izler ve bitirici yön girdisini yok sayar. Açılış `COMBO_STEPS`
  tablosunu değiştirmez (yeni nesne döner), böylece HUD noktaları ve döngü
  sayacı bozulmaz. `swingLock` adım süresinin `lock` oranıdır (hafif 0,42 →
  bitirici 0,62); kilit dolmadan iptal reddedilir, dolduktan sonra hareket,
  yetenek veya kaçış animasyonu keser. Kaçış kilidi beklemez (defansif öncelik).
  Hasar formülüne hiçbir yeni alan girmedi: `dev/sim.mjs` tablosu aynı.
- **70 notu:** iz profili silah türünden gelir (`trailProfile`): kılıç ince
  kırmızı, balta kalın turuncu, topuz kehribar, yay ince yeşil, asa mor. Ağır
  kombo adımları izi kalınlaştırır ama rengi değiştirmez. Ses artık iki katman:
  adımın kendi savurma sesi + silahın dokusu (`metal`/`thud`/`chime`/`string`).
  Katman, taban sesle aynıysa tekrarlanmaz; ses yoğunluğu eski seviyede kaldı.

- **48 notu:** zemin zaten 1024 px'lik parçalarla offscreen tuvale bir kez
  boyanıp LRU (24 parça) ile önbellekleniyordu; eksik olan **karar** ölçümüydü.
  Tarayıcıda `renderScene` eşzamanlı çağrılarak CPU çizim maliyeti ölçüldü:
  kasaba p50 5,7–6,3 / p95 8,8–8,9 ms, orman p50 2,4 ms (bütçe 10 ms), soğuk
  parça boyama 8,3 ms (yalnızca ilk girişte bir kez). Yani ikinci bir katman
  önbellek **gerekmiyor**. Duvar saati FPS ölçümü geçersiz: sekme arka planda
  (`document.hidden`) olduğu için Chromium rAF'ı ~30 Hz'e kısıyor; ilk okunan
  29 FPS bu kısıtlamaydı, oyun kodu değil. Kalan risk tek seferlik parça
  boyama (8,3 ms); bütçeye sığmadığı bir cihazda görülürse önceden boyama
  (boşta ısıtma) yapılmalı — şimdilik ölçüm bunu gerektirmiyor.
- **47/48 ölçüm düzeltmesi:** kilitli 60 Hz'te kareler 16,6–16,9 ms okunuyor;
  ham 16,7 ms eşiği her altı karede birini "düşen" sayıyordu (ölçülen: 86/524).
  `FRAME_TOLERANCE_MS = 1,5` eklendi (`FRAME_DROP_MS = 18,2`); sayaç ve
  `overFrame` kararı bunu kullanıyor. Vizyon: bir sonraki tazeleme aralığına
  taşan kare hâlâ takılma sayılır.
- Her biten madde `docs/AUDIT.md`ye kısa bir tur notu ve `dev/verify-*.mjs`ye en
  az bir kapı bırakır.
- **55–56 notu:** efsun değerleri artık temel statlara işlenmiyor; `item.enchants`
  dizisinde `{ stat, tier, value, locked }` olarak duruyor. Eski kayıtlarda
  `enchantCount > 0` ama dizi yoksa efsun sayacı sıfırlanır; o eski bonuslar
  eşyanın temel statlarında kalır (kayıp yok, iki yeni efsun yuvası açılır).
  Taş sökme bedeli `unsocketCost` ile seviye/kademe/+ basımına göre büyür ve
  sökülen taş keseye dönmez; eşyayı eritmek taşları hâlâ geri verir, ama eşya
  kalıcı olarak yok olur.
- **57 notu:** `STAT_META[...].icon` bir SVG adıdır (`crit`, `attack`, …), emoji
  değil. Demirci detayı ve efsun satırları bunu düz metin basıyordu; artık
  `icon()` ile çiziliyor. Etki efsunları emoji kullanmaya devam ediyor, bu yüzden
  `enchantList` her satıra `iconName` (SVG adı veya `null`) ekliyor. Pazar
  listesindeki `itemStatsLine` de ham ad yerine kısa etiket (KRİ, SAL) yazıyor.
  Efsun paneli ayrıca 10 kademeli çubuk, T10 tavanı (`enchantMaxValue`), stat
  açıklaması ve efsunların toplam katkısını gösteriyor; kademe olasılıkları
  `enchantTierOdds()` ile arayüzde de okunuyor.
- **58 notu:** otomatik vuruşlar `js/systems/combo.js` içindeki dört adımlı
  döngüde ilerler: düz kesik → ters kesik → döner vuruş → yükselen darbe, beşinci
  vuruş bitirici. Her adım kendi yay açısını, yarıçapını, ağırlığını, sarsıntısını,
  vuruş donmasını, sesini ve gövde animasyonu süresini taşır; döner vuruş ve
  bitirici `swirl` efektiyle ikinci bir yay açar. Menzilli silahlarda döner/bitirici
  vuruşlar ikinci bir iz bırakır. Hasar formülü değişmedi: bitirici hâlâ
  `combo.stacks === 4` koşuluyla seçilir, kombo çarpanı `%6/adım` ve tavan `x1.30`.
  HUD kombo çipi artık adım adını ve dört noktalı zincir göstergesini yazıyor.
- **59 notu:** dünya bossu 15 dakikalık pencerede "Kara Milisler" skill'ini her
  ~30 sn'de bir çalıştırıyor ve her çağrıda 3 yardımcı ekliyordu; ölen
  yardımcılar da yeniden doğduğu için arena 90+ yaratığa şişiyordu (hem AI hem
  çizim maliyeti doğrusal büyüyordu). Artık `WORLD_BOSS_ADD_CAP = 6` canlı
  yardımcı sınırı, `WORLD_BOSS_ADD_LIFE = 45` sn ömür ve 0,5 sn'de bir çalışan
  `pruneAdds` temizliği var; `summonedBy` taşıyan yaratıklar yeniden doğmuyor.
  Botlar oyuncu arenada değilken (ya da 900 px'ten uzaktayken) 1/7 hızında
  simüle ediliyor, yuva indeksi `indexOf` yerine döngüden geliyor ve bot vuruş
  efektleri yalnızca arenada üretiliyor. Hasar tablosu DOM'u 350 ms'de bir
  yeniden kuruluyor; can/süre her çağrıda güncel. Ölçüm: 30 çağrıda yardımcı
  sayısı 90 → 6 (arena çizilen varlık 112 → 28), oyuncu kasabadayken bot AI
  maliyeti ~0,075 → ~0,015 ms/kare (`dev/bench-world-boss.mjs`).
- **47 notu:** `js/systems/perf.js` içindeki `PerfMonitor` 300 karelik halka
  tamponda kare/güncelleme/çizim sürelerini tutuyor ve **yüzdelik** veriyor
  (p50 tipik kare, p95 her 20 karede bir, p99 takılma). Ortalama FPS tek bir
  80 ms'lik kareyi gizlediği için tek başına kullanılmıyor. Bütçeler 60 Hz
  hedefiyle kare 16,7 / güncelleme 6 / çizim 10 ms; `summaryLine()` p95'lerden
  `UYGUN`/`AŞILDI` kararı üretiyor. Örnekleme yalnızca `?debug=1` açıkken
  çalışıyor (kare başına iki `performance.now()`); ölçüm kapalıyken döngüde ek
  maliyet yok. Debug panelinde iki satır var: **Bütçe** (özet satır) ve **Ölçüm**
  (bütçeyi aşan kare sayısı ve yüzdesi). Bu turda yalnızca modül matematiği ve
  bağlantı doğrulandı; **gerçek tarayıcı kare süresi ölçülmedi**, bu yüzden 48
  (döşeme önbelleği) hâlâ bekliyor.
- **28 notu:** "Telegraf desenleri" ayarı (`telegraphShapes`, varsayılan kapalı)
  saldırı alanını renge ek olarak desenle ayırır: hücum şeridinde ilerleyen oklar,
  konide yelpaze çizgileri, dairelerde slam = çarpı, zone = eş merkezli kesikli
  halkalar, leap = yukarı oklar. Desenler `ctx.clip()` ile alanın içinde kalır ve
  yalnızca ayar açıkken çizilir; kapalıyken görüntü eskisiyle aynıdır. Ayarlar
  panelinde "Savaş ve performans" grubunda.
- **30 notu:** `screenShake` boolean'tan **0–1 yoğunluğa** geçti
  (`SETTINGS_DEFAULT.screenShake = 1`). `normalizeSettings()` eski kayıttaki
  `true`/`false` değerini 1/0'a çevirir, sayıyı 0–1'e kırpar, bozuk değeri 1'e
  döndürür; `loadSettings`/`saveSettings` artık bu fonksiyondan geçiyor. Render
  `shakeIntensity * camShake.amount` kullanıyor; "Hareketi azalt" hâlâ her
  durumda sarsıntıyı kapatır. Panelde 0,1 adımlı kaydırıcı var.
- **60 notu:** büyük saldırılar artık `js/systems/patterns.js` üzerinden seçilir.
  Her arketipin bir yedek deseni var (`brute → charge`, `charger → slam`,
  `caster → zone`, `skirmisher → volley`, `ambusher → slam`) ve %30 olasılıkla
  kullanılır; sürü (stalker), destek ve boss tek desende kalır — boss zaten
  fazlarla çeşitleniyor. Telegraf dili aynı olduğu için oyuncunun öğrendiği
  cevap bozulmaz, ama sıra ezberlenemez. Ağır desen bittiğinde
  `monster.recover` açılır (slam 0,75 / charge 0,5 / zone 0,45 / volley 0,4 /
  leap 0,3 sn); bu süre boyunca yeni desen başlamaz ve render yaratığın
  çevresine sönen sarı bir yay çizer. Hasar formülü değişmedi: desen yalnızca
  zamanlama ve alan seçimidir.
- **61 notu:** `js/systems/enchant-synergy.js` kuşanılmış parçalardaki efsunları
  stat bazında sayar; **3 ve 6 parça** eşikleri kademeli bonus açar (kademe
  başına saldırı +%2,5, can +%2,5, zırh +%2, kritik +%1,5). `recalcStats`
  bunları yüzdelere ve kritike ekler, sonucu `player.enchantSynergy` olarak
  saklar. Bir eşyada en fazla 2 efsun olduğu için eşik ancak parçalar arasında
  birikir. Demirci efsun paneli aktif uyumları ve bir sonraki eşiğe kalanı
  yazar. Bonuslar bilerek tek bir efsun değerinin altında tutuldu; amaç efsun
  değerini değil biriktirmeyi ödüllendirmek.
- **62 notu:** `js/systems/economy.js` oyuncunun `gold` alanını tek bir
  erişimciye bağlar (`attachGoldLedger`, `start()` içinde bir kez). Okuma aynı
  değeri verir, yazma farkı `player.progress.economy` defterine işler — 60'tan
  fazla çağrı noktasının hiçbiri değişmedi. Defter `realDayKey()` ile gün devri
  yapar ve kayıtla saklanır. Kalem etiketi `tagGold(player, 'av')` ile verilir;
  etiketsiz akış `diğer` kovasına düşer, yani toplam her zaman tutar. Etiket
  `WeakMap`'te tutulduğu için oyuncu nesnesine özellik eklenmez ve kayda
  serileşmez. Debug panelinde **Kese** (giriş/çıkış/net) ve **Akış** (en büyük
  üç kalem) satırları var.
- **63 notu:** `js/systems/rankings.js` haftalık lonca tablosu üretir. Rakip
  loncaların puanı `weekKey + lonca kimliği` tohumundan gelir (hafta içinde
  sabit, her hafta değişir, oyuncu seviyesiyle ölçeklenir); oyuncunun puanı
  gerçek `weekly.counts` sayaçlarından hesaplanır — boss 45, zindan 30,
  geliştirme 12, ganimet 2, öldürme 1. Klan panelinde **Haftalık Sıralama**
  bölümü beş rakibi ve oyuncunun klanını sıralı gösterir; sıra numarası ve
  "Klanın N. sırada" satırı yazılır.
- **64 notu:** rehberin sonuna iki savaş mikro-eğitimi eklendi: `firstCombo`
  (bitirici vuruş) ve `firstWeakpoint` (boss çekirdeği). Kart, oyuncu o hamleyi
  gerçekten yaptığında ilerler — `game.js` bitirici bloğundan `guideEvent(player,
  'combo')`, zayıf nokta bloğundan `guideEvent(player, 'weakpoint')` çağrılır.
  Rehber sıralı olduğu için sırası gelmeyen olay yok sayılır; bu, oyuncuya
  yapmadığı şeyi öğretmekten iyidir.
- **65 notu:** dokunmatik düğmeler sabit piksel yerine CSS değişkeni kullanıyor:
  `--touch-size` (56–80 px, varsayılan 64) ve `--touch-opacity` (0,3–1,
  varsayılan 0,8). `applyTouchScale()` değerleri köke yazar, `TouchControls`
  açılışta çağırır, ayarlar panelindeki iki kaydırıcı değişince anında uygular.
  Küçük düğme `boyut - 10 px`, yani en küçük ayarda 46 px: 44 px dokunma hedefi
  korunuyor.
- **66 notu:** `dev/bench.mjs` R6'nın kabul ölçütünü ölçüyor: 120 yaratık (karışık
  arketipler, yarısı savaşta), 200 zemin etkisi, 200 efekt; 60 kare ısınma,
  300 kare × 3 tur medyan. Bütçe 2 ms, sert sınır 6 ms. Ölçülen: yaratık
  0,254 · zemin 0,010 · efekt 0,004 · toplam **0,270 ms** → `UYGUN`. Ölçüm ilk
  denemede 0,013 ms dönmüştü; sebep ölçümün kasaba güvenli bölgesinde ve NaN
  sahne koordinatlarıyla yapılmasıydı (`setScene('forest')` ve `scene.x || 0`
  düzeltmesi). Bu bir FPS ölçümü değildir: çizim yok.
- **67 notu:** `js/systems/feel.js` iki şey tanımlar. Birincisi **temiz zincir**:
  bir savuruş bittikten sonraki 0,16 sn içinde basılan temel vuruş "temiz"
  sayılır; ikincisi **kamera vurgusu** (`punchFor`, ömür 0,18 sn): vuruşun
  ağırlığına göre zoom'da yönsüz bir yakınlaşma darbesi. Vurgu her vuruşta
  kuruluyor (kritik/bitirici/temiz daha belirgin), `update` içinde sönüyor,
  render'da `zoom * (1 + punch)` olarak uygulanıyor ve "Hareketi azalt" açıksa
  hiç çizilmiyor. **Hasar formülü değişmedi**: zamanlama yalnızca geri bildirim
  seçer (parlak halka + vurgu), DPS tablosunu kaydırmaz.

- **71 notu:** savaş sarsıntısı tek yardımcıya taşındı (`js/systems/shake.js`:
  `setShake`, `shakeStrength`, `SHAKE_SCALE = 0.5`, `SHAKE_CAP_PX = 3`).
  Önceden her sistem `game.camShake` alanına ham piksel yazıyordu; çizim sabit
  0,18 sn'lik eğri kullandığı için uzun sarsıntılar (dünya bossu 14–17 px,
  1,1 sn) tepe güçte kalıyordu. Artık:
  (1) **temel vuruşlar hiç sarsmaz** — yalnızca kritik, bitirici, yetenek,
  ağır düşman saldırısı ve hasar alma sarsar;
  (2) her sarsıntı `maxLife` taşır ve **karesel** söner;
  (3) çıktı 3 px ile sınırlı, ayar yoğunluğu (`screenShake`) ve "Hareketi
  azalt" aynen çalışır;
  (4) süren güçlü sarsıntı zayıfı tarafından ezilmez (temel vuruş spam'i
  kritik sarsıntıyı kesmiyor).
  Dünya bossunun yürürken her karede kurduğu sürekli titreme kaldırıldı; adım
  anlarındaki sarsıntı ve toz efektleri ağırlığı zaten veriyor. Kamera vurgusu
  (`feel.js`) da yumuşatıldı: taban %1,2 → %0,6 yakınlaşma, en güçlü bileşim
  ~%7,6 → ~%4,2. **Hasar formülü değişmedi**; bu yalnızca geri bildirim katmanı.
  Örnek ölçüm (modül çıktısı): 17 birimlik dünya bossu sarsıntısı artık en çok
  **3 px**, yarı ömürde 2,125 px; kritik sarsıntısı 1,3 px; temel vuruş 0 px.

- **31–34 notu:** 31 zaten #62'de yapılmıştı (`js/systems/economy.js` altın
  erişimcisi + giriş/çıkış defteri, debug panelinde **Kese/Akış**); deftere
  ikinci kez dokunulmadı, satır yalnızca kanıtla kapatıldı.
  **32:** yeni `js/systems/ambient.js` oyun saatini (20:00–06:00 gece),
  bölge tehlikesini (1 taban, 3,2 tavan) ve savaş durumunu dört ses katmanının
  hedef kazancına çevirir: gündüz kuş/cırcır gürültüsü, gece rüzgârı, tehlike
  uğultusu (55 Hz), savaş gürültüsü. Toplam 0,7'yi aşmaz; güvenli bölge ve arena
  tehlike katmanı almaz. `audio.js` katmanları bir kez kurar ve
  `setTargetAtTime(..., 2.2)` ile yumuşak geçirir; ses kapatılınca
  `stopAmbient` söndürür. Oyun `update()` içinde 0,5 sn'de bir günceller.
  **33:** `js/systems/market-sales.js` son 20 satıştan adet, toplam, vergi,
  net, ortalama, medyan ve son beş işlemi üretir; bozuk satır (sıfır/negatif/
  metin fiyat, fiyatı aşan vergi) sayılmaz. Pazar → İlanlarım sekmesinin altında
  **Satış Geçmişi** bloğu özet çipleri ve son beş satırı gösterir. **34:** fiyat
  önerisi zaten `marketIndex` medyanıyla karşılaştırılıyordu
  ("Endeks: N altın (±%)"); bu davranış kapıya bağlandı, kod değişmedi.

- **35–36 notu:** **35:** klan üye listesi zaten vardı (ad, seviye, rol,
  katkı); eksik olan çevrimiçi durumuydu. `clanPresence(clan, isOnline)` her
  üye için durum satırı üretir; lider (oyuncunun kendisi) her zaman çevrimiçi
  sayılır, diğer üyeler bağlı bot kaydına sorulur (gerçek oyuncuda `online`,
  yapay oyuncularda ölü olmama). Panel başlığı "1/3 çevrimiçi" sayısını, her
  satır yeşil/gri nokta ve "Çevrimiçi/Çevrimdışı" etiketini gösterir.
  **36:** klan panelinde **Günlük Katkı Görevi** kartı: gerçek takvim gününde
  (`realDayKey`) 40 katkı puanı topla, ödül 750 altın + 150 klan XP. İlerleme
  `addClanXp` içindeki katkı payından gelir; hem av (monster XP'nin %25'i, katkı
  olarak yarısı) hem kasa bağışı (500 altın → 500 katkı) sayılır. Gün değişince
  ilerleme ve talep sıfırlanır; ödül günde bir kez alınır (`claimClanDaily`),
  hedef dolmadan düğme çıkmaz. Kayıt `progress.clan.daily` alanında tutulur,
  şema sürümü değişmedi.

- **38–45 notu:** günlük havuz artık **bir büyük etkinlik** (zindan/arena/boss)
  ile iki serbest hedeften oluşur; hangi büyük etkinliğin geldiği gün tohumuna
  bağlıdır ve aynı gün iki zindan görevi çıkmaz. Arena mührü (dört bölge bossu)
  açılmamışsa arena görevi havuza girmez. Eski havuzdan üretilmiş ve **hiç
  ilerlemesi olmayan** günlük set bir kez yenilenir; ilerleme varsa gün
  ortasında hedefler değişmez. Arena bitişi `completeArena`, bölge bossu
  `onRegionBoss` üzerinden sayacı besler.
  **39:** `Questline.tracker()` artık `step`/`total` taşır; HUD hedef kartı
  başlığı "Görev 2/5 · Acemi Avcı" biçiminde yazılır. Yeni alanlar yalnızca
  gösterim içindir, görev sırası değişmedi.
  **40:** risk düğmelerinin altında gerçek tam temizlik formülünden gelen
  önizleme var (`riskPreview`): risk çarpanıyla altın/XP ve günün ilk
  temizliğinde verilecek eşya nadirliği. Önizleme ayrı bir hesap yapmaz,
  `kryptScale` + `RISK_LEVELS` kullanır.
  **41:** in ödülü `lairReward()` içinde tek yerde toplandı ve **tehlike**
  çarpanı ödüle bağlandı (altın %60, XP %40 ağırlıkla): "Kudurmuş" in artık
  aynı ödülü vermiyor. Ölçüm (2 yuva, değiştiricisiz, ortalama kript katına
  oran): Sv1 1,09x altın / 0,71x XP · Sv20 2,60x / 0,46x · Sv60 3,43x / 0,43x.
  Yani bir in, bir kript katı kadar XP ve 1–3,4 kat altın veriyor; tam koşu
  (üç kat + bitirme bonusu) ile kıyaslanmaz.
  **42:** arena süreleri risk başına `progress.arena.bestByRisk` altında
  tutulur (eski `stats.arenaBest` Normal satırına düşer). Tablo beş rakibi
  hafta anahtarıyla deterministik üretir; oyuncunun gerçek süresi sıralanır,
  ilk beşin dışında kalırsa kendi satırı sona eklenir. Hafta içinde sabit,
  haftalar arasında değişken.
  **43:** son üç vuruş kaynağıyla ve "kaç saniye önce" bilgisiyle ölüm
  ekranına yazılır (`js/systems/death-summary.js`); en yeni vuruş en üstte.
  Toplam hasarın %2'sinin altındaki vuruşlar (eski kural) yine gösterilmez.
  **44:** `buyPotions(n)` eklendi; tek alım da bunu kullanır. İksirci Leyla
  artık panel açar (`js/ui/potion-shop-ui.js`): 1 / 5 / 10 / çantayı doldur,
  stok-kese-birim fiyat ve kısmi alım nedeni görünür. Birim fiyat değişmez;
  toplu alım yalnızca tıklamayı azaltır.
  **45:** otomatik iksir eşiği can çubuğunda nabız (`.auto-pot-warn`), iksir
  rozetinde eşik altı vurgusu ve iksir bittiğinde 12 sn'de bir uyarı olarak
  görünür. Hesap `autoPotionState()` ile tek yerde.
- **49 notu:** joystick'e %16 ölü bölge eklendi (parmak titremesi yürüyüş
  sayılmıyor); saldırı düğmesi basılı tutunca 0,14 sn'de bir yenileniyor;
  iksir düğmesi sayıyı, yetenek düğmesi bekleme süresini rozet olarak
  gösteriyor; ölü karakterde düğmeler soluklaşıyor. Alt eylem ve joystick
  konumu `env(safe-area-inset-bottom)` ile güvenli alana çekildi.
- **72–73 notu:** av alanlarının `hint` ve `lastBossAt` verisi vardı ama
  hiçbir yerde okunmuyordu (ROADMAP 5'in açık kalan maddesi). `spotDetail()`
  satırın türetilmiş alanlarını tek yerde toplar: ipucu, "Son boss: 3 dk
  önce", boss'a kalan av ve özel eşya durumu. Özel eşya **adı yalnızca
  oyuncu onu topladıysa** yazılır; toplanmadıysa "henüz düşmedi" denir, yani
  düşüş tablosu sızmaz. `elapsedText()` bozuk/gelecek damgada güvenli metin
  döner. `/av` komutu bulunduğun sahnedeki en yakın alanı seçer
  (`nearestSpot`), alanın içinde olup olmadığını yarıçapla söyler ve aynı
  detayı sohbete yazar; `/yardim` listesine eklendi. `SAVE_VERSION`
  değişmedi, yeni kayıt alanı yok.
- **50 notu:** `storageUsage()` yalnızca `pixelrealm.` anahtarlarını UTF-16
  (×2) sayar; %85'te `storagePressure().warn` açılır. Kayıt yazımı kotaya
  takılırsa `saveQuotaExceeded()` bayrağı kalkar ve oyun 30 sn'de bir
  "Ayarlar > Kayıt > Dışa aktar" hatırlatması gösterir. Ayarlar panelinde
  doluluk ölçeri (%95 üzeri kırmızı) ve açılışta bir kez uyarı var.
  `SAVE_VERSION` artırılmadı; yeni alanlar (`progress.arena`) eksikse
  güvenli varsayılanla tamamlanır.
- **74 notu:** eşya tabanlarında `minLevel` ve arayüzde "Sv 30" etiketi vardı
  ama kuşanma yalnızca sınıfı kontrol ediyordu; 1. seviye bir karakter Sv 60
  ekipmanı bile kuşanabiliyordu. Kural `equipLevelCheck()` içinde tek yerde
  toplandı; `canEquip()` ve dükkânın `purchaseBlock()` fonksiyonu aynı sonucu
  kullanır (`js/systems/shop-guard.js`). Dükkân artık seviye altındaki eşyayı
  sattırmıyor: kartta "🔒 Bu eşya Sv 30 istiyor (sen Sv 1)." yazar, düğme
  "Kilitli" olur ve altın harcanmaz. Sınıf şartı bilinçli olarak satın almayı
  engellemez (takas/pazar için başka sınıfın eşyası alınabilir); kuşanmada
  `canEquip()` yine reddeder. Tooltip seviye engelini `tt-req bad` satırıyla
  yazar ve alt bilgi "Kuşanamaz" olur. Eski kayıtlarda seviyesi yüksek
  kuşanılmış eşya sökülmez ve istatistikleri korunur; `SAVE_VERSION`
  değişmedi, yeni kayıt alanı yok.
- **75 notu:** dükkân seviye altındaki eşyayı sattırmazken pazar ilanı yalnızca
  "Sv 30" yazıyordu; 1. seviye oyuncu yüksek seviye ilanı alıp çantada
  kuşanamaz hâlde bulabiliyordu. İlan satırı artık `equipLevelCheck()` sonucunu
  okur: seviye rozeti sarıya döner ve altında "🔒 Bu eşya Sv 4 istiyor (sen
  Sv 1). Çantanda bekler." satırı çıkar (`js/ui/market-ui.js`, `.listing
  .l-lock`). "Satın Al" düğmesi pasifleştirilmez, yalnızca `title` ile aynı
  gerekçeyi açıklar: pazar oyuncudan oyuncuya olduğu için önceden alma, başka
  karakter/sınıf için alma ve ilan süresi dolmadan değerlendirme serbest
  bırakıldı. Dükkân engeli (`purchaseBlock`) ve `canEquip` kuralı değişmedi;
  üç yüzey de tek kaynağı paylaşır. Kayıt biçimi değişmedi.
- **76 notu:** R75'in sınırı kapandı: takas penceresinde karşı tarafın seviye
  üstü eşyası yalnızca tooltip'te görünüyordu. Karşı teklif sayacının altına
  kalıcı bir satır eklendi (`#trade-their-warn`, `.trade-level-warn`):
  "🔒 2 eşya seviyeni aşıyor: Kutsal Kılıç (Sv 12), … Takas serbest; eşya
  çantanda bekler." Satır `tradeLevelWarning()` ile karşı çantanın tamamını
  tarar (teklife girmeden önce de görünür), ilk 3 eşyayı adı+seviyesiyle yazar,
  kalanı "+N" ile özetler ve seviyesi yeten eşya varsa hiç çıkmaz. Kural yine
  `equipLevelCheck()`; takas engellenmez (pazar kararıyla aynı: önceden alma,
  başka karakter için alma serbest).   `TradeSystem` teklif/kilit/tamamlama akışı
  değişmedi; kayıt biçimi aynı.
- **77 notu:** R74–R76 seviye şartını kuşanmaya, dükkâna, pazara ve takasa
  taşıdı; çanta panelinde ise yüksek seviye eşya sıradan bir karo gibi
  duruyordu ve oyuncu ancak tıklayıp reddedilince öğreniyordu. `createItemTile`
  yeni bir `locked` seçeneği alıyor: gerekçe doluysa karo `locked` sınıfı
  taşır, seviye rozeti "🔒 30" olur, `title` "Eşya — Bu eşya Sv 30 istiyor
  (sen Sv 1)." yazar. Karo **kendi kuralını hesaplamaz** (`equipLevelCheck`
  içe aktarmaz); gerekçeyi `inventory.js` `equipLevelCheck(player, item)` ile
  üretip verir, yani tek kaynak korunur. Tıklama yolu değişmedi: kilitli eşya
  yine `equipItem` çağırır ve oyun kendi gerekçesiyle reddeder (çift kaynak
  yok). Görsel: kesikli amber çerçeve (`outline`, yerleşimi kaydırmaz), %62
  soluk simge ve amber seviye rozeti; `.tile-up`/`.tile-badge` köşelerine
  dokunulmadı. Rozet bilinçli olarak yalnızca çantada: pazar/takas kendi
  uyarı satırını, dükkân kendi kilit düğmesini kullanır. Kayıt biçimi ve
    `SAVE_VERSION` değişmedi; yeni kayıt
  alanı yok.
- **78 notu:** R75 pazar ilanını seviye şartıyla işaretliyordu ama 60 ilanın
  çoğu oyuncunun seviyesinin üstündeyse liste yine kullanılamaz ilanlarla
  doluyordu. Filtre çubuğuna "Kuşanabilir" onay kutusu (`#filter-equip`)
  eklendi; açıkken ilanlar `js/systems/market-equip-filter.js`
  `splitByEquip()` ile ikiye bölünür ve gizlenen sayı listenin üstünde tek
  satır olarak yazılır ("Bu filtre N ilanı seviyenin altında olduğu için
  gizledi. Kuşanabildiklerin listelendi."). Kural yine `equipLevelCheck`;
  yeni seviye mantığı yok, filtre yalnızca görünümü daraltır. Filtre
  **önceden almayı engellemez** (R75/R76 kararı korunur): seviye üstü ilan
  yine satın alınabilir ve çantada bekler. Durum kayda yazılmaz (oturumluk),
  `SAVE_VERSION` ve pazar akışı değişmedi.
- **79 notu:** çöp filtresi taşları yok sayıyordu: taş yuvası dolu sıradan bir
  eşya "çöp" sayılıp taşlarıyla satılıyordu ve sökülen taş geri gelmediği
  için (R56) taş kalıcı olarak kayboluyordu. `loot-filter.js` içine
  `junkProtection(item, options)` eklendi (neden: `gem`/`upgrade`/`enchant`/
  `evolved`/`set`/`rare`; çöp ise `null`); taş koruması **ayardan
  bağımsız**, yani `keepUpgrades` kapalıyken de taşlı eşya satılmaz. Çanta
  panelindeki "Değersizleri sat", Eskici Vasil (`game.sellJunk`) ve av
  `shouldAutoSell` aynı kuralı okur; üçüncü bir liste yok.
  `sellJunk` artık `{ gold, sold, kept }` döner; bildirim "+X altın · N eşya
  satıldı · M eşya korundu" yazar, Vasil değerli eşya varken
  "N taşlı/geliştirilmiş çöp eşyan var; Vasil onlara dokunmaz." der ve hiç
  satış yapmaz. Davranış korundu: nadir+ yalnızca `keepRare` açıkken korunur,
  `onlyJunk === false` eski gibi nadirleri de satar. Kayıt biçimi ve
  `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **80 notu:** görsel planın (`docs/PLAN-VISUAL.md`) ilk adımı: model ve efekt
  katmanı her karede yol/gradyan kuruyordu; projede bu sorun iki yerde zaten
  çözülmüştü (`getShadowSprite`, `getGroundChunk`). Yeni `js/world/model-bake.js`
  aynı deseni genelleştirir: `ModelCache` tür başına LRU (insan 96 / yaratık 64 /
  efekt 48), `BAKE_PER_FRAME = 2` kare bütçesi (taşan istek o kare `null` döner,
  çağıran eski anlık çizimi kullanır) ve sayaçlar (isabet/ıska/pişirme/ertelenen/
  taşma/süre). Sprite **1×** pişer (`devicePixelRatio` yok), ekranda ölçeklenir;
  `modelKey()` parçaları `|` ile birleştirir (boş atlanır, ayraç kaçırılır). Oyun
  her karede `modelCache.beginFrame()` çağırır (hit-stop yolu dâhil).
  `world/render.js` `viewBench()` yalnızca elle: aynı sahneyi 60 ısınma + N kare
  çizip p50/p95/max döner; oyun döngüsüne girmez. Panelde **Model** satırı
  (isabet/ıska · pişirme · ms · kova; boşken "—"). Görsel çıktı **değişmedi**:
  hiçbir çizim yolu pişirmeye bağlanmadı; bu adım yalnız çekirdek + ölçüm.
  **ölçüm:** 30 yaratıkta p95 **10,4–11,6 ms** (bütçe 10 ms, taban aşıldı);
  20'de 8,2; boş sahnede 4,7. Bu yüzden plan sırası değişti: 2. adım yaratık
  pişirme (kabul: 30 yaratık p95 ≤ 10 ms), sonra insan iskeleti ve ekipman.
  `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **81 notu:** görsel planın 2. adımı: normal yaratık gövdesi artık her karede
  yol/gradyan kurmuyor. `monster-art.js` içine pişmiş model katmanı geldi:
  `MONSTER_POSES` (duruyor 2, hazırlık 2, hasar 1), `monsterPose()` (kare seçimi;
  `hitFlash` → hasar+flaş, `windup` → hazırlık, `castUntil` → hazırlık, yoksa
  yaratık başına fazlı duruş), `monsterSpriteBox()` (1× mantıksal kutu; hayalet
  halesi için daha uzun) ve `monsterSprite()` (anahtar: arketip + palet +
  yarıçap×2 + poz/kare; kimlik/konum/can girmez). Hazırlık ve hasar kareleri
  taban çizgisinden hafifçe ezilir (×1,08 / ×0,88 ve ×1,05 / ×0,93): telegraf
  yalnız yerdeki halkayla değil duruşla da okunur, karede maliyeti yoktur.
  Tek kare pişer, yön `scale(-1,1)` ile aynalanır → anahtar sayısı yarıya iner.
  Karede kalan iş: `drawImage` + 0,7 px nefes kaydırması ("Hareketi azalt"
  kapatır). Boss/dünya bossu hiç pişmez (taç, kanat, cast kolu, öfke alevleri
  anlık). Bütçe dolunca o kare eski anlık çizim yolu çalışır.
  `viewBench` artık kare başına `modelCache.beginFrame()` çağırır (oyun
  döngüsünü taklit eder); bu olmadan ölçüm tükenmiş bütçeyi ölçüyordu
  (`deferred: 10800`). **Ölçüm:** 30 görünür yaratıkta p95 **5,2–5,4 ms**,
  p50 **2,2–2,3 ms**, max 18,6–28,5 ms (taban 10,4–11,6 / 3,9–4,1) → adım 2
  kabulü (≤ 10 ms) tuttu. Piksel sondası: 12 arketipin 12'sinde de sol/sağ/üst/
  alt kenarda kırpma yok. `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **82 notu:** görsel planın 3. adımı: insan figürü artık her karede yol, gradyan
  ve gölge kurmuyor. `figure-art.js` içine üç parça geldi:
  - `humanRig(o)` — iskeletin **tek kaynağı** (kalça/omuz/bel/baş/dirsek/el/ayak
    çapaları). `drawHuman` artık kendi ölçülerini hesaplamıyor, buradan alıyor;
    böylece pişmiş model, canlı kancalar ve anlık çizim aynı sayıları paylaşıyor.
  - `humanPose(stride)` + `HUMAN_FRAMES = 7` — savurma değeri 7 karelik ızgaraya
    oturur (`-1 … 1`); kare sayısı bilinçli olarak küçük, çünkü her kare ayrı
    sprite anahtarıdır (insan tavanı 96).
  - `humanSpriteBox()` (1× mantıksal kutu 34×62, taban çizgisi `oy = 59`) ve
    `humanSprite(o, pose, out)` — anahtar yalnız görünümü taşır
    (`o.spriteKey` + view + kare); konum, zaman ve yön girmez. Tek kare pişer,
    yön `scale(-1,1)` ile aynalanır.
- **82 notu (bağlantı):** `world/render.js` içine `drawHumanOrSprite()` geldi.
  Oyuncu ve botlar artık gövdeyi pişmiş sprite'tan çiziyor. Katman kuralı:
  **pişen** = bacaklar, etek, gövde, kollar, baş ve `body` kancası (zırh plakası,
  göğüs amblemi, kemer, kese) — plaka ön kolun altında, doğru sırada kalır.
  **Canlı kalan** = `behind` (pelerin, okçu sadağı) ve `over` (miğfer, omuzluk,
  sınıf başlığı, silah); bunlar zamana/donanıma göre değişen ağır katmanlar ve
  adım 4–6'nın konusu. Nefes artık tek `translate(0, breathe)`: iskelet `bob = 0`
  ile pişer, gövde + kancalar + silah birlikte salınır (parçalar birbirinden
  kaymaz). Atılma sarsıntısı (`bumpTimer`) kare başına yeni anahtar üretmesin diye
  o kare anlık yol çalışır. `spriteKey` ekipman basamağını, nadirliği, paleti ve
  görünümü taşır; zırh değişince kendiliğinden yeni kare pişer.
- **82 ölçümü:** aynı sahne (orman, 1 oyuncu + 9 bot halkada, 60 ısınma + 300
  ölçüm ×3, `viewBench`). A/B: `modelCache.maxBakesPerFrame = 0` eski anlık yolu
  birebir çalıştırır.
  | Yol | p50 | p95 |
  |---|---|---|
  | anlık (`drawHuman`, kancalarla) | 4,5–4,7 ms | 10,0–10,9 ms |
  | pişmiş (R82) | 2,3–2,4 ms | **4,8–6,4 ms** |
  30 yaratık halkası: p50 2,0–2,3, p95 **4,7–5,2** (R81: 5,2–5,4) — adım 3 kabulü
  (≤ 5,4 + 0,15 ms) tuttu. Doğal orman sahnesi: p95 3,4–4,3. Piksel paritesi:
  aynı `time` ve kamera ile pişmiş/anlık yol **344.800 pikselde 0 fark** (duyarlılık
  kontrolü: oyuncu 12 px kayınca 1.082 piksel değişiyor). `SAVE_VERSION`
  değişmedi; yeni kayıt alanı yok.
- **83 notu:** görsel planın 4. adımı: donanım katmanı artık her karede yeniden
  çizilmiyor. `figure-art.js` `humanSprite()` pişirirken `over` kancasının
  **donanım** yarısını da sprite'a alıyor (`o.bakeOver || o.over`); pelerin
  (`behind`) canlı kalıyor çünkü zamana göre dalgalanıyor. Kutu büyüdü:
  **36×70**, taban `oy = 67` (omuzluk/perçin ±14 px, büyücü şapkası −61,
  şifacı halesi −63 px kutuya sığar).
  `world/render.js` `drawHumanOrSprite()` sprite'tan sonra yalnız `liveOver`
  çağırıyor. Oyuncuda `over`un **tamamı** (omuzluk, kolye, yüzük, sınıf başlığı,
  miğfer) pişer; silah zaten `drawHuman`dan sonra ayrı çizildiği için canlı
  kalır. Botlarda `over` ikiye bölündü: `bakeOver` (omuzluk + sınıf başlığı) ve
  `liveOver` (silah); anlık yol (pişirme bütçesi dolu) için ikisini birleştiren
  `over` korundu. `spriteKey` artık kask (tür/kademe/efsun/rengi), kolye ve
  yüzük nadirliğini de taşıyor; eşya değişince yalnız o figürün karesi düşer.
  **Ölçüm** (aynı sahne, 1 oyuncu + 9 bot, 300 kare + 60 ısınma ×2):
  anlık yol p50 4,6 / p95 **6,7–8,6**; pişmiş yol p50 **2,1** / p95 **2,9–3,0**
  (R82: 2,3–2,4 / 4,8–6,4). Piksel: 9 insan karesi 36×70, hiçbirinde kenara
  değme yok; kasklı varyantta da kırpma yok (bbox 4…31 × 13…68). Oyuncu
  bölgesinde anlık yolla fark 946 piksel, ortalama kanal farkı **0,11/765**
  (1× sprite ekranda 1,75× ölçekleniyor; yumuşak omuzluk gradyanı yuvarlanıyor).
  `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **84 notu:** görsel planın 5. adımı: LOD, "Basit modeller" yedeği ve NPC
  pişirmesi.
  - **"Basit modeller"** (`systems/settings.js`, `ui/settings-ui.js`): varsayılan
    **kapalı**. Açıkken pişirme tamamen durur — `humanSprite()` ve
    `monsterSprite()` `null` döner, çağıran anlık çizim yolunu kullanır. Zayıf
    cihaz yedeği; ayar panelinde 15. anahtar olarak görünür.
  - **LOD** (`figure-art.js` `humanDetail()`): figürün merkezi görüş
    yarıçapının **%95**'ini geçtiyse (ekranın en dışı) yalnız pişmiş gövde
    çizilir; pelerin ve silah canlı katmanı atlanır. Eşik önce 0,78 denendi ama
    görünür figürlerin silahını da kesiyordu; görüş sınırına çekildi. Görüş
    her karede `renderScene` içinde güncellenir.
  - **NPC pişirmesi**: `drawNpcFigure` artık `drawHumanOrSprite` kullanıyor.
    Tezgâh prop'ları (örs, kılıç rafı, kalkan, sandık, asa) sağa taştığı için
    `humanSprite` kutuya tek yönlü pay ekliyor (`boxPad`); NPC kutusu
    **50×70**, taban `oy = 67`. NPC'ler durduğu için tek kare pişer, nefes tek
    kaydırmadır.
  **Ölçüm** (kasaba, demirci tezgâhı yanında 4 görünen figür, 240 kare + 50
  ısınma ×2): pişmiş **p50 0,5–0,6 ms / p95 1,0–1,4 ms**; anlık yol (bütçe 0)
  p50 1,3–1,4 / p95 2,3–2,6. "Basit modeller" açıkken p50 1,2 / p95 2,0–2,1 ve
  `bakes: 0` (yedek gerçekten çalışıyor). Orman (10 insan, 300/60 ×2):
  p50 1,5–1,6 / p95 2,4–2,5. Piksel: kasabada 3 NPC karesi 50×70, hiçbirinde
  kenara değme yok. `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **85 notu:** görsel planın 6. adımı: savurma yayı artık her karede üç `arc`
  yolu kurmuyor. Yeni `world/swing-fx.js`:
  - `SWING_FRAMES = 8` — yay 8 kare pişer; kare ilerledikçe yay incelir ve solar.
    Referans yarıçap `SWING_RADIUS = 34`, kutu **48×84** (yay merkezi 6, 42).
  - Anahtar yalnız görünümü taşır: `renk:ağırlık:genişlik:kare` (ağır = balta/
    topuz, geniş = döner vuruş). Konum, yön ve yarıçap anahtara **girmez**:
    yay `aim = 0` yönünde pişer, ekranda `translate/rotate` ile döner, `dir < 0`
    için `scale(1, -1)` aynalar. Silahın yarıçapı farklıysa sprite ölçeklenir;
    çizgi kalınlığı da aynı oranda ölçeklenir (oransal görünüm, ekstra anahtar
    yok).
  - Karede kalan iş: bir `drawImage`. Pişirme bütçesi dolduysa
    `drawSwingStrokes` eski anlık yayı çizer (davranış aynı).
  - `render.js` içindeki eski yay bloğu tek çağrıya indi:
    `drawSwingTrail(ctx, px, y, aim, dir, arcSpread, arcRadius, trail, heavy,
    swingT, color)`. Renk/kalınlık hâlâ `trailProfile()` (silah türü) ve
    nadirlik renginden geliyor.
  **Ölçüm** (savurma yayı sürekli açık, 1 oyuncu, 300 kare + 60 ısınma ×2):
  pişmiş **p50 0,9–1,0 ms / p95 1,6–2,0 ms**; anlık yay p50 1,2 / p95 2,1.
  Piksel: pişmiş yay ile anlık yay arasında 671 piksel, ortalama kanal farkı
  **0,079/765** (döndürülen sprite'ın yeniden örneklenmesi). 8 kare de tarayıcıda
  pişti (`fx` anahtarı 8'e çıktı). `fx` LRU tavanı 48; bir renk için en fazla
  8×2×2 = 32 anahtar üretilir. `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **86 notu:** görsel planın 7. adımı: temas karesi. Yeni `world/impact-fx.js`:
  - Darbe **2 kare** pişer (doğuş `g = 0,28`, sönüş `g = 0,76`; `g = 1 - t`).
    Referans yarıçap `IMPACT_REF = 18`, kutu **108×108** (merkez 54, 54).
  - Anahtar yalnız `renk:kritik:kare`. Konum, `seed` (ışın dönüşü) ve yarıçap
    anahtara girmez: ışınlar çizim anında `rotate(seed)` ile döner, darbe
    yarıçapı sprite ölçeğiyle (`k = size / REF_SIZE[kare]`) verilir.
  - Alfalar **oransal** pişer (çekirdek 1, ışınlar 0,888, halka 0,556); çizim
    anında tek `globalAlpha = t·0,9` eski `0,9 / 0,8 / 0,5` üçlüsünü birebir
    üretir.
  - **Kritik varyantı** ayrı anahtar: çekirdek beyazı 0,42'ye kadar (normal
    0,34), ışınlar 0,95 (normal 0,888), halka 2,2 px (normal 1,4). Kritik temas
    artık `crit: true` ile doğuyor (`game.js`, `options.crit` dalı) — eskiden
    normal temasla aynı görünüyordu.
  - **Kıvılcım tavanı:** `SPARK_CAP = 16`. `addFx`, aynı sahnede 16 kıvılcım
    varken yenisini eklemiyor (splice yok, yeni nesne yok). Tarayıcıda 20
    istekten 16'sı eklendi.
  - `render.js` temas dalı tek çağrı: `drawImpact(ctx, fx, t)`. Pişirme bütçesi
    dolduysa `drawImpactCore` eski anlık teması çizer (gradyan + 8 ışın +
    halka, aynı alfalar).
  **Ölçüm** (aynı anda 24 temas, 1 oyuncu, 300 kare + 60 ısınma ×2):
  pişmiş **p50 2,0–2,1 ms / p95 6,0–6,5 ms**; anlık temas p50 2,5 / p95
  7,3–7,8. Piksel (tek temas, yarıçap 22): 1.499 piksel, ortalama kanal farkı
  **0,16/765**; en büyük fark 257 tek pikselde (ince ışının 1,37× büyütülmesi).
  `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **87 notu:** görsel planın 8. adımı: mermiler. Beklenen çözüm (ok/küre sprite'ını
  1× pişirip `rotate` ile çizmek) **ölçümle reddedildi**:
  - Kamera `zoom = 1,75` olduğu için 1× sprite her karede yeniden örnekleniyor.
    200 mermide pişmiş yol **p50 3,0–3,1 ms**, anlık yol **2,6–2,9 ms**; tek tür
    bazında da (ok/küre/ateş, 200'er mermi) pişmiş yol 0,1–0,4 ms yavaş kaldı.
    Görsel tarafta 921.600 pikselin 7.587'si farklıydı (en büyük kanal farkı 149):
    döndürülmüş, 1,75× büyütülmüş sprite kenarları yumuşatıyordu.
  - Doğru kazanç yol **sayısını** azaltmakta: eski dal mermi başına 2 (ok) veya 3
    (küre) yol kuruyordu. Yeni `world/projectile-fx.js` mermileri **tür + renk +
    alfa kovası** başına tek yolda topluyor.
  - `isProjectile(fx)` mermi türlerini (`arrow|orb|poison|fire`) tanır;
    `renderScene` bunları görüş süzgecinden geçirdikten sonra toplayıp döngü
    bittikten sonra `drawProjectiles(ctx, projectiles)` ile **tek çağrıda** çizer.
    Böylece kırpma (`sceneId`, ekran dışı) davranışı birebir korunur.
  - Ok: gövde `−26…0`, uç `(5, 0) / (−5, ±4)` — eski geometri birebir. Küre:
    gövde 6 (ateş 10), hale 12 (ateş 18), kuyruk `0,18 × atış mesafesi` yine
    mesafeye bağlı. Alfalar oransal: gövde 1, hale 0,45, kuyruk 0,55.
  - Alfa **4 kademede** toplanır (`PROJ_ALPHA_STEPS = 4`, kova alfası 0,25 / 0,5 /
    0,75 / 1). Mermi ömrü 240 ms olduğu için kademe geçişi görünmez; `globalAlpha`
    kova başına bir kez kurulur. Kova anahtarı alfa kademesini de taşıdığı için
    anahtar patlaması yok (tür × renk × 4).
  - Kare başına çizim çağrısı: 200 aynı renk ok → **2 yol, 1 çizgi, 1 dolgu**
    (eskiden 400 yol, 200 çizgi, 200 dolgu).
  **Ölçüm** (200 karışık mermi, 1 oyuncu, 120 kare + 30 ısınma ×5): toplu
  **p50 2,3 ms / p95 5,2 ms**; anlık yol p50 2,7 / p95 5,25 (aynı oturum, aynı
  kamera). Piksel (4 mermi, t = 1, 400×300 offscreen): boyanan 2.254 pikselin
  336'sı farklı, en büyük kanal farkı **20/255** — fark yalnız tek yol içinde
  birleşen alt yolların kenar yumuşatmasında. Tarayıcıda gerçek sahnede tek ok
  için 262 piksel çizildi (magenta işaret). `SAVE_VERSION` değişmedi; yeni kayıt
  alanı yok.
- **88 notu:** görsel planın 9. adımı: vuruş hissiyatı. Adımın iki parçası zaten
  vardı (yaratıkta `windup` hazırlık karesi, darbede `hitStop`); eksik olan
  **yönlü geri savurma** eklendi ve üçü tek kapıya bağlandı.
  - `systems/feel.js`: `RECOIL_LIFE = 0.12`, `RECOIL_MIN_PX = 1`, `RECOIL_MAX_PX = 2`,
    `recoilFor(origin, target, weight)` ve `recoilOffset(recoil, out)`.
    Kayma **vuruş yönünün tersine**: vuran `origin`, savrulan `target`; yön birim
    vektöre indirgenir, ağırlık 0 → 1 px, 1 → 2 px (kritik/bitirici 1, hafif 0,45).
    Ömür 0,12 sn, karesel sönüm; `recoilOffset` çıktıyı **yeniden kullanılan**
    nesneye yazar (kare başına çöp yok).
  - `game.js`: oyuncu vurduğunda `player.recoil = recoilFor(monster, player, …)`,
    hasar aldığında `recoilFor(sourceMonster, player, 0.6)`; ömür `update` içinde
    `camPunch` ile aynı yerde söner. Hasar formülüne hiçbir alan girmiyor.
  - `world/render.js`: oyuncu dalında `translate(recoil.x, recoil.y)` — yalnız
    kayma varken `save/restore`; "Hareketi azalt" açıkken hiç hesaplanmaz.
  - **Darbe donması** olduğu gibi korundu (kritik 45 ms, temel adım `step.hitStop`,
    yetenek 12 ms, hasar 35 ms): donma karesi `update` çağırmadan sahneyi yeniden
    çizer. **Hazırlık karesi** `monster.windup.t / windup.total` ile ilerler;
    `makeWindup` aynı `total`ı telegraph için kurar, yani poz ve telegraph aynı
    saati kullanır (`verify-impact-feel` bunu kilitler).
  - **Tarayıcıda bulunan hata:** `reducedMotion` açıkken `recoil` null oluyor ve
    `recoil.x` okunuyordu (`TypeError`). `if (recoil && …)` kontrolü eklendi;
    kapı bu null kontrolünü de arıyor. Hata ancak gerçek sayfada çıktı, Node
    kapıları yakalamadı.
  **Ölçüm** (tarayıcı, 431×800, dpr 1, zoom 1,75, offscreen piksel farkı):
  kontrol gürültüsü **0**; savurma 2 px iken oyuncu kutusunda (`x 166–272,
  y 277–420`) **6.387 piksel** farklı, en büyük kanal farkı 203. Ömrün yarısında
  (0,5 ağırlığında karesel sönüm) **3.858 piksel**. `reducedMotion` açıkken
  **0 piksel**. Darbe donması: elle sürülen döngü karesinde `game.time` ve
  `player.y` değişmedi, `hitStop` 0,045 → 0,0285. `renderScene` (300 kare +
  60 ısınma ×3): savurma açıkken p95 2,6–3,6 ms, kapalıyken 3,6–3,8 ms — fark
  ölçüm gürültüsünden küçük. `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **89 notu:** görsel planın 10. (son) adımı: optimizasyon ve bütçe denetimi.
  - **Sıcak yolda kalan tek gradyan:** oyuncunun temas gölgesi her karede
    `createRadialGradient` + `ellipse` + `fill` kuruyordu. Renk durakları ve
    yarıçap sabit olduğu için yeni `world/shadow-fx.js` gradyanı **bir kez**
    44×17 yüzeye pişiriyor; karede tek `drawImage`. Pişirme bütçesi doluysa ya da
    "Basit modeller" açıksa aynı gradyan anlık çiziliyor (tek `SHADOW_STOPS`
    listesi iki yolda ortak), yani gölge hiçbir karede kaybolmuyor.
  - `render.js` `drawPlayer` içindeki 14 satırlık gölge bloğu tek çağrıya indi.
  - **Gradyan denetimi:** `drawPlayer` içinde kalan 5 gradyan yalnız pişirme
    anında çalışan `detail` geri çağrılarında; figürün kendisi zaten
    `drawHumanOrSprite` ile tek çağrıda (önce pişmiş sprite, sonra canlı iskelet)
    çiziliyor. `drawMonster` gövdesinde doğrudan gradyan yok; baked yaratık gövdesi
    (`drawMonsterBody` normal dal) da gradyan kurmuyor — boss'lar anlık kalıyor
    (ekranda en çok 6).
  - **1× kanıtı:** `model-bake.js` kodunda `devicePixelRatio`/`dpr` çarpanı yok;
    yüzey `canvas.width = width` ile mantıksal kutuda açılıyor, ölçek çizimde
    `zoom`/`dpr` ile geliyor.
  - **LRU/tavan:** 96/64/48 ve `BAKE_PER_FRAME = 2` kapıya bağlandı; 55 `fx`
    anahtarı pişirilince boyut 48, tahliye 7 (ölçüldü).
  **Ölçüm** (tarayıcı, aynı sahne, 431×800, dpr 1, zoom 1,75):
  `drawPlayerShadow` sondası — pişmiş yolda kare başına **0 gradyan**, anlık yolda
  **1**. İki pişmiş kare birebir aynı (0 piksel fark), yani çıktı deterministik.
  Pişmiş ile anlık gölge arasında **1.518 piksel** farklı, ortalama kanal farkı
  **2,5/765**, en büyük **27** (44×17 sprite'ın 1,75× yeniden örneklenmesi; kenar
  bir tık daha yumuşak). `renderScene` (300 kare + 60 ısınma ×3): pişmiş p95
  **3,0–3,9 ms** (p50 1,2–2,2), anlık p95 **3,0–3,6 ms** (p50 1,2–2,2) — fark
  ölçüm gürültüsünde; kazanç kare başına 1 gradyan + 1 yol, bu sahnede çözünürlük
  altında. Değişiklik bu yüzden **hız için değil tutarlılık için** tutuldu (tüm
  sıcak yol sprite'ları pişmiş), geri alınması tek dosya silmek kadar kolay.
  `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **90 notu (ölçüm turu, kod değişikliği yok):** görsel planın kapanışında
  "ölçülmeyen" olarak bırakılan FPS boşluğu kapatıldı. Sekme görünürken
  `requestAnimationFrame` zaman damgaları toplandı: boşta 1.201 kare / 20 s →
  **60,1 FPS** (p50 16,6 · p95 16,8 · p99 16,9 ms, >33 ms kare yok); yapay efekt
  yükünde 840 kare / 14 s → **60,0 FPS** (tek kare 33,3 ms); gerçek girdiyle
  sürdürülebilir savaşta 882 kare / 15 s → **58,8 FPS** (p99 33,3 ms, karelerin
  %1,7'si >33 ms, en uzun 50,4 ms). Ses kapalı tekrar koşusu sekme gizlenince
  yarıda kaldı (8,81 s, 59,0 FPS) — takılmanın sesle ilgisi olmadığına dair yalnız
  zayıf kanıt. Ayrıntı `docs/AUDIT.md` "Gerçek kare hızı ölçümü (R90)";
  `docs/ROADMAP.md` 12. paket maddesi güncellendi.
- **91 notu:** R90'da ölçülen savaş takılmalarının (p99 33,3 ms, en uzun 50,4 ms)
  en olası kaynağı olan **kare başına ayırma** temizlendi. LoAF ölçümü yine
  yapılamadı (sekme gizli, 3 s'de 0 kare), bu yüzden kaynak kod düzeyinde arandı.
  - Yeni `world/frame-buffers.js`: üç yeniden kullanılan tampon + boyuta bağlı
    gradyan önbelleği.
  - **Çizim listesi** (`createDrawableBuffer`): eskiden her kare `const drawables = []`
    ve görünen her prop/NPC/yaratık/bot/oyuncu için `{ y, kind, ref }` nesnesi
    kuruluyordu (86 yaratıklı sahnede ~40–60 nesne/kare). Artık liste ve girişler
    havuzdan: aynı indeks aynı nesne, yalnız alanlar yazılıyor; `sort()` aynı diziyi
    sıralıyor.
  - **Işık listesi** (`createLightBuffer`, `{x,y,r,color,strength}`) ve **mermi
    listesi** (`createRefBuffer`) aynı desenle; `drawProjectiles(ctx, projectiles.list)`
    tek çağrıda kalıyor (toplu çizim bozulmadı).
  - **Gradyan önbelleği** (`createGradientCache`): anahtar başına bir gradyan,
    tuval boyutu değişince temizlenir. Atmosfer katmanları (gece, gün batımı, gün
    doğumu, güneş, vinyet, hasar kenarı) artık kare başına gradyan kurmuyor;
    değişen parlaklık `ctx.globalAlpha` ile veriliyor.
  - `regionTint` nesnesi modül düzeyine taşındı; yaratık durum ikonları sabit
    tablo + `Uint8Array` sayaçla çiziliyor (yaratık başına dizi + ikon çifti yok).
  - `game.js processTimed()` vadesi gelen etkileri **yerinde** ayıklıyor; eskiden
    her yetenek tetiklendiğinde iki dizi kopyalanıyordu (`this.timed = filter(...)`).
  **Ölçüm** (tarayıcı, aynı sahne, `renderScene` elle iki kez, gradyan kurulumu
  yığın iziyle kaynağa bağlandı): `renderScene` gövdesinden gelen gradyan
  **2 → 0** (gündüz güneş + vinyet; gece ayrıca ay + sıcak ışık), yani sahne
  çiziminin kendi katmanlarında kare başına gradyan kalmadı. Karedeki toplam
  gradyan 27 → 25; kalanlar başka kaynaklardan (ışık huzmeleri 6, canlı iskelet 13,
  yaratık gövdesi 2, hale/gölge/av noktası 4) ve bilinçli bırakıldı.
  **Piksel eşitliği** (120×300 offscreen, eski formül / yeni formül): güneş,
  gün batımı ve hasar kenarı **birebir aynı** (0 farklı piksel); gecede 36.000
  pikselin 4.530'unda en büyük kanal farkı **5/255** (8 bit alfa yuvarlaması).
  `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.
- **92 notu:** R91'de bilinçli bırakılan ışık huzmeleri kapatıldı.
  `drawLightShafts` her karede **6 doğrusal gradyan** kuruyordu: gradyan mutlak
  koordinatta (`baseX`, `lean`, `camera.h`) tanımlıydı ve `baseX` her karede
  `drift` ile kaydığı için önbelleğe uygun değildi.
  - Huzme artık **yerel çerçevede** çiziliyor: `ctx.translate(baseX, 0)` ve sabit
    geometri (`0,0 → lean, h`), yol da yerel koordinatta (`0…width+lean`). Böylece
    gradyan kaymadan bağımsız; tuval boyutu başına bir kez kurulup önbellekten
    geliyor. Şiddet `ctx.globalAlpha = strength` ile veriliyor (duraklar 1 / 0,42 / 0).
  - `LIGHT_SHAFT_SPECS`: sahne başına `{ key, lean, build }` tablosu modül yüklenirken
    bir kez kuruluyor; `createGradientCache` artık `spec.build(ctx, size)` kabul
    ediyor (oranla anlatılamayan geometri için), anahtar ve boyut temizliği aynı yerde.
  **Ölçüm** (tarayıcı, forest, saat 11,7, `renderScene` elle, gradyan kurulumu
  yığın iziyle kaynağa bağlandı): `drawLightShafts` **6 → 0**. Aynı karedeki
  doğrusal toplam 21 → 13; aradaki 8'in 6'sı huzme, 2'si o karede görünmeyen
  yaratık gövdesi yolu (sahne görünürlüğü farkı, bu turun değişikliği değil).
  Işınsal gradyan 4'te sabit (hale/mercek/av noktası/gölge).
  **Piksel eşitliği** (300×400 offscreen, premultipli alan): iki huzme
  (`lean` 150 gündüz 0,075 · `lean` 210 alacakaranlık 0,028) için en büyük fark
  **1/255**, 2'nin üstünde farklı kanal **0**. `SAVE_VERSION` değişmedi.
- **93 notu (ölçüm düzeltmesi, kod değişikliği yok):** R91/R92'nin tarayıcı
  ölçümleri elle `renderScene` çağırırken **`modelCache.beginFrame()`** çağrısını
  atlıyordu. Gerçek döngü her karede çağırır (kapı kilitli); atlanınca kare
  başına 2 pişirme hakkı tükendi, 668 istek `deferred` kaldı ve oyuncu figürü her
  kare canlı iskeletle çizildi. Bu yüzden "canlı iskelet 13 gradyan" satırı
  ölçüm kurgusuna aitti, oyuna değil.
  - **Düzeltilmiş kararlı durum:** kare başına gradyan **2** (canlı silah katmanı
    1 + av noktası işareti 1); `renderScene` gövdesi ve ışık huzmeleri gerçekten
    **0**. R91/R92 değişiklikleri geçerli, toplam sayılar düzeltildi.
  - **Senkron kare maliyeti** (800 kare, 24 efekt): `renderScene` p50 1,1 /
    p95 1,8 / p99 9,6 / en uzun 12,8 ms; `update` p50 0,2 / p95 0,5 / p99 1,3 /
    en uzun 3,8 ms. 8 ms üstü 11/800 kare (%1,4) — hepsi çizimde.
  - **Ayırma hipotezi test edildi:** aynı kare, efekt nesneleri her karede
    yeniden kurularak ve yeniden kullanılarak 400'er kare koşuldu; 10–14 ms'lik
    sıçramalar iki durumda da var (1–3/400). Ayırmayı azaltmanın sıçramayı
    düşürdüğü **gösterilemedi**; belgeye "takılma azaldı" iddiası yazılmadı.
  Ayrıntı `docs/AUDIT.md` "Ölçüm düzeltmesi ve takılma ayrıştırması (R93)".
- **94 notu (ayrıştırma turu, kod değişikliği yok):** 8–14 ms'lik çizim
  sıçramaları `ctx` metodlarını sarmalayıp 2 ms üstü boşlukları kaydederek
  daraltıldı. Sıçrama tek bir çizim işleminde değil, kare içinde bir duraklamada
  (kare başında `frame-start → fillRect` 9,0 ms; `shadow` içinde `restore → save`
  7,6–9,1 ms). Zemin parçası boyama sürekli kaynak değil (kamera 600 px/kare:
  1/40 sıçrama). **Ayırma yükü sıçramayı 3 katına çıkarıyor:** 500 karede
  efektsiz 5/500 (en uzun 12,1 ms), yeniden kullanılan 24 efekt 6/500 (28,0 ms),
  her karede yeniden kurulan 24 efekt **16/500 (128,4 ms)**. Bu, R93'teki
  "ayırmanın etkisi gösterilemedi" sonucunu düzeltir (400 karelik koşu zayıftı)
  ve R91/R92'nin yönünü destekler. Kalan ayırma hacmi ölçülemedi: 2.000 karede
  net yığın -9,3 MB (V8 topladı), `update` ~167 B/kare. Ayrıntı `docs/AUDIT.md`
  "Takılmanın ayrıştırılması (R94)".
- **95 notu:** savaş sırasında her karede çalışan iki ayırma kapatıldı.
  - `update`: `this.fx = this.fx.filter(...)` ve `this.floatingTexts = ...filter(...)`
    her karede yeni dizi kuruyordu (liste boşken bile, saniyede 120 dizi). Artık
    yerinde sıkıştırma: aynı dizi korunur, `length` kısalır.
  - `questObjective` (her karede `drawQuestMarker` çağırır): `monsters.filter` +
    `sort` (karşılaştırma başına iki `Math.hypot`) + çağrı başına iki kapanış +
    yeni `{x, y, label}` nesnesi. Yerine tek geçişli en yakın tarama (`dist2`),
    modül düzeyinde `nearestQuestMonster`/`nearestQuestSite`/`questGatePoint`,
    yeniden kullanılan `this.questPoint` nesnesi.
  **Ölçüm** (tarayıcı, 86 yaratık, `first_blood`): `questObjective`
  **45,55 → 3,17 µs/çağrı**, hedef eski algoritmayla **birebir aynı**, aynı karede
  iki çağrı **aynı nesne**. Yerinde ayıklama: 3 efekttan 1, 2 yazıdan 1 kaldı ve
  dizi kimliği korundu. Kapı `verify-frame-alloc` **18 kontrol**; **65 kapı,
  0 hata**; `SIM_OK`; bench **0,223 ms**. `SAVE_VERSION` değişmedi.
- **96 notu (dayanıklılık turu, kod değişikliği yok):** R91–R95 sonrası uzun koşu
  doğrulaması. 3.000 kare gerçek savaş girdisiyle (12 karede bir en yakın yaratığa
  ışınlanma + `Space`) 100 karede bir 6 değişmez kontrol edildi: **0 ihlal**
  (sonlu koordinat/ömür, liste tavanları, dizi kimliği, görev noktası). Kare
  bütçesi (2.000 kare): ortalama **1,71 ms**, p50 1,4 · p95 3,1 · p99 7,4 ·
  en uzun 32,6 ms; 60 Hz bütçesini aşan **4/2000 (%0,2)**. Yığın 4 pencerede
  +4.539 / −1.103 / −17.392 / +32.584 KB (monoton artış yok, kuantize gösterge);
  yaratık sayısı 4.000 karede **97'de sabit**. Ayrıntı `docs/AUDIT.md` R96.
- **97 notu (render dayanıklılığı + sahne girişi ölçümü):** `renderScene`
  oyuncu null iken `player.target` okumaktan çöküyordu; hedef `target`
  değişkeniyle korundu, oyuncu çizim listesine koşullu ekleniyor (kapı: 20
  kontrol). Sahne bütçesi: town avg 1,91 ms / p99 10,4 / max 82,4; bossarena
  (2 boss, 21 bot) avg 1,15 / p99 9,2 / 0 kare bütçe aşımı. Sahne girişinde
  ilk kare 45,9 ms; parçalar önceden boyanınca 6,0 ms → takılma zemin parçası
  tuvallerinden. CHUNK_SIZE 256 denemesi kasabada 218,8 ms'ye çıkardı (geri
  alındı). Kalan değişiklik: döşemeler önceden ölçeklenir (1024 karo medyan
  3,1 → 1,7 ms; piksel farkı %0,011 baytta 1/255). Ayrıntı `docs/AUDIT.md` R97.
- **98 notu (sahne girişi bütçesi):** zemin parçaları çizim sırasında senkron
  boyanmıyor; görünür parçalar kuyruğa giriyor, `paintPendingGroundChunks`
  karede en fazla **1** parça (6 ms sınır) boyuyor ve ekrana en yakın parça önce
  geliyor. Boyanmamış parça `drawGroundPlaceholder` ile bölge rengi + yol
  dolgusu olarak çiziliyor. Ölçüm (7 tur, dönüşümlü A/B): en kötü karenin sıcak
  kareye göre ek yükü **66 → 26 ms** (medyan), giriş **5 kare**. 5 kare sonunda
  çıktı eski yolla **bayt bayt aynı** (3.686.400 baytın 0'ı); yer tutucu kare
  geçici (~67 ms) ve gözle incelenmedi. Kapı `verify-frame-alloc` **23 kontrol**;
  **65 kapı, 0 hata**; `SIM_OK`; bench **0,229 ms**. `SAVE_VERSION` değişmedi.
  Ayrıntı `docs/AUDIT.md` R98.
