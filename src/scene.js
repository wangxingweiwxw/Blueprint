import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createCharacter, disposeCharacter } from './character.js';
import { PAPER_POSES, EXPRESSIONS } from './catalog.js';
import './studio.css';
import {normalizePlan} from './plan.js';

const SEED = 20261109;
function mulberry32(a) {
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const DURATION = 12;
const STAGE_Y = 0.24;
const params = new URLSearchParams(location.search);
const captureMode = params.has('t') || params.has('capture');
if (captureMode) document.documentElement.classList.add('capture');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { pose: 'like', material: 'solid', rain: true, rotate: false, edition: 'toy', head: 1, expression: 'auto', outfit:'auto', hair:'auto', color: '#345dba' };
let motionSpeed=1;
window.__SCENE_READY__ = false;
const poseInfo = {
  rain: { path: './blueprint-character.glb', download: '蓝图纸人-撑伞.glb', tag: 'POSE 01 / RAINY DAY', label: '雨天撑伞' },
  run: { path: './character-run.glb', download: '蓝图纸人-奔跑.glb', tag: 'POSE 02 / WAIT FOR ME', label: '向前奔跑' },
  jump: { path: './character-jump.glb', download: '蓝图纸人-跳跃.glb', tag: 'POSE 03 / JUMP', label: '开心跳跃' },
  phone: { path: './character-phone.glb', download: '蓝图纸人-通话.glb', tag: 'POSE 04 / PHONE TIME', label: '通话时间' },
};

for(const [id,preset] of Object.entries(PAPER_POSES))poseInfo[id]={label:preset.label,download:`蓝图纸人-${preset.label}.glb`,tag:`PAPER PEOPLE / ${id.toUpperCase()}`};
if(poseInfo[params.get('pose')])state.pose=params.get('pose');
if(params.has('pose'))Object.assign(state,normalizePlan(Object.fromEntries(params)));

const paperGrid=document.getElementById('paper-pose-grid');
for(const [id,preset] of Object.entries(PAPER_POSES)){
  const button=document.createElement('button');button.className='paper-pose';button.dataset.pose=id;
  button.textContent=preset.label;button.setAttribute('aria-pressed',String(id===state.pose));button.title=preset.note;paperGrid.appendChild(button);
}
document.getElementById('expression').replaceChildren(new Option('跟随姿态','auto'),...Object.entries(EXPRESSIONS).map(([id,label])=>new Option(label,id)));
for(const id of ['expression','outfit','hair'])document.getElementById(id).value=state[id];
document.getElementById('coat-color').value=state.color;
document.getElementById('caption').value=state.caption||'';
const container = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.tabIndex = 0;
renderer.domElement.setAttribute('aria-label', '三维人物视图。方向键左右旋转，加减键缩放，数字零重置视角。');
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const SKY = new THREE.Color(0x08256f);
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 13, 34);
const camera = new THREE.PerspectiveCamera(innerWidth <= 760 ? 44 : 32, container.clientWidth / container.clientHeight, 0.1, 100);
const initialCamera = new THREE.Vector3(2.3, 3.5, 9.6);
const initialTarget = new THREE.Vector3(0, 2.0, 0);
camera.position.copy(initialCamera);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(initialTarget);
controls.enableDamping = !captureMode;
controls.dampingFactor = 0.065;
controls.minDistance = 5.2;
controls.maxDistance = 15;
controls.minPolarAngle = Math.PI * 0.19;
controls.maxPolarAngle = Math.PI * 0.53;
controls.autoRotateSpeed = 0.65;
controls.update();

const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.04).texture;
room.dispose();
pmrem.dispose();
scene.add(new THREE.HemisphereLight(0xc9e0ff, 0x071535, 1.15));
const key = new THREE.DirectionalLight(0xffe4ba, 2.15);
key.position.set(-4.5, 8, 6);
key.castShadow = true;
key.shadow.mapSize.set(1536, 1536);
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -3, near: 0.5, far: 20 });
key.shadow.normalBias = 0.025;
scene.add(key);
const fill = new THREE.DirectionalLight(0x8fbdff, 0.95);
fill.position.set(5, 3, -4);
scene.add(fill);
const bounce = new THREE.DirectionalLight(0x658be0, 0.42);
bounce.position.set(0, -2, 3);
scene.add(bounce);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(60, 96).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x0a2d79, roughness: 0.94, metalness: 0.02 }),
);
ground.receiveShadow = true;
scene.add(ground);

