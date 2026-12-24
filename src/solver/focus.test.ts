import {describe,it,expect} from 'vitest';
import {applyMoves,centerColors,solvedCube,turn,FACE_INFO,type Face,type Move} from '../cube/engine';
import {focusTargets} from './focus';
import {solveAllPreview} from './full';
import {F2L_SLOTS,f2lSlots} from './f2l';
import {VIEW_ORIENTATIONS,toViewMove,toWorldMove} from '../cube/orientation';
import {OLL_VARIANTS,solveOLLPreview} from './oll';
import {inverse} from '../cube/engine';
describe('smart focus',()=>{
  it('selects exactly the corner and edge by identity, not position',()=>{
    let cube=applyMoves(solvedCube(),['R','U','F','M','E','S']);
    for(let slot=0;slot<4;slot++){
      const target=focusTargets(cube,'f2l',slot);
      expect(target.ids.length).toBe(2);
      const colors=F2L_SLOTS[slot];
      expect(cube.filter(c=>target.ids.includes(c.id)).every(c=>colors.every(f=>c.stickers.some(s=>s.color===f)))).toBe(true);
      const turned=turn(cube,'R');
      expect(focusTargets(turned,'f2l',slot)).toEqual(target);
      const centers=centerColors(cube);
      for(const p of target.slotPositions)for(const c of colors){
        const f=(Object.keys(centers) as Face[]).find(f=>centers[f]===c)!;
        expect(p[FACE_INFO[f].axis]).toBe(FACE_INFO[f].layer);
      }
      cube=turned;
    }
  });
  it('only focuses wrong pieces on Cross, OLL and PLL; solved cube stays bright',()=>{
    for(const stage of ['cross','oll','pll'] as const)expect(focusTargets(solvedCube(),stage).ids).toEqual([]);
    expect(focusTargets(turn(solvedCube(),'R'),'cross').ids.length).toBe(1);
    const v=OLL_VARIANTS.find(v=>v.caseId==='19')!;
    const cube=applyMoves(solvedCube(),v.moves.slice().reverse().map(inverse));
    expect(focusTargets(cube,'oll').ids.length).toBeGreaterThan(0);
    expect(focusTargets(turn(solvedCube(),'D'),'pll').ids.length).toBe(8);
  });
  it('tracks solve-all pair boundaries and completed slots',()=>{
    let cube=applyMoves(solvedCube(),['R','F','M','U2','S','L','B']);
    const stages=solveAllPreview(cube);
    cube=applyMoves(cube,stages[0].moves);
    let start=0;
    for(const p of stages[1].pairs??[]){
      expect(focusTargets(cube,'f2l',p.slot).ids.length).toBe(2);
      cube=applyMoves(cube,stages[1].moves.slice(start,p.end));
      expect(f2lSlots(cube)[p.slot].solved).toBe(true);start=p.end;
    }
    expect(start).toBe(stages[1].moves.length);
  });
  it('maps AUF to the actual yellow center in all 24 camera orientations',()=>{
    const v=OLL_VARIANTS.find(v=>v.caseId==='19')!;
    const cube=applyMoves(solvedCube(),[...v.moves].reverse().map(inverse));
    const option=(['D','D2',"D'"] as Move[]).flatMap(m=>solveOLLPreview(turn(cube,m)).options).find(o=>o.setup.length);
    expect(option).toBeDefined();
    const setup=option!.setup[0],labels=new Set<string>();
    for(const o of VIEW_ORIENTATIONS){
      const label=toViewMove(setup,o);
      labels.add(label[0]);
      expect(toWorldMove(label,o)).toBe(setup);
      expect(centerColors(cube)[o[label[0] as Face]]).toBe('D');
    }
    expect(labels.size).toBe(6);
    const half='D2' as Move;
    for(const o of VIEW_ORIENTATIONS.filter(o=>o.U==='D'))expect(toViewMove(half,o)).toBe('U2');
  });
});
