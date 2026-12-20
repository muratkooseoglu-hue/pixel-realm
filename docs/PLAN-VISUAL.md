# Pixel Realm — Modelleme, Silah Efektleri ve Savaş Hissiyatı Planı

Bu plan, oyunun **görsel modellerini** (oyuncu, yaratık, ekipman), **silah
efektlerini** ve **savaş hissiyatını** adım adım geliştirir. Her adım tek başına
sevk edilebilir, tek başına ölçülebilir ve tek başına geri alınabilir.

İki değişmez kural vardır:

1. **FPS düşmeyecek.** Hiçbir adım kare bütçesini aşmadan bitmez; aşarsa o adım
   geri alınır (aşağıdaki "Bütçe ve geri alma" bölümü).
2. **1080p kovalamak yok.** Piksel keskinliği korunur (`imageSmoothingEnabled =
   false`); modeller sabit **1× mantıksal çözünürlükte** bir kez pişirilir, ekranda
   `zoom`/`dpr` ile ölçeklenir. Amaç çözünürlük değil, **siluet ve kütle**.

Kapsam dışı: pazar/takas/çanta gibi sistem işleri, yeni harita, yeni oynanış
mekaniği, ses tasarımı, arayüz yeniden düzeni, kayıt şeması.

---

## 1. Bugünkü taban (ölçülmüş)

| Ölçüm | Değer | Kaynak |
|---|---|---|
| Çizim bütçesi | 10 ms | `js/systems/perf.js` (`RENDER_BUDGET_MS`) |
| Çizim p95 (1024 px karo önbelleğiyle) | **8,9 ms** | R48 tarayıcı ölçümü (`docs/AUDIT.md`) |
| Güncelleme bütçesi | 6 ms | `js/systems/perf.js` |
| Kare bütçesi | 16,7 ms (60 Hz) | `js/systems/perf.js` |
| Güncelleme maliyeti (120 yaratık + 200 zemin + 200 efekt) | **0,21–0,24 ms** | `dev/bench.mjs` |
| `dpr` | en çok 2 | `js/game.js:239` |
| Dünya ölçeği | `VIEW_ZOOM = 1,75` | `js/config.js` |
| Piksel keskinliği | `imageSmoothingEnabled = false` | `js/world/render.js:3764` |

### 1b. M1 ölçümü (bu tur, `viewBench`)

`?debug=1&scene=forest`, 1 oyuncu, kamera **246×457 px** (küçük pencere),
yaratıklar görünen alana elle yerleştirildi. Koşum: 60 ısınma + 240 ölçüm,
eşzamanlı `renderScene`; medyan p50/p95:

| Görünürde yaratık | p50 | p95 | max |
|---|---|---|---|
| 0 | 1,8 ms | 4,7 ms | 21,3 ms |
| 10 | 2,7 ms | 7,8 ms | 22,7 ms |
| 20 | 3,1 ms | 8,2 ms | 15,0 ms |
| 30 | 3,9–4,1 ms | **10,4–11,6 ms** | 20,5–23,6 ms |

Sonuç: **30 yaratıkta taban zaten bütçenin üstünde** (p95 10,4–11,6 > 10 ms); 20
yaratıkta sınırda (8,2 ms). Yani "1,1 ms boşluk" (R48) yalnız boş sahne için
doğrudur; av sahnesinde boşluk **yok**. Yaratık başına p95 maliyeti ≈ **+0,23 ms**.
Bu yüzden plan sırası değişti: ilk görsel adım **yaratık çizimini pişirmek**
(adım 2) ve kabulü **30 yaratıkta p95 ≤ 10 ms**'e indirmek. Bundan sonra eklenen
her görsel katman, bu geri kazanılan boşluktan harcar.

Ölçüm sınırı: sekme arka planda (`document.hidden`) idi; `viewBench` eşzamanlı
olduğu için sonuç geçerli, ama gerçek görünür pencerede bir kez daha doğrulanmalı.
`max` sütunu soğuk kare/GC payıdır; bütçe kararı **p95** ile verilir.

