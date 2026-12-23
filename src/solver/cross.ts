import { FACES, FACE_INFO, centerColors, moveInfo, rotateVec, type Cube, type Face, type Move, type Vec } from '../cube/engine';

// Browser preview uses the same reverse breadth-first search as Rust.
// Desktop calls the native Rust solver instead.
type Pair = [Face, Face];
const SIDES: Face[] = ['R', 'L', 'F', 'B'];
const NORMALS = Object.fromEntries(FACES.map(f => {
  const n: Vec = [0, 0, 0]; n[FACE_INFO[f].axis] = FACE_INFO[f].layer;
  return [f, n];
})) as Record<Face, Vec>;
const same = (a: Vec, b: Vec) => a.every((v, i) => v === b[i]);
const faceAt = (n: Vec) => FACES.find(f => same(NORMALS[f], n));
const PAIRS: Pair[] = FACES.flatMap(a => FACES.filter(b => FACE_INFO[a].axis !== FACE_INFO[b].axis).map(b => [a, b] as Pair));
const MOVES = FACES.flatMap(f => ['', "'", '2'].map(s => (f + s) as Move));
const pairIndex = (a: Face, b: Face) => PAIRS.findIndex(p => p[0] === a && p[1] === b);
const encode = (es: number[]) => es.reduce((n, e) => n * 24 + e, 0);
const decode = (n: number) => [Math.floor(n / 13824), Math.floor(n / 576) % 24, Math.floor(n / 24) % 24, n % 24];
const GOAL = 254, UNKNOWN = 255;
let cached: { next: Uint8Array; transitions: Uint8Array[] } | undefined;

export function crossEdges(cube: Cube) {
  const centers = centerColors(cube);
  return SIDES.map(color => ({
    color,
    solved: cube.some(c => c.stickers.length === 2 &&
      c.stickers.some(s => s.color === 'U' && centers[faceAt(s.normal)!] === 'U') &&
      c.stickers.some(s => s.color === color && centers[faceAt(s.normal)!] === color)),
  }));
}

function table() {
  if (cached) return cached;
  const transitions = PAIRS.map(([a,b]) => Uint8Array.from(MOVES, m => {
    const {axis,layer,quarter} = moveInfo(m);
    const na = NORMALS[a], nb = NORMALS[b];
    if (na[axis] + nb[axis] !== layer) return pairIndex(a,b);
    return pairIndex(faceAt(rotateVec(na,axis,quarter))!,faceAt(rotateVec(nb,axis,quarter))!);
  }));
  const next = new Uint8Array(24 ** 4).fill(UNKNOWN);
  const goal = encode(SIDES.map(s => pairIndex('U',s)));
  const queue = new Uint32Array(190080);
  queue[0] = goal; next[goal] = GOAL;
  let tail = 1, levelEnd = 1, maxDepth = 0;
  for (let head = 0; head < tail; head++) {
    const [a,b,c,d] = decode(queue[head]);
    for (let m = 0; m < 18; m++) {
      const n = ((transitions[a][m] * 24 + transitions[b][m]) * 24 + transitions[c][m]) * 24 + transitions[d][m];
      if (next[n] !== UNKNOWN) continue;
      next[n] = Math.floor(m / 3) * 3 + [1,0,2][m % 3];
      queue[tail++] = n;
    }
    if (head + 1 === levelEnd && tail > levelEnd) { maxDepth++; levelEnd = tail; }
  }
  if (tail !== queue.length || maxDepth !== 8) throw new Error('Lỗi tạo bảng Cross.');
  return cached = { next, transitions };
}

export function solveCrossPreview(cube: Cube): Move[] {
  const centers = centerColors(cube);
  const world = Object.fromEntries(FACES.map(f => [centers[f], f])) as Record<Face, Face>;
  if (Object.keys(world).length !== 6) throw new Error('Tâm Rubik không hợp lệ.');
  const edges = SIDES.map(color => {
    const c = cube.find(c => c.stickers.length === 2 && c.stickers.some(s => s.color === 'U') && c.stickers.some(s => s.color === color));
    if (!c) throw new Error('Thiếu viên cạnh trắng.');
    const a = faceAt(c.stickers.find(s => s.color === 'U')!.normal);
    const b = faceAt(c.stickers.find(s => s.color === color)!.normal);
    if (!a || !b) throw new Error('Hướng cạnh không hợp lệ.');
    const e = pairIndex(centers[a], centers[b]);
    if (e < 0) throw new Error('Hướng cạnh không hợp lệ.');
    return e;
  });
  const {next,transitions} = table();
  let state = edges;
  const result: Move[] = [];
  while (true) {
    const m = next[encode(state)];
    if (m === GOAL) return result;
    if (m === UNKNOWN || result.length >= 8) throw new Error('Trạng thái Cross không hợp lệ.');
    result.push((world[MOVES[m][0] as Face] + MOVES[m].slice(1)) as Move);
    state = state.map(e => transitions[e][m]);
  }
}
