export type Vec = [number, number, number];
export type Color = 'R' | 'L' | 'U' | 'D' | 'F' | 'B';
export type Face = Color;
export type Move = Face | `${Face}'` | `${Face}2`;
export type Axis = 0 | 1 | 2;
export interface Sticker { color: Color; normal: Vec }
export interface Cubie { id: string; pos: Vec; stickers: Sticker[] }
export type Cube = Cubie[];
export const FACES: Face[] = ['R','L','U','D','F','B'];
export const FACE_INFO: Record<Face, { axis: Axis; layer: number; color: string; name: string }> = {
  R: { axis: 0, layer: 1, color: '#eb414d', name: 'Phải' },
  L: { axis: 0, layer: -1, color: '#ff912f', name: 'Trái' },
  U: { axis: 1, layer: 1, color: '#f5f5ed', name: 'Trên' },
  D: { axis: 1, layer: -1, color: '#f4d445', name: 'Dưới' },
  F: { axis: 2, layer: 1, color: '#29ba77', name: 'Trước' },
  B: { axis: 2, layer: -1, color: '#3679ec', name: 'Sau' },
};
export function solvedCube(): Cube {
  const cube: Cube = [];
  for (let x=-1;x<=1;x++) for (let y=-1;y<=1;y++) for (let z=-1;z<=1;z++) {
    if (!x && !y && !z) continue;
    const pos: Vec = [x,y,z];
    const stickers: Sticker[] = [];
    for (const face of FACES) {
      const { axis, layer } = FACE_INFO[face];
      if (pos[axis] === layer) {
        const normal: Vec = [0,0,0]; normal[axis] = layer;
        stickers.push({ color: face, normal });
      }
    }
    cube.push({ id: pos.join(','), pos, stickers });
  }
  return cube;
}
export function moveInfo(move: Move) {
  const { axis, layer } = FACE_INFO[move[0] as Face];
  const quarter = -layer * (move.endsWith("'") ? -1 : move.endsWith('2') ? 2 : 1);
  return { axis, layer, quarter };
}
export function rotateVec(v: Vec, axis: Axis, quarter: number): Vec {
  let [x,y,z] = v;
  for (let i=0;i<((quarter%4)+4)%4;i++) {
    if (axis===0) [y,z]=[-z,y];
    else if (axis===1) [x,z]=[z,-x];
    else [x,y]=[-y,x];
  }
  return [x||0,y||0,z||0];
}
export function turn(cube: Cube, move: Move): Cube {
  const { axis, layer, quarter } = moveInfo(move);
  return cube.map(c => c.pos[axis] !== layer ? c : ({
    ...c, pos: rotateVec(c.pos,axis,quarter),
    stickers: c.stickers.map(s=>({...s,normal:rotateVec(s.normal,axis,quarter)})),
  }));
}
export function applyMoves(cube: Cube, moves: Move[]): Cube {
  return moves.reduce(turn,cube);
}
export function inverse(move: Move): Move {
  return (move.endsWith('2') ? move : move.endsWith("'") ? move[0] : move+"'") as Move;
}
export function parseMoves(text: string): Move[] {
  const normalized = text.replace(/[’′]/g, "'").replace(/\s+/g,'').toUpperCase();
  if (!normalized) throw new Error('Hãy nhập ít nhất một công thức.');
  const moves = normalized.match(/[RLUDFB](?:'|2)?/g);
  if (!moves || moves.join('')!==normalized) throw new Error("Chỉ dùng R L U D F B, dấu ' hoặc 2.");
  if (moves.length>200) throw new Error('Tối đa 200 lượt xoay mỗi công thức.');
  return moves as Move[];
}
export function scramble(length=20, rand=Math.random): Move[] {
  const result: Move[]=[];
  let lastAxis: number | null=null;
  for(let i=0;i<length;i++){
    const next = FACES.filter(f=>FACE_INFO[f].axis!==lastAxis);
    const face=next[Math.min(next.length-1,Math.floor(rand()*next.length))];
    const suffix=['',"'",'2'][Math.min(2,Math.floor(rand()*3))];
    result.push((face+suffix) as Move); lastAxis=FACE_INFO[face].axis;
  }
  return result;
}
export function isSolved(cube: Cube): boolean {
  return cube.every(c=>c.stickers.every(s=> {
    const {axis,layer}=FACE_INFO[s.color];
    return s.normal[axis]===layer && c.pos[axis]===layer;
  }));
}
export function correctStickers(cube: Cube): number {
  return cube.reduce((n,c)=>n+c.stickers.filter(s=>s.normal[FACE_INFO[s.color].axis]===FACE_INFO[s.color].layer).length,0);
}
export function axisMove(axis: Axis,layer:number,quarter:number):Move|null{
  const face=FACES.find(f=>FACE_INFO[f].axis===axis && FACE_INFO[f].layer===layer);
  if(!face)return null;
  return (face+(quarter===-layer?'':"'")) as Move;
}
