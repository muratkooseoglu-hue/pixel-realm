# Kıyamet Sonrası — 30 Revizyon

Bu tur, mevcut sistemleri bozmadan savaş derinliği, ekonomi, dünya hissi ve
performans ekleyen 30 bağımsız revizyondan oluşur. Kalıcı yeni alanlar
`player.progress.revamp` altındadır; `SAVE_VERSION = 1` ve
`pixelrealm.save.v1` değişmedi. Eski kayıtlar `ensureRevamp` ile sessizce
tamamlanır.

## Savaş derinliği

1. **Mükemmel kaçınma ödülü** — son anda kaçınma 2,5 sn %18 hasar, mana ve
   0,8 sn atılma beklemesi iadesi verir.
2. **İnfaz penceresi** — canı %8'in altındaki normal yaratık her vuruşta,
   %10'un altındaki elit ise kritikte anında düşer.
3. **Taşma sıçraması** — infazda taşan hasarın %15'i 110 birim içindeki en
   fazla 4 rakibe sıçrar; sıçrama ödül/XP üretmez (zincir engellenir).
4. **Son Kale** — can %30'un altındayken +%10 hasar, -%6 gelen hasar; HUD'da
   kırmızı çip olarak görünür.
5. **Kombo bitirici şifası** — beşinci vuruş max canın %2'sini yeniler.
6. **Seri kilometre taşları** — 10/25/50/100 ardışık av altın + %8 can verir;
   seri koptuğunda kilometre taşları sıfırlanır.
7. **Av sonrası atılma** — her öldürme atılma beklemesini 0,35 sn azaltır.
8. **Telegraph geri sayımı** — boss/yeni yaratık zemin uyarıları kalan süreyi
   saniye olarak çizer.
9. **Dinlenme havuzu** — kasabada geçirilen süre birikir (45 dk üstü); her av
   XP'sinin %25'i bonus gelir, av başına 20 sn tüketilir.
10. **Günlük giriş serisi** — ilk giriş altın/iksir; 3/7/14/30. günlerde öz.
11. **Kodeks gücü** — keşfedilen her 5 tür için +%0,5 hasar (en fazla %8).
12. **Ustalık kilometre taşları** — ustalık 10/20/30/40'ta kalıcı hasar/can/zırh.

## Ekonomi ve ilerleme

13. **Otomatik iksir** — %35/%50/%70 eşiğinde otomatik içilir; 3 sn iç cooldown.
14. **Dünya bossu günlük ilk avı** — günde ilk tamamlanan av
    `500 + 20×seviye` altın verir.
15. **Kıyamet Kapısı kilidi** — kapı yalnızca etkinlik penceresinde (10 dk önce
    ve savaş boyunca) açılır; boş arenaya giriş engellenir.
16. **Boss panelinde DPS** — toplam hasar / geçen süre canlı gösterilir.
17. **Ödül projeksiyonu** — oyuncunun sırası ve o anki altın ödülü panelde.
18. **Son vuruş işareti** — tabloda son hasarı veren satır işaretlenir.
19. **Hava savaşı** — biyom başına küçük hasar/kritik/gelen hasar çarpanı;
    kasabada etkisiz.
20. **Gece elit avı** — 20:00–05:00 arası elit şansı %6'dan %11'e çıkar,
    gece eliti %25 fazla altın verir.
21. **Ölüm özeti** — son 15 sn'nin en çok hasar veren 3 kaynağı ölüm ekranında.
22. **Çanta güç sıralaması** — nadirlik → + basım → seviye → değer sırası.

## Okunabilirlik ve arayüz

23. **Hasar sayıları anahtarı** — kalabalık savaşta uçan sayılar kapatılabilir.
24. **Düşük efekt modu** — toz/parıltı/yağmur parçacıkları ve efekt sayısı azalır.
25. **Durum çipi** — HUD'da hava, dinlenme dakikası ve Son Kale tek çipte.
26. **Telegraph sayacı** — (8. madde) alanı ne zaman terk edeceğini sayıyla verir.

## Performans ve dayanıklılık

27. **Yaratık AI LOD** — 900 px dışındaki sakin yaratıklar 1/7 hızında düşünür.
28. **Bot AI LOD** — uzak, grupta olmayan botlar 1/7 hızında simüle edilir.
29. **Efekt bütçesi** — FX 160 (düşük modda 70), uçan yazı 40.
30. **Boss ödül ölçeği** — altın ödülü seviyeyle ölçeklenir (düşük seviyede
    0,6×; 60. seviyede 1×). Tek vuruşluk servet oluşmaz.

## Hata düzeltmesi: kasabaya sızan boss hasarı

Zemin efektleri (`hazards`) artık `sceneId` taşır ve `updateHazards` farklı
sahnedeki efektleri simüle etmez. Dünya bossu, faz bossu, oyuncu yetenekleri,
meteor etkinliği ve bölge hazard'ları kendi sahnelerine etiketlendi. Boss
kasabada gölge olarak simüle edilse bile kasabaya hasar sızmaz. Hasar veren
tüm yollar ayrıca hedefin aynı sahnede olmasını kontrol eder.

## Doğrulama

```bash
node dev/verify-revamp.mjs       # 46 kontrol
node dev/verify-world-boss.mjs   # 46 kontrol
node dev/verify-features.mjs
node dev/verify-town.mjs
node dev/verify-map.mjs
node dev/verify-shop.mjs
node dev/verify-systems.mjs
```
