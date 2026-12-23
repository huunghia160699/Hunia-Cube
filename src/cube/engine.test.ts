import { describe, expect, it } from 'vitest';
import { applyMoves, centerColors, correctStickers, MOVE_SYMBOLS, inverse, isSolved, parseMoves, scramble, solvedCube, turn, type Move } from './engine';
describe('cube engine',()=>{
  it('constructs 26 cubies and 54 stickers',()=>{
    const cube=solvedCube(); expect(cube).toHaveLength(26);
    expect(cube.flatMap(c=>c.stickers)).toHaveLength(54); expect(correctStickers(cube)).toBe(54);
  });
  it.each(MOVE_SYMBOLS)('turn %s has order 4 and inverse',face=>{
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
  it('moves the center slices with M like L, E like D, S like F',()=>{
    const cube=solvedCube();
    expect(turn(cube,'M').find(c=>c.id==='0,1,1')?.pos).toEqual([0,-1,1]);
    expect(turn(cube,'E').find(c=>c.id==='1,0,1')?.pos).toEqual([1,0,-1]);
    expect(turn(cube,'S').find(c=>c.id==='1,1,0')?.pos).toEqual([1,-1,0]);
    expect(centerColors(turn(cube,'M')).F).toBe('U');
    const rotated=applyMoves(cube,["R","M'","L'"]);
    expect(isSolved(rotated)).toBe(true);
    expect(correctStickers(rotated)).toBe(54);
  });
  it('validates and parses formulas',()=>{
    expect(parseMoves("M E' S2")).toEqual(['M',"E'",'S2']);
    expect(parseMoves("R U R′ U' F2")).toEqual(['R','U',"R'","U'",'F2']);
    expect(()=>parseMoves('R3 X')).toThrow(); expect(()=>parseMoves('')).toThrow();
  });
});
