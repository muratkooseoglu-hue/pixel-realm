# Pixel Realm — Derin Denetim ve Büyük Revizyon Planı

Tarih: 29 Kasım 2026 · Kapsam: `mmorpg/` (102 JS dosyası, ~32.400 satır, 34 panel düğmesi)

Bu belge oyunu değiştirmez; **mevcut durumu ölçer, tutarsızlıkları kanıtlar ve
uygulanabilir büyük revizyonları sıralar**. Her bulgu dosya:satır kanıtı taşır.
Her revizyonun kabul kriteri ve dokunacağı dosyalar yazılıdır.

---

## 0. Yönetici özeti

Oyunun temeli sağlam: sıfır bağımlılık, 30+ sistem, 70+ doğrulama kontrolü geçiyor,
kayıt şeması geriye uyumlu. Sorun **içerik dağılımı, zaman modeli ve ekonomi
kapanışında** düğümleniyor.

En kritik beş bulgu:

1. **"Günlük" içerik 20 dakikada bir sıfırlanıyor.** Günlük görevler, sözleşmeler,
   Kadim Arena ve gizli inler oyun içi güne bağlı; oyun günü 1.200 saniye
   (`DAY_LENGTH`). Yani 24 saatte 72 kez "günlük" ödül alınabiliyor.
   (`dailies.js:112`, `contracts.js:44`, `dungeon.js:178`, `lairs.js:201`)
2. **38–60 seviye aralığının açık dünyası yok.** Kadim Alan'ın `spawns: []`,
   boss'u `null`; bu sahnede tek bir av alanı ve tek bir normal yaratık tanımı yok.
   (`scenes.js:1000`, `hunt-spots.js` sahne dağılımı: orman 9, harabe 10, kül 9,
   donmuş 9, kadim 0) 38–60 arası oyuncu, 24–38 için tasarlanmış Donmuş Yarık'ta
   kalıyor; 60'ta açık dünyada yapacak hiçbir şey kalmıyor.
3. **İki benzersiz silah kuşanılamıyor.** `kind: 'dagger'` hiçbir sınıfın
   `weaponKinds` listesinde yok; `canEquip` bu eşyaları reddediyor.
   (`hunt-spots.js:62` "Donuk Diş", `lairs.js:46` "Ay Dişi")
4. **Kayıt yolu her öldürmede çalışıyor ve yedek anlamsız.** `killMonster`
   sonunda `this.save()` var (`game.js:1763`); her otomatik kayıtta önceki kayıt
   `::backup` üzerine yazılıyor (`save.js:60-64`). Yedek her zaman 10 saniye
   öncesidir; gerçek bir "son iyi kayıt" değildir.
5. **Denge aracı oyunla aynı formülleri kullanmıyor.** `dev/sim.mjs` zırh
   azaltmasını `armor/(armor+60)` ile hesaplıyor; oyun `mitigation()` içinde
   saldıran seviyesini de katıyor (`balance.js`). Simülasyon ayrıca 45. seviye
   Donmuş Yarık yaratığı üretiyor; oyun bu yaratıkları en fazla 38. seviyede
   doğuruyor. Bu yüzden `SIM_FAIL` (Sv40 XP/saat düşüşü) kısmen araç hatası,
   kısmen gerçek içerik boşluğudur.

---

## 1. Yöntem

- Tüm `js/` ağacı tarandı; savaş, ekonomi, kayıt, zaman, arayüz ve veri katmanı
  okundu.
- Mevcut doğrulamalar çalıştırıldı: `verify-revamp` 46/46, `verify-world-boss`,
  `verify-features`, `verify-town`, `verify-map`, `verify-shop`,
  `verify-systems` → hepsi OK. `dev/sim.mjs` → **SIM_FAIL**.
- Kayıt boyutu ölçüldü: 60. seviye, 8 efsanevi kuşanılmış + 30 destansı çanta
  eşyasıyla **16,4 KB**. localStorage kotası (tipik 5 MiB) baskı yapmıyor;
  sorun boyut değil, **yazma sıklığı ve yedek politikası**.
- Dış araştırma: günlük görev yorgunluğu, ikincil hedef zararı, altın
  enflasyonu, çevrimdışı ilerleme ve canvas performansı için kaynaklar
  Bölüm 6'da.

---

## 2. Tutarsızlık envanteri

Önem: **P0** oynanışı bozuyor · **P1** tasarımı zayıflatıyor · **P2** cila/risk.

| # | Önem | Bulgu | Kanıt | Sonuç |
|---|------|-------|-------|-------|
| 1 | P0 | Günlük içerik 20 dk'da sıfırlanıyor | `DAY_LENGTH=1200` (`config.js`), `dailies.js:112`, `contracts.js:44`, `dungeon.js:178/445`, `lairs.js:201` | Sınırsız günlük ödül, ritim yok, ekonomi şişiyor |
| 2 | P0 | 38–60 açık dünya boş | `scenes.js:1000` (`spawns: []`), 0 kadim av alanı, yaratık aralıkları en fazla 38 | Son 22 seviye tekrar; 60'ta hedef yok |
| 3 | P0 | `dagger` benzersizleri kuşanılamıyor | `hunt-spots.js:62`, `lairs.js:46`, `classes.js` `weaponKinds` | Ölü ganimet; oyuncu "bug" görür |
| 4 | P0 | Her öldürmede senkron kayıt | `game.js:1763` + 46 `save` çağrısı | Kare sıçraması, gereksiz disk yazımı |
| 5 | P0 | Yedek üzerine yazılıyor | `save.js:60-64` | Bozuk kayıtta kurtarma penceresi ~10 sn |
| 6 | P0 | Sim oyunla aynı formülde değil | `sim.mjs` zırh formülü; `createMonster` seviye sınırı yok | `SIM_FAIL` yanlış yönlendiriyor |
| 7 | P1 | Kritik çarpanı iki yerde | `balance.js:40` vs `game.js:1442` | %2,2 tavanı beceri bonusuyla aşılıyor |
| 8 | P1 | İki ayrı "set" kavramı | `mastery.js` `SET_DEFS` + `sets.js` + `resonance.js` | Oyuncu hangi bonusun ne olduğunu anlamıyor |
| 9 | P1 | Üç zaman ekseni | Oyun günü 20 dk, giriş serisi gerçek gün (`revamp.js:129`), dünya bossu gerçek saat :00/:30 | "Günlük" tanımı çelişiyor |
| 10 | P1 | 60. seviyede XP taşması | `gainXp` `while (level < 60)`, XP birikmeye devam ediyor | Bar %100'de kilitli, "Sonraki seviye" yanlış |
| 11 | P1 | Altın sarnıçları tükeniyor | `forge.js:13-20`: +10 toplam ~2.875 altın; sim: 78.056 altın/saat @60 | ~5 saatte para anlamsızlaşıyor |
| 12 | P1 | Pazar botu altın yaratıyor | `market.js` `player.gold += listing.price` | Enflasyon musluğu |
| 13 | P1 | Paralel hedef yüzeyleri | questline 5, sefer 5×3-4, günlük 3, sözleşme 3, haftalık 3, rehber 6, arena, in, boss | Karar yorgunluğu; J ve C panelleri örtüşüyor |
| 14 | P1 | Docs–kod kayması | FX 120 yazıyor, kod 160 (`game.js:752`); GDD "3 yetenek", gerçek 7; stats "21 av alanı", gerçek 37 (`stats-ui.js`) | Güven kaybı, yanlış denge kararları |
| 15 | P2 | Bosslar hasar yastığı | `world-boss.js` dört skill, kesme/zayıf nokta yok | Uzun dövüşlerde karar yok |
| 16 | P2 | Hesap güvenliği | `accounts.js` tek tur SHA-256, sabit GM şifresi `gm1234` | Yerel oyun için kabul; yayın için değil |
| 17 | P2 | Erişilebilirlik | Canvas yalnızca `aria-label`; klavye odağı yok, 34 buton | Ekran okuyucu/klavye kullanıcısı dışarıda |
| 18 | P2 | Render monoliti | `render.js` 4.618 satır, 41 gradient | Optimizasyon ve bakım maliyeti |

---

## 3. Bulguların ayrıntısı

### 3.1 Zaman modeli çelişkisi (P0)

Üç ayrı "gün" var:

- **Oyun günü:** 20 dakika. Işık, gece eliti, günlük görevler, sözleşmeler,
  arena ve inler buna bağlı.
- **Gerçek gün:** giriş serisi ve dünya bossu günlük bonusu buna bağlı
  (`revamp.js` `dateKey`).
- **Gerçek saat:** dünya bossu :00/:30 (günde 48 kez).

Sonuç: oyuncu 20 dakikada bir üç yeni sözleşme, üç yeni günlük görev, yeni arena
hakkı ve yeni inler alıyor. "Günlük" olarak pazarlanan içerik aslında oturumluk.
Bu, hem ödül musluğunu hem de oyuncunun oyunu bırakma nedenini bozuyor: içerik
"kaçırılacak" hissi vermiyor, çünkü 20 dakika sonra yenisi geliyor.

**Doğru model:** tutundurma sayaçları (günlük tahta, sözleşme, arena, in) gerçek
güne; atmosfer sayaçları (saat, gece, hava) oyun gününe bağlanmalı.

### 3.2 İçerik boşluğu (P0)

Kanıt tablosu:

| Sahne | Seviye | Av alanı | Normal yaratık türü |
|---|---|---|---|
| Orman | 1–7 | 9 | 4 |
| Harabeler | 7–14 | 10 | 5 |
| Kül | 14–24 | 9 | 3 |
| Donmuş | 24–38 | 9 | 3 |
| **Kadim Alan** | **38–60** | **0** | **0** |
| Kript | 1–60 | zindan | 5 havuz |
| Arena | 38+ | etkinlik | 1 boss |

Kadim Alan 1.400×1.100 birimlik küçük bir lobi; içinde yalnızca dikilitaş, taht
ve arena kapısı var. 38–60 arası XP toplamı **491.383**; bunun tamamı Donmuş
Yarık'ın 24–38 yaratıklarından veya zindan/in/arenadan geliyor. 60. seviyede
açık dünyada hedef kalmıyor: dünya bossu zamanlanmış, arena günlük, inler günlük.

Bu, "içerik yok" değil **içerik yanlış yerde** sorunu: 37 av alanının hiçbiri son
22 seviyeye hizmet etmiyor.

### 3.3 Ekonomi (P1)

Ölçülen musluk: Sv60'ta en iyi av ~**78.056 altın/saat** (`dev/sim.mjs`).
Sarnıçlar:

| Sarnıç | Maliyet | Not |
|---|---|---|
| Bir eşyayı +10 | ~2.875 altın + 18 cevher | Saatlik gelirin %4'ü |
| 2 efsun | 750 altın + 2 öz | Neredeyse bedava |
| Evrim | 2.000 altın + 1 kristal | Tek seferlik |
| Tüm kutsamalar | ~317.000 altın | ~4 saatte biter |
| İksir | 25 altın | Sonsuz tedarik |

Yani oyuncu 60. seviyede ~5 saat içinde bütün anlamlı sarnıçları tüketiyor;
sonrasında altın yalnızca sayı. Pazar botu alımları da altını **yoktan var
ediyor** (`market.js`), yani ekonomi kapalı devre değil.

### 3.4 Kayıt ve performans (P0)

- `killMonster` her avda `save()` çağırıyor. Kalabalık avda saniyede birkaç kez
  `JSON.stringify` + iki senkron `localStorage.setItem` demek.
- `saveSnapshotTo` her yazımda önceki kaydı yedeğe kopyalıyor. Otomatik kayıt
  10 saniyede bir olduğu için yedek **her zaman 10 saniye öncesi**; bozulma
  fark edilene kadar yedek de bozulmuş oluyor.
- Kayıt boyutu 16 KB; kota sorunu yok. Sorun yazma sıklığı ve yedek rotasyonu.
- `updateMonsters` sahne dışı yaratıkları atlıyor ama dizi tüm sahnelerin
  yaratıklarını taşıyor; sahne başına üretim bir kez olduğu için zamanla
  büyüyor.

### 3.5 Savaş formülü (P1)

İki kritik hesabı var:

```js
// balance.js
critMultiplier = min(2.2, 1.85 + level * 0.006)

// game.js:1442 — ayrı ve tavansız
critMult: 1.85 + player.level * 0.006 + (player.stats.critDamage || 0) / 100
```

Beceri ağacından gelen `critDamage` %2,2 tavanını aşabiliyor; denge dosyasındaki
tavan oyun tarafından yok sayılıyor. Aynı şekilde zırh azaltması hem `balance.js`
hem `combat.js` üzerinden dolaylı, simülasyonda ise üçüncü bir formülle
hesaplanıyor.

### 3.6 Anlatı ve arayüz tutarsızlıkları (P1/P2)

- Stats paneli "Av koleksiyonu **/21**" yazıyor; oyunda 37 av alanı var.
- `docs/REVAMP.md` FX bütçesini 120 diyor; kod 160 kullanıyor.
- GDD "her sınıfın üç yeteneği var" diyor; katalogda sınıf başına 7 aktif var.
- Dinlenme çipi 1 saniye kalsa bile "1 dk · +%25" gösteriyor.
- 60. seviyede XP çubuğu taşıyor; "Sonraki seviye" satırı anlamsız.

---

## 4. On iki büyük revizyon

Her revizyon bağımsız teslim edilebilir; sıra önerisi Bölüm 5'te.

### R1 — Kadim Alan'ı gerçek 38–60 bölgesi yapmak

**Sorun:** Son 22 seviyenin açık dünyası yok.
**Çözüm:** Kadim Alan'ı üç alt bölgeye ayır (Eşik 38–44, Çekirdek 45–52,
Boş Taht 53–60). Her alt bölgeye 3 av alanı (toplam 9), 4 yeni yaratık arketipi
ve 1 bölge bossu ekle.

- Yeni arketipler: **Rün Muhafızı** (kalkan çevirir, arkadan vurulmalı),
  **Boşluk Yarığı** (yer çeker, alan hasarı), **Kadim Rahip** (müttefik
  kutsar, önce öldürülmeli), **Gölge İkizi** (oyuncunun son yeteneğini kopyalar).
- Yeni boss: **Boş Taht Bekçisi**, %60'ta tahtı kapatır (arena daralır),
  %30'da iki ikiz çağırır.
- 6 yeni benzersiz eşya; hepsi geçerli silah türlerinde (`sword`, `staff`,
  `bow`, `mace` — `dagger` yok).
- Av alanları mevcut `HUNT_SPOTS` şemasını kullanır; `spotsFor('sanctum')`
  otomatik çalışır, harita ve düşüş kodu değişmez.

**Dosyalar:** `data/monsters.js`, `data/hunt-spots.js`, `world/scenes.js`,
`data/world-regions.js`, `world/render.js` (yeni siluetler), `dev/verify-map.mjs`.
**Kabul:** `spotsFor('sanctum').length === 9`; 38/45/53 bantlarında en az iki
uygun yaratık; `node dev/sim.mjs` SIM_OK; 60. seviyede en az üç tekrar edilebilir
açık dünya hedefi.

### R2 — Tek Günlük Tahta ve tek gün tanımı

**Sorun:** Üç zaman ekseni, 10 paralel hedef yüzeyi, 20 dakikada sıfırlanan
"günlük" içerik.
**Çözüm:** `systems/board.js` ekle. Tek panelde:

- 3 günlük hedef (gerçek gün), 3 haftalık hedef (ISO haftası), 1 giriş serisi.
- Günlük ve sözleşme sayaçları **aynı olaylardan** beslenir; iki ayrı panel
  yerine tek "Tahta" (J), sözleşmeler sekmesi olur.
- `realDayKey()` yardımcısı: günlük görev, sözleşme, arena ve inler bunu
  kullanır. Oyun günü yalnızca saat/gece/hava için kalır.
- Eski kayıtlar: `progress.dailies`, `progress.contracts`, `progress.dailyEvent`
  okunur; `progress.board` yoksa ilk açılışta taşınır (`SAVE_VERSION` değişmez).

**Dosyalar:** yeni `systems/board.js`, `systems/dailies.js`,
`systems/contracts.js`, `systems/dungeon.js`, `systems/lairs.js`,
`ui/journal-ui.js`, `ui/contracts-ui.js`, `ui/hud.js`.
**Kabul:** Aynı gerçek günde iki kez ödül alınamıyor; 20 dakikalık oyun günü
geçişi ödülleri yenilemiyor; tek panelde tüm günlük/haftalık durum görünüyor.

### R3 — Ekonomi 2.0: ölçülen musluk ve sarnıç

**Sorun:** 78 bin altın/saat, 3 bin altınlık +10, 5 saatte tükenen sarnıçlar.
**Çözüm:**

1. **Telemetri:** `progress.economy = { earned, spent, bySource }`; her altın
   giriş/çıkışı tek `addGold`/`spendGold` yolundan geçer. `?debug=1` panelinde
   "altın/saat" ve "sarnıç oranı" gösterilir.
2. **Ölçekli basım:** `upgradeCost` kademeye ve seviyeye bağlanır; +10 maliyeti
   T1'de ~3 bin, T13'te ~250 bin altın olur. Başarısızlık cezası +8 sonrası
   korunur.
3. **Yeni sarnıçlar:** eşya onarımı (dayanıklılık yoksa bile "bakım" ücreti),
   kozmetik pelerin/nadirlik izi, unvan vitrini, pazar vergisi %5, lonca kasası.
4. **Pazar:** bot alımı oyuncu altını **yaratmasın**; bot bütçesi olsun ve
   alım yalnızca eşyanın değeri kadar "piyasa havuzundan" gelsin.
5. **İksir:** seviyeyle ölçeklenen fiyat (25 → 25 + 2×sv) ve sınırlı stok.

**Dosyalar:** `systems/forge.js`, `systems/market.js`, `systems/blessings.js`,
`game.js` (`addGold`), `ui/stats-ui.js`, `docs/BALANCE.md`.
**Kabul:** 60. seviyede 10 saatlik aktif oyunda bile anlamlı sarnıç kalıyor;
altın/saat ile sarnıç/saat oranı 1,5–3 aralığında; pazar botu net altın
yaratmıyor (ölçüm raporu).

### R4 — Sv60 sonrası: Miras seviyeleri

**Sorun:** 60'ta XP taşıyor ve ilerleme bitiyor.
**Çözüm:** Hesap bazlı **Miras** (1–30). 60. seviyede XP, Miras puanına dönüşür
(2.000 XP = 1 puan). Üç dal: **Savaş** (+hasar), **Dayanıklılık** (+can/zırh),
**Talih** (+altın/düşüş). Her dal 10 kademe, toplam 30 puan; seviye başına küçük
ve tavanlı bonus. Miras paneli stats paneline sekme olur.

- XP taşması biter: 60'ta `player.xp` Miras havuzuna akar, bar "Miras %x" gösterir.
- Mevcut kayıtlar `progress.revival = { level: 0, xp: 0 }` ile tamamlanır.

**Dosyalar:** yeni `systems/revival.js`, `core/player.js` (`gainXp`),
`ui/stats-ui.js`, `ui/hud.js`.
**Kabul:** 60'ta XP kaybolmuyor; Miras 10/20/30'da kalıcı bonus; kayıt uyumlu.

### R5 — Savaş 2.0: kesme, zayıf nokta, rol kimliği

**Sorun:** Bosslar dört skill'lik hasar döngüsü; oyuncu kararı "kaç veya vur".
**Çözüm:**

- **Kesme:** Boss'un büyük skill'i 1,2 sn "okuma çubuğu" gösterir; sersemletme
  veya sessizleştirme ile kesilirse 4 sn açık verir. Kesilemeyen skill'ler
  kırmızı çerçeveyle ayrılır.
- **Zayıf nokta:** Boss'un %66/%33 fazlarında 6 sn açılan çekirdek; doğru
  konumdan vurulursa %50 bonus hasar.
- **Rol kimliği:** Savaşçı kesme süresini uzatır, Okçu zayıf noktayı büyütür,
  Büyücü alan kontrolüyle telegraph'ı yavaşlatır, Şifacı grup kalkanı verir.
- **Telegraph çeşitleri:** halka, koni, çizgi, takip eden alan; her biri farklı
  kaçınma cevabı ister.

**Dosyalar:** `systems/world-boss.js`, `systems/boss-phases.js`,
`systems/abilities.js`, `systems/monster-ai.js`, `world/render.js`.
**Kabul:** `dev/verify-world-boss.mjs` kesme ve zayıf nokta için en az 8 yeni
kontrol; üç boss'ta en az bir kesilebilir skill.

### R6 — Kayıt dayanıklılığı ve performans

**Sorun:** Her avda kayıt; yedek 10 saniye öncesi; sahne yaratık dizisi büyüyor.
**Çözüm:**

1. `save()` yalnızca **kirli bayrak** varsa ve en fazla 10 saniyede bir yazar.
   `killMonster`, `receiveItem` gibi sıcak yollar `markDirty()` çağırır.
2. **Üç kademeli yedek:** `::backup1` (son iyi), `::backup2` (1 saat önce),
   `::backup3` (gün başı). Yazma başarısızsa yedekler korunur.
3. Kota denemesi: yazma öncesi `try/catch` + `QuotaExceededError` yakalanınca
   kullanıcıya "dışa aktar" önerisi.
4. Sahne yaratıkları için `sceneMonsters` haritası; `updateMonsters` yalnızca
   aktif sahneyi dolaşır.
5. `dev/bench.mjs`: 120 yaratık + 200 FX ile `update` süresini ölçer; eşik
   2 ms.

**Dosyalar:** `systems/save.js`, `game.js`, `dev/bench.mjs`.
**Kabul:** 5 dakikalık avda kayıt sayısı ≤ 30; yedekten geri yükleme testi
geçiyor; `bench` eşiğin altında.

### R7 — Çevrimdışı sefer (offline ilerleme)

**Sorun:** Tarayıcı oyunu kapatılınca hiçbir şey birikmiyor; dönüş nedeni zayıf.
**Çözüm:** Oyuncu kasabada çıkış yaptıysa, gerçek süreye göre en fazla **8 saat**
biriken "sefer" ödülü: altın, cevher, öz (nadir eşya/boss yok). Dönüşte tek
modal: "Yokken 3 saat 20 dk: +1.240 altın, +6 cevher". Aktif oynayışı geçersiz
kılmamak için oran saatlik gelirin %25'i ve tavanlı.

**Dosyalar:** yeni `systems/offline.js`, `game.js` başlangıç, `ui/hud.js`.
**Kabul:** 8 saatten fazlası birikmiyor; ödül yalnızca kaynak; kayıt uyumlu.

### R8 — Tek hasar modeli ve şeffaf stat dökümü

**Sorun:** Kritik/zırh formülleri çok yerde; oyuncu hasarının nereden geldiğini
göremiyor.
**Çözüm:**

- `systems/damage.js`: `damageBreakdown(player, target, context)` tek kaynak.
  Savaş, yetenekler ve stats paneli aynı fonksiyonu kullanır.
- Kritik tavanı tek yerde (`balance.js`), `critDamage` tavanı aşamaz.
- Stats paneline **"Hasar kaynakları"** tablosu: taban, ekipman, ustalık,
  rezonans, kutsama, hava, kodeks, Son Kale — toplamla eşleşen yüzdeler.
- İki "set" kavramı yeniden adlandırılır: `mastery` → **Uyum**, `sets` →
  **Takım**, `resonance` → **Kademe Uyumu**.

**Dosyalar:** yeni `systems/damage.js`, `game.js`, `systems/abilities.js`,
`ui/stats-ui.js`, `docs/BALANCE.md`.
**Kabul:** Paneldeki toplam çarpan, aynı koşulda vurulan hasarla ±%1 içinde;
kritik hasarı 2,2'yi geçemiyor.

### R9 — Arayüz sadeleştirme

**Sorun:** 34 düğme, 10 hedef yüzeyi, üç ayrı koleksiyon dili.
**Çözüm:** Üst bar dört ana eylem + Menü kuralı korunur; Menü içinde
**Tahta / Karakter / Dünya / Sistem** dört grubu. J ve C tek panelde birleşir;
Koleksiyon, Kutsama ve Ustalık tek "İlerleme" panelinde sekmelenir. HUD'da en
fazla iki hedef kartı (rehber + sefer).

**Dosyalar:** `index.html`, `ui/hud.js`, `ui/journal-ui.js`,
`ui/contracts-ui.js`, `styles-extras.css`.
**Kabul:** Ana ekranda aynı anda en fazla iki hedef kartı; menüde en fazla 16
satır; klavye kısayolları korunuyor.

### R10 — Sosyal simülasyon derinliği

**Sorun:** Botlar sohbet ve pazar dekoru; lonca tek oyunculu bir sayaç.
**Çözüm:** Haftalık **bot lonca sıralaması** (hasar, boss, zindan), oyuncunun
loncasıyla karşılaştırma; parti üyelerine rol (tank/şifacı/dps) ve boss'ta
otomatik rol davranışı; pazar fiyat endeksi (son 20 satışın medyanı) ve
"fırsat" rozetleri.

**Dosyalar:** `systems/bots.js`, `systems/clan.js`, `systems/market.js`,
`ui/clan-ui.js`, `ui/market-ui.js`.
**Kabul:** Lonca panelinde haftalık sıralama; parti rolü boss hasarını anlamlı
değiştiriyor; pazar endeksi kayıtlı.

### R11 — Erişilebilirlik ve mobil

**Sorun:** Canvas klavye odağı yok; dokunmatik gerçek cihazda denenmemiş.
**Çözüm:** Canvas'a `tabindex="0"`, `role="application"`, `aria-describedby`;
HUD durum değişimleri için `aria-live` bölgeleri; dokunmatik joystick boyutu ve
saydamlığı ayarı; tek elle oynanabilir saldırı/iksir düzeni; `prefers-reduced-motion`
zaten var, eksik animasyonlar bağlanır.

**Dosyalar:** `index.html`, `ui/touch.js`, `ui/settings-ui.js`, `styles-extras.css`.
**Kabul:** Klavye ile menü açılıp kapanıyor; ekran okuyucu can/altın/seviye
değişimini duyuruyor; dokunmatikte 44 px hedef.

### R12 — Render ve varlık bütçesi

**Sorun:** 4.618 satırlık render; 41 gradient; FX 160.
**Çözüm:** Statik zemin ve dekoru parça parça **offscreen canvas**'a önbellekle;
görünüm dışı nesneleri kırp; aynı renk/stildeki FX'leri tek yol üzerinden çiz;
gradient'leri nesne başına bir kez üret ve önbellekle; FX tavanını belgeyle
eşitle (120 / düşük 70). `dev/bench.mjs` ile kare bütçesi ölçülür.

**Dosyalar:** `world/render.js`, `world/tiles.js`, `dev/bench.mjs`.
**Kabul:** 1080p'de 120 yaratık + 200 FX ile render < 8 ms; bellek şişmesi yok;
görsel çıktı eşdeğer (önizleme karşılaştırması).

---

## 5. Yol haritası

| Sprint | İçerik | Süre | Neden önce |
|---|---|---|---|
| 0 | P0 düzeltmeleri: `dagger`, 20 dk günlük sıfırlanması, kill-save, yedek rotasyonu, 60 XP taşması, stats /21 | 1 gün | Düşük risk, yüksek algı |
| 1 | R1 Kadim Alan + R2 tek Tahta | 2–3 gün | İçerik ve ritim aynı anda düzelir |
| 2 | R6 kayıt/performans + R8 hasar modeli | 1–2 gün | Sonraki dengeyi ölçülebilir kılar |
| 3 | R3 ekonomi + R4 Miras | 2 gün | 60 sonrası ve altın anlamı |
| 4 | R5 savaş + R7 offline | 2 gün | Derinlik ve dönüş nedeni |
| 5 | R9 arayüz + R10 sosyal + R11 erişilebilirlik + R12 render | 2–3 gün | Cila ve geniş kitle |

Her sprint sonunda: `node --check`, ilgili `dev/verify-*.mjs`, `dev/sim.mjs`,
`?debug=1` konsol kontrolü ve kayıt göç testi.

---

## 6. Dış araştırma ve tasarım gerekçeleri

- **İkincil hedefler zarar verebilir.** 27.000+ oyuncuyla yapılan A/B testleri,
  ana döngüyü desteklemeyen yan görevlerin bazı oyuncuları erken bırakmaya
  ittiğini gösteriyor. Bu yüzden R2 ve R9, hedef sayısını azaltıp ana döngüye
  bağlıyor. — Andersen et al., *On the Harmfulness of Secondary Game
  Objectives*: http://www.ccs.neu.edu/home/scooper/index_files/pub/andersen2011harmfulness.pdf
