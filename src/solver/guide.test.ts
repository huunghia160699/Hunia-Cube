import { describe, expect, it } from 'vitest';
import { applyMoves, solvedCube, turn, type Move } from '../cube/engine';
import { DEFAULT_ORIENTATION, toViewMove, toWorldMove } from '../cube/orientation';
import { crossEdges, solveCrossPreview } from './cross';
import { advanceGuide, nextGuideMove, previousGuideMove, type CrossPlayback } from './guide';

describe('Cross guided playback',()=>{
  it('offers only the next move and the inverse of the last completed move',()=>{
    let plan:CrossPlayback={moves:['R',"F'",'U2'],completed:0,guided:true};
    expect(previousGuideMove(plan)).toBeUndefined();
    expect(nextGuideMove(plan)).toBe('R');
    plan=advanceGuide(plan,1);
    expect(previousGuideMove(plan)).toBe("R'");
    expect(nextGuideMove(plan)).toBe("F'");
    plan=advanceGuide(plan,-1);
    expect(nextGuideMove(plan)).toBe('R');
    expect(advanceGuide(plan,-1).completed).toBe(0);
    expect(nextGuideMove({...plan,guided:false})).toBeUndefined();
  });
  it('solves actual mixed-slice state with reversible guided steps',()=>{
    const initial=applyMoves(solvedCube(),['M','R','E2','U','S','F2','D']);
    let cube=initial;
    let plan:CrossPlayback={moves:solveCrossPreview(cube),completed:0,guided:true};
    const first=nextGuideMove(plan)!;
    expect(first).toBeDefined();
    cube=turn(cube,first);
    plan=advanceGuide(plan,1);
    cube=turn(cube,previousGuideMove(plan)!);
    plan=advanceGuide(plan,-1);
    expect(cube).toEqual(initial);
    let m:Move|undefined;
    while((m=nextGuideMove(plan))){
      expect(toWorldMove(toViewMove(m,DEFAULT_ORIENTATION),DEFAULT_ORIENTATION)).toBe(m);
      cube=turn(cube,m);
      plan=advanceGuide(plan,1);
    }
    expect(crossEdges(cube).every(e=>e.solved)).toBe(true);
    expect(advanceGuide(plan,1).completed).toBe(plan.moves.length);
  });
});
