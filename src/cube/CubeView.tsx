import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FACE_INFO, axisMove, moveInfo, type Axis, type Cube, type Cubie, type Face, type Move, type Vec } from './engine';
import type { FocusTarget } from '../solver/focus';
import { closestOrientation, DEFAULT_ORIENTATION, type ViewOrientation } from './orientation';

const SPACING=1.014;
const AXES=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)];
const FRONT=new THREE.Vector3(0,0,1);
function stickerGeometry(){
  const h=.429,r=.075;
  const s=new THREE.Shape();
  s.moveTo(-h+r,-h);s.lineTo(h-r,-h);s.quadraticCurveTo(h,-h,h,-h+r);
  s.lineTo(h,h-r);s.quadraticCurveTo(h,h,h-r,h);s.lineTo(-h+r,h);
  s.quadraticCurveTo(-h,h,-h,h-r);s.lineTo(-h,-h+r);s.quadraticCurveTo(-h,-h,-h+r,-h);
  return new THREE.ShapeGeometry(s,12);
}
function guideBorderGeometry(){
  const outer=.468,inner=.434;
  const shape=new THREE.Shape();
  shape.moveTo(-outer,-outer);shape.lineTo(outer,-outer);shape.lineTo(outer,outer);shape.lineTo(-outer,outer);shape.closePath();
  const hole=new THREE.Path();
  hole.moveTo(-inner,-inner);hole.lineTo(-inner,inner);hole.lineTo(inner,inner);hole.lineTo(inner,-inner);hole.closePath();
  shape.holes.push(hole);
  return new THREE.ShapeGeometry(shape);
}
interface Hit { cubie: Cubie; normal: Vec; point: THREE.Vector3 }
interface Drag { x:number; y:number; lastX:number; lastY:number; hit:Hit|null; moved:boolean }

