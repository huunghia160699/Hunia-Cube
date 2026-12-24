import { inverse, type Move } from '../cube/engine';

import type { ViewOrientation } from '../cube/orientation';

export interface CrossPlayback {
  grip?:ViewOrientation;
  moves: Move[];
  completed: number;
  guided?: boolean;
  setupEnd?:number;
  aufStart?:number;
  stage?: 'cross'|'f2l'|'oll'|'pll'|'all';
  oll?: {caseId:number;pattern:string};
  pll?: {caseId:string;pattern:string};
  stages?: {stage:string;end:number}[];
  segments?: {slot:number;end:number}[];
}

/** A guided solution is a sequence of world moves, independent of camera orientation. */
export function nextGuideMove(plan: CrossPlayback | null): Move | undefined {
  return plan?.guided ? plan.moves[plan.completed] : undefined;
}
export function previousGuideMove(plan: CrossPlayback | null): Move | undefined {
  return plan?.guided && plan.completed > 0 ? inverse(plan.moves[plan.completed - 1]) : undefined;
}
export function advanceGuide(plan: CrossPlayback, direction: 1 | -1): CrossPlayback {
  return {...plan, completed: Math.max(0, Math.min(plan.moves.length, plan.completed + direction))};
}
