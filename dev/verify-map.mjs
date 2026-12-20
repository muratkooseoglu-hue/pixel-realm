import { buildScene } from '../js/world/scenes.js';
import { spotsFor } from '../js/data/hunt-spots.js';

let failed = 0;
for (const id of ['forest', 'ruins', 'ash', 'frost']) {
  const scene = buildScene(id);
  const spots = spotsFor(id);
  const onRoad = (x, y) => scene.roads.some((r) => x >= r.x - 6 && x <= r.x + r.w + 6 && y >= r.y - 6 && y <= r.y + r.h + 6);
  const unconnected = spots.filter((spot) => !onRoad(spot.x, spot.y));
  const markers = scene.props.filter((p) => p.type === 'trailMarker').length;
  const signs = scene.props.filter((p) => p.type === 'signpost').length;
  const deadEnds = scene.roads.filter((road) => {
    const ends = [
      { x: road.x, y: road.y + road.h / 2 },
      { x: road.x + road.w, y: road.y + road.h / 2 },
      { x: road.x + road.w / 2, y: road.y },
      { x: road.x + road.w / 2, y: road.y + road.h },
    ];
    return ends.every((end) => !scene.roads.some((other) => other !== road
      && end.x >= other.x - 34 && end.x <= other.x + other.w + 34
      && end.y >= other.y - 34 && end.y <= other.y + other.h + 34));
  });
  console.log(`${id}: yollar=${scene.roads.length} alan=${spots.length} bagli=${spots.length - unconnected.length} isaret=${markers} tabela=${signs} serbestUc=${deadEnds.length}`);
  if (unconnected.length) {
    failed += 1;
    console.log('  baglanmayan:', unconnected.map((s) => s.name).join(', '));
  }
  if (markers < spots.length) {
    failed += 1;
    console.log('  eksik yol isareti:', spots.length - markers);
  }
}
// Kadim Alan: 38-60 bandının açık dünyası üç alt bölgeye yayılmış 9 av alanı.
const sanctumSpots = spotsFor('sanctum');
console.log(`sanctum: alan=${sanctumSpots.length}`);
if (sanctumSpots.length !== 9) {
  failed += 1;
  console.log('  sanctum av alanı sayısı 9 değil');
}
for (const [min, max] of [[38, 44], [45, 52], [53, 60]]) {
  const bands = sanctumSpots.filter((spot) => spot.level[0] >= min - 2 && spot.level[1] <= max + 2);
  if (!bands.length) {
    failed += 1;
    console.log(`  ${min}-${max} bandında av alanı yok`);
  }
}

console.log(failed ? 'MAP_FAIL' : 'MAP_OK');