Bugünkü çizim **her karede yeniden kuruluyor**: `drawPlayer`
(`js/world/render.js:2690`) ve `drawMonster` (`:2383`) → `monster-art.js`
`drawMonsterBody` (`:372`) her karede yol, gradyan ve gölge üretiyor. Buna karşılık
projede **pişirme (bake) deseni zaten var ve doğrulanmış**:

- `getShadowSprite()` (`render.js:385`): 64 px radyal leke **bir kez** üretilir,
  her yerde `drawImage` ile ölçeklenir (ROADMAP 10 / `ART.md` "Temas gölgesi").
- `paintChunk()` / `getGroundChunk()` (`render.js:255`): zemin parçaları bir kez
  boyanır, LRU ile önbelleklenir (R48).

Plan bu iki deseni model ve efekt katmanına taşır.

---

## 2. Mimari: "pişir, sonra çiz"

Yeni modül: **`js/world/model-bake.js`**

- `bakeSprite(key, w, h, draw)` → `canvas` (1× mantıksal çözünürlük; `dpr` ile
  çarpılmaz, süper örnekleme yok).
- `getModelSprite(key, w, h, draw)` → önbellekte varsa **doğrudan** döner;
  yoksa pişirir, LRU'ya ekler.
- Sayaçlar: `hits`, `misses`, `bakes`, `evictions`, `bakeMs` (yalnızca
  `?debug=1` açıkken okunur; kapalıyken sayaç maliyeti yok).
- **Kare bütçesi koruması:** bir karede en çok `BAKE_PER_FRAME = 2` yeni sprite
  pişirilir. Sıra dışı kalan istek o kare **doğrudan (eski usul) çizilir**; böylece
  ilk karşılaşmada kare atlaması olmaz. Sonraki karede pişirilir.
- LRU tavanları: insan **96**, yaratık **64**, efekt **48** anahtar. Bellek üst
  sınırı: insan 64×80×4 B ≈ 20 KB → 96 anahtar ≈ **2 MB**; yaratık 64×64×4 B ≈
  16 KB → 64 anahtar ≈ **1 MB**; efekt 64×64 ≈ 3 MB toplam tavan.
- Anahtar (kısa, JSON'suz): `sinif|cins|sac|kilik|zırh:nadirlik+kademe+basım+efsun+taş|silah:tür+kademe|poz|kare|yön`.
  Eşya değişince (`equipItem`, evrim, efsun, taş) o figürün anahtarları düşer;
  kayıt biçimine hiçbir şey eklenmez.

**Poz seti (sürekli sinüs yerine sabit kareler):**

| Durum | Kare | Not |
|---|---|---|
| Duruyor | 2 | 2. kare nefes (göğüs 1 px), 1,6 sn'de bir |
| Yürüyor | 4 | adım döngüsü, kare süresi hıza bağlı |
| Koşuyor | 4 | daha geniş adım, gövde öne 1 px |
| Vuruş | 3 | hazırlık → darbe → toparlanma |
| Atılma | 1 | gövde öne eğik |
| Hasar | 1 | geriye savrulma |
| Büyü | 2 | kanal + bırakma |

Kare seçimi `Math.floor(zaman / kareSüresi) % kareSayısı` ile yapılır; kare
geçişinde **yeniden pişirme yok** (hepsi bir kez pişer, sırayla çizilir).

**LOD ve mesafe:** bugünkü yaratık LOD'u korunur; 900 px dışındaki yaratıklar
1/7 hızda simüle edilir (R59) ve **kare hızı düşük** çizilir (100 ms'de bir kare
değişir). Ekran dışı figür pişirilmez.

---

## 3. Bütçe ve geri alma

Her adım şu kapıdan geçmeden bitmiş sayılmaz:

1. `node --check` (değişen her dosya) + tüm `dev/verify-*.mjs` **0 hata**.
2. `node dev/sim.mjs` → `SIM_OK`; `node dev/bench.mjs` → güncelleme maliyeti
   **artmadı** (bugün 0,21–0,24 ms).
3. Tarayıcıda `?debug=1` sabit sahne: 1 oyuncu + 30 yaratık görünürken
   `render` p95 **≤ 10 ms**. Adım 2'ye kadar bu bütçe **tutulmuyor** (taban
   10,4–11,6 ms); adım 2'nin kabulü bunu 10 ms altına indirmektir. Sonraki her
   adım ayrıca **≤ taban + 0,15 ms** kuralına uyar (adım 2 sonrası taban). Değer
   `docs/AUDIT.md` tur notuna tablo olarak yazılır.
