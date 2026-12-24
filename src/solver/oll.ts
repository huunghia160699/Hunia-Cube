import { FACES, turn, type Cube, type Face, type Move } from '../cube/engine';
import { normals,dot,worldFaces,lastLayerWorld,f2lReady,setups,mapMoves,parseTable,bestOptions,rank,type AlgorithmOption,type LastLayerSolution } from './lastLayer';
import variants from './oll_variants.tsv?raw';
import table from './oll_cases.tsv?raw';

export type OLLSolution=LastLayerSolution<number>;
export const OLL_VARIANTS=parseTable(variants);
export const OLL_CASES=table.trim().split('\n').map(line=>{
  const [id,pattern,formula]=line.split('|');
  return {caseId:Number(id),pattern,moves:formula.split(' ') as Move[]};
});
export function ollPattern(cube:Cube,world=worldFaces(cube)):string {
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
export function solveOLLPreview(cube:Cube,front:Face='B'):OLLSolution {
  if(!f2lReady(cube))throw new Error('Hãy hoàn thành Cross và F2L trước.');
  const world=lastLayerWorld(cube,front),pattern=ollPattern(cube,world);
  if(pattern==='DDDDDDDDD')return {caseId:0,pattern,moves:[],options:[]};
  const ready=setups(world.D).map(setup=>({setup,pattern:ollPattern(setup.length?turn(cube,setup[0]):cube,world)}));
  let caseId=0;const results:AlgorithmOption[]=[];
  for(const t of OLL_VARIANTS){
    let best:AlgorithmOption|undefined;
    for(const s of ready){
      if(s.pattern!==t.pattern)continue;
      const option={id:t.id,notation:t.notation,setup:s.setup,auf:[],moves:[...s.setup,...mapMoves(t.moves,world)]};
      if(!best||rank(world)(option,best)<0)best=option;
    }
    if(best){caseId=Number(t.caseId);results.push(best)}
  }
  const options=bestOptions(results,world);
  if(!options.length)throw new Error('Không nhận diện được trường hợp OLL hợp lệ.');
  return {caseId,pattern,moves:options[0].moves,options};
}
