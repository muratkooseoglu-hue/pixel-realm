/**
 * Kasaba yerleşim denetimi.
 *
 * Amaç: kasa içinde sur/çit kalmasın, yollar iki portala da varsın, sokak
 * üstünde gereksiz engel bulunmasın ve yürüyerek her etkileşim noktasına
 * ulaşılabilsin. Yürünebilirlik, oyunun kendi çarpışma ızgarasıyla (13 px
 * oyuncu yarıçapı) kaba bir ızgara üzerinde sınanır.
 */
import { setScene, isBlocked } from '../js/world/world.js';

const scene = setScene('town');
const STEP = 12;
const RADIUS = 13;
const entry = { x: 820, y: 970 };
const failures = [];

// 1) Sur/çit kalmadı mı?
const fences = scene.props.filter((prop) => prop.type === 'fence');
if (fences.length) failures.push(`çit kaldı: ${fences.length}`);

// 2) Her portal bir yolun üzerinde mi?
const onRoad = (x, y, pad = 10) => scene.roads.some((road) => (
  x >= road.x - pad && x <= road.x + road.w + pad
  && y >= road.y - pad && y <= road.y + road.h + pad
));
for (const portal of scene.portals) {
  if (!onRoad(portal.x, portal.y)) failures.push(`portal yolda değil: ${portal.name}`);
}

// 3) Dar sokak üstünde engel var mı? Geniş meydanın ortasındaki havuz ve
// anıt gibi çevresi açık süsler bu denetimin dışındadır.
const streetTypes = new Set([
  'tree', 'rock', 'bamboo', 'campfire', 'stoneLantern', 'banner',
  'barrel', 'crate', 'fountain', 'statue', 'anvil', 'pagoda',
]);
const streets = scene.roads.filter((road) => Math.min(road.w, road.h) <= 130);
const streetBlockers = scene.props.filter((prop) => prop.obstacle && streetTypes.has(prop.type)
  && streets.some((road) => {
    const ob = prop.obstacle;
    const bx = ob.shape === 'rect' ? ob.x : ob.x - ob.r;
    const by = ob.shape === 'rect' ? ob.y : ob.y - ob.r;
    const bw = ob.shape === 'rect' ? ob.w : ob.r * 2;
    const bh = ob.shape === 'rect' ? ob.h : ob.r * 2;
    return bx < road.x + road.w && bx + bw > road.x && by < road.y + road.h && by + bh > road.y;
  }));
for (const prop of streetBlockers) {
  failures.push(`sokakta engel: ${prop.type} (${Math.round(prop.x)}, ${Math.round(prop.y)})`);
}

// 4) Girişten bütün portallara ve NPC'lere yürüyerek ulaşım.
const key = (cx, cy) => `${cx},${cy}`;
const startX = Math.round(entry.x / STEP);
const startY = Math.round(entry.y / STEP);
if (isBlocked(entry.x, entry.y, RADIUS)) failures.push('başlangıç noktası kapalı');
const seen = new Set([key(startX, startY)]);
const queue = [[startX, startY]];
let reachable = 0;
while (queue.length) {
  const [cx, cy] = queue.pop();
  reachable += 1;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = cx + dx;
    const ny = cy + dy;
    const id = key(nx, ny);
    if (seen.has(id)) continue;
    const x = nx * STEP;
    const y = ny * STEP;
    if (x < STEP || y < STEP || x > scene.w - STEP || y > scene.h - STEP) continue;
    if (isBlocked(x, y, RADIUS)) continue;
    seen.add(id);
    queue.push([nx, ny]);
  }
}
const nearReachable = (x, y) => {
  for (let ox = -3; ox <= 3; ox += 1) {
    for (let oy = -3; oy <= 3; oy += 1) {
      if (seen.has(key(Math.round(x / STEP) + ox, Math.round(y / STEP) + oy))) return true;
    }
  }
  return false;
};
const targets = [
  ...scene.portals.map((portal) => [portal.name, portal.x, portal.y]),
  ...scene.npcs.map((npc) => [npc.name, npc.x, npc.y]),
];
let reached = 0;
for (const [name, x, y] of targets) {
  if (nearReachable(x, y)) reached += 1;
  else failures.push(`ulaşılamıyor: ${name}`);
}

const trees = scene.props.filter((prop) => ['tree', 'bamboo', 'rock', 'blossomTree'].includes(prop.type)).length;
console.log(`kasaba: dekor=${scene.props.length} ağaç/çalı=${trees} yol=${scene.roads.length} engel=${scene.props.filter((p) => p.obstacle).length}`);
console.log(`yürünebilir ızgara=${reachable} hedef=${targets.length} ulaşılan=${reached}`);
for (const failure of failures) console.log('  ', failure);
console.log(failures.length ? 'TOWN_FAIL' : 'TOWN_OK');
