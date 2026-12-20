# Pixel Realm — Oyun Tasarım Dokümanı

Sürüm: 1.0 · Tarayıcı · Tek oyunculu (yapay oyuncularla canlı dünya hissi)

## 1. Özet

Pixel Realm, tek bir HTML sayfasında çalışan 2D aksiyon-MMORPG deneyimidir.
Sunucu yoktur: dünya, pazar, grup ve sohbet yapay oyuncularla canlandırılır,
ilerleme tarayıcıda `localStorage`'a yazılır. Amaç, bir MMORPG'nin döngüsünü
(kesif → av → ganimet → geliştirme → daha zor bölge → boss) kısa oturumlarda
hissettirmektir.

## 2. Temel döngü

1. **Av**: Orman'da zayıf yaratıkları öldür, seviye ve altın kazan.
2. **Ganimet**: Nadirlik ağırlıklı eşya, malzeme (demir cevheri, öz, evrim kristali).
3. **Geliştirme**: Demirci'de + basım, efsun, evrim; beceri ağacı; unvan seçimi.
4. **Keşif**: Gizli noktalar (E), yol taşları (T), sözleşmeler (C), günlük hedefler (J).
5. **Boss**: Bölge bossunu yen → geçit açılır → sonraki bölge.
6. **Zirve**: Donmuş Hükümdar → Kadim Alan ve günlük arena.

## 3. Sınıflar

| Sınıf | Rol | Can | Saldırı | Zırh | Menzil | Silah |
|---|---|---|---|---|---|---|
| Savaşçı | Yakın, tank | 190 (+20/sv) | 14 (+2.4/sv) | 9 (+0.9/sv) | 58 | Kılıç / balta |
| Okçu | Uzak, kritik | 120 (+10/sv) | 12 (+2.15/sv) | 4 (+0.5/sv) | 320 | Yay / arbalet / hançer |
| Büyücü | Uzak, alan | 102 (+8.5/sv) | 18 (+3.2/sv) | 3 (+0.45/sv) | 300 | Asa / küre |
| Şifacı | Destek, hibrit | 150 (+12.5/sv) | 11 (+2.3/sv) | 5 (+0.6/sv) | 270 | Topuz / emanet |

Her sınıfın üç yeteneği vardır (1-2-3 tuşları): ana hasar, alan/kontrol, savunma
veya iyileştirme. Yetenek gücü seviyeyle hafifçe ölçeklenir (`abilityPower`).

## 4. Dünya

Sahneler ayrı ve geniş haritalardır (orman 7200×5200, harabeler 7400×5400,
kül 7200×5200, donmuş yarık 7000×5200). Her harita Kurtlar Vadisi, Karanlık
Orman, Camlaşmış Orman gibi iç bölgelere ayrılmıştır; M ile keşif haritası açılır:

| Sahne | Seviye | Tehlike | Yenilenme | Boss / kilit |
|---|---|---|---|---|
| Güvenli Kasaba | — | 0 | 2.6 | Güvenli bölge, pazar, demirci, dinlenme |
| Fısıldayan Orman | 1-7 | 1.0 | 1.0 | Koru Lordu Sylvanor |
| Lanetli Harabeler | 7-14 | 1.5 | 0.65 | Lanetli Muhafız |
| Kül Ovaları | 14-24 | 2.15 | 0.42 | Kül Lordu Ashkar |
| Donmuş Yarık | 24-38 | 3.1 | 0.26 | Donmuş Hükümdar Vharn |
| Kadim Alan | 38-60 | 3.6 | 0.35 | Günlük arena |
| Kript | 1-60 | 2.6 | 0.08 | 3 katlı zindan |

Geçitler boss yenilene kadar duvardır. Yol taşları keşfedilince hızlı seyahat ağına
eklenir. Dünya saati 20 dakikada bir gün döndürür; gece görüş, ışık havuzları ve
ateş böcekleri devreye girer.

