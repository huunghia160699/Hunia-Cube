import { FACES, FACE_INFO, centerColors, turn, type Cube, type Face, type Move, type Vec } from '../cube/engine';
import { crossEdges } from './cross';
import { f2lSlots } from './f2l';
import table from './oll_cases.tsv?raw';

export interface OLLSolution { caseId:number; pattern:string; moves:Move[] }
export const OLL_CASES=table.trim().split('\n').map(line=>{
  const [id,pattern,formula]=line.split('|');
  return {caseId:Number(id),pattern,moves:formula.split(' ') as Move[]};
});
const normals=Object.fromEntries(FACES.map(f=>{
  const n:Vec=[0,0,0];n[FACE_INFO[f].axis]=FACE_INFO[f].layer;return [f,n];
})) as Record<Face,Vec>;
const dot=(a:Vec,b:Vec)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const worldFaces=(cube:Cube)=>{
  const centers=centerColors(cube);
  return Object.fromEntries(FACES.map(f=>[centers[f],f])) as Record<Face,Face>;
};
export function ollPattern(cube:Cube):string {
  const world=worldFaces(cube);
  const pattern=Array<string>(9).fill('-');
  for(const c of cube){
    const s=c.stickers.find(s=>s.color==='D');if(!s)continue;
    if(dot(c.pos,normals[world.D])!==1)continue;
    const x=dot(c.pos,normals[world.R]),z=dot(c.pos,normals[world.F]);
    const face=FACES.find(f=>dot(s.normal,normals[world[f]])===1);
    if(face)pattern[(1-z)*3+x+1]=face;
  }
  return pattern.join('');
}
export const ollCount=(cube:Cube)=>[...ollPattern(cube)].filter(c=>c==='D').length;
export function solveOLLPreview(cube:Cube):OLLSolution {
  if(!crossEdges(cube).every(e=>e.solved)||!f2lSlots(cube).every(s=>s.solved))throw new Error('Hãy hoàn thành Cross và F2L trước.');
  const world=worldFaces(cube),pattern=ollPattern(cube);
  if(pattern==='DDDDDDDDD')return {caseId:0,pattern,moves:[]};
  for(const suffix of [null, '', "'", '2']){
    const setup=suffix===null?[]:[(world.D+suffix) as Move];
    const p=ollPattern(setup.length?turn(cube,setup[0]):cube);
    const c=OLL_CASES.find(c=>c.pattern===p);
    if(c)return {caseId:c.caseId,pattern,moves:[...setup,...c.moves.map(m=>(world[m[0] as Face]+m.slice(1)) as Move)]};
  }
  throw new Error('Không nhận diện được trường hợp OLL hợp lệ.');
}