4. Adım bütçeyi aşarsa **o adım geri alınır**; alternatif (LOD, tavan düşürme,
   "basit modeller" yedeği) denenir ve yine ölçülür. Ölçümsüz hiçbir görsel adım
   "bitti" sayılmaz.

Ek kurallar:

- Sıcak yolda **yeni `createLinearGradient` / `createRadialGradient` yok**;
  gradyanlar pişirme sırasında bir kez kurulur.
- Sıcak yolda **dizi/nesne ayırma yok**: iz ve efektler **havuzdan** gelir
  (`MODEL_POOL`), kare başına `filter`/`map` ile yeni dizi üretilmez.
- Tavanlar: iz **24**, temas efekti **16**, hasar sayısı mevcut bütçesi (R59)
  değişmez; aşılırsa en eski düşer.
- "Hareketi azalt" açıkken: nefes karesi, sarsıntı, kamera vurgusu ve hit-stop
  kapanır (R30/R71 kararı korunur).
- Hata ayıklama sayaçları yalnızca `?debug=1` açıkken ölçülür.

---

## 4. Adımlar

Toplam 10 adım; her biri ayrı tur, ayrı kapı ve ayrı `docs/REVISIONS.md` satırı.
Süre tahmini toplam ~7–9 saat; bir adım 30–60 dakika.

### A. Modelleme

| # | Adım | Dosya | Kapı |
|---|------|-------|------|
| 1 | Pişirme çekirdeği + görünüm ölçümü (görsel değişiklik yok) | `world/model-bake.js`, `ui/debug-ui.js`, `dev/verify-model-bake.mjs` | LRU/anahtar/bütçe matematiği + ölçüm tablosu |
| 2 | Yaratık pişirme + siluetler: sabit kareler, boss parçaları ayrık (30 yaratık p95 ≤ 10 ms) | `world/monster-art.js`, `world/render.js` | `dev/verify-monster-model.mjs` |
| 3 | İnsan iskeleti: siluet, sabit poz kareleri, temas gölgesi | `world/figure-art.js`, `world/render.js` | `dev/verify-human-model.mjs` |
| 4 | Katmanlı ekipman: zırh/kask/silah/omuzluk pişmiş modelde | `world/render.js`, `world/gear-render.js` | `dev/verify-human-gear-model.mjs` |
| 5 | LOD, kare hızı düşürme ve "basit modeller" yedeği | `world/render.js`, `ui/settings-ui.js` | `dev/verify-model-lod.mjs` |

### B. Silah efektleri

| # | Adım | Dosya | Kapı |
|---|------|-------|------|
| 6 | Savurma yayı: 8 karelik pişmiş yay, havuzlanmış iz (24 tavan) | `world/model-bake.js`, `world/render.js` | `dev/verify-slash-fx.mjs` |
| 7 | Temas kareleri: 2 kare darbe, kritik varyantı, kıvılcım havuzu | `world/render.js` | `dev/verify-impact-fx.mjs` |
| 8 | Mermi/ok yolları: ok, mermi ve küre izleri silah türüne bağlı | `world/render.js` | `dev/verify-projectile-fx.mjs` |

### C. Savaş hissiyatı

| # | Adım | Dosya | Kapı |
|---|------|-------|------|
| 9 | Hazırlık karesi, yönlü geri savurma, darbe donması (hit-stop) | `world/monster-art.js`, `systems/feel.js`, `game.js` | `dev/verify-impact-feel.mjs` |
| 10 | Optimizasyon turu: gradyan/ayırma denetimi, tavan ayarı, son ölçüm | `world/render.js`, `docs/ART.md` | `dev/verify-visual-budget.mjs` |

