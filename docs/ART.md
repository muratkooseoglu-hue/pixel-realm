# Pixel Realm — Sanat Yönü

## Amaç

Karanlık ama sıcak bir piksel-fantezi dünyası: gece mavisi zeminler, kor ve
kehribar vurgular. Ekran küçük, okunabilirlik her şeyden önce gelir.

## Ölçek ve piksel keskinliği

- `VIEW_ZOOM = 1.75` (`js/config.js`): tüm dünya aynı oranda büyür, kamera
  görünür alanı `innerWidth / zoom` olarak hesaplar.
- Çizim `setTransform(dpr * zoom, …)` ile yapılır ve
  `ctx.imageSmoothingEnabled = false` açıktır; 64 px karo ekranda 6 kaynak piksel
  genişliğinde kalır, bulanıklaşma olmaz.
- Nesne boyutlarını büyütmek yerine zoom'u değiştir: tek bir sayı tüm sahneyi
  tutarlı biçimde ölçekler.

## Palet

| Rol | Renk |
|---|---|
| Gece zemini | `#0b1218` – `#1a2b21` |
| Kasaba taşı | `#283631`, detay `#33443c` |
| Orman | `#1a2b21`, detay `#22382a` |
| Harabeler | `#241f2e`, detay `#2e2839` |
| Kül | `#2b211c`, detay `#3a2b22` |
| Donmuş yarık | `#1b2733`, detay `#243545` |
| Oyuncu vurgusu | `#7dd3fc` |
| Kritik / altın | `#fde047`, `#fbbf24` |
| Tehlike | `#f87171`, `#ef4444` |
| İyileştirme | `#5eead4`, `#86efac` |

Nadirlik renkleri `RARITIES` içinde tanımlıdır: gri, yeşil, mavi, mor, turuncu.
Nadirlik rengi eşya adına önek olarak yazılmaz; kutu kenarı, parlama ve etiketle
gösterilir.

## Harita dili: doğu fantezisi

Haritalar doğu fantezisi mimarisinden beslenir: kıvrık saçak, kiremit çatı, taş
fener, bambu ve kiraz ağacı. Bu bir **üslup** tercihidir; başka bir oyunun harita
düzeni, bölge adı ya da simgeleri kopyalanmaz. Bütün siluetler `js/world/render.js`
içinde sıfırdan çizilir ve bizim bölge adlarımızla birlikte kullanılır:

- `blossomTree`, `bamboo`: orman ve kasaba çevresinde seyrek; yoğunluk patikaları
  kapatmayacak kadar düşük tutulur.
- `stoneLantern`, `banner`: yol kenarı ve meydan süsü; fener gece sıcak ışık verir.
- `gatehouse`, `pagoda`: yerleşim ve tapınak girişleri; çatı tek mahya çizgisi,
  kalkık saçak ucu ve kiremit aralıklarıyla çizilir.
- Kasaba zemini gece mavisi taştan yosunlu taşa çekildi (`#283631`); ormanda
  polen yerine kiraz taç yaprakları uçuşur.
- Kiremit/saçak dili dekoratif kalır: çarpışma kutuları eski yerleşimi korur,
  böylece harita akışı ve av alanları değişmez.

## Figür iskeleti

Oyuncu, NPC ve botlar `js/world/figure-art.js` içindeki tek bir iskeletten çizilir.
Bu modül "çöp adam" görünümünü bitirir; her figür aynı ışık yönünü ve ölçeği paylaşır:

- `tone` / `mix` / `rgba`: bütün renkler tek bir taban tondan türetilir. Kumaş,
  deri ve metal aynı ışığı aldığı için palet dışına çıkılmaz.
- `limb`: omuz→dirsek→el, kalça→diz→ayak bileği zinciri konik ve iki ucu yuvarlak
  çizilir; eksene dik gradyan silindir hissi verir, uçlar daralır.
- `drawHuman`: gövde (omuzdan kalçaya daralan kumaş, kıvrım çizgileri, yaka),
  boyun, kafa (çene hattı, elmacık, kulak, burun gölgesi, tek/çift göz, kaş, ağız),
  saç (kısa, uzun, topuz, sivri) ve bot (konç, taban, burun ışığı).
- Kancalar: `behind` (pelerin), `body` (zırh plakası, önlük, kemer), `over`
  (omuzluk, miğfer, kalkan, alet). Geri dönen `rig` çapaları (`head`, `hand`,
  `offHand`, `chest`, `hip`, `feet`) sayesinde aksesuar konumu ölçüye bağlı kalmaz.
- Ön kol gövdeden **sonra** çizilir; böylece el silahı tutar ve zırhın üstünde kalır.
- Miğfer yalnızca ekipman slotunda eşya varsa çizilir; boş slotta saç ve yüz görünür.
  Böylece kask kuşanmak görünür bir değişiklik yaratır.
- NPC rollerinde insan figürü yalnızca gerçekten insan olan satıcılar için kullanılır;
  `rest` kamp ateşi, `bless` rünlü dikilitaş olarak çizilmeye devam eder.

## Ekipman görselleri

`js/world/gear-render.js` silah, kask ve zırhı kademeli çizer (tier 0-4).
Yükseltme seviyesi görseli doğrudan etkiler:

- +1…+5: malzeme parlaklığı ve kenar çizgisi belirginleşir.
- +6'dan itibaren aura başlar; her kademede renk ve parçacık yoğunluğu artar.
- +10 / evrim: altın kenar, ek hale ve `✦` işareti.

Silah ve zırh tier'ı sınıfın zırh tipine ve eşya seviyesine bağlıdır; rastgele
renk kullanılmaz, palet dışına çıkılmaz.

## İsim etiketleri

