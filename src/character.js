import * as THREE from 'three';
import { rigCharacter } from './motion.js';
import { PAPER_POSES } from './catalog.js';

// Stylized adult anatomy, authored against Blueprint.jpg. +Z is the face direction.
export function createCharacter(pose, options = {}) {
  const preset=PAPER_POSES[pose];
  const outfit=(!options.outfit||options.outfit==='auto')?(preset?.outfit||(pose==='rain'?'coat':'casual')):options.outfit;
  const hairstyle=(!options.hair||options.hair==='auto')?(preset?.hair||'bun'):options.hair;
  const root = new THREE.Group(); root.name = `Blueprint-sketch-${pose}`;
  const mat = color => new THREE.MeshStandardMaterial({color,roughness:.88,metalness:0});
  const skin=mat('#f1ecd7'), hair=mat('#dfdfce'), ink=mat('#243b72');
  const coat=mat(options.color || '#345dba'), trim=mat('#e8ead9'), sole=mat('#294675');
  const vector=p=>new THREE.Vector3(...p);
  function mesh(name, geometry, material, parent=root) {
    const o=new THREE.Mesh(geometry,material);o.name=name;o.castShadow=true;parent.add(o);return o;
  }
  function ellipsoid(name,position,scale,material,parent=root) {
    const o=mesh(name,new THREE.SphereGeometry(1,32,24),material,parent);o.position.set(...position);o.scale.set(...scale);return o;
  }
  function tube(name,points,radius,material,parent=root) {
    return mesh(name,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(vector)),32,radius,10,false),material,parent);
  }
  // Smooth cross sections: y, half width, front depth, back depth, sagittal offset.
  // Unlike extrusion, this creates a ribcage, waist, pelvis and sloping shoulders in all views.
  function loft(name, rings, material, parent=root) {
    const a=new THREE.CatmullRomCurve3(rings.map(r=>new THREE.Vector3(r[0],r[1],r[2])),false,'catmullrom',.3);
    const b=new THREE.CatmullRomCurve3(rings.map(r=>new THREE.Vector3(r[0],r[3],r[4]||0)),false,'catmullrom',.3);
    const positions=[],indices=[],rows=64,segments=48;
    for(let i=0;i<=rows;i++) {
      const p=a.getPoint(i/rows),q=b.getPoint(i/rows);
      for(let j=0;j<=segments;j++) {
        const angle=j/segments*Math.PI*2,c=Math.cos(angle);
        positions.push(Math.sin(angle)*p.y,p.x,q.z+c*(c>=0?p.z:q.y));
      }
    }
    for(let i=0;i<rows;i++) for(let j=0;j<segments;j++) {
      const k=i*(segments+1)+j;indices.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);
    }
    // Closed caps keep exported meshes watertight.
    for(const [row,reverse] of [[0,true],[rows,false]]) {
      const start=positions.length/3, offset=row*(segments+1);
      positions.push(0,positions[offset*3+1],rings[row===0?0:rings.length-1][4]||0);
      for(let j=0;j<segments;j++) indices.push(start,offset+j+(reverse?1:0),offset+j+(reverse?0:1));
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
    return mesh(name,geometry,material,parent);
  }
  function limb(name,points,radii,material) {
    const curve=new THREE.CatmullRomCurve3(points.map(vector),false,'centripetal');
    const steps=40,sides=16,frames=curve.computeFrenetFrames(steps,false),v=[],idx=[];
    for(let i=0;i<=steps;i++) {
      const t=i/steps,part=t*(radii.length-1),k=Math.min(Math.floor(part),radii.length-2),u=part-k;
      let radius=THREE.MathUtils.lerp(radii[k],radii[k+1],u*u*(3-2*u));
      // Keep the inside of a bent elbow/knee from folding through itself.
      const before=Math.max(0,t-.0125),after=Math.min(1,t+.0125);
      const distance=curve.getPoint(before).distanceTo(curve.getPoint(after));
      const turn=curve.getTangent(before).distanceTo(curve.getTangent(after));
      if(turn>1e-6) radius=Math.min(radius,.68*distance/turn);
      const p=curve.getPoint(t);
      for(let j=0;j<=sides;j++) {
        const angle=j/sides*Math.PI*2;
        const point=p.clone().addScaledVector(frames.normals[i],Math.cos(angle)*radius).addScaledVector(frames.binormals[i],Math.sin(angle)*radius*.86);
        v.push(point.x,point.y,point.z);
      }
    }
    for(let i=0;i<steps;i++) for(let j=0;j<sides;j++){const k=i*(sides+1)+j;idx.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geometry.setIndex(idx);geometry.computeVertexNormals();mesh(name,geometry,material);
    [0,points.length-1].forEach((k,i)=>ellipsoid(`${name}-end-${i}`,points[k],[radii[i? radii.length-1:0],radii[i?radii.length-1:0],radii[i?radii.length-1:0]*.86],material));
  }
  const poses={
    rain:{arms:[[[-.31,2.53,0],[-.47,2.12,.01],[-.24,1.82,.18]],[[.31,2.53,0],[.48,2.15,.06],[.1,2.4,.3]]],legs:[[[-.16,1.63,0],[-.17,.87,.01],[-.17,.18,.015]],[[.16,1.63,0],[.17,.87,.01],[.17,.18,.015]]]},
    run:{arms:[[[-.31,2.53,0],[-.67,2.7,.04],[-.66,3.08,.1]],[[.31,2.53,0],[.55,2.13,.11],[.08,2.13,.32]]],legs:[[[-.16,1.63,0],[-.53,.9,.09],[-.94,.18,.11]],[[.16,1.63,0],[.59,.85,-.09],[.94,1.07,-.25]]]},
    jump:{arms:[[[-.31,2.53,0],[-.77,2.46,.02],[-1.05,2.73,.1]],[[.31,2.53,0],[.77,2.46,.02],[1.05,2.73,.1]]],legs:[[[-.16,1.63,0],[-.62,1.03,.03],[-1.05,.7,.08]],[[.16,1.63,0],[.64,1.06,-.02],[.9,1.36,.03]]]},
    phone:{arms:[[[-.31,2.53,0],[-.58,2.12,.04],[-.36,1.94,.2]],[[.31,2.53,0],[.65,2.63,.08],[.29,2.98,.2]]],legs:[[[-.16,1.63,0],[-.22,.87,.01],[-.33,.18,.09]],[[.16,1.63,0],[.33,.87,-.02],[.48,.18,.05]]]}
  };
  const p=structuredClone(poses[pose]||poses.rain);
  p.arms.forEach(points=>{points[0][0]*=.88;points[0][1]-=.025;});
  if(options.rigged !== false){
    p.legs=[-1,1].map(sign=>[[sign*.16,1.63,0],[sign*.16,.88,.08],[sign*.16,.17,0]]);
    if(pose==='run'||pose==='jump'||preset)p.arms=[-1,1].map(sign=>[[sign*.273,2.505,0],[sign*.37,2.08,.02],[sign*.36,1.68,.1]]);
  }
  p.legs.forEach((points,i)=>{
    limb(`leg-${i}`,points,[.12,.105,.074,.089,.052],coat);
    const e=points.at(-1);
    ellipsoid(`sole-${i}`,[e[0],e[1]-.135,e[2]+.055],[.085,.035,.17],sole);
    ellipsoid(`shoe-${i}`,[e[0],e[1]-.075,e[2]+.055],[.084,.066,.165],trim);
  });
  const floorPose=['sad','relax','read'].includes(pose);
  // Fold the coat/skirt above the seated contact surface instead of through it.
  const longCoat=outfit==='coat'&&!floorPose,hem=longCoat?1.24:1.62;
  if(longCoat){
    const inner=coat.clone();inner.color.multiplyScalar(.82);
    loft('under-coat',[[1.07,.247,.205,.175,0],[1.18,.25,.205,.175,0],[1.4,.25,.205,.175,0]],inner);
    tube('under-coat-hem',Array.from({length:49},(_,i)=>{const a=i/48*Math.PI*2;return [.247*Math.sin(a),1.075,(Math.cos(a)>=0?.208:.178)*Math.cos(a)];}),.007,trim);
  }
  loft('coat-anatomy',[
    [hem,.285,longCoat?.24:.18,.18,0],[hem+.13,.29,longCoat?.24:.19,.19,-.005],
    [1.86,.265,longCoat?.21:.18,.20,-.015],[2.08,.245,.16,.165,-.005],
    [2.32,.285,.19,.185,0],[2.46,.315,.18,.165,-.005],
    [2.55,.28,.135,.13,-.01],[2.63,.16,.09,.085,-.005],[2.66,.075,.065,.065,0]
  ],coat);
  // The fine hem repeats the white line of the source without exposing mesh edges.
  tube('coat-hem',Array.from({length:49},(_,i)=>{const a=i/48*Math.PI*2;return [.286*Math.sin(a),hem+.018,(longCoat&&Math.cos(a)>=0?.242:.182)*Math.cos(a)];}),.007,trim);
  if(outfit==='dress'){
    loft('skirt',[[floorPose?1.48:1.40,.32,.18,.18,0],[1.55,.31,.18,.18,0],[1.65,.265,.18,.18,0],[1.72,.25,.17,.17,0]],coat);
    tube('skirt-hem',Array.from({length:49},(_,i)=>{const a=i/48*Math.PI*2;return [.322*Math.sin(a),floorPose?1.49:1.41,.182*Math.cos(a)];}),.008,trim);
  }
  if(outfit==='coat')for(const sign of [-1,1])tube('coat-lapel',[[sign*.09,2.62,.08],[sign*.19,2.43,.17],[sign*.08,2.29,.196]],.008,trim);
  p.arms.forEach((points,i)=>{
    limb(`sleeve-${i}`,points,[.086,.08,.065,.068,.047],coat);
    const e=vector(points.at(-1)),direction=e.clone().sub(vector(points[1])).normalize();
    const grip=pose==='rain'&&i===1;
    const hand=ellipsoid(`hand-${i}`,grip?[.1,2.42,.31]:e.clone().addScaledVector(direction,.055).toArray(),grip?[.045,.065,.04]:[.048,preset?.06:.09,.029],skin);
    hand.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
    const thumb=ellipsoid(`thumb-${i}`,grip?[.07,2.42,.335]:e.clone().addScaledVector(direction,.025).add(new THREE.Vector3(i?-.039:.039,0,.018)).toArray(),[.021,.042,.022],skin);thumb.quaternion.copy(hand.quaternion);
    if(preset)for(let digit=0;digit<4;digit++){
      const open=['wave','excited','point'].includes(pose),spread=(digit-1.5)*(open?.027:.019);
      const start=e.clone().addScaledVector(direction,.09).add(new THREE.Vector3(spread,0,0));
      const length=pose==='point'&&i===1?(digit===0?.10:.025):[.05,.065,.06,.045][digit];
      const end=start.clone().addScaledVector(direction,length).add(new THREE.Vector3(open?spread*.4:0,0,open?0:.012));
      tube(`hand-${i}-finger-${digit}`,[start.toArray(),start.clone().lerp(end,.5).toArray(),end.toArray()],.009,skin);
    }
  });
  tube('neckline',[[-.115,2.65,.07],[0,2.53,.165],[.115,2.65,.07]],.009,trim);
  if(pose==='rain') tube('pocket',[[-.24,1.79,.115],[-.17,1.76,.18],[-.1,1.79,.205]],.01,trim);
  loft('neck',[[2.59,.07,.064,.062,0],[2.72,.065,.068,.065,.005],[2.82,.095,.085,.075,.01]],skin);
  const head=new THREE.Group();head.name='head';head.position.set(0,3.0,.015);head.scale.setScalar(options.head||1);root.add(head);
  loft('head',[
    [-.235,.025,.06,.05,.02],[-.2,.095,.105,.09,.015],[-.12,.157,.15,.13,0],
    [0,.18,.178,.155,0],[.12,.175,.16,.16,-.008],[.21,.135,.12,.13,-.01],[.26,.018,.025,.025,-.01]
  ],skin,head);
  ellipsoid('ear-left',[-.177,-.025,-.005],[.027,.05,.023],skin,head);
  ellipsoid('ear-right',[.177,-.025,-.005],[.027,.05,.023],skin,head);
  // The cap follows the skull, with a swept front hairline and a lower nape.
  const hairPositions=[],hairIndices=[],hairRows=28,hairSides=48;
  for(let i=0;i<=hairRows;i++)for(let j=0;j<=hairSides;j++){
    const a=j/hairSides*Math.PI*2,front=Math.max(0,Math.cos(a));
    const limit=2.12-.84*front+.13*Math.sin(a)*front;
    const t=.005+(limit-.005)*i/hairRows;
    hairPositions.push(.186*Math.sin(t)*Math.sin(a),.015+.259*Math.cos(t),-.018+.177*Math.sin(t)*Math.cos(a));
  }
  for(let i=0;i<hairRows;i++)for(let j=0;j<hairSides;j++){
    const k=i*(hairSides+1)+j;hairIndices.push(k,k+hairSides+1,k+1,k+1,k+hairSides+1,k+hairSides+2);
  }
  const hairGeometry=new THREE.BufferGeometry();hairGeometry.setAttribute('position',new THREE.Float32BufferAttribute(hairPositions,3));hairGeometry.setIndex(hairIndices);hairGeometry.computeVertexNormals();mesh('hair-cap',hairGeometry,hair,head);
  if(hairstyle==='double')for(const sign of [-1,1])ellipsoid('bun',[sign*.13,.25,-.07],[.066,.075,.067],hair,head);
  else if(hairstyle==='beanie'){
    const cap=mesh('beanie',new THREE.SphereGeometry(1,32,20,0,Math.PI*2,0,Math.PI/2),coat,head);cap.position.y=.06;cap.scale.set(.207,.25,.19);
    tube('beanie-band',Array.from({length:49},(_,i)=>{const a=i/48*Math.PI*2;return [.208*Math.sin(a),.065,.192*Math.cos(a)];}),.018,trim,head);
    ellipsoid('beanie-pom',[.02,.325,-.02],[.034,.036,.034],trim,head);
  }else ellipsoid('bun',[.095,.29,-.075],[.073,.09,.075],hair,head);
  const expression=(!options.expression||options.expression==='auto')?(preset?.expression||(pose==='jump'?'joy':'smile')):options.expression;
  root.userData.expression=expression;root.userData.outfit=outfit;root.userData.hair=hairstyle;
  for(const sign of [-1,1]){
    const x=sign*.062;
    if(['joy','love'].includes(expression)||(expression==='wink'&&sign===1)) tube('eye',[[x-.023,.007,.17],[x,.023,.18],[x+.023,.007,.17]],.008,ink,head);
    else if(['sad','shy','sleepy'].includes(expression))tube('eye',[[x-.023,.015,.17],[x,.003,.18],[x+.023,.015,.17]],.007,ink,head);
    else if(expression==='wow')ellipsoid('eye',[x,.023,.173],[.014,.024,.008],ink,head);
    else tube('eye',[[x,.035,.166],[x,.008,.177]],.008,ink,head);
    if(['angry','thinking','sad','wow'].includes(expression)){
      const slope=expression==='angry'?-sign*.017:expression==='sad'?sign*.014:expression==='thinking'?(sign<0?.014:-.005):0;
      tube('brow',[[x-.028,.067+slope,.163],[x,.073,.169],[x+.028,.067-slope,.163]],.006,ink,head);
    }
    if(['shy','love','sad'].includes(expression)){
      const blush=mat(expression==='sad'?'#9ec9ed':'#e0a296');
      ellipsoid('blush',[sign*.107,-.055,.153],[.025,.012,.005],blush,head);
      if(expression==='sad')ellipsoid('tear',[sign*.106,-.084,.149],[.008,.018,.006],blush,head);
    }
  }
  if(expression==='wow') ellipsoid('mouth',[0,-.105,.157],[.024,.035,.007],ink,head);
  else if(expression==='joy'){
    ellipsoid('mouth',[0,-.103,.160],[.043,.028,.009],ink,head);
    tube('smile-teeth',[[-.030,-.091,.171],[0,-.094,.174],[.030,-.091,.171]],.005,trim,head);
  }else if(['sad','angry'].includes(expression))tube('mouth',[[-.035,-.111,.156],[0,-.092,.17],[.035,-.111,.156]],.007,ink,head);
  else if(expression==='thinking')tube('mouth',[[-.022,-.101,.165],[.005,-.098,.172],[.028,-.087,.164]],.006,ink,head);
  else tube('mouth',[[-.038,-.085,.163],[0,expression==='shy'?-.098:-.103,.168],[.04,-.08,.164]],.007,ink,head);
  // A restrained bridge gives the side profile a human nose, without a toy-like sphere.
  loft('nose',[[-.07,.013,.009,.009,.177],[-.04,.023,.018,.01,.183],[.025,.014,.012,.008,.173],[.07,.008,.005,.005,.16]],skin,head);
  if(pose==='rain'){
    const umbrella=new THREE.Group();umbrella.name='umbrella';root.add(umbrella);
    const canopyMat=coat.clone();canopyMat.side=THREE.DoubleSide;
    const canopy=mesh('canopy',new THREE.SphereGeometry(1,48,24,0,Math.PI*2,0,Math.PI/2),canopyMat,umbrella);
    canopy.scale.set(.8,.44,.68);canopy.position.set(.1,3.46,.3);
    tube('shaft',[[.1,2.28,.3],[.1,3.18,.3],[.1,3.94,.3]],.012,trim,umbrella);
    tube('handle',[[.1,2.33,.3],[.1,2.21,.3],[.03,2.19,.3],[0,2.26,.3]],.019,trim,umbrella);
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2;
      const points=Array.from({length:14},(_,j)=>{const t=j/13*Math.PI/2;return [.1+.803*Math.sin(t)*Math.cos(a),3.46+.443*Math.cos(t),.3+.683*Math.sin(t)*Math.sin(a)];});tube('canopy-seam',points,.006,trim,umbrella);
    }
    tube('rim',Array.from({length:65},(_,i)=>{const a=i/64*Math.PI*2;return [.1+.8*Math.cos(a),3.46,.3+.68*Math.sin(a)];}),.01,trim,umbrella);
  }
  if(pose==='phone'){
    const phone=mesh('phone',new THREE.BoxGeometry(.065,.17,.035),ink);phone.position.set(.255,3.02,.18);phone.rotation.z=-.17;
  }
  if(pose==='tea'){
    const cup=new THREE.Group();cup.name='tea-cup';cup.userData.bindTo='arm1_end';root.add(cup);
    const wrist=p.arms[1][2];cup.position.set(wrist[0]-.18,wrist[1]-.02,wrist[2]+.02);
    const wall=mesh('cup-wall',new THREE.CylinderGeometry(.113,.095,.20,32,1,true),trim,cup);
    const tea=mesh('tea-surface',new THREE.CircleGeometry(.105,32).rotateX(-Math.PI/2),mat('#70472e'),cup);tea.position.y=.084;
    mesh('cup-base',new THREE.CylinderGeometry(.095,.095,.015,32),trim,cup).position.y=-.095;
    const handle=mesh('cup-handle',new THREE.TorusGeometry(.068,.016,10,32),trim,cup);handle.position.set(.128,0,0);
  }
  if(pose==='read'){
    const book=new THREE.Group();book.name='open-book';book.userData.bindTo='static';root.add(book);book.position.set(0,.14,1.30);book.rotation.x=-.32;
    for(const sign of [-1,1]){
      const leaf=new THREE.Group();book.add(leaf);leaf.rotation.z=sign*-.10;leaf.position.x=sign*.17;
      mesh('book-cover',new THREE.BoxGeometry(.34,.025,.43),ink,leaf);
      mesh('book-pages',new THREE.BoxGeometry(.32,.025,.40),trim,leaf).position.y=.023;
      for(let line=0;line<5;line++)tube('book-line',[[-.12,.039,-.13+line*.055],[0,.039,-.13+line*.055],[.12,.039,-.13+line*.055]],.003,coat,leaf);
    }
  }
  if(pose==='sleep'){
    const desk=new THREE.Group();desk.name='sleep-desk';desk.userData.bindTo='static';root.add(desk);
    const tabletop=mesh('tabletop',new THREE.BoxGeometry(1.32,.065,.82),trim,desk);tabletop.position.set(0,1.53,.78);
    for(const x of [-.57,.57])for(const z of [.46,1.10])ellipsoid('table-leg',[x,.755,z],[.033,.755,.033],coat,desk);
    const seat=mesh('stool-seat',new THREE.CylinderGeometry(.29,.29,.07,32),coat,desk);seat.position.set(0,.63,-.04);
    for(const x of [-.19,.19])for(const z of [-.20,.12])ellipsoid('stool-leg',[x,.30,z],[.025,.30,.025],trim,desk);
  }
  root.userData.procedural=true;
  if(options.rigged !== false)rigCharacter(root,pose,p);
  root.position.y=.24;return root;
}
export function disposeCharacter(root){
  const skeletons=new Set();root.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);});skeletons.forEach(s=>s.dispose());
  const geometries=new Set(),materials=new Set();root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));for(const key of ['solidMaterial','wireMaterial'])if(o.userData[key])materials.add(o.userData[key]);});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
