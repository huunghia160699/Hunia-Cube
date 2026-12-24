import { useMemo,useState } from 'react';
import { Check, Crosshair, Play, ChevronLeft, ChevronRight, Eye, RotateCw, RotateCcw, X, Star } from 'lucide-react';
import { FACE_INFO, centerColors,isSolved, type Cube, type Face, type Move } from '../cube/engine';
import { toViewMove, type ViewOrientation } from '../cube/orientation';
import { crossEdges } from './cross';
import { F2L_SLOTS, f2lSlots } from './f2l';
import { solvePLLPreview,pllPattern } from './pll';
import { lastLayerFront,lastLayerGrip } from './lastLayer';
import { ollCount, solveOLLPreview } from './oll';
import { nextGuideMove, type CrossPlayback } from './guide';

const names: Record<Face,string> = {R:'Đỏ',L:'Cam',U:'Trắng',D:'Vàng',F:'Xanh lá',B:'Xanh dương'};
const notation = (m: Move) => m.replaceAll("'",'′');
interface Props {
  cube: Cube;
  stage:'cross'|'f2l'|'oll'|'pll';
  onStage:(stage:'cross'|'f2l'|'oll'|'pll')=>void;
  orientation: ViewOrientation;
  playback: CrossPlayback | null;
  solving: boolean;
  busy: boolean;
  onSolve: (id?:string) => void;
  onSolveAll: () => void;
  onGuide: (id?:string) => void;
  onNext: () => void;
  onPrevious: () => void;
  onCancel: () => void;
  onFocus: () => void;
  onFocusOLL: () => void;
  onStandardView: () => void;
  smartFocus:boolean;
  onSmartFocus:(v:boolean)=>void;
  focusDim:number;
  onFocusDim:(v:number)=>void;
  focusPulse:boolean;
  onFocusPulse:(v:boolean)=>void;
}
const Swatches=({colors}:{colors:Face[]})=><span className="cross-edge-colors">{colors.map(f=><i key={f} style={{background:FACE_INFO[f].color}}/>)}</span>;
function OllDiagram({pattern}:{pattern:string}){
  return <div className="oll-diagram" aria-label="Hình mẫu mặt vàng theo hướng cầm công thức">
    {[...pattern].map((face,i)=><div key={i} className={'oll-cell'+(face==='D'?' yellow':'')} style={{gridRow:Math.floor(i/3)+2,gridColumn:i%3+2}}/>)}
    {[...pattern].map((face,i)=>{
      if(!['F','B','L','R'].includes(face))return null;
      const row=Math.floor(i/3)+2,col=i%3+2;
      return <div key={i} className="oll-side" style={{gridRow:face==='F'?1:face==='B'?5:row,gridColumn:face==='L'?1:face==='R'?5:col}}/>;
    })}
  </div>;
}
function PllDiagram({pattern}:{pattern:string}){
  return <div className="oll-diagram" aria-label="Mặt vàng và 12 ô bên">
    {Array.from({length:9},(_,i)=><div key={i} className="oll-cell yellow" style={{gridRow:Math.floor(i/3)+2,gridColumn:i%3+2}}/>)}
    {[...pattern].map((face,i)=>{
      const side=Math.floor(i/3),j=i%3;
      return <div key={i} className="oll-side" style={{background:FACE_INFO[face as Face]?.color??'#555',gridRow:side===0?1:side===2?5:side===1?j+2:4-j,gridColumn:side===1?5:side===3?1:side===0?j+2:4-j}}/>;
    })}
  </div>;
}
const readFavorites=():Record<string,string>=>{try{return JSON.parse(localStorage.getItem('hunia-alg-favorites')||'{}')||{}}catch{return {}}};
export function CrossPanel({cube,stage,onStage,orientation,playback,solving,busy,onSolve,onGuide,onNext,onPrevious,onCancel,onFocus,onFocusOLL,onSolveAll,onStandardView,smartFocus,onSmartFocus,focusDim,onFocusDim,focusPulse,onFocusPulse}:Props) {
  const edges=crossEdges(cube),f2l=stage==='f2l',oll=stage==='oll',pll=stage==='pll';
  const slots=f2l||oll||pll?f2lSlots(cube):[];
  const crossReady=edges.every(e=>e.solved);
  const count=pll?[...pllPattern(cube)].filter((c,i)=>c==='FFFRRRBBBLLL'[i]).length:oll?ollCount(cube):f2l?slots.filter(s=>s.solved).length:edges.filter(e=>e.solved).length;
  const label=pll?'PLL':oll?'OLL':f2l?'F2L':'Cross',ready=pll?crossReady&&slots.every(s=>s.solved)&&ollCount(cube)===9:oll?crossReady&&slots.every(s=>s.solved):!f2l||crossReady;
  const max=pll?12:oll?9:4;
  const front=lastLayerFront(cube,orientation);
  const grip=playback?.grip??lastLayerGrip(cube,front);
  const recognized=useMemo(()=>ready&&!busy&&!playback?(oll?solveOLLPreview(cube,front):pll?solvePLLPreview(cube,front):undefined):undefined,[cube,ready,busy,playback,oll,pll,front]);
  const ollCase=oll?(playback?.oll??recognized):undefined;
  const pllCase=pll?(playback?.pll??recognized):undefined;
  const [favorites,setFavorites]=useState(readFavorites);
  const [selection,setSelection]=useState({key:'',id:'auto'});
  const key=label+':'+recognized?.caseId;
  const selectedId=selection.key===key?selection.id:(favorites[key]??'auto');
  const options=recognized?.options??[];
  const selected=options.find(o=>o.id===selectedId)??options[0];
  const toggleFavorite=()=>{if(!selected)return;const next={...favorites};if(next[key]===selected.id)delete next[key];else next[key]=selected.id;setFavorites(next);try{localStorage.setItem('hunia-alg-favorites',JSON.stringify(next))}catch{/* storage unavailable */}};
  const done=pll?isSolved(cube):count===max;
  const centers=centerColors(cube);
  const chips=(moves:Move[])=>moves.map((m,i)=>{const face=centers[m[0] as Face];return <span key={i} title={face?names[face]+' · '+notation(toViewMove(m,grip)):notation(toViewMove(m,grip))}>{face&&<i className="alg-color" style={{background:FACE_INFO[face].color}}/>}{notation(toViewMove(m,grip))}</span>});
  const full=playback?.stage==='all';
  const currentPair=f2l?playback?.segments?.find(s=>s.end>playback.completed):undefined;
  const pairColors=currentPair?F2L_SLOTS[currentPair.slot]:undefined;
  const guided=!!playback?.guided;
  const next=nextGuideMove(playback);
  const stepLabel=playback?.setupEnd&&playback.completed<playback.setupEnd?'Căn chỉnh tầng vàng':playback?.aufStart!==undefined&&playback.completed>=playback.aufStart&&next?'Căn chỉnh cuối':undefined;
  const relative=next?toViewMove(next,orientation):undefined;
  const color=next?centerColors(cube)[next[0] as Face]:undefined;
  const direction=next?.endsWith('2')?'180°':next?.endsWith("'")?'90° ngược kim đồng hồ':'90° theo kim đồng hồ';
  return <section className="panel cross-panel" aria-label={'CFOP '+label}>
    <div className="cross-stages"><button disabled={busy} className={stage==='cross'?'selected':''} onClick={()=>onStage('cross')}>Cross</button><button disabled={busy} className={f2l?'selected':''} onClick={()=>onStage('f2l')}>F2L</button><button disabled={busy} className={oll?'selected':''} onClick={()=>onStage('oll')}>OLL</button><button disabled={busy} className={pll?'selected':''} onClick={()=>onStage('pll')}>PLL</button></div>
    <div className="cross-content">
      <details className="focus-settings"><summary><Crosshair size={15}/> Smart Focus <span className={smartFocus?'focus-on':''}>{smartFocus?'Bật':'Tắt'}</span></summary>
        <label><span>Làm nổi bật viên cần giải</span><input type="checkbox" checked={smartFocus} disabled={busy} onChange={e=>onSmartFocus(e.target.checked)}/></label>
        <label><span>Giảm sáng: {focusDim}%</span><input type="range" aria-label="Giảm sáng viên còn lại" min="0" max="80" step="10" value={focusDim} disabled={!smartFocus||busy} onChange={e=>onFocusDim(+e.target.value)}/></label>
        <label><span>Hiệu ứng khi hoàn thành cặp</span><input type="checkbox" checked={focusPulse} disabled={!smartFocus||busy} onChange={e=>onFocusPulse(e.target.checked)}/></label>
      </details>
      <div className="cross-heading"><h2><Crosshair size={18}/> {pll?'Hoán vị tầng cuối':oll?'Định hướng mặt vàng':f2l?'Hai tầng đầu':'Dấu cộng trắng'}</h2><strong data-testid={pll?'pll-count':oll?'oll-count':f2l?'f2l-count':'cross-count'}>{count}/{max}</strong></div>
      <div className="cross-progress" role="progressbar" aria-label={pll?'Ô bên đúng tâm':oll?'Ô vàng đúng hướng':f2l?'Cặp F2L đúng vị trí':'Cạnh trắng đúng vị trí'} aria-valuenow={count} aria-valuemin={0} aria-valuemax={max}>
        {oll||pll?Array.from({length:max},(_,i)=><span key={i} className={i<count?'complete':''}/>):(f2l?slots:edges).map((e,i)=><span key={i} className={e.solved?'complete':''}/>)}
      </div>
      {oll&&ollCase&&<div className="oll-case"><OllDiagram pattern={ollCase.pattern}/><div><b>{ollCase.caseId?'OLL '+String(ollCase.caseId).padStart(2,'0'):'OLL hoàn thành'}</b><small>Mẫu mặt vàng · {names[centers[grip.B]].toLowerCase()} ở trên, {names[centers[grip.R]].toLowerCase()} bên phải.</small><button className="secondary oll-focus" disabled={busy} onClick={onFocusOLL}><Eye size={14}/> Nhìn mặt vàng</button><button className="secondary oll-focus" disabled={busy} onClick={onStandardView}>Đặt vàng lên trên</button></div></div>}
      {pll&&pllCase&&<div className="oll-case"><PllDiagram pattern={pllCase.pattern}/><div><b>{pllCase.caseId?pllCase.caseId==='AUF'?'Chỉ cần AUF':String(pllCase.caseId)+' Perm':'PLL hoàn thành'}</b><small>Mẫu tầng vàng · {names[centers[grip.F]].toLowerCase()} ở phía trước.</small><button className="secondary oll-focus" disabled={busy} onClick={onFocusOLL}><Eye size={14}/> Nhìn mặt vàng</button><button className="secondary oll-focus" disabled={busy} onClick={onStandardView}>Đặt vàng lên trên</button></div></div>}
      {options.length>0&&selected&&<div className="alg-picker">
        <div className="alg-head"><b>{options.length} công thức đã kiểm chứng</b><button className={'icon-btn'+(favorites[key]===selected.id?' favorited':'')} title="Yêu thích công thức" aria-label="Yêu thích công thức" onClick={toggleFavorite}><Star size={17} fill={favorites[key]===selected.id?'currentColor':'none'}/></button></div>
        <select aria-label="Chọn công thức" value={selectedId==='auto'?'auto':selected.id} onChange={e=>setSelection({key,id:e.target.value})}>
          <option value="auto">Tự động · dễ xoay ({options[0].moves.length})</option>
          {options.map((o,i)=><option key={o.id} value={o.id}>Công thức {i+1} · {o.moves.length} lượt{favorites[key]===o.id?' ★':''}</option>)}
        </select>
        <div className="alg-orientation"><small>Trên</small><Swatches colors={[centers[grip.U]]}/><small>{names[centers[grip.U]]}</small><small>Trước</small><Swatches colors={[centers[grip.F]]}/><small>{names[centers[grip.F]]}</small></div>
        {selected.setup.length>0&&<div className="alg-section align"><b>Căn chỉnh tầng vàng (AUF đầu)</b><div className="cross-moves">{chips(selected.setup)}</div><small>Xoay lớp có tâm vàng {selected.setup[0].endsWith('2')?'180°':selected.setup[0].endsWith("'")?'90° ngược chiều':'90° theo chiều'}.</small></div>}
        {selected.moves.length>selected.setup.length+selected.auf.length&&<div className="alg-section"><b>Công thức chính</b><div className="cross-moves alg-preview">{chips(selected.moves.slice(selected.setup.length,selected.moves.length-selected.auf.length))}</div></div>}
        {selected.auf.length>0&&<div className="alg-section align"><b>Căn chỉnh cuối (AUF)</b><div className="cross-moves">{chips(selected.auf)}</div></div>}
        {selected.notation&&<details className="alg-reference"><summary>Ký hiệu công thức gốc</summary><small>Vàng trên, {names[centers[grip.F]].toLowerCase()} trước, {names[centers[grip.R]].toLowerCase()} phải sau AUF: {selected.notation}</small></details>}
      </div>}
      <button className="secondary solve-all" onClick={onSolveAll} disabled={busy||isSolved(cube)}><Play size={15}/> Giải toàn bộ CFOP</button>
      {full&&playback?.stages&&<div className="full-stages">{playback.stages.map((s,i)=><div key={s.stage} className={playback.completed>=s.end?'complete':''}><b>{s.stage.toUpperCase()}</b><span>{s.end-(i?playback.stages![i-1].end:0)} lượt</span>{playback.completed>=s.end&&<Check size={14}/>}</div>)}</div>}
      {guided&&playback?<div className="guide-card">
        <div className="guide-card-head"><b>{next?(stepLabel?stepLabel+' · ':'Bước ')+(playback.completed+1)+' / '+playback.moves.length:'Đã hoàn thành '+label}</b><button className="icon-btn" title="Thoát hướng dẫn" aria-label="Thoát hướng dẫn" disabled={busy} onClick={onCancel}><X size={16}/></button></div>
        {pairColors&&<div className="f2l-target"><Swatches colors={['U',...pairColors]}/><i className="f2l-mark" title="Dấu tím trên hai viên cần ghép"/><b>Cặp {pairColors.map(f=>names[f]).join(' – ')}</b></div>}
        {next&&relative&&color?<><div className="guide-instruction">
          <span className="guide-symbol" style={{background:FACE_INFO[color].color}}>{notation(relative)}</span>
          <div><strong>Mặt {names[color].toLowerCase()}</strong><span>{next.endsWith("'")?<RotateCcw size={15}/>:<RotateCw size={15}/>} {direction}</span></div>
        </div><p>Nhìn thẳng vào mặt được đánh dấu để xác định chiều xoay.</p>
        <button className="secondary guide-focus" disabled={busy} onClick={onFocus}><Eye size={16}/> Nhìn mặt cần xoay</button>
        </>:<div className="guide-success"><Check size={24}/> {pll?'Rubik đã giải hoàn toàn.':oll?'Toàn bộ mặt vàng đã đúng hướng.':f2l?'Bốn cặp đã đúng vị trí.':'Bốn cạnh đã khớp với tâm.'}</div>}
        <div className="guide-nav"><button className="secondary" disabled={busy||playback.completed===0} onClick={onPrevious}><ChevronLeft size={17}/> Quay lại</button><button className="primary" disabled={busy||!next} onClick={onNext}>{busy?'Đang xoay…':'Bước tiếp'}<ChevronRight size={17}/></button></div>
        {next&&<small>Bấm Bước tiếp hoặc tự xoay đúng ký hiệu.</small>}
        {stage==='cross'&&!next&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('f2l')}>Tiếp tục F2L <ChevronRight size={16}/></button>}
        {oll&&!next&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('pll')}>Tiếp tục PLL <ChevronRight size={16}/></button>}
        {f2l&&!next&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('oll')}>Tiếp tục OLL <ChevronRight size={16}/></button>}
      </div>:<><p>{pll?(ready?'Đưa các góc và cạnh tầng vàng về đúng tâm màu.':'Hoàn thành OLL trước khi giải PLL.'):oll?(ready?'Đưa toàn bộ 9 ô vàng về cùng hướng, giữ nguyên hai tầng đầu.':'Hoàn thành Cross và F2L trước khi bắt đầu OLL.'):f2l?(ready?'Ghép góc trắng với cạnh tương ứng, giữ các cặp đã giải.':'Giải Cross trước khi bắt đầu F2L.'):'Đưa bốn cạnh trắng về đúng tâm màu bên cạnh.'}</p>
      <div className="cross-actions">
        <button className="primary cross-solve" disabled={busy||done||!ready} onClick={()=>onSolve(selected?.id)}>
          {done&&ready&&!solving?<><Check size={16}/>{label} hoàn thành</>:<><Play size={16} fill="currentColor"/>{solving?'Đang giải '+label+'…':'Giải '+label}</>}
        </button>
        <button className="secondary guide-start" disabled={busy||done||!ready} onClick={()=>onGuide(selected?.id)}><Eye size={16}/> Hướng dẫn từng bước</button>
        {f2l&&!ready&&!busy&&<button className="secondary guide-start" onClick={()=>onStage('cross')}>Về Cross</button>}
        {stage==='cross'&&count===max&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('f2l')}>Tiếp tục F2L <ChevronRight size={16}/></button>}
        {f2l&&count===max&&ready&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('oll')}>Tiếp tục OLL <ChevronRight size={16}/></button>}
        {oll&&done&&ready&&<button className="secondary guide-start" disabled={busy} onClick={()=>onStage('pll')}>Tiếp tục PLL <ChevronRight size={16}/></button>}
        {pll&&!ready&&!busy&&<button className="secondary guide-start" onClick={()=>onStage(crossReady?slots.every(s=>s.solved)?'oll':'f2l':'cross')}>Về bước trước</button>}
        {oll&&!ready&&!busy&&<button className="secondary guide-start" onClick={()=>onStage(crossReady?'f2l':'cross')}>Về {crossReady?'F2L':'Cross'}</button>}
      </div></>}
      {playback&&<div className="cross-plan">
        <div className="cross-plan-head"><b>{full?'Công thức CFOP':pll?'Công thức PLL':oll?'Công thức OLL':f2l?'Công thức F2L':'Công thức tối ưu'}</b><span>{playback.completed}/{playback.moves.length} lượt</span></div>
        {f2l&&!guided&&pairColors&&<div className="f2l-target"><Swatches colors={['U',...pairColors]}/><i className="f2l-mark" title="Dấu tím trên hai viên cần ghép"/><b>Cặp {pairColors.map(f=>names[f]).join(' – ')}</b></div>}
        {f2l&&!full&&playback.segments?.length?<div className="f2l-formulas">{playback.segments.map((segment,j)=>{
          const start=j?playback.segments![j-1].end:0;
          return <div className={'f2l-formula'+(currentPair===segment?' active':'')} key={j}><div className="f2l-formula-title"><Swatches colors={['U',...F2L_SLOTS[segment.slot]]}/><span>{F2L_SLOTS[segment.slot].map(f=>names[f]).join(' / ')}</span>{playback.completed>=segment.end&&<Check size={13}/>}</div>
            <div className="cross-moves">{playback.moves.slice(start,segment.end).map((m,k)=><span key={k} className={start+k<playback.completed?'done':(solving||guided)&&start+k===playback.completed?'current':''}>{notation(toViewMove(m,orientation))}</span>)}</div>
          </div>
        })}</div>:<div className="cross-moves" aria-label={'Công thức '+label}>
          {playback.moves.map((m,i)=><span key={i} className={i<playback.completed?'done':(solving||guided)&&i===playback.completed?'current':''}>{notation(toViewMove(m,playback.grip&&!full?playback.grip:orientation))}</span>)}
          {!playback.moves.length&&<span>Không cần xoay</span>}
        </div>}
      </div>}
      {!oll&&!pll&&<div className="cross-edges">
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