### Adım ayrıntıları

**1 — Pişirme çekirdeği.** `model-bake.js` (yeni), LRU + anahtar üretimi +
`BAKE_PER_FRAME` bütçesi + sayaçlar. `debug-ui.js` panelinde **Model** satırı
(isabet/ıska, pişirme ms, önbellek). `viewBench()` (`world/render.js`, yalnızca
debug): sabit sahneyi N kare çizip `render` p50/p95/max döner. Görsel çıktı
**değişmez** (eski çizim yolu aynen çalışır); amaç tabanı sayıyla sabitlemek.
**Sonuç:** taban ölçüldü (yukarıdaki 1b tablosu) ve plan sırası buna göre
değişti (yaratık önce).

**2 — Yaratık pişirme + siluetler.** Arketip başına gövde planı: kurt alçak/dört
ayak, golem bloklu/kütle, sinsi ince/uzun kol, büyücü kapüşonlu/asa. Sabit kareler:
duruyor 2, hazırlık 2, darbe 1, hasar 1. Vuruş flaşı ayrı anahtar (beyaz varyant)
veya `source-atop` önbelleği; boss parçaları (taç, kanat, faz halkası) **anlık**
çizilir çünkü ekranda en çok 6 boss olur. **Kabul: 30 yaratıkta p95 ≤ 10 ms**
(ölçülen taban 10,4–11,6 ms); bütçe tutmazsa kare hızı/LOD bütçesi düşürülür.
**Sonuç (R81):** duruyor 2 / hazırlık 2 / hasar 1 kare pişti, boss anlık kaldı;
30 yaratıkta p95 **5,2–5,4 ms** (p50 2,2–2,3). Yeni taban budur; adım 3–9 için
boşluk ≈ 4,6 ms. Ayrıntı: `docs/AUDIT.md` "Tur notu — Yaratık pişirme + poz
kareleri (R81)".

**3 — İnsan iskeleti.** `figure-art.js` içine `HUMAN_POSES` (yukarıdaki tablo) ve
`drawHumanPose(pose, frame, options)`. Siluet kuralları: savaşçı geniş omuz + kısa
boyun, büyücü uzun cübbe + dar omuz, okçu kapüşon + sadak, şifacı uzun etek +
çanta. Uzuv zinciri (`limb`) korunur; ayaklar yere **temas eder** (yüzme hissi
bitirilir), gölge pişmiş modelin içine gömülür. Nefes, kare içinde 1 px dikey
kaydırma ile verilir (yeniden pişirme yok).
**Sonuç (R82):** siluet kuralları zaten `drawHuman` içindeydi (build + cübbe +
saç/kapüşon), o yüzden yeni bir poz dili uydurulmadı. İskelet `humanRig()`te tek
kaynağa indi; pişirme **7 karelik savurma ızgarası** ile çalışıyor (`humanPose`),
nefes tek `translate`. Ölçüm (aynı sahne, 1 oyuncu + 9 bot): p95 **10,0–10,9 →
4,8–6,4 ms**, p50 **4,5–4,7 → 2,3–2,4**. Piksel paritesi: pişmiş yol ile anlık yol
**344.800 pikselde 0 fark**. Ayrıntı: `docs/AUDIT.md` "Tur notu — İnsan iskeleti +
pişmiş figür (R82)".

**4 — Katmanlı ekipman.** Zırh plakası, omuzluk, kask, pelerin, silah ve kalkan
pişmiş sprite'a girer; anahtar eşya imzasını taşır. Eşya kuşanınca/değişince yalnız
o figürün anahtarları düşer. Kademe/efsun/taş görsel dili (`ART.md`: +6 aura, +10
altın kenar) korunur. Kapı: "zırh kuşanınca siluet ve renk görünür değişir, kayıt
değişmez".
**Sonuç (R83):** omuzluk, kolye, yüzük, sınıf başlığı ve miğfer pişti; kutu
**36×70** oldu (şapka −61, hale −63 px). **Pelerin canlı kaldı**: zamana göre
dalgalandığı için anahtara girseydi ya donuk ya da her karede yeni anahtar
olurdu — adım 5'in (LOD/kare hızı) konusu. **Silah canlı kaldı** (savurma fazı),
adım 6'nın konusu. Ölçüm (10 insan): p95 **6,7–8,6 → 2,9–3,0 ms**, p50 4,6 →
**2,1**. Piksel sondası: 9 insan karesi + kasklı varyantta kırpma yok. Anlık
yolla fark yalnız 1× sprite'ın 1,75× ölçeklenmesinden: 946 piksel, ortalama kanal
farkı 0,11/765. Ayrıntı: `docs/AUDIT.md` "Tur notu — Katmanlı ekipman pişirmesi
(R83)".