const stage = new THREE.Group();
const stageSide = new THREE.MeshStandardMaterial({ color: 0x071c55, roughness: 0.48, metalness: 0.36 });
const stageTop = new THREE.MeshStandardMaterial({ color: 0x123f93, roughness: 0.58, metalness: 0.18 });
const base = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.78, 0.18, 96), stageSide);
base.position.y = 0.09;
base.castShadow = true;
base.receiveShadow = true;
stage.add(base);
const top = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.06, 96), stageTop);
top.position.y = 0.21;
top.receiveShadow = true;
stage.add(top);
const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xa9cfff, transparent: true, opacity: 0.48 });
for (const radius of [1.42, 1.64]) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.008, 6, 128), ringMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.245;
  stage.add(ring);
}
const tickGeometry = new THREE.BoxGeometry(0.012, 0.008, 0.10);
for (let i = 0; i < 48; i += 1) {
  const angle = (i / 48) * Math.PI * 2;
  const tick = new THREE.Mesh(tickGeometry, ringMaterial);
  tick.position.set(Math.cos(angle) * 1.52, 0.251, Math.sin(angle) * 1.52);
  tick.rotation.y = -angle;
  stage.add(tick);
}
scene.add(stage);

function makeContactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(0,8,35,0.52)');
  gradient.addColorStop(0.55, 'rgba(0,8,35,0.20)');
  gradient.addColorStop(1, 'rgba(0,8,35,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.254;
  return shadow;
}
const contactShadow = makeContactShadow();
scene.add(contactShadow);

const grid = new THREE.GridHelper(40, 40, 0x4e78bd, 0x315ba5);
grid.position.y = 0.006;
grid.material.transparent = true;
grid.material.opacity = 0.14;
scene.add(grid);

const distant = new THREE.Group();
const distantMaterial = new THREE.MeshStandardMaterial({ color: 0x0a2a70, roughness: 1 });
for (let i = 0; i < 18; i += 1) {
  const angle = (i / 18) * Math.PI * 2 + rand() * 0.12;
  const radius = 19 + rand() * 9;
  const height = 2.5 + rand() * 6;
  const mass = new THREE.Mesh(new THREE.CylinderGeometry(0.35 + rand() * 0.6, 0.8 + rand(), height, 6), distantMaterial);
  mass.position.set(Math.cos(angle) * radius, height / 2, Math.sin(angle) * radius);
  distant.add(mass);
}
scene.add(distant);

const DROP_COUNT = 170;
const rainSeeds = Array.from({ length: DROP_COUNT }, () => ({
  x: (rand() - 0.5) * 10,
  z: (rand() - 0.5) * 8,
  y: rand() * 7,
  cycles: 1 + Math.floor(rand() * 3),
  length: 0.10 + rand() * 0.16,
}));
const rainPositions = new Float32Array(DROP_COUNT * 6);
const rainGeometry = new THREE.BufferGeometry();
rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rainLines = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({ color: 0xc1e1ff, transparent: true, opacity: 0.35, depthWrite: false }));
rainLines.frustumCulled = false;
scene.add(rainLines);

const sparkles = new THREE.Group();
const sparkleGeometry = new THREE.OctahedronGeometry(0.075, 0);
const sparkleMaterial = new THREE.MeshStandardMaterial({ color: 0xffdd91, emissive: 0x6b4a12, emissiveIntensity: 0.25, roughness: 0.38 });
for (let i = 0; i < 5; i += 1) {
  const sparkle = new THREE.Mesh(sparkleGeometry, sparkleMaterial);
  const angle = (i / 5) * Math.PI * 2;
  sparkle.position.set(Math.cos(angle) * 1.75, 2.4 + (i % 3) * 0.65, Math.sin(angle) * 0.65);
  sparkles.add(sparkle);
}
sparkles.visible = false;
scene.add(sparkles);

const speedLines = new THREE.Group();
for (let i = 0; i < 4; i += 1) {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-2.5 - i * 0.12, 1.25 + i * 0.32, 0),
    new THREE.Vector3(-1.9, 1.32 + i * 0.32, 0.08),
    new THREE.Vector3(-1.35, 1.25 + i * 0.32, 0),
  );
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(20)), new THREE.LineBasicMaterial({ color: 0xc5e3ff, transparent: true, opacity: 0.48 }));
  speedLines.add(line);
}
speedLines.visible = false;
scene.add(speedLines);

