# Pixel Realm — Mevcut Sistem İyileştirmeleri (34 Revizyon)

Tarih: 29 Kasım 2026 · Kapsam: `mmorpg/`

Bu turda **yeni içerik eklenmedi**. Amaç, var olan savaş, ekonomi, ilerleme,
zindan, pazar ve arayüz sistemlerinin zayıf noktalarını ölçüp düzeltmekti.
Aşağıdaki 34 revizyonun tamamı kodda; `dev/verify-improvements.mjs` her birini
(42 kontrol) doğruluyor.

---

## 1. Savaş ve yaratık AI (10 revizyon)

| # | Değişiklik | Dosya | Etki |
|---|---|---|---|
| 1 | Kritik çarpanı tek kaynaktan (`balance.critMultiplier`) hesaplanıyor | `game.js`, `balance.js` | Denge dosyasındaki tavan artık oyun tarafından yok sayılmıyor |
| 2 | Beceri kritik hasarı en fazla +%35 tavan katkısı veriyor | `balance.js` | `critDamage` yığını hasarı patlatamıyor (tavan 2.55) |
| 3 | Hasar varyansı %90–110 → %94–106 | `combat.js` | Hasar tahmini okunabilir, denge ayarı gürültüye boğulmuyor |
| 4 | Öfkeli yaratık yalnızca hızlanmıyor, hasarı da +%12 | `monster-ai.js` | Enrage gerçek bir tehdit; oyuncu "öfkeliyi beklet" taktiği kurabiliyor |
| 5 | Menzilli isabet `setTimeout` yerine oyun zamanına bağlandı | `monster-ai.js` | Sahne değişiminde/ölümde 220 ms sonra hayalet hasar inmiyor |
| 6 | Botlar menzilli hasarda kendi zırhını kullanıyor | `monster-ai.js` | Grup üyeleri zırhsız sayılmıyor; parti dengesi tutarlı |
| 7 | Botlar yakın dövüşte de kendi zırhını kullanıyor | `monster-ai.js` | Aynı hata ikinci yolda da kapatıldı |
| 8 | Hücum (charge) engelde duruyor | `monster-ai.js` | Yaratık duvardan/kasabadan geçip sıkışmıyor |
| 9 | Sersemletme telegrafı keserse bekleme cezası | `monster-ai.js` | "Kesme" kararı ödüllendiriliyor; boss aynı hamleyi anında tekrarlamıyor |
| 10 | Zemin (zone) hasarı öfke çarpanını kullanıyor | `monster-ai.js` | Öfkeli büyücünün alanı da sertleşiyor |

## 2. Ekonomi (11 revizyon)

| # | Değişiklik | Dosya | Etki |
|---|---|---|---|
| 11 | Geliştirme maliyeti eşya seviyesi ve + kademesiyle ölçekleniyor | `forge.js` | +10 Sv60'ta ~8.840 altın: altın gerçek bir sarnıç |
| 12 | Efsun maliyeti eşya seviyesine bağlı | `forge.js` | Yüksek seviye eşyada efsun bedava değil |
| 13 | Demir cevheri fiyatı oyuncu seviyesiyle artıyor | `forge.js` | "Sonsuz ucuz cevher" musluğu kapandı |
| 14 | İksir fiyatı seviyeyle artıyor (25 → 25 + 2×sv) | `game.js` | Geç oyunda iksir spam'i maliyetli |
| 15 | Pazar botlarının gerçek alıcı bütçesi var | `market.js` | Bot alımı altını yoktan varetmiyor; havuzdan ödüyor |
| 16 | Pazar satışında %5 vergi | `market.js`, `game.js` | Altın sarnıcı; enflasyon yavaşlıyor |
| 17 | Piyasa endeksi: son 20 satışın medyanı | `market.js` | Oyuncu fiyatının piyasaya göre nerede olduğunu görüyor |
| 18 | Bot ilanları 60. seviyeye kadar | `market.js` | Geç oyun pazarı ölü değil |
| 19 | Çanta doluysa eşya altına dönüşüyor | `game.js` | Ganimet kaybı yok; "kayboldu" bildirimi kalktı |
| 20 | Kutsama üst kademeleri daha pahalı | `blessings.js` | Geç oyun altın sarnıcı anlamlı kalıyor |
| 21 | +10 eşya değeri 1.7× → 1.9× | `items.js` | Yükseltme harcaması satış değerine yansıyor |

