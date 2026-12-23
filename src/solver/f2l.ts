import { FACES, FACE_INFO, centerColors, moveInfo, rotateVec, type Cube, type Face, type Move, type Vec } from '../cube/engine';
import { crossEdges } from './cross';

export const F2L_SLOTS: [Face,Face][] = [['R','F'],['F','L'],['L','B'],['B','R']];
export interface F2LStep { slot:number; moves:Move[] }
type Pair = number[];
const NORMALS = FACES.map(f=>{const v:Vec=[0,0,0];v[FACE_INFO[f].axis]=FACE_INFO[f].layer;return v});
const faceAt = (n:Vec)=>FACES.findIndex((_,i)=>NORMALS[i].every((v,j)=>v===n[j]));
const goal = (slot:number):Pair => {
  const [a,b]=F2L_SLOTS[slot].map(f=>FACES.indexOf(f));
  return [FACES.indexOf('U'),a,b,a,b];
};
const code = (p:Pair)=>p.reduce((n,v)=>n*6+v,0);
const solved = (p:Pair,slot:number)=>code(p)===code(goal(slot));
function project(cube:Cube):Pair[]{
  const centers=centerColors(cube);
  const normal=(color:Face, target:Face[])=>{
    const c=cube.find(c=>c.stickers.length===target.length&&target.every(f=>c.stickers.some(s=>s.color===f)));
    const s=c?.stickers.find(s=>s.color===color);
    if(!s)throw new Error('Thiếu viên F2L.');
    const world=faceAt(s.normal);
    if(world<0)throw new Error('Hướng viên không hợp lệ.');
    return FACES.indexOf(centers[FACES[world]]);
  };
  return F2L_SLOTS.map(([a,b])=>[normal('U',['U',a,b]),normal(a,['U',a,b]),normal(b,['U',a,b]),normal(a,[a,b]),normal(b,[a,b])]);
}
export function f2lSlots(cube:Cube){
  const p=project(cube);
  return F2L_SLOTS.map((colors,slot)=>({colors,solved:solved(p[slot],slot)}));
}

function transform(p:Pair, moves:Move[]):Pair {
  let result=p;
  for(const m of moves){
    const {axis,layer,quarter}=moveInfo(m);
    const piece=(ns:number[])=>ns.reduce((sum,n)=>sum+NORMALS[n][axis],0)===layer
      ?ns.map(n=>faceAt(rotateVec(NORMALS[n],axis,quarter))):ns;
    result=[...piece(result.slice(0,3)),...piece(result.slice(3))];
  }
  return result;
}
// D is the free layer (white U in the canonical color frame). A trigger
// opens one slot, turns the free layer, and closes the slot again.
const macros: {moves:Move[];mask:number;cache:Map<number,Pair>}[]=[];
for(const d of ['D',"D'",'D2'] as Move[]){
  macros.push({moves:[d],mask:0,cache:new Map()});
  for(const s of ['R','L','F','B'] as Face[]){
    for(const suffix of ['',"'"]){
      const moves=[s+suffix,d,s+(suffix?'':"'")] as Move[];
      const mask=F2L_SLOTS.reduce((n,_,i)=>n|(!solved(transform(goal(i),moves),i)?1<<i:0),0);
      macros.push({moves,mask,cache:new Map()});
    }
  }
}
function pairPath(start:Pair,slot:number,locked:number):Move[]|null {
  const end=code(goal(slot)),initial=code(start);
  if(end===initial)return [];
  // 24 corner orientations × 24 edge orientations, shortest weighted
  // path in the selected cross-preserving trigger set.
  const seen=new Map<number,{cost:number;state:Pair;prior:number;macro:number}>();
  const queue:{key:number;cost:number}[]=[{key:initial,cost:0}];
  seen.set(initial,{cost:0,state:start,prior:-1,macro:-1});
  while(queue.length){
    queue.sort((a,b)=>b.cost-a.cost);
    const {key,cost}=queue.pop()!;
    const curr=seen.get(key)!;
    if(curr.cost!==cost)continue;
    if(key===end){
      const path:Move[][]=[];
      let k=key;
      while(k!==initial){const v=seen.get(k)!;path.push(macros[v.macro].moves);k=v.prior}
      return path.reverse().flat();
    }
    for(let i=0;i<macros.length;i++){
      const m=macros[i];if(m.mask&locked)continue;
      let p=m.cache.get(key);
      if(!p){p=transform(curr.state,m.moves);m.cache.set(key,p)}
      const k=code(p),c=cost+m.moves.length;
      if((seen.get(k)?.cost??Infinity)<=c)continue;
      seen.set(k,{state:p,cost:c,prior:key,macro:i});queue.push({key:k,cost:c});
    }
  }
  return null;
}
export function solveF2LPreview(cube:Cube):F2LStep[]{
  if(!crossEdges(cube).every(e=>e.solved))throw new Error('Hãy giải Cross trước.');
  const centers=centerColors(cube);
  const world=Object.fromEntries(FACES.map(f=>[centers[f],f])) as Record<Face,Face>;
  let pairs=project(cube);
  const steps:F2LStep[]=[];
  for(let round=0;round<4;round++){
    const locked=pairs.reduce((n,p,i)=>n|(solved(p,i)?1<<i:0),0);
    if(locked===15)return steps;
    let best:Move[]|null=null,slot=-1;
    for(let i=0;i<4;i++){
      if(locked&(1<<i))continue;
      const path=pairPath(pairs[i],i,locked);
      if(path&&(!best||path.length<best.length)){best=path;slot=i}
    }
    if(!best||slot<0)throw new Error('Không tìm được cặp F2L.');
    pairs=pairs.map(p=>transform(p,best!));
    if(!solved(pairs[slot],slot)||pairs.some((p,i)=>(locked&(1<<i))&&!solved(p,i)))throw new Error('Lỗi giữ cặp F2L.');
    steps.push({slot,moves:best.map(m=>(world[m[0] as Face]+m.slice(1)) as Move)});
  }
  if(!pairs.every(solved))throw new Error('Không hoàn thành F2L.');
  return steps;
}