## 5. İlerleme

- **Seviye**: 1-60. Gerekli XP `90·sv^1.7 + 60·sv`. Seviye başına can, saldırı,
  zırh artar; her 2 seviyede bir iksir verilir.
- **Miras (Sv60 sonrası)**: Kazanılan her 2.000 XP 1 Miras puanı olur. Üç dal
  (Savaş / Dayanıklılık / Talih) 10'ar kademe alır; puanlar stat panelinden (V)
  harcanır ve kalıcı bonus verir. Eski kayıtlardaki taşma XP'si ilk yüklemede
  Miras havuzuna aktarılır.
- **Ekipman**: 8 slot (silah, zırh, kask, eldiven, bot, kemer, yüzük, kolye).
  Eşya basamakları 1, 5, 10 … 60 seviyelerinde açılır; 8 silah türü ve 3 zırh ailesinin
  her parçası için 13 basamak vardır.
  **Ustaların vitrini bilinçli olarak dardır:** zırh ve silah ustası yalnızca *yaygın*
  kalitede eşya satar. Silah ustasında her türün 1. kademesi (Sv 1) durur; zırh ustasında
  her sınıfın (ağır/deri/cübbe) her 5 seviyede bir tek takımı, yani Sv 1, 5, 10, 15, 20,
  25 ve 30 takımları (3 aile × 5 parça × 7 takım = 105 parça) bulunur. Daha nadir ve daha
  yüksek takımlar yalnızca avdan, boss'tan ve zindandan düşer.
  Nadirlik: Sıradan → Sıradışı → Nadir → Destansı → Efsanevi (ağırlık 44/27/17/9/3).
  Nadirlik; stat çarpanı, efsun sayısı ve değer çarpanını belirler.
- **Yükseltme**: +10'a kadar basım; +6'dan sonra görsel aura başlar, +10'da evrim
  kristali ile evrimleşir.
- **Ustalık**: Silah ustalığı kalıcı bonus verir; takım sinerjisi (slot kombinasyonu)
  küçük çarpanlar ekler.
- **Yetenekler (K)**: İki sekme, iki ayrı puan havuzu.
  *Aktif Yetenekler*: sınıf başına 7 yetenek (toplam 28), **her yetenek tek satırda**
  listelenir. Her seviye 1 yetenek puanı verir; ilk üç yetenek ücretsizdir. Yeteneği açmak
  katalogdaki bedeli, her derece 2 puan ister. Her derecede satırdaki açıklama ve hasar
  yüzdeleri birlikte değişir (ör. Dönen Kılıç %135 → %150 → … → %207); ayrıca "+%güç"
  gibi soyut bir satır gösterilmez. **5. derecede yetenek yeni bir ad ve mekanik alır**:
  Dönen Kılıç → Kasırga (ikinci tur), Ateş Topu → Cehennem Çekirdeği (patlama), Arkan
  Mızrağı → Yıldız Mızrağı (hattı deler), Meteor → Göktaşı Çağı (9 meteor) gibi 28 ayrı
  dönüşüm. Öğrenilen yetenek 9 yuvalı çubuğa kuşanılır, oyun içinde 1–9 tuşlarıyla kullanılır;
  yuvalar panelde ve HUD'da sürükle-bırak ile sıralanır.
  *Pasif Ağaç*: her seviye 4 puan. Düğümler bağlantılıdır ve bir düğüm açılmadan ardındaki
  açılamaz; dört kol (Savaş, Savunma, Çeviklik, Odak) küçük düğümlerden notable'lara,
  oradan keystone'a çıkar. Keystone'lar bedellidir (ör. Ölümüne: +%25 saldırı, +%4 can emme,
  -%10 can; Taş Yürek: +%10 hasar azaltma, +%15 can, -%8 saldırı hızı). Düğüm maliyeti
  türüne göre 3/5/6/12 puandır; her kol 10 düğümdür (41 düğüm), tüm ağaç 547 puan eder;
  seviye 60'ta 240 puan olduğu için
  oyuncu dallar arasında seçim yapmak zorundadır. Sıfırlama altınla tüm ağacı ve dereceleri temizler.
  Büyücünün savunma yeteneği kaldırıldı: yerine delici **Arkan Mızrağı** geldi
  (savunma savaşçının kimliğidir). Aktif yetenekler görsel efektlidir: meteor yağmuru,
  yıldırım zinciri, alev duvarı, arkana tekilliği, ok yağmuru, yer yarma, kutsal alan gibi
  28 ayrı efekt.

