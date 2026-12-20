/**
 * Sahne havası ve ortam parçacıkları.
 *
 * Her haritanın kendi atmosferi var: ormanda polen ve yaprak, harabelerde
 * yükselen mor toz, kül ovalarında savrulan kül, donmuş yarıkta kar, kadim
 * alanda yükselen altın kıvılcımlar. Parçacıklar durum tutmaz; konumları
 * zaman ve sabit bir karma fonksiyonundan üretilir, böylece kare başına
 * bellek ayırma ve güncelleme döngüsü olmaz.
 */

const ZONE_WEATHER = {
  town: { count: 22, color: '255, 244, 214', alpha: 0.22, size: 1.2, speed: -5, wind: 9, sway: 10, streak: 0 },
  // Ormanda polen yerine kiraz taç yaprakları uçuşur: doğu fantezisi dokusu.
  forest: { count: 44, color: '244, 194, 208', alpha: 0.4, size: 1.6, speed: -6, wind: 11, sway: 20, streak: 0, petal: true },
  ruins: { count: 38, color: '196, 181, 253', alpha: 0.3, size: 1.7, speed: -12, wind: 4, sway: 22, streak: 0 },
  ash: { count: 62, color: '224, 205, 190', alpha: 0.34, size: 1.2, speed: 24, wind: 20, sway: 9, streak: 0, embers: 12 },
  frost: { count: 84, color: '236, 248, 255', alpha: 0.55, size: 1.5, speed: 30, wind: 26, sway: 14, streak: 0.55 },
  sanctum: { count: 36, color: '253, 224, 71', alpha: 0.34, size: 1.6, speed: -14, wind: 6, sway: 12, streak: 0 },
  krypt: { count: 30, color: '148, 163, 184', alpha: 0.22, size: 1.1, speed: -4, wind: 2, sway: 7, streak: 0 },
  lair: { count: 26, color: '214, 198, 164', alpha: 0.26, size: 1.2, speed: -3, wind: 5, sway: 9, streak: 0 },
};

const FOG = {
  ruins: { color: '90, 60, 130', alpha: 0.16, height: 0.42 },
  frost: { color: '150, 205, 240', alpha: 0.14, height: 0.5 },
  ash: { color: '150, 90, 60', alpha: 0.1, height: 0.36 },
  krypt: { color: '30, 30, 60', alpha: 0.2, height: 0.55 },
  lair: { color: '46, 52, 40', alpha: 0.22, height: 0.52 },
};

/** 0..1 aralığında deterministik karma. */
function hash(n) {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function drawFog(ctx, camera, fog, time) {
  const height = camera.h * fog.height;
  const drift = Math.sin(time * 0.08) * camera.w * 0.04;
  const gradient = ctx.createLinearGradient(0, camera.h - height, 0, camera.h);
  gradient.addColorStop(0, `rgba(${fog.color}, 0)`);
  gradient.addColorStop(0.72, `rgba(${fog.color}, ${fog.alpha})`);
  gradient.addColorStop(1, `rgba(${fog.color}, ${fog.alpha * 1.5})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(-drift, camera.h - height, camera.w + Math.abs(drift) * 2, height);
}

/**
 * Dünya çizildikten sonra, ekran uzayında hava katmanını çizer.
 * `ctx` transformu kamera zoom'una göre ayarlıdır; 0..camera.w kullanılır.
 */
export function drawWeather(ctx, game, camera) {
  const config = ZONE_WEATHER[game.sceneId];
  const time = game.time || 0;
  const width = camera.w;
  const height = camera.h;

  const fog = FOG[game.sceneId];
  if (fog) drawFog(ctx, camera, fog, time);
  if (!config) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < config.count; i += 1) {
    const seed = i + 1;
    const speed = config.speed * (0.55 + hash(seed * 3.7) * 0.9);
    const wind = config.wind * (0.6 + hash(seed * 5.1) * 0.8);
    let x = (hash(seed) * width + time * wind) % (width + 60) - 30;
    if (x < -30) x += width + 60;
    let y = (hash(seed + 91) * height + time * speed) % (height + 60) - 30;
    if (y < -30) y += height + 60;
    x += Math.sin(time * 0.6 + seed * 1.7) * config.sway;

    const alpha = config.alpha * (0.45 + hash(seed * 7.3) * 0.55);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `rgb(${config.color})`;
    if (config.petal) {
      // Kanat çırpar gibi dönen taç yaprağı: iki ince dikdörtgen yeterli.
      const size = config.size * (0.8 + hash(seed * 9.1) * 0.8);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 1.4 + seed);
      ctx.fillRect(-size * 1.2, -size * 0.35, size * 2.4, size * 0.7);
      ctx.restore();
    } else if (config.streak) {
      ctx.fillRect(x, y, config.size * 0.8, config.size * 4);
    } else {
      const size = config.size * (0.7 + hash(seed * 9.1) * 0.7);
      ctx.fillRect(x, y, size, size);
    }
  }

  // Kül ovalarında yukarı süzülen közler: alevlerin ters yönü.
  const embers = config.embers || 0;
  if (embers) {
    for (let i = 0; i < embers; i += 1) {
      const seed = i + 401;
      const x = (hash(seed) * width + time * 6) % width;
      const y = height - ((hash(seed + 33) * height + time * (12 + hash(seed) * 18)) % (height + 40));
      ctx.globalAlpha = 0.3 + 0.3 * Math.sin(time * 2 + seed);
      ctx.fillStyle = 'rgb(255, 150, 70)';
      ctx.fillRect(x, y, 1.8, 1.8);
    }
  }

  ctx.restore();

  // Gece: parçacıklar hafifçe soğur, kar ve kül daha görünür kalır.
  const hour = game.hour ?? 12;
  const night = hour >= 20 || hour < 5 ? 1 : hour >= 18 ? (hour - 18) / 2 : hour < 7 ? (7 - hour) / 2 : 0;
  if (night > 0 && (game.sceneId === 'frost' || game.sceneId === 'ash')) {
    ctx.save();
    ctx.globalAlpha = night * 0.05;
    ctx.fillStyle = game.sceneId === 'frost' ? '#9fd7ff' : '#ff9a5c';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
