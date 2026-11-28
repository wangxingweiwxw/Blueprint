// Poses interpreted from paperpeople.png. Keep adult proportions from the existing rig.
export const PAPER_POSES = {
  like: {label:'喜欢',expression:'love',hair:'bun',outfit:'dress',note:'双手合在胸前，轻轻点头'},
  think: {label:'思考',expression:'thinking',hair:'beanie',outfit:'dress',note:'一手托下巴，一手托肘'},
  excited: {label:'兴奋',expression:'joy',hair:'double',outfit:'dress',note:'张开双臂，轻抬一只脚'},
  sad: {label:'难过',expression:'sad',hair:'bun',outfit:'casual',note:'坐下抱膝，低头缓缓呼吸'},
  angry: {label:'生气',expression:'angry',hair:'double',outfit:'dress',note:'抱臂站稳，眉头微皱'},
  shy: {label:'害羞',expression:'shy',hair:'double',outfit:'dress',note:'双手托腮，单脚向后抬起'},
  surprise: {label:'惊讶',expression:'wow',hair:'double',outfit:'dress',note:'双手捂嘴，肩膀轻轻收起'},
  point: {label:'指向',expression:'wow',hair:'bun',outfit:'dress',note:'伸出食指，目光转向手指方向'},
  relax: {label:'放松',expression:'sleepy',hair:'bun',outfit:'casual',note:'坐着伸展，双手枕在脑后'},
  read: {label:'阅读',expression:'smile',hair:'bun',outfit:'casual',note:'趴着看书，双腿交替轻摆'},
  sleep: {label:'睡觉',expression:'sleepy',hair:'bun',outfit:'casual',note:'伏在桌上，肩背缓缓起伏'},
  tea: {label:'喝茶',expression:'sleepy',hair:'bun',outfit:'coat',note:'双手捧杯，低头感受热气'},
  wave: {label:'再见',expression:'wink',hair:'bun',outfit:'dress',note:'抬手挥别，手腕轻轻摆动'},
};
export const EXPRESSIONS = {
  smile:'微微一笑',joy:'开心大笑',love:'喜欢眯眼',thinking:'疑惑思考',
  sad:'难过低眉',angry:'生气皱眉',shy:'害羞脸红',wow:'惊讶张嘴',sleepy:'闭眼放松',wink:'眨眼再见'
};

// All target positions are in character coordinates, above the platform.
export function paperPoseFrame(pose,phase){
  const b=Math.sin(phase),f={hip:[0,1.61,0],hipRotation:[0,0,0],chest:[.008*b,0,0],head:[0,0,0],
    arms:[[-.36,1.7,.12],[.36,1.7,.12]],feet:[[-.16,.17,0],[.16,.17,0]],
    armPoles:[[-.60,2.03,.55],[.60,2.03,.55]],legPoles:[[-.2,.9,1.4],[.2,.9,1.4]],angles:[0,0],contacts:[true,true]};
  switch(pose){
    case 'like':f.arms=[[-.065,2.34,.38],[.065,2.34,.38]];f.head=[.05+.035*b,0,-.06];break;
    case 'think':f.arms=[[.12,2.16,.35],[.025,2.80,.28]];f.head=[-.035,.08+.045*b,.10];break;
    case 'excited':f.arms=[[-.91,2.87+.035*b,.06],[.91,2.87+.035*b,.06]];f.feet[0]=[-.48,.34,-.09];f.contacts[0]=false;f.hip[0]=.07;break;
    case 'sad':f.hip=[0,.20,0];f.chest=[.34,0,0];f.head=[.27+.018*b,0,0];f.feet=[[-.21,.17,.76],[.21,.17,.76]];f.legPoles=[[-.22,1.6,.55],[.22,1.6,.55]];f.arms=[[-.20,.84,.57],[.20,.84,.57]];f.armPoles=[[-.58,.8,.44],[.58,.8,.44]];break;
    case 'angry':f.arms=[[.22,2.19,.29],[-.22,2.24,.37]];f.feet=[[-.30,.17,0],[.30,.17,0]];f.head=[.05,-.05+.025*b,0];f.chest=[.015*b,0,0];break;
    case 'shy':f.arms=[[-.13,2.82,.25],[.13,2.82,.25]];f.feet[1]=[.34,.60,-.47];f.angles[1]=-.55;f.contacts[1]=false;f.hip[0]=-.06;f.head=[.08,0,.10+.025*b];break;
    case 'surprise':f.arms=[[-.065,2.79,.30],[.065,2.79,.30]];f.head=[-.055+.015*b,0,0];break;
    case 'point':f.arms=[[-.43,1.78,.06],[1.07,2.59,.04]];f.head=[0,.35,0];break;
    case 'relax':f.hip=[0,.20,-.03];f.chest=[-.20,0,0];f.head=[-.10,0,0];f.feet=[[-.24,.17,.96],[.24,.17,.96]];f.arms=[[-.19,1.59,-.40],[.19,1.59,-.40]];f.armPoles=[[-1,1.31,-.1],[1,1.31,-.1]];break;
    case 'read':f.hip=[0,.19,-.20];f.hipRotation=[1.42,0,0];f.head=[-.85+.018*b,0,0];f.chest=[0,0,0];f.feet=[[-.20,.96+.03*b,-.85],[.20,.96-.03*b,-.85]];f.angles=[-1.1,-1.1];f.contacts=[false,false];f.legPoles=[[-.2,.12,-.8],[.2,.12,-.8]];f.arms=[[-.27,.23,1.12],[.27,.23,1.12]];f.armPoles=[[-.6,.13,.65],[.6,.13,.65]];break;
    case 'sleep':f.hip=[0,.82,0];f.chest=[1.20+.008*b,0,0];f.head=[-.15,0,.1];f.feet=[[-.22,.17,.48],[.22,.17,.48]];f.arms=[[-.22,1.65,.65],[.22,1.65,.65]];f.armPoles=[[-.62,1.61,.38],[.62,1.61,.38]];break;
    case 'tea':f.arms=[[-.15,2.16,.43],[.24,2.16,.43]];f.head=[.12+.025*b,0,-.025];break;
    case 'wave':f.arms=[[-.40,1.75,.12],[.60+.065*Math.sin(phase*2),3.00,.12]];f.head=[0,.06,.04];break;
  }
  return f;
}