## 4b. Av alanları (keşif ekonomisi)

Haritalar büyütüldü (orman 7200×5200, harabeler 7400×5400, kül 7200×5200, donmuş
yarık 7000×5200) ve dış kuşak seyrek dekorla dolduruldu. Dört haritada toplam **37 av
alanı** vardır; her haritada 9–10 alan bulunur. Her alanın kendi yaratık grubu, kendi
slot boss'u ve kendi özel eşyası vardır.

**Yol ağı:** ana yollar omurgadır; her av alanı en yakın yol düğümüne L biçiminde bir
patikayla bağlanır ve kendisi yeni bir düğüm olur. Böylece yollar ağaç gibi dallanır,
hiçbir yol boşluğa gitmez: kavşakta yön tabelası (`Av Alanı ↓`), patikanın sonunda
tema renkli **yol işareti** (kemik / altın / rün), alanın kendisinde av çemberi ve isim
etiketi bulunur. Portallar ve harita sonundaki boss meydanı da yolun doğal ucudur. Taş düşüşü yaratık
seviyesine bağlıdır: ilk harita yalnızca T1, harabeler T2'ye, kül ovaları T3'e kadar
düşürür; T4 yalnızca 35. seviye ve üzeri yaratıklardan çıkar.

| Tür | Düşüş |
|---|---|
| Çöp alanı | Sıradan (çöp) eşya yağar; eskiciye satılır, altın az |
| Altın alanı | Altın çarpanı 2.7–3.1; eşya seyrek |
| Özel eşya alanı | Yalnızca o alana özel destansı eşya; sıradan ekipman düşmez |
| Karışık | Çöp + altın + nadir özel eşya |

Alan adı ilk girişte keşfedilir; düşüş tablosu gösterilmez, oyuncu avlanarak öğrenir.
Alan yaratıkları 6–11 sn içinde yenilenir, böylece oyuncu iksirleriyle uzak alanda kalıp
çantası dolunca kasabaya döner, çöpleri **Eskici Vasil**'e satar ve iksir stoklar.

- **Unvanlar**: 20 unvan, 4 katman (Yolcu / Usta / Efsane / Kadim). Oyuncu seçer;
  isim etiketinde yazı değil amblem olarak görünür.

## 5b. Bölge seferleri (uzun soluklu hedef)

Her haritanın kendi üç-dört adımlı macera zinciri vardır ve ilerleme kalıcıdır:

| Bölge | Sefer | Adımlar | Ödül |
|---|---|---|---|
| Orman | Kayıp Kervanın İzi | Kamp → Avcı günlüğü → Koru Lordu | Kervan İzcisi unvanı, eşya, kaynak |
| Harabeler | Mühürlü Mezar | Taş yazıt → Mezar → Lanetli Muhafız | Mühür Kırıcı unvanı |
| Kül Ovaları | Kül Kervanı | Kervan → Erimiş Örs → Kül Lordu | Kül Yolcusu unvanı |
| Donmuş Yarık | Sessiz Nokta | Buz Mağarası → Sessiz Nokta → Hükümdar | Kışın Sesi unvanı |
| Kadim Alan | Boş Taht | Dikilitaş → Taht → Dört lord → Arena | Mirasçı unvanı |

