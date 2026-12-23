import { describe,expect,it } from 'vitest';
import { applyMoves,centerColors,inverse,solvedCube,turn,type Move } from '../cube/engine';
import { crossEdges,solveCrossPreview } from './cross';
import { f2lSlots,solveF2LPreview } from './f2l';
import { OLL_CASES,ollPattern,solveOLLPreview } from './oll';
describe('Full OLL',()=>{
  it('covers all 57 cases and 215 non-solved orientations with four AUFs',()=>{
    const patterns=new Set<string>();
    for(const c of OLL_CASES){
      const start=applyMoves(solvedCube(),c.moves.slice().reverse().map(inverse));
      expect(ollPattern(start)).toBe(c.pattern);
      for(const auf of [[],['D'],["D'"],['D2']] as Move[][]){
        const cube=applyMoves(start,auf);
        patterns.add(ollPattern(cube));
        const result=solveOLLPreview(cube);
        expect(result.caseId).toBe(c.caseId);
        const next=applyMoves(cube,result.moves);
        expect(ollPattern(next)).toBe('DDDDDDDDD');
        expect(f2lSlots(next).every(s=>s.solved)).toBe(true);
        expect(crossEdges(next).every(s=>s.solved)).toBe(true);
        expect(centerColors(next)).toEqual(centerColors(cube));
      }
    }
    expect(OLL_CASES.length).toBe(57);
    expect(patterns.size).toBe(215);
  });
  it('handles rotated centers and arbitrary scrambles after F2L',()=>{
    let seed=72413;
    for(let t=0;t<100;t++){
      let cube=solvedCube();
      for(let i=0;i<25;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        cube=turn(cube,('RLUDFBMES'[(seed>>>16)%9]+['', "'", '2'][(seed>>>8)%3]) as Move);
      }
      cube=applyMoves(cube,solveCrossPreview(cube));
      cube=applyMoves(cube,solveF2LPreview(cube).flatMap(s=>s.moves));
      const next=applyMoves(cube,solveOLLPreview(cube).moves);
      expect(ollPattern(next)).toBe('DDDDDDDDD');
      expect(f2lSlots(next).every(s=>s.solved)).toBe(true);
      expect(crossEdges(next).every(e=>e.solved)).toBe(true);
      expect(centerColors(next)).toEqual(centerColors(cube));
    }
  },60000);
  it('skips solved orientation and rejects incomplete F2L',()=>{
    expect(solveOLLPreview(solvedCube()).moves).toEqual([]);
    expect(()=>solveOLLPreview(turn(solvedCube(),'R'))).toThrow();
  });
});
