import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FACE_INFO, axisMove, moveInfo, type Axis, type Cube, type Cubie, type Move, type Vec } from './engine';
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
    this.root.clear();this.pieces.clear();this.stickers=[];
    for(const c of cube){
      const g=new THREE.Group(); g.position.set(...c.pos.map(v=>v*SPACING) as Vec);
      const body=new THREE.Mesh(this.bodyGeo,this.bodyMat);g.add(body);
      for(const s of c.stickers){
        const normal=new THREE.Vector3(...s.normal);
        const mesh=new THREE.Mesh(this.stickerGeo,this.materials[s.color]);
        mesh.position.copy(normal).multiplyScalar(.493);mesh.quaternion.setFromUnitVectors(FRONT,normal);
        mesh.userData={cubie:c,normal:s.normal};g.add(mesh);this.stickers.push(mesh);
      }
      this.root.add(g);this.pieces.set(c.id,g);
    }
    this.render();
  }
  resetView(){this.dist=9.7;this.resetOrientation();this.render();}
  zoom(direction:number){this.dist=THREE.MathUtils.clamp(this.dist+direction*.65,6.2,13);this.render()}
  animate(move:Move,next:Cube,ms:number):Promise<void>{
    if(this.disposeFlag)return Promise.reject(new Error('3D view disposed'));
    if(this.busy)return Promise.reject(new Error('Khối đang xoay'));
    this.busy=true;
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
    this.disposeFlag=true;cancelAnimationFrame(this.frame);this.animReject?.();this.resize.disconnect();
    const el=this.renderer.domElement;
    el.removeEventListener('pointerdown',this.down);el.removeEventListener('pointermove',this.move);
    el.removeEventListener('pointerup',this.up);el.removeEventListener('pointercancel',this.up);el.removeEventListener('lostpointercapture',this.up);
    el.removeEventListener('wheel',this.wheel);el.removeEventListener('contextmenu',this.context);
    this.bodyGeo.dispose();this.stickerGeo.dispose();this.bodyMat.dispose();Object.values(this.materials).forEach(m=>m.dispose());
    this.renderer.dispose();el.remove();
  }
}
export interface CubeHandle{ animate:(move:Move,next:Cube,ms:number)=>Promise<void>; setCube:(cube:Cube)=>void;resetView:()=>void;zoom:(dir:number)=>void }
interface Props{ cube:Cube; onMove:(move:Move)=>void; onHint:(s:string)=>void; onError:(s:string)=>void; onOrientation:(o:ViewOrientation)=>void }
export const CubeView=forwardRef<CubeHandle,Props>(function CubeView({cube,onMove,onHint,onError,onOrientation},ref){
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
  useImperativeHandle(ref,()=>({
    animate:(move,next,ms)=>scene.current?.animate(move,next,ms)??Promise.reject(new Error('WebGL không khả dụng')),
    setCube:c=>scene.current?.setCube(c),
    resetView:()=>scene.current?.resetView(),
    zoom:dir=>scene.current?.zoom(dir),
  }),[]);
  return <div ref={host} className="cube-canvas" />;
});