Seferler keşif noktalarını ve boss hedeflerini tek bir hikâye etrafında toplar;
sıradaki adım dünyada elmas işaretiyle, günlükte "Sefer" sekmesinde ve sol alttaki
takip kartında görünür. Amaç, oyuncunun her haritada "şimdi ne yapmalıyım" sorusunu
sormadan ilerlemesi ve bölge başına tamamlanabilir bir hedef biriktirmesidir.

## 6. Savaş hissi

- Kritik vuruşta 45 ms, normalde 12 ms hit-stop; kamera sarsıntısı ve hasar kızarması.
- Kombo: 5 sn içinde art arda vuruş, vuruş başına +%6 (en fazla 5 yığın).
- Seri (streak): 6 sn içinde ardışık öldürme, hasar ve altın çarpanı.
- Atılma (Shift): 0.26 sn sıyrılma, 2.4 sn bekleme, 640 px/sn.
- Erken oyun yumuşatması: 8. seviyeye kadar gelen hasar azalır, XP artar;
  yenilgiden sonra 2 dakika toparlanma.

## 7. Ekonomi

- Altın: öldürme, satış, sözleşme, günlük hedefler.
- İksir: 25 altın, 4.5 sn bekleme, canın %38'i + mana %28'i.
- Demir cevheri: 200 altın veya ganimet; + basımın ana maliyeti.
- Pazar: yapay oyuncu ilanları; oyuncu kendi eşyasını fiyatlayıp satabilir.
- Yenilgi: kasabada yeniden doğuş, canın %60'ı ve 2 dk toparlanma ile.
  Cezalar ölüm yerine göre ağırlaşır: altının %8'i (av alanında +%4, tehlike
  başına +%2, en çok %26), seviye içi XP'nin %4'ü (avda %8), 90 sn **sarsıntı**
  (verilen hasar -%12). Ölüm boss dövüşünü sıfırlar (boss tam cana döner,
  çağırdığı yardımcılar silinir) ve zindan koşusu sona erer. Cezalar yenilme
  ekranında madde madde listelenir.

## 7b. Demirci, taşlar ve yuvalar

- **Ergitme:** Demirci'de herhangi bir eşya eritilir; seviye, nadirlik, + basımı ve
  evrim durumuna göre **Ergitme Özü** (`materials.melt`) verir. Eşya yok olur,
  üzerindeki taşlar keseye döner.
- **Taş yuvaları:** yuva sayısı nadirliğe bağlıdır — sıradan/sıradışı 1, nadir/
  destansı 2, efsanevi 3. Yuvalar eşyayla birlikte doğar, taş sökme ücretsizdir.
- **Taşlar:** Kor (saldırı), Kan (kritik), Fırtına (saldırı hızı), Yaşam (can),
  Kalkan (zırh), Ruh (can emme). Her taşın T1-T4 kademesi var; T4 en güçlü.
  Taş bonusu düz toplanır, + basım/evrim çarpanından etkilenmez.
- **Düşüş:** normal yaratıkta ~%5, nadir avda ~%34, bossda her zaman. T3 %1'in
  altında, T4 binde birkaç düzeyinde düşer; yüksek kademe bölgelerde biraz artar.
- **Birleştirme:** 3 aynı taş + 2 Ergitme Özü → bir üst kademe. Böylece T1
  biriktirerek T4'e ulaşılabilir (27 T1), düşüş şansı düşük tutulur.

## 8. Kontroller

WASD/oklar hareket · Shift atılma · tıkla / Tab / Space hedef · 1–9 kuşanılan yetenek ·
R iksir · E etkileşim · T yol taşı · C sözleşme · J günlük · I envanter ·
M dünya haritası · P pazar · G grup · L klan · F demirci · K yetenekler · V stat · Z zindan · H GM · F3 debug.

## 9. Kayıt

