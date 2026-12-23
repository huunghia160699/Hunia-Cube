import { Check, Crosshair, Play } from 'lucide-react';
import { FACE_INFO, type Cube, type Face, type Move } from '../cube/engine';
import { toViewMove, type ViewOrientation } from '../cube/orientation';
import { crossEdges } from './cross';

export interface CrossPlayback {
  moves: Move[];
  completed: number;
}
const names: Partial<Record<Face,string>> = {R:'Đỏ',L:'Cam',F:'Xanh lá',B:'Xanh dương'};
const notation = (m: Move) => m.replaceAll("'",'′');
interface Props {
  cube: Cube;
  orientation: ViewOrientation;
  playback: CrossPlayback | null;
  solving: boolean;
  busy: boolean;
  onSolve: () => void;
}
export function CrossPanel({cube,orientation,playback,solving,busy,onSolve}:Props) {
  const edges = crossEdges(cube);
  const count = edges.filter(e=>e.solved).length;
  return <section className="panel cross-panel" aria-label="CFOP Cross">
    <div className="cross-stages"><b>Cross</b><span>F2L</span><span>OLL</span><span>PLL</span></div>
    <div className="cross-content">
      <div className="cross-heading"><h2><Crosshair size={18}/> Dấu cộng trắng</h2><strong data-testid="cross-count">{count}/4</strong></div>
      <div className="cross-progress" role="progressbar" aria-label="Cạnh trắng đúng vị trí" aria-valuenow={count} aria-valuemin={0} aria-valuemax={4}>
        {edges.map(e=><span key={e.color} className={e.solved?'complete':''}/>)}
      </div>
      <p>Đưa bốn cạnh trắng về đúng tâm màu bên cạnh.</p>
      <div className="cross-edges">
        {edges.map(e=><div key={e.color} className="cross-edge">
          <span className="cross-edge-colors"><i style={{background:FACE_INFO.U.color}}/><i style={{background:FACE_INFO[e.color].color}}/></span>
          <span>{names[e.color]}</span>
          {e.solved?<Check size={16} className="cross-check" aria-label="Đã đúng"/>:<span className="cross-pending" aria-label="Chưa đúng">–</span>}
        </div>)}
      </div>
      <button className="primary cross-solve" disabled={busy||count===4} onClick={onSolve}>
        {count===4&&!solving?<><Check size={16}/>Cross hoàn thành</>:<><Play size={16} fill="currentColor"/>{solving?'Đang giải Cross…':'Giải Cross'}</>}
      </button>
      {playback&&<div className="cross-plan">
        <div className="cross-plan-head"><b>Công thức tối ưu</b><span>{playback.completed}/{playback.moves.length} lượt</span></div>
        <div className="cross-moves" aria-label="Công thức Cross">
          {playback.moves.map((m,i)=><span key={i} className={i<playback.completed?'done':solving&&i===playback.completed?'current':''}>{notation(toViewMove(m,orientation))}</span>)}
          {!playback.moves.length&&<span>Không cần xoay</span>}
        </div>
        <small>Ký hiệu theo góc nhìn hiện tại. Xoay 180° tính là một lượt.</small>
      </div>}
    </div>
  </section>;
}
