export const SOURCE='https://www.ihchina.cn/project_details/14296/';
export const MOTIFS=[['flower','团花','植物花卉'],['lotus','莲瓣','植物花卉'],['fish','游鱼','动物'],['bird','飞鸟','动物'],['diamond','菱格','几何'],['dot','点阵','几何']].map(([id,name,category])=>({id,name,category}));
export function recommend(wish){return /远|行|旅/.test(wish)?'bird':/年|丰|鱼/.test(wish)?'fish':/静|学习|考/.test(wish)?'lotus':/生日|朋友|祝/.test(wish)?'flower':'diamond';}
export const STEPS=[{title:'刻版：让纹样留下空隙',text:'传统蓝印花布使用镂空花版。这里以选择纹样和排列密度模拟设计环节，不替代实际刻版教学。'},{title:'刮浆：为白色留位置',text:'防染浆覆盖需要留白的区域。拖动密度滑块，观察纹样如何在衣服表面重复。'},{title:'染色与显纹',text:'体验蓝白反差。实际工艺涉及浸染、氧化与后续处理，这里将过程压缩为视觉演示。'}];