const modelRoot = new THREE.Group();
scene.add(modelRoot);
let models = {};
const originals = {};
const toys = {};
const blueprintMaterial = new THREE.MeshBasicMaterial({ color: 0x2f68bd, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
const loader = new GLTFLoader();

async function loadPose(id) {
  const gltf = await loader.loadAsync(poseInfo[id].path);
  const inner = gltf.scene;
  inner.rotation.y = -Math.PI / 2;
  inner.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = false;
    const source = Array.isArray(object.material) ? object.material[0] : object.material;
    const material = source.clone();
    if (material.map) material.map.colorSpace = THREE.SRGBColorSpace;
    if ('roughness' in material) material.roughness = 0.48;
    if ('metalness' in material) material.metalness = 0.08;
    material.envMapIntensity = 0.72;
    object.material = material;
    object.userData.solidMaterial = material;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(object.geometry, 28),
      new THREE.LineBasicMaterial({ color: 0xe0f2ff, transparent: true, opacity: 0.72, depthWrite: false }),
    );
    edges.visible = false;
    edges.renderOrder = 3;
    object.add(edges);
    object.userData.blueprintEdges = edges;
  });
  const wrapper = new THREE.Group();
  wrapper.add(inner);
  inner.updateWorldMatrix(true, true);
  const initialBox = new THREE.Box3().setFromObject(inner);
  const size = initialBox.getSize(new THREE.Vector3());
  inner.scale.setScalar(4.0 / size.y);
  inner.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(inner);
  const center = box.getCenter(new THREE.Vector3());
  inner.position.x -= center.x;
  inner.position.z -= center.z;
  inner.position.y += STAGE_Y - box.min.y;
  wrapper.visible = id === state.pose;
  wrapper.name = `character-${id}`;
  modelRoot.add(wrapper);
  originals[id] = wrapper;
  wrapper.visible = state.edition === 'original' && id === state.pose;
}

function rebuildToys() {
  for(const [id,wrapper] of Object.entries(toys)){modelRoot.remove(wrapper);disposeCharacter(wrapper);delete toys[id];}
  ensureToy(state.pose);
  models = state.edition === 'toy' ? toys : originals;
  applyMaterial();
}
function ensureToy(id){
  if(!toys[id]){
    const wrapper = createCharacter(id, state);
    wrapper.traverse(object => {
      if (!object.isMesh) return;
      object.userData.solidMaterial = object.material;
      // Wireframe is an inspection view; do not add static edge meshes to moving parts.
      object.userData.wireMaterial = new THREE.MeshBasicMaterial({color: 0xc2e9ff, wireframe: true});
    });
    wrapper.visible = state.edition === 'toy' && id === state.pose;
    toys[id] = wrapper;
    modelRoot.add(wrapper);
  }
}

function applyMaterial() {
  for (const wrapper of Object.values(models)) {
    wrapper.traverse((object) => {
      if (!object.isMesh) return;
      const blueprint = state.material === 'blueprint';
      object.material = blueprint ? (object.userData.wireMaterial || blueprintMaterial) : object.userData.solidMaterial;
      if (object.userData.blueprintEdges) object.userData.blueprintEdges.visible = blueprint;
      object.castShadow = !blueprint;
    });
  }
}

function sample(time) {
  const duration=models[state.pose]?.motion?.duration||DURATION;
  document.getElementById('motion-progress').value=String(((time%duration)/duration)*100);
  const t = ((time % DURATION) + DURATION) % DURATION;
  const phase = (t / DURATION) * Math.PI * 2;
  for (const [id, wrapper] of Object.entries(models)) {
    if(wrapper.motion){wrapper.position.y=STAGE_Y;wrapper.rotation.z=0;if(wrapper.visible)wrapper.motion.update(time);continue;}
    const baseline = wrapper.userData.procedural ? STAGE_Y : 0;
    wrapper.position.y = baseline;
    wrapper.rotation.z = 0;
  }
  rainLines.visible = state.rain && state.pose === 'rain';
  if (rainLines.visible) {
    for (let i = 0; i < DROP_COUNT; i += 1) {
      const seed = rainSeeds[i];
      const y = 0.28 + (((seed.y - (t / DURATION) * 7 * seed.cycles) % 7) + 7) % 7;
      const p = i * 6;
      rainPositions[p] = seed.x;
      rainPositions[p + 1] = y;
      rainPositions[p + 2] = seed.z;
      rainPositions[p + 3] = seed.x - 0.025;
      rainPositions[p + 4] = y - seed.length;
      rainPositions[p + 5] = seed.z;
    }
    rainGeometry.attributes.position.needsUpdate = true;
  }
  sparkles.visible = state.pose === 'jump'||state.pose==='excited';
  sparkles.children.forEach((sparkle, i) => {
    sparkle.rotation.y = phase * 2 + i;
    sparkle.scale.setScalar(0.82 + Math.sin(phase * 3 + i) * 0.18);
  });
  speedLines.visible = state.pose === 'run';
  speedLines.position.x = Math.sin(phase * 6) * 0.12;
}

