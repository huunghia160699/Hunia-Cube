import { Check, Crosshair, Play, ChevronLeft, ChevronRight, Eye, RotateCw, RotateCcw, X } from 'lucide-react';
import { FACE_INFO, centerColors, type Cube, type Face, type Move } from '../cube/engine';
import { toViewMove, type ViewOrientation } from '../cube/orientation';
import { crossEdges } from './cross';
import { F2L_SLOTS, f2lSlots } from './f2l';
import { ollCount, solveOLLPreview } from './oll';
import { nextGuideMove, type CrossPlayback } from './guide';

const names: Record<Face,string> = {R:'Đỏ',L:'Cam',U:'Trắng',D:'Vàng',F:'Xanh lá',B:'Xanh dương'};
const notation = (m: Move) => m.replaceAll("'",'′');
interface Props {
  cube: Cube;
  stage:'cross'|'f2l'|'oll';
  onStage:(stage:'cross'|'f2l'|'oll')=>void;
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
  onFocusOLL: () => void;
}
const Swatches=({colors}:{colors:Face[]})=><span className="cross-edge-colors">{colors.map(f=><i key={f} style={{background:FACE_INFO[f].color}}/>)}</span>;
function OllDiagram({pattern}:{pattern:string}){
  return <div className="oll-diagram" aria-label="Hình mẫu mặt vàng, xanh lá phía trên, đỏ bên phải">
    {[...pattern].map((face,i)=><div key={i} className={'oll-cell'+(face==='D'?' yellow':'')} style={{gridRow:Math.floor(i/3)+2,gridColumn:i%3+2}}/>)}
    {[...pattern].map((face,i)=>{
      if(!['F','B','L','R'].includes(face))return null;
      const row=Math.floor(i/3)+2,col=i%3+2;
      return <div key={i} className="oll-side" style={{gridRow:face==='F'?1:face==='B'?5:row,gridColumn:face==='L'?1:face==='R'?5:col}}/>;
    })}
  </div>;
}
export function CrossPanel({cube,stage,onStage,orientation,playback,solving,busy,onSolve,onGuide,onNext,onPrevious,onCancel,onFocus,onFocusOLL}:Props) {
  const edges=crossEdges(cube),f2l=stage==='f2l',oll=stage==='oll';
  const slots=f2l||oll?f2lSlots(cube):[];
  const crossReady=edges.every(e=>e.solved);
  const count=oll?ollCount(cube):f2l?slots.filter(s=>s.solved).length:edges.filter(e=>e.solved).length;
  const label=oll?'OLL':f2l?'F2L':'Cross',ready=oll?crossReady&&slots.every(s=>s.solved):!f2l||crossReady;
  const max=oll?9:4;
  const ollCase=oll?(playback?.oll??(ready&&!busy?solveOLLPreview(cube):undefined)):undefined;
  const currentPair=playback?.segments?.find(s=>s.end>playback.completed);
  const pairColors=currentPair?F2L_SLOTS[currentPair.slot]:undefined;
  const guided=!!playback?.guided;
  const next=nextGuideMove(playback);
  const relative=next?toViewMove(next,orientation):undefined;
  const color=next?centerColors(cube)[next[0] as Face]:undefined;
  const direction=next?.endsWith('2')?'180°':next?.endsWith("'")?'90° ngược kim đồng hồ':'90° theo kim đồng hồ';
  return <section className="panel cross-panel" aria-label={'CFOP '+label}>
    <div className="cross-stages"><button disabled={busy} className={stage==='cross'?'selected':''} onClick={()=>onStage('cross')}>Cross</button><button disabled={busy} className={f2l?'selected':''} onClick={()=>onStage('f2l')}>F2L</button><button disabled={busy} className={oll?'selected':''} onClick={()=>onStage('oll')}>OLL</button><span>PLL</span></div>
    <div className="cross-content">
      <div className="cross-heading"><h2><Crosshair size={18}/> {oll?'Định hướng mặt vàng':f2l?'Hai tầng đầu':'Dấu cộng trắng'}</h2><strong data-testid={oll?'oll-count':f2l?'f2l-count':'cross-count'}>{count}/{max}</strong></div>
      <div className="cross-progress" role="progressbar" aria-label={oll?'Ô vàng đúng hướng':f2l?'Cặp F2L đúng vị trí':'Cạnh trắng đúng vị trí'} aria-valuenow={count} aria-valuemin={0} aria-valuemax={max}>
        {oll?Array.from({length:9},(_,i)=><span key={i} className={i<count?'complete':''}/>):(f2l?slots:edges).map((e,i)=><span key={i} className={e.solved?'complete':''}/>)}
      </div>
      {oll&&ollCase&&<div className="oll-case"><OllDiagram pattern={ollCase.pattern}/><div><b>{ollCase.caseId?'OLL '+String(ollCase.caseId).padStart(2,'0'):'OLL hoàn thành'}</b><small>Mẫu ban đầu khi nhìn mặt vàng · xanh lá ở trên, đỏ bên phải.</small><button className="secondary oll-focus" disabled={busy} onClick={onFocusOLL}><Eye size={14}/> Nhìn mặt vàng</button></div></div>}
      {guided&&playback?<div className="guide-card">
        <div className="guide-card-head"><b>{next?'Bước '+(playback.completed+1)+' / '+playback.moves.length:'Đã hoàn thành '+label}</b><button className="icon-btn" title="Thoát hướng dẫn" aria-label="Thoát hướng dẫn" disabled={busy} onClick={onCancel}><X size={16}/></button></div>
        {pairColors&&<div className="f2l-target"><Swatches colors={['U',...pairColors]}/><i className="f2l-mark" title="Dấu tím trên hai viên cần ghép"/><b>Cặp {pairColors.map(f=>names[f]).join(' – ')}</b></div>}
        {next&&relative&&color?<><div className="guide-instruction">
          <span className="guide-symbol" style={{background:FACE_INFO[color].color}}>{notation(relative)}</span>
          <div><strong>Mặt {names[color].toLowerCase()}</strong><span>{next.endsWith("'")?<RotateCcw size={15}/>:<RotateCw size={15}/>} {direction}</span></div>
        </div><p>Nhìn thẳng vào mặt được đánh dấu để xác định chiều xoay.</p>
        <button className="secondary guide-focus" disabled={busy} onClick={onFocus}><Eye size={16}/> Nhìn mặt cần xoay</button>
        </>:<div className="guide-success"><Check size={24}/> {oll?'Toàn bộ mặt vàng đã đúng hướng.':f2l?'Bốn cặp đã đúng vị trí.':'Bốn cạnh đã khớp với tâm.'}</div>}
        <div className="guide-nav"><button className="secondary" disabled={busy||playback.completed===0} onClick={onPrevious}><ChevronLeft size={17}/> Quay lại</button><button className="primary" disabled={busy||!next} onClick={onNext}>{busy?'Đang xoay…':'Bước tiếp'}<ChevronRight size={17}/></button></div>
        {next&&<small>Bấm Bước tiếp hoặc tự xoay đúng ký hiệu.</small>}
        {stage==='cross'&&!next&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('f2l')}>Tiếp tục F2L <ChevronRight size={16}/></button>}
        {f2l&&!next&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('oll')}>Tiếp tục OLL <ChevronRight size={16}/></button>}
      </div>:<><p>{oll?(ready?'Đưa toàn bộ 9 ô vàng về cùng hướng, giữ nguyên hai tầng đầu.':'Hoàn thành Cross và F2L trước khi bắt đầu OLL.'):f2l?(ready?'Ghép góc trắng với cạnh tương ứng, giữ các cặp đã giải.':'Giải Cross trước khi bắt đầu F2L.'):'Đưa bốn cạnh trắng về đúng tâm màu bên cạnh.'}</p>
      <div className="cross-actions">
        <button className="primary cross-solve" disabled={busy||count===max||!ready} onClick={onSolve}>
          {count===max&&ready&&!solving?<><Check size={16}/>{label} hoàn thành</>:<><Play size={16} fill="currentColor"/>{solving?'Đang giải '+label+'…':'Giải '+label}</>}
        </button>
        <button className="secondary guide-start" disabled={busy||count===max||!ready} onClick={onGuide}><Eye size={16}/> Hướng dẫn từng bước</button>
        {f2l&&!ready&&!busy&&<button className="secondary guide-start" onClick={()=>onStage('cross')}>Về Cross</button>}
        {stage==='cross'&&count===max&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('f2l')}>Tiếp tục F2L <ChevronRight size={16}/></button>}
        {f2l&&count===max&&ready&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('oll')}>Tiếp tục OLL <ChevronRight size={16}/></button>}
        {oll&&!ready&&!busy&&<button className="secondary guide-start" onClick={()=>onStage(crossReady?'f2l':'cross')}>Về {crossReady?'F2L':'Cross'}</button>}
      </div></>}
      {playback&&<div className="cross-plan">
        <div className="cross-plan-head"><b>{oll?'Công thức OLL':f2l?'Công thức F2L':'Công thức tối ưu'}</b><span>{playback.completed}/{playback.moves.length} lượt</span></div>
        {f2l&&!guided&&pairColors&&<div className="f2l-target"><Swatches colors={['U',...pairColors]}/><i className="f2l-mark" title="Dấu tím trên hai viên cần ghép"/><b>Cặp {pairColors.map(f=>names[f]).join(' – ')}</b></div>}
        {f2l&&playback.segments?.length?<div className="f2l-formulas">{playback.segments.map((segment,j)=>{
          const start=j?playback.segments![j-1].end:0;
          return <div className={'f2l-formula'+(currentPair===segment?' active':'')} key={j}><div className="f2l-formula-title"><Swatches colors={['U',...F2L_SLOTS[segment.slot]]}/><span>{F2L_SLOTS[segment.slot].map(f=>names[f]).join(' / ')}</span>{playback.completed>=segment.end&&<Check size={13}/>}</div>
            <div className="cross-moves">{playback.moves.slice(start,segment.end).map((m,k)=><span key={k} className={start+k<playback.completed?'done':(solving||guided)&&start+k===playback.completed?'current':''}>{notation(toViewMove(m,orientation))}</span>)}</div>
          </div>
        })}</div>:<div className="cross-moves" aria-label={'Công thức '+label}>
          {playback.moves.map((m,i)=><span key={i} className={i<playback.completed?'done':(solving||guided)&&i===playback.completed?'current':''}>{notation(toViewMove(m,orientation))}</span>)}
          {!playback.moves.length&&<span>Không cần xoay</span>}
        </div>}
      </div>}
      {!oll&&<div className="cross-edges">
        {f2l?slots.map((p,i)=><div key={i} className={'cross-edge f2l-slot'+(currentPair?.slot===i?' target':'')}>
          <Swatches colors={['U',...p.colors]}/><span>{p.colors.map(f=>names[f]).join(' / ')}</span>
          {p.solved?<Check size={15} className="cross-check" aria-label="Đã đúng"/>:<span className="cross-pending" aria-label="Chưa đúng">–</span>}
        </div>):edges.map(e=><div key={e.color} className="cross-edge">
          <Swatches colors={['U',e.color]}/><span>{names[e.color]}</span>
          {e.solved?<Check size={16} className="cross-check" aria-label="Đã đúng"/>:<span className="cross-pending" aria-label="Chưa đúng">–</span>}
        </div>)}
      </div>}
    </div>
  </section>;
}
