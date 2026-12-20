/**
 * Ses motoru.
 *
 * Tüm efektler WebAudio ile anlık üretilir; ses dosyası gerekmez. Sesler
 * kısa, yumuşak ve sık tekrarda kulak yormayacak şekilde kısıtlıdır.
 * Oyuncu tercihi localStorage'da saklanır ('pixelrealm.sound').
 */

const STORAGE_KEY = 'pixelrealm.sound';

let audio = null;
let master = null;
let noiseBuffer = null;
let ambientGains = null;
let enabled = readEnabled();
const lastPlayed = Object.create(null);

function readEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function createContext() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  try {
    audio = new Ctor();
  } catch {
    return null;
  }
  master = audio.createGain();
  master.gain.value = 0.4;
  const compressor = audio.createDynamicsCompressor?.();
  if (compressor) {
    compressor.threshold.value = -20;
    compressor.knee.value = 16;
    compressor.ratio.value = 8;
    compressor.connect(audio.destination);
    master.connect(compressor);
  } else {
    master.connect(audio.destination);
  }
  return audio;
}

/** Tarayıcı ses bağlamını (ilk kullanıcı hareketinde) hazırlar. */
export function ensureAudio() {
  if (typeof window === 'undefined') return null;
  if (!audio) createContext();
  if (!audio) return null;
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return audio;
}

export function soundEnabled() {
  return enabled;
}

export function setSoundEnabled(value) {
  enabled = !!value;
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    /* depolama kapalıysa yalnızca bu oturum geçerli */
  }
  if (enabled) {
    ensureAudio();
    startMusic();
  } else {
    stopMusic();
    stopAmbient();
  }
  return enabled;
}

export function toggleSound() {
  return setSoundEnabled(!enabled);
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    if (!enabled) return;
    ensureAudio();
    startMusic();
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

// ---------- Üreticiler ----------
function tone({ freq = 440, to = null, dur = 0.12, type = 'sine', gain = 0.12, delay = 0, attack = 0.006 }) {
  if (!ensureAudio()) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const env = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(env);
  env.connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

function noise({ dur = 0.14, gain = 0.1, freq = 1200, q = 0.7, type = 'bandpass', delay = 0, sweepTo = null }) {
  if (!ensureAudio()) return;
  if (!noiseBuffer) {
    const length = Math.floor(audio.sampleRate * 0.5);
    noiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  const start = audio.currentTime + delay;
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, start);
  filter.Q.value = q;
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), start + dur);
  const env = audio.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter);
  filter.connect(env);
  env.connect(master);
  src.start(start);
  src.stop(start + dur + 0.05);
}