function draw() {
  controls.autoRotate = state.rotate && !paused && !captureMode;
  controls.update();
  renderer.render(scene, camera);
  window.__MODEL_STATS__ = {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    poses: Object.keys(models).length,
  };
}

let paused = captureMode || reducedMotion;
let simT = 0;
let previousTime = 0;
function animate(now) {
  const dt = previousTime ? Math.min((now - previousTime) / 1000, 0.05) : 0;
  previousTime = now;
  if (!paused) {
    simT = (simT + dt*motionSpeed) % DURATION;
    sample(simT);
  }
  draw();
}

function updatePlayControl() {
  const button = document.getElementById('play-toggle');
  button.setAttribute('aria-label', paused ? '播放动画' : '暂停动画');
  document.getElementById('play-icon').innerHTML = paused
    ? '<path d="m8 5 11 7-11 7V5z"/>'
    : '<path d="M7 5h4v14H7zm6 0h4v14h-4z"/>';
}

window.__seek = (time) => {
  const value = Number(time);
  simT = Number.isFinite(value) && value > 0 ? value : 0;
  paused = true;
  sample(simT);
  updatePlayControl();
  draw();
};
window.__play = () => {
  paused = false;
  previousTime = 0;
  updatePlayControl();
};

function setPose(id) {
  if(!poseInfo[id])return;
  if(state.edition==='toy')ensureToy(id);
  if (!models[id]) return;
  state.pose = id;
  simT=0;
  camera.fov = responsiveFov();
  camera.updateProjectionMatrix();
  for (const [key, wrapper] of Object.entries(models)) wrapper.visible = key === id;
  document.querySelectorAll('[data-pose]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.pose === id)));
  const download = document.getElementById('download-model');
  download.href = poseInfo[id].path||`./generated/paper-${id}.glb`;
  download.download = poseInfo[id].download;
  document.getElementById('model-tag').textContent = poseInfo[id].tag;
  document.getElementById('current-pose').textContent = poseInfo[id].label;
  document.getElementById('pose-note').textContent=state.edition==='original'?'原始模型对比 · 切回新版可编辑表情与造型':PAPER_POSES[id]?.note||'原有动作 · 可搭配新的表情与造型';
  controls.target.copy(responsiveTarget());
  applyMaterial();
  sample(simT);
  draw();
}

function responsiveFov() {
  return container.clientWidth / container.clientHeight < .85 ? 45 : 36;
}

function responsiveTarget() {
  return new THREE.Vector3(0,['sad','relax'].includes(state.pose)?1.2:state.pose==='read'?.9:state.pose==='sleep'?1.5:2,0);
}

function resetView() {
  camera.position.copy(initialCamera);
  camera.fov = responsiveFov();
  camera.updateProjectionMatrix();
  controls.target.copy(responsiveTarget());
  modelRoot.rotation.y = 0;
  controls.update();
  draw();
}

let toastTimer;
function toast(message) {
  const element = document.getElementById('toast');
  element.textContent = message;
  element.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('is-visible'), 1800);
}