## 3. İlerleme, günlük ve zindan (7 revizyon)

| # | Değişiklik | Dosya | Etki |
|---|---|---|---|
| 22 | Ustalık XP'si yaratık seviyesiyle ölçekleniyor | `game.js` | Düşük seviye farmı ustalığı şişirmiyor |
| 23 | Sv60 XP taşması eski kayıtlarda da kırpılıyor | `core/player.js` | Hydrate sonrası bar MAKS'ta kalıyor |
| 24 | Günlük "altın topla" hedefi dengelendi | `dailies.js` | Sv60'ta 2.950 yerine 1.380 altın hedefi |
| 25 | Günlük "öldür" hedefi yumuşatıldı | `dailies.js` | 32 yerine 25 öldürme (Sv60) |
| 26 | Sözleşme hedefleri seviyeyle ölçekleniyor | `contracts.js` | "12 yaratık avla" Sv60'ta anlamsız kalmıyor |
| 27 | Zindan en iyi süresi risk bazında saklanıyor | `dungeon.js`, `progress.js` | Normal/Derinlik/Uçurum kendi rekorunu tutuyor |
| 28 | Arena dalgaları risk seviyesini hesaba katıyor | `dungeon.js` | Risk ödülü yalnızca kâğıt üstünde değil |

## 4. Arayüz ve kayıt davranışı (6 revizyon)

| # | Değişiklik | Dosya | Etki |
|---|---|---|---|
| 29 | Aynı bildirim 1,5 sn içinde tekrarlanmıyor | `ui/hud.js` | Kalabalık avda toast yığılması bitti |
| 30 | Pazar satış ipucunda endeks ve sapma yüzdesi | `ui/market-ui.js` | "Önerilen 1.200 (+18%) · Endeks 1.020" |
| 31 | Demirci sohbet satırı maliyeti gösteriyor | `forge.js` | "(-8.840 altın, -3 cevher)" |
| 32 | Ölüm özeti %2 altı kalemleri atıyor | `game.js` | "Seni ne öldürdü" ekranı okunur |
| 33 | İksir bildirimi gerçek fiyatı yazıyor | `game.js` | Sabit "25 altın" yanılgısı bitti |
| 34 | Karakter sıfırlanınca yedekler de siliniyor | `save.js` | "Sıfırla" sonrası eski ilerleme geri gelmiyor |

---

# İkinci tur — 18 ek revizyon

Odak: savaş tutarlılığı, parti/ bot ömrü ve ölçüm gürültüsü.

