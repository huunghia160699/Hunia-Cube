import { FACE_INFO,FACES,centerColors,applyMoves,turn,isSolved,rotateVec,type Cube,type Face,type Move,type Vec } from '../cube/engine';
import { crossEdges } from './cross';
import { f2lSlots } from './f2l';
export interface AlgorithmOption {id:string;notation:string;moves:Move[];setup:Move[];auf:Move[]}
export interface LastLayerSolution<T extends string|number> {caseId:T;pattern:string;moves:Move[];options:AlgorithmOption[]}
export const normals=Object.fromEntries(FACES.map(f=>{const n:Vec=[0,0,0];n[FACE_INFO[f].axis]=FACE_INFO[f].layer;return [f,n]})) as Record<Face,Vec>;
export const dot=(a:Vec,b:Vec)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
export const worldFaces=(cube:Cube)=>{const centers=centerColors(cube);return Object.fromEntries(FACES.map(f=>[centers[f],f])) as Record<Face,Face>};
export const f2lReady=(cube:Cube)=>crossEdges(cube).every(e=>e.solved)&&f2lSlots(cube).every(s=>s.solved);
export const setups=(face:Face):Move[][]=>[[],[face],[(face+"'") as Move],[(face+"2") as Move]];
export const mapMoves=(formula:Move[],world:Record<Face,Face>)=>formula.map(m=>(world[m[0] as Face]+m.slice(1)) as Move);
export function parseTable(table:string){return table.trim().split('\n').map((line,i)=>{const [caseId,pattern,formula,notation='']=line.split('|');return {id:String(i),caseId,pattern,moves:formula.split(' ') as Move[],notation}})}
export const rank=(a:AlgorithmOption,b:AlgorithmOption)=>a.moves.length-b.moves.length||Number(a.id)-Number(b.id);
export const bestOptions=(options:AlgorithmOption[])=>options.sort(rank).filter((o,i,a)=>a.findIndex(p=>p.moves.join(' ')===o.moves.join(' '))===i);
export function pllPattern(cube:Cube):string {
  const world=worldFaces(cube);
  let result='';
  for(const side of 'FRBL' as Iterable<Face>){
    const n=normals[world[side]], tangent=rotateVec(normals[side],1,1);
    const t=FACES.find(f=>dot(tangent,normals[f])===1)!;
    for(const j of [-1,0,1]){
      const p=cube.find(c=>dot(c.pos,normals[world.D])===1&&dot(c.pos,n)===1&&dot(c.pos,normals[world[t]])===j);
      result+=p?.stickers.find(s=>dot(s.normal,n)===1)?.color??'-';
    }
  }
  return result;
}
export function relativePattern(p:string){
  const sides='FRBL',offset=sides.indexOf(p[0]);
  return [...p].map(c=>sides[(sides.indexOf(c)-offset+4)%4]).join('');
}
export function pllCandidates(cube:Cube,table:ReturnType<typeof parseTable>):LastLayerSolution<string>{
  const world=worldFaces(cube),pattern=pllPattern(cube),turns=setups(world.D);
  for(const auf of turns)if(isSolved(applyMoves(cube,auf)))return {caseId:auf.length?'AUF':'',pattern,moves:auf,options:auf.length?[{id:'auf',notation:'',moves:auf,setup:[],auf}]:[]};
  let caseId='';const results:AlgorithmOption[]=[];
  const ready=turns.map(setup=>{const c=setup.length?turn(cube,setup[0]):cube;return {setup,cube:c,pattern:relativePattern(pllPattern(c))}});
  for(const t of table){
    let best:AlgorithmOption|undefined;
    for(const s of ready){
      if(s.pattern!==relativePattern(t.pattern))continue;
      const body=mapMoves(t.moves,world),next=applyMoves(s.cube,body);
      const auf=turns.find(a=>isSolved(applyMoves(next,a)));
      if(!auf)continue;
      const opt={id:t.id,notation:t.notation,setup:s.setup,auf,moves:[...s.setup,...body,...auf]};
      if(!best||rank(opt,best)<0)best=opt;
    }
    if(best){caseId=t.caseId;results.push(best)}
  }
  const options=bestOptions(results);
  if(!options.length)throw new Error('Không nhận diện được PLL hợp lệ.');
  return {caseId,pattern,moves:options[0].moves,options};
}