document.querySelectorAll('[data-pose]').forEach((button) => button.addEventListener('click', () => setPose(button.dataset.pose)));
document.querySelectorAll('[data-material]').forEach((button) => button.addEventListener('click', () => {
  state.material = button.dataset.material;
  document.querySelectorAll('[data-material]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  applyMaterial();
  draw();
}));
document.getElementById('rain-toggle').addEventListener('change', (event) => {
  state.rain = event.target.checked;
  sample(simT);
  draw();
});
document.getElementById('rotate-toggle').addEventListener('change', (event) => {
  state.rotate = event.target.checked;
  if (paused && state.rotate) window.__play();
  draw();
});
document.getElementById('reset-view').addEventListener('click', () => { resetView(); toast('已回到人物正面视角'); });
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
  state.rotate = false;
  document.getElementById('rotate-toggle').checked = false;
  const views = {front:[0,2,9.4],side:[9.4,2,0],back:[0,2,-9.4],perspective:[4.8,3.3,8.1]};
  controls.enableDamping = false;
  const headBone=models[state.pose]?.getObjectByName('rig_head');
  if(button.dataset.view==='face'&&headBone){
    const q=headBone.getWorldQuaternion(new THREE.Quaternion());
    controls.target.copy(headBone.getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3(0,.22,0).applyQuaternion(q));
    camera.position.copy(controls.target).add(new THREE.Vector3(0,0,5.4));camera.fov=18;
  }else{
    controls.target.copy(responsiveTarget());camera.position.set(...(views[button.dataset.view]||views.front));camera.position.y+=controls.target.y-2;camera.fov=responsiveFov();
  }
  camera.updateProjectionMatrix();
  modelRoot.rotation.y = 0; controls.update();
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  draw(); controls.enableDamping = !captureMode;
}));
document.getElementById('play-toggle').addEventListener('click', () => {
  if (paused) window.__play(); else { paused = true; updatePlayControl(); }
  draw();
});
document.getElementById('motion-speed').addEventListener('input',event=>{
  motionSpeed=Number(event.target.value);
  document.getElementById('speed-value').textContent=`${motionSpeed.toFixed(2)}×`;
});
document.getElementById('motion-progress').addEventListener('input',event=>{
  const duration=models[state.pose]?.motion?.duration||DURATION;
  window.__seek(Number(event.target.value)/100*duration);
});
document.getElementById('download-model').addEventListener('click', async (event) => {
  if (event.currentTarget.getAttribute('aria-disabled') === 'true') {
    event.preventDefault();
    return;
  }
  if (state.edition === 'original') return;
  event.preventDefault();
  const button = event.currentTarget;
  button.setAttribute('aria-disabled', 'true');
  let exported;
  try {
    exported = createCharacter(state.pose, state);
    exported.position.y = 0;
    const clip=exported.motion?.clip();
    const buffer = await new GLTFExporter().parseAsync(exported, {binary:true,animations:clip?[clip]:[]});
    saveBlob(new Blob([buffer], {type:'model/gltf-binary'}), `蓝图角色-${poseInfo[state.pose].label}.glb`);
    toast('已导出包含骨骼动画的 GLB');
  } catch(error) { console.error(error); toast('模型导出失败，请重试'); }
  finally { if(exported) disposeCharacter(exported); button.setAttribute('aria-disabled', 'false'); }
});

function saveBlob(blob, name) {
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),10000);
}

document.getElementById('export-png').addEventListener('click', async () => {
  const objects=[ground,stage,grid,distant,contactShadow,rainLines,sparkles,speedLines];
  const visibility=objects.map(o=>o.visible);
  const background=scene.background, fog=scene.fog;
  const size=renderer.getSize(new THREE.Vector2()), pixelRatio=renderer.getPixelRatio();
  const exportCamera=camera.clone();
  exportCamera.aspect=1; exportCamera.clearViewOffset();
  // Fit the current model including pose and head-size changes, independent of UI zoom.
  models[state.pose].traverse(object=>{if(object.isSkinnedMesh)object.computeBoundingBox();});
  const bounds=new THREE.Box3().setFromObject(models[state.pose]);
  const center=bounds.getCenter(new THREE.Vector3()), radius=bounds.getBoundingSphere(new THREE.Sphere()).radius;
  const direction=camera.position.clone().sub(controls.target).normalize();
  exportCamera.position.copy(center).addScaledVector(direction,radius/Math.sin(THREE.MathUtils.degToRad(exportCamera.fov/2))*1.12);
  exportCamera.lookAt(center); exportCamera.updateProjectionMatrix();
  try {
    objects.forEach(o=>o.visible=false); scene.background=null; scene.fog=null;
    renderer.setClearColor(0x000000,0); renderer.setPixelRatio(1); renderer.setSize(1024,1024,false);
    renderer.render(scene,exportCamera);
    // Capture synchronously before restoring the live canvas.
    const copy=document.createElement('canvas'); copy.width=copy.height=1024;
    const context=copy.getContext('2d'); context.drawImage(renderer.domElement,0,0);
    const caption=document.getElementById('caption').value.trim();
    if(caption) {
      context.textAlign='center'; context.font='bold 60px "Microsoft YaHei", sans-serif';
      context.lineJoin='round'; context.lineWidth=12; context.strokeStyle='#fff'; context.fillStyle='#26334e';
      context.strokeText(caption,512,952,920); context.fillText(caption,512,952,920);
    }
    copy.toBlob(blob=> {if(blob) {saveBlob(blob,`蓝图表情包-${state.pose}.png`);toast('已导出 1024 × 1024 透明 PNG');} else toast('图片导出失败');},'image/png');
  } catch(error) { console.error(error); toast('图片导出失败，请重试'); }
  finally {
    objects.forEach((o,i)=>o.visible=visibility[i]); scene.background=background;scene.fog=fog;
    renderer.setPixelRatio(pixelRatio);renderer.setSize(size.x,size.y,false);draw();
  }
});

