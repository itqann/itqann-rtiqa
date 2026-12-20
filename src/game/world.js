import * as THREE from "three";
import { ITEMS, STATION, WORLD_LIMIT } from "../core/mission.js";

export function createWorld(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fcbd8);
  scene.fog = new THREE.Fog(0x9fcbd8, 44, 100);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x9fcbd8);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.append(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");
  scene.add(new THREE.HemisphereLight(0xe8faff, 0x526650, 2));
  const sun = new THREE.DirectionalLight(0xffe5b5, 2.5);
  sun.position.set(-15, 30, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 0.5, far: 70 });
  scene.add(sun);

  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...extra });
  const mesh = (geometry, color, x, y, z, parent = scene, extra = {}) => {
    const item = new THREE.Mesh(geometry, material(color, extra));
    item.position.set(x, y, z);
    item.castShadow = true;
    item.receiveShadow = true;
    parent.add(item);
    return item;
  };
  const box = (w,h,d,color,x,y,z,parent=scene,extra={}) => mesh(new THREE.BoxGeometry(w,h,d),color,x,y,z,parent,extra);
  const ground = box(58, 0.3, 58, 0x86aa78, 0,-0.15,0);
  ground.castShadow = false;
  const field = box(40, 0.15, 40, 0xbacb9a, 0,0.075,0);
  field.castShadow = false;
  const path = box(3.3, 0.09, 39, 0xd5d0bc, 0,0.2,0); path.castShadow=false;
  const crossing = box(39,0.09,3,0xd5d0bc,0,0.2,0); crossing.castShadow=false;
  for (let i=-18;i<=18;i+=3) {
    box(0.18,0.03,0.65,0xf8f2d4,0,0.26,i).castShadow=false;
  }
  // Trees and distant buildings remain outside the walkable training square.
  for (let i=-26;i<=26;i+=5) {
    for (const [x,z] of [[i,-25],[i,25],[-25,i],[25,i]]) {
      mesh(new THREE.CylinderGeometry(.15,.23,1.6,7),0x735942,x,.8,z);
      mesh(new THREE.ConeGeometry(1.2,2.5,7),0x4b8061,x,2.4,z);
      mesh(new THREE.ConeGeometry(.85,1.8,7),0x659b6c,x,3.5,z);
    }
  }
  const windows = [];
  for (let i=0;i<8;i++) {
    const x=-24+i*7, h=3+(i*3%7), z=-32-(i%2)*4;
    box(5,h,5,[0x75949c,0xe3d2ad,0xa3b5a8][i%3],x,h/2,z);
    box(5.4,.25,5.4,0x566e70,x,h+.1,z);
    for(let y=1;y<h-.4;y+=1.2) for(let j=-1;j<=1;j++){
      const win=box(.72,.62,.07,0x455b64,x+j*1.3,y,z+2.54);
      windows.push(win.material);
    }
  }
  // Station: the platform is accessible from all sides, with an abstract science console.
  box(5,.25,4.4,0x647d83,STATION.x,.14,STATION.z);
  box(2.8,1.7,.8,0x38555c,0,1.0,STATION.z-1.4);
  box(2.35,.95,.1,0x8ac5b0,0,1.15,STATION.z-.95);
  const lamp=mesh(new THREE.SphereGeometry(.38,16,12),0xe7a85a,0,2.13,STATION.z-1.4,scene,{emissive:0xe7a85a,emissiveIntensity:.6});
  const ring=mesh(new THREE.TorusGeometry(2.25,.055,8,40),0x6effd5,0,.31,STATION.z,scene,{emissive:0x32a997,emissiveIntensity:.6});
  ring.rotation.x=-Math.PI/2;
  const pickups = new Map();
  for(const item of ITEMS){
    const group=new THREE.Group(); group.position.set(item.x,.92,item.z); scene.add(group);
    if(item.id==="notebook"){
      box(.85,.18,.7,item.color,0,0,0,group);
      box(.62,.04,.58,0xf6f0da,0,.11,0,group);
      box(.12,.23,.73,0x206963,-.37,0,0,group);
    } else if(item.id==="pencil"){
      const pencil=mesh(new THREE.CylinderGeometry(.085,.085,1.1,6),item.color,0,0,0,group);
      pencil.rotation.z=Math.PI/3;
      const tip=mesh(new THREE.ConeGeometry(.085,.27,6),0xe5d2ac,-.58,.34,0,group);
      tip.rotation.z=Math.PI/3;
    } else if(item.id==="battery"){
      box(.6,.75,.48,item.color,0,0,0,group); box(.13,.11,.14,0xf0e9d1,0,.42,0,group);
    } else {
      mesh(new THREE.TorusGeometry(.31,.075,8,26),item.color,0,0,0,group);
      box(.1,.22,.1,0xffcf92,.34,.08,0,group);
    }
    const marker=mesh(new THREE.TorusGeometry(.78,.06,8,26),item.color,item.x,.28,item.z,scene,{emissive:item.color,emissiveIntensity:.25});
    marker.rotation.x=-Math.PI/2;
    pickups.set(item.id,{group,marker});
  }
  const player=new THREE.Group(); scene.add(player);
  const torso=box(.65,.9,.42,0x266d81,0,1.02,0,player);
  const head=mesh(new THREE.SphereGeometry(.28,16,12),0xd8996a,0,1.71,0,player);
  mesh(new THREE.SphereGeometry(.29,12,8,0,Math.PI*2,0,Math.PI*.52),0x3b3130,0,1.75,0,player);
  box(.54,.62,.26,0xd7a449,0,1.02,.31,player);
  const legs=[box(.24,.62,.27,0x304a57,-.19,.31,0,player),box(.24,.62,.27,0x304a57,.19,.31,0,player)];
  const arms=[box(.22,.65,.24,0xd8996a,-.43,1.01,0,player),box(.22,.65,.24,0xd8996a,.43,1.01,0,player)];
  void torso; void head;
  const desired=new THREE.Vector3();
  let heading=0, last=null, lit=false;
  const resize=()=>{
    const width=Math.max(1,container.clientWidth), height=Math.max(1,container.clientHeight);
    camera.aspect=width/height; camera.updateProjectionMatrix(); renderer.setSize(width,height);
  };
  const observer=new ResizeObserver(resize); observer.observe(container); resize();
  function render(state,time){
    player.position.set(state.position.x,.24,state.position.z);
    let moving=false;
    if(last){
      const dx=state.position.x-last.x,dz=state.position.z-last.z;
      moving=Math.hypot(dx,dz)>.001;
      if(moving) heading=Math.atan2(-dx,-dz);
    }
    last={...state.position}; player.rotation.y=heading;
    const swing=moving?Math.sin(time*0.012)*.42:0;
    legs[0].rotation.x=swing; legs[1].rotation.x=-swing; arms[0].rotation.x=-swing; arms[1].rotation.x=swing;
    for(const item of ITEMS){
      const view=pickups.get(item.id);
      view.group.visible=view.marker.visible=!state.inventory.includes(item.id);
      view.group.rotation.y=time*.001;
      view.group.position.y=1+Math.sin(time*.003+item.x)*.15;
    }
    if(lit!==state.complete){
      lit=state.complete;
      for(const mat of windows){mat.color.setHex(lit?0xffe7a1:0x455b64);mat.emissive.setHex(lit?0xffc957:0x000000);mat.emissiveIntensity=lit?.6:0;}
      lamp.material.color.setHex(lit?0x7cffc5:0xe7a85a);
      lamp.material.emissive.setHex(lit?0x7cffc5:0xe7a85a);
    }
    desired.set(state.position.x,13,state.position.z+13);
    if(time<0)camera.position.copy(desired);else camera.position.lerp(desired,.14);
    camera.lookAt(state.position.x,0,state.position.z-1);
    renderer.render(scene,camera);
  }
  void WORLD_LIMIT;
  return {render,dispose(){observer.disconnect(); scene.traverse(obj=>{if(obj.isMesh){obj.geometry.dispose();obj.material.dispose();}});renderer.dispose();renderer.domElement.remove();}};
}