- **Günlük görevler hem motivasyon hem yük.** Oyuncular günlükleri "görev" kadar
  "zorunluluk" olarak da yaşıyor; esnek tamamlama penceresi öneriliyor. —
  Dickey et al., *Daily Quests or Daily Pests?*: https://dl.acm.org/doi/10.1145/3549489
- **Uzun vadeli hedef + erişilebilir adımlar.** Olgun oyuncuda tazelik ve
  görünür bir son hedef tutundurmayı artırıyor. — Google Play, *Games that
  retain*: https://services.google.com/fh/files/misc/final_games_that_retain_research_medium.pdf
- **İçerik yeniden kullanımı.** Aynı alanları değiştiriciler ve artan zorlukla
  yeniden sunmak, yeni içerik yazmadan çeşitlilik üretiyor. — Project Horseshoe
  2019: https://www.projecthorseshoe.com/reports/featured/Project_Horseshoe_2019_report_section_3.pdf
- **Altın enflasyonu.** Musluk/sarnıç dengesi ölçülmeli; tek doğru oran yok,
  oyun testiyle ayarlanmalı. — Machinations: https://machinations.io/articles/what-is-game-economy-inflation-how-to-foresee-it-and-how-to-overcome-it-in-your-game-design
  · Lostgarden değer zincirleri: https://lostgarden.com/2021/12/12/value-chains/
- **Çevrimdışı ilerleme.** Tavanlı, kaynak bazlı yaklaşım; örnek olarak
  *Egg, Inc.* 2 saat tavanı. — Kongregate: https://blog.kongregate.com/the-math-of-idle-games-part-iii/
- **localStorage.** Tipik 5 MiB kota, senkron yazma, `QuotaExceededError`;
  sürümleme, yedek ve dışa aktarma önerilir. — MDN:
  https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- **Canvas 2D.** Görünüm dışı kırpma, statik katman önbelleği, parçacık tavanı,
  durum değişimi azaltma. — MDN: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas

---

## 7. Hemen düzeltilebilecek maddeler (P0, düşük risk)

1. `kind: 'dagger'` → geçerli bir tür (`sword` veya `mace`) ya da yeni `dagger`
   silah türü + bir sınıfa ekleme. En hızlısı: iki eşyayı `sword`/`mace` yapmak.
2. Günlük/sözleşme/arena/in sayaçlarını `realDayKey()`'e bağlamak; oyun günü
   yalnızca ışık ve hava için kalsın.
3. `killMonster` sonundaki `save()` çağrısını kaldırıp `markDirty()` koymak.
4. Yedekleri dönen üç anahtara ayırmak; yazma başarısızsa eskisini korumak.
5. 60. seviyede `player.xp`'i sıfırlayıp "Miras" havuzuna yönlendirmek (R4'ün
   küçük ön adımı) veya en azından barı "MAKS" göstermek.
