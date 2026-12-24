import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, BookOpen, Box, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Crosshair, Gauge, History, Moon, Play, RotateCcw, RotateCw, Shuffle, Sun, X, ZoomIn, ZoomOut } from 'lucide-react';
import { CubeView, type CubeHandle } from './cube/CubeView';
import { centerColors, correctStickers, FACE_INFO, isSlice, MOVE_SYMBOLS, SLICE_INFO, inverse, isSolved, parseMoves, scramble, solvedCube, type Cube, type Face, type Move, type MoveSymbol } from './cube/engine';
import { nextCube, solveCross, solveF2L, solveOLL, solvePLL, solveAll } from './cube/backend';
import { CrossPanel } from './solver/CrossPanel';
import { advanceGuide, nextGuideMove, previousGuideMove, type CrossPlayback } from './solver/guide';
import { focusTargets } from './solver/focus';
import type { Stage } from './solver/full';
import { crossEdges } from './solver/cross';
import { lastLayerFront,lastLayerGrip } from './solver/lastLayer';
import { ollCount } from './solver/oll';
import { F2L_SLOTS, f2lSlots } from './solver/f2l';
import { DEFAULT_ORIENTATION, toWorldMove, toViewMove, type ViewOrientation } from './cube/orientation';

const LESSONS=[
  {title:'Làm quen với ký hiệu',subtitle:'6 mặt, 18 thao tác',description:'Mỗi chữ cái là tên một mặt. Xoay 90° theo chiều kim đồng hồ khi nhìn trực diện mặt đó.',sequence:"R U F L D B",tip:'Màu của ô tâm xác định màu cần hoàn thành ở mặt đó.'},
  {title:'Chiều ngược và xoay đôi',subtitle:"Dấu ' và số 2",description:"Dấu ' là xoay ngược chiều kim đồng hồ. Số 2 là xoay 180°, tương đương hai lần xoay cùng chiều.",sequence:"R R' U2 U2",tip:'R rồi R′ sẽ đưa khối trở về trạng thái trước đó.'},
  {title:'Bài tập R U R′ U′',subtitle:'Công thức 4 lượt',description:'Hãy quan sát góc trên bên phải. Đây là một chuỗi thao tác thường gặp khi học các công thức Rubik.',sequence:"R U R' U'",tip:'Thử lặp lại chuỗi 6 lần để thấy khối quay về trạng thái ban đầu.'},
  {title:'Luyện đọc công thức',subtitle:'Phối hợp nhiều mặt',description:'Đọc từ trái sang phải, thực hiện từng ký hiệu liên tiếp. Sử dụng hoàn tác để kiểm tra từng bước.',sequence:"F R U R' U' F'",tip:'Bạn có thể đưa bất kỳ công thức hợp lệ nào vào ô công thức bên dưới.'},
  {title:'Xoay ba lớp giữa',subtitle:'M, E, S',description:'M xoay cùng chiều L, E cùng chiều D và S cùng chiều F. Các ô tâm có thể di chuyển.',sequence:"M E S S' E' M'",tip:'Mỗi lớp giữa có thể xoay 90°, ngược 90° hoặc 180°.'},
];
type Mode='practice'|'learn'|'cfop';
type TurnKind='normal'|'undo'|'redo'|'scramble'|'cross'|'guide-plan'|'guide-step'|'guide-back'|'f2l'|'f2l-guide-plan'|'oll'|'oll-guide-plan'|'pll'|'pll-guide-plan'|'all';
type Theme='dark'|'light';
const displayMove=(m:string)=>m.replaceAll("'","′");
const colorName:Record<Face,string>={R:'Đỏ',L:'Cam',U:'Trắng',D:'Vàng',F:'Xanh lá',B:'Xanh dương'};
const getSaved=(key:string,fallback:string)=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}};
const formatTime=(ms:number)=>{
  const s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
};

