/**
 * Boss fazları.
 *
 * Boss'lar zaten enrage + çağırma kullanıyor; burada her arketipe *ayırt edici*
 * iki faz eklenir: can %66 ve %33'te bir kez tetiklenen, ilan edilen (chat +
 * tehlike alanı) özel hareket. Amaç, aynı iskeleti paylaşan boss'ların
 * oyuncuya farklı problemler sorması.
 */

import { rand } from '../utils.js';
import { createMonster } from '../data/monsters.js';
import { openWeakPoint, WEAK_WINDOW } from './weakpoint.js';

// monster-ai ile döngüsel import olmasın diye çağırma havuzu burada tutulur.
const ADD_TYPES = {
  cryptWarden: ['skeleton', 'wraith'],
  ashlord: ['cinderHound', 'magmaCaster'],
  frostking: ['frostWolf', 'iceGolem'],
  guardian: ['skeleton', 'boneArcher'],
  treant: ['wolf', 'sporeling'],
  arenaChampion: ['skeleton', 'boneArcher', 'golem'],
  throneWarden: ['arenaChampion', 'runeGuard'],
};

const PHASES = {
  // Kript: kemik duvarı + iki iskelet dalgası.
  cryptWarden: {
    phases: [
      { at: 0.66, name: 'Kemik Duvarı', kind: 'ring', color: '#cbd5e1', radius: 150 },
      { at: 0.33, name: 'Mezar Çağrısı', kind: 'summon', count: 2 },
    ],
  },
  // Orman: kök hapsi (yavaşlatan alan) + sürü.
  treant: {
    phases: [
      { at: 0.66, name: 'Kök Hapsi', kind: 'slow', color: '#4ade80', radius: 170 },
      { at: 0.33, name: 'Orman Uyanıyor', kind: 'summon', count: 2 },
    ],
  },
  // Harabeler: kalkan fazı (kısa dokunulmazlık) + şok dalgası.
  guardian: {
    phases: [
      { at: 0.66, name: 'Taş Yenilenmesi', kind: 'shield', color: '#94a3b8' },
      { at: 0.33, name: 'Şok Dalgası', kind: 'ring', color: '#fbbf24', radius: 210 },
    ],
  },
  // Kül: genişleyen ateş halkası + lav havuzu.
  ashlord: {
    phases: [
      { at: 0.66, name: 'Kül Halkası', kind: 'ring', color: '#fb923c', radius: 190 },
      { at: 0.33, name: 'Lav Yarığı', kind: 'pool', color: '#f97316', radius: 90 },
    ],
  },
  // Donmuş: donma alanı + buz mızrakları.
  frostking: {
    phases: [
      { at: 0.66, name: 'Donmuş Zemin', kind: 'slow', color: '#7dd3fc', radius: 210 },
      { at: 0.33, name: 'Buz Mızrakları', kind: 'ring', color: '#bae6fd', radius: 230 },
    ],
  },
  // Arena şampiyonu: hızlanma + çağırma.
  arenaChampion: {
    phases: [
      { at: 0.66, name: 'Şampiyon Öfkesi', kind: 'rage' },
      { at: 0.33, name: 'Son Söz', kind: 'summon', count: 3 },
    ],
  },
  // Kadim Alan finali: taht mührü + ikiz çağrı. Diğer boss'larla aynı
  // faz dilini konuşur; eskiden fazsız kalıyordu.
  throneWarden: {
    phases: [
      { at: 0.66, name: 'Taht Mührü', kind: 'ring', color: '#c084fc', radius: 200 },
      { at: 0.33, name: 'İkiz Çağrı', kind: 'summon', count: 2 },
    ],
  },
};

function hazard(game, monster, radius, dps, color, duration = 4, extra = {}) {
  if (!game.hazards) game.hazards = [];
  game.hazards.push({
    ...extra,
    id: `bossphase-${monster.id}-${Math.random().toString(36).slice(2, 7)}`,
    x: monster.x,
    y: monster.y,
    radius,
    dps,
    color,
    until: game.time + duration,
    runId: monster.runId || null,
    owner: 'monster',
    sceneId: monster.sceneId || game.sceneId,
  });
}