`pixelrealm.save.v1` anahtarı, `{ version: 1, savedAt, player }`. Hesap başına ayrı
anahtar (`saveKeyFor`). Otomatik kayıt 10 saniyede bir ve sayfa kapanırken.
`player.progress` keşif, günlükler, unvan, zindan ve dünya saati durumunu taşır;
şema değişiklikleri göç gerektirir.

## 9b. Toplama ve geri dönüş katmanı

- **Kodeks** (`systems/codex.js`): görülen her yaratık türü ve ele geçen her eşya tabanı
  `progress.codex` altında saklanır. 5 eşikte altın, ikisinde unvan verilir. Panel:
  Menü → Koleksiyon.
- **Haftalık hedefler** (`systems/weekly.js`): ISO haftası tohumdan 3 hedef seçer
  (av, boss, zindan, ganimet, demirci). İlerleme `progress.weekly.counts` içinde;
  ödül hafta başına bir kez. Herkes aynı haftayı oynar (sunucusuz deterministik).
- **İlk oyun rehberi** (`systems/guide.js`): 6 adım, tek hedef, HUD kartı. 15. seviye
  veya 40 öldürmeden sonra kendiliğinden gizlenir.
- **Ganimet filtresi** (`systems/loot-filter.js`): eşik altı eşya toplanmadan altına döner;
  çantada “Değersizleri sat” tek tuşu.

## 9c. Takımlar, karşılaştırma ve denge aracı

- **Takım bonusları** (`systems/sets.js`): aynı `armorType + tier` beş parçası 2/4/5
  eşiklerinde zırh, can, hasar ve aile imzası verir (diken / kritik+hız / şifa+mana).
- **Eşya önizlemesi** (`systems/preview.js`): tooltip, gerçek `recalcStats` ile kopya
  oyuncu hesaplayıp DPS ve etkin can farkını gösterir.
- **Denge simülasyonu** (`dev/sim.mjs`): seviye bandı başına DPS, TTK, XP/saat, altın/saat,
  seviye başına öldürme ve eşya değeri eğrisi; eşikler sağlanmazsa çıkış kodu 1.
  `dev/verify-systems.mjs` takım/kodeks/haftalık/önizleme için birim kontrolü yapar.

## 9d. Zindan ve boss çeşitliliği

- Kript katları her koşuda tohumla yeniden kurulur (yaratık bileşimi ve sayısı değişir).
- Koşuya bir modifikatör eklenir: Karanlık, Veba, Sürü, Açgözlülük, Kırılgan Taş;
  her biri tehlike ve ödül çarpanı taşır.
- Boss'lar %66 ve %33 canda bir kez ilan edilen imza hareketi kullanır
  (çağırma, halka hasarı, lav havuzu, yavaşlatma, yenilenme, öfke).

## 9e. Erişilebilirlik, ses ve kayıt

- Ayarlar (`pixelrealm.settings`, cihaz bazlı): hareket azaltma, nadirlik desenleri,
  ekran sarsıntısı, ışık huzmeleri, yazı ölçeği, ganimet filtresi.
- Ortam müziği prosedürel: biyom başına kök/akor, savaşta tempo artışı; ses düzeyi ayarlanır.
- Kayıt: JSON dışa/içe aktarma, üç kademeli yedek (`::backup1` son iyi,
  `::backup2` en az bir saat önceki, `::backup3` ondan önceki saatlik), sürüm
  kontrolü (daha yeni sürüm reddedilir, eski sürüm hydrate ile normalleşir).

## 10. Bilinen sınırlar / sonraki adımlar

- Çok oyunculu değil; sohbet, pazar ve grup yerel yapay zekâ ile taklit ediliyor.
- Denge sayıları simülasyonla izleniyor ama otomatik ayarlanmıyor; Sv40 civarında
  altın/saat eğrisi hafif düşüyor (`dev/sim.mjs` uyarısı).
- 60 seviye karakter seviyesi üst sınırıdır; sonrası XP 2.000'lik dilimlerle
  Miras puanına dönüşür. Yeni içerik Miras dalları ve eşya kademeleriyle gelir.
