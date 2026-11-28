import * as THREE from 'three';
import {createCharacter} from './character.js';
import {PAPER_POSES} from './catalog.js';
const items=[['jump','开心'],...Object.entries(PAPER_POSES).slice(0,4).map(([id,p])=>[id,p.label]),['run','快跑'],...Object.entries(PAPER_POSES).slice(4).map(([id,p])=>[id,p.label])];
const host=document.getElementById('gallery'),cards=document.getElementById('cards');
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0x102953,1);renderer.toneMapping=THREE.ACESFilmicToneMapping;host.prepend(renderer.domElement);
let angle='front';
const entries=items.map(([id,label])=>{
  const link=document.createElement('a');link.className='card';link.href=`./studio.html?pose=${id}`;link.setAttribute('aria-label',`编辑${label}人物`);
  const view=document.createElement('div');view.className='viewport';const caption=document.createElement('footer');caption.append(document.createTextNode(label));const hint=document.createElement('span');hint.textContent='编辑 ↗';caption.append(hint);link.append(view,caption);cards.append(link);
  const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight(0xdceaff,0x284477,2.5));
  const light=new THREE.DirectionalLight(0xffebcf,3);light.position.set(-3,6,5);scene.add(light);const fill=new THREE.DirectionalLight(0x9ebeff,1.2);fill.position.set(4,3,-3);scene.add(fill);
  const model=createCharacter(id,{expression:'auto'});scene.add(model);model.motion.update(id==='jump'?.95:id==='run'?.12:0);
  model.updateMatrixWorld(true);model.traverse(o=>{if(o.isSkinnedMesh)o.computeBoundingBox();});
  const bounds=new THREE.Box3().setFromObject(model),center=bounds.getCenter(new THREE.Vector3()),radius=bounds.getBoundingSphere(new THREE.Sphere()).radius;
  const camera=new THREE.PerspectiveCamera(32,1,.01,50);return {view,scene,camera,center,radius};
});
function draw(){
  renderer.setScissorTest(false);renderer.setSize(host.clientWidth,host.clientHeight);renderer.clear();renderer.setScissorTest(true);
  const outer=host.getBoundingClientRect();
  for(const {view,scene,camera,center,radius} of entries){
    const box=view.getBoundingClientRect(),aspect=box.width/box.height;
    const direction=new THREE.Vector3(...({front:[0,0,1],side:[1,.04,0],back:[0,0,-1],perspective:[1,.35,1.6]}[angle])).normalize();
    camera.aspect=aspect;camera.position.copy(center).addScaledVector(direction,radius/Math.sin(THREE.MathUtils.degToRad(16))*1.08/Math.min(1,aspect));camera.lookAt(center);camera.updateProjectionMatrix();
    renderer.setViewport(box.left-outer.left,outer.bottom-box.bottom,box.width,box.height);renderer.setScissor(box.left-outer.left,outer.bottom-box.bottom,box.width,box.height);renderer.render(scene,camera);
  }
}
document.querySelectorAll('[data-angle]').forEach(button=>button.addEventListener('click',()=>{angle=button.dataset.angle;document.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));draw();}));
addEventListener('resize',draw);draw();document.getElementById('gallery-status').textContent='15 个可编辑的 3D 姿态 · 含骨骼动作 · 支持 GLB 与透明 PNG 导出';
