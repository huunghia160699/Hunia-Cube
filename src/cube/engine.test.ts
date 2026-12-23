import { describe, expect, it } from 'vitest';
import { applyMoves, correctStickers, FACES, inverse, isSolved, parseMoves, scramble, solvedCube, turn, type Move } from './engine';
describe('cube engine',()=>{
  it('constructs 26 cubies and 54 stickers',()=>{
    const cube=solvedCube(); expect(cube).toHaveLength(26);
    expect(cube.flatMap(c=>c.stickers)).toHaveLength(54); expect(correctStickers(cube)).toBe(54);
  });
  it.each(FACES)('turn %s has order 4 and inverse',face=>{
    const cube=solvedCube(); expect(isSolved(turn(cube,face))).toBe(false);
    expect(applyMoves(cube,[face,face,face,face])).toEqual(cube);
    expect(applyMoves(cube,[face,inverse(face)])).toEqual(cube);
    expect(turn(cube,(face+'2') as Move)).toEqual(applyMoves(cube,[face,face]));
  });
  it('scrambles and precisely reverses 100 sequences',()=>{
    for(let i=0;i<100;i++){
      const moves=scramble(25); const start=solvedCube(); const mixed=applyMoves(start,moves);
      expect(new Set(mixed.map(c=>c.pos.join(','))).size).toBe(26);
      expect(mixed.flatMap(c=>c.stickers)).toHaveLength(54);
      expect(applyMoves(mixed,[...moves].reverse().map(inverse))).toEqual(start);
    }
  });
  it('respects standard clockwise R and U notation',()=>{
    const r=turn(solvedCube(),'R').find(c=>c.id==='1,1,1');
    expect(r?.pos).toEqual([1,1,-1]);
    const u=turn(solvedCube(),'U').find(c=>c.id==='1,1,1');
    expect(u?.pos).toEqual([-1,1,1]);
  });
  it('validates and parses formulas',()=>{
    expect(parseMoves("R U R′ U' F2")).toEqual(['R','U',"R'","U'",'F2']);
    expect(()=>parseMoves('R3 X')).toThrow(); expect(()=>parseMoves('')).toThrow();
  });
});
