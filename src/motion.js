import * as THREE from 'three';
import { PAPER_POSES, paperPoseFrame } from './catalog.js';
const V=p=>new THREE.Vector3(...p);
const smooth=t=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
export function rigCharacter(root,pose,rest){
  root.updateMatrixWorld(true);
  const bones=[],index={};
  function bone(name,position,parent){const b=new THREE.Bone();b.name=`rig_${name}`;b.position.copy(V(position));(parent||root).add(b);index[name]=bones.length;bones.push(b);return b;}
  const hip=bone('hips',[0,1.63,0]);
  const chest=bone('chest',[0,.75,0],hip);
  const head=bone('head',[0,.4,.015],chest);
  const chains=[];
  for(const type of ['leg','arm'])for(let side=0;side<2;side++){
    const points=(type==='leg'?rest.legs:rest.arms)[side].map(V),parent=type==='leg'?hip:chest;
    const origin=type==='leg'?V([0,1.63,0]):V([0,2.38,0]);
    const upper=bone(`${type}${side}_upper`,points[0].clone().sub(origin).toArray(),parent);
    const lower=bone(`${type}${side}_lower`,points[1].clone().sub(points[0]).toArray(),upper);
    const end=bone(`${type}${side}_end`,points[2].clone().sub(points[1]).toArray(),lower);
    chains.push({type,side,points,upper,lower,end,a:points[0].distanceTo(points[1]),b:points[1].distanceTo(points[2])});
  }
  root.updateMatrixWorld(true);
  const skeleton=new THREE.Skeleton(bones);skeleton.calculateInverses();
  const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o);});
  for(const old of meshes){
    let attachment=old,bindTo;
    while(attachment&&attachment!==root){if(attachment.userData.bindTo)bindTo=attachment.userData.bindTo;attachment=attachment.parent;}
    if(bindTo==='static')continue;
    const geometry=old.geometry;
    const toRoot=new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(old.matrixWorld);
    geometry.applyMatrix4(toRoot);
    const count=geometry.attributes.position.count,ids=new Uint16Array(count*4),weights=new Float32Array(count*4);
    const name=old.name;
    const limbMatch=name.match(/^(leg|sleeve)-(\d)/);
    const rigidMatch=name.match(/^(shoe|sole|hand|thumb)-(\d)/);
    let rigid=null,chain=null;
    if(limbMatch)chain=chains.find(c=>c.type===(limbMatch[1]==='leg'?'leg':'arm')&&c.side===Number(limbMatch[2]));
    if(rigidMatch)rigid=index[`${['shoe','sole'].includes(rigidMatch[1])?'leg':'arm'}${rigidMatch[2]}_end`];
    let ancestor=old.parent,isHead=false,isUmbrella=false;
    while(ancestor&&ancestor!==root){if(ancestor.name==='head')isHead=true;if(ancestor.name==='umbrella')isUmbrella=true;ancestor=ancestor.parent;}
    if(isHead)rigid=index.head;
    if(isUmbrella||name==='phone')rigid=index.arm1_end;
    if(bindTo&&index[bindTo]!==undefined)rigid=index[bindTo];
    for(let i=0;i<count;i++){
      const p=new THREE.Vector3().fromBufferAttribute(geometry.attributes.position,i);
      let first=index.hips,second=index.chest,w=smooth((p.y-1.92)/.5);
      if(rigid!==null){first=second=rigid;w=0;}
      else if(chain){
        const u=chain.points[1].clone().sub(chain.points[0]).normalize(),v=chain.points[2].clone().sub(chain.points[1]).normalize();
        const tangent=u.clone().add(v).normalize(),along=p.clone().sub(chain.points[1]).dot(tangent);
        first=bones.indexOf(chain.upper);second=bones.indexOf(chain.lower);w=smooth((along+.11)/.22);
        if(name.endsWith('end-0')){second=first;w=0;}
        if(name.endsWith('end-1')){first=second=bones.indexOf(chain.end);w=0;}
      }else if(name==='neck'){first=index.chest;second=index.head;w=smooth((p.y-2.63)/.15);}
      ids[i*4]=first;ids[i*4+1]=second;weights[i*4]=1-w;weights[i*4+1]=w;
    }
    geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    const skinned=new THREE.SkinnedMesh(geometry,old.material);skinned.name=name;skinned.castShadow=true;skinned.frustumCulled=false;
    root.add(skinned);skinned.bind(skeleton,root.matrixWorld);old.removeFromParent();
  }
  root.updateMatrixWorld(true);
  const rootInverse=()=>new THREE.Matrix4().copy(root.matrixWorld).invert();
  function pointLocal(object){return object.getWorldPosition(new THREE.Vector3()).applyMatrix4(rootInverse());}
  function swingRunningArm(chain,phase){
    // Shoulder-led FK in the chest frame keeps the elbow in a stable sagittal
    // plane. A wrist target + pole flips that plane when the hand passes the body.
    const sign=chain.side?1:-1,p=phase+chain.side*Math.PI;
    const shoulder=-.1-.5*Math.cos(p),flex=1.5+.10*Math.sin(p-.2);
    const upperDirection=V([sign*.08,-Math.cos(shoulder),Math.sin(shoulder)]).normalize();
    const lowerDirection=V([-sign*.045,-Math.cos(shoulder+flex),Math.sin(shoulder+flex)]).normalize();
    const restUpper=chain.points[1].clone().sub(chain.points[0]).normalize();
    const restLower=chain.points[2].clone().sub(chain.points[1]).normalize();
    const upperQ=new THREE.Quaternion().setFromUnitVectors(restUpper,upperDirection);
    const lowerQ=new THREE.Quaternion().setFromUnitVectors(restLower,lowerDirection);
    chain.upper.quaternion.copy(upperQ);
    chain.lower.quaternion.copy(upperQ.clone().invert().multiply(lowerQ));
    // Palms face inward, thumbs up; keep this forearm twist constant through a stride.
    chain.end.quaternion.setFromAxisAngle(restLower,-sign*Math.PI/2);
  }
  function solve(chain,target,pole,footAngle=0,handDirection=null){
    root.updateMatrixWorld(true);
    const start=pointLocal(chain.upper),direction=target.clone().sub(start),distance=THREE.MathUtils.clamp(direction.length(),Math.abs(chain.a-chain.b)+.002,chain.a+chain.b-.002);direction.normalize();
    const bend=pole.clone().sub(start);bend.addScaledVector(direction,-bend.dot(direction)).normalize();
    const along=(chain.a*chain.a-chain.b*chain.b+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,chain.a*chain.a-along*along));
    const joint=start.clone().addScaledVector(direction,along).addScaledVector(bend,height);
    const end=start.clone().addScaledVector(direction,distance);
    const upperQ=new THREE.Quaternion().setFromUnitVectors(chain.points[1].clone().sub(chain.points[0]).normalize(),joint.clone().sub(start).normalize());
    const lowerQ=new THREE.Quaternion().setFromUnitVectors(chain.points[2].clone().sub(chain.points[1]).normalize(),end.clone().sub(joint).normalize());
    const parentQ=chain.upper.parent.getWorldQuaternion(new THREE.Quaternion());
    const rootQ=root.getWorldQuaternion(new THREE.Quaternion());parentQ.premultiply(rootQ.invert());
    chain.upper.quaternion.copy(parentQ.invert().multiply(upperQ));
    chain.lower.quaternion.copy(upperQ.clone().invert().multiply(lowerQ));
    // Independent ankle orientation keeps a stance shoe flat on the platform.
    const endQ=handDirection?new THREE.Quaternion().setFromUnitVectors(chain.points[2].clone().sub(chain.points[1]).normalize(),V(handDirection).normalize()):chain.type==='arm'&&(pose==='run'||pose==='jump')?lowerQ.clone():new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),footAngle);
    chain.end.quaternion.copy(lowerQ.clone().invert().multiply(endQ));
    return {target:target.toArray(),actual:end.toArray()};
  }
  const duration=pose==='run'?.8:pose==='jump'?2.4:4;
  function update(time){
    const t=((time%duration)+duration)%duration,phase=t/duration*Math.PI*2;
    hip.position.set(0,1.61,0);hip.quaternion.identity();chest.quaternion.identity();head.quaternion.identity();
    const feet=[V([-.16,.17,0]),V([.16,.17,0])],arms=rest.arms.map(p=>V(p[2]));
    let angles=[0,0],contacts=[true,true],paperFrame=null;
    if(PAPER_POSES[pose]){
      paperFrame=paperPoseFrame(pose,phase);
      hip.position.set(...paperFrame.hip);hip.rotation.set(...paperFrame.hipRotation);chest.rotation.set(...paperFrame.chest);head.rotation.set(...paperFrame.head);
      paperFrame.feet.forEach((p,i)=>feet[i].set(...p));paperFrame.arms.forEach((p,i)=>arms[i].set(...p));
      angles=paperFrame.angles;contacts=paperFrame.contacts;
    }else if(pose==='run'){
      hip.position.y=1.49+.035*Math.cos(phase*2);chest.rotation.set(.11,.045*Math.sin(phase),.025*Math.sin(phase));
      for(let i=0;i<2;i++){
        const cycle=(t/duration+i*.5)%1,stance=cycle<.42,u=stance?cycle/.42:(cycle-.42)/.58;
        feet[i].z=stance?THREE.MathUtils.lerp(.46,-.46,u):THREE.MathUtils.lerp(-.46,.46,smooth(u));
        feet[i].y=.17+(stance?0:.43*Math.sin(Math.PI*u));contacts[i]=stance;
        angles[i]=stance?0:-.45*Math.sin(Math.PI*u);
      }
      head.rotation.x=-.055;
    }else if(pose==='jump'){
      let crouch=0,lift=0,tuck=0,raise=0;
      if(t<.45)crouch=.3*smooth(t/.45);
      else if(t<.62){crouch=.3*(1-smooth((t-.45)/.17));raise=smooth((t-.45)/.17);}
      else if(t<1.32){const u=(t-.62)/.7;lift=4*.55*u*(1-u);tuck=.16*Math.sin(Math.PI*u);raise=1;contacts=[false,false];}
      else if(t<1.52){crouch=.29*smooth((t-1.32)/.2);raise=1-smooth((t-1.32)/.2);}
      else if(t<2.05)crouch=.29*(1-smooth((t-1.52)/.53));
      hip.position.y=1.61-crouch+lift;
      chest.rotation.x=.35*crouch;
      for(let i=0;i<2;i++){
        feet[i].set(i?.18:-.18,.17+lift+tuck,-.05*tuck);
        arms[i].set((i?1:-1)*(.32+.25*raise),1.75+1.25*raise,.12-.4*crouch);
      }
      head.rotation.x=-.18*crouch;
    }else{
      const breath=Math.sin(phase);
      hip.position.x=.014*Math.sin(phase);hip.position.y=(pose==='rain'?1.63:1.61)+(pose==='rain'?.003:.006)*breath;
      chest.rotation.set(.008*breath,.012*Math.sin(phase),-.008*Math.sin(phase));
      head.rotation.set(.018*Math.sin(phase+.6),.04*Math.sin(phase*.999),.012*Math.sin(phase));
      if(pose==='phone')arms[0].z+=.035*Math.sin(phase);
      // Keep held props steady; tiny chest motion is absorbed at the elbow.
    }
    root.updateMatrixWorld(true);
    const diagnostics=[];
    for(const chain of chains){
      if(chain.type==='leg')diagnostics.push(solve(chain,feet[chain.side],V(paperFrame?.legPoles[chain.side]||[chain.side?.2:-.2,.9,1.4]),angles[chain.side]));
      else if(pose==='run')swingRunningArm(chain,phase);
      else{
        const pole=V(paperFrame?.armPoles[chain.side]||[chain.side?.8:-.8,2.12,-.2]);
        let handDirection=null;
        if(paperFrame){
          if(['like','think','shy','surprise','wave'].includes(pose))handDirection=[0,1,.05];
          if(pose==='wave'&&chain.side===1)handDirection=[.30*Math.sin(phase*2),1,0];
          if(pose==='wave'&&chain.side===0)handDirection=[-.15,-1,0];
          if(pose==='excited')handDirection=[chain.side?1:-1,.5,0];
          if(pose==='point'&&chain.side===1)handDirection=[1,.1,0];
          if(pose==='angry')handDirection=[chain.side?-1:1,.2,0];
          if(['sad','read','sleep'].includes(pose))handDirection=[chain.side?-.5:.5,0,1];
        }
        solve(chain,arms[chain.side],pole,0,handDirection);
      }
    }
    root.updateMatrixWorld(true);skeleton.update();
    return {time:t,contacts,feet:diagnostics,hip:hip.position.toArray()};
  }
  function clip(){
    const times=[],samples=bones.map(()=>({p:[],q:[]})),frames=Math.round(duration*30);
    for(let frame=0;frame<=frames;frame++){
      const t=frame/frames*duration;times.push(t);update(t);
      bones.forEach((b,i)=>{samples[i].p.push(...b.position.toArray());samples[i].q.push(...b.quaternion.toArray());});
    }
    const tracks=[];bones.forEach((b,i)=>{tracks.push(new THREE.VectorKeyframeTrack(`${b.name}.position`,times,samples[i].p),new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`,times,samples[i].q));});
    update(0);return new THREE.AnimationClip(`${pose}_joint_motion`,duration,tracks);
  }
  const rig={update,clip,bones,skeleton,duration};root.userData.rigged=true;
  // Non-serializable runtime references belong outside userData (GLTF serializes it).
  root.motion=rig;update(0);return rig;
}
