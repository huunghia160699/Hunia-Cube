import type { Cube } from '../cube/engine';
import { ollCount } from './oll';
import { f2lReady,parseTable,pllCandidates,pllPattern,type LastLayerSolution } from './lastLayer';
import data from './pll_cases.tsv?raw';
export const PLL_VARIANTS=parseTable(data);
export type PLLSolution=LastLayerSolution<string>;
export {pllPattern};
export function solvePLLPreview(cube:Cube):PLLSolution {
  if(!f2lReady(cube)||ollCount(cube)!==9)throw new Error('Hãy hoàn thành Cross, F2L và OLL trước.');
  return pllCandidates(cube,PLL_VARIANTS);
}