export function App(){
  const [cube,setCube]=useState<Cube>(solvedCube);
  const state=useRef(cube);
  const view=useRef<CubeHandle>(null);
  const [mode,setMode]=useState<Mode>('practice');
  const [theme,setTheme]=useState<Theme>(()=>getSaved('hunia-theme','dark')==='light'?'light':'dark');
  const [speed,setSpeed]=useState(()=>Math.max(1,Math.min(5,Number(getSaved('hunia-speed','3'))||3)));
  const [smartFocus,setSmartFocus]=useState(()=>getSaved('hunia-focus','true')!=='false');
  const [focusDim,setFocusDim]=useState(()=>Math.max(0,Math.min(80,Number(getSaved('hunia-focus-dim','50'))||0)));
  const [focusPulse,setFocusPulse]=useState(()=>getSaved('hunia-focus-pulse','true')!=='false');
  const [busy,setBusy]=useState(false),locked=useRef(false);
  const [cfopStage,setCfopStage]=useState<'cross'|'f2l'|'oll'|'pll'>('cross');
  const [crossPlayback,setCrossPlayback]=useState<CrossPlayback|null>(null);
  const guideRef=useRef<CrossPlayback|null>(null);
  const updatePlayback=useCallback((p:CrossPlayback|null)=>{guideRef.current=p;setCrossPlayback(p)},[]);
  const [crossSolving,setCrossSolving]=useState(false);
  const [activeMove,setActiveMove]=useState<Move|null>(null);
  const [orientation,setOrientation]=useState<ViewOrientation>(DEFAULT_ORIENTATION);
  const orientationRef=useRef<ViewOrientation>(DEFAULT_ORIENTATION);
  const updateOrientation=useCallback((o:ViewOrientation)=>{orientationRef.current=o;setOrientation(o)},[]);
  const [history,setHistory]=useState<Move[]>([]);
  const [cursor,setCursor]=useState(0);
  const hRef=useRef<{moves:Move[];cursor:number}>({moves:[],cursor:0});
  const [scrambleMoves,setScrambleMoves]=useState<Move[]>([]);
  const [formula,setFormula]=useState('');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [help,setHelp]=useState(false);
  const [lesson,setLesson]=useState(0);
  const [tab,setTab]=useState<'turns'|'history'>('turns');
  const [elapsed,setElapsed]=useState(0);
  const clock=useRef<{start:number|null;elapsed:number}>({start:null,elapsed:0});
  const noticeTimer=useRef<number|undefined>(undefined);
  const [scrambleCount,setScrambleCount]=useState(20);
  const solved=isSolved(cube),accuracy=Math.round(correctStickers(cube)/54*100),centers=centerColors(cube);
  const notify=useCallback((message:string)=>{
    setNotice(message);window.clearTimeout(noticeTimer.current);noticeTimer.current=window.setTimeout(()=>setNotice(''),3000);
  },[]);
  useEffect(()=>()=>window.clearTimeout(noticeTimer.current),[]);
  useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('hunia-theme',theme)}catch{/* no storage */}},[theme]);
  useEffect(()=>{try{localStorage.setItem('hunia-speed',String(speed))}catch{/* no storage */}},[speed]);
  useEffect(()=>{try{localStorage.setItem('hunia-focus',String(smartFocus));localStorage.setItem('hunia-focus-dim',String(focusDim));localStorage.setItem('hunia-focus-pulse',String(focusPulse))}catch{/* no storage */}},[smartFocus,focusDim,focusPulse]);
  useEffect(()=>{
    const id=window.setInterval(()=>{const c=clock.current;if(c.start!==null)setElapsed(c.elapsed+performance.now()-c.start)},250);
    return()=>window.clearInterval(id);
  },[]);
  const updateHistory=useCallback((moves:Move[],position:number)=>{
    hRef.current={moves,cursor:position};setHistory(moves);setCursor(position);
  },[]);
  const resetClock=useCallback(()=>{clock.current={start:null,elapsed:0};setElapsed(0)},[]);
  const syncCube=useCallback((next:Cube)=>{state.current=next;setCube(next);view.current?.setCube(next)},[]);
  const run=useCallback(async(moves:Move[],kind:TurnKind='normal',optionId?:string)=>{
    if(locked.current||!view.current)return;
    const plan=guideRef.current, expected=nextGuideMove(plan);
    if(kind==='normal'&&expected){
      if(moves.length!==1||moves[0]!==expected){
        notify('Hãy xoay '+displayMove(toViewMove(expected,orientationRef.current))+' hoặc thoát hướng dẫn.');return;
      }
      kind='guide-step';
    }
    if(kind==='guide-step'||kind==='guide-back'){
      const m=kind==='guide-step'?expected:previousGuideMove(plan);
      if(!m)return;
      moves=[m];
    }
    if(!moves.length&&!['cross','guide-plan','f2l','f2l-guide-plan','oll','oll-guide-plan','pll','pll-guide-plan','all'].includes(kind))return;
    locked.current=true;setBusy(true);setNotice('');setError('');
    try{
      if(kind!=='guide-step'&&kind!=='guide-back')updatePlayback(null);
      if(['cross','guide-plan','f2l','f2l-guide-plan','oll','oll-guide-plan','pll','pll-guide-plan','all'].includes(kind)){
        setCrossSolving(true);
        const f2l=kind==='f2l'||kind==='f2l-guide-plan';
        const oll=kind==='oll'||kind==='oll-guide-plan';
        const pll=kind==='pll'||kind==='pll-guide-plan',all=kind==='all';
        const guided=kind==='guide-plan'||kind==='f2l-guide-plan'||kind==='oll-guide-plan'||kind==='pll-guide-plan';
        let ollCase:CrossPlayback['oll'];
        let segments:CrossPlayback['segments'];
        let pllCase:CrossPlayback['pll'],stages:CrossPlayback['stages'];
        let setupEnd:number|undefined,aufStart:number|undefined;
        const front=lastLayerFront(state.current,orientationRef.current);
        const grip=oll||pll||all?lastLayerGrip(state.current,front):undefined;
        if(all){
          const result=await solveAll(state.current,front);let end=0;segments=[];stages=result.map(s=>{if(s.stage==='f2l')segments!.push(...(s.pairs??[]).map(p=>({slot:p.slot,end:end+p.end})));return {stage:s.stage,end:end+=s.moves.length}});moves=result.flatMap(s=>s.moves);
        }else if(pll){
          const result=await solvePLL(state.current,front);const option=result.options.find(o=>o.id===optionId)??result.options[0];moves=option?.moves??result.moves;setupEnd=option?.setup.length;aufStart=option?.auf.length?moves.length-option.auf.length:undefined;pllCase={caseId:result.caseId,pattern:result.pattern};
        }else if(oll){
          const result=await solveOLL(state.current,front);
          const option=result.options.find(o=>o.id===optionId)??result.options[0];moves=option?.moves??result.moves;setupEnd=option?.setup.length;ollCase={caseId:result.caseId,pattern:result.pattern};
        }else if(f2l){
          const steps=await solveF2L(state.current);
          let end=0;segments=steps.map(p=>({slot:p.slot,end:end+=p.moves.length}));
          moves=steps.flatMap(p=>p.moves);
        }else moves=await solveCross(state.current);
        updatePlayback({moves,completed:0,guided,stage:all?'all':pll?'pll':oll?'oll':f2l?'f2l':'cross',segments,stages,setupEnd,aufStart,oll:ollCase,pll:pllCase,grip});
        if(grip&&!all)view.current?.focusMove(grip.F,grip.U);
        if(guided)return;
        if(!moves.length){notify(all||pll?'Rubik đã hoàn thành!':oll?'OLL đã hoàn thành!':f2l?'F2L đã hoàn thành!':'Cross đã hoàn thành!');return}
      }
      if(kind==='scramble'){
        syncCube(solvedCube());updateHistory([],0);setScrambleMoves([]);resetClock();
      }
      const completed:Move[]=[];
      if(kind!=='scramble' && clock.current.start===null)clock.current.start=performance.now();
      for(const m of moves){
        setActiveMove(m);
        if(kind==='all'){const stage=guideRef.current?.stages?.find(s=>s.end>(guideRef.current?.completed??0))?.stage;if(stage)setCfopStage(stage as typeof cfopStage)}
        const next=await nextCube(state.current,m);
        await view.current.animate(m,next,kind==='scramble'?90:kind==='guide-step'||kind==='guide-back'?[1400,1050,800,600,400][speed-1]:[620,460,310,190,90][speed-1]);
        state.current=next;setCube(next);
        const h=hRef.current;
        if(kind==='normal'||kind==='cross'||kind==='f2l'||kind==='oll'||kind==='pll'||kind==='all'||kind==='guide-step'){
          const updated=[...h.moves.slice(0,h.cursor),m];updateHistory(updated,updated.length);
          if((kind==='cross'||kind==='f2l'||kind==='oll'||kind==='pll'||kind==='all'||kind==='guide-step')&&guideRef.current){
            const previous=guideRef.current;
            const finished=previous.segments?.find(p=>p.end===previous.completed+1);
            if(smartFocus&&focusPulse&&finished)view.current?.pulse(focusTargets(next,'f2l',finished.slot).ids);
            updatePlayback(advanceGuide(previous,1));
          }
        }else if(kind==='guide-back'){
          updateHistory(h.moves,h.cursor-1);
          if(guideRef.current)updatePlayback(advanceGuide(guideRef.current,-1));
        }else if(kind==='undo')updateHistory(h.moves,h.cursor-1);
        else if(kind==='redo')updateHistory(h.moves,h.cursor+1);
        else {completed.push(m);setScrambleMoves([...completed]);}
      }
      if(kind==='cross'||kind==='f2l'||kind==='oll'||kind==='pll'||kind==='all'||(kind==='guide-step'&&guideRef.current?.completed===guideRef.current?.moves.length)){
        const pll=guideRef.current?.stage==='pll'||guideRef.current?.stage==='all';
        const oll=guideRef.current?.stage==='oll'||pll;
        const f2l=guideRef.current?.stage==='f2l'||oll;
        if(!crossEdges(state.current).every(e=>e.solved)||(f2l&&!f2lSlots(state.current).every(s=>s.solved))||(oll&&ollCount(state.current)!==9)||(pll&&!isSolved(state.current)))throw new Error('Không hoàn thành được '+(pll?'PLL':oll?'OLL':f2l?'F2L':'Cross')+'.');
        if(kind==='all')setCfopStage('pll');
        notify(pll?'Đã giải hoàn toàn Rubik!':oll?'Đã định hướng toàn bộ mặt vàng!':f2l?'Đã hoàn thành hai tầng đầu!':'Đã giải đúng 4 cạnh trắng!');
      }
      if(kind!=='scramble'&&isSolved(state.current)){
        const c=clock.current;
        if(c.start!==null){c.elapsed+=performance.now()-c.start;c.start=null;setElapsed(c.elapsed)}
        notify('Khối Rubik đã hoàn thành!');
      }
    }catch(e){setError(String(e));view.current?.setCube(state.current)}
    finally{locked.current=false;setBusy(false);setCrossSolving(false);setActiveMove(null)}
  },[notify,resetClock,speed,syncCube,updateHistory,updatePlayback,smartFocus,focusPulse]);
  // Dragging a sticker yields a world move. Keyboard/buttons use the camera-relative map.
  // History stores only world moves, so changing the view cannot corrupt undo or redo.
  const doWorldMove=useCallback((m:Move)=>void run([m]),[run]);
  const doMove=useCallback((m:Move)=>void run([toWorldMove(m,orientationRef.current)]),[run]);
  const relativeMoves=(moves:Move[])=>moves.map(m=>toWorldMove(m,orientationRef.current));
  const undo=useCallback(()=>{const h=hRef.current;if(h.cursor>0)void run([inverse(h.moves[h.cursor-1])],'undo')},[run]);
  const redo=useCallback(()=>{const h=hRef.current;if(h.cursor<h.moves.length)void run([h.moves[h.cursor]],'redo')},[run]);
  const reset=useCallback(()=>{
    if(locked.current)return;updatePlayback(null);syncCube(solvedCube());updateHistory([],0);setScrambleMoves([]);resetClock();setError('');notify('Đã đặt lại khối Rubik.');
  },[notify,resetClock,syncCube,updateHistory,updatePlayback]);
  const guideMove=mode==='cfop'&&crossPlayback?.guided?(activeMove??nextGuideMove(crossPlayback)):undefined;
  const focusStage=(crossPlayback?.stage==='all'?crossPlayback.stages?.find(s=>s.end>crossPlayback.completed)?.stage??'pll':cfopStage) as Stage;
  const activePair=mode==='cfop'&&focusStage==='f2l'?crossPlayback?.segments?.find(p=>p.end>crossPlayback.completed):undefined;
  const focusTarget=useMemo(()=>{
    if(mode!=='cfop'||!smartFocus||solved||(!crossPlayback&&busy))return undefined;
    if(!crossPlayback&&focusStage!=='cross'&&!crossEdges(cube).every(e=>e.solved))return undefined;
    if(!crossPlayback&&(focusStage==='oll'||focusStage==='pll')&&!f2lSlots(cube).every(s=>s.solved))return undefined;
    if(!crossPlayback&&focusStage==='pll'&&ollCount(cube)!==9)return undefined;
    return focusTargets(cube,focusStage,activePair?.slot);
  },[mode,smartFocus,solved,crossPlayback,busy,focusStage,cube,activePair?.slot]);
  const changeMode=(next:Mode)=>{
    if(locked.current)return;
    if(next!=='cfop'&&guideRef.current?.guided)updatePlayback(null);
    setMode(next);
  };
  const shuffle=()=>void run(scramble(scrambleCount),'scramble');
  const playFormula=()=>{
    try{void run(relativeMoves(parseMoves(formula)));}catch(e){notify(e instanceof Error?e.message:String(e))}
  };
  const playLesson=()=>void run(relativeMoves(parseMoves(LESSONS[lesson].sequence)));
  useEffect(()=>{
    const handle=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setHelp(false);return}
      if(help||e.repeat||(e.target instanceof HTMLElement&&(e.target.matches('input, textarea, select')||e.target.isContentEditable)))return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)redo();else undo();return}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return}
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const key=e.key.toUpperCase() as MoveSymbol;
      if(MOVE_SYMBOLS.includes(key)){ e.preventDefault();doMove((key+(e.shiftKey?"'":'')) as Move); }
      else if(e.key==='?'){setHelp(true)}
    };
    window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle);
  },[doMove,help,undo,redo]);
  const scrambleCard=<div className="scramble-card"><div className="scramble-header"><div><Shuffle size={16}/><b>Chuỗi xáo trộn</b></div><label title="Số lượt xáo trộn"><select value={scrambleCount} onChange={e=>setScrambleCount(+e.target.value)} disabled={busy}><option value={10}>10 lượt</option><option value={20}>20 lượt</option><option value={25}>25 lượt</option></select><ChevronDown size={13}/></label></div>{scrambleMoves.length?<div className="scramble-sequence">{scrambleMoves.map((m,i)=><span key={i}>{displayMove(toViewMove(m,orientation))}</span>)}</div>:<p>Chưa xáo trộn.</p>}</div>;
  return <div className="app">
    <header className="topbar">
      <div className="brand" title="Hunia Cube · Alpha 0.1.0"><div className="brand-mark"><Box size={20} strokeWidth={2.2}/></div><strong>Hunia<span>Cube</span></strong></div>
      <nav className="mode-tabs" aria-label="Chế độ">
        <button className={mode==='practice'?'mode-tab active':'mode-tab'} aria-pressed={mode==='practice'} onClick={()=>changeMode('practice')}><Box size={16}/>Luyện tập</button>
        <button className={mode==='learn'?'mode-tab active':'mode-tab'} aria-pressed={mode==='learn'} onClick={()=>changeMode('learn')}><BookOpen size={16}/>Học ký hiệu</button>
        <button className={mode==='cfop'?'mode-tab active':'mode-tab'} aria-pressed={mode==='cfop'} onClick={()=>changeMode('cfop')}><Crosshair size={16}/>CFOP</button>
      </nav>
      <div className="header-actions">
        <button className="primary" disabled={busy} onClick={shuffle}><Shuffle size={16}/>Xáo trộn</button>
        <span className="header-divider"/>
        <button className="icon-btn" title="Hướng dẫn và phím tắt" aria-label="Hướng dẫn sử dụng" onClick={()=>setHelp(true)}><CircleHelp size={19}/></button>
        <button className="icon-btn" title="Đổi giao diện" aria-label="Đổi giao diện" onClick={()=>setTheme(t=>t==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}</button>
      </div>
    </header>
    <main className="workspace">
        <div className="studio-grid">
          <section className="studio-left">
            <div className="stage">
              <div className="stage-top">
                <div className={solved&&!busy?'cube-status solved':'cube-status'}><span/>{busy?'Đang xoay':solved?'Đã hoàn thành':'Chưa hoàn thành'}</div>
                <div className="stats">
                  <div title="Số lượt xoay"><History size={15}/><strong>{cursor}<small> lượt</small></strong></div>
                  <div title="Thời gian"><Clock3 size={15}/><strong className="tabular">{formatTime(elapsed)}</strong></div>
                  <div title="Tỷ lệ ô đúng màu"><Crosshair size={15}/><strong>{accuracy}<small>%</small></strong></div>
                </div>
              </div>
              <div className="stage-glow"/>
              <CubeView ref={view} cube={cube} onMove={doWorldMove} onHint={notify} onError={setError} onOrientation={updateOrientation} guideMove={guideMove} guidePair={!smartFocus&&activePair?F2L_SLOTS[activePair.slot]:undefined} smartFocus={focusTarget} dim={focusDim/100}/>
              <div className="stage-tools">
                <button title="Thu nhỏ" aria-label="Thu nhỏ" onClick={()=>view.current?.zoom(1)}><ZoomOut size={19}/></button>
                <button title="Phóng to" aria-label="Phóng to" onClick={()=>view.current?.zoom(-1)}><ZoomIn size={19}/></button>
                <span/>
                <button title="Đặt lại góc nhìn" aria-label="Đặt lại góc nhìn" onClick={()=>view.current?.resetView()}><Crosshair size={19}/></button>
              </div>
              {activeMove&&<div className="stage-bottom"><div className="current-move">{displayMove(toViewMove(activeMove,orientation))}</div></div>}
              {notice&&<div role="status" className="toast">{notice}</div>}
              {error&&<div role="alert" className="error-toast">{error}<button onClick={()=>setError('')} aria-label="Đóng lỗi"><X size={16}/></button></div>}
            </div>
            <div className="transport">
              <div className="transport-left"><button className="secondary" onClick={undo} disabled={busy||cursor===0} title="Ctrl+Z"><RotateCcw size={17}/><span>Hoàn tác</span></button><button className="secondary" onClick={redo} disabled={busy||cursor===history.length} title="Ctrl+Y"><RotateCw size={17}/><span>Làm lại</span></button><button className="secondary" onClick={reset} disabled={busy}><RefreshCw size={17}/><span>Đặt lại</span></button></div>
              <label className="speed"><Gauge size={16}/><span>Tốc độ</span><input type="range" min="1" max="5" value={speed} onChange={e=>setSpeed(+e.target.value)} aria-label="Tốc độ xoay"/><b>{['0.5×','0.75×','1×','1.5×','3×'][speed-1]}</b></label>
            </div>
          </section>
          <aside className="control-panel">
            {mode==='cfop'&&scrambleCard}
            {mode==='cfop'&&<CrossPanel cube={cube} orientation={orientation} playback={crossPlayback} solving={crossSolving} busy={busy} stage={cfopStage} onStage={s=>{if(!locked.current){updatePlayback(null);setCfopStage(s)}}} onSolve={id=>void run([],cfopStage==='pll'?'pll':cfopStage==='oll'?'oll':cfopStage==='f2l'?'f2l':'cross',id)} onGuide={id=>void run([],cfopStage==='pll'?'pll-guide-plan':cfopStage==='oll'?'oll-guide-plan':cfopStage==='f2l'?'f2l-guide-plan':'guide-plan',id)} onSolveAll={()=>void run([],'all')} onNext={()=>void run([],'guide-step')} onPrevious={()=>void run([],'guide-back')} onCancel={()=>{if(!locked.current)updatePlayback(null)}} onFocus={()=>{if(guideMove)view.current?.focusMove(guideMove)}} smartFocus={smartFocus} onSmartFocus={setSmartFocus} focusDim={focusDim} onFocusDim={setFocusDim} focusPulse={focusPulse} onFocusPulse={setFocusPulse} onStandardView={()=>{const grip=guideRef.current?.grip??lastLayerGrip(state.current,lastLayerFront(state.current,orientationRef.current));view.current?.focusMove(grip.F,grip.U)}} onFocusOLL={()=>{const grip=guideRef.current?.grip??lastLayerGrip(state.current,lastLayerFront(state.current,orientationRef.current));view.current?.focusMove(grip.U,grip.B)}}/>}
            {mode==='learn'&&<section className="lesson-card"><div className="panel-kicker"><BookOpen size={15}/> BÀI {lesson+1} / {LESSONS.length}</div><h2>{LESSONS[lesson].title}</h2><p>{LESSONS[lesson].description}</p><div className="lesson-formula">{displayMove(LESSONS[lesson].sequence)}</div><button className="primary lesson-play" disabled={busy} onClick={playLesson}><Play size={15} fill="currentColor"/> Minh họa</button><p className="lesson-tip">{LESSONS[lesson].tip}</p><div className="lesson-nav"><button disabled={lesson===0} aria-label="Bài trước" onClick={()=>setLesson(p=>p-1)}><ChevronLeft size={18}/></button><span>{LESSONS[lesson].subtitle}</span><button disabled={lesson===LESSONS.length-1} aria-label="Bài sau" onClick={()=>setLesson(p=>p+1)}><ChevronRight size={18}/></button></div></section>}
            <div className="panel">
              <div className="panel-tabs"><button className={tab==='turns'?'selected':''} onClick={()=>setTab('turns')}>Thao tác</button><button className={tab==='history'?'selected':''} onClick={()=>setTab('history')}>Lịch sử <span>{history.length}</span></button></div>
              {tab==='turns'?<div className="turns-panel">
                <div className="move-grid">
                  <div className="move-head" title="Ký hiệu luôn theo hướng nhìn hiện tại">Mặt</div><div className="move-head">90°</div><div className="move-head">−90°</div><div className="move-head">180°</div>
                  {MOVE_SYMBOLS.map(symbol=>{
                    const middle=isSlice(symbol);
                    const world=toWorldMove(symbol,orientation);
                    const actualColor=middle?null:centers[orientation[symbol as Face]];
                    const label=middle?SLICE_INFO[symbol].name:FACE_INFO[symbol as Face].name;
                    const detail=actualColor?colorName[actualColor]:label;
                    return <div className="move-row" key={symbol}>
                      <div className="face-label" data-face={symbol} data-world-face={world} title={label+' · '+detail}>
                        <span className={middle?'face-tile middle-tile':'face-tile'} style={actualColor?{background:FACE_INFO[actualColor].color}:undefined}>{symbol}</span><small>{label}</small>
                      </div>
                      {['',"'","2"].map(s=><button key={s} className={activeMove===toWorldMove((symbol+s) as Move,orientation)?'move-btn moving':guideMove===toWorldMove((symbol+s) as Move,orientation)?'move-btn guide-target':'move-btn'} disabled={busy} aria-label={displayMove(symbol+s)} title={detail+' · '+displayMove(symbol+s)} onClick={()=>doMove((symbol+s) as Move)}>{displayMove(symbol+s)}</button>)}
                    </div>;
                  })}
                </div>
              </div>:<div className="history-panel"><div className="history-summary" title="Các ký hiệu được hiển thị theo góc nhìn hiện tại">{cursor} / {history.length} lượt · Theo góc nhìn</div>
              {history.length===0?<div className="empty"><History size={30}/><b>Chưa có lượt xoay</b><span>Thực hiện một thao tác để bắt đầu.</span></div>:<div className="history-list">{history.map((m,i)=><div className={i<cursor?'hist-item':'hist-item inactive'} key={i}><span>{String(i+1).padStart(2,'0')}</span><i className={isSlice(m[0] as MoveSymbol)?'slice-marker':''} style={isSlice(m[0] as MoveSymbol)?undefined:{background:FACE_INFO[centers[m[0] as Face]].color}}/><b>{displayMove(toViewMove(m,orientation))}</b>{i===cursor-1&&<span className="history-current">Hiện tại</span>}</div>)}</div>}
              </div>}
              <div className="formula-area"><label htmlFor="formula">Công thức</label><div className="formula-input"><input id="formula" value={formula} placeholder="R U R' U' · r M x" onChange={e=>setFormula(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')playFormula()}}/><button disabled={busy||!formula.trim()} onClick={playFormula} title="Chạy công thức" aria-label="Chạy công thức"><Play size={17} fill="currentColor"/></button></div></div>
            </div>
            {mode!=='cfop'&&scrambleCard}
          </aside>
        </div>
    </main>
    {help&&<div className="overlay" onClick={()=>setHelp(false)}><section className="modal" role="dialog" aria-modal="true" aria-label="Hướng dẫn" onClick={e=>e.stopPropagation()}><button className="modal-close icon-btn" onClick={()=>setHelp(false)} aria-label="Đóng"><X size={20}/></button><h2>Điều khiển Rubik</h2><p>R, L, U, D, F, B, M, E, S luôn tương ứng với hướng nhìn hiện tại. Màu mặt tự đổi khi xoay góc nhìn.</p><h3>Chuột</h3><div className="shortcut"><span>Kéo ô màu trên khối</span><b>Xoay lớp tương ứng</b></div><div className="shortcut"><span>Kéo nền, chuột phải, Shift + kéo</span><b>Xoay góc nhìn</b></div><div className="shortcut"><span>Cuộn chuột</span><b>Phóng / thu</b></div><h3>Bàn phím</h3><div className="shortcut"><span>Xoay mặt 90° theo góc nhìn</span><kbd>R L U D F B M E S</kbd></div><div className="shortcut"><span>Xoay mặt −90°</span><kbd>Shift + phím mặt</kbd></div><div className="shortcut"><span>Hoàn tác / làm lại</span><kbd>Ctrl+Z / Ctrl+Y</kbd></div><button className="primary modal-done" onClick={()=>setHelp(false)}>Đã hiểu</button></section></div>}
  </div>
}
