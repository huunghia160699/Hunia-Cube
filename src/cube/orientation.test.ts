import { describe, expect, it } from 'vitest';
import { applyMoves, FACE_INFO, FACES, MOVE_SYMBOLS, inverse, solvedCube, type Face, type Vec, type Move } from './engine';
import { closestOrientation, DEFAULT_ORIENTATION, toViewMove, toWorldMove, VIEW_ORIENTATIONS } from './orientation';

const v=(f:Face):Vec=>{
  const x:Vec=[0,0,0];const {axis,layer}=FACE_INFO[f];x[axis]=layer;return x;
};
describe('camera-relative cube notation',()=>{
  it('enumerates exactly 24 unique, valid orientations',()=>{
    expect(VIEW_ORIENTATIONS).toHaveLength(24);
    expect(new Set(VIEW_ORIENTATIONS.map(o=>FACES.map(f=>o[f]).join(''))).size).toBe(24);
    for(const o of VIEW_ORIENTATIONS){
      expect(new Set(Object.values(o)).size).toBe(6);
      expect(closestOrientation(v(o.R),v(o.U),v(o.F))).toEqual(o);
    }
  });
  it('keeps the default isometric view in the standard orientation',()=>{
    const y=.63,p=.48;
    expect(closestOrientation([Math.cos(y),0,-Math.sin(y)],[-Math.sin(y)*Math.sin(p),Math.cos(p),-Math.cos(y)*Math.sin(p)],[Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)])).toBe(DEFAULT_ORIENTATION);
  });
  it('maps the right face when the red face is brought to the front',()=>{
    const o=closestOrientation(v('B'),v('U'),v('R'));
    expect(o).toEqual({R:'B',L:'F',U:'U',D:'D',F:'R',B:'L'});
    expect(toWorldMove('R',o)).toBe('B');
    expect(toWorldMove("R'",o)).toBe("B'");
    expect(toWorldMove('R2',o)).toBe('B2');
  });
  it('maps slice axes and their signs under a rotated view',()=>{
    const o=closestOrientation(v('B'),v('U'),v('R'));
    expect(toWorldMove('M',o)).toBe('S');
    expect(toWorldMove('E',o)).toBe('E');
    expect(toWorldMove('S',o)).toBe("M'");
    expect(toViewMove('S',o)).toBe('M');
  });
  it('changes the top and front after pitching the cube',()=>{
    const o=closestOrientation(v('R'),v('B'),v('U'));
    expect(toWorldMove('U',o)).toBe('B');
    expect(toWorldMove('F',o)).toBe('U');
  });
  it('handles a complete 180° roll and flips right and up',()=>{
    const o=closestOrientation(v('L'),v('D'),v('F'));
    expect(toWorldMove('R',o)).toBe('L');
    expect(toWorldMove('U',o)).toBe('D');
  });
  it('does not flicker at an orientation boundary',()=>{
    const basis=(yaw:number):[Vec,Vec,Vec]=>[[Math.cos(yaw),0,-Math.sin(yaw)],[0,1,0],[Math.sin(yaw),0,Math.cos(yaw)]];
    expect(closestOrientation(...basis(Math.PI/4+.005),DEFAULT_ORIENTATION)).toBe(DEFAULT_ORIENTATION);
    const rotated=closestOrientation(...basis(Math.PI/4+.15),DEFAULT_ORIENTATION);
    expect(rotated.F).toBe('R');
    expect(closestOrientation(...basis(Math.PI/4-.005),rotated)).toBe(rotated);
    expect(closestOrientation(...basis(Math.PI/4-.15),rotated)).toBe(DEFAULT_ORIENTATION);
  });
  it('converts all moves losslessly and retains physical undo regardless of the view',()=>{
    const cube=solvedCube();
    for(const o of VIEW_ORIENTATIONS){
      for(const face of MOVE_SYMBOLS)for(const suffix of ['',"'","2"]){
        const m=(face+suffix) as Move,world=toWorldMove(m,o);
        expect(toViewMove(world,o)).toBe(m);
      }
      const world=(['R','U',"R'","F2"] as Move[]).map(m=>toWorldMove(m,o));
      const moved=applyMoves(cube,world);
      expect(applyMoves(moved,[...world].reverse().map(inverse))).toEqual(cube);
    }
  });
});
