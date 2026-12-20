import { CLASSES } from '../data/classes.js';
import { appearancePalette } from './appearance.js';

/**
 * Sınıf portresi: karakter oluşturma kartları ve HUD avatarı aynı
 * çizimi kullanır. Canvas boyutu ne olursa olsun 100×100 koordinatta
 * çizilip ölçeklenir.
 */

const SKIN = '#f3d3b3';
const SKIN_SHADE = '#dfb894';
const HAIR = { warrior: '#3b2a1d', ranger: '#3f3222', mage: '#e2e8f0', healer: '#fbbf24' };
const CLOTH = {
  warrior: { body: '#b45309', trim: '#fbbf24', dark: '#7c2d12' },
  ranger: { body: '#166534', trim: '#86efac', dark: '#14532d' },
  mage: { body: '#6d28d9', trim: '#c4b5fd', dark: '#4c1d95' },
  healer: { body: '#0f766e', trim: '#99f6e4', dark: '#134e4a' },
};

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawPortrait(canvas, clsId, options = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cls = CLASSES[clsId] || CLASSES.warrior;
  const cloth = CLOTH[cls.id] || CLOTH.warrior;
  const look = appearancePalette(options.appearance, cls.id, cls.color);
  const w = canvas.width;
  const h = canvas.height;
  const scale = Math.min(w, h) / 100;

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-50, -50);

  // Arka plan
  const bg = ctx.createLinearGradient(0, 0, 0, 100);
  bg.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  bg.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  roundRectPath(ctx, 2, 2, 96, 96, 16);
  ctx.fillStyle = bg;
  ctx.fill();

  const glow = ctx.createRadialGradient(50, 38, 4, 50, 46, 52);
  glow.addColorStop(0, `${cls.color}66`);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  roundRectPath(ctx, 2, 2, 96, 96, 16);
  ctx.clip();
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 100, 100);
  ctx.restore();

  // Gövde / omuzlar (cinsiyete göre omuz ve bel silueti)
  const female = look.look.gender === 'kadin';
  const shoulderIn = female ? 3 : 0;
  const waistIn = female ? 1.5 : 0;
  ctx.beginPath();
  ctx.moveTo(24 + shoulderIn, 100);
  ctx.quadraticCurveTo(27, 70, 42 + shoulderIn * 0.5, 62);
  ctx.lineTo(58 - shoulderIn * 0.5, 62);
  ctx.quadraticCurveTo(73, 70, 76 - shoulderIn, 100);
  ctx.quadraticCurveTo(64 + waistIn, 96, 50, 96);
  ctx.quadraticCurveTo(36 - waistIn, 96, 24 + shoulderIn, 100);
  ctx.closePath();
  ctx.fillStyle = cloth.body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Göğüs parlaması + sınıf rengi kuşak
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(38, 66);
  ctx.lineTo(50, 66);
  ctx.lineTo(45, 92);
  ctx.lineTo(37, 90);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = look.accent;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(31, 86, 38, 3.5);
  ctx.globalAlpha = 1;

  // Boyun + yaka
  ctx.fillStyle = look.skinShade;
  ctx.fillRect(45, 54, 10, 9);
  ctx.fillStyle = cloth.trim;
  ctx.beginPath();
  ctx.moveTo(38, 63);
  ctx.lineTo(50, 75);
  ctx.lineTo(62, 63);
  ctx.closePath();
  ctx.fill();

  // Kafa
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.ellipse(50, 42, female ? 15 : 16, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Yanak gölgesi
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.beginPath();
  ctx.ellipse(58, 45, 9, 15, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Yüz ışığı: sol üstten gelen yumuşak ışık, sağ altta gölge.
  // Portre düz bir leke değil, hacimli bir kafa gibi okunur.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(50, 42, female ? 15 : 16, 18, 0, 0, Math.PI * 2);
  ctx.clip();
  const faceLight = ctx.createRadialGradient(43, 32, 2, 47, 38, 26);
  faceLight.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
  faceLight.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  faceLight.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = faceLight;
  ctx.fillRect(30, 20, 40, 46);
  // Çene altı gölgesi.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.beginPath();
  ctx.ellipse(50, 56, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Boyun gölgesi: kafa gövdeye oturur.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.ellipse(50, 60, 9, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Saç (stile göre)
  const hairStyle = look.look.hairStyle;
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.ellipse(50, 32, 17, 12, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  if (hairStyle === 'long') {
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.quadraticCurveTo(27, 52, 33, 62);
    ctx.lineTo(41, 62);
    ctx.quadraticCurveTo(36, 46, 38, 34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(68, 32);
    ctx.quadraticCurveTo(73, 52, 67, 62);
    ctx.lineTo(59, 62);
    ctx.quadraticCurveTo(64, 46, 62, 34);
    ctx.closePath();
    ctx.fill();
  } else if (hairStyle === 'bun') {
    ctx.beginPath();
    ctx.arc(50, 16, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(33, 32);
    ctx.quadraticCurveTo(31, 44, 36, 50);
    ctx.lineTo(38, 34);
    ctx.closePath();
    ctx.fill();
  } else if (hairStyle === 'mohawk') {
    ctx.beginPath();
    ctx.moveTo(43, 26);
    ctx.lineTo(50, 8);
    ctx.lineTo(57, 26);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(33, 32);
    ctx.quadraticCurveTo(31, 44, 36, 50);
    ctx.lineTo(38, 34);
    ctx.closePath();
    ctx.fill();
  }

  // Kaşlar + gözler
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(41, 39);
  ctx.lineTo(46, 38.4);
  ctx.moveTo(54, 38.4);
  ctx.lineTo(59, 39);
  ctx.stroke();
  ctx.fillStyle = look.eye;
  ctx.beginPath();
  ctx.ellipse(44, 43, 1.9, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(56, 43, 1.9, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fillRect(44.8, 42, 1, 1);
  ctx.fillRect(56.8, 42, 1, 1);
  if (female) {
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(41.6, 40.4);
    ctx.lineTo(46.4, 39.8);
    ctx.moveTo(53.6, 39.8);
    ctx.lineTo(58.4, 40.4);
    ctx.stroke();
  }

  // Ağız
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.6)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(46, 51);
  ctx.quadraticCurveTo(50, 53.5, 54, 51);
  ctx.stroke();

  // Sınıf başlığı / aksesuarı
  if (cls.id === 'warrior') {
    ctx.fillStyle = '#94a3b8';
    roundRectPath(ctx, 33, 22, 34, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(48.5, 15, 3, 10);
    ctx.fillStyle = cloth.trim;
    ctx.beginPath();
    ctx.arc(50, 15, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls.id === 'ranger') {
    ctx.fillStyle = '#2c4633';
    ctx.beginPath();
    ctx.moveTo(31, 34);
    ctx.quadraticCurveTo(50, 6, 69, 34);
    ctx.quadraticCurveTo(50, 24, 31, 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = cloth.trim;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (cls.id === 'mage') {
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath();
    ctx.moveTo(27, 30);
    ctx.lineTo(50, 2);
    ctx.lineTo(73, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7c3aed';
    ctx.fillRect(25, 28, 50, 5);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(50, 18, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls.id === 'healer') {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(50, 17, 12, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
    ctx.beginPath();
    ctx.arc(50, 17, 14, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Silah ipucu (sağ omuz arkası)
  if (cls.id === 'warrior') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(74, 96);
    ctx.lineTo(88, 54);
    ctx.stroke();
    ctx.strokeStyle = cloth.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(70, 82);
    ctx.lineTo(80, 86);
    ctx.stroke();
  } else if (cls.id === 'ranger') {
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(83, 72, 22, -1.9, 1.05);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(77, 51);
    ctx.lineTo(74, 93);
    ctx.stroke();
  } else if (cls.id === 'mage') {
    ctx.strokeStyle = '#8a6b47';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(82, 100);
    ctx.lineTo(74, 50);
    ctx.stroke();
    ctx.fillStyle = cls.color;
    ctx.beginPath();
    ctx.arc(73, 44, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(73, 44, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (cls.id === 'healer') {
    ctx.fillStyle = 'rgba(94, 234, 212, 0.9)';
    ctx.beginPath();
    ctx.moveTo(78, 46);
    ctx.lineTo(88, 58);
    ctx.lineTo(80, 68);
    ctx.lineTo(70, 56);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
