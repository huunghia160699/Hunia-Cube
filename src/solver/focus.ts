import {centerColors,FACE_INFO,FACES,type Cube,type Face,type Vec} from '../cube/engine';
import {F2L_SLOTS} from './f2l';
import type {Stage} from './full';

export interface FocusTarget {ids:string[];slotPositions:Vec[]}
const normal=(face:Face):Vec=>{const {axis,layer}=FACE_INFO[face];const n:Vec=[0,0,0];n[axis]=layer;return n};
const same=(a:Vec,b:Vec)=>a.every((v,i)=>v===b[i]);
const sum=(...vs:Vec[])=>vs.reduce<Vec>((a,b)=>a.map((x,i)=>x+b[i]) as Vec,[0,0,0]);
export function focusTargets(cube:Cube,stage:Stage,slot?:number):FocusTarget {
  const centers=centerColors(cube);
  const world=Object.fromEntries(FACES.map(f=>[centers[f],f])) as Record<Face,Face>;
  const wrong=(c:Cube[number])=>c.stickers.some(s=>!same(s.normal,normal(world[s.color])));
  if(stage==='f2l'&&slot!==undefined){
    const pair=F2L_SLOTS[slot];
    if(!pair)return {ids:[],slotPositions:[]};
    const ids=cube.filter(c=>pair.every(f=>c.stickers.some(s=>s.color===f))&&(c.stickers.length===2||(c.stickers.length===3&&c.stickers.some(s=>s.color==='U')))).map(c=>c.id);
    const edge=sum(...pair.map(f=>normal(world[f])));
    return {ids,slotPositions:[edge,sum(edge,normal(world.U))]};
  }
  if(stage==='cross')return {ids:cube.filter(c=>c.stickers.length===2&&c.stickers.some(s=>s.color==='U')&&wrong(c)).map(c=>c.id),slotPositions:[]};
  if(stage==='oll')return {ids:cube.filter(c=>c.stickers.some(s=>s.color==='D'&&!same(s.normal,normal(world.D)))).map(c=>c.id),slotPositions:[]};
  if(stage==='pll')return {ids:cube.filter(c=>c.stickers.some(s=>s.color==='D')&&wrong(c)).map(c=>c.id),slotPositions:[]};
  return {ids:[],slotPositions:[]};
}