6. `stats-ui.js` "21" → `uniqueBossCount`/37; `docs/REVAMP.md` FX 120 → 160
   (veya kodu 120'ye çekmek); GDD yetenek sayısını 7'ye güncellemek.
7. Dinlenme çipinde 1 dakikanın altını "az kaldı" olarak göstermek.

---

## 8. Ölçüm ve kabul

Her revizyon için ortak kapılar:

- `node --check` (değişen her dosya)
- İlgili `dev/verify-*.mjs` + `dev/sim.mjs` (SIM_OK)
- `?debug=1` ile konsol temizliği ve 60 saniyelik FPS örneği
- Kayıt göç testi: eski kayıt → yeni sürüm → ilerleme korunuyor
- Ekonomi: 60. seviyede 1 saatlik ölçümde altın/saat ve sarnıç/saat raporu
- İçerik: 38–60 bandında en az üç farklı tekrar edilebilir hedef

**Başarı tanımı:** 60. seviyeye ulaşan oyuncu, "bugün ne yapacağım" sorusunun
cevabını tek panelde buluyor; 10 saat sonra bile harcanacak altın ve geliştirilecek
bir şey kalıyor; hiçbir "günlük" ödül 20 dakikada yenilenmiyor.

---

## 9. Uygulama durumu (29 Kasım 2026)

Bu planın ilk fazı uygulandı. Aşağıdakiler kodda ve doğrulamalarda geçiyor.

### Sprint 0 — P0 düzeltmeleri (tamamlandı)

1. **Hançerler kuşanılabilir.** Okçu `weaponKinds` listesine `dagger` eklendi;
   "Donuk Diş" ve "Ay Dişi" artık gerçek bir sınıfa ait (`classes.js`).
2. **"Günlük" gerçek güne bağlandı.** Yeni `js/systems/daykey.js`
   (`realDayKey`, `daySeed`). Günlük görevler, sözleşmeler, Kadim Arena ve gizli
   inler artık gerçek takvim gününde bir kez yenilenir; giriş serisi ve dünya
   bossu bonusu da aynı anahtarı kullanır. 20 dakikalık oyun günü yalnızca
   ışık/gece/hava için kaldı.
3. **Av başına kayıt kaldırıldı.** `killMonster` artık `markDirty()` çağırıyor;
   disk yazımı 10 saniyelik otomatik kayıtta toplanıyor (60 sn'de bir tam kayıt
   emniyet ağı).
4. **Üç kademeli yedek.** `save.js` `::backup1` (son iyi), `::backup2` (saatlik),
   `::backup3` (ondan önceki saatlik) tutar; bozuk yedek atlanır, kota hatası
   "dışa aktar" önerisiyle raporlanır.
5. **Sv 60 XP taşması bitti.** XP tavanı kırpılır; HUD ve stat paneli "MAKS"
   gösterir.
6. **Doküman/arayüz uyumu.** Stats "Av koleksiyonu" artık `HUNT_SPOTS.length`
   kullanıyor; GDD/REVAMP FX ve yetenek sayıları kodla eşitlendi; dinlenme çipi
   1 dakikanın altında saniye gösteriyor.
7. **Simülasyon oyunla hizalandı.** `dev/sim.mjs` gerçek `mitigation()`
   formülünü ve yaratığın kendi seviye aralığını kullanıyor → **SIM_OK**.

### R1 — Kadim Alan 38–60 bölgesi (tamamlandı)

- 9 av alanı üç bantta: Eşik 38–44 (3), Çekirdek 45–52 (3), Boş Taht 53–60 (3).
- 4 yeni arketip (`runeGuard`, `voidRift`, `ancientPriest`, `shadowTwin`) ve
  bölge boss'u `throneWarden` (Boş Taht Bekçisi).
- 9 yeni benzersiz eşya; hepsi geçerli silah türlerinde veya zırh yuvasında.
- 9 yeni alan boss'u; "Boş Taht Mührü" alanı 60. seviye bekçiyi çağırıyor.
- `dev/verify-map.mjs` artık `spotsFor('sanctum').length === 9` ve üç bandı
  doğruluyor.

### R2/R6 çekirdeği (kısmen)

- Gerçek gün anahtarı tüm günlük tüketicilere bağlandı (R2'nin en kritik yarısı).
- Kayıt dayanıklılığı ve yedek rotasyonu tamamlandı (R6'nın 1–3. maddeleri).
- **Kalan:** tek "Tahta" paneli, haftalık hedeflerin tahtaya taşınması, sahne
  başına yaratık haritası ve `dev/bench.mjs`.

### Üçüncü tur — tutarlılık düzeltmeleri (tamamlandı)

1. **Gizli in günü artık kalıcı.** `progress.js` gün anahtarını metin olarak
   korur; sayfa yenilemesi günlük in kilidini sıfırlamaz.
2. **Pazar kapalı devre ve kalıcı.** Havuz/satış günlüğü kayda girer; zamanla
   altın basan `dt * 2` akışı kaldırıldı. Dolu çantayla alım reddedilir.
3. **Botlar ve parti kalıcı.** Sabit `bot_0…bot_8` kimlikleri, seviye/altın/
   takas stoğu ve parti kayda yazılır; yenilemede bot kasası sıfırlanmaz.
4. **Başka sahnedeki bot hedef alınmaz.** Yaratık hedef seçimi `sceneId`
   eşleşmesi ister.
5. **Günlük bildirim tekrarı bitti.** Tamamlanan görev `notified` listesine
   girer; ödül alınana kadar her avda aynı toast atılmaz.
6. **Sözleşme metni hedefle eşleşir.** "12 yaratık" yerine ölçeklenen hedef
   (ör. Sv60'ta 21) yazılır; ödül de seviyeyle büyür.
7. **Kript günlük ödülü sınırlı.** Evrim kristali ve kaliteli eşya günde ilk
   temizlikte verilir; sonraki temizlikler altın/XP ile kalır.
8. **Kritik tavanı ve seviye eğrisi hizalandı.** Taban 2,2'yi aşmaz; XP eğrisi
   Sv50-60'ta seviye başına ~18 öldürmeye çıkar (13 ekipman kademesine nefes).
9. **Arayüz/araç.** Av Günlüğü menüye taşındı, canvas klavye odağı kazandı,
   çanta sabitleri `INVENTORY_SIZE`'a bağlandı, doğrulama testi deterministik.

Yeni kapı: `node dev/verify-consistency.mjs` (33 davranış/kaynak kontrolü).

### Dördüncü tur — R4 Miras (tamamlandı)

1. **Sv60 XP artık kaybolmuyor.** Her 2.000 XP 1 Miras puanına dönüşür; HUD
   Sv60'ta "Miras x/30" ve puan sayısını gösterir.
2. **Üç dal, 30 puan.** Savaş (+%12 saldırı), Dayanıklılık (+%14 can / +%8 zırh),
   Talih (+%25 altın / +%10 malzeme düşüşü) 10'ar kademe.
3. **Stat panelinde harcama.** Miras bölümü puanı tek tıkla harcar, `recalcStats`
   ve kayıt anında çalışır; tavan/sıfır puan düğmeleri kilitlenir.
4. **Eski kayıt göçü.** Sv60 kayıtlarındaki birikmiş XP ilk yüklemede havuza
   aktarılır; `seeded` bayrağı ikinci kez dönüşümü engeller.
5. **Düşüş bonusu.** `rollMaterials(monster, bonusPct)` Talih bonusunu malzeme
   şansına uygular; altın bonusu av altınına girer.

Yeni kapı: `node dev/verify-revival.mjs` (31 kontrol).

### Beşinci tur — R5 boss kesme (kısmen)

- Dünya bossunun büyük skill'leri artık **cast bar** gösterir; barın altında
  "kesilebilir / kesilemez" etiketi vardır.
- Kesilebilir skill sersemletmeyle bozulursa kuyruk iptal edilir, 4 saniyelik
  **açık pencere** açılır ve boss %50 fazla hasar alır.
- "Kara Milisler" kesilemez (kırmızı bar); böylece her skill aynı cevabı vermez.
- Cast bar yalnızca arenada çizilir; kasaba sızıntısı sahne etiketiyle engellenir.

**Kalan R5:** zayıf nokta çekirdeği, doğru konumdan vurma bonusu ve sınıf rol
kimlikleri (savaşçı kesme süresi, okçu zayıf nokta, büyücü telegraph yavaşlatma,
şifacı grup kalkanı).

### Altıncı tur — tam denetim (tamamlandı)

1. **Sahne sızıntısı partide de vardı.** `nearby`/`invite` yalnızca mesafeye
   bakıyordu; boss arenasındaki bot kasabadaki oyuncuya davet edilebiliyordu.
   Davet listesi ve davet artık `sceneId` eşleşmesi ister.
2. **Stat paneli saldırı hızını iki kez sayıyordu.** `stats.speed` zaten beceri
   bonusunu içeriyor; satır ayrıca `skills.attackSpeedPct` ekliyordu.
3. **Tahmini DPS kritik hasarını eksik gösteriyordu.** Sabit `0.85` yerine
   savaşın kullandığı `critMultiplier` kullanılır; panel ile hasar formülü
   aynı kaynağa bağlandı.
4. **Altın hedefleri eksik sayıyordu.** Günlük "altın topla" ve sözleşmeler
   yalnızca av/pazar satışını görüyordu. `Game.addGold`/`trackGold` tek kapı
   oldu; eskici, zindan, arena, olay ve dünya bossu geliri de sayılır.
5. **Belgeler koda uyduruldu.** GDD'deki "60 kesin üst sınır değil" ve tek
   `::backup` ifadeleri Miras/üç kademeli yedekle güncellendi; boss cast ve
   kesme penceresi GDD/BALANCE tablolarına eklendi.

### Yedinci tur — denge ve radar (tamamlandı)

1. **Son boss ödül inversiyonu.** Boş Taht Bekçisi (Sv60) 9.600 XP veriyordu;
   Sv38 Donmuş Hükümdar 12.000. Yani oyunun son hedefi, 22 seviye altındaki
   boss'tan az ödüllendiriyordu. XP 21.000'e (XP/can 0,155 → 0,34), altın
   2.800–4.000 aralığına çıkarıldı; artık sıralamada en üstte.
2. **Demirci geç oyunda sarnıç değildi.** Ölçülen altın akışı Sv60'ta
   125.000–185.000/saat (sim rastgele eşya ürettiği için koşular arasında
   değişir) iken +10 denemesi ~4.800 altın (2 dakikalık av) tutuyordu.
   `forgeTier()` eklendi: eşya seviyesi 20'de ×1,45, 40'ta ×1,9, 60'ta ×2,35.
   +10 maliyeti Sv60'ta 20.773 altın (~7–10 dk av), efsun 3.408/6.815, evrim
   17.000 altın oldu. Erken oyun fiyatları değişmedi (+1: 107 altın).
3. **Radar çevrimiçi oyuncuları gösterir.** Minimap artık aynı sahnedeki
   gerçek oyuncuları yeşil noktayla çizer; online katman haritada görünür.
4. **Parti paneli metni dürüstleşti.** "Yakında oyuncu yok" yazan ipucu,
   çevrimiçi oyunculara sağ tıkla mesaj atılabildiğini ve çevrimiçi grup
   davetinin henüz olmadığını söylüyor.

Yeni kapılar: `verify-consistency` 40 kontrol (boss XP/can alt sınırı, son
boss sıralaması, demirci/efsun/evrim kademe ölçeklenmesi).

### Sekizinci tur — savaş okunabilirliği (tamamlandı)

1. **Yaylı saldırı görseli ile isabet alanı uyuşmuyordu.** `volley` telegraph'ı
   ekrana bir **şerit** çiziyordu, ama hasar yalnızca menzile bakıyordu: boss'un
   **arkasında** duran oyuncu da tam hasar alıyordu. Görsel "kaç" derken oyun
   "vuruldun" diyordu.
   - Yeni `volleyHits(caster, baseAngle, target)` ve `VOLLEY_SPREAD = 0.42 rad`
     (`systems/monster-ai.js`); hasar artık koni içinde.
   - Telegraph da aynı koniyi çiziyor; iki taraf tek sabiti paylaşıyor.
2. **Hücum telegraph'ı kısaydı.** `charge` şeridi sabit 320 px çiziliyordu,
   gerçek hücum 340–360 px. Artık `monster.chargeRange` kullanılıyor.

Yeni kapılar: `verify-consistency` 45 kontrol (koni önü/arkası/menzil dışı/kenar).

### Dokuzuncu tur — hayatta kalma ölçümü (tamamlandı)

1. **Sim yalnızca "ne kadar hızlı öldürüyorum"u ölçüyordu.** Gelen hasar ve
   dayanma hiç hesaplanmıyordu; bu yüzden "Sv50'de oynanabilir mi?" sorusu
   ölçümsüzdü. `dev/sim.mjs` artık yaratık DPS'i, TTD (ölüm süresi) ve
   **dayanma = TTD/TTK** sütunlarını basıyor.
2. **Sim'in tehlike değerleri uydurmaydı.** Bantlar 4/4.6 gibi hiçbir sahnede
   bulunmayan `danger` kullanıyordu; artık gerçek sahne değerleri (1 / 1.5 /
   2.15 / 3.1 / 3.6). Bu, geç bantların olduğundan daha zor görünmesini de
   düzeltti.
3. **Ölçüm eşikleri.** `dayanma < 1` → SIM_FAIL, `< 2,5` → uyarı. Bugünkü
   tablo: erken oyun 4,7–4,9; Sv30 2,9; Sv40 1,5; Sv50 1,3; Sv60 2,1.
4. **İki yıldız yaratık kırpıldı.** `voidRift` vuruşu 112 → 98, `shadowTwin`
   124 → 110; 44–60 bandında av başına dayanma 1,15 → 1,28 ve 1,78 → 2,1 oldu.
   Daha büyük bir indirim bilinçli olarak yapılmadı: metrik kaçınma/iksir/
   yetenekleri saymıyor, körlemesine düşürmek oyunu tehlikesiz yapardı.

### Onuncu tur — sürdürülebilirlik, cast bar, menü (tamamlandı)

1. **İksir ekonomisi ölçütsüzdü.** Sim'e `iksir/av` ve `iksir/saat` sütunları
   eklendi (net hasar × TTK ÷ %38 can, savaş içi yenilenme düşülerek). Ölçüm:
   Sv30'dan sonra av başına 0,9–2,3 iksir gerekiyor, damla ise %10'du. Damla
   **%14**'e çıkarıldı (tek sabit: `POTION_DROP_CHANCE`), sim bu sabiti okuyor.
2. **Bölge boss'ları da cast bar gösterir.** `monster-ai` büyük saldırı
   telegraph'ı başlarken `monster.cast` yazıyor (Yer Sarsıntısı, Hücum, Alan
   Patlaması, Yaylı Salvo, Hiddet Sıçrayışı). Sersemletmeyle kesilirse bar
   kapanıyor, "KESİLDİ" geri bildirimi ve kısa açık pencere cezası uygulanıyor.
   Çizim tek yerde: `drawBossCastBar` artık tüm boss'larda çalışır.
3. **Menü dört gruba indi.** Hedefler / Karakter / Dünya / Sistem. Üst barda
   yalnızca sık kullanılan dört eylem kalıyor (pazar, grup, çanta, menü);
   günlük de menüye taşındı ve J kısayolu etikette görünüyor.

Yeni kapılar: `verify-consistency` 48 kontrol (bölge boss cast bar'ı, cast bar'ın
tüm boss'larda çizilmesi, menüde dört grup).

### On birinci tur — zayıf nokta (tamamlandı)

R5'in kalan yarısının ilk parçası: büyük dövüşlerde "kaç ya da vur" yerine
konumlanma kararı.

1. **Yeni saf modül** `systems/weakpoint.js`: `weakPointCore`, `weakWindowOpen`,
   `openWeakPoint`, `isWeakHit`. Sabitler: pencere 6 sn, hasar ×1,5, erişim
   70 px.
2. **Faz değişimi çekirdeği açar.** `updateBossPhases` her faz tetiklenmesinde
   `openWeakPoint` çağırır ve sohbete "Zayıf nokta 6 sn açık" yazar.
3. **Hasar tarafı.** `hitMonster` çekirdekten gelen vuruşu ×1,5 çarpar;
   "ZAYIF NOKTA" yazısı ve halka efekti basar.
4. **Okunabilirlik.** Boss çiziminde çekirdek, kalan süre sayacıyla birlikte
   parlar (dünya bossunda değil; orada kesme penceresi var).
5. **Yön şartı.** Sadece mesafeye bakmak yanıltıcıydı (çekirdek gövdeye yakın
   olduğu için önden vuran da menzile giriyordu); artık oyuncu boss'un baktığı
   yönün tersinde olmak zorunda.

Yeni kapılar: `verify-consistency` 56 kontrol (pencere kapalı/ön/arka/kapanış,
faz tetiklemesi, ön taraftan bonus verilmemesi).

### On ikinci tur — dünya bossu çekirdeği ve erişilebilirlik (tamamlandı)

1. **Dünya bossu öfkesi artık cevapsız değil.** %25 canın altında boss
   öfkelenip gelen hasarı yarıya indiriyordu; oyuncunun yapabileceği tek şey
   daha uzun süre vurmaktı. Öfke anında sırt çekirdeği 6 sn açılıyor
   (`openWeakPoint`), yani "%50 az hasar"ın panzehiri konumlanmak. Kesme
   penceresi (4 sn, ×%50) ayrıca duruyor.
2. **Can/mana çubukları ekran okuyucuya açıldı.** `role="progressbar"`,
   `aria-valuemin/max/now` ve her yenilemede güncellenen `aria-valuetext`
   ("1240 / 1500 can"). Seviye ve altın rozetleri `aria-live="polite"`.

Yeni kapılar: `verify-consistency` 59 kontrol (öfke çekirdeği, çubuk rolleri,
yüzde güncellemesi).

### On üçüncü tur — zindan ekonomisi, parti listesi, sohbet komutları (tamamlandı)

1. **Kript ceza gibiydi.** Kat ve bitirme ödülleri sabitti: Sv60 bir tam
   temizlik ~5.500 XP veriyordu, açık dünya aynı sürede ~130.000 XP. Yeni
   `kryptScale(level)` (XP `1+0,4×Sv`, altın `1+0,05×Sv`) ve `kryptRunReward()`
   ile koşu başına ~134.000 XP / ~13.800 altın: açık dünyanın %79–%117'si.
   Altın bilinçli olarak daha az büyür; ×25 altın saatte 900.000'e çıkıyordu.
2. **Sim'e zindan tablosu.** `dev/sim.mjs` artık her bant için XP/altın
   oranını basıyor ve Sv30+ için <0,45 oranını **SIM_FAIL**, >2,2 oranını
   uyarı sayıyor. Varsayım (3 kat × 110 sn) tabloda açıkça yazıyor.
3. **Parti panelinde çevrimiçi oyuncular.** Sunucudan gelen gerçek kişiler
   listelenir: seviye, sınıf, mesafe, "Çevrimiçi" rozeti ve **Mesaj** düğmesi
   (`dmUI.open`). Grup/takas hâlâ ağda yok ve düğme sunulmuyor.
4. **Sohbet komutları.** `/zaman`, `/kim`, `/zar [yüz]`, `/konum`, `/yardim`
   yerel yanıtlanır; sunucuya gitmez (döngü ve flood yok).

5. **Yardım ekranı yeni savaşı anlatıyor.** "Savaş okuma" (cast bar, kesme,
   zayıf nokta, dünya bossu öfkesi) ve "Sohbet komutları" bölümleri eklendi;
   oyuncu yeni mekanikleri denemek için belge okumak zorunda değil.

6. **Düşük can duyurusu.** Görünmez `#sr-alerts` (`aria-live="polite"`) can
   %30'un altına indiğinde "Can düşük: X / Y. İksir iç (R)." okur; 6 saniyede
   bir sınırlandı ve can toparlanınca "Can toparlandı." der.

Yeni kapılar: `verify-consistency` 70 kontrol, `sim.mjs` zindan tablosu.

### On dördüncü tur — demirci atölyesi (tamamlandı)

1. **Demircide bedava risk yoktu.** +8 sonrası başarısızlık yalnızca bir
   seviye düşürüyor, alt kademelerde ise hiçbir kalıcı kayıp olmuyordu.
   Artık **başarısız her basım eşyayı kırar**; eşya çantadan veya kuşanılmış
   slottan silinir, statlar yeniden hesaplanır ve sohbet bunu duyurur.
2. **Mühür ekonomisi.** Yeni malzeme **Örs Mührü** (`materials.ward`): normal
   yaratıkta %0,2, elitlerde %0,8, bosslarda %4. Kırılma anında otomatik
   harcanır ve eşyayı kurtarır; başarılı basımda boşa gitmez.
3. **Güvenli Basım.** Kırılmayı tamamen satın alan mod: +%60 altın, +1 cevher,
   başarı şansı −12 puan (taban %20). Risk almak istemeyen oyuncu için gerçek
   bir seçenek, ama serbest değil.
4. **Toplu eritme.** Çantadaki basılmamış sıradan/sıradışı eşyalar tek tıkla
   öze çevrilir; nadir, basılmış ve evrimleşmiş eşyalara asla dokunulmaz.
5. **Risk okunabilirliği.** Basım düğmesi artık "Başarı %X · kırılma %Y"
   yazıyor, mühür sayısı ve sonraki kademenin stat farkı panelde görünüyor.
   Kuşanılmış eşyada korumasız basım onay ister.

Yeni kapı: `dev/verify-forge.mjs` — 38 kontrol (kırılma, mühür, güvenli basım,
kuşanılmış eşya, toplu eritme, kayıt göçü, arayüz bağlantıları).

**Oyun içi onay diyaloğu.** `window.confirm` dört yerde (karakter sıfırlama,
riskli basım, eşya eritme, kayıt içe aktarma) tarayıcının kendi kutusunu
sekmenin üstünde açıyordu; oyun odağından çıkılıyordu. Yeni `js/ui/dialog.js`
aynı Promise sözleşmesini HUD katmanında çiziyor: `--ui-scale` ile ölçeklenen
kart, `default/warn/danger` tonları, Enter/Escape/Tab, odak tuzağı ve geri
dönüş, sıraya giren istekler. Diyalog açıkken klavye yakalama fazında
durdurulduğu için hareket/yetenek kısayolları arkada çalışmıyor. Yıkıcı
işlemlerde odak "Vazgeç"te başlar.

**Örs animasyonu.** Basım artık sonucu önceden göstermiyor: çekiç 620 ms
savrulur, oyuncunun kendi eşyaları çevrede dönen bir "kader çarkı" oluşturur,
çekiç örse indiği anda basım çözülür ve sonuç damgalanır (altın patlama /
mavi mühür / kırmızı kırılma). Kıvılcımlar merkezden fışkırır, örs ve çekiç
SVG'dir; sesler `anvilWind`, `anvil`, `anvilWin`, `anvilWard`, `anvilBreak`
olarak WebAudio'da üretilir. `reducedMotion`/`lowFx` açıksa animasyon atlanır
ve basım anında çözülür. Pencere kapatılırsa animasyon iptal olur.

### Kalanlar

R3'ün telemetri/yeni sarnıç kısmı, R5'in zayıf nokta/rol kimliği kısmı, R7
(çevrimdışı sefer), R8 (tek hasar dökümü), R9 (arayüz sadeleştirme), R10 (sosyal
derinlik), R11'in kalan erişilebilirlik maddeleri ve R12 (render bütçesi) yeni
sistem/feature işi olarak duruyor. Bölüm 5'teki sıra geçerlidir.

---

## Tur notu — Efsun kademeleri, kilit ekonomisi ve taş sökme bedeli (R55–R56)

**Efsun ayrı katman oldu.** `item.enchants` dizisi `{ id, stat, tier, value, locked }`
tutuyor; `getItemStats`, `itemEffectsList`, `computeItemValue` ve
`equipmentTotals` bu katmanı ayrı topluyor. Böylece yeniden efsunlama yalnızca
efsunu değiştiriyor, eşyanın kendi statlarına dokunmuyor. En fazla iki efsun.

**T1–T10 kademesi.** Kademe ağırlıklı zar ile seçiliyor (T1 %32 → T10 ~%0,8);
değer kademeden türetiliyor ve T10 her stat için tavan. Saldırı efsunu T10'da
bile 11 (Sv60'ta ~37); T4 taş 22 saldırı verdiği için efsun taşın yerini tutmuyor.

**İki ayrı malzeme.** `Efsun Tozu` yeni efsun ekler; yeni `Efsun Mürekkebi`
(`ink`) yalnızca yeniden efsunlar. `Kilit Mührü` (`lock`) bir efsunu korur:
kilitlemede 1, kilitli efsun varken her yeniden efsunda 1 harcanır. İki efsunun
ikisi birden kilitlenemez; kilit olmadan yeniden efsun tüm efsunları değiştirir.
Düşüş: mürekkep normal %0,6 / elit %5 / boss %35; kilit normal %0,08 / elit
%0,5 / boss %2.

**Taş sökme artık bedelli ve kayıplı.** `unsocketCost` seviye, + basım ve taş
kademesiyle büyüyor (Sv20 T1 ~3.150, T4 ~23.400 altın). Sökülen taş parçalanıyor,
keseye dönmüyor; yuva seçimi kalıcı bir karar. Arayüz sökmeden önce bedeli ve
kaybı bir `danger` diyaloğuyla onaylatıyor. `meltItem` taşları hâlâ geri veriyor
ama eşyayı tamamen yok ediyor.

**Kapı.** `dev/verify-enchant.mjs` — 69 kontrol: kademe dağılımı ve tavan,
iki efsun sınırı, kilit harcaması, kilitli efsunun değişmemesi, eksik malzemede
hiçbir şey harcanmaması, taş sökme bedeli/kaybı, eski kayıt göçü ve arayüz
bağlantıları. Tüm mevcut kapılar geçiyor; `verify-online` bu turda canlı WS
sunucusuna bağlanamadığı için çalıştırılamadı (kod değişikliğiyle ilgisi yok).

## Tur notu — Demirci etiketleri ve efsun paneli (R57)

**Hata.** Demirci eşya detayında ve efsun satırlarında stat simgesi olarak
`STAT_META[...].icon` doğrudan yazılıyordu. O alan bir SVG adıdır (`crit`,
`attack`, `hp`), emoji değil; bu yüzden satırlar "crit Kritik Vuruş Şansı" gibi
okunuyordu. Aynı hata `itemEffectsList` dışındaki stat yollarında (pazar
`itemStatsLine`) da vardı. Artık bütün stat satırları `icon()` ile SVG basıyor,
pazar listesi kısa etiket (KRİ/SAL/CAN) kullanıyor. Etki efsunları emoji
kullandığı için `enchantList` her satıra `iconName` alanı ekledi: SVG adı varsa
SVG, yoksa emoji çizilir.

**Efsun paneli geliştirmesi.** Her efsun satırı artık kademe çubuğu (10
bölme), T10 tavanı (`enchantMaxValue`) ve stat açıklaması taşıyor; panelin
altında efsunların eşyaya toplam katkısı ve T6+ gelme şansı yazıyor. Kademe
olasılıkları `enchantTierOdds()` ile koddan okunuyor, arayüzde elle yazılmıyor.
Denge değişmedi: değerler, ağırlıklar, malzeme ve kilit ekonomisi aynı.

**Kapı.** `dev/verify-enchant.mjs` 69 → 81 kontrol: `iconName` ayrımı, T10
tavanı, açıklama, olasılık toplamı ve arayüzde ham simge adı kalmadığı
regresyon olarak kilitlendi. Tüm kapılar geçiyor (`verify-online` dahil);
`dev/sim.mjs` bu koşuda `SIM_OK`.

## Tur notu — Savaş hissi ve kombo döngüsü (R58)

**Sorun.** Otomatik vuruşlar tek bir profilden geliyordu: aynı yay, aynı ağırlık,
sabit `0.18` sn'lik savurma ve tek `hit` sesi. Oyuncu zincirde ilerlediğini
hasar sayısından başka bir şeyle hissetmiyordu; döner/ağır vuruş diye bir şey
yoktu.

**Çözüm.** `js/systems/combo.js` dört adımlı bir zincir tanımlıyor (düz kesik,
ters kesik, döner vuruş, yükselen darbe) ve beşinci vuruşu bitirici sayıyor.
Adımlar sırayla daha geniş yay, daha büyük yarıçap, daha uzun savurma, daha
fazla sarsıntı ve daha uzun vuruş donması taşıyor. Silah profili (kılıç yay,
balta geniş yay, topuz temas patlaması, yay ok, asa mermi) aynı modülde ve adım
ağırlığıyla çarpılıyor; böylece "her komboda farklı vuruş" hem yakın dövüşte
hem menzilde görünüyor. Döner vuruş ve bitirici, çizim tarafında yeni `swirl`
efektiyle hedefin çevresinde ikinci bir yay açıyor; menzilli silahlarda ikinci
bir iz gönderiliyor. Savurma için üç yeni prosedürel ses (`swing`, `swingHeavy`,
`finisher`) eklendi. Gövde animasyonu artık `attackAnimMax`, `swingArc` ve
`swingRadius` okuyor; geniş adımlarda soluk bir art iz çiziliyor.

**Denge.** Hasar formülü, kombo çarpanı (%6/adım, tavan x1.30), bitirici koşulu
(`combo.stacks === 4`) ve yetenek hasarları değişmedi. Yeni katman yalnızca
görsel, işitsel ve geri bildirim; `dev/sim.mjs` `SIM_OK` veriyor.

**Düzeltmeler (denetim turu).** Entegrasyonda dört tutarsızlık bulundu ve
giderildi: (1) bitiriciden sonra zincir sayaçı bir adım kayıyordu, artık sayaç
sıfırlanıp düz kesikten devam ediyor; (2) yetenek ve `noFx` vuruşlar önceki
adımın 0.30 sn'lik geniş yayını miras alıyordu, her vuruş animasyon alanlarını
(`attackAnimMax`, `swingArc`, `swingRadius`, `swingDir`) sıfırlıyor; (3) gövde
savurma yönü `swingSide`, efekt yayı `step.dir` kullandığı için ters
düşebiliyordu, ikisi de `swingDir` üzerinden aynı kaynaktan besleniyor; (4)
kombo penceresi (5 sn) kapanınca adım etiketi bayatlıyordu, `refreshCombo`
`comboStep` ve `strikeCount` alanlarını sıfırlıyor. Ayrıca gövde yayı tam
daireye dönmesin diye 1.1 rad'de sınırlandı ve HUD bitirici sınıfını adımın
`finisher` bayrağından okuyor.

**Kapı.** `dev/verify-combat.mjs` — 53 kontrol: döngü sırası, adımların
yay/yarıçap/süre/sarsıntı/donma bakımından birbirinden farklı olması, bitiricinin
en ağır adım olması, silah profilleri, `swirl`/ikinci iz kuralları, ses ve HUD
bağlantısı, yukarıdaki dört tuzağın regresyonu ve hasar formülünün değişmediği.
Bu turda tüm kapılar geçti (`verify-combat` 53, `verify-consistency` 70,
`verify-enchant` 81, `verify-forge` 50, `verify-improvements` 60,
`verify-dialog` 22, `verify-online` 20); `dev/sim.mjs` `SIM_OK`.

## Tur notu — Dünya bossu takılması (R59)

**Ölçüm.** `dev/bench-world-boss.mjs` arena savaşını tarayıcısız ölçüyor:
21 bot, gerçek `WorldBossSystem` ve `castAdds` döngüsü. İlk ölçümde 30 yardımcı
çağrısı sonunda **90 canlı yaratık** birikmişti; bot AI maliyeti 0,061 ms/kare,
oyuncu kasabadayken bile 0,036 ms/kare idi. Asıl sorun botlar değil, sınırsız
biriken yardımcılardı: her biri AI + çizim + isim/status çizimi üretiyor.

**Kök nedenler.** (1) `castAdds` her çağrıda 3 yardımcı ekliyor, hiçbir sınır
veya ömür yok. (2) Ölen yardımcı `summonedBy` taşıdığı hâlde `respawnMonster`
ile 8–16 sn sonra yeniden doğuyor; arena nüfusu hiç azalmıyor. (3) `bots.update`
dünya bossu dalında LOD'u atlıyor ve 21 bot her karede tam AI çalıştırıyor;
yuva indeksi her bot için `indexOf` ile O(n) aranıyordu. (4) Hasar tablosu her
0,3 sn'de `innerHTML` ile yeniden kuruluyordu.

**Düzeltmeler.** `WORLD_BOSS_ADD_CAP = 6`, `WORLD_BOSS_ADD_LIFE = 45` sn,
0,5 sn'de bir `pruneAdds`, yardımcılarda `respawnTimer = Infinity` ve
`despawnAt`; `monster-ai` ölü `summonedBy` yaratığı yeniden doğurmuyor; botlar
arena izlenmiyorken/uzaktayken 1/7 hızında simüle ediliyor; bot vuruş efektleri
arenaya koşullu; hasar tablosu DOM'u 350 ms'de bir tazeleniyor.

**Sonuç (aynı betik).** Yardımcı 90 → 6 (arena çizilen varlık 112 → 28);
oyuncu kasabadayken bot AI maliyeti ~0,075 → ~0,015 ms/kare (LOD kapalı/açık
A/B, üç tur medyanı). Arena içi maliyet değişmedi (~0,06 ms/kare) çünkü orada
zaten tam simülasyon gerekiyor. Bu bir tarayıcı FPS ölçümü değildir; çizim
yükü yalnızca varlık sayısı üzerinden azaltıldı, kare süresi tarayıcıda
ölçülmedi.

**Kapı.** `dev/verify-world-boss.mjs` yeni kontroller: yardımcı sınırı/ömrü,
süresi dolan temizliği, ölü yardımcının yeniden doğmaması, bot LOD'u, döngü
yuva indeksi, arenaya koşullu efekt ve hasar tablosu DOM sınırı.

## Tur notu — Kare bütçesi ölçümü (R47)

**Neden.** "Oyun kasıyor" geri bildirimi ortalama FPS ile çürütülemiyordu: 60 FPS
ortalaması tek bir 80 ms'lik kareyi gizler. Ölçüm olmadan 48 (döşeme önbelleği)
gibi bir optimizasyona girmek de görsel regresyon riski taşıyordu.

**Ne yapıldı.** `js/systems/perf.js`: `PerfMonitor` 300 karelik halka tampon,
kare/güncelleme/çizim süreleri için p50/p95/p99/max/avg, bütçe bayrakları
(kare 16,7 / güncelleme 6 / çizim 10 ms), `summaryLine()` ve `report()`. `game.js`
döngüsünde örnekleme **yalnızca** `debugEnabled` iken yapılıyor; ölçüm kapalıyken
`performance.now()` çağrılmıyor. Debug paneline **Bütçe** ve **Ölçüm** satırları
eklendi (bütçeyi aşan kare sayısı + yüzdesi).

**Sınır.** Gerçek tarayıcı kare süresi bu turda ölçülmedi; yalnızca modül
matematiği ve bağlantılar doğrulandı. 48'in açılması bu panelden alınacak
p95/p99 verisine bağlı.

**Kapı.** `dev/verify-perf.mjs` — 12 kontrol: bütçe sabitleri, boş ölçüm,
yüzdelik indeksleri, halka tampon taşması, geç gelen karenin yer değiştirmesi,
p95 tabanlı bayraklar, düşen kare sayacı, `reset`, geçersiz değerler, rapor
alanları, `game.js` importu/korunmuş örnekleme ve debug paneli satırları.

## Tur notu — Savaş okunabilirliği: telegraf desenleri ve sarsıntı şiddeti (R28, R30)

**Sorun.** Bütün saldırı telegrafları aynı kırmızı tonu kullanıyordu; kırmızıyı
yeşilden ayırt edemeyen oyuncu için hücum şeridi, koni ve daire birbirine
karışıyordu ("buradan çık" kararı okunamıyordu). Ekran sarsıntısı da
açık/kapalı ikilemindeydi: tam şiddet bazı oyuncular için rahatsız edici,
tamamen kapatmak ise vuruş hissini tamamen siliyordu.

**Ne yapıldı (#28).** Yeni "Telegraf desenleri" ayarı (`telegraphShapes`).
Açıkken: hücum şeridinde ilerleme yönünde oklar, konide beş yelpaze çizgisi,
dairelerde türü ayıran iç desen — slam çarpı, zone eş merkezli kesikli halkalar,
leap yukarı oklar. Desenler `clip()` ile alanın dışına taşmaz; yalnızca
telegraf aktifken ve ayar açıkken çizilir.

**Ne yapıldı (#30).** `screenShake` artık 0–1 sayı (varsayılan 1). Yeni
`normalizeSettings()` eski boolean kaydı 1/0'a çeviriyor, aralığı kırpıyor ve
bozuk değeri güvenli varsayılana döndürüyor; `loadSettings` ve `saveSettings`
buradan geçiyor. Render sarsıntıyı yoğunlukla çarpıyor; "Hareketi azalt"
bağımsız olarak hâlâ kapatıyor. Panelde 0–1 kaydırıcı, "0 = kapalı" açıklaması.

**Sınır.** Görsel sonuç tarayıcıda gözle doğrulanmadı; desenler kod ve kaynak
kapısıyla, ayar göçü birim testiyle doğrulandı.

**Kapı.** `dev/verify-accessibility.mjs` — 13 kontrol: boolean→yoğunluk göçü,
0–1 kırpma, bozuk değer, diğer ayarların korunması, render'da yoğunluk çarpımı,
eski boolean okumanın kalmaması, panelde kaydırıcı/anahtar varlığı ve üç desen
bloğunun (şerit, koni, daire) yalnızca `patterns` açıkken çizilmesi.

## Tur notu — Düşman desenleri ve toparlanma penceresi (R60)

**Sorun.** Her yaratık ömrü boyunca tek koreografi tekrarlıyordu: kaba kuvvet
hep aynı sürede aynı slam'i, büyücü hep aynı salvoyu. Oyuncu üçüncü vuruştan
sonra deseni ezberliyor, savaş zamanlama alıştırmasına dönüşüyordu. Ağır
saldırıların arkasında cezalandırma fırsatı da yoktu.

**Ne yapıldı.** Yeni `js/systems/patterns.js`: `PATTERN_META` (desen başına
telegraf süresi ve toparlanma), `ARCHETYPE_ALT` yedek desenleri, `choosePattern`
(%30 sapma), `makeWindup` (desenin telegraph'ını kurar; yaratığın `windupTime`'ı
korunur), `recoveryOf`. `monster-ai.js` dört ayrı `monster.pattern === …`
dalı yerine tek `choosePattern` + `makeWindup` yolunu kullanıyor; desen bitince
`monster.recover` açılıyor ve süre boyunca yeni desen başlamıyor. Render
toparlanma penceresini yaratığın çevresinde sönen sarı yayla çiziyor, böylece
cezalandırma aralığı gizli formül değil ekran bilgisi.

**Değişmeyen.** Hasar formülü, kombo çarpanı ve zayıf nokta kuralları aynı;
desen yalnızca zamanlama ve alan seçimidir. Boss cast bar'ı desenin gerçek
türünü yazıyor (`beginBossCast(game, monster, kind, …)`).

**Sınır.** Denge etkisi ölçülmedi: sapma oranı (%30) ve pencere süreleri tasarım
değeridir, `dev/sim.mjs` desenleri simüle etmez. Görsel sonuç tarayıcıda
gözle doğrulanmadı.

**Kapı.** `dev/verify-patterns.mjs` — 13 kontrol: desen tablosu bütünlüğü,
telegrafsız desenlerin korunması, zar eşiği, tek desenli arketipler, yedek
desenlerin geçerliliği, `makeWindup` alan/konum/yarıçap davranışı (slam, zone,
charge, volley), süre tabanı, toparlanma tablosu ve monster-ai/render bağlantısı.

## Tur notu — Efsun sinerjileri (R61)

**Sorun.** Efsunlar birbirinden bağımsız küçük bonuslardı: iki efsun yuvası
(R55) olmasına rağmen oyuncunun "hangi efsunu biriktireyim" diye bir hedefi
yoktu. Aynı efsunu üç parçaya dağıtmak, üç farklı efsun dağıtmakla aynı
değerdeydi.

**Ne yapıldı.** Yeni `js/systems/enchant-synergy.js`: kuşanılmış tüm parçalardaki
efsunlar stat bazında sayılıyor ve **3 / 6 parça** eşiklerinde kademeli bonus
açılıyor — saldırı +%2,5, can +%2,5, zırh +%2, kritik +%1,5 (kademe başına).
Kritik zaten %75 tavanında kırpılıyor. `recalcStats` bonusları saldırı/can/zırh
yüzdelerine ve kritike ekliyor, sonucu `player.enchantSynergy` olarak saklıyor;
demirci efsun paneli aktif uyumları (kademe/kademe sayısı) ve bir sonraki eşiğe
kaç efsun kaldığını yazıyor.

**Neden bu eşikler.** Bir eşyada en fazla 2 efsun var (`ENCHANT_MAX`), 8 kuşanım
yuvası var: 3 parça erken oyunda ulaşılabilir, 6 parça hedefli bir yatırım
ister. Bonuslar tek bir efsun değerinin altında kaldığı için efsun değerini
bastırmıyor, yalnızca biriktirmeyi ödüllendiriyor.

**Sınır.** Denge etkisi ölçülmedi (sinerji tavanı +%5 saldırı); `dev/sim.mjs`
efsun dağılımını simüle etmiyor. Arayüz görseli tarayıcıda gözle doğrulanmadı.

**Kapı.** `dev/verify-synergy.mjs` — 10 kontrol: tablo bütünlüğü, eşik altı,
3 parça, 6 parça ve tavan, çoklu uyum toplamı, sinerji dışı efsunların
sayılmaması, boş kuşanım, `recalcStats` çarpan testi (uyumsuz oyuncudan okunan
çarpan + %2,5) ve player/demirci bağlantıları.

## Tur notu — Ekonomi telemetrisi (R62)

**Sorun.** Altın 60'tan fazla yerde doğrudan `player.gold += …` / `-=` ile
değişiyordu (av, pazar, demirci, iksir, onarım, lonca, görevler). "Para nereye
gidiyor" sorusunun cevabı yoktu; her kalemi tek tek sarmalamak da hem büyük bir
refactor hem de kaçınılması zor bir hata kaynağıydı (bir çağrıyı atlamak
defteri sessizce yalan söyletir).

**Ne yapıldı.** `js/systems/economy.js`: oyuncu başlarken `gold` alanı **tek bir
erişimciye** bağlanıyor (`attachGoldLedger`). Okumalar aynı değeri görüyor,
yazmalar farkı deftere işliyor; çağrı noktalarının hiçbiri değişmedi. Defter
`player.progress.economy` içinde `{ day, in, out, flows }` olarak duruyor,
`realDayKey()` ile gün devri yapıyor ve kayıtla birlikte saklanıyor. Kalem
etiketleri `tagGold(player, 'av')` ile veriliyor; etiketsiz akış `diğer`
kovasına düşüyor, yani yeni bir gelir kaynağı eklerken etiket unutulsa bile
toplam doğru kalıyor. Etiket `WeakMap`'te tutuluyor: oyuncu nesnesine özellik
eklenmiyor, kayda sızmıyor. Debug paneline **Kese** (giriş/çıkış/net) ve
**Akış** (en büyük üç kalem) satırları eklendi.

**Sınır.** Bu turda yalnızca av ödülü etiketlendi (`av`); diğer kalemler
`diğer` kovasında toplanıyor — toplam doğru, ayrıntı henüz kaba. Ölçüm yalnızca
oyuncu oturumu içindir, geçmiş günler saklanmıyor.

**Kapı.** `dev/verify-economy.mjs` — 13 kontrol: erişimcinin bakiyeyi
değiştirmemesi, giriş/çıkış ayrımı, etiketin tek kullanımlığı, çift bağlamanın
çift saymaması, gün devri, sıralama/limit, yuvarlama ve bozuk değer, kayda
sızmama (JSON), `reset`, gerçek `createPlayer` + `serializePlayer` uyumu ve
game.js/debug-ui bağlantıları.

## Tur notu — Haftalık lonca sıralaması (R63)

**Sorun.** Lonca tek oyunculu bir sayaçtı: seviye, XP, bonuslar vardı ama
"başka loncalara göre neredeyim" sorusu yoktu. Haftalık görevler de yalnızca
kişisel ilerlemeyi gösteriyordu.

**Ne yapıldı.** `js/systems/rankings.js`: beş rakip lonca (Demir Pençe, Gece
Feneri, Tuz Yolu, Kadim Yemin, Kor Bahçesi) ve oyuncunun klanı tek tabloda
sıralanıyor. Rakip puanı `weekKey + lonca kimliği` tohumundan deterministik
üretiliyor (hafta içinde sabit, her hafta değişir, oyuncu seviyesiyle ölçeklenir);
oyuncunun puanı **gerçek** `weekly.counts` sayaçlarından geliyor: boss 45,
zindan 30, geliştirme 12, ganimet 2, öldürme 1. Yani "çok öldürmek" değil,
"zor içeriği yapmak" sıralamayı yükseltiyor. Klan panelinde **Haftalık Sıralama**
bölümü sıra numarası, puan ve "Klanın N. sırada" satırını gösteriyor; klanı
olmayan oyuncu yalnızca rakipleri görüyor.

**Sınır.** Rakipler simüle edilmiyor; puanları tohumdan geliyor, gerçek bir
sunucu yarışı değil. Hafta sonu ödülü yok (sıralama şimdilik bilgi).
Arayüz tarayıcıda gözle doğrulanmadı.

**Kapı.** `dev/verify-rankings.mjs` — 10 kontrol: rakip tanımları, oyuncu
puanının sayaçlardan hesabı, ağırlık sırası (boss > zindan > geliştirme >
ganimet), rakip puanının hafta içinde sabit / haftalar arası değişken olması,
seviye ölçeklemesi, azalan sıra ve ardışık sıra numaraları, oyuncunun klanının
tabloya girmesi, klansız durum ve klan paneli bağlantısı.

## Tur notu — Savaş mikro-eğitimleri (R64)

**Sorun.** Rehber ilk 6 adımda av, kuşanma, demirci, boss ve günlüğü
öğretiyordu; savaşın iki temel okuma becerisi — bitirici vuruşun değeri ve
boss çekirdeğinin (zayıf nokta) nasıl vurulacağı — hiç anlatılmıyordu.
Yardım ekranındaki dersler ise pasif metin; oyuncu onları okumadan geçiyor.

**Ne yapıldı.** `GUIDE_STEPS` sonuna iki mikro-eğitim eklendi: `firstCombo`
(beş vuruşluk zincirin bitiricisi) ve `firstWeakpoint` (boss fazında açılan
çekirdek, ×1,5). Kart, olay gerçekten olduğunda ilerliyor: `game.js` bitirici
bloğunda `guideEvent(player, 'combo')`, zayıf nokta bloğunda
`guideEvent(player, 'weakpoint')`. Rehber sıralı olduğu için sırası gelmeyen
olay yok sayılıyor; böylece oyuncuya henüz yapmadığı şey anlatılmıyor.
Deneyimli karakterlerde rehber yine gizli (seviye 15 / 40 av kuralı).

**Sınır.** Kartın görsel yerleşimi ve savaş sırasında okunabilirliği tarayıcıda
gözle doğrulanmadı.

**Kapı.** `dev/verify-tutorials.mjs` — 9 kontrol: adım varlığı ve sırası, kimlik
benzersizliği, bitirici olayının kartı tamamlayıp sıradakine geçmesi, sırası
gelmeyen olayın yok sayılması, zayıf nokta adımı, rehber bitince sessizlik,
durum kartı, deneyimli karakterde gizlenme ve game.js kancaları.

## Tur notu — Dokunmatik düğme boyutu ve saydamlık (R65)

**Sorun.** Sanal joystick ve eylem düğmeleri sabit pikseldeydi (64/76/54 px).
Küçük ekranda parmakla ıskalanıyor, büyük ekranda oyun alanını kapatıyordu;
saydamlık ayarı da yoktu.

**Ne yapıldı.** İki yeni ayar: `touchSize` (56–80 px, varsayılan 64) ve
`touchOpacity` (0,3–1, varsayılan 0,8). Değerler `normalizeSettings()` içinde
kırpılıyor; CSS sabit piksel yerine `--touch-size` / `--touch-opacity`
değişkenlerini kullanıyor (düğme, küçük düğme, saldırı düğmesi, joystick gövdesi
ve topuzu). `applyTouchScale()` kök değişkenleri yazıyor, `TouchControls`
açılışta uyguluyor, ayarlar panelindeki iki kaydırıcı değişimde anında
güncelliyor — yeniden çizim gerekmiyor. Küçük düğme `boyut - 10 px` olduğu için
en küçük ayarda 46 px kalıyor: 44 px dokunma hedefi korunuyor.

**Sınır.** Gerçek dokunmatik cihazda denenmedi; ayar matematiği, CSS bağlantısı
ve kaynak bağlantıları doğrulandı, görsel sonuç gözle görülmedi.

**Kapı.** `dev/verify-mobile.mjs` — 8 kontrol: varsayılanlar, boyut/saydamlık
kırpma, 44 px tabanı, CSS değişkenlerinin bağlılığı, `applyTouchScale`
bağlantısı, panelde iki kaydırıcı ve anında uygulama.

## Tur notu — Güncelleme bütçesi ölçümü (R66)

**Sorun.** "Kasıyor" geri bildirimi yalnızca sezgiyle tartışılıyordu; R6'nın
kabul ölçütü olan "120 yaratık + 200 efekt ile update < 2 ms" hiç ölçülmemişti.
Tarayıcı ölçümü (R47) çizim dahil kare süresini verir ama mantık maliyetini
ayırmaz; regresyonu da tek bir oynanış oturumuna bağlar.

**Ne yapıldı.** `dev/bench.mjs`: gerçek `updateMonster` ve `updateHazards`
fonksiyonlarını, `game.js`'deki efekt sayacının aynısını kullanır. Yük 120
yaratık (karışık arketipler, yarısı savaşta), 200 zemin etkisi, 200 efekt.
60 kare ısınma + 300 kare ölçüm × 3 tur, medyan. Bütçe 2 ms; betik yalnızca
belirgin regresyonda (toplam > 6 ms) hata koduyla çıkar.

**İki tuzak yakalandı.** (1) Ölçüm ilk denemede 0,013 ms döndü: sahne
`setScene('forest')` ile kurulmamıştı ve oyuncu kasaba güvenli bölgesindeydi —
hiçbir yaratık hedef seçmiyordu. (2) Sahne dikdörtgeni bazı sahnelerde `x/y`
taşımıyor; `scene.x + scene.w / 2` NaN üretip tüm mesafe karşılaştırmalarını
sessizce `false` yapıyordu. İkisi de düzeltildi; artık oyuncu ormanın ortasında,
yaratıklar 260–540 px halkada ve yarısı savaşta.

**Sonuç (`node dev/bench.mjs`, 26 Kasım 2026, bu makine).** Yaratık 0,254 ms ·
zemin 0,010 ms · efekt 0,004 ms · **toplam 0,270 ms** (bütçe 2 ms) → `UYGUN`.
Bu bir tarayıcı FPS ölçümü değildir: çizim, DOM ve ses yok.

**Kapı.** `dev/verify-bench.mjs` — 6 kontrol: gerçek AI/hazard fonksiyonlarının
kullanılması, sahne kurulum sırası, yük sabitleri, üç tur medyanı, betiğin
çalışıp tek satır `BENCH` özeti üretmesi (alt kalemler toplamı aşmamalı) ve
sert sınırda hata kodu.

## Tur notu — Vuruş hissi: temiz zincir ve kamera vurgusu (R67)

**Sorun.** R58 dört adımlı kombo döngüsünü getirdi ama vuruşlar arasında
"tempo" hissi yoktu: zinciri zamanında sürdürmek ile rastgele tıklamak aynı
görünüyordu, her vuruşun kameradaki ağırlığı da aynıydı (yalnızca sarsıntı
miktarı değişiyordu).

**Ne yapıldı (#67).** `js/systems/feel.js`: `perfectTiming(now, swingEndsAt)` —
bir savuruş bitişinden sonraki 0,16 sn içinde basılan temel vuruş "temiz"
sayılır; `punchFor({crit, finisher, perfect})` — ömür 0,18 sn olan kamera
vurgusu (taban 0,012, kritik +0,022, bitirici +0,028, temiz +0,014);
`punchScale` sönümü. `game.js` her temel vuruşta `player.swingEndsAt` yazar,
`perfectSwing` bayrağını okur, vurguyu her vuruşta kurar (kritikte de) ve
`update` içinde söndürür; temiz zincir kısa parlak bir halka bırakır.
`render.js` vurguyu `zoom * (1 + punch)` olarak uygular; "Hareketi azalt"
açıksa sıfırlanır.

**Değişmeyen.** Hasar, kombo çarpanı, hız ve bekleme süreleri aynı: zamanlama
yalnızca geri bildirim seçer. Bu bilinçli — kombo penceresine DPS bonusu
eklemek `dev/sim.mjs` tablosunu ve tüm denge eşiklerini kaydırırdı.

**Sınır.** Hissiyat tarayıcıda oynanarak değerlendirilmedi; pencere uzunluğu
(0,16 sn) ve vurgu miktarları tasarım değeridir, ölçümle kalibre edilmedi.

**Kapı.** `dev/verify-feel.mjs` — 8 kontrol: pencere sınırları (dahil/hariç),
geçersiz değerler, vurgu ağırlık sırası (bitirici > kritik > taban), ömür,
sönüm ölçeği, game.js kancaları (temiz bayrak, `swingEndsAt`, vurgunun
if/else dışında kurulması, sönüm) ve render'da zoom çarpımı + hareketi azalt
kapısı. Zamanlamanın hasar satırına girmediği ayrıca doğrulanıyor.

## Tur notu — Savaş girdisi: yön açılışları, iptal ve silah izleri (R68–R70)

**Sorun.** R58/R67 zinciri zamanlıyordu ama üç şey eksikti: (1) hangi yöne
basılı tutularak vurulduğu sonucu değiştirmiyordu, (2) bitiricinin 0,3 sn'lik
animasyonu hareketi de kilitliyor gibi duruyordu — oyuncu "havada asılı"
hissediyordu, (3) bütün silahlar aynı izi ve aynı sesi bırakıyordu.

**Ne yapıldı (#68).** `js/systems/combo.js`: `OPENERS` dört yön açılışı taşıyor
(ileri = İleri Saplama dar/uzun, geri = Geri Çekilme Kesiği, sağ/sol =
Süpürme geniş yay). `openerKey(input)` dikey yönü yataydan önce okur (ileri/geri
savaşta daha belirgin niyet), `openerStep(base, input)` **yeni nesne** döndürür:
`COMBO_STEPS` tablosu değişmez, böylece HUD noktaları/döngü sayacı kaymaz.
`strikeStep(player, finisher, input)` yönü yalnızca zincirin ilk vuruşunda
kullanır; bitirici girdiyi yok sayar. `game.attackInput()` basılı WASD/ok
tuşlarını okur ve her temel vuruşta geçirir. HUD artık `attackStepName` yazar,
yani açılışın adı görünür.

**Ne yapıldı (#69).** `js/systems/feel.js`: `swingLockOf(step)` animasyonun
**iptal edilemeyen** kısmını adım süresinden türetir (`lock` oranı: hafif 0,42 →
bitirici 0,62). `cancelSwing(player, {force})` kilidi dolmamış savuruşu
reddeder; dolduysa animasyonu 0,05 sn'ye indirir. `game.js` kilidi her temel
vuruşta yazar, `update` içinde söndürür ve kilit bittiğinde hareket eden oyuncunun
animasyonunu keser. Kaçış (`tryDash`) kilidi beklemeden keser — defansif girdi
her zaman öncelikli; yetenek (`castAbility`) ise kilidi bekler, yani ancak vuruş
sonrası pencerede iptal eder. Hasar vuruş anında uygulandığı için iptal DPS'i
değiştirmez.

**Ne yapıldı (#70).** `trailProfile(player, step)` silah türüne göre iz rengi,
kalınlığı, dış parlaması ve kıvılcım rengi verir (kılıç ince kırmızı, balta
kalın turuncu, topuz kehribar, yay ince yeşil, asa mor); ağır kombo adımı izi
kalınlaştırır, rengi değiştirmez. `render.js` gövde yayını bu profille çizer.
`strikeSoundLayers(player, step)` adımın savurma sesine silahın dokusunu ekler
(`metal`/`thud`/`chime`/`string`); aynı katman iki kez çalınmaz ve yeni sesler
`THROTTLE` tablosunda eski yoğunlukta kalır.

**Değişmeyen.** Hasar formülü, kombo çarpanı (`%6/adım`, tavan x1.30), bitirici
koşulu (`combo.stacks === 4`), saldırı aralığı ve hareket hızı aynı. Yeni
alanların hiçbiri hasar satırına girmiyor; `dev/sim.mjs` tablosu değişmedi.

**Sınır.** Hissiyat tarayıcıda oynanarak değerlendirilmedi; kilit oranları ve iz
kalınlıkları tasarım değeridir, ölçümle kalibre edilmedi. Yön açılışları bilinçli
olarak yalnızca görsel/işitsel: farklı yay genişliği vuruş menzilini değiştirmiyor
(menzil `stats.range` üzerinden).

**Kapı.** `dev/verify-combo-input.mjs` — 23 kontrol: açılış tablosu ve anahtar
önceliği, nötr girdinin taban adımı bırakması, paylaşılan tablonun değişmemesi,
ilk-vuruş kuralı, bitiricinin yönü yok sayması, kilit sürelerinin animasyondan
kısa olması, iptalin kilit dolmadan reddedilmesi, `force` davranışı, silah izi
sıralaması (balta > kılıç > yay), sınıf yedeği, ses katmanları ve tekrar
engeli, `game.js`/`render.js`/`hud.js` bağlantıları ile hasar formülünün
değişmediği.

## Tur notu — Kare bütçesi: gerçek ölçüm ve #48 kararı (R47–R48)

**Soru.** #47 ölçüm panelini ekledi ama #48 (zemin döşemesi önbelleği) gerçek
kare süresi bilinmediği için açık bırakılmıştı. Bu turda panel gerçek tarayıcıda
beslendi.

**Yöntem.** Oyun `?debug=1` ile açıldı, GM test hesabıyla girildi (kayıt ayrı
anahtarda: `pixelrealm.save.v1::gm`). Duvar saati ölçümü geçersiz çıktı: sekme
arka plandaydı (`document.hidden === true`) ve Chromium rAF'ı ~30 Hz'e kısıyor;
ilk okunan "kasaba 29 FPS / kare p50 33,3 ms" değeri bu kısıtlamaydı, oyun kodu
değil. Bunun yerine `renderScene` sayfada eşzamanlı çağrılıp yalnızca CPU çizim
süresi ölçüldü (40 kare, p50/p95).

**Ölçüm.** Kasaba: p50 **5,7–6,3 ms**, p95 **8,8–8,9 ms**. Orman: p50 **2,4 ms**.
Soğuk zemin parçası boyama (ilk giriş): **8,3 ms**, sonrası önbellekten.
Kasaba çizimi 10 ms'lik çizim bütçesinin altında kalıyor; zemin zaten 1024 px
parçalarla offscreen tuvale bir kez boyanıp LRU (24 parça) ile tutuluyor.

**Karar.** #48 için ikinci bir katman/önbellek **eklenmedi**: ölçüm gerektirmiyor.
Kalan risk tek seferlik parça boyama (8,3 ms); bütçeyi aşan bir cihaz görülürse
çözüm boşta önceden boyamadır, sürekli çizimi kısaltmak değil.

**Ölçüm aracı düzeltmesi.** Kilitli 60 Hz'te kareler 16,6–16,9 ms okunuyor; ham
16,7 ms eşiği kilitli 60 FPS'te 86/524 kareyi "düştü" sayıyordu (panel yanlışlıkla
`AŞILDI`). `FRAME_TOLERANCE_MS = 1,5` eklendi: düşen kare ve `overFrame` eşiği
18,2 ms. Bir sonraki tazeleme aralığına taşan kare hâlâ takılma sayılıyor.

**Kapı.** `dev/verify-perf.mjs` — 13 kontrol (yeni: vsync kuantumunun düşen kare
sayılmaması, 19 ms'lik gerçek takılmanın sayılmaya devam etmesi).

**Sınır.** Bu bir GPU/raster ölçümü değil: yalnızca çizim komutlarının CPU maliyeti
ölçüldü, çünkü sekme görünür durumdayken ölçüm yapılamadı. Ölçüm 431×800 CSS
piksel (dpr 1, zoom 1,75) tuvalde alındı; daha büyük ekranlarda dolgu maliyeti
artar.

## Tur notu — Çanta filtresi ve sıralama kipleri (R19)

**Ne yapıldı.** `js/systems/bag-view.js` saf yardımcılar tanımlar:
`itemCategory` (weapon / armor / jewelry / other), `filterBag`, `bagComparator`,
`sortBag`, `bagViewCount`. `inventory.js` artık satır içi sıralama tablosu
taşımıyor; çanta başlığının altında tür yongaları (Tümü / Silah / Zırh / Takı /
Diğer) var ve sıralama düğmesi her tıklamada kip değiştiriyor:
**Güç → Değer → Nadirlik**. Düğme etiketi sıradaki kipi yazar, böylece ne
olacağı tıklamadan önce görünür.

**Davranış.** Filtre ve sıralama **yalnızca görünümü** değiştirir: `sortBag`
kopya döner, panel çantayı yerinde sıralamaz, hiçbir şey kayda yazılmaz. Yuva
sayısı sabit kalır (30); başlık filtreliyken "2 / 6 gösteriliyor · 30 yuva",
filtresizken "6 / 30" yazar. Yongalar `aria-pressed` taşır, seçili olan
vurgulanır. Boş sonuçta çanta boş yuvalarla dolar; ayrı bir uyarı metni
eklenmedi çünkü sayaç zaten "0 / 6 gösteriliyor" diyor.

**Kapı.** `dev/verify-bag-view.mjs` — 9 kontrol: kip listeleri, sekiz yuvanın
gruba eşlenmesi (bilinmeyen yuva → other), filtrenin yeni dizi dönmesi ve
girdiyi değiştirmemesi, üç sıralama kipinin anahtar sırası, eşit eşyalarda
karşılaştırıcının 0 dönmesi, sayaç nesnesi, `inventory.js` bağlantıları (eski
satır içi tablo kalmadı) ve CSS kuralları.

**Tarayıcı kontrolü.** GM test hesabında 6 eşya verilip panel açıldı: Tümü 6,
Silah 2, Zırh 2, Takı 2, Diğer 0; yonga vurgusu ve `aria-pressed` doğru;
sıralama düğmesi Güç → Değer → Nadirlik döndü ve ilk eşya her kipte beklendiği
gibi değişti. Konsol temiz.

**Sınır.** Filtre durumu oturumluktur (kayda yazılmaz, yenilemede "Tümü"ye
döner); bilinçli tercih — kalıcı olsaydı oyuncu çantayı eksik sanabilirdi.

## Tur notu — Günlük süzgeci ve kümülatif hasar sayısı (R17–R18)

**Ne yapıldı (R17).** `js/systems/log-filter.js` mesajın kanalını **tür + köşeli
etiketten** türetir: `player`/`bot` → Sohbet, `market` → Pazar, `loot` → Ganimet,
`level` → Seviye, sistem mesajlarında `[Av] [Zindan] [Arena] [Dünya Bossu]
[Gizli İn] [Boss] [Savaş] [Seri]` → Savaş, `[Unvan] [Kilometre Taşı] [Ustalık]
[Günlük] [Sözleşme]` → Seviye, gerisi Sistem. Sohbet başlığına yedi seçenekli
küçük bir kutu eklendi (`#chat-filter`). Süzgeç **yalnızca görünürlük**:
satırlar `data-channel` taşır, uymayanlar `.is-filtered` ile gizlenir; geçmiş
silinmez, "Tümü"ye dönünce hepsi geri gelir. Yayıncı kodların hiçbiri
değişmedi — 60+ `chat.system(...)` çağrısı olduğu gibi çalışıyor.

**Ne yapıldı (R18).** `js/systems/damage-stack.js` hasar sayılarını biriktirir:
aynı hedefe (`mergeKey`) 0,45 sn içinde gelen vuruşlar yeni yazı üretmez, var
olanı `432 ×7` biçiminde toplar. `game.addDamageText` bunu `damageMonster`
içinden çağırıyor; dünya bossu çarpanları, zırh hesabı ve `monster.hp -= damage`
aynı. Kritik bir vuruş birleşmiş sayıyı sarıya çeker ve sonraki normal vuruş
rengi geri almaz. Birleşme ömrü pencere kadar tazelenir ama `maxLife`'ı aşmaz;
pencere geçtikten sonra gelen vuruş yeni yazı açar. Tavan 40 yazı (eskisi gibi
en eski düşer). `damageNumbers` ayarı kapalıyken hiç yazı üretilmiyor.

**Kapılar.** `dev/verify-log-filter.mjs` — 7 kontrol: kanal listesi, tür
eşlemesi, 12 etiket örneği, Türkçe `İ`/`ı` küçük harf davranışı, kanal
karşılaştırması, geçmişin bozulmadan süzülmesi, ChatUI ve CSS bağlantıları.
`dev/verify-damage-stack.mjs` — 9 kontrol: biçim, ilk vuruş, birikme, pencere
sonrası ayrılma, hedef/sahne ayrımı, kritik rengi, ömür tazeleme, 40'lık tavan
ve `game.js` bağlantısı (hasar formülünün değişmediği dahil).

**Tarayıcı kontrolü.** GM hesabında: süzgeç kutusu 7 seçenekli; `[Zindan]` ve
`loot` mesajları doğru kanala düştü, Savaş ve Ganimet süzgeçleri 1'er satır
bıraktı, Tümü 12 satırın hepsini geri getirdi. Hasar: 7+9+11 vuruşu tek yazıda
"27 ×3" oldu, kritik sarıya çekti, ömrü biten yazıdan sonra yeni "5" açıldı ve
kuklanın canı 9999 → 9967 düştü. Konsol temiz.

**Sınır.** Süzgeç seçimi kalıcı değil (yenilemede Tümü); hasar birleştirme
0,45 sn'lik tasarım penceresiyle çalışıyor, oynanışla kalibre edilmedi. Biçim
`toplam ×vuruş` olduğu için tek bakışta "vuruş başına hasar" değil toplam
okunur — bilinçli tercih (kalabalıkta okunabilirlik).

## Tur notu — Eşya karşılaştırması ve takım paneli (R20–R21)

**Ne vardı.** Tooltip zaten kuşanılan eşyayı listeliyor, stat farklarını ok
işaretiyle yazıyor ve `previewSwap` ile DPS/etkin can projeksiyonu veriyordu;
takım eşikleri de tooltip içinde görünüyordu. İki gerçek boşluk kapatıldı.

**R20 — kayıp stat.** Eski eşyada olup yenide olmayan bir stat tooltip'te **hiç
görünmüyordu** (yeni yüzükte can yoksa eskisinin +40 canı sessizce kayboluyordu).
`js/systems/item-compare.js`: `lostStatRows` bu satırları `+0 ▼40` biçiminde
üretir, `compareSummary` kaç statın iyileştiğini/kötüleştiğini sayar. Tooltip
karşılaştırma bloğuna "1 iyileşme · 1 kayıp" özeti eklendi; kayıp satırı soluk
kırmızı çizilir. Basım/evrim çarpanları `getItemStats` üzerinden geldiği için
farklar gerçek değerlerle hesaplanır.

**R21 — takım paneli.** `sets.js` içine `setProgressRows(player)` eklendi:
kuşanılan her takım için ad, parça sayısı (`2/5`), açık eşikler ve **sonraki
eşiğe kalan parça** ("2 parça daha → Hasar +%5"); beş parça tamamsa "Bütün
eşikler açık". Envanterin karakter sekmesinde stat satırlarının altında "Zırh
Takımları" bloğu olarak çizilir; takım yoksa tek satır açıklama görünür.
Hesap `equippedSets`/`setBonuses` ile aynı kaynaktan geldiği için panel ile
gerçek bonus birbirinden ayrışamaz.

**Kapılar.** `dev/verify-item-compare.mjs` — 6 kontrol: kayıp satır üretimi,
stat yok/eşya yok durumları, özet sayacı, basım çarpanının farka yansıması,
tooltip bağlantısı ve CSS. `dev/verify-sets.mjs` — 8 kontrol: takım kimliği,
2/4/5 eşikleri, parça sayımı, iki takımın ayrı listelenmesi, panel satırlarındaki
"kalan parça", toplam bonusun yalnızca açık eşiklerden gelmesi (2. eşik + aile
imzası toplanır: 5 parçada `armorPct` 6), envanter ve stiller.

**Tarayıcı kontrolü.** GM hesabında eski yüzük (+40 can, +3 saldırı) kuşanmışken
yeni yüzük (+10 saldırı) tooltip'i açıldı: `▲7` ve `▼40` farkları, "Maksimum Can
+0 ▼40" kayıp satırı ve "1 iyileşme · 1 kayıp" özeti göründü. İki ağır parça
kuşanınca envanterde "Ağır Kule Takımı 2/5 · ✔ Zırh +%3, can +%2 · 2 parça daha
→ Hasar +%5" yazdı. Konsol temiz; deneme eşyaları temizlendi.

**Sınır.** Kayıp satırı yalnızca **statları** kapsıyor; eski eşyanın yalnız onda
olan özel etkileri (effects) hâlâ ayrı satırda karşılaştırılmıyor. Takım paneli
envanter panelinin içinde; ayrı bir pencere değil (mevcut panel sistemine yeni
sekme eklemek kapsam dışı bırakıldı).

## Tur notu — Tek "İlerleme" paneli (R22)

**Ne vardı.** Koleksiyon penceresi yalnızca Kodeks ve Haftalık sekmelerini
taşıyordu; Kutsama ayrı bir modal (`#bless-modal`), Ustalık ise envanter ve stat
panelinde tek satır olarak görünüyordu. "Ne kadar ilerledim" sorusunun cevabı üç
ayrı yere dağılmıştı.

**Ne değişti.** `js/ui/collection-ui.js` dört sekmeli **İlerleme** paneline
dönüştü: Kodeks, Haftalık, Kutsama, Ustalık. Kutsama satın alma mantığı panele
taşındı; `js/ui/bless-ui.js` ve `#bless-modal` kaldırıldı. Kasabadaki Kutsama
Taşı artık ayrı pencere açmıyor, `collectionUI.open('bless')` ile aynı panelin
Kutsama sekmesine geliyor. Sekme değişimi tek `switch()` yolundan geçtiği için
panel yöneticisi (`panels.js`) ve Esc ile kapatma davranışı değişmedi.

Ustalık sekmesi seviye/XP çubuğunu, 10/20/30/40 eşiklerini (açık veya kaç seviye
kaldığı) ve kuşanılan takım sinerjisini gerçek `synergyInfo` hesabından gösterir.
Kutsama sekmesi dört kutsamanın seviyesini, sonraki etkisini, maliyetini ve
alınabilirliğini listeler; satın alma `recalcStats` + HUD tazeleme + kayıt ile
eski davranışın aynısını korur. Saf hesaplar `js/systems/progress-view.js`
içinde: `masteryProgress`, `blessingRows`, `MASTERY_MILESTONES`. Görünüm
yardımcıları DOM'a dokunmadığı için tarayıcı açmadan sınanabiliyor.

**Kapı.** `dev/verify-progress-panel.mjs` — 24 kontrol: ustalık Sv1 gerekli XP,
%0/%50 çubuk, Sv20'de iki eşiğin açılması, sıradaki eşiğe kalan seviye, Sv40
maksimumu, bozuk kayıt varsayılanı; kutsama satır sayısı, Sv0 maliyeti (2.500),
altın yokken alınamama, altın varken alınabilme, en üst seviyede `Infinity`
maliyet ve "en üst" metni; panel başlığı, dört sekme, eski modalın kaldırılması,
Kutsama Taşı bağlantısı, menü adı ve CSS.

**Tarayıcı kontrolü.** GM hesabında panel açıldı: başlık "İlerleme", dört sekme
de çizildi. Haftalık sekmesi üç hedefi, Kutsama sekmesi dört kutsamayı (0/10
seviye, 2.500 altın ve üzeri maliyet, 370 altınla düğmeler kapalı), Ustalık
sekmesi Sv1 / 110 XP çubuğunu, dört eşiği ve "Aktif takım sinerjisi yok" satırını
yazdı. Konsol temiz. Kutsama Taşı'nın aynı sekmeyi açması yalnızca kaynak
düzeyinde doğrulandı; NPC'ye yürüyerek denenmedi.

**Sınır.** Kutsama satın alımı bu turda gerçek altınla denenmedi (düğme durumu
ve maliyet metni kontrol edildi); Ustalık sekmesindeki sinerji örneği boş
karakterle görüldü, dolu takım yerleşimi gözle incelenmedi. Sekme seçimi
kalıcı değil; panel her açılışta son seçilen sekmede kalır, yenilemede Kodeks'e
döner.

## Tur notu — HUD hedef kartları (R23)

**Ne vardı.** Ana ekranda iki ayrı hedef kabı vardı: rehber (`#guide-tracker`)
ve görev/sefer (`#quest-tracker`). Sayı zaten ikiydi ama oyunun ilk dakikasında
ikisi **aynı hedefi** gösteriyordu: rehber "3 yaratık öldür", görev zinciri
"İlk Kan · Orman'da 3 yaratık avla". Kural kodda değil, tesadüfte duruyordu.

**Ne değişti.** `js/systems/objective-cards.js` kuralı tanımlar:
`MAX_OBJECTIVE_CARDS = 2`, `objectiveCards(adaylar)` en fazla iki kart döndürür
ve **tür + hedef sayısı** aynı olan ikinci adayı düşürür (metin "3" ile sayı 3
aynı sayılır). HUD adayları öncelik sırasıyla toplar — rehber, görev zinciri,
bölge seferi — ve iki kabı tek `refreshObjectiveCards()` çağrısında boyar:
`paintGuideCard`, `paintQuestCard`. Eski `refreshGuide`/`updateQuestTracker`
giriş noktaları aynı fonksiyona delege eder; `initGuide` ve `refresh` akışı
bozulmadı. `QUESTLINE` adımlarına `kind` alanı eklendi (kills, level, discover,
forge, boss) ki yinelenen hedef gerçekten eşleşebilsin.

**Kapı.** `dev/verify-objective-cards.mjs` — 16 kontrol: iki kart sabiti, boş
girdi, tek aday, aynı hedefin düşmesi, farklı iki hedefin kalması, üçüncü adayın
tavana takılması, `max` parametresi, başlıksız aday, metin/sayı hedef eşitliği,
boş adaylar; HUD'un modülü kullanması, iki kabı tek yerden boyaması, eski ayrı
çizimin kalkması, HTML'de iki kap ve görev zincirinin `kind` taşıması.

**Tarayıcı kontrolü.** GM hesabında Sv1 karakterle: yalnızca rehber kartı
göründü ("Avlanmaya başla 0/3"), görev kartı aynı hedef olduğu için gizlendi.
Rehberi atla düğmesine basınca rehber gizlendi ve yerine "İlk Kan 0/3" kartı
geldi. Her iki durumda da görünür hedef kartı sayısı 1; konsol temiz.

**Sınır.** İki farklı kartın aynı anda görünmesi yalnızca birim kapısında
sınandı (GM kaydında rehber atlandı); bölge seferi adayı tarayıcıda açılmadı.
Kural yalnızca bu iki kabı kapsıyor; parti çerçevesi ve dünya bossu paneli hedef
kartı sayılmadı.

## Tur notu — Kısayol setleri (R24)

**Ne vardı.** Yetenek çubuğu (1–9) sürükle-bırak ile dizilebiliyor ve bu diziliş
kayda yazılıyordu, ama oyuncunun tek çubuğu vardı. Farklı içerik için (boss,
zindan, toplama) çubuğu her seferinde elle yeniden dizmek gerekiyordu.

**Ne değişti.** `js/systems/loadout-presets.js` üç set tanımlar
(`LOADOUT_PRESET_COUNT = 3`): mevcut çubuğu sete kaydet (`saveLoadoutPreset`),
seti çubuğa yükle (`applyLoadoutPreset`), seti sil (`clearLoadoutPreset`) ve
özet (`presetInfo`). Setler `player.progress.skills.presets` altında tutulur;
`progress.js` içinde `presets: []` varsayılanı ve yapısal göç (en fazla 3 set,
set başına 9 yuva, yalnızca metin/null) eklendi, böylece eski kayıtlar bozulmadan
açılır.

`skills.ensureSkills` setleri yalnızca **yapı** açısından doğrular: bilinmeyen
yetenek kimlikleri düşer, ama geçici olarak kapalı bir yetenek setten silinmez.
Böylece yetenek sıfırlansa bile set korunur; yükleme sırasında kapalı yetenekler
atlanır ve kaç tanesinin atlandığı bildirilir. En az bir yetenek geri gelmiyorsa
yükleme reddedilir ve mevcut çubuk bozulmaz. Boş çubuk kaydedilmez.

Arayüz: Yetenekler panelindeki çubuğun altında "Kısayol Setleri" satırı; her set
için **Kaydet / Üzerine yaz**, dolu sette **Yükle** ve **×** (sil). Yükleme
sonrası `hud.buildAbilities()` çağrıldığı için HUD çubuğu anında yenilenir.

**Kapı.** `dev/verify-loadout-presets.mjs` — 23 kontrol: eski kayıt göçü, üç
boş yuva, kaydetme ve özet, çubuğu boşaltıp geri yükleme, boş çubuk/set
reddi, silme, geçersiz indeks, kapanan yeteneğin atlanması (set silinmeden),
kayıt şeması, normalize, üç arayüz eylemi, HUD tazeleme ve CSS.

**Tarayıcı kontrolü.** GM hesabında Sv1 savaşçıyla Yetenekler (K) açıldı: üç set
"boş / Kaydet" olarak geldi. Set 1'e 3 yetenek kaydedildi, 1. yuva boşaltıldı
("Boş"), Set 1 yüklenince yuva "Ağır Darbe"ye döndü ve HUD çubuğu yeniden
kuruldu ("Set 1 yüklendi · 3 yetenek."). Sayfa yenilenip GM ile tekrar girildi;
Set 1 hâlâ "3 yetenek" ve çubuk korunmuş. Konsol temiz.

**Sınır.** Setler yalnızca **aktif yetenek çubuğunu** saklar; pasif ağaç
dağılımı ve yetenek dereceleri sete dahil değil (dereceler zaten kalıcı).
Set adları sabit ("Set 1–3"), yeniden adlandırma yok. Dar ekranda set kartlarının
tek sütuna düşmesi yalnızca CSS ile tanımlandı, görsel olarak incelenmedi.

## Tur notu — Zindan rekorları ve dünya bossu katkısı (R26–R27)

**R26 — zindan liderlik tablosu.** `progress.dungeon.bestByRisk` zindan
tamamlanınca risk başına en iyi süreyi zaten yazıyordu (Normal / Derinlik /
Uçurum ayrı rekor), ama hiçbir panelde görünmüyordu. Yeni
`js/systems/dungeon-records.js`: `dungeonRecords(progress)` risk satırlarını,
en iyi süreyi ve kaç riskte rekor olduğunu üretir; `formatClearTime` süreyi
"45 sn" / "2:05" / "—" biçimine çevirir. Bozuk, sıfır veya negatif kayıt rekor
sayılmaz. Zindan panelinin doğrudan giriş ekranına **"En İyi Temizlik Süreleri"**
bloğu eklendi: her riskin ödül çarpanı ve süresi; kayıt yoksa davet metni.

**R27 — dünya bossu katkı tablosu.** Katılımcı kaydı (`entryFor`) sınıf alanını
taşıyordu ama tablo yalnızca ad, seviye ve hasar gösteriyordu. `world-boss.js`
içine `contributionRows(entries, timedOut)` eklendi: satırlara sıra numarası,
toplam hasar, hasar payı ve `worldBossRewardFor(rank, timedOut)` ödülü yazılır.
Panel satırında artık sınıf ikonu (renkli) ve "≈ N altın" ödül beklentisi var;
süre dolduğunda kısmi ödül (yarı altın, evrim/eşya yok) tabloya yansır. Canlı
tablo 0,35 sn'lik tazeleme sınırını korur.

**Kapılar.** `dev/verify-dungeon-records.mjs` — 19 kontrol: boş kayıt, üç risk
satırı, etiket/çarpan kaynağı, metin süre dönüşümü, eksik risk, bozuk değerler,
süre biçimi (sn, mm:ss, tam dakika, tire), kayıt yazımı, panel ve CSS.
`dev/verify-world-boss-board.mjs` — 20 kontrol: sıra korunumu, 1'den numaralama,
toplam, pay oranı, ödül eşikleri (ilk 20/10/3/1), oyuncu ve sınıf işareti,
sıfır/negatif hasar, süre dolması, `entryFor` sınıf alanı, panel ve CSS.

**Tarayıcı kontrolü.** GM hesabında Zindan paneli açıldı: "En İyi Temizlik
Süreleri 0/3 risk" başlığı, Normal ×1 / Derinlik ×1.45 / Uçurum ×2.1 satırları
ve "Henüz Kript temizliği yok" metni göründü. Konsol temiz.

**Sınır.** Dolu bir rekor tablosu ve dünya bossu katkı satırları tarayıcıda
görülmedi: GM kaydında Kript temizliği yok ve dünya bossu etkinlik penceresi
kapalıydı. Bu iki görünüm yalnızca birim kapılarıyla doğrulandı; sınıf ikonları
ve "≈ altın" sütununun dar panelde taşması gözle incelenmedi. Tablo kişisel
rekorları gösterir, sunucu geneli bir sıralama değildir.

## Tur notu — Savaş sarsıntısı ölçeklendi (R71, kullanıcı geri bildirimi)

**Şikâyet.** Savaşta ekran aşırı sallanıyordu; "efekt olsun" diye zorlandığı
belliydi.

**Kök neden.** Üç ayrı sorun üst üste biniyordu:
1. **Her temel vuruş** yeni sarsıntı kuruyordu (`basic ? max(1.6, step.shake)`),
   yani saniyede 2–3 kez kesintisiz titreme.
2. Çizim sönümü sabit `life / 0.18` eğrisiydi. 0,18 sn'den uzun sarsıntılarda
   oran 1'e kırpılıyor, dünya bossunun 14–17 px / 1,1 sn'lik sarsıntısı **tüm
   süre boyunca tepe güçte** kalıyordu.
3. Dünyaya bossu yürürken her karede 2,2 px'lik yeni bir sarsıntı kuruluyordu
   (sürekli uğultu).

**Çözüm.** `js/systems/shake.js`: `setShake(game, amount, life)` ve
`shakeStrength(shake, intensity)`. Ham değer 0,5 ile ölçeklenir, çıktı
**3 px** ile sınırlanır, sarsıntı `maxLife` üzerinden **karesel** söner ve süren
güçlü sarsıntı zayıf bir çağrıyla ezilmez. Bütün çağrı noktaları (oyuncu
saldırısı, yetenekler, düşman sıçrayışı, dünya bossu, hasar alma) bu yardımcıya
taşındı; doğrudan `camShake = { amount }` ataması kalmadı. Temel vuruş sarsıntısı
tamamen kaldırıldı; kritik 2,6 ve bitirici 2,2 birim (çıktı 1,3 px). Dünya
bossunun sürekli titremesi silindi; adım anlarındaki `footstep` sarsıntısı
korundu. Kamera vurgusu da yumuşatıldı (`PUNCH_BASE` %1,2 → %0,6; en güçlü
bileşim ~%7,6 → ~%4,2).

**Kapı.** Yeni `dev/verify-shake.mjs` — 18 kontrol: ömür/tepe ömrü, tam ve yarı
ömürde ölçek, tavan, yoğunluk 0/0,5, güçlü-sarsıntı önceliği, süresi dolan
sarsıntının değişmesi, boş oyun nesnesi; bütün savaş sistemlerinin yardımcıyı
kullanması, doğrudan atama kalmaması, çizimin yardımcıdan okuması, temel vuruşun
sarsmaması, kritik/bitirici değerleri ve yumuşatılmış vurgu. Eski davranışı
kilitleyen dört kapı yeni mimariye güncellendi (`verify-combat`,
`verify-feel`, `verify-world-boss`, `verify-accessibility`); hiçbir kontrol
kaldırılmadı, yalnızca beklenen kaynak/değerler değişti.

**Ölçüm (modül çıktısı, tarayıcı karesi değil).** 17 birimlik boss sarsıntısı:
tam güçte **3 px**, yarı ömürde **2,125 px** (eski eğri: 17 px, yarı ömürde de
17 px). Kritik: **1,3 px**. Temel vuruş: **0 px**.

**Tarayıcı kontrolü.** Sayfa yenilendi, yeni modül yüklendi, konsol temiz.
Canlı savaşta sarsıntı **gözle incelenmedi**; GM karakteri kasabada ve ölçüm
için arenaya/ormana gidilmedi. Hasar formülü ve DPS değişmedi (`SIM_OK`,
`dev/sim.mjs` aynı tabloyu veriyor).

## Tur notu — Ortam ses katmanları ve pazar satış geçmişi (R31–R34)

**R31 — ekonomi telemetrisi.** Daha önce #62 olarak uygulanmıştı: altın
erişimcisi, giriş/çıkış defteri ve debug panelindeki **Kese/Akış** satırları.
Bu turda yeni kod eklenmedi; satır `verify-economy` kanıtıyla kapatıldı.

**R32 — ortam ses katmanları.** Yeni `js/systems/ambient.js` saf karışım
üretir: `isNight` (20:00–06:00), gündüz/gece seviyeleri (kasaba ve vahşi bölge
farklı), tehlike katmanı (danger 1'de 0, 3,2'de 0,3 tavan; güvenli bölge ve
arenada kapalı) ve savaş katmanı (0,12). Toplam hiçbir durumda 0,7'yi geçmez.
`audio.js` dört döngülü katman kurar (gündüz filtrelenmiş gürültü, gece kalın
gürültü, 55 Hz tehlike tonu, savaş band-geçiren gürültüsü) ve hedefleri
`setTargetAtTime` ile 2,2 sn'lik yumuşak geçişle uygular. Ses kapatılınca
katmanlar söner; oyun karışımı 0,5 sn'de bir günceller.

**R33 — satış geçmişi ve istatistik.** `js/systems/market-sales.js` son 20
satıştan adet, toplam, vergi, net, ortalama, medyan ve son beş işlemi üretir.
Geçersiz satırlar (sıfır/negatif/metin fiyat, fiyatı aşan vergi) yok sayılır.
Pazar → İlanlarım sekmesinin altında **Satış Geçmişi** bloğu: özet çipleri ve
son beş satır (eşya, alıcı, fiyat, saat). İlan yokken de blok görünür.

**R34 — fiyat önerisi.** Kod zaten vardı: `marketIndex()` son satışların
medyanını verir, satış sekmesi önerilen fiyatı endekse göre ±% olarak yazar.
Bu davranış yeni kapıya bağlandı.

**Kapılar.** `dev/verify-ambient.mjs` — 24 kontrol: gece sınırları, kasaba/
vahşi/arena karışımları, tehlike eşikleri ve tavanı, savaş katmanı, toplam
sınırı, ses motorunun dört katmanı kurması, yumuşak geçiş, kapatma ve oyun
bağlantısı. `dev/verify-market-sales.mjs` — 21 kontrol: boş/bozuk günlük, adet/
toplam/vergi/net/ortalama/medyan, sıralama, geçersiz satır, vergi tavanı, son
beş sınırı, günlüğün kayda yazılması, panel ve endeks karşılaştırması, CSS.

**Tarayıcı kontrolü.** Sayfa yenilendi; Pazar → İlanlarım sekmesinde boş ilan
durumunda "Satış Geçmişi" başlığı ve davet metni göründü, konsol temiz. Ses
katmanları **dinlenmedi**: tarayıcı sesi kullanıcı etkileşimi ve donanım
gerektiriyor; yalnızca karışım matematiği ve ses grafiği bağlantısı doğrulandı.

**Sınır.** Satış geçmişinde gerçek satış satırı görülmedi (GM hesabında satış
yok); dolu özet yalnızca birim kapısında sınandı. Medyan çift sayıda üst ortayı
alır (tipik alt/üst medyan seçimi). Ortam sesinin gerçek kulakla dengesi
(müzik/efekt üstüne binme) ölçülmedi.

## Tur notu — Klan çevrimiçi durumu ve günlük katkı görevi (R35–R36)

**R35 — üye çevrimiçi durumu.** `js/systems/clan.js` içine saf
`clanPresence(clan, isOnline)` eklendi: satırlar (id, ad, rol, çevrimiçi) ve
`online/total` özeti döner. Klan lideri olan oyuncu her zaman çevrimiçidir;
diğer üyeler `isOnline(id)` ile sorulur. `clan-ui.js` bunu bot listesine bağlar:
gerçek bağlantılı oyuncuda `bot.online`, yapay oyuncularda ölü olmama durumu.
Panel başlığında "N/M çevrimiçi", her üye satırında yeşil/gri nokta ve etiket
görünür.

**R36 — günlük katkı görevi.** Görev gerçek takvim gününe bağlı
(`realDayKey`): 40 katkı puanı, ödül 750 altın + 150 klan XP. İlerleme
`addClanXp` içinde oyuncunun katkı payı kadar artar; av ve kasa bağışı aynı
yolu kullanır. `clanDailyState` gün değişimini okurken sıfırlar,
`claimClanDaily` hedef dolmadan ve günde ikinci kez ödül vermez. Panelde
ilerleme çubuğu, "hazır"/"ödül alındı" durumu ve **Ödülü Al** düğmesi var.
Kayıt `progress.clan.daily` içinde; `SAVE_VERSION` artırılmadı.

**Kapı.** `dev/verify-clan-daily.mjs` — 24 kontrol: liderin daima çevrimiçi
olması, üye sayımı, boş klan, gün sıfırlama, ilerleme artışı ve hedef tavanı,
hedef dolmadan/ikinci kez ödül reddi, altın ve klan XP'nin hesaba geçmesi, av ve
bağışın görevi ilerletmesi, panel/etiket/CSS bağlantıları.

**Tarayıcı kontrolü.** `?debug=1` ile GM girişi yapıldı; klan paneli geçici bir
test klanıyla (3 üye, 40/40 görev) çizildi: başlık "1/3 çevrimiçi", satırlarda
Çevrimiçi/Çevrimdışı noktaları, kart "40 / 40 · hazır" ve **Ödülü Al** düğmesi
göründü. Düğmeye basınca altın 370 → 1120 (+750) oldu, kart "ödül alındı ✓
Tamamlandı"ya geçti, düğme kayboldu, bildirim çıktı. Konsol temiz. Test klanı ve
altın farkı bellekte geri alınıp kayda `clan: null`, 370 altın yazıldı.

**Sınır.** Gerçek bir klan kurulup oynanmadı (GM karakteri 1. seviye, 2500
altın yok); çevrimiçi sayımı yapay üyelerde "ölü değil" ölçütüne dayanır, ağdan
gelen gerçek oyuncu durumu ayrıca test edilmedi. Gün dönümü yalnızca birim
kapısında, tarih parametresiyle sınandı.

## Tur notu — Arkadaş listesi (R37)

**Model.** Listenin anahtarı karakter adı değil **hesap kimliğidir**
(`js/systems/friends.js`): `player.progress.friends` içinde
`{ user, name, addedAt }` satırları durur, `user` küçük harfli hesap adıdır ve
`accounts.js` ile aynı karşılaştırma kuralını kullanır. `ensureFriends` eski/bozuk
satırları (düz metin kayıt, eksik ya da yinelenen kimlik, geçersiz ad) temizler
ve eksik gösterim adını kimliğe düşürür; değişiklik yoksa diziye dokunmaz.
`SAVE_VERSION` artırılmadı, `progress` bütünüyle saklandığı için eski kayıtlar
liste olmadan sorunsuz açılır.

**Ekleme/çıkarma.** `addFriend(player, { user, name }, selfUser)` geçersiz adı,
kendi hesabını, yinelenen kaydı ve 30 kayıtlık tavanı reddeder; hata kodları
`invalid` / `self` / `exists` / `full`. `removeFriend` olmayan kaydı reddeder.
`isFriend` büyük/küçük harfe duyarsızdır.

**Çevrimiçi durum.** Sunucu artık `join` mesajında hesap kimliğini taşır
(`server/game-server.mjs`: 3–16 harf/rakam/alt çizgi, geçersizse boş) ve
`publicPlayer` ile komşulara iletir. İstemci `peerInfo` alanına `account` ekler;
`friendsOnline(game)` görünen oyuncuların hesap kimliklerini toplar, `friendPeer`
bir arkadaşın canlı kaydını bulur. Listede çevrimiçiler önce, sonra ada göre
sıralanır; çevrimiçi satırda yeşil nokta, sınıf/seviye ve **Mesaj** düğmesi
(DM) bulunur.

**Arayüz.** `js/ui/friends-ui.js` + `#friends-panel` (Y kısayolu, menüde
"Arkadaşlar"): hesap adı kutusu, "N/30 arkadaş · M çevrimiçi" notu ve satır
eylemleri. Panel açıkken liste 1,5 sn'de bir tazelenir; giriş kutusu ayrı
düğümde olduğu için yazarken silinmez. Çevrimiçi oyuncunun sağ tık menüsüne
"Arkadaş Ekle" girdisi eklendi (hesap kimliği biliniyorsa).

**Kapı.** `dev/verify-friends.mjs` — 31 kontrol: boş liste kurulumu, kimlik
normalleştirme, ekleme/yineleme/kendini ekleme, kısa-uzun-geçersiz ad, 30 kayıt
tavanı, çıkarma, bozuk satır temizliği, çevrimiçi bayrağı ve sıralama, ağ
hesaplarının toplanması, kayıt JSON'undan geri yükleme. `verify-online` 22
kontrole çıktı: katılım ve DM mesajlarının hesap kimliği taşıdığı doğrulandı;
"uzak oyuncu düştü" kontrolü ayrılma mesajından sonraki karelere bakacak şekilde
yarıştan arındırıldı.

**Sınır (tarayıcı).** İki gerçek hesapla eşzamanlı çevrimiçi test yapılmadı;
panel ve sağ tık ekleme akışı tarayıcıda ayrıca denenmedi. Çevrimiçi durum,
sunucunun ilettiği hesap kimliğine dayanır; hesap adını gizlemek isteyen bir
oyuncu için görünürlük ayarı yok (kimlik yalnızca yakındaki oyunculara gider).

## Tur notu — Sıradaki maddeler (R38–R45, R49–R50)

**Günlük çeşitlilik (R38).** `buildQuests` artık günün setini üç parçadan
kurar: bir büyük etkinlik (`dungeon` / `arena` / `boss`) + iki serbest hedef.
Büyük etkinlik gün tohumundan seçilir, aynı gün iki zindan görevi çıkmaz.
Arena yalnızca dört bölge bossu öldüyse havuza girer. Sayaçlar `arenas` ve
`bosses` anahtarlarına yazılır; arena `completeArena`, boss `onRegionBoss`
tarafından beslenir. Eski havuzdan kalan ve hiç ilerlemesi olmayan set bir kez
yenilenir (ilerleme varsa korunur).

**Görev zinciri (R39).** `tracker()` adım numarasını ve toplamı döndürür; HUD
kartı "Görev 1/5 · İlk Kan" yazar. Tarayıcıda GM karakterinde kart bu biçimde
görüldü.

**Zindan önizlemesi (R40).** `riskPreview(level, risk)` tam temizlik
formülünü (kat ödülü + derinlik, `kryptScale`, risk çarpanı) kullanır. Panel
risk düğmelerinin altında "Normal önizleme ~672 altın · 1.344 XP ... destansı
eşya" satırını gösterdi (Sv1, tarayıcı).

**İn ödülü (R41).** `lairReward()` tek kaynak oldu ve tehlike çarpanı ödüle
bağlandı. Ölçüm ortalaması kript katına göre: altın 1,09x (Sv1) → 3,43x (Sv60),
XP 0,71x → 0,43x. Tam koşuyla kıyaslanmadı; in tek kat uzunluğunda.

**Arena tablosu (R42).** `progress.arena.bestByRisk` risk başına süre tutar;
`arenaBoard` beş rakibi hafta anahtarıyla üretir ve oyuncunun gerçek süresini
sıralar. Panelde 5 satır ve "Henüz arena süren yok" notu görüldü (tarayıcı).

**Ölüm özeti (R43).** `death-summary.js` son üç vuruşu kaynak + hasar + süre
olarak üretir; `damageRecap()` bunu kullanır, %2 altı vuruşlar eski kural
gereği atlanır. Ölüm ekranı yapısı değişmedi (aynı `#respawn-list`).

**İksir (R44–R45).** `planPotionPurchase` çanta/kese/tavanı birlikte sınırlar;
`buyPotions` bunu kullanır. İksirci paneli 1/5/10/doldur sunar; tarayıcıda
"Stok: 3/30 · Birim: 25 · 1/5/10 · Çantayı doldur (27 yer · 675)" görüldü.
Otomatik iksir eşiği can çubuğunda `.auto-pot-warn`, rozet vurgusu ve iksir
bitti uyarısıyla görünür hâle geldi.

**Dokunmatik (R49).** Ölü bölge, basılı tutarak saldırı, iksir/yetenek
rozetleri, ölü durum solması ve `safe-area-inset-bottom` eklendi. Gerçek
dokunmatik cihazda denenmedi; yalnızca birim/CSS/kaynak kapısı var.

**Kayıt kotası (R50).** `storageUsage`/`storagePressure`/`saveQuotaExceeded`
eklendi; oyun kotada 30 sn'de bir, açılışta %85 üzerinde bir kez uyarır.
Ayarlar panelinde doluluk ölçeri var; tarayıcıda "%2 dolu (128 KB / 5120 KB)"
okundu.

**Kapılar.** `verify-daily-variety` (16), `verify-quest-tracker` (8),
`verify-dungeon-rewards` (29), `verify-death-summary` (15), `verify-potions`
(19), `verify-save-quota` (13), `verify-mobile` 8 → 12 kontrol. Toplam 47
`dev/verify-*.mjs` dosyası sıfır hatayla geçti; `node dev/sim.mjs` → `SIM_OK`,
`node dev/bench.mjs` → toplam 0,220 ms (bütçe 2 ms) `UYGUN`.

**Sınır.** Tarayıcıda ölüm ekranı, gerçek satın alma ve kota hatası tetiklenmedi
(kayıt/kese değiştirmemek için); bu üçü yalnızca birim kapılarıyla doğrulandı.

## Tur notu — Av günlüğü detayı ve `/av` komutu (R72–R73)

**Neden.** Av alanı verisi `hint` ve `lastBossAt` alanlarını taşıyordu ama
arayüz hiçbirini okumuyordu; ROADMAP 5'in tek açık maddesi buydu. Alan
kartında yalnızca av/boss sayacı ve ilerleme çubuğu vardı.

**R72 — satır detayı.** `js/systems/hunt.js` içine üç saf yardımcı eklendi:
`elapsedText` (göreli zaman), `ownsSpotUnique` (çanta + kuşanılmış eşya) ve
`spotDetail` (ipucu, son boss, boss'a kalan av, ilerleme, özel eşya etiketi).
`js/data/hunt-spots.js` `spotUnique()` ile özel eşya tanımını dışa açar.
Kart artık ipucunu (`.hr-hint`) ve özel eşya durumunu (`.hr-unique`) yazar;
özel eşyanın **adı yalnızca toplandıysa** görünür, aksi hâlde "henüz düşmedi"
denir — düşüş oranları (`junkChance`, `uniqueChance`) arayüze sızmaz.

**R73 — `/av` komutu.** `chat-ui.js` en yakın alanı `nearestSpot` ile seçer
(sahne + mesafe), yarıçap içindeyse "alanın içindesin" der ve aynı detayı
sohbete yazar; `/yardim` listesine eklendi. Bilinmeyen sahnede yönlendirme
metni döner.

**Kapı.** `dev/verify-hunt-journal.mjs` — 44 kontrol: 46 alanın ipucu/özel
eşya bütünlüğü, göreli zaman sınırları (0/bozuk/gelecek/59 dk/2 sa/3 gün),
kalan av ve yüzde, taşan sayaç, özel eşya etiketi ve çanta/kuşanma taraması,
en yakın alan seçimi/mesafe yuvarlama/yarıçap, arayüz ve CSS bağlantısı,
düşüş oranı sızıntısı olmaması.

**Sınır.** Tarayıcıda av günlüğü ve `/av` bu turda açılıp denenmedi; kapı
modül matematiğini ve kaynak bağlantısını doğruluyor, gerçek DOM çıktısı
görülmedi. Son boss zamanı `Date.now()` ile yerel saate bağlıdır; saat geri
alınırsa "az önce" yazar (negatif fark sıfıra kırpılır).

## Tur notu — Seviye şartlı kuşanma ve dükkân kilidi (R74)

**Sorun.** Eşya tabanlarının her biri `minLevel` taşıyor, dükkân kartı ve
tooltip "Sv 30" yazıyordu; fakat `canEquip()` yalnızca sınıfı kontrol ediyordu.
Yani 1. seviye bir karakter Sv 60 ekipmanı kuşanabiliyor, dükkân da Sv 30 zırhı
1. seviyeye satıp altınını boşa harcatabiliyordu (kart "Sv 30" yazsa bile
düğme aktifti). ROADMAP 6'nın iki açık maddesi de bu boşluğa dayanıyordu.

**Düzeltme.** Seviye kuralı `js/data/classes.js` içindeki yeni
`equipLevelCheck(player, item)` fonksiyonunda tek yerde toplandı; `canEquip()`
ilk adımda bunu çağırır. Dükkân tarafı `js/systems/shop-guard.js` içindeki
`purchaseBlock(player, item)` ile aynı sonucu okur: engel varsa satın alma
altın harcamadan durur, kartta kilit satırı (`.shop-lock`) ve "Kilitli" düğme
görünür. Sınıf şartı satın almayı engellemez — oyuncu takas ya da pazar için
başka sınıfın silahını alabilir; sınıf uygunluğu kartta/tooltip'te kalır ve
kuşanmada `canEquip()` reddeder. Tooltip artık sınıf şartı olmayan yüzük ve
kolyede de seviye engelini yazar ve "Kuşanamaz" der.

**Kapı.** `dev/verify-equip-reqs.mjs` — 34 kontrol: Sv1'in Sv30/Sv40 eşyayı
reddetmesi ve gerekçenin iki seviyeyi de yazması, Sv30'da açılması, sınıf
kilidinin korunması, **her eşya tabanının** kendi seviyesinde açılıp bir seviye
altta kilitlenmesi (195 taban), T13 (Sv60) altı parçanın Sv60'ta kuşanılıp
Sv59'da kilitli olması, kuşanınca saldırı/zırh/canın artması, T13'ün T1'den
güçlü olması, dükkân kilidinin seviyede çalışıp sınıfta çalışmaması ve
arayüz/kaynak bağlantıları (kuşanma envanterden önce kontrol ediliyor, kilitli
düğme pasif, CSS satırı var).

**Tarayıcı.** `?debug=1&scene=town`, gm hesabı (Sv1 savaşçı, 570 altın):
zırh ustası Sv30 sayfasında 15 kartın hepsi "🔒 Bu eşya Sv 30 istiyor (sen
Sv 1)." yazdı ve "Kilitli" düğmesiyle pasifti; kilitli eşyada `buy()` çağrısı
altını (570 → 570) ve çantayı (6 → 6) değiştirmedi. Silah ustasında 8/8 silah
satın alınabilir kaldı (sınıf farkı engellenmiyor). Çantadaki Sv20 kılıçta
tooltip "✖ Bu eşya Sv 20 istiyor (sen Sv 1)." + "Kuşanamaz" gösterdi;
`equipItem` `{ok:false}` döndü ve eşya çantada kaldı. Satın alma akışı tek
senkron blokta denendi: 96 altın düştü (570 → 474), eşya çantaya girdi, satır
"Satıldı" oldu ve yeniden çizimde de öyle kaldı; ardından altın, çanta ve
`row.sold` geri yazılıp `save()` çağrıldı. Kayıt kontrolü: `gold 570`, `6`
eşya, Sv1 — test izi kalmadı.

**Sınır.** Eski kayıtlarda seviyesi yüksek kuşanılmış eşya zorla sökülmez;
istatistikleri korunur, yalnızca yeni kuşanma reddedilir. Düşüşler yaratık
seviyesinden üretildiği için yüksek seviyeli avda oyuncunun seviyesinin üstünde
eşya düşebilir; bu eşya artık "Sv X" şartıyla bekler (satılabilir/takas
edilebilir). 60. seviye ekipmanın görsel kuşanma akışı gerçek bir Sv60
karakterle oynanmadı; istatistik etkisi kapıda modül düzeyinde doğrulandı.

## Tur notu — Pazar ilanlarında seviye şartı uyarısı (R75)

R74 seviye şartını kuşanma ve dükkânda uyguladı; pazar ilanı bu bilgiyi
kullanmıyordu. Sv1 bir oyuncu Sv4-30 arası bir ilanı satın aldığında eşya
çantaya giriyor, kuşanma reddediliyor ve neden yalnızca tooltip'te yazıyordu.

**Değişiklik.** `js/ui/market-ui.js` `renderBuy()` satırı `equipLevelCheck()`
sonucunu okur (`player` yoksa güvenli varsayılan). Seviye rozeti `.l-sv.locked`
sarıya döner, altına `.l-lock` satırı gelir: "🔒 Bu eşya Sv 4 istiyor (sen
Sv 1). Çantanda bekler." Satın alma düğmesi **pasifleştirilmez**; yalnızca
`title` aynı gerekçeyi açıklar. Karar bilinçli: dükkân stoku kalıcı olduğu için
altın boşa gitmesin diye engellenir, pazar ilanı ise süreli ve oyuncudan
oyuncuya — önceden alma, başka sınıf/karakter için alma serbest kalmalı.
`canEquip()` ve `purchaseBlock()` kuralı değişmedi; üç yüzey tek kaynağı
(`equipLevelCheck`) paylaşıyor. `styles-extras.css` içine iki satır CSS eklendi.

**Kapı.** `dev/verify-market-level.mjs` — 28 kontrol: gerekçe metni ve iki
seviye, kendi seviyesindeki eşyada uyarı olmaması, eksik girdide güvenlik,
arayüz bağlantıları (rozet sınıfı, kilit satırı, düğme ipucu, dükkân engelinin
korunması, pazarın `purchaseBlock` kullanmaması, CSS satırı) ve DOM'suz pazar
akışı (seviye üstü ilan satın alınabiliyor: altın düşüyor, eşya çantaya giriyor,
ilan listeden düşüyor, havuz doluyor; kendi ilanı geri çekilebiliyor).

**Tarayıcı.** `?debug=1&scene=town`, gm hesabı (Olcum, Sv1, 570 altın, 6 eşya),
10 bot ilanı: 8 ilanda kilit satırı çıktı, 2 ilan (Sv1) temiz kaldı; kilit
rengi `rgb(251, 191, 36)`. En ucuz kilitli ilan (Savaş Kemeri, Sv4, 60 altın)
satın alındı: `{ok:true}`, altın 570 → 510, çanta 6 → 7, eşya çantada,
ilan düştü, düğme ipucu "… Yine de satın alabilirsin; eşya çantanda bekler."
göründü. Aynı senkron blokta altın, çanta ve ilan geri yazıldı, `save()` ile
kayıt doğrulandı: `gold 570`, `6` eşya, Sv1, `version 1`. Konsolda yalnızca
sekme askıya alınınca oluşan `ws://127.0.0.1:5180/ws ERR_NETWORK_IO_SUSPENDED`
uyarıları vardı; uygulama hatası yok.

**Sınır.** Takas penceresi (`js/ui/trade-ui.js`) ayrı bir metin satırı eklemedi;
oradaki eşya kartları tooltip'i paylaşıyor ve R74'ten beri "✖ Bu eşya Sv X
istiyor" + "Kuşanamaz" gösteriyor — bu akış bu turda tarayıcıda denenmedi.
Pazar filtresine "yalnızca kuşanılabilir" seçeneği eklenmedi.

## Tur notu — Takas penceresinde seviye üstü eşya satırı (R76)

R75'in açık bıraktığı sınır kapandı: takasta karşı tarafın seviye üstü eşyası
yalnızca tooltip'te görünüyordu. Karşı teklif sayacının hemen altına
`#trade-their-warn` satırı eklendi; `tradeLevelWarning()` karşı çantanın
tamamını `equipLevelCheck()` ile tarar, ilk üç eşyayı ad+seviye ile yazar,
kalanı "+N" diye özetler ve uygun eşyada hiç görünmez. Takas engellenmez
(pazar kararıyla aynı); satır "Takas serbest; eşya çantanda bekler." der.

**Kapı.** `dev/verify-trade-level.mjs` → `TRADE_LEVEL_OK (27)`: metin kuralları
(uygun eşyada boş, ilk üç + kalan sayısı, ad/seviye), arayüz bağlantıları
(HTML öğesi varsayılan gizli, render'da güncelleme, CSS) ve DOM'suz
`TradeSystem` akışı (seviye üstü eşya teklife girer, takas tamamlanır, eşya
çantaya geçer, verilen eşya karşıya gider, altın düşer). 51 kapı 0 hata,
`SIM_OK`, bench 0.231 ms (bütçe 2 ms).

**Tarayıcı.** `?debug=1&scene=town`, gm (Olcum Sv1, 800 altın, 6 eşya).
Karşı çantaya Sv40 test eşyası konunca satır çıktı: "🔒 2 eşya seviyeni aşıyor:
Kılıç (Sv 3), Kadim Test Kılıcı (Sv 40). Takas serbest; eşya çantanda bekler.",
renk `rgb(251, 191, 36)`, 10.5 px. Satır görünürken eşya teklife eklendi
(`theirs` büyüdü, kilitler sıfırlandı) — engel yok. Yalnızca Sv1 eşya varken
satır gizli kaldı. Bot stoğu geri yazıldı, pencere kapatıldı; kayıt değişmedi
(`gold 800`, 6 eşya, Sv1). Konsolda yalnızca bilinen ws askıya alma uyarıları.

**Sınır.** Bu turda gerçek bir oyuncuyla (iki istemci) takas denenmedi; akış
DOM'suz `TradeSystem` ve tek tarayıcı sekmesindeki bot takasıyla doğrulandı.

## Tur notu — Çantada seviye kilidi rozeti (R77)

R74–R76 seviye şartını kuşanma, dükkân, pazar ve takasa taşıdı; çanta
panelinde eksik kalan yüzey buydu. `js/ui/item-tile.js` artık `locked`
seçeneğini kabul ediyor: gerekçe doluysa karo `locked` sınıfı alır, seviye
rozeti "🔒 30" olur ve `title` "Eşya — Bu eşya Sv 30 istiyor (sen Sv 1)."
yazar. Kural karoda hesaplanmaz; `js/ui/inventory.js` her çanta karosu için
`equipLevelCheck(player, item)` çağırıp gerekçeyi geçirir (tek kaynak).
Kuşanma yolu değişmedi: tıklama yine `equipItem`'a gider, oyun kendi
gerekçesiyle reddeder, yani iki ayrı kural yok.

**Kapı.** Yeni `dev/verify-bag-lock.mjs` → `BAG_LOCK_OK (31)`: kural (Sv1
oyuncuda Sv30 kilitli, kendi seviyesi serbest), karo davranışı en küçük DOM
iskeletiyle (kilit sınıfı, "🔒 30" rozeti, gerekçeli `title`, tıklamanın hâlâ
çalışması, boş/`null` gerekçede kilit açılmaması, eşyasız karo, kök
sınıfların bozulmaması), çanta bağlantısı, karoların kuralı kendi
hesaplamadığının kanıtı, diğer panellerin bu rozeti kullanmaması ve CSS
kuralları. 52 kapı 0 hata, `SIM_OK`, bench 0.239 ms (bütçe 2 ms).

**Tarayıcı.** `?debug=1&scene=town`, gm (Olcum Sv1, 6 eşya). Çantaya Sv40 test
eşyası eklenince 7 karo da kilitli göründü: seviye rozeti "🔒 20"/"🔒 40",
renk `rgb(251, 191, 36)`, çerçeve `rgba(251, 191, 36, 0.5) dashed 1px`, simge
opaklığı 0.62, `title` gerekçeyi yazıyor. Oyuncu seviyesi 30'a çekilince 6
Sv20 eşyanın kilidi kalktı (sınıf yok, çerçeve `none`, rozet sade "20"),
15'e çekilince 6'sı yeniden kilitlendi. Seviye, çanta ve altın aynı senkron
blokta geri yazıldı, `save()` ile kayıt doğrulandı (`Sv1`, 6 eşya, `gold`
değişmedi). Konsolda hata yok.

**Sınır.** Pazarın "Sat" sekmesindeki karolar ve demirci/eşya vitrini bu
rozeti göstermiyor (bilinçli: kendi bağlamlarında kilit satırı/düğmesi var).
Rozetin gerçek fare üzerinde okunurluğu ekran görüntüsüyle incelenmedi;
ölçüm `getComputedStyle` ve DOM içeriğiyle yapıldı.

## Tur notu — Pazar "yalnızca kuşanılabilir" filtresi (R78)

R75 ilanı seviye şartıyla işaretliyordu; ama 60 ilanın çoğu oyuncunun
seviyesinin üstündeyse satın alma listesi yine kullanılamaz ilanlarla
doluyordu. Filtre çubuğuna "Kuşanabilir" onay kutusu (`#filter-equip`) ve
yeni saf modül `js/systems/market-equip-filter.js` eklendi:

- `splitByEquip(player, listings, onlyEquip)` ilanları `equipLevelCheck` ile
  ikiye böler; oyuncu yoksa ya da kutu kapalıysa hepsi görünür kalır, girdi
  dizisi değişmez, bozuk girdi güvenli.
- `equipFilterNote(hidden)` gizlenen yoksa `null`, varsa tek satır açıklama
  döner ("Bu filtre N ilanı seviyenin altında olduğu için gizledi.
  Kuşanabildiklerin listelendi.").
- `market-ui.js` bölmeyi **sıralamadan önce** yapar ve sayıyı
  `hiddenByEquip` içinde tutar; not yalnızca kutu açıkken listenin üstüne
  çizilir (`.filter-note`). Mevcut R75 kilit satırı ve "yine de satın
  alabilirsin" ipucu korunur; filtre satın almayı engellemez.

**Kapı.** Yeni `dev/verify-market-equip-filter.mjs` →
`MARKET_EQUIP_FILTER_OK (31)`: saf bölme (uygun/seviye üstü/eşyasız, kapalı
filtre, oyuncusuz, bozuk girdi, kopya dönme, Sv15 ara seviye), not,
HTML/CSS bağlantıları, bölmenin sıralamadan önce çalışması ve `Market`
akışıyla canlı ilanlarda bölme + seviye üstü ilanın yine satın alınabilmesi.
53 kapı 0 hata, `SIM_OK`, bench 0.229 ms (bütçe 2 ms).

**Tarayıcı.** `?debug=1&scene=town`, gm (Olcum Sv1). Pazar'a iki test ilanı
eklendi (Sv1, Sv40); kutu kapalıyken 12 satır, açılınca 7 satır kaldı ve
üstte "Bu filtre 5 ilanı seviyenin altında olduğu için gizledi. Kuşanabildiklerin
listelendi." notu çıktı (5: Sv40 test + 4 yüksek seviye bot ilanı). Not
`rgb(251, 191, 36)` / `rgba(251, 191, 36, 0.25)` / 10.5 px; kutu açıkken
etiket `rgb(125, 211, 252)`, `accent-color` aynı. Kutu kapanınca 12 satıra
dönüldü, test ilanları silindi, çanta ve altın değişmedi, kayıt yazıldı.
Konsolda hata yok.

**Sınır.** Filtre durumu kayda yazılmıyor (bilinçli: oturumluk görünüm).
Gerçek fareyle onay kutusuna tıklanmadı; `change` olayı programatik olarak
tetiklendi.

## Tur notu — Çöp satışında taş koruması (R79)

Çöp filtresi taşları yok sayıyordu: taş yuvası dolu sıradan bir eşya "çöp"
sayılıp taşlarıyla satılıyordu; sökülen taş geri gelmediği için (R56) taş
kalıcı olarak kayboluyordu. `js/systems/loot-filter.js` içine
`junkProtection(item, options)` eklendi (taş → `gem`, `upgrade`, `enchant`,
`evolved`, isteğe bağlı `set`, `keepRare` ile `rare`; çöp ise `null`). Çanta
panelindeki "Değersizleri sat" (`sellJunk`), Eskici Vasil (`game.sellJunk`) ve
av otomatik satışı (`shouldAutoSell`) aynı kuralı okur. `sellJunk` artık
`{ gold, sold, kept }` döner; bildirim "… · N eşya korundu" yazar. Taş
koruması ayardan bağımsızdır (`keepUpgrades` kapalıyken de taşlı eşya
satılmaz); geliştirme/efsun koruması eski gibi `keepUpgrades`/`keepRare`
bayrağına uyar.

**Kapı.** Yeni `dev/verify-junk-guard.mjs` → `JUNK_GUARD_OK (39)`: koruma
nedenleri (düz çöp, taşlı, geliştirilmiş, efsunlu, evrimleşmiş, nadir,
sıradışı, boş eşya, kapatma bayrakları, `set` seçeneği), çanta satışı
(yalnızca 2 satıldı, 5 korundu, altın arttı, taş yerinde), otomatik satış
ayarları (`autoSell`, `keepUpgrades`, `minLevel`) ve arayüz bağlantıları
(düğme ipucu, korunan sayısı, Eskici yolu). 54 kapı 0 hata, `SIM_OK`, bench
0.239 ms (bütçe 2 ms).

**Tarayıcı.** `?debug=1&scene=town`, gm (Olcum Sv1). Çantaya iki test eşyası
eklendi (düz hurda, taşlı hurda: Kor Taşı). "Değersizleri sat" düğmesine
programatik tıklama: bildirim "+686 altın · 3 eşya satıldı · 5 eşya korundu";
düz hurda çantadan düştü, taşlı hurda kaldı ve taşı (`kor`) yerinde durdu.
Düğme ipucu yeni metni taşıyor. Eskici yolu yalnızca taşlı hurda varken
satış yapmadı: "1 taşlı/geliştirilmiş çöp eşyan var; Vasil onlara dokunmaz."
(warn). Konsolda hata yok.

**Yan etki ve geri yükleme.** Tıklama sırasında mevcut 2 sıradan eşya da
satıldı (butonun normal davranışı). Deneme karakteri, `backup1` yedeğinden
(6 eşya, 800 altın, Sv1) sayfada geri yüklendi ve `save()` ile doğrulandı.
Not: sayfa yenilenirken oyun kendi `save()`'ini çalıştırdığı için önce
`localStorage`'a yazılan geri yükleme ezilmişti; bu yüzden geri yükleme
sayfa içinde yapılıp yenileme yapılmadı — bu, kayıt davranışının kendisi
(değiştirilmedi).

**Sınır.** Düğmeye gerçek fareyle tıklanmadı; `button.click()` kullanıldı ve
bildirim metni yakalanan `toast` çağrılarından okundu. Eskici diyaloğu
(`interactNpc`) tarayıcıda açılmadı; yalnızca `game.sellJunk()` doğrudan
çağrıldı.

## Tur notu — Model pişirme çekirdeği ve görünüm tabanı (R80)

Görsel planın (`docs/PLAN-VISUAL.md`) 1. adımı. Amaç kod değiştirmeden **tabanı
sayıyla sabitlemek** ve model/FX katmanının FPS düşürmeden büyüyebileceği çekirdeği
kurmak. Görsel çıktı bu turda değişmedi.

- `js/world/model-bake.js` (yeni): `MODEL_LIMITS` (insan 96 / yaratık 64 / efekt
  48), `BAKE_PER_FRAME = 2`, `modelKey()`, `ModelCache` (LRU + isabet/ıska,
  kare bütçesi, ertelenen, kullanılamayan, düşen, toplam/ortalama pişirme ms),
  varsayılan `modelCache` ve `getModelSprite()`.
- `js/world/render.js`: `viewBench(game, frames = 300, warmup = 60)` — aynı sahneyi
  eşzamanlı çizip render p50/p95/max/avg döner; yalnız elle çağrılır.
- `js/game.js`: her karede `modelCache.beginFrame()` (normal + hit-stop yolu);
  `?debug=1` iken `pixelRealm.viewBench(frames)` bağlanır (üretimde yok).
- `js/ui/debug-ui.js`: **Model** satırı — `hits/misses · bakes · bakeMs · kova`;
  veri yokken "—".

**Kapı.** Yeni `dev/verify-model-bake.mjs` → `MODEL_BAKE_OK (36)`: anahtar
(sıra, boş atlama, tek parça, `|` kaçırma, kırpma), önbellek (ilk pişirme, isabet
aynı yüzey, tür tavanları ayrı, LRU düşürme + yeniden pişirme, kare bütçesi ve
erteleme, `createSurface` null → kullanılamaz, `clear`), varsayılan tavanlar ve
bağlantılar (game/debug/render). 55 kapı 0 hata, `SIM_OK`, bench 0.231 ms
(bütçe 2 ms).

**Taban ölçümü** (`?debug=1&scene=forest`, 1 oyuncu, kamera 246×457 px, 30 yaratık
görünen alana elle yerleştirildi, 60 ısınma + 240 ölçüm, eşzamanlı `viewBench`):

| Görünürde | p50 | p95 | max |
|---|---|---|---|
| 0 | 1,8 ms | 4,7 ms | 21,3 ms |
| 10 | 2,7 ms | 7,8 ms | 22,7 ms |
| 20 | 3,1 ms | 8,2 ms | 15,0 ms |
| 30 | 3,9–4,1 ms | **10,4–11,6 ms** | 20,5–23,6 ms |

Yani **av sahnesinde çizim bütçesi zaten aşılıyor** (10 ms); R48'in "p95 8,9 ms"
değeri boş/az yaratıklı sahne içindir. Yaratık başına p95 ≈ **+0,23 ms**. Plan bu
ölçüye göre güncellendi: ilk görsel adım **yaratık pişirme** (adım 2) ve kabulü
30 yaratıkta p95 ≤ 10 ms; insan iskeleti/ekipman sonra gelir.

**Sınırlar.** Sekme arka planda (`document.hidden: true`) idi; `viewBench`
eşzamanlı olduğu için ölçüm geçerli ama **gerçek görünür pencerede tekrar
doğrulanmadı**. Yaratıklar ölçüm için elle yerleştirildi (doğal av dağılımı değil);
kasaba/bot senaryosu (9 bot) ölçülmedi. Gerçek FPS (rAF) ölçülmedi; yalnızca
eşzamanlı çizim süresi ölçüldü. Panelde **Model** satırı "—" gösterdi (bu turda
bilinçli olarak hiçbir çizim pişirmeye bağlanmadı). Deneme karakteri ölçümden
sonra kasabaya (`goToScene('town')`, 820,970) geri alındı ve kayıt yazıldı
(6 eşya, 800 altın, `progress.scene: town`).

## Tur notu — Yaratık pişirme + poz kareleri (R81)

Görsel planın 2. adımı. Amaç: normal yaratık gövdesini her karede yeniden
kurmak yerine **bir kez pişirmek** ve 30 yaratıkta çizim p95'ini 10 ms altına
indirmek. Boss'lar kapsam dışı: parçaları (taç, kanat, cast kolu, öfke alevleri)
sürekli değiştiği ve ekranda en çok birkaç tane olduğu için anlık çizilir.

- `js/world/monster-art.js`: `MONSTER_POSES` (duruyor 2 / hazırlık 2 / hasar 1),
  `monsterPose()` (kare seçimi), `monsterSpriteBox()` (1× mantıksal kutu),
  `monsterSprite()` (pişmiş gövde + kutu ölçüsü). Pişirme anahtarı yalnız görsel
  alanları taşır: `şekil:renk:aksan:yarıçap×2:poz+kare(+f)`. Kimlik, konum ve can
  anahtara girmez; eşyalar gibi anahtar düşürmeye ihtiyaç yoktur. Yön anahtara
  girmez: tek kare pişer, `scale(-1,1)` ile aynalanır.
- Hazırlık (`windup`) ve hasar (`hitFlash`) kareleri taban çizgisinden ezilir
  (hazırlık ×1,04/×0,94 ve ×1,08/×0,88; hasar ×1,05/×0,93). Böylece telegraf
  yalnız yerdeki halkayla değil **duruşla** da okunur; karede maliyeti yoktur.
- `js/world/render.js`: `drawMonster` önce `monsterSprite()` dener; sprite varsa
  yalnız `drawImage` + 0,7 px nefes kaydırması ("Hareketi azalt" kapatır) kalır.
  Bütçe dolduysa (ilk karşılaşma karesi) eski anlık `drawMonsterBody` yolu
  çalışır. `viewBench` artık kare başına `modelCache.beginFrame()` çağırır; bu
  olmadan ölçüm oyunu değil tükenmiş bütçeyi ölçüyordu (`deferred: 10800`).
- `dev/verify-monster-model.mjs` (yeni): **MONSTER_MODEL_OK (39)** — kare seçimi
  (duruş döngüsü, hazırlık iki kare, hasar+flaş, büyü kanalı, yaratık başına faz),
  kutu (taban çizgisi, gövde sığması, hayalet için uzun kutu, küçük yarıçap
  tabanı), pişirme (tek çizim, isabet, palet/poz ayrı anahtar, boss `null`, kare
  bütçesi + erteleme), bağlantılar ve sıcak yolda gradyan yasağı.

**Kapı.** 56 kapı 0 hata, `SIM_OK`, bench **0,225 ms** (bütçe 2 ms; R80: 0,231).
Piksel sondası (tarayıcı, 12 arketip, r=16): 12/12 arketipte sol/sağ/üst/alt
kenarda kırpma yok. Sondada alt kenarda 1–2 px kırpma görüldüğü için varsayılan
kutu 3,8r → **4,0r**, hayalet kutusu 4,6r → **4,9r** yapıldı; ölçüm sonrası
tekrarlandı (`clipB: false`).

**Ölçüm** (`?debug=1&scene=forest`, gm, 1 oyuncu, kamera 246×457 px, 30 yaratık
görünen alana halka hâlinde elle yerleştirildi, her koşum 60 ısınma + 300 ölçüm,
`viewBench` üç kez):

| Koşum | p50 | p95 | max | Not |
|---|---|---|---|---|
| R80 taban (30 yaratık) | 3,9–4,1 ms | 10,4–11,6 ms | 20,5–23,6 ms | bütçe aşıldı |
| R81 · 1 | 2,2 ms | **5,2 ms** | 28,5 ms | 8 sprite, 32.362 isabet / 38 ıska |
| R81 · 2 | 2,2 ms | **5,2 ms** | 18,6 ms | |
| R81 · 3 | 2,3 ms | **5,4 ms** | 19,1 ms | |

30 yaratıkta p95 **≈ yarıya indi** (10,4–11,6 → 5,2–5,4); adım 2 kabulü
(≤ 10 ms) tuttu. Kalan maliyet artık gövde çizimi değil: gölge, hale, isim/HP
çubuğu, hedef halkası ve zemin. Bu boşluk adım 3–9'un görsel katmanları içindir.

**Sınırlar.** Sekme arka planda (`document.hidden: true`) idi; `viewBench`
eşzamanlı olduğu için ölçüm geçerli ama **gerçek görünür pencerede tekrar
doğrulanmadı**. Yaratıklar ölçüm için elle yerleştirildi (30'u 3 arketip: kurt,
goblin, wisp); doğal av dağılımı ve 9 botlu senaryo ölçülmedi. rAF FPS'i
ölçülmedi, yalnız eşzamanlı `renderScene` süresi. Görsel sonuç ekran görüntüsüyle
incelenmedi; hizalama/kırpma yalnız piksel sondasıyla sayısal olarak doğrulandı.
Pişmiş kareler 1× mantıksal çözünürlükte (`dpr` çarpımı yok), ekranda `zoom`/`dpr`
ile ölçeklenir. `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.

## Tur notu — İnsan iskeleti + pişmiş figür (R82)

**Ne değişti.** `figure-art.js` iskeleti `humanRig()` içinde toplandı ve figür
pişirilebilir hâle geldi (`humanPose`, `humanSpriteBox`, `humanSprite`).
`drawHuman` ölçülerini artık `humanRig`ten alıyor (tek kaynak); kancalar
(`behind`/`body`/`over`) imza değiştirmedi. `render.js` oyuncu ve botlarda
`drawHumanOrSprite()` kullanıyor: gövde sprite'tan, pelerin/sadak/miğfer/omuzluk/
silah canlı.

| Katman | Pişer? | Neden |
|---|---|---|
| bacak, bot, etek, gövde, kollar, baş | ✅ | her karede aynı, pahalı (yol + gradyan) |
| `body` kancası: zırh plakası, amblem, kemer, kese | ✅ | katman sırası ön kolun **altında** kalmalı; pişince sıra korunur |
| `behind`: pelerin, okçu sadağı | ❌ | zamana göre dalgalanır (`time`, `stride`) |
| `over`: miğfer, omuzluk, sınıf başlığı, silah | ❌ | donanıma ve savurma fazına bağlı |

**Kutu.** 34×62 mantıksal piksel (1×), taban `oy = 59`. 36 varyant (2 yön × 3
build × 7 kare) dönüşüm izleyen sahte ctx ile ölçüldü: hiçbir nokta kutunun
dışına taşmıyor, figür kutunun %70'inden fazlasını kullanıyor. Cübbe + sakal
yolu ayrıca sınandı (ilk turda `stride` cübbe dalında tanımsızdı; botlar
ölçülürken yakalandı ve düzeltildi, kapıya cübbe varyantı eklendi).

**Kapı.** Yeni `dev/verify-human-model.mjs` 51 kontrol: ızgara, iskelet paritesi
(`drawHuman` çıktısı = `humanRig`), kutu sınırları, pişirme/eleme/bütçe, anahtarın
konum-yön-zaman bağımsızlığı, `render.js` bağlantısı ve sıcak yolda gradyan/yol
yasağı. Dizin bütünü: **57 kapı 0 hata**, `SIM_OK`, bench **0,231 ms** (bütçe 2).

**Ölçüm** (aynı sahne, 1 oyuncu + 9 bot halkada; 60 ısınma + 300 ölçüm ×3):

| Yol | p50 | p95 |
|---|---|---|
| anlık (bütçe 0 → `drawHuman`) | 4,5–4,7 ms | 10,0–10,9 ms |
| pişmiş (R82) | 2,3–2,4 ms | **4,8–6,4 ms** |

30 yaratık halkası p95 **4,7–5,2 ms** (R81: 5,2–5,4). Doğal orman p95 3,4–4,3.
Piksel paritesi: aynı `time`/kamera ile iki yol arasında **0 fark** (344.800 px);
duyarlılık kontrolü olarak oyuncu 12 px kaydırıldığında 1.082 piksel değişiyor.

**Sınırlar.** NPC'ler hâlâ anlık yoldan çiziliyor (adım 4–5'in konusu) — kalabalık
kasaba sahnesi bu turda ölçülmedi. `over` kancası (omuzluk radial gradyanı, şapka,
silah) canlı; kare başına maliyeti adım 4'te ele alınacak. Sekme arka planda
(`document.hidden: true`) olduğu için rAF FPS'i ölçülmedi; sayılar eşzamanlı
`renderScene` süresidir. Görsel sonuç ekran görüntüsüyle incelenmedi; parite
sayısal piksel karşılaştırmasıyla doğrulandı. Pişmiş kareler 1× mantıksal
çözünürlükte (`devicePixelRatio` yok), ekranda `zoom` ile ölçekleniyor.
`SAVE_VERSION` değişmedi; yeni kayıt alanı yok.

## Tur notu — Katmanlı ekipman pişirmesi (R83)

**Ne değişti.** Donanım katmanı (omuzluk, kolye, yüzük, sınıf başlığı, miğfer)
sprite'a girdi. Karede insan başına kalan iş: bir `drawImage` + silah çizimi
(+ pelerin). Pelerin zamana göre dalgalandığı ve her karede yeni anahtar
üretmemesi gerektiği için canlı bırakıldı; silah savurma fazına bağlı olduğu
için canlı.

| Katman | R82 | R83 |
|---|---|---|
| gövde, bacak, etek, kollar, baş, zırh plakası | pişer | pişer |
| omuzluk, kolye, yüzük, başlık/miğfer | canlı | **pişer** |
| pelerin, sadak | canlı | canlı |
| silah | canlı | canlı |

**Anahtar.** `spriteKey` kask türü/kademesi/efsunu/rengi, kolye ve yüzük
nadirliğini taşır. Böylece kask değişince eski kare gösterilmez; aynı görünümde
konum/zaman değişince yeniden pişmez.

**Kutu.** 36×70 (taban `oy = 67`). 9 insan karesi (savaşçı/şifacı/okçu/büyücü)
piksel sondasıyla tarandı: hiçbir karede kenara değen opak piksel yok. Kask
takılı varyant ayrıca denendi (Yıldız Başlık, `cloth`): bbox 4…31 × 13…68,
kırpma yok.

**Kapı.** Yeni `dev/verify-human-gear-model.mjs` 19 kontrol (donanım pişer,
pelerin/silah pişmez, bölünmemiş `over` de pişebilir, kask/kolye/yüzük anahtara
girer, oyuncuda canlı `over` yok, botlarda `bakeOver`/`liveOver` ayrımı, kutu
ekipman taşmalarını kapsar). Dizin: **58 kapı 0 hata**, `SIM_OK`, bench
**0,229 ms** (bütçe 2).

**Ölçüm** (1 oyuncu + 9 bot halkada, 300 kare + 60 ısınma ×2, `viewBench`):

| Yol | p50 | p95 |
|---|---|---|
| anlık (`maxBakesPerFrame = 0`) | 4,6 ms | 6,7–8,6 ms |
| pişmiş (R83) | **2,1 ms** | **2,9–3,0 ms** |
| R82 (donanım canlı) | 2,3–2,4 ms | 4,8–6,4 ms |

**Piksel farkı.** Yalnız oyuncu (tam sayı konum) ile aynı kare karşılaştırıldı:
946 piksel, ortalama kanal farkı **0,11/765**. Kaynağı yapısal değil: sprite 1×
mantıksal çözünürlükte pişip ekranda 1,75× ölçekleniyor; omuzluğun yumuşak
radial gradyanı bu ölçeklemede yuvarlanıyor. Silüet, renk ve katman sırası aynı.

**Sınırlar.** Pelerin ve silah hâlâ kare başına çiziliyor (pelerin adım 5/LOD,
silah adım 6'da ele alınacak). NPC'lerin `over` kancası (örs, kılıç tezgâhı,
kalkan) pişmiyor — kalabalık kasaba sahnesi ölçülmedi. Kask sondası yalnız
`cloth` türüyle yapıldı; `heavy`/`leather` türleri ve +6 efsun gölgesi
(`shadowBlur`) piksel sondasıyla denenmedi. Sekme arka planda olduğu için rAF
FPS'i değil eşzamanlı `renderScene` süresi ölçüldü; ekran görüntüsü alınmadı.
`SAVE_VERSION` değişmedi; yeni kayıt alanı yok.

## Tur notu — LOD, "Basit modeller" ve NPC pişirmesi (R84)

**Ne değişti.**
- **Basit modeller** ayarı (varsayılan kapalı): açıkken `humanSprite()` ve
  `monsterSprite()` hiç pişirmez, `null` döner; çağıran anlık yolu çalıştırır.
  Amaç zayıf cihaz yedeği — pişirme kapalıyken oyun aynı görünür, yalnız daha
  yavaş çizer.
- **LOD**: `humanDetail(x, y, view)` figürün görüş merkezine uzaklığını
  yarıçapa oranlar; **%95**'i geçen (ekranın en dışına düşen) figürde pelerin ve
  silah canlı katmanı atlanır. Eşik ilk turda 0,78'di; görünür bir figürün
  silahını kesiyordu, bu yüzden görüş sınırına çekildi. Karar her karede
  `renderScene`nin güncellediği `lodView` ile veriliyor; kare başına maliyeti
  iki mutlak değer ve iki bölme.
- **NPC pişirmesi**: `drawNpcFigure` artık `drawHumanOrSprite`dan geçiyor.
  Prop'lar (örs, kılıç rafı, kalkan, sandık, asa) sağa taştığı için
  `humanSprite` `boxPad` ile kutu genişletiyor: NPC karesi **50×70**. NPC'ler
  durduğu için tek kare pişiyor; nefes tek `translate`.

**Kapı.** Yeni `dev/verify-model-lod.mjs` 26 kontrol: LOD sınırları, ayarın
varsayılanı, basit modda iki sprite'ın da `null` dönmesi ve sayaçların artmaması,
ayar kapanınca yeniden pişmesi, NPC kutusunun `boxPad` ile genişlemesi ve
bağlantı kaynakları. Dizin: **59 kapı 0 hata**, `SIM_OK`, bench **0,254 ms**
(bütçe 2).

**Ölçüm** (kasaba, demirci tezgâhının yanında 4 görünen figür; 240 kare + 50
ısınma ×2):

| Mod | p50 | p95 |
|---|---|---|
| pişmiş (R84) | **0,5–0,6 ms** | **1,0–1,4 ms** |
| anlık (bütçe 0) | 1,3–1,4 ms | 2,3–2,6 ms |
| "Basit modeller" | 1,2 ms | 2,0–2,1 ms |

"Basit modeller" koşumunda `bakes: 0` — yedek yol gerçekten devrede. Orman
(1 oyuncu + 9 bot, 300/60 ×2): p50 1,5–1,6 / p95 2,4–2,5. Piksel: kasabada 3
NPC karesi (50×70) ve oyuncu (36×70) tarandı, hiçbirinde kenara değen opak
piksel yok. Ayar panelinde anahtar DOM'da doğrulandı (15 anahtar, işaretsiz).

**Sınırlar.** LOD yalnız ekranın en dışına düşen figürleri sadeleştirir; görünen
alanda kazanç yok (kamera 246×457, tüm figürler yakın). NPC'lerin tezgâh
prop'ları artık pişiyor ama NPC'lerin kendi animasyonu yok (nefes dışında), bu
yüzden kare hızı düşürme gerekmedi. Kasaba sahnesi ölçümü 4 görünen figürle
yapıldı; 9 NPC'nin tamamının göründüğü kalabalık an ölçülmedi. Sekme arka
planda olduğu için rAF FPS'i değil eşzamanlı `renderScene` süresi ölçüldü; ekran
görüntüsü alınmadı. `SAVE_VERSION` değişmedi; yeni kayıt alanı yok.

## Tur notu — Pişmiş savurma yayı (R85)

**Ne değişti.** Savurma izi `world/swing-fx.js` modülüne taşındı ve yay **8
kare** olarak pişiriliyor. Kare ilerledikçe yay incelir/solar; kare başına sabit
alfa pişirmeye gömülü. Yay `aim = 0` yönünde pişip ekranda döndürüldüğü için
yön ve konum anahtara girmiyor; `dir < 0` aynalama ile çözülüyor. Silahın
yarıçapı farklıysa (savaşçı 26, diğer sınıflar 18, ağır silah +3) sprite
ölçekleniyor — çizgi kalınlığı da aynı oranda ölçekleniyor, bu yüzden anahtar
sayısı silah başına 32'de kalıyor.

| Katman | Önce | Sonra |
|---|---|---|
| savurma yayı | kare başına 3 `arc` + yuvarlak uç | 8 kare pişmiş, karede 1 `drawImage` |
| yedek | — | bütçe dolunca `drawSwingStrokes` (eski çizim) |

**Kapı.** Yeni `dev/verify-slash-fx.mjs` 38 kontrol: 8 kare ve alfa eğrisi,
anahtarın renk/ağırlık/genişlik/kare taşıyıp yön-yarıçap taşımaması, kutu
kırpması (yay noktaları dönüşümle örneklenir), bütçe/erteleme, `fx` tavanı,
çizim yolunda yol kurulmaması, yarıçapın ölçeklenmesi, aynalama ve anlık yedek.
Eski `verify-combo-input` yayın taşındığı yeri (`swing-fx.js`) okuyacak şekilde
güncellendi. Dizin: **60 kapı 0 hata**, `SIM_OK`, bench **0,244 ms** (bütçe 2).

**Ölçüm** (yay sürekli açık, 1 oyuncu, 300 kare + 60 ısınma ×2):

| Mod | p50 | p95 |
|---|---|---|
| pişmiş yay (R85) | **0,9–1,0 ms** | **1,6–2,0 ms** |
| anlık yay | 1,2 ms | 2,1 ms |

Fark küçük çünkü yay zaten üç ince çizgi; kazanç savurma penceresinde
(0,18 s) hissedilir, sürekli savaşta ~0,2–0,3 ms. Piksel: iki yol arasında 671
piksel, ortalama kanal farkı 0,079/765 — döndürülen sprite'ın yeniden
örneklenmesinden; silüet, renk ve katman sırası aynı.

**Sınırlar.** Yarıçap ölçeklendiği için çizgi kalınlığı da ölçekleniyor: savaşçı
olmayan sınıflarda yay eskisinden oransal olarak ince (18/34). Bu bilinçli bir
tercih (oransal görünüm), ayrı anahtar üretmemek için. Yay yalnız oyuncunun
`attackAnim` penceresinde çizilir; botların savurmasında iz yok (eskiden de
yoktu). Ölçüm yay sürekli açıkken yapıldı — gerçek vuruş penceresinde kare
başına maliyet aynı ama süre 0,18 s. Sekme arka planda olduğu için rAF FPS'i
değil eşzamanlı `renderScene` süresi ölçüldü; ekran görüntüsü alınmadı.
`SAVE_VERSION` değişmedi; yeni kayıt alanı yok.

## Tur notu — Pişmiş temas karesi (R86)

**Ne değişti.** Temas (kritik vuruş ve mace/relic darbesi) her karede radyal
gradyan + 8 ışın + şok halkası = 10 yol kuruyordu. Artık `world/impact-fx.js`
içinde **2 kare** pişiyor: doğuş karesi dar, sönüş karesi geniş. Işın dönüşü
(`seed`) çizim anında `rotate`, darbe yarıçapı `k = size / REF_SIZE[kare]`
ölçeğiyle veriliyor — böylece anahtar sayısı renk × kritik × kare ile sınırlı
(2 renk × 2 × 2 = 8 anahtar; `fx` LRU 48).

| Katman | Önce | Sonra |
|---|---|---|
| temas | kare başına gradyan + 10 yol | 2 kare pişmiş, karede 1 `drawImage` |
| kritik | normal temasla aynı | ayrı anahtar: beyaz çekirdek, parlak ışın, kalın halka |
| kıvılcım | sahne başına sınırsız | `SPARK_CAP = 16` |

**Kapı.** `dev/verify-impact-fx.mjs` (51 kontrol): kare sayısı/büyüme, anahtarın
konum-açı-yarıçap taşımaması, oransal alfa değerleri (0,888 / 0,556), kritik
varyantının farkı (ışın, halka, beyaz eşiği), kutu kırpması, ölçeğin yarıçapla
orantısı, karede yol kurulmaması, alfanın geri verilmesi, yedek yolun eski
alfaları koruması ve bağlantılar (render tek çağrı, `crit: true`, kıvılcım
tavanının push öncesinde olması). Dizin: **61 kapı 0 hata**, `SIM_OK`, bench
**0,262 ms** (bütçe 2).

**Ölçüm** (24 eşzamanlı temas — gerçek oyunda olmayan en kötü hâl):

| Mod | p50 | p95 |
|---|---|---|
| pişmiş temas (R86) | **2,0–2,1 ms** | **6,0–6,5 ms** |
| anlık temas | 2,5 ms | 7,3–7,8 ms |

Tek temasta fark ölçüm gürültüsünün altında; kazanç temas sayısıyla büyüyor
(kare başına 10 yol yerine 1 `drawImage`). Piksel: 1.499 piksel, ortalama kanal
farkı 0,16/765 — 1× pişen sprite yarıçap 22'de 1,37× büyütüldüğü için ince
ışınlarda hafif yumuşama; çekirdek, renk ve katman sırası aynı.

**Sınırlar.** 2 kare, sürekli büyüyen bir efekti ikiye böldüğü için ışın
uzunluğunda en fazla `0,85·|g - g_kare|·size` kadar sapma var (en kötü ~6 px,
yarıçap 30'da). Kutu 108 px 18 referansa göre; yarıçap 30'da sprite 1,8×
büyütülüyor, bu yüzden çok büyük boss darbelerinde ışınlar bir tık yumuşak.
Kıvılcım tavanı yeni kıvılcımı **düşürür** (eskisini çalmaz) — 16 dolu
sahnede ek kıvılcım görünmez, bu bilinçli. Ölçüm `renderScene` süresi; rAF FPS'i
ve ekran görüntüsü yok (sekme arka planda). `SAVE_VERSION` değişmedi.

## Tur notu — Toplu mermi çizimi (R87)

**Ne değişti.** Görsel planın 8. adımı mermilerdi ve beklenen çözüm, ok/küre
sprite'ını 1× pişirip karede `translate/rotate/drawImage` ile çizmekti. Ölçüm bu
yolu çürüttü, yerine **toplu yol çizimi** geldi.

**Önce denenen (reddedilen) sprite yolu.** `projectile-fx.js` ilk hâlinde ok
(36×12), küre (62×26) ve ateş (70×38) sprite'larını pişiriyor, çizimde
döndürüyordu. Ölçüm (200 mermi, 120 kare + 30 ısınma ×6, aynı oturum):

| Mod | p50 | p95 |
|---|---|---|
| anlık yol (mermi başına 2–3 yol) | 2,7 ms | 5,25 ms |
| pişmiş sprite (`rotate` + `drawImage`) | **3,15 ms** | **6,35 ms** |

Tek tür bazında da aynı sonuç: ok 2,8–2,9 → 3,0–3,1; küre 2,6 → 3,0; ateş 2,8–2,9
→ 3,0–3,1 ms. Sebep `zoom = 1,75`: 1× sprite her karede 1,75× yeniden
örnekleniyor, dört köşe dönüşümü + filtreleme mermi başına yol çizmekten pahalı.
Piksel karşılaştırması da olumsuzdu: 921.600 pikselin 7.587'si farklı, en büyük
kanal farkı 149 (kenarlar yumuşamış). Bu yüzden sprite/önbellek yolu koddan
tamamen çıktı; `fx` LRU'suna yeni anahtar eklenmiyor.

**Yeni yol: kova başına tek yol.** `js/world/projectile-fx.js`:
- `isProjectile(fx)` → `arrow|orb|poison|fire`. `renderScene` bu efektleri görüş
  alanı süzgecinden **sonra** bir diziye toplar, döngü biter ve
  `drawProjectiles(ctx, projectiles)` bir kez çağrılır. Kırpma, `sceneId` ve
  ekran dışı davranışı eskisiyle aynı kalır.
- Kova anahtarı `tür|renk|alfa`. Alfa `PROJ_ALPHA_STEPS = 4` kademede toplanır
  (0,25 / 0,5 / 0,75 / 1); 240 ms ömürde kademe geçişi görünmez ve `globalAlpha`
  kova başına bir kez kurulur.
- Ok tek yolda tüm gövdeler (`moveTo/lineTo`), ikinci yolda tüm uçlar; küre
  tek yolda gövdeler, tek yolda haleler, tek yolda kuyruklar. Geometri eski
  `render.js` dalıyla birebir: gövde `−26…0`, uç `(5, 0)/(−5, ±4)`, küre 6/12
  (ateş 10/18), kuyruk `0,18 × mesafe`, alfa 1 / 0,45 / 0,55.

**Ölçüm** (200 karışık mermi, 120 kare + 30 ısınma ×5): p50 **2,3 ms**, p95
**5,2 ms**; anlık yol p50 2,7 / p95 5,25. 200 aynı renk ok kare başına **2 yol,
1 çizgi, 1 dolgu** kurar (eskiden 400/200/200); 50 küre 3 yol ve 100 yay kurar.
Piksel (4 mermi, t = 1, 400×300 offscreen): boyanan 2.254 pikselin 336'sı farklı,
en büyük kanal farkı 20/255 — fark yalnız alt yolların birleştiği kenar
yumuşatmasında, renk/konum/şekil aynı.

**Sınırlar.** Alfa kademesi 0,25: bir mermi ömrünün son çeyreğinde 0,25 yerine
0,1 alfasında olsaydı ~0,15 daha soluk görünürdü; 240 ms'de bu fark ölçülemedi,
görsel olarak da denenmedi. Mermiler artık diğer efektlerin **üstünde** çiziliyor
(döngüden sonraki tek çağrı); eskiden fx sırasına karışıyorlardı. FPS
ölçülmedi (sekme arka planda, rAF duruyor) — yalnız `renderScene` süresi ölçüldü;
ekran görüntüsü de alınmadı. `SAVE_VERSION` değişmedi.

## Tur notu — Vuruş hissiyatı: yönlü geri savurma (R88)

Görsel planın 9. adımı "hazırlık karesi, yönlü geri savurma, darbe donması" diyor.
İlk ve üçüncü parça zaten koddaydı; bu turda ikisi **kapıya bağlandı**, eksik olan
geri savurma eklendi.

**Mevcut iki parça (değişmedi, doğrulandı).**
- Hazırlık karesi: `monsterPose` `monster.windup.t / windup.total` oranından 2 kare
  seçer; `makeWindup` telegraph'ı aynı `total` ile kurar (`windupTime || meta.total`).
  Yani poz ile tehlike alanı aynı saati kullanır; hasar karesi (`hitFlash`) hazırlık
  karesini ezer, temas okunur kalır.
- Darbe donması: `game.js` vuruşta `result.crit ? 0.045 : (basic ? step.hitStop : 0.012)`,
  hasar alırken 0,035 sn. Donma karesi `update` çağırmaz, yalnız `modelCache.beginFrame()`
  + `renderScene` çalışır; simülasyon ilerlemez.

**Yeni: yönlü geri savurma.** `systems/feel.js`:
- `RECOIL_LIFE = 0.12`, `RECOIL_MIN_PX = 1`, `RECOIL_MAX_PX = 2`.
- `recoilFor(origin, target, weight)`: kayma vuruş yönünün tersine, birim vektör ×
  (1 + ağırlık). Kritik/bitirici 1 → 2 px, hafif vuruş 0,45 → 1,45 px; ağırlık
  0–1 aralığına kırpılır. Yön yoksa (aynı nokta) sıfır ömürlü nesne döner.
- `recoilOffset(recoil, out)`: karesel sönüm, `out` yeniden kullanılır (sıcak yolda
  kare başına yeni nesne yok).
- `game.js` savurmayı oyuncu vurunca (`recoilFor(monster, player, …)`) ve oyuncu
  hasar alınca (`recoilFor(sourceMonster, player, 0.6)`) kurar; ömür `camPunch`
  bloğunun yanında söner. Hasar/menzil/zamanlama hesabına giren alan yok.
- `render.js` oyuncu dalında kayma varsa `save/translate/restore`; "Hareketi azalt"
  açıkken hiç hesaplanmaz.

**Ölçüm** (tarayıcı, `?debug=1&scene=forest`, gm, 431×800, dpr 1, zoom 1,75):

| Durum | Değişen piksel (tüm kanvas) |
|---|---|
| kontrol (savurma yok → savurma yok) | 0 (gürültü yok) |
| savurma 2 px, tam ömür | 6.387 (oyuncu kutusu x 166–272, y 277–420; en büyük kanal farkı 203) |
| savurma 2 px, yarım ömür (karesel sönüm) | 3.858 |
| `reducedMotion` açık + savurma | 0 |

Donma karesi elle sürüldü (`g.loop(now + 16)`, `hitStop = 0,045`): `game.time` ve
`player.y` değişmedi, `hitStop` 0,045 → 0,0285. `renderScene` (300 kare + 60 ısınma
×3, aynı sahne): savurma açık p95 **2,6–3,6 ms** (p50 1,2–2,2), kapalı p95
**3,6–3,8 ms** (p50 2,1–2,3) — fark ölçüm gürültüsünün altında; savurma yalnız
0,12 sn boyunca tek `save/translate/restore` ekliyor.

**Bulunan hata.** İlk tarayıcı denemesinde "Hareketi azalt" açıkken
`TypeError: Cannot read properties of null (reading 'x')` çıktı: `recoil` null
olabiliyor, çizim dalı yine de `recoil.x` okuyordu. `if (recoil && …)` kontrolü
eklendi; kapı artık bu null kontrolünü de arıyor. Node kapıları hatayı yakalamadı,
çünkü sorun yalnız gerçek render dalında.

**Kapı.** `dev/verify-impact-feel.mjs` (15 kontrol): savurma matematiği, yön,
ağırlık kırpma, karesel sönüm, yeniden kullanılan çıktı, `game.js` bağlantısı ve
sönümü, hasar formülüne dokunulmadığı, donma süreleri ve donma karesinin `update`
çağırmadığı, render'ın `reducedMotion` kapısı ve null kontrolü, hazırlık karesinin
telegraph ile aynı saati kullandığı, hasar karesinin hazırlığı ezdiği.
Toplam **63 kapı, 0 hata**; `SIM_OK`; bench **0,226–0,231 ms** (bütçe 2 ms).

**Sınırlar.** FPS ölçülmedi (sekme arka planda, `rAF` duruyor) — yalnız `renderScene`
süresi ölçüldü. Savurma gözle/screenshot ile incelenmedi; 2 px'lik kayma piksel
farkıyla doğrulandı, "hissi" değerlendirilmedi. "Hareketi azalt" yalnız savurmayı
ve kamera vurgusunu kapatıyor; **darbe donması açık kalıyor** (kamera hareketi
değil, bilinçli tercih). `SAVE_VERSION` değişmedi.

## Tur notu — Sıcak yol denetimi ve gölge pişirmesi (R89)

Görsel planın 10. (son) adımı bir optimizasyon turu: sıcak yolda gradyan/ayırma
taraması, tavan ayarı, 1× sprite kanıtı, son ölçüm tablosu ve `ART.md` güncellemesi.

**Bulgu.** Oyuncunun temas gölgesi her karede `createRadialGradient` + `ellipse` +
`fill` kuruyordu; renk durakları ve yarıçap sabit olduğu için tekrar tekrar aynı
gradyan üretiliyordu. Figürün kendisi, yaratıklar ve efektler zaten pişmişti
(R82–R87) — gölge bu zincirin son halkasıydı.

**Değişiklik.** Yeni `js/world/shadow-fx.js`:
- Gradyan **bir kez** 44×17 yüzeye pişer (`SHADOW_W/H`, merkez 22/8,5); karede
  kalan iş `ctx.drawImage(sprite, px - 22, baseY + 3 - 8.5)`.
- Pişirme bütçesi doluysa veya "Basit modeller" açıksa **aynı** `SHADOW_STOPS`
  listesiyle anlık yol çalışır; gölge hiçbir karede kaybolmaz.
- Tek anahtar (`fx|player-shadow`): konum anahtara girmez, LRU şişmez.
- `render.js` içindeki 14 satırlık gölge bloğu tek çağrıya indi.

**Gradyan/ayırma taraması.**
- `drawPlayer` içinde 5 gradyan kaldı; hepsi pişirme anında çalışan `detail` geri
  çağrılarında (`behind`/`body` → sadak, pelerin, zırh plakası, asa, şapka).
  Kare yolunda (`drawHumanOrSprite` sonrası) gradyan yok.
- `drawMonster` gövdesinde doğrudan gradyan yok: gövde `monsterSprite` → tek
  `drawImage`; baked yaratık gövdesi (`drawMonsterBody` normal dal) gradyan kurmuyor.
  Boss/worldBoss hâlâ anlık (ekranda en çok 6), auraları bilinçli istisna.
- Yeni kural `ART.md` "Efekt dili" ve kapıya yazıldı.

**1× kanıtı.** `model-bake.js` kodunda `devicePixelRatio` ya da dpr çarpanı yok;
`canvas.width = width` ile mantıksal kutu açılıyor, ölçek çizimde `zoom`/`dpr` ile
geliyor. Kapı bunu ve 96/64/48 + `BAKE_PER_FRAME = 2` tavanlarını kilitliyor;
55 `fx` anahtarı pişirilince boyut 48, tahliye 7 (kapıda ölçüldü).

**Ölçüm** (tarayıcı, `?debug=1&scene=forest`, 431×800, dpr 1, zoom 1,75):

| Ölçüm | Sonuç |
|---|---|
| `drawPlayerShadow`, pişmiş yol | 0 gradyan / kare |
| `drawPlayerShadow`, anlık yol | 1 gradyan / kare |
| iki pişmiş kare arası fark | 0 piksel (deterministik) |
| pişmiş vs anlık gölge | 1.518 piksel, ortalama kanal farkı 2,5/765, en büyük 27 |
| `renderScene` 300 kare ×3, pişmiş | p50 1,2–2,2 ms · p95 3,0–3,9 ms |
| `renderScene` 300 kare ×3, anlık | p50 1,2–2,2 ms · p95 3,0–3,6 ms |

**Yorum.** Hız farkı ölçüm gürültüsünün altında: kazanç kare başına 1 gradyan +
1 yol, bu çözünürlükte görünmüyor. Değişiklik bu yüzden "hızlandı" diye değil,
**tutarlılık** için tutuldu — sıcak yolda artık gradyan kuran oyuncu çizimi yok.
Görsel bedeli var: pişmiş gölge 1,75× yeniden örneklendiği için kenarı bir tık
yumuşak (en büyük fark 27/255, ortalama 2,5). Beğenilmezse `drawPlayer`
tek satırla anlık yola dönebilir (bkz. gölge bloğu).

**Kapı.** `dev/verify-visual-budget.mjs` (14 kontrol): tavanlar, 1× kanıtı, gölge
boyutu/merkezi, bir kez pişirme + önbellek isabeti, bütçe dolu ve "Basit modeller"
yedekleri, iki yolun aynı durakları kullanması, `drawPlayer` kare yolunda gradyan
olmaması, `drawHumanOrSprite` sırası, `drawMonster`/`drawMonsterBody` gradyansızlığı,
`beginFrame` çağrısı ve LRU tahliyesi. Toplam **64 kapı, 0 hata**; `SIM_OK`;
bench **0,232 ms** (bütçe 2 ms).

**Sınırlar.** FPS ölçülmedi (sekme arka planda, `rAF` duruyor) — yalnız `renderScene`
süresi. Gölge gözle/screenshot ile bakılmadı; fark piksel ölçümüyle raporlandı.
Tarama statiktir: dinamik olarak "hangi gradyan kaç kez kuruldu" sayacı yalnız bu
turda elle bağlandı, kalıcı bir profil aracı eklenmedi. `SAVE_VERSION` değişmedi.

## Tur notu — Gerçek kare hızı ölçümü (R90)

**Amaç.** Görsel planın 10. adımında "ölçülmeyen: FPS" olarak kalan boşluğu
kapatmak. Bu turda **kod değişmedi**; yalnızca tarayıcıda `requestAnimationFrame`
zaman damgaları toplanıp kare aralığı dağılımı çıkarıldı.

**Yöntem** (`?debug=1&scene=forest`, GM hesabı, 431×800, dpr 1, zoom 1,75,
sekme görünür: `document.visibilityState === 'visible'`):

- Toplayıcı her karede `requestAnimationFrame` zaman damgası biriktirir; kare
  aralıklarından FPS, p50/p95/p99, >17 ms ve >33 ms kare sayıları hesaplanır.
- `preview_evaluate` 10 s'de kesildiği için toplayıcı sayfada arka planda çalışır,
  sonuç koşu bitince okunur. Koşular 14–20 s.
- **Savaş koşusu gerçek girdiyle:** her 220 ms'de `Space` `keydown` olayı
  gönderilir ve oyuncu en yakın yaratığın 30 px yanına konur (menzil dışında
  kalmayı önlemek için). 67 vuruş yapıldı, 1 yaratık avlandı, can 210 → 128
  düştü: hasar, kombo, darbe donması ve geri savurma yolları gerçekten çalıştı.
- Efekt yükü koşusu yapaydır: kare başına 3 `impact`, 1 `slash`, 6 karede bir
  mermi (saniyede ~180 `impact`).

| Koşu | Kare | Süre | FPS | p50 | p95 | p99 | >17 ms | >33 ms | en uzun |
|---|---|---|---|---|---|---|---|---|---|
| Boşta (forest, 86 yaratık) | 1.201 | 20,00 s | **60,1** | 16,6 | 16,8 | 16,9 | 4 | 0 | 17,3 ms |
| Ağır efekt yükü | 840 | 14,00 s | **60,0** | 16,7 | 16,8 | 16,9 | 1 | 1 | 33,3 ms |
| Sürdürülebilir savaş | 882 | 15,00 s | **58,8** | 16,7 | 16,8 | 33,3 | 16 | 15 | 50,4 ms |
| Savaş, ses kapalı (kısmi) | 520 | 8,81 s | **59,0** | 16,7 | 16,8 | 33,3 | 8 | 8 | 49,9 ms |

**Yorum.** Kare hızı vsync'e kilitli (p50 ≈ 16,7 ms ≈ 60 Hz). Boşta ve ağır
efekt yükünde kare bütçesi pratikte hiç aşılmıyor: 20 s'de 4 kare >17 ms, 0 kare
>33 ms; yapay yükte tek bir 33,3 ms'lik kare var. Sürdürülebilir savaşta ortalama
58,8 FPS: karelerin %98,3'ü 16,7 ms'te, %1,7'si 33,3 ms (bir kare atlanmış), en
kötü kare 50,4 ms. Yani savaşta sürekli bir düşüş yok, tek tük takılmalar var —
"FPS düşürmesin" hedefi bu sahne ve makinede tutuluyor.

**Sesin etkisi (kısmi).** Ses katmanlarını ayırmak için `setSoundEnabled(false)`
ile aynı savaş koşusu tekrarlandı; sekme o sırada gizlendiği için yalnız 8,81 s
geçerli veri toplandı: 59,0 FPS, 8 kare >33 ms (%1,5), en uzun 49,9 ms. Sesli
koşuyla aynı düzende olduğu için takılmanın ses düğümlerinden gelmediğine dair
**zayıf** bir kanıt; kesin ayrıştırma `long-animation-frame` (LoAF) gözlemcisiyle,
sekme görünürken tekrarlanmalı.

**Geçersiz koşular.** Sekme gizlenince (`document.hidden === true`) `rAF` duruyor:
ses açık tekrar koşusu **0 kare**, LoAF koşusu **0 kare** topladı; ikisi de
raporlanmadı. Girişten hemen sonra oyun içi sayacın `194` göstermesi de bu
yüzden yanıltıcı (sayaç henüz kare örneği biriktirmemişti); ölçülen dağılım 60 Hz.

**Sınırlar.** Ölçüm tek makinede ve tek sahnede (forest, 86 yaratık) yapıldı;
kalabalık boss arenası, kasaba NPC yoğunluğu ve mobil çözünürlük ölçülmedi.
Sesin gerçekten duyulduğu doğrulanmadı (düğümler kuruldu, hoparlör çıkışı
dinlenmedi). Görseller gözle incelenmedi. `renderScene` süreleri (adım 10 tablosu)
başka bir şeyi ölçer: çizim süresi, kare temposu değil.

## Tur notu — Kare başına ayırma (R91)

**Amaç.** R90'da ölçülen savaş takılmalarını (p99 33,3 ms, karelerin %1,7'si
>33 ms, en uzun 50,4 ms) ayrıştırmak. LoAF (`long-animation-frame`) ölçümü yine
yapılamadı; en olası kaynak olan **kare başına çöp üretimi** kod düzeyinde
arandı, kapatıldı ve kapıya bağlandı.

**Neden LoAF yok.** Tarayıcı sekmesi gizliydi (`document.hidden === true`,
`visibilityState === 'hidden'`): 3 saniyelik `requestAnimationFrame` sayacı
**0 kare** döndürdü, dolayısıyla LoAF gözlemcisi de kayıt toplayamaz. Panel
görünür olmadan rAF tabanlı hiçbir ölçüm geçerli değil; ölçüm uydurulmadı.

**Yöntem.** `renderScene` sayfada elle iki kez çağrıldı (rAF gerekmez);
`ctx.createLinearGradient` / `createRadialGradient` sarmalanıp
`new Error().stack` ile çağrı yeri sayıldı. İlk çağrı ısınma (önbellek
kurulumu), ikinci çağrı ölçüm. Sahne: forest, saat 11,7, 86 yaratık.

| Kaynak (kare başına gradyan) | Önce | Sonra |
|---|---|---|
| `renderScene` gövdesi (güneş + vinyet; gece ayrıca ay + sıcak) | 2 (gece 4) | **0** |
| Işık huzmeleri (`drawLightShafts`) | 6 doğrusal | 6 (dokunulmadı) |
| Canlı iskelet (`limb` 10, `headFigure`/`drawHuman`/`drawSword` 3) | 13 doğrusal | 13 (dokunulmadı) |
| Yaratık gövdesi (`monster-art`) | 1 doğrusal + 1 ışınsal | aynı |
| Hale / mercek / av noktası / gölge | 1 + 2 + 1 ışınsal | aynı |
| **Toplam** | **27** | **25** |

> **Düzeltme (R93):** Bu tablodaki **toplam** satırları ölçüm kurgusuna aittir:
> elle `renderScene` çağrılırken `modelCache.beginFrame()` atlandığı için sprite
> pişirmesi durdu ve oyuncu canlı iskeletle çizildi. Gerçek döngüde kararlı durum
> kare başına **2** gradyandır (bkz. "Ölçüm düzeltmesi ve takılma ayrıştırması").
> `renderScene` gövdesinin 2 → 0 olması geçerlidir.

Dizi/nesne ayırmaları tabloya girmez (sayıları sahneye göre değişir); kapatılanlar:
`drawables` listesi + girişleri, ışık listesi + girişleri, mermi listesi, yaratık
durum ikonu dizileri, `regionTint` nesnesi, `processTimed` dizi kopyaları.
Tamponların gerçekten yeniden kullandığı nesne **kimliğiyle** doğrulandı (100
döngü sonunda havuz büyümüyor).

**Piksel eşitliği.** Aynı katman, eski formül (alfa renk durağında) ve yeni formül
(`globalAlpha`) ile 120×300 offscreen tuvale çizildi:

| Katman | Farklı piksel | En büyük kanal farkı |
|---|---|---|
| Güneş parıltısı (alfa 0,07) | 0 / 36.000 | 0 |
| Gün batımı sıcak ışık (0,157) | 0 / 36.000 | 0 |
| Hasar kenarı (0,33) | 0 / 36.000 | 0 |
| Gece katmanı (0,23) | 4.530 / 36.000 | **5** |

Gecedeki fark 8 bit alfa yuvarlamasından gelir (katman sırası ve renkler aynı);
kanal farkı 5/255, yani katmanın kendi şeffaflığının altında.

**Kapı.** `dev/verify-frame-alloc.mjs` (14 kontrol): tampon kimliği yeniden
kullanımı ve havuz büyümemesi, y sırası, mermi/ışık tamponları, gradyan
önbelleğinin anahtar başına tek kurulumu, boyut değişince temizlenmesi, ışınsal
geometrinin kısa/uzun kenarı, `renderScene` gövdesinde gradyan kalmaması, çizim
listesinin havuzdan dolması, `REGION_TINT`/durum ikonlarının sabitlenmesi,
`processTimed` yerinde ayıklaması ve modül bağlantısı. `dev/verify-projectile-fx.mjs`
iki kontrolü yeni listeye göre güncellendi (davranış aynı: tek çağrı, toplama
süzgeçten sonra). Toplam **65 kapı, 0 hata**; `SIM_OK`; `node dev/bench.mjs`
**0,233 ms** (bütçe 2 ms; önceki tur 0,236).

**Sınırlar.** FPS ve kare süresi **ölçülmedi** (sekme gizli, rAF duruyor): bu
turda hız iddiası yok, yalnız "kare başına şu ayırmalar kalktı ve çıktı aynı"
gösterildi. Gerçek kare hızı etkisi ancak sekme görünürken yapılacak bir
`requestAnimationFrame`/LoAF koşusuyla söylenebilir. Kalan 25 gradyan/kare
bilinçli bırakıldı (ışık huzmeleri zamana bağlı geometri, canlı iskelet kemik
başına renk). Görseller gözle/screenshot ile incelenmedi.

## Tur notu — Işık huzmeleri (R92)

**Amaç.** R91'de kare başına gradyan tablosunda "bilinçli bırakıldı" denen en
büyük kalemi kapatmak: `drawLightShafts` her karede 6 doğrusal gradyan kuruyordu.

**Neden önbelleğe alınamıyordu.** Gradyan mutlak koordinatta
(`baseX, 0 → baseX + lean, camera.h`) tanımlıydı ve `baseX = ((i*317+70) % span)
- 150 + drift` her karede `drift` ile kayıyor. Ayrıca renk duraklarına şiddet
(`strength = alpha * (1 - night*0.88)`) gömülüydü, yani gece ilerledikçe duraklar
da değişiyordu.

**Çözüm.** Huzme yerel çerçevede çiziliyor: `ctx.save(); ctx.translate(baseX, 0)`
sonrası gradyan `(0,0) → (lean, camera.h)`, yol `(0,-24) … (lean, h)`. Geometri
artık yalnız `lean` ve tuval yüksekliğine bağlı; `lean = 150 + (i%2)*60` olduğu
için sahne+indeks başına tek gradyan yetiyor. Şiddet `globalAlpha` ile veriliyor
(duraklar 1 / 0,42 / 0). Sahne tablosu (`LIGHT_SHAFT_SPECS`) modül yüklenirken
bir kez kuruluyor, kare başına anahtar/nesne üretmiyor.

**Ölçüm** (tarayıcı, forest, saat 11,7, 86 yaratık; `renderScene` elle iki kez —
ilk çağrı ısınma — ve gradyan kurulumu `new Error().stack` ile kaynağa bağlandı):

| Kaynak (kare başına gradyan) | R91 sonrası | R92 sonrası |
|---|---|---|
| Işık huzmeleri (`drawLightShafts`) | 6 doğrusal | **0** |
| Canlı iskelet (`limb` 10 + 3) | 13 doğrusal | 13 (dokunulmadı) |
| Hale / mercek / av noktası / gölge | 4 ışınsal | 4 (dokunulmadı) |
| **Aynı karedeki toplam** | 17–25* | **17** |

\* R91 ölçümünde aynı karede 2 yaratık gövdesi gradyanı da vardı (görünür yaratık
kümesi farklıydı); bu turun değişikliği yalnız huzmelerdir.

**Piksel eşitliği** (300×400 offscreen, premultipli alan, eski/yeni formül):

| Huzme | En büyük fark | 2/255 üstü farklı kanal |
|---|---|---|
| `lean` 150 · gündüz şiddeti 0,075 | **1/255** | 0 |
| `lean` 210 · alacakaranlık 0,028 | **1/255** | 0 |

Ham (premultipli olmayan) karşılaştırmada alfa=1 kenar piksellerinde büyük sayılar
çıkıyor; bu, neredeyse saydam piksellerin renk baytlarının anlamsız olmasından —
premultipli ölçüm gerçek farkı verir (≤1/255).

**Kapı.** `dev/verify-frame-alloc.mjs` **16 kontrol** (R91'in 14'üne iki yeni:
`build` veren spesifikasyonun bir kez kurulması/boyut değişiminde yenilenmesi ve
huzmelerin önbellekten okunması + yerel çerçeve + `frameSize` sırası). Toplam
**65 kapı, 0 hata**; `SIM_OK`; `node dev/bench.mjs` **0,227 ms** (bütçe 2 ms).

> **Düzeltme (R93):** Tablodaki "canlı iskelet 13" satırı ölçüm kurgusundan gelir
> (elle çağrıda `beginFrame()` atlanmıştı); gerçek döngüde oyuncu sprite'ı pişer ve
> kare başına toplam **2** gradyan kalır. Huzmenin 6 → 0 olması geçerlidir.

**Sınırlar.** FPS/kare süresi ölçülmedi (sekme gizli, rAF 0 kare) — yine hız
iddiası yok. Kalan 13 doğrusal gradyan tek canlı iskeletten (oyuncu pozu her kare
değiştiğinde kemik başına renk); kemik geometrisi döndüğü için önbelleğe almak
`figure-art` çizimini yerel çerçeveye taşımayı gerektirir, bu turda yapılmadı.
Görseller gözle incelenmedi; eşitlik piksel ölçümüyle raporlandı.

## Tur notu — Ölçüm düzeltmesi ve takılma ayrıştırması (R93)

**Neden bu tur var.** R91/R92'de `renderScene` sayfada elle çağrılarak ölçüldü ama
gerçek döngünün her karede yaptığı `modelCache.beginFrame()` çağrısı atlandı
(kapı bunu kilitliyor: `verify-model-bake`, "kare başında bütçe sıfırlanır").
Bütçe sıfırlanmayınca kare başına 2 pişirme hakkı ilk karelerde tükendi:
`stats()` **668 istek deferred**, yalnız **2 sprite** pişti ve oyuncu figürü her
kare **canlı iskeletle** çizildi. Yani R91/R92 tablolarındaki "canlı iskelet 13
gradyan" satırı gerçek oyunu değil, ölçüm kurgusunu yansıtıyordu. Kod doğru;
**ölçüm yöntemi** eksikti. Bu turda **kod değişmedi**.

**Düzeltilmiş ölçüm.** Her karede `beginFrame()` + `renderScene`, 40 kare ısınma,
sonra tek kare; forest, saat 11,7, 86 yaratık, gradyan kurulumu yığın iziyle
kaynağa bağlandı:

| Kaynak (kare başına gradyan) | Isınma sonrası |
|---|---|
| `renderScene` gövdesi (güneş/vinyet/gece katmanları) | **0** (R91) |
| Işık huzmeleri (`drawLightShafts`) | **0** (R92) |
| Canlı silah katmanı (`drawSword`, savurma fazı) | 1 |
| Av noktası işareti (`drawHuntSpots`) | 1 |
| **Toplam** | **2** |

R91/R92'nin kendi değişiklikleri geçerli (o iki kalem gerçekten 0'a indi);
düzeltilen şey **toplam** sayılar: kararlı durumda kare başına 27 değil **2**
gradyan var, çünkü insan/yaratık sprite'ları bir kez pişip önbellekten geliyor.

**Takılma ayrıştırması (rAF gerekmeden).** Sekme gizli olduğu için kare temposu
ölçülemiyor; ama `update` + `renderScene` elle sürülerek **senkron JS maliyeti**
ölçülebilir. 800 kare, sabit 24 efekt (her karede yeniden kurulur):

| Parça | p50 | p95 | p99 | en uzun |
|---|---|---|---|---|
| `renderScene` | 1,1 ms | 1,8 ms | 9,6 ms | 12,8 ms |
| `update(1/60)` | 0,2 ms | 0,5 ms | 1,3 ms | 3,8 ms |

8 ms üstü **11/800 kare (%1,4)** — hepsi `renderScene` içinde; o karelerde
`update` 0,0–0,5 ms. Yani tek tük uzun kareler çizim yolunda birikiyor, güncelleme
mantığında değil.

**Takılma ayırmadan mı geliyor?** Aynı kare, efekt nesneleri (a) her karede
yeniden kurularak ve (b) aynı 24 nesne yeniden kullanılarak koşuldu, 400'er kare:

| Koşu | p50 | p95 | p99 | en uzun | >8 ms |
|---|---|---|---|---|---|
| ayırma | 1,1 ms | 1,8 ms | 2,9 ms | 13,6 ms | 1/400 |
| yeniden kullanım | 0,9 ms | 1,8 ms | 2,9 ms | 12,2 ms | 3/400 |
| ayırma (tekrar) | 1,1 ms | 2,2 ms | 6,3 ms | 14,0 ms | 3/400 |

10–14 ms'lik sıçramalar **her iki durumda da** görülüyor; bu koşuda ayırmayı
azaltmanın sıçrama sıklığını düşürdüğü **gösterilemedi**. **(Düzeltme — R94:)**
400 kare bu ayrım için zayıf bir örneklemdi; 500 karelik koşularda ayırma modu
16/500 sıçrama (en uzun 128,4 ms), yeniden kullanım 6/500, efektsiz 5–6/500.
Yani etki **vardır**, bu turdaki olumsuz sonuç örneklemden geliyordu. R91/R92'nin kazancı
"kare başına daha az çöp" olarak doğru; "takılma azaldı" iddiası **kanıtlanmadı**
ve bu dokümanda öyle bir iddia yok.

**Sınırlar.** Bu ölçüm kare temposunu değil, senkron JS süresini ölçer: 12,8 ms'lik
bir çizim karesi tarayıcıda 33 ms'lik bir kare aralığına dönüşebilir ama bu
eşleme **doğrulanmadı** (rAF yok). Sıçramaların kaynağı ayrıştırılamadı: canvas
flush/GPU kuyruğu, V8 çöp toplaması veya tarayıcı içi iş olabilir; `performance.memory`
bu bağlamda kuantize olduğu için (delta 0 KB) çöp toplaması ölçülemedi. Sekme
görünür olduğunda `requestAnimationFrame` + LoAF koşusu tekrarlanmalı.

## Tur notu — Takılmanın ayrıştırılması (R94, kod değişikliği yok)

**Amaç.** R93'te "kaynağı ayrıştırılamadı" denen 8–14 ms'lik çizim sıçramalarını
daraltmak. Ölçüm rAF gerektirmiyor: `update` + `renderScene` elle sürülüyor.

**Yöntem.** `ctx` metodları (22 tanesi) sarmalandı; her çağrıda `performance.now()`
alınıp **2 ms'den büyük boşluklar** `{önce, sonra, yığın}` ile kaydedildi. Uzun
karelerde boşluğun hangi çizim çağrısının önüne düştüğü ve çağrı yığını raporlandı.

**Bulgu 1 — sıçrama tek bir çizim işleminde değil.** 800 karelik koşuda 8 ms üstü
**7 kare**; bunların en büyük boşlukları kare **başında**, ilk `ctx` çağrısından
önce (`prev: frame-start`, `next: fillRect`, yığın `renderScene`; 9,0 ms) veya
`shadow`/`drawProp` içinde (`restore → save` arası 7,6–9,1 ms) görünüyor. Yani
yavaşlık tek bir `fill`/`drawImage` çağrısına değil, kare içindeki bir **duraklama**ya
benziyor (çöp toplama veya tarayıcı içi iş).

**Bulgu 2 — zemin parçası (chunk) boyama suçlu değil.** Kamera her karede 600 px
ilerletilip sürekli yeni parça boyatıldı (40 kare): p50 0,7 · p95 3,5 · en uzun
11,4 ms, 8 ms üstü **1/40**. Isınmış sabit kamerada p95 1,8 ms, 8 ms üstü **0/40**.
Yani parça boyama tek tük sıçrama üretiyor ama sürekli bir kaynak değil.

**Bulgu 3 — ayırma yükü sıçramaları artırıyor.** Aynı kare, üç koşu × 500 kare
(sabit kamera, 24 efekt):

| Koşu | p50 | p95 | p99 | en uzun | >8 ms |
|---|---|---|---|---|---|
| efekt yok | 1,0 ms | 3,4 ms | 8,8 ms | 12,1 ms | 5/500 |
| 24 efekt, nesneler **yeniden kullanılıyor** | 1,1 ms | 2,9 ms | 8,5 ms | 28,0 ms | 6/500 |
| 24 efekt, nesneler **her karede yeniden kuruluyor** | 1,3 ms | 5,0 ms | 10,9 ms | **128,4 ms** | **16/500** |
| efekt yok (tekrar) | 1,1 ms | 3,2 ms | 8,7 ms | 9,7 ms | 6/500 |

Kare başına 24 nesne kurmak sıçrama sayısını ~3 katına çıkarıyor ve 128 ms'lik bir
tepe üretiyor; aynı nesneleri yeniden kullanmak efektsiz düzeye dönüyor. Bu,
R91/R92'nin yönünü **destekliyor** ve R93'teki "gösterilemedi" sonucunu
**düzeltiyor**: 400 karelik ilk karşılaştırma örneklem olarak zayıftı.

**Bulgu 4 — kalan ayırma hacmi ölçülemedi.** 2.000 karede yığın **-9,3 MB**
(gösterge düştü: V8 topladı), `update` tarafında **+327 KB / 2.000 kare**
(~167 B/kare). Net yığın farkı ayırma hacmini vermiyor; `performance.memory`
kuantize ve toplayıcı araya girdiği için "kare başına kaç bayt" ölçülemiyor.

**Yorum.** Takılma tek bir yavaş çizim çağrısı değil, kare içinde bir duraklama;
en olası neden çöp toplama (ayırma yükü 3× sıçrama veriyor) ama kesin kanıt yok —
heap profiler/CDP erişimi olmadan GC duraklaması doğrudan görülemiyor.

**Sınırlar.** Sekme gizli (`document.hidden`), rAF ve LoAF yok: bu ölçüm **kare
temposunu değil senkron JS süresini** ölçer. Sarmalayıcılar (22 `ctx` metodu)
ölçümün kendisine ek yük bindiriyor; mutlak süreler bu yüzden şişkin olabilir,
karşılaştırmalar aynı koşullarda yapıldı. Gerçek oyunda efekt nesneleri vuruş
başına üretilir (kare başına 24 değil), yani 128 ms'lik tepe yapay yükün sonucu.

## Tur notu — Savaş yolunda kare başına ayırma (R95)

**Amaç.** R94, kare başına ayırmanın çizim sıçramalarını ~3 katına çıkardığını
gösterdi. Bu turda savaş sırasında **her karede** çalışan iki kalem kapatıldı.

**1) Efekt ve hasar yazısı listeleri.** `update` her karede
`this.fx = this.fx.filter(...)` ve `this.floatingTexts = this.floatingTexts.filter(...)`
yapıyordu; `filter` **liste boşken bile yeni dizi** kurar (saniyede 120 dizi).
Artık **yerinde sıkıştırma**: aynı dizi korunur, yalnız `length` kısalır.

**2) Görev hedefi (her kare çizilen yön işareti).** `drawQuestMarker` her karede
`game.questObjective()` çağırıyor. İlk görev (`first_blood`) aktifken bu yol:
`monsters.filter(...)` (86 yaratıkta yeni dizi) + `.sort(...)` (karşılaştırma
başına iki `Math.hypot`) + çağrı başına iki kapanış (`here`, `viaGate`) + yeni
`{ x, y, label }` nesnesi üretiyordu. Yeni sürüm:
- tek geçişli en yakın tarama (`dist2`, karekök yok), `nearestQuestMonster` /
  `nearestQuestSite` modül fonksiyonları,
- nokta **yeniden kullanılan** `this.questPoint` nesnesine yazılıyor (kapanış yok),
- kapı yönlendirmesi `questGatePoint(out, …)` ile aynı davranışı korur.

**Ölçüm** (tarayıcı, forest, 86 yaratık, GM hesabı, `first_blood` görevi elle
sabitlenerek; 20.000 çağrı ortalaması):

| | Değer |
|---|---|
| Eski algoritma (`filter` + `sort` + `hypot`) | **45,55 µs/çağrı** |
| Yeni tek geçişli tarama | **3,17 µs/çağrı** |
| Hedef eşleşmesi | **birebir** (`matchOld: true`, x/y aynı) |
| Aynı karede iki çağrı | **aynı nesne** (`sameObject: true`) |

Yani kare başına ~42 µs CPU ve kare başına dizi + sıralama + iki kapanış + bir
nesne kaldırıldı; `explore_two` dalı da nokta üretmeye devam ediyor ("Keşif").

**Yerinde ayıklamanın davranış doğrulaması** (tarayıcı): 3 efektten (0,1 / 5 /
0,1 ömür) 0,2 sn sonra **1** kaldı (ömrü 4,80), 2 hasar yazısından **1** kaldı
("4"); `g.fx` ve `g.floatingTexts` **aynı dizi kimliği** (`===` önceki referans).

**Kapı.** `dev/verify-frame-alloc.mjs` **18 kontrol** (iki yeni: `filter` ile
dizi kopyasının kalmaması + `questObjective` içinde dizi/sıralama/nokta nesnesi
kurulmaması, `dist2` içe aktarımı). Toplam **65 kapı, 0 hata**; `SIM_OK`;
`node dev/bench.mjs` **0,223 ms** (bütçe 2 ms).

**Sınırlar.** FPS/kare temposu ölçülmedi (sekme gizli, rAF yok): kazanç **çağrı
süresi** ve **ayırmanın kalkması** olarak ölçüldü, kare hızına etkisi
doğrulanmadı. 42 µs, 16,7 ms'lik bütçenin ~%0,25'i; tek başına fark edilir bir
kazanç değil, R94'ün işaret ettiği çöp birikimini azaltan bir adım. Görseller
gözle incelenmedi; görev işaretinin konumu eski algoritmayla karşılaştırılarak
doğrulandı.

## Tur notu — Dayanıklılık (soak) ve kare bütçesi (R96, kod değişikliği yok)

**Amaç.** R91–R95 değişikliklerinden (havuzlar, yerinde ayıklama, görev hedefi)
sonra uzun koşuda NaN, liste sızıntısı, dizi kimliği bozulması veya kare bütçesi
aşımı var mı? Ölçüm rAF gerektirmiyor: `update` + `renderScene` elle sürülüyor.

**Koşu 1 — soak (3.000 kare, gerçek savaş girdisi).** Her 12 karede oyuncu en
yakın yaratığın yanına konup `Space` `keydown` gönderildi; 100 karede bir
değişmezler kontrol edildi (30 kontrol):

| Kontrol | Sonuç |
|---|---|
| `player.x/y/hp` sonlu | 30/30 temiz |
| Yaratık koordinatları sonlu | 30/30 temiz (0 bozuk) |
| `fx` / hasar yazısı ömrü ve konumu sonlu | 30/30 temiz |
| `questObjective()` noktası sonlu | 30/30 temiz |
| Liste tavanları (`fx ≤ 200`, yazı ≤ 45) | 30/30 temiz |
| `g.fx` / `g.floatingTexts` dizi kimliği sabit | 30/30 temiz |

Sonuç: 10 av, Sv 4, 3 kez ölüp dirildi, **0 ihlal**, istisna yok.

**Koşu 2 — kare bütçesi (2.000 kare, aynı savaş düzeni).**

| | Değer |
|---|---|
| ortalama | 1,71 ms |
| p50 | 1,4 ms |
| p95 | 3,1 ms |
| p99 | 7,4 ms |
| en uzun | 32,6 ms |
| >8,3 ms | 17/2000 (%0,85) |
| >16,7 ms (60 Hz bütçesi) | **4/2000 (%0,2)** |

Yani `update` + `renderScene` toplamı 60 Hz bütçesini karelerin %99,8'inde
aşmıyor. (Bu senkron JS süresidir; tarayıcı çizim/kompozisyon işi dahil değil.)

**Koşu 3 — yığın ve yaratık sayısı (sızıntı kontrolü).** 4 × 1.000 karelik
pencerelerde `performance.memory` farkı: **+4.539 / −1.103 / −17.392 / +32.584 KB**.
Yığın 10–42 MB arasında salınıyor; **monoton artış yok**. Yaratık sayısı 4.000
kare boyunca **97'de sabit** (5 ölü/yenilenen, 63 av alanı yaratığı); ilk soak'ta
görülen 86 → 97 artışı ışınlanmayla açılan av alanı doğuşlarıydı ve oturdu.

**Yorum.** Ölçülebilen sınırlar içinde sızıntı ve durum bozulması yok; kare işi
bütçenin çok altında. Tek tük 8–33 ms'lik sıçramalar sürüyor (R94'te kare içi
duraklama olarak belgelendi) ve bu turda kaynağı yine ayrıştırılamadı.

**Sınırlar.** Kare **temposu** değil senkron JS süresi ölçüldü (sekme gizli, rAF
yok); `performance.memory` kuantize olduğu için yığın ölçümü sızıntı **kanıtı**
değil, yalnız "monoton artış görülmedi" bilgisi. Soak tek sahnede (forest) ve tek
makinede; boss arenası, zindan ve kasaba yoğunluğu kapsanmadı. Görseller gözle
incelenmedi.

## Tur notu — Sahne girişi takılması ve render dayanıklılığı (R97)

**1) Bulunan hata: oyuncu yokken `renderScene` çöküyordu.** Ölçüm sırasında
yakalandı: `render.js` içinde `const player = game.player;` sonrası doğrudan
`player.target` okunuyordu. Karakter değişimi/çıkış arasında `game.player` null
olabiliyor ve çizim `TypeError: Cannot read properties of null (reading
'target')` ile düşüyordu. Düzeltme: hedef bir kez `target` değişkenine alınıp
null'a karşı korunuyor, oyuncu çizim listesine yalnız varsa ekleniyor.
Doğrulama (tarayıcı): giriş öncesi (`player` null) `renderScene` hatasız
çalıştı; giriş sonrası kare 1,1 ms. Kapıya iki kontrol eklendi → 
`verify-frame-alloc` **20 kontrol**.

**2) Sahne bütçesi (250 kare, gerçek durum).**

| Sahne | ortalama | p50 | p95 | p99 | en uzun | >16,7 ms |
|---|---|---|---|---|---|---|
| forest (R96) | 1,71 ms | 1,4 | 3,1 | 7,4 | 32,6 | 4/2000 |
| town | 1,91 ms | 1,4 | 2,4 | 10,4 | **82,4** | 1/250 |
| bossarena (2 boss, 21 bot) | 1,15 ms | 0,9 | 1,9 | 9,2 | 14,7 | 0/250 |

**3) Sahne girişi takılması (ölçüldü, düzeltilemedi).** Taze oturumda kasabaya
girişte ilk kareler: **51,1 / 15,7** / 2,3 / 2,1 ms. A/B: aynı sahneye girişte
zemin parçaları soğuksa ilk kare **45,9 ms**, parçalar önceden boyanmışsa
**6,0 ms**. Yani takılmanın ~40 ms'i yeni zemin parçası tuvallerinin
üretilmesi ve ilk kez çizilmesi. Parça boyama maliyeti (6 parça) ölçümlerde
8–34 ms arasında salındı; gizli sekmede ölçüm gürültüsü ±4×.

**4) Denenip geri alınanlar (kanıtlarıyla).**
- **CHUNK_SIZE 256**: parça başına *sabit* tuval maliyeti alanla değil tuval
  sayısıyla büyüdüğü için kasaba girişi **218,8 ms**'ye çıktı → 1024'e dönüldü.
- **Tuval havuzu (geri dönüşüm)**: tekrar edilebilir kazanç görülmedi; bellek
  sınırı da belirsiz kaldığı için kaldırıldı.
- **Süs korumaları / yol döşemesi kesimi**: ölçülebilir kazanç yok; yol
  kesimi döşeme ızgarasını kaydırdığı için geri alındı. Bloklar eski hâline
  döndürüldü.

**5) Kalan tek değişiklik: döşemeler önceden ölçeklenir.** `tiles.js` artık
tileset'i hedef boyuta (32/48) bir kez ölçekleyip karo çizimlerini 1:1 yapar.
Mikro ölçüm (1024 karo): medyan **3,1 → 1,7 ms**. Görsel eşdeğerlik: aynı
parçanın eski/yeni yolu karşılaştırıldı, 4.194.304 baytın **449'u (%0,011)**
farklı ve fark **1/255** (yuvarlama). Kapı: `verify-frame-alloc` içinde
"döşemeler önceden ölçeklenmiş sayfadan 1:1 çizilir".

**Sınırlar.** Ölçümler sekme gizliyken yapıldı (rAF yok, `update`+`renderScene`
elle sürüldü); kare temposu değil senkron JS süresi ölçüldü ve gürültü yüksek.
Görsel kontrol (ekran görüntüsü/gözle bakma) yapılmadı; döşeme farkı yalnız
piksel karşılaştırmasıyla doğrulandı.

## Tur notu — Sahne girişi: parça boyamayı kareye yayma (R98)

**Sorun (R97'den).** Soğuk sahneye girişte ilk kare **45,9 ms**, parçalar
önceden boyanmışsa **6,0 ms**; fark görünür zemin parçası tuvallerinin ilk kez
üretilip çizilmesinden geliyordu. `renderScene` zemin döngüsü `getGroundChunk()`
çağırıyor, o da eksik parçayı **aynı karede senkron** boyuyordu.

**Değişiklik (`js/world/render.js`).**
- Çizim yolu artık boyamıyor: `peekGroundChunk()` önbellekten okur, yoksa
  `requestGroundChunk()` parçayı kuyruğa alır ve `drawGroundPlaceholder()` ile
  o kare için ucuz taban dolgu (bölge `zone.ground` rengi + yol dolguları) çizer.
- `paintPendingGroundChunks(centerX, centerY)` kare başında çalışır: kuyruğu
  kameraya en yakın parça önce olacak şekilde sıralar, **kare başına en fazla
  `GROUND_PAINT_MAX_PER_FRAME = 1`** parça boyar ve `GROUND_PAINT_BUDGET_MS = 6`
  süre sınırını uygular. `paintChunk` tohumu parça koordinatına bağlı olduğu
  için boyama sırası çıktıyı değiştirmez.
- Sahne değişiminde (`setChunkScene`) kuyruk, sıra ve taban renk önbelleği de
  temizlenir; LRU tavanı (24 parça) korunur. `getGroundChunk()` uyumluluk için
  senkron kaldı (yalnız `getGroundLayer` kullanıyor).

**Ölçüm (tarayıcı, aynı oturum, 7 tur dönüşümlü).** Her turda sıcak referans
kare, "eski eşdeğer" (tüm parçaları tek karede boya + çiz) ve bütçeli girişin
kareleri ölçüldü; `getImageData(0,0,1,1)` ile raster zorlandı, sonuçlar sıcak
kareye göre **ek yük** olarak yazıldı (gizli sekme tabanı ~29 ms):

| Yol | ek yük (7 tur) | medyan |
|---|---|---|
| eski (hepsi tek karede) | 87,8 · 66,0 · 69,6 · 65,0 · 61,6 · 75,4 · 63,4 ms | **66 ms** |
| yeni (kare başına 1 parça) | 3,7 · 26,0 · 22,8 · 11,4 · 33,2 · 30,1 · 30,7 ms | **26 ms** |

Giriş **5 kare** (1 kare kuyruk doldurma + 4 parça). En kötü karenin ek yükü
~2,5× düştü ve takılma tek kareden beş kareye yayıldı.

**Görsel eşdeğerlik.** Bütçeli giriş tamamlandıktan sonraki kare ile eski yolun
kare­si karşılaştırıldı: 3.686.400 baytın **0'ı** farklı (birebir aynı çıktı).
Yer tutucu kare ise geçici olarak farklı (2.455.450 bayt, ~4 kare ≈ 67 ms):
zemin düz renk + yollar. Bu geçiş **gözle/screenshot ile incelenmedi**.

**Sınırlar.** Sekme gizli olduğu için kare temposu ve LoAF ölçülemiyor; sayılar
senkron JS + tek seferlik raster zorlaması. Ölçüm gürültüsü yüksek (aynı turda
sıcak kare 22–53 ms arasında salındı), bu yüzden yalnız **dönüşümlü A/B farkı**
ve **bayt eşitliği** iddia ediliyor; mutlak süreler makineye bağlı. Görsel
kontrol (yer tutucunun ne kadar sırıttığı) yapılmadı.

**Kapı.** `dev/verify-frame-alloc` üç yeni kontrolle **23 kontrol**: bütçe
sabitleri ve süre sınırı, çizim yolunun senkron boyamaya dönmemesi + yer
tutucunun yol dolgusu, sahne değişiminde kuyruk temizliği.
