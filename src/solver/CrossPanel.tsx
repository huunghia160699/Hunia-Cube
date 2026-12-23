import { Check, Crosshair, Play, ChevronLeft, ChevronRight, Eye, RotateCw, RotateCcw, X } from 'lucide-react';
import { FACE_INFO, centerColors, type Cube, type Face, type Move } from '../cube/engine';
import { toViewMove, type ViewOrientation } from '../cube/orientation';
import { crossEdges } from './cross';
import { nextGuideMove, type CrossPlayback } from './guide';

const names: Record<Face,string> = {R:'Đỏ',L:'Cam',U:'Trắng',D:'Vàng',F:'Xanh lá',B:'Xanh dương'};
const notation = (m: Move) => m.replaceAll("'",'′');
interface Props {
  cube: Cube;
  orientation: ViewOrientation;
  playback: CrossPlayback | null;
  solving: boolean;
  busy: boolean;
  onSolve: () => void;
  onGuide: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onCancel: () => void;
  onFocus: () => void;
}
export function CrossPanel({cube,orientation,playback,solving,busy,onSolve,onGuide,onNext,onPrevious,onCancel,onFocus}:Props) {
  const edges = crossEdges(cube);
  const count = edges.filter(e=>e.solved).length;
  const guided=!!playback?.guided;
  const next=nextGuideMove(playback);
  const relative=next?toViewMove(next,orientation):undefined;
  const color=next?centerColors(cube)[next[0] as Face]:undefined;
  const direction=next?.endsWith('2')?'180°':next?.endsWith("'")?'90° ngược kim đồng hồ':'90° theo kim đồng hồ';
  return <section className="panel cross-panel" aria-label="CFOP Cross">
    <div className="cross-stages"><b>Cross</b><span>F2L</span><span>OLL</span><span>PLL</span></div>
    <div className="cross-content">
      <div className="cross-heading"><h2><Crosshair size={18}/> Dấu cộng trắng</h2><strong data-testid="cross-count">{count}/4</strong></div>
      <div className="cross-progress" role="progressbar" aria-label="Cạnh trắng đúng vị trí" aria-valuenow={count} aria-valuemin={0} aria-valuemax={4}>
        {edges.map(e=><span key={e.color} className={e.solved?'complete':''}/>)}
      </div>
      {guided&&playback?<div className="guide-card">
        <div className="guide-card-head"><b>{next?'Bước '+(playback.completed+1)+' / '+playback.moves.length:'Đã hoàn thành Cross'}</b><button className="icon-btn" title="Thoát hướng dẫn" aria-label="Thoát hướng dẫn" disabled={busy} onClick={onCancel}><X size={16}/></button></div>
        {next&&relative&&color?<><div className="guide-instruction">
          <span className="guide-symbol" style={{background:FACE_INFO[color].color}}>{notation(relative)}</span>
          <div><strong>Mặt {names[color].toLowerCase()}</strong><span>{next.endsWith("'")?<RotateCcw size={15}/>:<RotateCw size={15}/>} {direction}</span></div>
        </div><p>Nhìn thẳng vào mặt được đánh dấu để xác định chiều xoay.</p>
        <button className="secondary guide-focus" disabled={busy} onClick={onFocus}><Eye size={16}/> Nhìn mặt cần xoay</button>
        </>:<div className="guide-success"><Check size={24}/> Bốn cạnh đã khớp với tâm.</div>}
        <div className="guide-nav"><button className="secondary" disabled={busy||playback.completed===0} onClick={onPrevious}><ChevronLeft size={17}/> Quay lại</button><button className="primary" disabled={busy||!next} onClick={onNext}>{busy?'Đang xoay…':'Bước tiếp'}<ChevronRight size={17}/></button></div>
        {next&&<small>Bấm Bước tiếp hoặc tự xoay đúng ký hiệu.</small>}
      </div>:<><p>Đưa bốn cạnh trắng về đúng tâm màu bên cạnh.</p>
      <div className="cross-actions">
        <button className="primary cross-solve" disabled={busy||count===4} onClick={onSolve}>
          {count===4&&!solving?<><Check size={16}/>Cross hoàn thành</>:<><Play size={16} fill="currentColor"/>{solving?'Đang giải Cross…':'Giải Cross'}</>}
        </button>
        <button className="secondary guide-start" disabled={busy||count===4} onClick={onGuide}><Eye size={16}/> Hướng dẫn từng bước</button>
      </div></>}
      {playback&&<div className="cross-plan">
        <div className="cross-plan-head"><b>Công thức tối ưu</b><span>{playback.completed}/{playback.moves.length} lượt</span></div>
        <div className="cross-moves" aria-label="Công thức Cross">
          {playback.moves.map((m,i)=><span key={i} className={i<playback.completed?'done':(solving||guided)&&i===playback.completed?'current':''}>{notation(toViewMove(m,orientation))}</span>)}
          {!playback.moves.length&&<span>Không cần xoay</span>}
        </div>
      </div>}
      <div className="cross-edges">
        {edges.map(e=><div key={e.color} className="cross-edge">
          <span className="cross-edge-colors"><i style={{background:FACE_INFO.U.color}}/><i style={{background:FACE_INFO[e.color].color}}/></span>
          <span>{names[e.color]}</span>
          {e.solved?<Check size={16} className="cross-check" aria-label="Đã đúng"/>:<span className="cross-pending" aria-label="Chưa đúng">–</span>}
        </div>)}
      </div>
    </div>
  </section>;
}
