import {applyMoves,isSolved,type Cube,type Move} from '../cube/engine';
import {solveCrossPreview} from './cross';
import {solveF2LPreview} from './f2l';
import {solveOLLPreview} from './oll';
import {solvePLLPreview} from './pll';
export type Stage='cross'|'f2l'|'oll'|'pll';
export interface FullStage {stage:Stage;moves:Move[]}
export function solveAllPreview(cube:Cube):FullStage[]{
  const steps:FullStage[]=[];
  const add=(stage:Stage,moves:Move[])=>{steps.push({stage,moves});cube=applyMoves(cube,moves)};
  add('cross',solveCrossPreview(cube));
  add('f2l',solveF2LPreview(cube).flatMap(s=>s.moves));
  add('oll',solveOLLPreview(cube).moves);
  add('pll',solvePLLPreview(cube).moves);
  if(!isSolved(cube))throw new Error('CFOP chưa hoàn thành.');
  return steps;
}
