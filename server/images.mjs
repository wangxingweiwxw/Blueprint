export const STYLE = `Create a finished 2D blueprint character illustration. Cobalt blue background (#123dcc), fine warm ivory hand-drawn outlines, restrained sketch texture, generous negative space. Keep the same recognizable character: a small top bun, slim adult proportions around 6.5 heads tall, long thin limbs, minimal dot/line eyes and a tiny expressive mouth, simple long coat or casual clothes. Natural human joint positions. Convey emotion through gesture. Full body with hands and feet inside the frame. No chibi proportions, oversized head, spherical toy limbs, photorealism, 3D render, glossy plastic, technical dimensions, labels, watermark or typography. Interpret the requested action and scene faithfully using this visual language.`;
export function buildPrompt({prompt,layout}) {
  return `${STYLE}\nComposition: ${layout==='sheet'?'Four clearly separated poses of the SAME character in a balanced 2 by 2 character sheet, consistent clothing and identity, no panel borders.':'One character in one coherent scene, centered readable silhouette.'}\nUser scene description:\n${prompt}`;
}
const sizes=new Set(['1024x1024','1536x1024','1024x1536']);
export function createImageHandler({getConfig=()=>process.env,fetchImpl=fetch,timeoutMs=180000}={}) {
  let busy=false;
  return async function handle(req,res,next=()=>{res.writeHead(404);res.end();}) {
    const path=new URL(req.url,'http://localhost').pathname;
    if(!path.startsWith('/api/images'))return next();
    const send=(status,data)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}};
    const config=getConfig(),key=config.OPENAI_API_KEY?.trim(),model=config.OPENAI_IMAGE_MODEL?.trim()||'gpt-image-2';
    if(path==='/api/images/status'&&req.method==='GET')return send(200,{configured:Boolean(key),provider:'OpenAI'});
    if(path!=='/api/images/generate')return send(404,{error:'找不到图片接口。'});
    if(req.method!=='POST')return send(405,{error:'请使用 POST 请求。'});
    if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)return send(403,{error:'请从本站发起生成请求。'});}catch{return send(403,{error:'请求来源无效。'});}}
    if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'请求格式必须为 JSON。'});
    let input;
    try{
      const chunks=[];let bytes=0;
      for await(const chunk of req){bytes+=Buffer.byteLength(chunk);if(bytes>12000)return send(413,{error:'描述太长，请缩短后再试。'});chunks.push(Buffer.from(chunk));}
      input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }catch{return send(400,{error:'请求内容无效，请重试。'});}
    if(!input||typeof input.prompt!=='string'||input.prompt.trim().length<2||input.prompt.trim().length>1200)return send(400,{error:'请输入 2–1200 字的动作或场景描述。'});
    if(!sizes.has(input.size)||!['single','sheet'].includes(input.layout))return send(400,{error:'请选择有效的画幅和构图。'});
    if(!key)return send(503,{code:'NOT_CONFIGURED',error:'图片服务尚未配置。请在本机 app/.env.local 中填写 OPENAI_API_KEY，再重启服务。'});
    if(busy)return send(429,{error:'已有图片正在生成，请等待完成后再试。'});
    busy=true;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    const disconnect=()=>{if(!res.writableEnded)controller.abort();};res.on('close',disconnect);
    try{
      const response=await fetchImpl('https://api.openai.com/v1/images/generations',{
        method:'POST',headers:{'Authorization':`Bearer ${key}`,'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify({model,prompt:buildPrompt({prompt:input.prompt.trim(),layout:input.layout}),size:input.size,quality:'medium',n:1,output_format:'png'})
      });
      if(!response.ok){
        const messages={401:'图片服务密钥无效，请检查本地配置。',403:'图片服务权限不足，请检查账号的模型访问权限。',429:'图片服务额度不足或请求频繁，请稍后重试或检查额度。',400:'图片服务未接受这次请求，请调整描述或检查模型配置。'};
        return send(response.status===429?429:502,{error:messages[response.status]||'图片服务暂时不可用，请稍后重试。'});
      }
      const data=await response.json(),base64=data.data?.[0]?.b64_json;
      if(typeof base64!=='string'||base64.length>28_000_000||!base64.startsWith('iVBORw0KGgo'))return send(502,{error:'图片服务未返回有效的 PNG，请重试。'});
      send(200,{image:`data:image/png;base64,${base64}`,prompt:input.prompt.trim(),size:input.size});
    }catch(error){if(!res.destroyed)send(controller.signal.aborted?504:502,{error:controller.signal.aborted?'生成超时，请稍后重试。':'无法连接图片服务，请检查网络后重试。'});}
    finally{clearTimeout(timer);res.off('close',disconnect);busy=false;}
  };
}
