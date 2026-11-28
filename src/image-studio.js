import './image-studio.css';
const $=id=>document.getElementById(id);
const dialog=$('image-studio'),form=$('image-form'),prompt=$('image-prompt'),generate=$('generate-image');
let configured=false,active=null,resultURL=null;
const status=message=>{$('image-status').textContent=message;};
function controls(busy){
  generate.disabled=busy||!configured;generate.textContent=busy?'正在生成…':'生成蓝图图片 ↗';
  $('cancel-image').hidden=!busy;$('image-loading').hidden=!busy;
  form.setAttribute('aria-busy',String(busy));
  for(const el of form.querySelectorAll('textarea,select,[data-image-prompt]'))el.disabled=busy;
}
async function checkService(){
  try{
    const response=await fetch('./api/images/status',{cache:'no-store'});
    if(!response.ok)throw new Error();
    const data=await response.json();configured=data.configured===true;
    $('image-service').textContent=configured?'图片服务已配置 · OpenAI':'图片服务尚未配置';
  }catch{configured=false;$('image-service').textContent='暂时无法连接图片服务，请稍后重试。';}
  $('image-setup').hidden=configured;controls(Boolean(active));
}
function updateCount(){$('image-count').textContent=`${prompt.value.length} / 1200`;}
$('open-image-studio').addEventListener('click',()=>{dialog.showModal();if(!active)checkService();});
$('close-image-studio').addEventListener('click',()=>dialog.close());
// Closing the dialog leaves an in-flight request running; reopening shows its result.
$('check-image-service').addEventListener('click',checkService);
prompt.addEventListener('input',updateCount);
document.querySelectorAll('[data-image-prompt]').forEach(button=>button.addEventListener('click',()=>{prompt.value=button.dataset.imagePrompt;$('image-layout').value=button.textContent==='下班四连'?'sheet':'single';updateCount();prompt.focus();}));
$('cancel-image').addEventListener('click',()=>active?.abort());
form.addEventListener('submit',async event=>{
  event.preventDefault();if(active||!configured)return;
  if(prompt.value.trim().length<2){status('请至少输入两个字的动作或场景描述。');prompt.focus();return;}
  const request={prompt:prompt.value.trim(),layout:$('image-layout').value,size:$('image-size').value};
  const controller=new AbortController();active=controller;controls(true);status('正在生成，可关闭窗口继续编辑 3D 角色。');
  try{
    const response=await fetch('./api/images/generate',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+$('image-access').value},body:JSON.stringify(request),signal:controller.signal});
    let data;try{data=await response.json();}catch{throw new Error('图片服务返回异常，请稍后重试。');}
    if(!response.ok){if(data.code==='NOT_CONFIGURED'){configured=false;$('image-setup').hidden=false;$('image-service').textContent='图片服务尚未配置';}throw new Error(data.error||'生成失败，请重试。');}
    if(typeof data.image!=='string'||!data.image.startsWith('data:image/png;base64,'))throw new Error('未收到有效的图片，请重试。');
    const bytes=Uint8Array.from(atob(data.image.split(',')[1]),c=>c.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
    const preview=new Image();preview.src=url;try{await preview.decode();}catch{URL.revokeObjectURL(url);throw new Error('图片无法显示，请重试。');}
    const old=resultURL;resultURL=url;$('generated-image').src=url;$('generated-image').alt=`生成的蓝图纸人：${request.prompt}`;
    $('image-result-label').textContent=`生成结果 · ${request.size.replace('x',' × ')}`;
    $('image-result-description').textContent=request.prompt;
    const download=$('download-generated-image');download.href=url;download.download=`蓝图纸人-${Date.now()}.png`;download.hidden=false;
    if(old)URL.revokeObjectURL(old);status('生成完成。可以下载 PNG，或修改描述再画一张。');
  }catch(error){status(controller.signal.aborted?'已取消等待。服务端已尝试中止请求；已开始的生成仍可能计费。':error.message);}
  finally{active=null;controls(false);}
});
addEventListener('pagehide',()=>{active?.abort();if(resultURL)URL.revokeObjectURL(resultURL);});
