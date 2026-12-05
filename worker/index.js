import {buildPrompt} from '../server/images.mjs';
import {heritage} from './heritage.js';
import {normalizePlan,POSES} from '../src/plan.js';
const send=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function handle(request,env,fetchImpl=fetch){
const path=new URL(request.url).pathname;
if(path==='/api/heritage')return heritage(request,env);
if(path==='/api/health')return send({ok:true,service:'blueprint-paper-studio'});
if(path==='/api/images/status')return send({configured:Boolean(env.OPENAI_API_KEY&&env.STUDIO_TOKEN),provider:'OpenAI',requiresAccessCode:true});
if(path==='/api/status')return send({planConfigured:Boolean(env.AI_API_KEY&&env.AI_MODEL&&env.STUDIO_TOKEN),imagesConfigured:Boolean(env.OPENAI_API_KEY&&env.STUDIO_TOKEN)});
if(!['/api/plan','/api/images/generate'].includes(path))return path.startsWith('/api/')?send({error:'接口不存在'},404):env.ASSETS.fetch(request);
if(request.method!=='POST')return send({error:'请使用 POST'},405);
if(!env.STUDIO_TOKEN)return send({error:'创作服务尚未启用。可使用本地方案和 3D 工作室。'},503);
if(request.headers.get('Authorization')!=='Bearer '+env.STUDIO_TOKEN)return send({error:'请输入正确的创作者访问码。'},401);
const origin=request.headers.get('Origin');if(origin&&origin!==new URL(request.url).origin)return send({error:'请求来源不匹配'},403);
if(!request.headers.get('Content-Type')?.startsWith('application/json'))return send({error:'需要 JSON 请求'},415);
let input;try{const reader=request.body?.getReader();if(!reader)return send({error:'请求为空'},400);let total=0,chunks=[];while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>12000){await reader.cancel();return send({error:'请求过大'},413);}chunks.push(value);}const raw=new Uint8Array(total);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.length;}input=JSON.parse(new TextDecoder().decode(raw));}catch{return send({error:'请求格式不正确'},400);}
if(typeof input.prompt!=='string'||input.prompt.trim().length<2||input.prompt.length>1200)return send({error:'请输入 2–1200 字的描述'},400);
try{
if(path==='/api/plan'){
if(!env.AI_API_KEY||!env.AI_MODEL)return send({error:'AI 模型尚未配置，请使用本地方案。'},503);
const endpoint=env.AI_BASE_URL||'https://api.deepseek.com';if(!endpoint.startsWith('https://'))return send({error:'服务配置无效'},503);
const response=await fetchImpl(endpoint.replace(/\/$/,'')+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+env.AI_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(60000),body:JSON.stringify({model:env.AI_MODEL,response_format:{type:'json_object'},messages:[{role:'system',content:'Return a JSON character plan only. Fields pose,expression,outfit,hair,color,caption. pose allowed: '+POSES.join(',')+'. expression auto,smile,joy,love,thinking,sad,angry,shy,wow,sleepy,wink; outfit auto,dress,casual,coat; hair auto,bun,double,beanie; color hex; caption at most 16 Chinese characters. Choose from existing actions. Never promise new topology or firmware.'},{role:'user',content:input.prompt}]})});
if(!response.ok)return send({error:'AI 服务暂不可用，请检查模型配置或额度。'},502);
const data=await response.json();return send({plan:normalizePlan(JSON.parse(data.choices[0].message.content))});}
if(!env.OPENAI_API_KEY)return send({error:'图片服务尚未配置',code:'NOT_CONFIGURED'},503);
if(!['1024x1024','1536x1024','1024x1536'].includes(input.size)||!['single','sheet'].includes(input.layout))return send({error:'画幅或构图无效'},400);
const response=await fetchImpl('https://api.openai.com/v1/images/generations',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(180000),body:JSON.stringify({model:env.OPENAI_IMAGE_MODEL||'gpt-image-2',prompt:buildPrompt(input),size:input.size,quality:'medium',n:1,output_format:'png'})});
if(!response.ok)return send({error:'图片服务暂不可用，请检查额度或模型权限。'},502);
const data=await response.json(),b=data.data?.[0]?.b64_json;if(typeof b!=='string'||b.length>28000000||!b.startsWith('iVBORw0KGgo'))return send({error:'未收到有效 PNG'},502);
return send({image:'data:image/png;base64,'+b,prompt:input.prompt,size:input.size});
}catch{return send({error:'生成失败或超时，请稍后再试。'},502);}
}
export default {fetch:(request,env)=>handle(request,env)};

