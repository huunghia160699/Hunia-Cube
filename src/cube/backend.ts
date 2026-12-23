import { invoke, isTauri } from '@tauri-apps/api/core';
import { turn, type Cube, type Move } from './engine';
/** Desktop operations use Rust. Browser preview uses the equivalent tested engine. */
export async function nextCube(cube: Cube, move: Move): Promise<Cube> {
  return isTauri() ? invoke<Cube>('turn_cube', { cube, movement: move }) : turn(cube,move);
}