const SFX = {
  hit: () => {
    tone({ freq: 240, to: 130, dur: 0.08, type: 'square', gain: 0.05 });
    noise({ dur: 0.06, gain: 0.07, freq: 1500, q: 1.2 });
  },
  // Kombo adımları: savurma rüzgârı adım ağırlığına göre kalınlaşır.
  swing: () => {
    noise({ dur: 0.09, gain: 0.045, freq: 900, sweepTo: 2600, q: 0.7 });
  },
  swingHeavy: () => {
    noise({ dur: 0.14, gain: 0.062, freq: 520, sweepTo: 1900, q: 0.6 });
    tone({ freq: 150, to: 70, dur: 0.1, type: 'sine', gain: 0.038 });
  },
  finisher: () => {
    noise({ dur: 0.2, gain: 0.085, freq: 300, sweepTo: 2200, q: 0.5 });
    tone({ freq: 120, to: 52, dur: 0.26, type: 'square', gain: 0.05 });
    tone({ freq: 760, to: 1180, dur: 0.12, type: 'triangle', gain: 0.03, delay: 0.03 });
  },
  // Silah katmanı: savurma sesinin üstüne silahın kendi dokusu biner.
  metal: () => {
    tone({ freq: 1860, to: 2400, dur: 0.07, type: 'triangle', gain: 0.022 });
    noise({ dur: 0.05, gain: 0.026, freq: 3400, q: 1.6 });
  },
  thud: () => {
    tone({ freq: 96, to: 58, dur: 0.09, type: 'sine', gain: 0.045 });
    noise({ dur: 0.07, gain: 0.03, freq: 620, type: 'lowpass' });
  },
  chime: () => {
    tone({ freq: 1180, dur: 0.13, type: 'sine', gain: 0.02, delay: 0.01 });
    tone({ freq: 1760, dur: 0.1, type: 'sine', gain: 0.014, delay: 0.03 });
  },
  string: () => {
    noise({ dur: 0.05, gain: 0.03, freq: 2100, sweepTo: 900, q: 2.2 });
  },
  crit: () => {
    tone({ freq: 520, to: 190, dur: 0.13, type: 'sawtooth', gain: 0.06 });
    tone({ freq: 900, dur: 0.07, type: 'triangle', gain: 0.045, delay: 0.02 });
    noise({ dur: 0.12, gain: 0.08, freq: 2600, q: 0.9 });
  },
  hurt: () => {
    tone({ freq: 170, to: 74, dur: 0.2, type: 'sine', gain: 0.13 });
    noise({ dur: 0.16, gain: 0.06, freq: 500, type: 'lowpass' });
  },
  kill: () => {
    tone({ freq: 330, to: 150, dur: 0.16, type: 'triangle', gain: 0.055 });
    noise({ dur: 0.2, gain: 0.05, freq: 800, type: 'lowpass' });
  },
  coin: () => {
    tone({ freq: 1180, dur: 0.05, type: 'triangle', gain: 0.04 });
    tone({ freq: 1560, dur: 0.07, type: 'triangle', gain: 0.03, delay: 0.05 });
  },
  loot: () => {
    [660, 880, 1320].forEach((freq, index) => {
      tone({ freq, dur: 0.12, type: 'triangle', gain: 0.04, delay: index * 0.07 });
    });
  },
  level: () => {
    [523, 659, 784, 1046].forEach((freq, index) => {
      tone({ freq, dur: 0.24, type: 'sine', gain: 0.05, delay: index * 0.09 });
    });
  },
  ability: () => {
    tone({ freq: 420, to: 820, dur: 0.14, type: 'sawtooth', gain: 0.035 });
  },
  dash: () => {
    noise({ dur: 0.18, gain: 0.07, freq: 700, sweepTo: 2400, q: 0.6 });
  },
  potion: () => {
    tone({ freq: 300, to: 520, dur: 0.16, type: 'sine', gain: 0.06 });
  },
  portal: () => {
    [392, 587, 784].forEach((freq, index) => {
      tone({ freq, dur: 0.42, type: 'sine', gain: 0.035, delay: index * 0.08 });
    });
  },
  click: () => {
    tone({ freq: 560, dur: 0.04, type: 'square', gain: 0.02 });
  },
  death: () => {
    tone({ freq: 320, to: 62, dur: 1.05, type: 'sine', gain: 0.1 });
    noise({ dur: 0.9, gain: 0.05, freq: 600, sweepTo: 120, type: 'lowpass' });
  },
  quest: () => {
    [784, 988].forEach((freq, index) => {
      tone({ freq, dur: 0.18, type: 'triangle', gain: 0.04, delay: index * 0.09 });
    });
  },
  // Demirci örsü: metalik çınlama, körük rüzgârı ve sonuç damgası.
  anvilWind: () => {
    noise({ dur: 0.55, gain: 0.028, freq: 260, sweepTo: 940, q: 0.6 });
  },
  anvil: () => {
    tone({ freq: 156, to: 58, dur: 0.18, type: 'square', gain: 0.065 });
    noise({ dur: 0.16, gain: 0.1, freq: 2300, q: 1.4, sweepTo: 620 });
    tone({ freq: 2140, dur: 0.09, type: 'triangle', gain: 0.024, delay: 0.012 });
  },
  anvilWin: () => {
    [784, 1046, 1318].forEach((freq, index) => {
      tone({ freq, dur: 0.24, type: 'triangle', gain: 0.042, delay: index * 0.09 });
    });
  },
  anvilWard: () => {
    [659, 988, 1318].forEach((freq, index) => {
      tone({ freq, dur: 0.3, type: 'sine', gain: 0.038, delay: index * 0.1 });
    });
    noise({ dur: 0.3, gain: 0.02, freq: 3200, q: 1.1 });
  },
  anvilBreak: () => {
    noise({ dur: 0.36, gain: 0.075, freq: 1500, sweepTo: 120, q: 0.8 });
    tone({ freq: 220, to: 52, dur: 0.42, type: 'sawtooth', gain: 0.045 });
  },
};