**5 — LOD ve yedek.** 900 px dışı yaratık 1/7 simülasyon (R59) + 100 ms kare
hızı. Ayarlara **"Basit modeller"** (kapalı varsayılan): açıkken pişirme kapalı,
eski anlık çizim yolu çalışır (zayıf cihaz yedeği). Kapı: iki modda da oyun
çalışır, kayıt değişmez.
**Sonuç (R84):** "Basit modeller" eklendi (varsayılan kapalı; açıkken
`humanSprite`/`monsterSprite` hiç pişirmez, `bakes: 0` doğrulandı). LOD,
figür görüş yarıçapının **%95**'ini geçince pelerin/silah canlı katmanını atlar;
ilk denenen 0,78 eşiği görünür figürlerin silahını kestiği için geri alındı.
NPC'ler de pişti (tezgâh prop'ları için `boxPad`, kutu **50×70**). Ölçüm
(kasaba, 4 figür): p95 **2,3–2,6 → 1,0–1,4 ms**; "Basit modeller" açıkken
p95 2,0–2,1 ve 0 pişirme. Orman (10 insan): p95 2,4–2,5. Ayrıntı:
`docs/AUDIT.md` "Tur notu — LOD, 'Basit modeller' ve NPC pişirmesi (R84)".

**6 — Savurma yayı.** Silah türüne göre 8 karelik yay, bir kez pişer
(`trailProfile`, R70): kılıç ince kırmızı, balta kalın turuncu, topuz kehribar, yay
ince yeşil, asa mor. İzler havuzdan gelir (`MAX_TRAILS = 24`), sönüm alfa ile,
`weight`/`spread`/`flip` korunur. Kapı: kare başına yeni nesne yok, tavan aşımı en
eskiyi düşürür.
**Sonuç (R85):** yay `world/swing-fx.js` içinde 8 kare pişiyor; karede kalan iş
`translate/rotate/scale` + bir `drawImage`. Anahtar `renk:ağırlık:genişlik:kare`
— yön/konum/yarıçap girmiyor, yarıçap sprite ölçeğiyle veriliyor (çizgi
kalınlığı da oransal ölçekleniyor; bilinçli tercih). Havuz yerine `fx` LRU'su
(48 tavan) kullanıldı: silah başına en fazla 32 anahtar. Bütçe dolunca eski
anlık yay çalışır. Savururken p95 **2,1 → 1,6–2,0 ms** (p50 1,2 → 0,9–1,0).
Fark küçük çünkü yay üç ince çizgiydi; asıl kazanç kare başına yol/`beginPath`
kalmaması. Ayrıntı: `docs/AUDIT.md` "Tur notu — Pişmiş savurma yayı (R85)".

**7 — Temas kareleri.** Darbe 2 karelik pişmiş sprite (beyaz çekirdek + 8 ışın),
kritik varyantı R11 temas patlamasının yerini alır; kıvılcım havuzu 16 tavan.
Kapı: kritik ile normal hâlâ renk + çift halka ile ayrışır.

**8 — Mermi/ok.** Ok, mermi ve küre için kısa iz (3 kare pişmiş), yay/arbalet ok
atar, asa/küre mermi, topuz/relik temas (ART.md kuralı korunur). Kapı: menzilli
silah türü görünür ayrışır, ek çizim maliyeti bütçede.

