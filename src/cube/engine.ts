export type Vec = [number, number, number];
export type Color = 'R' | 'L' | 'U' | 'D' | 'F' | 'B';
export type Face = Color;
export type Slice = 'M'|'E'|'S';
export type MoveSymbol = Face|Slice;
export type Move = MoveSymbol | `${MoveSymbol}'` | `${MoveSymbol}2`;
export type Axis = 0 | 1 | 2;
export interface Sticker { color: Color; normal: Vec }
export interface Cubie { id: string; pos: Vec; stickers: Sticker[] }
export type Cube = Cubie[];
export const FACES: Face[] = ['R','L','U','D','F','B'];
export const SLICES: Slice[] = ['M','E','S'];
export const MOVE_SYMBOLS: MoveSymbol[] = [...FACES,...SLICES];
export const SLICE_INFO: Record<Slice,{axis:Axis;reference:Face;name:string}> = {M:{axis:0,reference:'L',name:'Giữa dọc'},E:{axis:1,reference:'D',name:'Giữa ngang'},S:{axis:2,reference:'F',name:'Giữa sâu'}};
export const isSlice=(symbol:MoveSymbol):symbol is Slice=>SLICES.includes(symbol as Slice);
export const FACE_INFO: Record<Face, { axis: Axis; layer: number; color: string; name: string }> = {
  R: { axis: 0, layer: 1, color: '#eb414d', name: 'Phải' },
  L: { axis: 0, layer: -1, color: '#ff912f', name: 'Trái' },
  U: { axis: 1, layer: 1, color: '#f5f5ed', name: 'Trên' },
  D: { axis: 1, layer: -1, color: '#ffdf00', name: 'Dưới' },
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
  const symbol=move[0] as MoveSymbol;
  const {axis,layer}=isSlice(symbol)?{axis:SLICE_INFO[symbol].axis,layer:0}:FACE_INFO[symbol];
  const direction=isSlice(symbol)?-FACE_INFO[SLICE_INFO[symbol].reference].layer:-layer;
  const quarter = direction * (move.endsWith("'") ? -1 : move.endsWith('2') ? 2 : 1);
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
  const normalized = text.replace(/[’′]/g, "'").replace(/[()\s]/g,'').replace(/([RLUDFB])w/gi,(_,f:string)=>f.toLowerCase()).replace(/2'/g,'2');
  if (!normalized) throw new Error('Hãy nhập ít nhất một công thức.');
  const tokens = normalized.match(/[RLUDFBMESrludfbxyzXYZ](?:'|2)?/g);
  if (!tokens || tokens.join('')!==normalized) throw new Error("Dùng R L U D F B M E S, r l u d f b, x y z, dấu ' hoặc 2.");
  // Wide/rotation tokens expand into commuting single layers. The existing
  // native engine, camera-relative mapping, history and animation stay exact.
  const expansion:Record<string,Move[]>={r:['R',"M'"],l:['L','M'],u:['U',"E'"],d:['D','E'],f:['F','S'],b:['B',"S'"],x:['R',"M'","L'"],y:['U',"E'","D'"],z:['F','S',"B'"]};
  const moves=tokens.flatMap(t=>{
    const symbol=t[0].replace(/[XYZ]/,s=>s.toLowerCase()),parts=expansion[symbol];
    if(!parts)return [t as Move];
    return parts.map(m=>t.endsWith('2')?(m[0]+'2') as Move:t.endsWith("'")?inverse(m):m);
  });
  if (moves.length>200) throw new Error('Tối đa 200 lượt xoay mỗi công thức.');
  return moves;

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
/** A slice moves centers. Compare sticker colors with the current center of each face. */
export function centerColors(cube:Cube):Record<Face,Color>{
  const colors=Object.fromEntries(FACES.map(f=>[f,f])) as Record<Face,Color>;
  for(const c of cube){
    if(c.stickers.length!==1)continue;
    const s=c.stickers[0];
    const face=FACES.find(f=>s.normal[FACE_INFO[f].axis]===FACE_INFO[f].layer);
    if(face)colors[face]=s.color;
  }
  return colors;
}
export function isSolved(cube: Cube): boolean {
  return correctStickers(cube)===54;
}
export function correctStickers(cube: Cube): number {
  const centers=centerColors(cube);
  return cube.reduce((n,c)=>n+c.stickers.filter(s=>{
    const face=FACES.find(f=>s.normal[FACE_INFO[f].axis]===FACE_INFO[f].layer);
    return face!==undefined&&centers[face]===s.color;
  }).length,0);
}
export function axisMove(axis: Axis,layer:number,quarter:number):Move|null{
  const symbol=layer===0?SLICES.find(s=>SLICE_INFO[s].axis===axis):FACES.find(f=>FACE_INFO[f].axis===axis&&FACE_INFO[f].layer===layer);
  if(!symbol)return null;
  if(Math.abs(quarter)===2)return (symbol+'2') as Move;
  return (symbol+(quarter===moveInfo(symbol).quarter?'':"'")) as Move;
}
