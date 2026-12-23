import { axisMove, FACE_INFO, FACES, isSlice, moveInfo, SLICE_INFO, type Face, type Move, type MoveSymbol, type Vec } from './engine';

/** Maps the six view-relative faces to the canonical (fixed-color) cube faces. */
export type ViewOrientation = Readonly<Record<Face, Face>>;
const dot = (a: Vec, b: Vec) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0],
];
const opposite: Record<Face,Face> = {R:'L',L:'R',U:'D',D:'U',F:'B',B:'F'};
const vector = (face:Face): Vec => {
  const v:Vec=[0,0,0]; const {axis,layer}=FACE_INFO[face]; v[axis]=layer; return v;
};
const vectors=Object.fromEntries(FACES.map(f=>[f,vector(f)])) as Record<Face,Vec>;
const faceOf=(v:Vec):Face=>FACES.find(f=>dot(vectors[f],v)===1)!;

/** 24 proper cube orientations: choose a front, then any orthogonal up. */
export const VIEW_ORIENTATIONS: readonly ViewOrientation[] = FACES.flatMap(front =>
  FACES.filter(up=>dot(vectors[front],vectors[up])===0).map(up=>{
    // Camera coordinates are right-handed: right = up × toward the viewer.
    const right=faceOf(cross(vectors[up],vectors[front]));
    return Object.freeze({R:right,L:opposite[right],U:up,D:opposite[up],F:front,B:opposite[front]});
  })
);
export const DEFAULT_ORIENTATION = VIEW_ORIENTATIONS.find(o=>o.F==='F'&&o.U==='U')!;

/**
 * Pick the closest proper signed-axis basis to the camera's three world-space axes.
 * A small hysteresis margin prevents flickering at the boundary between two faces.
 * The front vector points toward the viewer (camera local +Z), not into the scene.
 */
export function closestOrientation(right:Vec, up:Vec, front:Vec, previous:ViewOrientation=DEFAULT_ORIENTATION):ViewOrientation {
  const score=(o:ViewOrientation)=>dot(right,vectors[o.R])+dot(up,vectors[o.U])+dot(front,vectors[o.F]);
  let best=previous, bestScore=score(previous);
  for(const o of VIEW_ORIENTATIONS){
    const s=score(o);
    if(s>bestScore){best=o;bestScore=s}
  }
  return bestScore-score(previous)>0.08?best:previous;
}

/** Map a view-relative move, including the direction convention of middle slices. */
export function toWorldMove(move:Move, orientation:ViewOrientation):Move {
  const symbol=move[0] as MoveSymbol;
  if(!isSlice(symbol))return (orientation[symbol]+move.slice(1)) as Move;
  // M follows L, E follows D, S follows F. Rotate this reference face into world space.
  const reference=orientation[SLICE_INFO[symbol].reference];
  const info=FACE_INFO[reference];
  const {quarter}=moveInfo((reference+move.slice(1)) as Move);
  return axisMove(info.axis,0,quarter)!;
}
export function toViewMove(move:Move, orientation:ViewOrientation):Move {
  const inverted=Object.fromEntries(FACES.map(f=>[orientation[f],f])) as ViewOrientation;
  return toWorldMove(move,inverted);
}