**9 — Hissiyat.** Yaratıkta hazırlık karesi (telegraph ile aynı süre), oyuncuda
darbe donması (kritik 45 ms / normal 12 ms, ART.md) ve yönlü 1–2 px geri savurma.
"Hareketi azalt" hepsini kapatır. Kapı: hasar formülü değişmez (yalnız geri
bildirim), `swingLock` ve kombo sayacı bozulmaz.

**10 — Optimizasyon turu.** Sıcak yolda gradyan/ayırma taraması (`render.js`
içinde `drawPlayer`/`drawMonster` gövdesinde yeni gradyan yok kuralı), LRU tavan
ayarı, `dpr` için sprite çözünürlüğünün 1× kaldığının kanıtı, son ölçüm tablosu ve
`ART.md` güncellemesi.

---

## 5. Ölçüm protokolü

Her adımda aynı sahne ve aynı yöntem:

1. `?debug=1&scene=forest` (av alanı; yaratık ve bot yoğun), gm hesabı.
2. Sabit sahne: 1 oyuncu + 9 bot + 30 yaratık görünür; 60 kare ısınma.
3. `perf.viewBench(300)` → `render` p50 / p95 / max.
4. Kayıt: adım no, tarih, p50, p95, model isabet/ıska, pişirme ms, önbellek sayısı.
5. Karar: p95 ≤ 10 ms **ve** ≤ taban + 0,15 ms → adım kalır; değilse geri alınır.

Taban `docs/AUDIT.md` içine tablo olarak yazıldı (adım 1). Sonraki adımlar aynı
tabloya satır ekler. Referanslar: R48 (1024 px karo) p95 **8,9 ms**; M1 boş sahne
p95 **4,7 ms**, 20 yaratık **8,2 ms**, 30 yaratık **10,4–11,6 ms**.

---

## 6. Riskler

| Risk | Etki | Önlem |
|---|---|---|
| İlk pişirme karesi takılması | Tek kare atlama | `BAKE_PER_FRAME = 2`, kalan istek o kare eski usul çizilir |
| Önbellek şişmesi | Bellek | LRU tavanı (96/64/48), eşya değişiminde anahtar düşürme |
| Eşya anahtar patlaması | Sürekli yeniden pişirme | Anahtar imzaya yalnız görsel alanlar girer (ad/kimlik girmez) |
| `dpr` 2'de çözünürlük artışı | 4× maliyet | Sprite **1×** pişer, çizimde ölçeklenir (1080p kovalanmaz) |
| Mobil/zayıf cihaz | Kare düşmesi | "Basit modeller" yedeği + LOD + kare hızı düşürme |
| Hissiyatın hasarı kaydırması | Denge bozulması | Hissiyat yalnız geri bildirim; hasar formülüne dokunulmaz |

---

## 7. Sıra ve bağımlılık

1 → 2 (yaratık modeli biter), 3 → 4 (insan modeli biter), 5 (LOD),
6 → 7 → 8 (efektler), 9 (hissiyat), 10 (optimizasyon). 6 ve 9, 2–4 tamamlanmadan
başlamaz (pişmiş model ve poz kareleri gerekir). 5 ve 10 her adımdan sonra yeniden
koşulur.

**Sonuç (R86) — adım 7:** temas karesi `world/impact-fx.js` içinde 2 kare
pişiyor; karede kalan iş `translate/rotate` + bir `drawImage`. Anahtar
`renk:kritik:kare`; ışın dönüşü `rotate(seed)`, yarıçap sprite ölçeği. Alfalar
oransal piştiği için çizimde tek `globalAlpha = t·0,9` eski üç alfayı birebir
üretiyor. **Kritik varyantı** gerçekten ayrıldı (`crit: true`, daha beyaz
çekirdek, parlak ışın, kalın halka) — önce kritik ile normal temas aynı
görünüyordu. **Kıvılcım tavanı 16** `addFx` içinde; tarayıcıda 20 istekten
16'sı geçti. 24 eşzamanlı temasta p95 **7,3–7,8 → 6,0–6,5 ms** (p50 2,5 → 2,0).
Ayrıntı: `docs/AUDIT.md` "Tur notu — Pişmiş temas karesi (R86)".

