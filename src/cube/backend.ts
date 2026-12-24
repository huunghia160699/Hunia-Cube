import { invoke, isTauri } from '@tauri-apps/api/core';
import { turn, type Cube, type Face, type Move } from './engine';
import { solveCrossPreview } from '../solver/cross';
/** Desktop operations use Rust. Browser preview uses the equivalent tested engine. */
export async function nextCube(cube: Cube, move: Move): Promise<Cube> {
  return isTauri() ? invoke<Cube>('turn_cube', { cube, movement: move }) : turn(cube,move);
}

/** The native solver computes from the current stickers, never from history. */
export async function solveCross(cube: Cube): Promise<Move[]> {
  if (isTauri()) return invoke<Move[]>('solve_cross', { cube });
  return solveCrossPreview(cube);
}

import { solveF2LPreview, type F2LStep } from '../solver/f2l';
export async function solveF2L(cube:Cube):Promise<F2LStep[]> {
  return isTauri()?invoke<F2LStep[]>('solve_f2l',{cube}):solveF2LPreview(cube);
}

import { solveOLLPreview, type OLLSolution } from '../solver/oll';
export async function solveOLL(cube:Cube,front:Face='B'):Promise<OLLSolution> {
  return isTauri()?invoke<OLLSolution>('solve_oll',{cube,front}):solveOLLPreview(cube,front);
}

import { solvePLLPreview,type PLLSolution } from '../solver/pll';
import { solveAllPreview,type FullStage } from '../solver/full';
export async function solvePLL(cube:Cube,front:Face='B'):Promise<PLLSolution> {
  return isTauri()?invoke<PLLSolution>('solve_pll',{cube,front}):solvePLLPreview(cube,front);
}
export async function solveAll(cube:Cube,front:Face='B'):Promise<FullStage[]> {
  return isTauri()?invoke<FullStage[]>('solve_all',{cube,front}):solveAllPreview(cube,front);
}