// Aynı sesin üst üste yığılmasını engelleyen kısa bekleme süreleri (sn).
const THROTTLE = {
  hit: 0.035, crit: 0.06, hurt: 0.22, kill: 0.05, coin: 0.07, loot: 0.16,
  level: 0.4, ability: 0.06, dash: 0.15, potion: 0.3, portal: 0.35,
  click: 0.03, death: 1, quest: 0.35,
  swing: 0.05, swingHeavy: 0.08, finisher: 0.2,
  metal: 0.04, thud: 0.05, chime: 0.05, string: 0.04,
  anvilWind: 0.6, anvil: 0.2, anvilWin: 0.4, anvilWard: 0.4, anvilBreak: 0.4,
};

// ---------- Ortam müziği (prosedürel) ----------
// Basit akor yastıkları: ses dosyası yok, biyoma göre kök ve akor değişir,
// savaşta tempo ve parlaklık artar. Uzun ve yumuşak tutulur ki döngü
// yorucu olmasın.
const MOODS = {
  town: { root: 196, chord: [0, 3, 7], bars: 6.4, bell: [12, 19], tint: 'sine' },
  forest: { root: 174.61, chord: [0, 4, 7], bars: 5.6, bell: [7, 14], tint: 'sine' },
  ruins: { root: 146.83, chord: [0, 3, 7], bars: 6.8, bell: [10, 15], tint: 'triangle' },
  ash: { root: 138.59, chord: [0, 3, 6], bars: 5.2, bell: [6, 13], tint: 'triangle' },
  frost: { root: 164.81, chord: [0, 5, 7], bars: 6.2, bell: [12, 17], tint: 'sine' },
  sanctum: { root: 130.81, chord: [0, 3, 7, 10], bars: 4.8, bell: [7, 12], tint: 'sine' },
  krypt: { root: 110, chord: [0, 3, 6], bars: 7.2, bell: [5, 11], tint: 'triangle' },
  lair: { root: 123.47, chord: [0, 3, 7], bars: 7.6, bell: [6, 11], tint: 'triangle' },
};

let musicGain = null;
let musicMood = 'town';
let musicIntensity = 0;
let musicTimer = null;
let musicBar = 0;
let musicOn = true;

function ensureMusicGain() {
  if (!ensureAudio()) return null;
  if (!musicGain) {
    musicGain = audio.createGain();
    musicGain.gain.value = 0.0001;
    musicGain.connect(master);
    musicGain.gain.exponentialRampToValueAtTime(0.16, audio.currentTime + 3);
  }
  return musicGain;
}

function padNote(freq, start, dur, gain, type) {
  const osc = audio.createOscillator();
  const env = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.detune.value = (Math.random() - 0.5) * 8;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + dur * 0.35);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(env);
  env.connect(musicGain);
  osc.start(start);
  osc.stop(start + dur + 0.1);
}

function scheduleMusicBar() {
  if (!musicOn || !enabled) return;
  if (!ensureMusicGain()) return;
  const mood = MOODS[musicMood] || MOODS.town;
  const speed = 1 / (1 + musicIntensity * 0.28);
  const dur = mood.bars * speed;
  const start = audio.currentTime + 0.15;
  const shape = musicBar % 4;
  mood.chord.forEach((semi, index) => {
    const freq = mood.root * 2 ** (semi / 12);
    const octave = index === 0 ? 0.5 : 1;
    padNote(freq * octave, start + index * 0.12, dur * 0.95, 0.035 - index * 0.004, mood.tint);
  });
  // Her dört ölçüde bir yumuşak çan motifi.
  if (shape === 3 || musicIntensity > 0.6) {
    const bell = mood.bell[(musicBar + shape) % mood.bell.length];
    padNote(mood.root * 2 ** (bell / 12), start + dur * 0.45, dur * 0.5, 0.022, 'sine');
  }
  musicBar += 1;
  musicTimer = setTimeout(scheduleMusicBar, Math.max(2600, dur * 1000 - 120));
}