- Oyuncu etiketi tek satır: isim + `Sv N`. Kaskı veya yüzü kapatmaz.
- Unvan yazı olarak eklenmez; katmana göre amblem çizilir:
  elmas (Yolcu) → defne (Usta) → kanat (Efsane) → taç (Kadim).
- Yaratık, NPC ve bot etiketleri 8.5 px, ikincil satırlar 6.5 px; hasar sayıları
  12 px (kritik 9 px büyütme yerine renk ve sarsıntıyla ayrışır).

## Efekt dili

- **Hit-stop** darbenin ağırlığını verir: kritik 45 ms, normal 12 ms.
- **Kızarma** (`hurtFlash`) ekran kenarından içe doğru, 0.4 sn'de söner.
- **Toz**: koşuda 0.26 sn'de bir, atılmada 0.035 sn'de bir; zemin rengine göre
  (`groundDustColor`) tonlanır.
- **Nova / sparks / heal**: seviye atlama ve boss ölümünde kısa, doygun patlamalar.
- **Gece**: ışık havuzları, oyuncu feneri ve ateş böcekleri; `nightFactor` dünya
  saatinden türetilir, sahne başına ayrı ışık listesi yoktur.
- Elit yaratıklar altın hale ile ayrılır; boss saldırı öncesi windup halkası gösterir.
- **Savurma izi** (`slash`): geniş soluk yol, parlak orta yay ve beyaz çekirdek;
  ağırlık silah türünden (balta > kılıç), yön ardışık vuruşta değişir.
- **Halka** (`ring`): yeteneklerin zemine oturan çift katmanlı halkası; kalkan,
  kutsal alan ve kaçınma geri bildirimi aynı dili kullanır.
- **Temas patlaması** (`impact`): kritik ve infazda beyaz çekirdek + sekiz ışın;
  normal vuruş kıvılcımından rengi ve çift halkasıyla ayrışır.
- Temel vuruşta mermi/ok izi silaha bağlıdır: yay ve arbalet ok atar, asa ve küre
  mermi gönderir, topuz ve relik temas patlaması bırakır.
- **Sıcak yol kuralı:** `drawPlayer` / `drawMonster` kare yolunda yeni gradyan
  kurulmaz. Gradyanlar yalnız pişirme anında çalışan `detail` geri çağrılarında
  yaşar; karede kalan iş `drawImage` + `translate/rotate`. `dev/verify-visual-budget.mjs`
  bunu kilitler.

## Arayüz

- Koyu cam paneller, 1 px yarı saydam kenar, 6-10 px köşe yarıçapı.
- Başlıklar küçük ve harf aralıklı; sayılar tabular hizalı.
- Durum renkleri: iyi `#4ade80`, uyarı `#fbbf24`, kötü `#f87171`, efsanevi `#fb923c`.
- Simgeler SVG (`js/ui/icons.js`); emoji yalnızca sınıf/yetenek ikonlarında yedek.

## Malzeme ve gölge dili

Görsel derinlik programı (ROADMAP 10) ekipmanı ve figürleri tek bir ışık
mantığına bağladı:

- **Temas gölgesi**: `render.js` içinde 64 px'lik radyal leke bir kez üretilip
  `drawImage` ile ölçeklenir. Ağaç, kaya, yaratık, NPC ve bot gölgeleri aynı
  yumuşak kenarı paylaşır; her karede gradyan kurulmaz.
- **Oyuncu temas gölgesi**: oyuncunun ayağındaki elips gölge ayrı bir 44×17
  sprite olarak pişer (`world/shadow-fx.js`); karede tek `drawImage`. Pişirme
  bütçesi doluysa veya "Basit modeller" açıksa aynı iki renk durağı anlık
  çizilir, gölge kaybolmaz.
- **Malzeme paleti** (`gear-render.js`): `MATERIAL.steel/wood/leather/wrap` ve
  `metalOf(tier)` (çelik → parlak çelik → altın) tüm silah ve kasklarda tek
  kaynaktır. `weaponGrip()` kabzayı ahşap gövde, üst ışık ve kademeyle artan
  sargı çizgileriyle çizer.
- **Açık yüzlü kask**: ağır kask kafatasında biter (yükseklik 7.6), göz bandı
  kaş hizasında, burun koruması kısa ve alın taşı kubbeye gömülüdür. Gözler ve
  ağız her kademede görünür kalır.
- **Cübbe**: `drawHuman` `skirt` / `skirtTrim` seçeneği belden aşağı salınan
  kumaş üretir (kıvrım çizgileri, etek ucu şeridi). Büyücü, şifacı ve yaşlı NPC
  kullanır; zırh kuşanınca etek sınıf rengini korur.
- **Sadak**: okçu oyuncu ve botun sırtında çapraz deri kılıf, üç ok ve tüy;
  yay teli rengi sınıf vurgusundan gelir.
- **Omuzluk**: T3'ten itibaren üç perçin ve iç kenar elipsi; T6+ altın diken.
- **Portre** (`ui/portrait.js`): yüzde sol üst ışığı, çene altı ve boyun gölgesi;
  portre düz bir leke değil, hacimli bir kafa gibi okunur.
- **Eşya kartı**: T7 kartı altın iç ışık ve çerçeve alır; ikon zeminden
  `text-shadow` ile ayrışır.

## Varlıklar ve lisans

- Kenney (CC0) piksel setleri `assets/` altında; kaynak listesi `CREDITS.md`.
- Yeni varlık eklerken: CC0/CC-BY tercih et, boyutu mevcut karo ızgarasına uydur,
  lisansı `CREDITS.md`'ye yaz. Fontlar için Türkçe glif desteği şart (ı, ş, ğ, İ).
