import { SCENES } from '../world/scenes.js';

/**
 * Yol Taşları (waystone) ve güvenli seyahat.
 *
 * Her açık sahnenin bir yol taşı vardır. Taşa yaklaşıp E ile etkinleştirince
 * o nokta kalıcı olarak açılır (player.progress.waystones). Seyahat yalnızca
 * savaş dışında ve zindan koşusu yokken yapılabilir; zindanlara ışınlanılamaz.
 */

const TRAVELABLE = ['town', 'forest', 'ruins', 'ash', 'frost', 'sanctum'];

export function isTravelable(sceneId) {
  return TRAVELABLE.includes(sceneId);
}

export function isUnlocked(player, sceneId) {
  if (!player) return false;
  if (sceneId === 'town') return true;
  return (player.progress?.waystones || []).includes(sceneId);
}

export function unlockWaystone(player, sceneId) {
  if (!player || !isTravelable(sceneId)) return false;
  const list = player.progress?.waystones;
  if (!Array.isArray(list)) return false;
  if (list.includes(sceneId)) return false;
  list.push(sceneId);
  return true;
}

export function travelNodes(player) {
  return TRAVELABLE.map((id) => {
    const def = SCENES[id];
    if (!def) return null;
    return {
      id,
      name: def.name,
      sub: def.sub,
      levelRange: def.levelRange,
      danger: def.danger,
      unlocked: isUnlocked(player, id),
      current: false,
    };
  }).filter(Boolean);
}

export function travelBlockReason(game, sceneId) {
  const player = game.player;
  if (!player) return 'Karakter yok.';
  if (player.dead) return 'Yenilmişken seyahat edemezsin.';
  if (game.dungeon?.run) return 'Zindanın içinde seyahat edemezsin.';
  if ((player.combatTimer || 0) > 0) return 'Savaş halindeyken seyahat edemezsin.';
  if (!isTravelable(sceneId)) return 'Buraya yol taşıyla gidilmez.';
  if (!isUnlocked(player, sceneId)) return 'Bu yol taşı henüz açılmadı.';
  if (game.sceneId === sceneId) return 'Zaten buradasın.';
  return null;
}

/** Seyahati uygular; başarılıysa {ok:true} döner. */
export function travelTo(game, sceneId) {
  const reason = travelBlockReason(game, sceneId);
  if (reason) return { ok: false, reason };
  const def = SCENES[sceneId];
  const point = def?.entry || { x: 200, y: 200 };
  game.goToScene(sceneId, { x: point.x, y: point.y });
  game.ui.toast(`Yol taşı seni ${def.name} bölgesine taşıdı.`, 'good');
  game.chat.system(`[Seyahat] ${game.player.name} → ${def.name}`);
  return { ok: true };
}
