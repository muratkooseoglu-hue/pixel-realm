# Pixel Realm — Denge Referansı

Tüm formüller `js/systems/balance.js` içinde. Sayı değiştirirken önce bu dosyayı,
sonra bu dokümanı güncelle.

## Savaş

```
azaltma     = 1 - zırh / (zırh + 60 + 12 · saldıranSeviye)   (en az %18 hasar geçer)
kritik      = min(2.2, 1.85 + 0.006 · seviye)
yetenek     = güç · (1 + min(0.55, 0.012 · seviye))
kombo       = 1 + min(5, yığın) · 0.06
seri hasar  = 1 + min(12, adet) · 0.03
seri ganimet= 1 + min(18, adet) · 0.04
iksir       = canın %38'i, mananın %28'i, 4.5 sn bekleme
yenilenme   = taban 1.6 %/sn can, 2.5 %/sn mana × bölge çarpanı
savaş içi   = can %25, mana %35 hızında
```

Savaş dışı kalma süresi 5 sn. Savaş içinde kombo ve seri sıfırlanmaz; hasar alınca
sıfırlanır.

### Vuruş mekanikleri (oynanış paketi)

- **Kombo bitirici**: zincirin 5. vuruşu (yığın 4 → 5) temel vuruşa +%20 hasar
  ekler; geniş halka, "KOMBO!" yazısı ve sarsıntı üretir. Zincir 5 sn içinde
  yenilenmezse sıfırlanır, bitirici tekrar açılır.
- **İnfaz**: canı %10'un altındaki normal yaratık kritik vuruşla anında düşer.
  Elit ve boss'lar bağışıktır; infaz hasarı yaratığın kalan canıyla sınırlıdır.
- **Mükemmel kaçınma**: atılmanın 0.26 sn dokunulmazlık penceresinde sıyrılan
  vuruş 2.5 sn boyunca +%18 kritik ve mananın %8'i kadar iade verir. Aynı
  pencerede üst üste tetiklenmez.
- **Silah izi**: temel vuruş efekti silah türünden gelir (kılıç yay, balta geniş
  yay, topuz/relik temas patlaması, yay/arbalet ok, asa/küre mermi). Hasar
  formülü ve saldırı aralığı değişmez.
- **Yaylı saldırı konisi**: `volley` pattern'i yalnızca menzile değil yöne de
  bakar. Yarı açı `VOLLEY_SPREAD = 0.42 rad` (~24°), erişim
  `yaratık menzili + 40`. Telegraph konisi ile isabet alanı aynı sabiti
  kullanır; yaratığın arkasına geçmek gerçekten sıyırma sağlar.
- **Hücum hattı**: `charge` telegraph'ı `chargeRange` kadar uzar (eskiden sabit
  320 px çiziliyordu, 340–360 px hücumda yanıltıcıydı).