document.getElementById('edition').addEventListener('change', async event => {
  const select=event.target, desired=select.value; select.disabled=true;
  try {
    if(desired==='original') {
      toast('正在加载原始模型…');
      await Promise.all(Object.keys(poseInfo).filter(id=>poseInfo[id].path&&!originals[id]).map(loadPose));
    }
    state.edition=desired;
    Object.values({...toys,...Object.fromEntries(Object.entries(originals).map(([k,v])=>[`original-${k}`,v]))}).forEach(o=>o.visible=false);
    models=desired==='toy'?toys:originals;
    document.getElementById('toy-settings').disabled=desired!=='toy';
    document.getElementById('motion-settings').disabled=desired!=='toy';
    document.querySelectorAll('.paper-pose').forEach(button=>{button.disabled=desired==='original';});
    applyMaterial(); setPose(desired==='original'&&!originals[state.pose]?'rain':state.pose);
  } catch(error) { console.error(error); select.value=state.edition; toast('原始模型加载失败，可继续使用原画角色'); }
  finally {select.disabled=false;}
});
for (const id of ['head-size','expression','coat-color','outfit','hair']) {
  document.getElementById(id).addEventListener('input',event=> {
    if(id==='head-size') {state.head=Number(event.target.value);document.getElementById('head-value').textContent=`${state.head.toFixed(2)}×`;}
    if(id==='expression') state.expression=event.target.value;
    if(id==='coat-color') state.color=event.target.value;
    if(id==='outfit'||id==='hair')state[id]=event.target.value;
    rebuildToys();sample(simT);draw();
  });
}
renderer.domElement.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    modelRoot.rotation.y += event.key === 'ArrowLeft' ? -0.18 : 0.18;
    draw();
  }
  if (event.key === '+' || event.key === '=' || event.key === '-') {
    event.preventDefault();
    const direction = camera.position.clone().sub(controls.target);
    direction.multiplyScalar(event.key === '-' ? 1.1 : 0.9);
    direction.clampLength(controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).add(direction);
    draw();
  }
  if (event.key === '0') resetView();
});

const sourceDialog = document.getElementById('source-dialog');
document.getElementById('open-source').addEventListener('click', () => sourceDialog.showModal());
document.getElementById('close-source').addEventListener('click', () => sourceDialog.close());
sourceDialog.addEventListener('click', (event) => { if (event.target === sourceDialog) sourceDialog.close(); });
const paperDialog=document.getElementById('paper-source-dialog');
document.getElementById('open-paper-source').addEventListener('click',()=>paperDialog.showModal());
document.getElementById('close-paper-source').addEventListener('click',()=>paperDialog.close());

addEventListener('resize', () => {
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.fov = responsiveFov();
  controls.target.copy(responsiveTarget());
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  draw();
});
if (captureMode) controls.addEventListener('change', () => renderer.render(scene, camera));

async function initialize() {
  try {
    rebuildToys();
    applyMaterial();
    setPose(state.pose);
    resetView();
    document.querySelectorAll('.pose-btn,.segmented button,#reset-view,#play-toggle').forEach((control) => { control.disabled = false; });
    document.getElementById('rain-toggle').disabled = false;
    document.getElementById('rotate-toggle').disabled = false;
    document.getElementById('download-model').setAttribute('aria-disabled', 'false');
    updatePlayControl();
    if (params.has('t')) window.__seek(params.get('t'));
    draw();
    window.__SCENE_READY__ = true;
    document.getElementById('poster').classList.add('is-ready');
    if (!captureMode) renderer.setAnimationLoop(animate);
  } catch (error) {
    window.__SCENE_ERROR__ = String(error);
    document.getElementById('loading-text').textContent = '模型载入失败，请刷新页面重试。';
    console.error('Unable to load character models', error);
  }
}

initialize();