class CubeScene {
  private scene=new THREE.Scene();
  private camera=new THREE.PerspectiveCamera(34,1,0.1,50);
  private renderer:THREE.WebGLRenderer;
  private root=new THREE.Group();
  private raycaster=new THREE.Raycaster();
  private bodyGeo=new RoundedBoxGeometry(.967,.967,.967,4,.078);
  private stickerGeo=stickerGeometry();
  private bodyMat=new THREE.MeshStandardMaterial({color:'#17191d',roughness:.44,metalness:.04});
  // The stickers are color references for learning: preserve their exact sRGB
  // palette in every orientation, independently of directional light and ACES.
  // Only the rounded plastic body receives scene lighting and reflections.
  private materials=Object.fromEntries(Object.entries(FACE_INFO).map(([f,info])=>[f,new THREE.MeshBasicMaterial({color:info.color,toneMapped:false})]));
  private guide:Move|undefined;
  private focus:FocusTarget|undefined;
  private dim=.5;
  private focusFrame=0;
  private pulseTimer:number|undefined;
  private focusBorders:THREE.Mesh[]=[];
  private focusMat=new THREE.MeshBasicMaterial({color:'#e0fff0',toneMapped:false,side:THREE.DoubleSide});
  private slotMat=new THREE.MeshBasicMaterial({color:'#a3e635',toneMapped:false,side:THREE.DoubleSide,transparent:true,opacity:.8});
  private pulseMat=new THREE.MeshBasicMaterial({color:'#a3e635',toneMapped:false,side:THREE.DoubleSide});
  private pulseIds=new Set<string>();
  private pair:readonly Face[]|undefined;
  private pairMarkers:THREE.Group[]=[];
  private markerGeo=new THREE.CircleGeometry(.086,24);
  private markerDark=new THREE.MeshBasicMaterial({color:'#17191d',toneMapped:false});
  private markerColor=new THREE.MeshBasicMaterial({color:'#f15be8',toneMapped:false});
  private guideBorderGeo=guideBorderGeometry();
  private guideMat=new THREE.MeshBasicMaterial({color:'#19d5ed',toneMapped:false,side:THREE.DoubleSide});
  private guideBorders:THREE.Mesh[]=[];
  private guideArrow:THREE.Group|null=null;
  private pieces=new Map<string,THREE.Group>();
  private stickers:THREE.Mesh[]=[];
  private cube:Cube;
  private resize:ResizeObserver;
  // The camera's local axes define the user's view of the cube. Quaternion orbit
  // allows all 24 cube orientations, including turning past the top/bottom.
  private rotation=new THREE.Quaternion();
  private orientation=DEFAULT_ORIENTATION;
  private dist=9.7;
  private drag:Drag|null=null;
  private busy=false;
  private disposeFlag=false;
  private frame=0;
  private animReject: (()=>void)|null=null;
  private onMove:(m:Move)=>void;
  private onHint:(s:string)=>void;
  private onOrientation:(o:ViewOrientation)=>void;
  constructor(private host:HTMLDivElement,cube:Cube,onMove:(m:Move)=>void,onHint:(s:string)=>void,onOrientation:(o:ViewOrientation)=>void) {
    this.cube=cube; this.onMove=onMove; this.onHint=onHint; this.onOrientation=onOrientation;
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'default'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    this.renderer.setClearColor(0,0);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.0;
    this.renderer.domElement.setAttribute('aria-label','Khối Rubik 3D, kéo chuột để tương tác');
    this.renderer.domElement.style.touchAction='none';
    host.appendChild(this.renderer.domElement);
    this.scene.add(this.root,new THREE.HemisphereLight('#eff9ff','#545b70',1.65));
    const key=new THREE.DirectionalLight('#fff8e9',2.4); key.position.set(4,7,6); this.scene.add(key);
    const rim=new THREE.DirectionalLight('#81b9ff',1.1); rim.position.set(-6,2,-3); this.scene.add(rim);
    this.resize=new ResizeObserver(()=>this.fit()); this.resize.observe(host);
    this.resetOrientation(); this.setCube(cube); this.fit();
    const el=this.renderer.domElement;
    el.addEventListener('pointerdown',this.down);
    el.addEventListener('pointermove',this.move);
    el.addEventListener('pointerup',this.up);
    el.addEventListener('pointercancel',this.up);
    el.addEventListener('lostpointercapture',this.up);
    el.addEventListener('wheel',this.wheel,{passive:false});
    el.addEventListener('contextmenu',this.context);
  }
  private fit(){
    const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);
    this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.render();
  }
  private cameraUpdate(){
    this.camera.position.set(0,0,this.dist).applyQuaternion(this.rotation);
    this.camera.quaternion.copy(this.rotation);this.camera.updateMatrixWorld();
  }
  private reportOrientation(){
    const [right,up,front]=AXES.map(a=>a.clone().applyQuaternion(this.rotation).toArray() as Vec);
    const next=closestOrientation(right,up,front,this.orientation);
    if(next!==this.orientation){this.orientation=next;this.onOrientation(next)}
  }
  private resetOrientation(){
    const yaw=.63,pitch=.48;
    this.camera.position.set(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw));
    this.camera.up.set(0,1,0);this.camera.lookAt(0,0,0);
    this.rotation.copy(this.camera.quaternion).normalize();
    this.reportOrientation();
  }
  private render(){if(this.disposeFlag)return;this.cameraUpdate();this.renderer.render(this.scene,this.camera)}
  setCube(cube:Cube){
    this.cube=cube;
    cancelAnimationFrame(this.focusFrame);
    const brightness=new Map(this.stickers.map(s=>[s.userData.key,s.userData.brightness as number]));
    for(const s of this.stickers)(s.material as THREE.Material).dispose();
    this.root.clear();this.pieces.clear();this.stickers=[];this.guideBorders=[];this.pairMarkers=[];this.focusBorders=[];
    for(const c of cube){
      const g=new THREE.Group(); g.position.set(...c.pos.map(v=>v*SPACING) as Vec);
      const body=new THREE.Mesh(this.bodyGeo,this.bodyMat);g.add(body);
      for(const s of c.stickers){
        const normal=new THREE.Vector3(...s.normal);
        const mesh=new THREE.Mesh(this.stickerGeo,this.materials[s.color].clone());
        mesh.position.copy(normal).multiplyScalar(.493);mesh.quaternion.setFromUnitVectors(FRONT,normal);
        mesh.userData={cubie:c,normal:s.normal,color:s.color,key:c.id+":"+s.color,brightness:brightness.get(c.id+":"+s.color)??1};g.add(mesh);this.stickers.push(mesh);
      }
      this.root.add(g);this.pieces.set(c.id,g);
    }
    this.refreshGuide();this.refreshPair();this.refreshFocus();this.render();
  }
  private refreshFocus(){
    cancelAnimationFrame(this.focusFrame);
    for(const b of this.focusBorders)b.removeFromParent();
    this.focusBorders=[];
    const ids=new Set(this.focus?.ids??[]),active=ids.size>0;
    const slots=this.focus?.slotPositions??[];
    const targets=this.stickers.map(sticker=>{
      const c=sticker.userData.cubie as Cubie;
      const selected=ids.has(c.id),pulse=this.pulseIds.has(c.id);
      if(selected||pulse){
        const border=new THREE.Mesh(this.guideBorderGeo,pulse?this.pulseMat:this.focusMat);
        border.position.copy(sticker.position).addScaledVector(new THREE.Vector3(...sticker.userData.normal as Vec),.008);
        border.quaternion.copy(sticker.quaternion);border.scale.setScalar(.96);
        sticker.parent?.add(border);this.focusBorders.push(border);
      }
      return {sticker,from:sticker.userData.brightness as number,to:active&&!selected&&!pulse?1-this.dim:1};
    });
    // Slot outlines live in the fixed cube frame, not on the pieces occupying
    // that slot. They remain stationary while an animated layer moves.
    for(const p of slots)for(let axis=0;axis<3;axis++){
      if(!p[axis])continue;
      const n=AXES[axis].clone().multiplyScalar(p[axis]);
      const border=new THREE.Mesh(this.guideBorderGeo,this.slotMat);
      border.position.set(...p.map(v=>v*SPACING) as Vec).addScaledVector(n,.508);
      border.quaternion.setFromUnitVectors(FRONT,n);
      border.scale.setScalar(1.03);this.root.add(border);this.focusBorders.push(border);
    }
    const start=performance.now();
    const tick=(now:number)=>{
      if(this.disposeFlag)return;
      const t=Math.min(1,(now-start)/200),ease=t*t*(3-2*t);
      for(const {sticker,from,to} of targets){
        const brightness=from+(to-from)*ease;
        sticker.userData.brightness=brightness;
        (sticker.material as THREE.MeshBasicMaterial).color.copy(this.materials[sticker.userData.color].color).convertLinearToSRGB().multiplyScalar(brightness).convertSRGBToLinear();
      }
      this.render();
      if(t<1)this.focusFrame=requestAnimationFrame(tick);
    };
    if(targets.some(t=>Math.abs(t.from-t.to)>.001))tick(start);
    else tick(start+200);
  }
  setFocus(focus:FocusTarget|undefined,dim:number){
    const same=JSON.stringify(this.focus)===JSON.stringify(focus)&&this.dim===dim;
    if(same)return;
    this.focus=focus;this.dim=dim;this.refreshFocus();
  }
  pulse(ids:string[]){
    window.clearTimeout(this.pulseTimer);
    this.pulseIds=new Set(ids);
    this.refreshFocus();
    this.pulseTimer=window.setTimeout(()=>{this.pulseIds.clear();this.refreshFocus()},260);
  }
  private clearArrow(){
    if(!this.guideArrow)return;
    this.scene.remove(this.guideArrow);
    this.guideArrow.traverse(obj=>{if(obj instanceof THREE.Mesh)obj.geometry.dispose()});
    this.guideArrow=null;
  }
  private refreshGuide(){
    for(const border of this.guideBorders)border.removeFromParent();
    this.guideBorders=[];this.clearArrow();
    if(!this.guide)return;
    const {axis,layer,quarter}=moveInfo(this.guide);
    if(!layer)return;
    for(const sticker of this.stickers){
      const cubie=sticker.userData.cubie as Cubie;
      if(cubie.pos[axis]!==layer)continue;
      const border=new THREE.Mesh(this.guideBorderGeo,this.guideMat);
      border.position.copy(sticker.position).addScaledVector(new THREE.Vector3(...sticker.userData.normal as Vec),.004);
      border.quaternion.copy(sticker.quaternion);
      sticker.parent?.add(border);this.guideBorders.push(border);
    }
    // Ring and arrowhead in the actual face plane, oriented by the signed
    // turn about its outward normal. No sticker colors are altered.
    const normal=AXES[axis].clone().multiplyScalar(layer);
    const direction=Math.sign(quarter*layer);
    const sweep=Math.abs(quarter)===2?Math.PI:Math.PI*.65;
    const start=Math.PI*.17,end=start+direction*sweep,r=1.73;
    const group=new THREE.Group();
    group.add(new THREE.Mesh(new THREE.RingGeometry(r-.045,r+.045,48,1,Math.min(start,end),sweep),this.guideMat));
    const radial=new THREE.Vector2(Math.cos(end),Math.sin(end));
    const tangent=new THREE.Vector2(-radial.y,radial.x).multiplyScalar(direction);
    const center=radial.clone().multiplyScalar(r);
    const tip=center.clone().addScaledVector(tangent,.23);
    const base=center.clone().addScaledVector(tangent,-.11);
    const left=base.clone().addScaledVector(radial,.14),right=base.clone().addScaledVector(radial,-.14);
    const head=new THREE.Shape();head.moveTo(tip.x,tip.y);head.lineTo(left.x,left.y);head.lineTo(right.x,right.y);head.closePath();
    group.add(new THREE.Mesh(new THREE.ShapeGeometry(head),this.guideMat));
    group.position.copy(normal).multiplyScalar(SPACING+.555);
    group.quaternion.setFromUnitVectors(FRONT,normal);
    group.visible=!this.busy;
    this.scene.add(group);this.guideArrow=group;
  }
  setGuide(move:Move|undefined){
    if(this.guide===move)return;
    this.guide=move;this.refreshGuide();this.render();
  }
  private refreshPair(){
    for(const marker of this.pairMarkers)marker.removeFromParent();
    this.pairMarkers=[];
    if(!this.pair)return;
    const colors=this.pair;
    for(const sticker of this.stickers){
      const c=sticker.userData.cubie as Cubie;
      const hasPair=colors.every(f=>c.stickers.some(s=>s.color===f));
      const isTarget=hasPair&&(c.stickers.length===2||(c.stickers.length===3&&c.stickers.some(s=>s.color==='U')));
      if(!isTarget)continue;
      const group=new THREE.Group();
      group.position.set(.30,.30,.006);
      const base=new THREE.Mesh(this.markerGeo,this.markerDark);
      const dot=new THREE.Mesh(this.markerGeo,this.markerColor);
      dot.scale.setScalar(.72);dot.position.z=.002;
      group.add(base,dot);sticker.add(group);this.pairMarkers.push(group);
    }
  }
  setPair(pair:readonly Face[]|undefined){
    if(this.pair===pair)return;
    this.pair=pair;this.refreshPair();this.render();
  }
  focusMove(move:Move,upFace?:Face){
    if(this.busy)return;
    const {axis,layer}=moveInfo(move);
    if(!layer)return;
    const normal=AXES[axis].clone().multiplyScalar(layer);
    const up=upFace?AXES[moveInfo(upFace).axis].clone().multiplyScalar(moveInfo(upFace).layer):axis===1?new THREE.Vector3(0,0,-1):new THREE.Vector3(0,1,0);
    const right=up.clone().cross(normal).normalize();
    this.camera.position.copy(normal).addScaledVector(up,.22).addScaledVector(right,.25).normalize();
    this.camera.up.copy(up);this.camera.lookAt(0,0,0);
    this.rotation.copy(this.camera.quaternion).normalize();this.reportOrientation();this.render();
  }
  resetView(){this.dist=9.7;this.resetOrientation();this.render();}
  zoom(direction:number){this.dist=THREE.MathUtils.clamp(this.dist+direction*.65,6.2,13);this.render()}
  animate(move:Move,next:Cube,ms:number):Promise<void>{
    if(this.disposeFlag)return Promise.reject(new Error('3D view disposed'));
    if(this.busy)return Promise.reject(new Error('Khối đang xoay'));
    this.busy=true;if(this.guideArrow)this.guideArrow.visible=false;
    const {axis,layer,quarter}=moveInfo(move);
    const pivot=new THREE.Group();this.root.add(pivot);
    this.scene.updateMatrixWorld(true);
    for(const c of this.cube.filter(c=>c.pos[axis]===layer)){
      const piece=this.pieces.get(c.id);if(piece)pivot.attach(piece);
    }
    const target=quarter*Math.PI/2;
    return new Promise((resolve,reject)=>{
      this.animReject=()=>reject(new Error('3D view disposed'));
      const start=performance.now();
      const tick=(now:number)=>{
        if(this.disposeFlag)return;
        const p=Math.min(1,(now-start)/Math.max(1,ms));
        const ease= p<.5? 4*p*p*p : 1-Math.pow(-2*p+2,3)/2;
        pivot.rotation.set(axis===0?target*ease:0,axis===1?target*ease:0,axis===2?target*ease:0);
        if(p<1){this.render();this.frame=requestAnimationFrame(tick)}
        else{
          this.busy=false;this.animReject=null;this.setCube(next);resolve();
        }
      };
      this.frame=requestAnimationFrame(tick);
    });
  }
  private screen(v:THREE.Vector3){
    const p=v.clone().project(this.camera);return new THREE.Vector2(p.x*this.host.clientWidth*.5,-p.y*this.host.clientHeight*.5);
  }
  private hit(e:PointerEvent):Hit|null {
    if(this.busy)return null;
    const r=this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),this.camera);
    const hit=this.raycaster.intersectObjects(this.stickers,false)[0];
    if(!hit)return null;
    return {cubie:hit.object.userData.cubie,normal:hit.object.userData.normal,point:hit.point};
  }
  private down=(e:PointerEvent)=>{
    if(this.drag||e.button>2)return;
    const isOrbit=e.button!==0 || e.altKey || e.shiftKey;
    const hit=isOrbit?null:this.hit(e);
    if(this.busy&&!isOrbit)return;
    this.drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,hit,moved:false};
    this.renderer.domElement.setPointerCapture(e.pointerId);this.renderer.domElement.style.cursor='grabbing';
  }
  private move=(e:PointerEvent)=>{
    const d=this.drag;if(!d)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(d.hit){
      if(d.moved||Math.hypot(dx,dy)<18)return;
      d.moved=true;
      const n=new THREE.Vector3(...d.hit.normal),p=d.hit.point,drag=new THREE.Vector2(dx,dy).normalize();
      const directions=AXES.flatMap((a,i)=>{
        if(Math.abs(n.dot(a))>.5)return [];
        const t=this.screen(p.clone().add(a.clone().multiplyScalar(.5))).sub(this.screen(p)).normalize();
        return [{i,score:t.dot(drag)}];
      }).sort((a,b)=>Math.abs(b.score)-Math.abs(a.score));
      const choice=directions[0];if(!choice)return;
      const tangent=AXES[choice.i].clone().multiplyScalar(Math.sign(choice.score));
      // n × tangent gives angular rotation around the corresponding world axis.
      const axisVector=n.clone().cross(tangent);
      const axis=axisVector.toArray().findIndex(v=>Math.abs(v)>.5) as Axis;
      const layer=d.hit.cubie.pos[axis],q=Math.sign(axisVector.getComponent(axis));
      const move=axisMove(axis,layer,q);
      if(move)this.onMove(move);
      else this.onHint('Kéo theo hàng hoặc cột để xoay lớp.');
    }else{
      const yaw=-(e.clientX-d.lastX)*.008,pitch=-(e.clientY-d.lastY)*.008;
      this.rotation.multiply(new THREE.Quaternion().setFromAxisAngle(AXES[1],yaw));
      this.rotation.multiply(new THREE.Quaternion().setFromAxisAngle(AXES[0],pitch)).normalize();
      d.lastX=e.clientX;d.lastY=e.clientY;this.reportOrientation();this.render();
    }
  };
  private up=()=>{this.drag=null;this.renderer.domElement.style.cursor='grab'};
  private wheel=(e:WheelEvent)=>{e.preventDefault();this.dist=THREE.MathUtils.clamp(this.dist+e.deltaY*.007,6.2,13);this.render()};
  private context=(e:MouseEvent)=>e.preventDefault();
  dispose(){
    this.disposeFlag=true;cancelAnimationFrame(this.frame);cancelAnimationFrame(this.focusFrame);window.clearTimeout(this.pulseTimer);this.animReject?.();this.resize.disconnect();
    const el=this.renderer.domElement;
    el.removeEventListener('pointerdown',this.down);el.removeEventListener('pointermove',this.move);
    el.removeEventListener('pointerup',this.up);el.removeEventListener('pointercancel',this.up);el.removeEventListener('lostpointercapture',this.up);
    el.removeEventListener('wheel',this.wheel);el.removeEventListener('contextmenu',this.context);
    this.clearArrow();for(const s of this.stickers)(s.material as THREE.Material).dispose();this.focusMat.dispose();this.slotMat.dispose();this.pulseMat.dispose();this.markerGeo.dispose();this.markerDark.dispose();this.markerColor.dispose();this.guideBorderGeo.dispose();this.guideMat.dispose();this.bodyGeo.dispose();this.stickerGeo.dispose();this.bodyMat.dispose();Object.values(this.materials).forEach(m=>m.dispose());
    this.renderer.dispose();el.remove();
  }
}
export interface CubeHandle{ animate:(move:Move,next:Cube,ms:number)=>Promise<void>; setCube:(cube:Cube)=>void;resetView:()=>void;zoom:(dir:number)=>void;focusMove:(move:Move,upFace?:Face)=>void; pulse:(ids:string[])=>void }
interface Props{ cube:Cube; onMove:(move:Move)=>void; onHint:(s:string)=>void; onError:(s:string)=>void; onOrientation:(o:ViewOrientation)=>void; guideMove?:Move; guidePair?:readonly Face[]; smartFocus?:FocusTarget; dim:number }
export const CubeView=forwardRef<CubeHandle,Props>(function CubeView({cube,onMove,onHint,onError,onOrientation,guideMove,guidePair,smartFocus,dim},ref){
  const host=useRef<HTMLDivElement>(null),scene=useRef<CubeScene|null>(null);
  const handlers=useRef({onMove,onHint,onError,onOrientation});handlers.current={onMove,onHint,onError,onOrientation};
  const initial=useRef(cube);
  useEffect(()=>{
    if(!host.current)return;
    try{
      scene.current=new CubeScene(host.current,initial.current,(m)=>handlers.current.onMove(m),(s)=>handlers.current.onHint(s),(o)=>handlers.current.onOrientation(o));
    }catch(e){handlers.current.onError('Không khởi tạo được WebGL. Hãy kiểm tra driver đồ họa và bật tăng tốc phần cứng. '+String(e));}
    return()=>{scene.current?.dispose();scene.current=null};
  },[]);
  useEffect(()=>{scene.current?.setGuide(guideMove)},[guideMove]);
  useEffect(()=>{scene.current?.setPair(guidePair)},[guidePair]);
  useEffect(()=>{scene.current?.setFocus(smartFocus,dim)},[smartFocus,dim]);
  useImperativeHandle(ref,()=>({
    animate:(move,next,ms)=>scene.current?.animate(move,next,ms)??Promise.reject(new Error('WebGL không khả dụng')),
    setCube:c=>scene.current?.setCube(c),
    resetView:()=>scene.current?.resetView(),
    zoom:dir=>scene.current?.zoom(dir),
    focusMove:(move,upFace)=>scene.current?.focusMove(move,upFace),
    pulse:ids=>scene.current?.pulse(ids),
  }),[]);
  return <div ref={host} className="cube-canvas" />;
});