- **Zayıf nokta (çekirdek)**: bölge boss'ları faz değiştirdiğinde (can %66 ve
  %33) sırtındaki çekirdek **6 saniye** açılır ve ekranda "ZAYIF NOKTA" sayacıyla
  parlar. Çekirdekten (boss'un baktığı yönün tersinden, 70 piksel içinden)
  vurulan her isabet **×1,5 hasar** verir. Sabitler: `systems/weakpoint.js` →
  `WEAK_WINDOW`, `WEAK_DAMAGE`, `WEAK_REACH`.
- **Dünya bossu öfke penceresi**: boss %25 canın altına inince hem öfkeleniyor
  (gelen hasar ×0,5) hem de sırt çekirdeği 6 sn açılıyor. Böylece "%50 daha az
  hasar" cezasının panzehiri konumlanmak oluyor; kesme penceresi (4 sn, ×%50)
  ayrıca duruyor.

## Sınıf tabanları (1. seviye)

| Sınıf | Can | Saldırı | Zırh | Kritik | Saldırı aralığı | Menzil |
|---|---|---|---|---|---|---|
| Savaşçı | 190 | 14 | 9 | %5 | 1.15 sn | 58 |
| Okçu | 120 | 12 | 4 | %24 | 0.82 sn | 320 |
| Büyücü | 102 | 18 | 3 | %10 | 1.28 sn | 300 |
| Şifacı | 150 | 11 | 5 | %8 | 1.12 sn | 270 |

Başlangıç ekipmanıyla Savaşçı 208 can / 24 saldırı / 19 zırh olur; bu değerler
kullanıcı isteğiyle sabittir, değiştirme.

## İlerleme

```
gereken XP = floor(90 · seviye^1.7 + 60 · seviye)
```

Seviye 60 tavan. Her seviyede can/saldırı/zırh sınıf katsayısı kadar artar; her
2 seviyede bir iksir verilir. Seviye atlamada canın %35'i yenilenir.

### Sv60 sonrası: Miras

```
Miras puanı = 2.000 XP
Toplam puan = 30 (Savaş 10 + Dayanıklılık 10 + Talih 10)
```

- **Savaş:** kademe başına +%1 saldırı; 10. kademede +%2 ek (toplam +%12).
- **Dayanıklılık:** kademe başına +%1,2 can ve +%0,8 zırh; 10. kademede +%2 ek can
  (toplam +%14 can / +%8 zırh).
- **Talih:** kademe başına +%2 altın ve +%1 malzeme düşüşü; 10. kademede +%5 ek altın
  (toplam +%25 altın / +%10 düşüş).
- Puanlar stat panelinden (V) harcanır; tavan sonrası XP üretilmez. Eski Sv60
  kayıtlarındaki birikmiş XP ilk yüklemede Miras havuzuna aktarılır.

## Hayatta kalma ölçümü (sim)

`dev/sim.mjs` artık yalnızca DPS/TTK değil, **gelen hasar** ve **dayanma** da
ölçüyor. Bantlar sahnelerin gerçek `danger` değerlerini kullanır (orman 1 ·
harabeler 1.5 · kül 2.15 · donmuş 3.1 · kadim 3.6).

```
yaratık DPS = saldırı / vuruş aralığı × azaltma(oyuncu zırhı, yaratık seviyesi)
TTD         = oyuncu canı / yaratık DPS          (kaç saniye ayakta kalırsın)
dayanma     = TTD / TTK                          (ölmeden kaç av bitirirsin)
```

Örnek bir koşu (ekipman zarı her koşuda oynadığı için ±%15 dalgalanır):

| Sv | En iyi av | TTK | TTD | dayanma |
|---|---|---|---|---|
| 10 | wraith | 3,6 | 16,7 | 4,7 |
| 20 | magmaCaster | 6,6 | 32,0 | 4,9 |
| 30 | frostWitch | 7,4 | 21,8 | 2,9 |
| 40 | frostWitch | 12,9 | 19,5 | 1,5 |
| 50 | voidRift | 10,7 | 14,5 | 1,3 |
| 60 | voidRift | 10,1 | 21,2 | 2,1 |

Bu metrik **kötümser bir alt sınırdır**: kaçınma, iksir, kalkan ve yetenekler
yok sayılır (yani gerçek oyuncu bundan daha dayanıklıdır). Yine de eğilim
gerçektir: erken oyunda bir av canın ~%20'sini, geç oyunda ~%50–70'ini
harcıyor. Bu yüzden 38–60 bandındaki iki yıldız yaratığın vuruşu kırpıldı:
`voidRift` 112 → **98**, `shadowTwin` 124 → **110** (hâlâ oyunun en sert iki
normal yaratığı). Sonraki adım saha testiyle iksir/hasar etkileşimini görmek;
sayıları daha da düşürmek oyunu "hiç tehlike yok" noktasına çekebilir.

Eşikler: `dayanma < 1` → **SIM_FAIL** (tek avda ölüm), `< 2,5` → uyarı.

### İksir sürdürülebilirliği (sim)

Sim ayrıca av başına **iksir ihtiyacını** hesaplar: `net hasar × TTK ÷ (%38 × can)`.
Savaş içi yenilenme (canın %1,6 × bölge çarpanı × 0,25'i) bu hesaptan düşülür.

| Sv | iksir/av | iksir/saat |
|---|---|---|
| 10 | 0,60 | 395 |
| 20 | 0,49 | 202 |
| 30 | 1,04 | 331 |
| 40 | 1,36 | 345 |
| 50 | 1,80 | 659 |
| 60 | 1,40 | 586 |

Ölçüm şunu söyledi: normal yaratık başına **%10** iksir damlası, Sv30 sonrası
av başına ~1 iksir ihtiyacının yanında neredeyse hiçti; iksirciye gitmek zorunlu
yol hâline geliyordu. Damla **%14**'e çıkarıldı (`POTION_DROP_CHANCE`). Damla
hâlâ birincil kaynak değil: iksirci 25 altından başlayan fiyatla ana tedarikçi,
ama savaş sırasında stok kurumuyor.

Bu hesap da kötümserdir: vuruş kaçırma, blok ve yetenekler yok sayılır.

## Canavar ölçekleme

```
bölge çarpanı (tehlike d) = can 1 + (d-1)·0.5, hasar 1 + (d-1)·0.55, XP d, altın d
elit = can ×3.2, hasar ×1.35, XP ×3.4, altın ×3
boss = hasar ×1.22
```

Canavar seviyesi sahne girişinden uzaklığa göre bölge aralığında artar
(`sceneLevelFor`). Elit şansı tehlike 1.2 üzerinde %6.

## Erken oyun yumuşatması

| Kural | Değer |
|---|---|
| Ek bağışıklık seviyesi | 8. seviyeye kadar azalan, 1. seviyede %42 |
| Yeni oyuncu XP bonusu | 1. seviyede +%55, 8. seviyede 0 |
| Yenilgi sonrası toparlanma | 120 sn, gelen hasar −%30, giden hasar +%10 |
| Yenilgi cezası | altının %12'si |

## Demirci maliyetleri (kademe ölçekli)

```
kademe çarpanı = 1 + floor(eşya seviyesi / 20) · 0.45      (Sv1: 1 · Sv20: 1.45 · Sv40: 1.9 · Sv60: 2.35)
+ bas     = (40 + 45·hedef) · (1 + 0.12·seviye) · (1 + 0.12·hedef) · kademe
+ efsun   = (250 + 250·efsunSayısı) · (1 + 0.08·seviye) · kademe
+ evrim   = 2.000 + 250·seviye
```

| Eşya seviyesi | +1 | +10 | Efsun 1 / 2 | Evrim |
|---|---|---|---|---|
| 1 | 107 | 1.207 | 270 / 540 | 2.250 |
| 20 | 469 | 5.315 | 943 / 1.885 | 7.000 |
| 40 | 1.049 | 11.880 | 1.995 / 3.990 | 12.000 |
| 60 | 1.835 | 20.773 | 3.408 / 6.815 | 17.000 |

Gerekçe: `dev/sim.mjs` Sv60'ta **125.000–185.000 altın/saat** ölçüyor (sim
rastgele eşya ürettiği için her koşuda değişir, aralık verilir). Eski sabit
maliyetle +10 basımı ~4.800 altın, yani 2 dakikalık avdı ve demirci geç oyunda
sarnıç değildi. Sv60'ta bir +10 denemesi ~7–10 dakikalık ava, evrim ~6–8
dakikaya denk gelir.

### Kırılma riski ve koruma

Başarısız **her** basım eşyayı kırar (eski "bir seviye düşür" kuralı kaldırıldı).
Başarı şansı eğrisi: `+1 %100 · +2 %97 · +3 %93 · +4 %87 · +5 %80 · +6 %72 ·
+7 %64 · +8 %55 · +9 %46 · +10 %36`.

| Koruma | Bedel | Etki |
|---|---|---|
| Güvenli Basım | altın ×1,6 · +1 cevher · başarı −12 (taban %20) | Eşya asla kırılmaz |
| Örs Mührü | 1 mühür (yalnızca kırılma anında) | Eşya korunur, + seviyesi kalır |

Örs Mührü düşüşü: normal **%0,2**, elit **%0,8**, boss **%4**. Yani normal avda
pratikte yok; riskli basımın yakıtı boss avıdır. Mühür başarılı basımda
harcanmaz, güvenli basımda hiç harcanmaz. Evrimleşmiş eşya basılamaz.

Toplu eritme yalnızca `common`/`uncommon`, +0 ve evrimleşmemiş eşyaları eritir;
nadir veya basılmış eşya kazara yok edilemez.

### Boss ödülleri

| Boss | Sv | Can | XP | XP/can |
|---|---|---|---|---|
| Koru Lordu Sylvanor | 7 | 3.600 | 900 | 0,25 |
| Lanetli Muhafız | 14 | 7.800 | 2.600 | 0,33 |
| Kül Lordu Ashkar | 24 | 17.500 | 5.200 | 0,30 |
| Donmuş Hükümdar Vharn | 38 | 38.000 | 12.000 | 0,32 |
| Boş Taht Bekçisi | 60 | 62.000 | 21.000 | 0,34 |

Boş Taht Bekçisi eskiden 9.600 XP veriyordu (0,155): son boss, 38. seviye
boss'tan **az** ödüllendiriyordu. Artık XP/can oranı en yüksek boss; geç oyunun
son hedefi ödül sıralamasında da tepede. Altını 2.800–4.000 aralığına çıktı.

## Kript ölçeği (zindan)

Kript kat ödülleri seviyeyle ölçeklenir (`kryptScale`): XP `1 + 0,4 × Sv`,
altın `1 + 0,05 × Sv`. Sv60'ta bir tam temizlik ≈ **134.000 XP / 13.800 altın**;
koşu 330 sn varsayımıyla saatlik oran açık dünyanın %79–%117'si (`sim.mjs`
zindan tablosu). Altın ölçeği bilinçli olarak düşük: XP ile aynı oranda
büyüseydi saatlik altın 900.000'e çıkıp demirci ekonomisini anlamsızlaştırıyordu.