- Dokunmatik kontroller uygulandı; gerçek cihazda çoklu dokunuş ve performans denenmedi.

## 9f. Dünya bossu (zamanlanmış etkinlik)

- Gerçek saatle her saatin `:00` ve `:30`'unda 15 dakikalık pencere açılır;
  doğuştan **10 dakika önce** üstteki kırmızı-altın bant, sohbet ve toast ile
  büyük duyuru gelir; 5. ve 1. dakikada hatırlatılır. GM panelinden elle
  çağırma da var.
- Dünya bossunun kendi haritası vardır: **Kıyamet Arenası** (`bossarena`).
  Kasaba güneydoğusundaki Kıyamet Kapısı'ndan girilir; kuzeyde taht, ortada
  kurban çukuru, güneyde güvenli kamp bulunur.
- Kıyamet Bekçisi Karnak 600.000 canlı, Sv 60 devasa bir titandır: kalın
  bacaklar, dikenli omuzluklar, iki eklemli kollar, sarkan zincirler, boynuzlu
  miğfer ve göğüs çekirdeği. Ağır yürür; her adımda yer titrer, toz kalkar ve
  zemin çatlar.
- Tekrarlayan dört skill döngüsü vardır (alan sarsıntısı, göktaşı yağmuru,
  ışın, milis çağırma). Telegraf halkaları, meteor kuyrukları, ışın koridorları
  ve çağırma sütunları ayrı efekt katmanlarıyla çizilir.
- Büyük skill'ler 1,1–1,5 sn **cast bar** gösterir; sersemletmeyle kesilirse
  boss 4 sn boyunca %50 fazla hasar alır. Kara Milisler kesilemez (kırmızı bar).
- Can %25'in altına inince çıldırır: %50 hasar direnci kazanır, döngü neredeyse
  iki kat hızlanır, panel ve dünya aurası kırmızıya döner, omuzlarında alevler
  yükselir.
- Sol panelde canlı hasar tablosu: boss canı, kalan süre ve hasar veren herkesin
  sıralaması 0,3 sn'de bir tazelenir; oyuncunun satırı vurgulanır.
- Arenada ölüm cezası yoktur; oyuncu 5 saniye sonra güneydeki güvenli kampta
  doğar. Kamp boss hasarına kapalıdır ve yenilenmeyi hızlandırır.
- Ödüller hasar sırasına göre kademelidir (katılım, ilk 20/10/5/3/1); süre
  dolarsa altın/malzeme yarıya iner, eşya ve unvan verilmez.

## 9g. Kıyamet Sonrası revizyon katmanı

Otuz maddelik paket üç eksende oynanışı derinleştirir. **Savaş:** mükemmel
kaçınma iadesi, %8 infaz ve taşma sıçraması, %30 can altında Son Kale, kombo
bitirici şifası, 10/25/50/100 seri ödülleri, av sonrası atılma iadesi ve
telegraph geri sayımı. **İlerleme/ekonomi:** kasabada biriken dinlenme havuzu
(av XP'si +%25), günlük giriş serisi, kodeks hasarı, ustalık kilometre taşları,
otomatik iksir, günlük dünya bossu ilk avı, seviyeye ölçekli boss altını.
**Dünya/arayüz:** biyom havası, gece eliti, ölüm özeti, çanta güç sıralaması,
etkinlik dışında mühürlü Kıyamet Kapısı, boss panelinde DPS/ödül/son vuruş ve
HUD durum çipi.

Performans tarafında yaratık ve bot AI'ı 900 px dışında 1/7 hızında çalışır;
FX bütçesi 160 (düşük modda 70), uçan yazı bütçesi 40'tır. Zemin efektleri
sahne kimliği taşıdığı için boss skill'leri kasabaya hasar sızdırmaz.
Ayrıntılı liste ve doğrulama: `docs/REVAMP.md`, `dev/verify-revamp.mjs`.
