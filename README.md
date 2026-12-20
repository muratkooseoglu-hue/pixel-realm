# Pixel Realm — 2D MMORPG

Tek HTML sayfasında çalışan 2D aksiyon-MMORPG. Sunucu kurmadan, yapay oyuncuların canlandırdığı bir dünyada tek başına oynanıyor; ilerleme tarayıcıda (`localStorage`) saklanıyor.

- Oyna: https://muratkooseoglu-hue.github.io/pixel-realm/

## Neler var?

- Dört sınıf: Savaşçı, Okçu, Büyücü, Şifacı; her sınıfın üç yeteneği var
- Bölgeler: Fısıldayan Orman, Lanetli Harabeler, Kül Ovaları, Donmuş Yarık, Kadim Alan ve üç katlı Kript; her bölgenin boss'u ve günlük arena var
- Seviye 1–60; 60'tan sonra Miras puanlarıyla üç ayrı gelişim dalı
- Sekiz ekipman yuvası, beş nadirlik basamağı; demircide + basım, efsun, evrim ve taş yuvaları
- Pazar, grup, özel mesaj ve yapay oyuncularla canlı sohbet
- Günlük görevler, sözleşmeler, keşif noktaları, yol taşlarıyla hızlı seyahat
- Ses, erişilebilirlik ve azaltılmış hareket seçenekleri

## Kontroller

| Tuş / hareket | İş |
| --- | --- |
| W A S D veya oklar | Hareket |
| Shift | Atılma |
| Tık, Tab, Boşluk | Hedef seç ve saldır |
| 1 – 9 | Yetenekler |
| R | İksir iç |
| E | Etkileşim, keşif, kapı, NPC |
| M | Dünya haritası |
| T | Yol taşları |
| C | Sözleşmeler |
| F | Demirci |
| Z | Zindan |
| J | Günlük görevler |
| V | Stat paneli |

## Çalıştırma

```bash
node serve.mjs     # http://127.0.0.1:5173
```

İsteğe bağlı çok oyunculu görünürlük sunucusu `server/game-server.mjs` dosyasında; oyun sunucu olmadan da tek oyunculu çalışır.

## Dosyalar

- `js/` – oyun kodu: `core`, `systems`, `world`, `ui`, `net`, `data`
- `dev/` – doğrulama ve denge betikleri
- `docs/` – tasarım dokümanları (oyun tasarımı, denge, yol haritası)
- `assets/kenney/` – Kenney sprite'ları; lisans `assets/kenney/LICENSE-kenney.txt`
- `server/` – isteğe bağlı çok oyunculu sunucu