## Ekonomi

| Kalem | Değer |
|---|---|
| Başlangıç altını | 200 |
| İksir fiyatı | 25 altın (stok 30) |
| İksir damlası | normal %14, elit %14, boss %100 |
| Demir cevheri | 200 altın |
| Nadirlik değer çarpanı | 1 / 1.4 / 2.2 / 3.6 / 6 |
| Nadirlik ağırlığı | 44 / 27 / 17 / 9 / 3 |
| Nadirlik stat çarpanı | 1 / 1.15 / 1.32 / 1.5 / 1.75 |
| Efsun sayısı | 0 / 1 / 2 / 3 / 4 |

## Ayar düğmeleri

| İstediğin etki | Dokunacağın yer |
|---|---|
| Genel zorluk | `COMBAT`, `dangerMultipliers` |
| Erken oyun kolaylığı | `EARLY` |
| Kombo/seri gücü | `COMBAT.comboDamage`, `streakDamage` |
| Sınıf gücü | `js/data/classes.js` tabanları |
| Ganimet sıklığı | `js/systems/loot.js`, `RARITIES.weight` |
| Bölge baskısı | `js/data/regions.js` → `danger`, `regen` |
| XP eğrisi | `xpNeeded` (`js/data/classes.js`) |

## Ölçüm