/** Biyom müziğini başlatır (ilk kullanıcı hareketinden sonra). */
export function startMusic() {
  if (!enabled || !ensureAudio()) return;
  if (musicTimer) return;
  ensureMusicGain();
  scheduleMusicBar();
}

export function stopMusic() {
  if (musicTimer) clearTimeout(musicTimer);
  musicTimer = null;
  if (musicGain && audio) {
    musicGain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 1.2);
    musicGain = null;
  }
}

export function setMusicMood(mood) {
  if (!MOODS[mood] || mood === musicMood) return;
  musicMood = mood;
  if (!musicTimer) return;
  if (musicTimer) clearTimeout(musicTimer);
  musicTimer = null;
  scheduleMusicBar();
}

/** Savaş yoğunluğu 0..1: tempo ve çan sıklığını belirler. */
export function setMusicIntensity(value) {
  musicIntensity = Math.max(0, Math.min(1, Number(value) || 0));
}

export function setMusicEnabled(value) {
  musicOn = !!value;
  if (!musicOn) stopMusic();
  else startMusic();
  return musicOn;
}

// --- Ortam katmanları -----------------------------------------------------

function ensureNoiseBuffer() {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(audio.sampleRate * 0.5);
  noiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function ambientNoiseLayer(freq, q, type = 'lowpass') {
  const gain = audio.createGain();
  gain.gain.value = 0;
  gain.connect(master);
  const src = audio.createBufferSource();
  src.buffer = ensureNoiseBuffer();
  src.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  src.connect(filter);
  filter.connect(gain);
  src.start();
  return gain;
}

function ambientToneLayer(freq) {
  const gain = audio.createGain();
  gain.gain.value = 0;
  gain.connect(master);
  const osc = audio.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  osc.connect(filter);
  filter.connect(gain);
  osc.start();
  return gain;
}

function ensureAmbient() {
  if (ambientGains || !ensureAudio()) return ambientGains;
  ambientGains = {
    day: ambientNoiseLayer(900, 0.6),
    night: ambientNoiseLayer(360, 0.8),
    danger: ambientToneLayer(55),
    combat: ambientNoiseLayer(1400, 1.1, 'bandpass'),
  };
  return ambientGains;
}

/** Gündüz/gece/tehlike/savaş katmanlarını yumuşak geçişle uygular. */
export function updateAmbient(mix = {}) {
  if (!enabled) return;
  if (!ensureAmbient()) return;
  const now = audio.currentTime;
  for (const key of ['day', 'night', 'danger', 'combat']) {
    const target = Math.max(0, Math.min(0.5, Number(mix[key]) || 0));
    ambientGains[key].gain.setTargetAtTime(target, now, 2.2);
  }
}

/** Ses kapatıldığında katmanları söndürür. */
export function stopAmbient() {
  if (!ambientGains || !audio) return;
  const now = audio.currentTime;
  for (const gain of Object.values(ambientGains)) {
    gain.gain.setTargetAtTime(0, now, 0.6);
  }
}

/** Adlandırılmış efekti çalar. Bilinmeyen ad sessizce yok sayılır. */
export function playSfx(name) {
  if (!enabled) return;
  const effect = SFX[name];
  if (!effect) return;
  if (!ensureAudio()) return;
  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  const gap = THROTTLE[name] ?? 0.05;
  if (lastPlayed[name] && now - lastPlayed[name] < gap) return;
  lastPlayed[name] = now;
  try {
    effect();
  } catch {
    /* oturum kısıtlaması: sonraki denemede tekrar denenir */
  }
}