/** Her karede çağrılır; boss değilse hemen döner. */
export function updateBossPhases(game, monster) {
  if (!monster.boss || monster.dead) return;
  const config = PHASES[monster.typeId];
  if (!config) return;
  if (!monster.phaseState) monster.phaseState = { done: 0 };
  const ratio = monster.hp / Math.max(1, monster.maxHp);
  const index = monster.phaseState.done;
  const phase = config.phases[index];
  if (!phase || ratio > phase.at) return;
  monster.phaseState.done += 1;
  monster.enraged = true;
  monster.attackCd = Math.min(monster.attackCd ?? 0.6, 0.4);

  // Faz değişimi sırt çekirdeğini açar: doğru konumdan vurmak %50 fazla hasar.
  openWeakPoint(game, monster);

  game.chat?.system?.(`[Boss] ${monster.baseName || monster.name}: ${phase.name}! Zayıf nokta ${WEAK_WINDOW} sn açık!`);
  game.addFloatingText?.(monster.x, monster.y - 70, phase.name, '#f0abfc', true);
  game.addFx?.({ type: 'ring', x: monster.x, y: monster.y, radius: phase.radius || 160, color: phase.color || '#c084fc', life: 0.8 });

  switch (phase.kind) {
    case 'summon': {
      const pool = ADD_TYPES[monster.typeId] || ['skeleton'];
      for (let i = 0; i < (phase.count || 2); i += 1) {
        // Faz çağrısı da boss'un yardımcı tavanına uyar (en fazla 8).
        if ((monster.addsSpawned || 0) >= 8) break;
        const angle = rand(0, Math.PI * 2);
        const x = monster.x + Math.cos(angle) * rand(48, 96);
        const y = monster.y + Math.sin(angle) * rand(48, 96);
        const add = createMonster(pool[i % pool.length], Math.max(1, monster.level - 2), x, y, { danger: 1 });
        if (!add) continue;
        add.sceneId = monster.sceneId;
        add.runId = monster.runId || null;
        add.aggroUntil = game.time + 60;
        game.monsters.push(add);
        monster.addsSpawned = (monster.addsSpawned || 0) + 1;
      }
      break;
    }
    case 'ring':
      // Faz hasarı boss'un saldırısına bağlı: Sv60 boss'unun halkası
      // Sv20 boss'undan anlamlı biçimde daha tehlikeli.
      hazard(game, monster, phase.radius || 180, Math.max(6, Math.round(monster.attack * 0.22)), phase.color || '#c084fc', 2.6);
      break;
    case 'pool':
      hazard(game, monster, phase.radius || 90, Math.max(5, Math.round(monster.attack * 0.16)), phase.color || '#f97316', 6.5);
      break;
    case 'slow':
      // Yavaşlatan alan artık gerçekten yavaşlatıyor (adı doğru).
      hazard(game, monster, phase.radius || 180, Math.max(2, Math.round(monster.attack * 0.06)), phase.color || '#7dd3fc', 5, { slowPlayer: phase.slow ?? 0.45 });
      break;
    case 'shield':
      // Dokunulmazlık yerine bir kez güçlü yenilenme: oyuncuyu bekletmez.
      monster.hp = Math.min(monster.maxHp, monster.hp + monster.maxHp * 0.14);
      game.addFloatingText?.(monster.x, monster.y - 52, '+14%', '#86efac', false);
      break;
    case 'rage':
    default:
      monster.speed = (monster.speed || 80) * 1.2;
      monster.enraged = true;
      break;
  }
}

export function bossPhaseInfo(monster) {
  const config = PHASES[monster?.typeId];
  if (!config) return null;
  return {
    total: config.phases.length,
    done: monster.phaseState?.done || 0,
    next: config.phases[monster.phaseState?.done || 0] || null,
  };
}