**Sonuç (R87) — adım 8:** mermiler. Planlanan sprite yolu ölçümle **reddedildi**:
kamera `zoom = 1,75` olduğundan 1× pişmiş mermi her karede yeniden örnekleniyor;
200 mermide pişmiş yol 2,6–2,9 → **3,0–3,1 ms** (yavaş) ve kenarlar yumuşuyor.
Kazanç yol sayısında: `world/projectile-fx.js` mermileri **tür + renk + alfa
kovası** başına tek yolda topluyor (`drawProjectiles`), ok 2 / küre 3 yol kurar,
geometri ve kuyruk formülü birebir aynı. 200 karışık mermide p50 **2,7 → 2,3 ms**;
200 aynı renk ok 400 yol yerine 2 yol. Alfa 4 kademede toplanır (240 ms ömürde
görünmez), `globalAlpha` kova başına kurulur. Ayrıntı: `docs/AUDIT.md`
"Tur notu — Toplu mermi çizimi (R87)".

**Sonuç (R88) — adım 9:** vuruş hissiyatı. Üç parçanın ikisi zaten vardı: yaratığın
hazırlık karesi (`monster.windup.t / total`, telegraph ile **aynı saat**) ve darbe
donması (kritik 45 ms, adım başına 10–50 ms, hasar 35 ms; donma karesi `update`
çağırmadan sahneyi yeniden çizer). Eksik olan **yönlü geri savurma** eklendi:
`systems/feel.js` içinde `recoilFor` / `recoilOffset`, 1–2 px, 0,12 sn, karesel
sönüm; vuruşta ve hasar alırken kurulur, `render.js` oyuncu dalında tek
`translate`. "Hareketi azalt" savurmayı tamamen kapatır; darbe donması kamera
hareketi olmadığı için açık kalır (bilinçli tercih). Tarayıcı ölçümü: savurma
2 px iken oyuncu kutusunda **6.387 piksel** farklı, yarım ömürde 3.858,
`reducedMotion` açıkken **0**; donma karesinde `game.time` ve `player.y` sabit.
Ölçüm sırasında gerçek bir hata çıktı ve düzeltildi: `reducedMotion` açıkken
`recoil` null olup okunuyordu. `renderScene` p95 savurma açık/kapalı 2,6–3,6 /
3,6–3,8 ms (gürültü içinde). Ayrıntı: `docs/AUDIT.md`
"Tur notu — Vuruş hissiyatı: yönlü geri savurma (R88)".

**Sonuç (R89) — adım 10:** optimizasyon turu. Sıcak yolda kalan tek gradyan
oyuncunun temas gölgesiydi; `world/shadow-fx.js` içinde **bir kez** 44×17 yüzeye
pişti, karede tek `drawImage` kaldı (bütçe doluysa / "Basit modeller"de aynı
gradyan anlık çizilir). `drawPlayer` içinde kalan 5 gradyan yalnız pişirme anında
çalışan `detail` geri çağrılarında; `drawMonster` gövdesinde doğrudan gradyan yok.
**1× kanıtı:** `model-bake.js` kodunda dpr çarpanı yok, yüzey mantıksal kutuda
(`canvas.width = width`) açılıyor. **Tavanlar:** 96/64/48 + `BAKE_PER_FRAME = 2`;
55 `fx` anahtarında boyut 48, tahliye 7 (kapıda ölçüldü). Tarayıcı sondası:
pişmiş gölge kare başına **0 gradyan**, anlık **1**; iki pişmiş kare arasında 0
piksel fark, pişmiş–anlık arasında 1.518 piksel (ortalama kanal farkı 2,5/765,
en büyük 27; 1,75× yeniden örnekleme). `renderScene` p95 pişmiş 3,0–3,9 /
anlık 3,0–3,6 ms — **fark yok**; değişiklik hız için değil tutarlılık için
tutuldu. Ayrıntı: `docs/AUDIT.md` "Tur notu — Sıcak yol denetimi ve gölge
pişirmesi (R89)".
