import { describe, expect, it } from 'vitest';
import { applyMoves, centerColors, solvedCube, turn, type Move } from '../cube/engine';
import { crossEdges, solveCrossPreview } from './cross';
import { f2lSlots, solveF2LPreview } from './f2l';
describe('CFOP F2L',()=>{
  it('returns no moves for solved F2L and refuses missing cross',()=>{
    expect(solveF2LPreview(solvedCube())).toEqual([]);
    expect(()=>solveF2LPreview(turn(solvedCube(),'R'))).toThrow();
  });
  it('solves 200 random cubes pair by pair, preserving cross and completed slots',()=>{
    let seed=123456789,cube=solvedCube();
    for(let t=0;t<200;t++){
      for(let i=0;i<25;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        cube=turn(cube,('RLUDFBMES'[(seed>>>16)%9]+['',"'",'2'][(seed>>>8)%3]) as Move);
      }
      cube=applyMoves(cube,solveCrossPreview(cube));
      const center=centerColors(cube),steps=solveF2LPreview(cube);
      expect(steps.length).toBeLessThanOrEqual(4);
      for(const step of steps){
        const before=f2lSlots(cube);
        cube=applyMoves(cube,step.moves);
        expect(crossEdges(cube).every(e=>e.solved)).toBe(true);
        const after=f2lSlots(cube);
        expect(after[step.slot].solved).toBe(true);
        expect(before.every((s,i)=>!s.solved||after[i].solved)).toBe(true);
      }
      expect(f2lSlots(cube).every(s=>s.solved)).toBe(true);
      expect(centerColors(cube)).toEqual(center);
    }
  },60000);
});
