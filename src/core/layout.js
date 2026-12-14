// Floor plan shared by gameplay (collision, paths, interaction) and rendering.
// x grows to the right, z grows toward the viewer.
export const BOUNDS = { x0: -14, x1: 14, z0: -10, z1: 10 };
export const AZIMUTH = 24 * Math.PI / 180;           // fixed camera yaw

export const ENTRANCE = { x: 11, z: 9.5 };

// Upper floor (private room) at the back right, reached by one staircase.
export const UPPER = { x0: 4, x1: 14, z0: -10, z1: -5, y: 2.4 };
export const STAIRS = { x0: 4.2, x1: 6.2, z0: -5, z1: -1.2 };
export function heightAt(x, z) {
  if (x >= UPPER.x0 && z <= UPPER.z1) return UPPER.y;
  if (x >= 4 && x <= 6.4 && z <= STAIRS.z1) return UPPER.y * (STAIRS.z1 - z) / (STAIRS.z1 - STAIRS.z0);
  return 0;
}

export const CONTAINERS = [                          // storage room
  { ingredient: 'barley', x: -13.1, z: 2.3 },
  { ingredient: 'hops',   x: -13.1, z: 4.2 },
  { ingredient: 'honey',  x: -13.1, z: 6.1 },
  { ingredient: 'berry',  x: -13.1, z: 8.0 },
  { ingredient: 'herb',   x: -11.2, z: 9.1 },
  { ingredient: 'water',  x: -9.3,  z: 9.1 },
  { ingredient: 'star',   x: -8.0,  z: 7.6 },
];

export const STATIONS = [
  { id: 'keg1', type: 'keg',      x: -4.2, z: -5.7 },  // behind the bar
  { id: 'keg2', type: 'keg',      x: -2.3, z: -5.7 },
  { id: 'mix1', type: 'mixer',    x: 0.6,  z: -5.7 },
  { id: 'cau1', type: 'cauldron', x: -11.4, z: -6.8 }, // kitchen
];

export const TRASH = { x: 2.0, z: -5.8 };
export const BASIN = { x: 3.45, z: -5.6 };
export const SUPPLY = { x: -13.2, z: -0.5 };        // delivery crates
export const STASH = { x: 13.3, z: -6.6 };          // chest in the private room
export const HEARTH = { x: 9.3, z: -4.0 };          // relight lamps here

export const barZ = x => -3.1 - ((x + 1.5) / 4) ** 2;  // curved counter
export const BAR = Array.from({ length: 8 }, (_, i) => -5 + i);

// Places on the counter where anything carried can be left for someone else.
export const COUNTER = [-4, -2, 0, 2].map((x, i) => ({ id: 'bar' + i, x, z: barZ(x) }));

export const TABLES = [[-3.8, 0.3], [0, 0.8], [8.6, -1.2], [-4, 4.4], [0, 4.8], [4.2, 2.8], [8.2, 3.2], [11.7, 3.4], [-2, 8.2], [3.2, 7.6]]
  .map(([x, z], i) => ({ id: i, x, z }));
export const SEATS = TABLES.flatMap(t => [-1, 1].map(side => ({
  id: t.id * 2 + (side > 0 ? 1 : 0), x: t.x + side * 1.15, z: t.z, face: side > 0 ? -Math.PI / 2 : Math.PI / 2,
})));

const rect = (x, z, w, d) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
const span = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });

// Low interior walls; gaps between them are doorways.
export const PARTITIONS = [
  span(-7.15, -6.85, -10, -5), span(-7.15, -6.85, -2.5, 3), span(-7.15, -6.85, 5.6, 10),
  span(-14, -9.5, -2.15, -1.85), span(-14, -9.5, 0.85, 1.15),
];

export const OBSTACLES = [
  ...PARTITIONS,
  ...TABLES.map(t => rect(t.x, t.z, 1.4, 1.4)),
  ...CONTAINERS.map(c => rect(c.x, c.z, 0.9, 0.9)),
  ...STATIONS.map(s => rect(s.x, s.z, 1.1, 1.0)),
  rect(TRASH.x, TRASH.z, 0.8, 0.8),
  rect(BASIN.x, BASIN.z, 0.7, 0.7),
  ...BAR.map(x => rect(x, barZ(x), 1.05, 0.85)),
  span(-5.5, 4.2, -10, -6.4),          // stage
  span(-7, -5.5, -10, -6.6),           // shelves beside the stage
  span(3.95, 4.2, -6.4, -1.2),         // stair rails
  span(6.2, 6.45, -5, -1.2),
  span(6.2, 14, -5.2, -4.85),          // upper floor edge
  span(8.9, 9.15, -10, -7),            // private room wall
  rect(11.6, -8.8, 1.6, 1.1),          // private desk
  rect(13.3, -6.6, 0.9, 1.9),          // private chest
  rect(5.2, -9.4, 1.8, 0.9),           // upper bookshelf
  rect(9.3, -4.45, 2.4, 0.8),          // fireplace
  rect(12.6, -2.9, 2.3, 1.0),          // sofa
  rect(-9.2, -9.2, 1.9, 1.3),          // oven
  rect(-13.3, -5.2, 0.9, 3.4),         // kitchen worktop
  rect(-10.6, -3.9, 1.9, 1.0),         // prep table
  rect(-11.8, 1.6, 2.2, 0.7),          // storage shelves
  rect(-13.2, -0.5, 1.2, 1.8),         // corridor barrels
];
