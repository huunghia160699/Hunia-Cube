import {describe,it,expect} from 'vitest';
import {applyMoves,inverse,isSolved,solvedCube,turn,centerColors,parseMoves,type Move} from '../cube/engine';
import {PLL_VARIANTS,pllPattern,solvePLLPreview} from './pll';
import {OLL_VARIANTS,ollPattern,solveOLLPreview} from './oll';
import {f2lReady,ergonomicCost,lastLayerWorld} from './lastLayer';
import {solveAllPreview} from './full';
import {toWorldMove,type ViewOrientation} from '../cube/orientation';
const reverse=(m:Move[])=>m.slice().reverse().map(inverse);
const auFs:Move[][]=[[],['D'],["D'"],['D2']];
describe('full PLL and alternatives',()=>{
  it('verifies every OLL variant, case number and all returned alternatives',()=>{
    const counts=new Map<number,number>();
    for(const v of OLL_VARIANTS){
      const cube=applyMoves(solvedCube(),reverse(v.moves));
      expect(ollPattern(cube)).toBe(v.pattern);
      expect(f2lReady(cube)).toBe(true);
      const result=solveOLLPreview(cube);
      expect(result.caseId).toBe(Number(v.caseId));
      expect(result.options.length).toBeGreaterThanOrEqual(2);
      counts.set(result.caseId,result.options.length);
      for(const opt of result.options){
        const next=applyMoves(cube,opt.moves);
        expect(ollPattern(next)).toBe('DDDDDDDDD');expect(f2lReady(next)).toBe(true);
      }
      expect(ergonomicCost(result.moves,lastLayerWorld(cube))).toBe(Math.min(...result.options.map(o=>ergonomicCost(o.moves,lastLayerWorld(cube)))));
    }
    expect(counts.size).toBe(57);
  },60000);
  it('covers 21 PLL cases and 288 permutations, verifying every variant and AUF',()=>{
    const seen=new Set<string>(),ids=new Set<string>();
    for(const v of PLL_VARIANTS){
      const c=applyMoves(solvedCube(),reverse(v.moves));
      expect(pllPattern(c)).toBe(v.pattern);
      expect(ollPattern(c)).toBe('DDDDDDDDD');expect(f2lReady(c)).toBe(true);
      for(const end of auFs)for(const start of auFs){
        const cube=applyMoves(applyMoves(applyMoves(solvedCube(),end),reverse(v.moves)),start);
        const p=pllPattern(cube);if(seen.has(p))continue;seen.add(p);
        const r=solvePLLPreview(cube);expect(r.caseId).toBe(v.caseId);ids.add(r.caseId);
        expect(r.options.length).toBeGreaterThanOrEqual(2);
        for(const o of r.options)expect(isSolved(applyMoves(cube,o.moves))).toBe(true);
        expect(ergonomicCost(r.moves,lastLayerWorld(cube))).toBe(Math.min(...r.options.map(o=>ergonomicCost(o.moves,lastLayerWorld(cube)))));
      }
    }
    for(const auf of auFs){const cube=applyMoves(solvedCube(),auf);seen.add(pllPattern(cube));expect(isSolved(applyMoves(cube,solvePLLPreview(cube).moves))).toBe(true)}
    expect(ids.size).toBe(21);expect(seen.size).toBe(288);
  },60000);
  it('solves complete CFOP for 100 random states including slices, preserving centers',()=>{
    let seed=19283;
    for(let t=0;t<100;t++){
      let cube=solvedCube();
      for(let i=0;i<25;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;cube=turn(cube,('RLUDFBMES'[(seed>>>16)%9]+['',"'",'2'][(seed>>>8)%3]) as Move)}
      const steps=solveAllPreview(cube);expect(steps.map(s=>s.stage)).toEqual(['cross','f2l','oll','pll']);
      const next=applyMoves(cube,steps.flatMap(s=>s.moves));expect(isSolved(next)).toBe(true);expect(centerColors(next)).toEqual(centerColors(cube));
    }
  },60000);
  it('checks standard notation references and advanced moves against the executable table',()=>{
    const standard:ViewOrientation={R:'R',L:'L',U:'D',D:'U',F:'B',B:'F'};
    for(const v of [...OLL_VARIANTS,...PLL_VARIANTS]){
      if(!v.notation)continue;
      const cube=applyMoves(solvedCube(),reverse(v.moves));
      const next=applyMoves(cube,parseMoves(v.notation).map(m=>toWorldMove(m,standard)));
      expect(f2lReady(next),v.notation).toBe(true);
      expect(ollPattern(next),v.notation).toBe('DDDDDDDDD');
      if(PLL_VARIANTS.includes(v))expect(isSolved(next),v.notation).toBe(true);
    }
  });
  it('replans last layer for all four grips, preserving exact AUF and solving every alternative',()=>{
    for(const front of ['B','R','F','L'] as const){
      for(const v of OLL_VARIANTS){
        const cube=applyMoves(solvedCube(),reverse(v.moves));
        const r=solveOLLPreview(cube,front),world=lastLayerWorld(cube,front);
        expect(r.caseId).toBe(Number(v.caseId));
        expect(r.options.every(o=>o.setup.every(m=>m[0]===world.D))).toBe(true);
        for(const o of r.options){const next=applyMoves(cube,o.moves);expect(ollPattern(next)).toBe('DDDDDDDDD');expect(f2lReady(next)).toBe(true)}
      }
      for(const v of PLL_VARIANTS){
        const cube=applyMoves(solvedCube(),reverse(v.moves));
        const r=solvePLLPreview(cube,front),world=lastLayerWorld(cube,front);
        expect(r.caseId).toBe(v.caseId);
        expect(r.options.every(o=>[...o.setup,...o.auf].every(m=>m[0]===world.D))).toBe(true);
        for(const o of r.options)expect(isSolved(applyMoves(cube,o.moves))).toBe(true);
      }
    }
  },60000);
  it('accepts advanced notation as exact layer sequences',()=>{
    expect(parseMoves("Rw U2 r' x y' z2")).toEqual(['R',"M'",'U2',"R'",'M','R',"M'","L'","U'",'E','D','F2','S2','B2']);
    for(const axis of ['x','y','z'])expect(isSolved(applyMoves(solvedCube(),parseMoves(axis)))).toBe(true);
    expect(()=>solvePLLPreview(turn(solvedCube(),'R'))).toThrow();
  });
});