| # | Değişiklik | Dosya | Etki |
|---|---|---|---|
| 35 | Boss "yavaşlatan" alanları oyuncuyu gerçekten yavaşlatıyor | `boss-phases.js`, `monster-ai.js` | "Kök Hapsi"/"Donmuş Zemin" adı doğru; eskiden sadece cüzi hasar veriyordu |
| 36 | Boss faz hasarı boss saldırısıyla ölçekleniyor | `boss-phases.js` | Sv60 boss halkası Sv20'ninkinden anlamlı biçimde tehlikeli |
| 37 | Boş Taht Bekçisi'ne iki faz eklendi | `boss-phases.js` | Tek fazsız boss kalmadı (Taht Mührü + İkiz Çağrı) |
| 38 | Faz çağrısı 8 yardımcı tavanına uyuyor | `boss-phases.js` | Faz + normal çağrı üst üste binince 8 sınırı aşılmıyor |
| 39 | Öfke hasarı iki kez çarpılmıyor | `game.js` | `effectiveAttack` + `damagePlayer` çifte çarpanı kaldırıldı |
| 40 | Yavaşlatma iki kez uygulanmıyor | `monster-ai.js` | `speedOf` zaten uygularken ikinci 0.45 çarpanı silindi |
| 41 | Menzilli oklar hareketle ıskalanabiliyor | `monster-ai.js` | 220 ms'lik uçuşta hedef 70 px'ten fazla kaçtıysa ok geçer |
| 42 | Grup botları da on-hit (kanama/zehir) alıyor | `monster-ai.js` | Botlar boss etkilerine karşı bağışık değil |
| 43 | Bot LOD adımı döngüye sızmıyor | `bots.js` | Uzaktaki bir botun 0.15 sn adımı yakın botlara bulaşmıyor |
| 44 | Botlar Sv60'a kadar gelişiyor | `bots.js` | Eski 15. seviye tavanı kalktı |
| 45 | Bot istatistikleri doğrusal kalmıyor | `bots.js` | Sv60'ta ~1.9× büyüme; parti geç oyunda dekor değil |
| 46 | Dünya bossu hasarı botun gerçek saldırısından | `bots.js` | Kopyalanmış seviye formülü yerine ekipman/seviye büyümesi |
| 47 | Gruba katılan bot seviye yetişiyor | `party.js` | En fazla 4 seviye geride kalır; davet anında yükselir |
| 48 | Yenilmiş bot davet edilemiyor | `party.js` | Hayalet parti üyesi oluşmuyor |
| 49 | Grup XP bonusu ölümle dalgalanmıyor | `party.js` | Bonus kadroya göre; üye ölünce savaş ortasında düşmüyor |
| 50 | Yetenek menzildeki hedefe geçiyor | `abilities.js` | Seçili hedef uzaksa en yakın hedefe kilitlenir, yetenek boşa gitmez |
| 51 | Sersemletme süresi güvenli | `abilities.js` | Süre tanımsızsa NaN yerine 0.8 sn |
| 52 | Başka sahnede kalan olay slotu serbest | `events.js` | Gezgin/krater eski haritada 2 slotu dakikalarca tutmuyor |

## Ölçüm düzeltmesi

`dev/sim.mjs` tek bir rastgele eşya zarıyla çalıştığı için bantlar arasında
sahte XP düşüşleri üretiyordu (Sv60 şanssız zarla Sv50'nin altına düşebiliyordu).
Artık her bant 9 eşya zarının ortalamasıyla hesaplanıyor; eşikler aynı kaldı,
sadece ölçüm gürültüsü azaldı. Beş ardışık koşu **SIM_OK**.

---

## Denge ayarı (aynı turda)

- Kadim Alan av alanlarının altın aralıkları yükseltildi (`runeGuard` 110–180,
  `voidRift` 90–160). Böylece Sv40 bandında altın/saat düşüşü uyarısı kapandı.

## Doğrulama

```bash
cd mmorpg
node dev/verify-improvements.mjs   # IMPROVEMENTS_OK (60/60)
node dev/sim.mjs                   # SIM_OK (uyarısız)
for t in dev/verify-*.mjs; do node "$t"; done
```

Sonuç: `verify-features`, `verify-map`, `verify-revamp` (46/46), `verify-shop`,
`verify-systems`, `verify-town`, `verify-world-boss` ve
`verify-improvements` (60/60) geçiyor; `sim.mjs` SIM_OK.

## Bilinçli olarak yapılmayanlar

- Yeni içerik/bölge/sınıf eklenmedi (bu turun kapsamı dışı).
- `docs/AUDIT.md` §4'teki büyük revizyonlardan R3–R5, R7–R12 hâlâ açık;
  bu turda onların **mevcut sistemlere dokunan küçük parçaları** alındı.
- Oynanış tıklanarak test edilmedi; sayfa yüklemesi, modül çözümlemesi ve
  headless doğrulamalar yapıldı.
