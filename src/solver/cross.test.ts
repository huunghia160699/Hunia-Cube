import { describe, expect, it } from 'vitest';
import { applyMoves, centerColors, solvedCube, turn, type Move } from '../cube/engine';
import { crossEdges, solveCrossPreview } from './cross';

describe('CFOP white cross', () => {
  it('recognizes solved cross, including when other pieces are unsolved', () => {
    const cube = applyMoves(solvedCube(), ['D','D','D']);
    expect(crossEdges(cube).every(e => e.solved)).toBe(true);
    expect(solveCrossPreview(cube)).toEqual([]);
  });
  it('solves a one-move scramble optimally', () => {
    expect(solveCrossPreview(turn(solvedCube(),'F'))).toEqual(["F'"]);
  });
  it('solves 400 arbitrary states including M/E/S and preserves the moved centers', () => {
    let seed = 123456789;
    let cube = solvedCube();
    const faces = ['R','L','U','D','F','B','M','E','S'];
    for (let t = 0; t < 400; t++) {
      for (let i = 0; i < 25; i++) {
        seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
        cube = turn(cube,(faces[(seed >>> 16) % 9] + ['', "'", '2'][(seed >>> 8) % 3]) as Move);
      }
      const centers = centerColors(cube);
      const solution = solveCrossPreview(cube);
      expect(solution.length).toBeLessThanOrEqual(8);
      cube = applyMoves(cube,solution);
      expect(crossEdges(cube).filter(e => e.solved)).toHaveLength(4);
      expect(centerColors(cube)).toEqual(centers);
      expect(solveCrossPreview(cube)).toEqual([]);
    }
  });
});