`?debug=1` paneli FPS, kare süresi, canlı yaratık sayısı, hit-stop ve komboyu
gösterir. `?seed=1234` aynı zarla aynı spawn/ganimet dizisini üretir; iki denge
denemesini karşılaştırırken tohumu sabitle. Değişiklikten sonra en az bir boss
savaşı ve bir zindan katı oynanmalı; sayılar kâğıtta değil sahada doğrulanır.

## Takas, çubuk ve klan (yeni)

| Kalem | Değer |
|---|---|
| Takas eşya yuvası | 6 (3×2), her iki tarafta |
| Takas altın alanı | Oyuncu elindeki altınla sınırlı; bot kasası ayrı |
| Onay → geri sayım | İki taraf kilitlenince 3 sn |
| Bot kabul eşiği | Oyuncunun teklifi, istenen eşyanın değerinin ≥ %55'i |
| Bot altın dengelemesi | Teklif 1.9× üzerindeyse farkın %45'i, bot altınıyla sınırlı |
| Yetenek çubuğu | 9 yuva (1–9 tuşları), sürükle-bırak/sağ tık ile özelleştirme |
| Beceri ağacı | 4 kol × 10 düğüm + kök = 41 düğüm |
| Klan kurma | Sv 5 + 2.500 altın |
| Klan seviyesi | 1–10 |
| Klan XP eşikleri | 600 / 1.100 / 1.900 / 3.000 / 4.400 / 6.100 / 8.100 / 10.500 / 13.200 |
| Klan üye limiti | 6 + 2×seviye (en fazla 20) |
| Klan bonusu (seviye başına) | +%1 can, +%2 deneyim, +%1,5 altın |
| Av katkısı | Yaratık XP'sinin %25'i klana; yarısı oyuncunun katkısına |
| Kasa bağışı | 500 altın → 300 klan XP + 500 katkı |
| Grup deneyim bonusu | Her ek üye +%8, en fazla %24 |

