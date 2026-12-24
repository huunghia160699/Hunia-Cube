import {applyMoves,isSolved,type Cube,type Face,type Move} from '../cube/engine';
import {solveCrossPreview} from './cross';
import {solveF2LPreview} from './f2l';
import {solveOLLPreview} from './oll';
import {solvePLLPreview} from './pll';
export type Stage='cross'|'f2l'|'oll'|'pll';
export interface FullStage {stage:Stage;moves:Move[];pairs?:{slot:number;end:number}[]}
export function solveAllPreview(cube:Cube,front:Face='B'):FullStage[]{
  const steps:FullStage[]=[];
  const add=(stage:Stage,moves:Move[])=>{steps.push({stage,moves});cube=applyMoves(cube,moves)};
  add('cross',solveCrossPreview(cube));
  const f2l=solveF2LPreview(cube);
  add('f2l',f2l.flatMap(s=>s.moves));let end=0;steps[1].pairs=f2l.map(s=>({slot:s.slot,end:end+=s.moves.length}));
  add('oll',solveOLLPreview(cube,front).moves);
  add('pll',solvePLLPreview(cube,front).moves);
  if(!isSolved(cube))throw new Error('CFOP chưa hoàn thành.');
  return steps;
}