## Dünya bossu (zamanlanmış etkinlik)

Her saatin `:00` ve `:30`'unda ayrı **Kıyamet Arenası** haritasında doğar;
15 dakika açık kalır. Doğuşundan **10 dakika önce** büyük duyuru yapılır (5.
ve 1. dakikada hatırlatılır); GM panelinden elle de çağrılabilir. Boss ağır
yürür (24 px/sn, öfkede 38); her adımda kamera sarsılır ve zemin çatlar.
Güneydeki güvenli kamp boss hasarına kapalıdır ve burada yenilenme hızlanır.

| Kalem | Değer |
|---|---|
| Can | 600.000 |
| Seviye / zırh / saldırı | 60 / 34 / 220 |
| Gövde yarıçapı | 72 (normal boss'un ~2 katı) |
| Süre | 15 dakika (`WORLD_BOSS_DURATION_MS`) |
| Öfke eşiği | Can ≤ %25 |
| Öfke etkisi | Gelen hasar ×0,5; döngü 7,6 sn → 4,2 sn |
| Skill döngüsü | Yer Sarsıntısı → Göktaşı Yağmuru → Yıkım Işını → Kara Milisler |
| Cast süreleri | Sarsıntı 1,45 sn · Göktaşı 1,5 sn · Işın 1,2 sn · Milisler 1,1 sn (kesilemez) |
| Kesme penceresi | Sersemletme cast'ı iptal eder; 4 sn boyunca boss %50 fazla hasar alır |
| Hasar çarpanları | Sarsıntı ×2,2; göktaşı ×1,5 (5 nokta); ışın ×2,6 |
| Yürüyüş | Hız 0 yerine sistem kontrollü 24 px/sn; her ~0,9 sn adım sarsıntısı |
| Güvenli kamp | `(800, 1110)`, yarıçap 150; hasar bağışıklığı + ×1,8 yenilenme |
| Katılımcı bot | 9 yerleşik + 12 milis (Sv 18–38) |
| Bot DPS'i | ~`9 + seviye × 2,3` / sn |
| Ölüm | 5 sn sonra arena içinde; altın/XP/sarsıntı cezası yok, 4 sn koruma |
| Zaman aşımı | Altın ve malzeme %50, evrim/eşya/unvan yok |

Ödüller hasar sırasına göre (aynı kademe içinde en iyi kademe geçerlidir):

| Sıra | Altın | Cevher | Öz | Evrim | Eşya | Unvan |
|---|---|---|---|---|---|---|
| Katılım (21+) | 400 | 2 | 1 | — | — | — |
| İlk 20 | 700 | 2 | 2 | — | — | — |
| İlk 10 | 1.000 | 2 | 3 | 1 | — | — |
| İlk 5 | 1.400 | 2 | 4 | 2 | — | — |
| İlk 3 | 2.000 | 2 | 6 | 3 | nadir | — |
| 1. | 3.000 | 2 | 8 | 5 | epik | Kıyamet Kırıcı |

Beklenen öldürme süresi 21 botla ~8–12 dakika; oyuncu hasarı süreyi kısaltır.
Ödül eşyaları oyuncunun seviyesine göre üretilir; çanta doluysa eşya altına
çevrilir. Etkinlik kayda yazılmaz; sayfa yenilenirse yalnızca o anki pencere
(son 30 saniye) yeniden doğurur.
