import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createImageHandler,STYLE} from '../server/images.mjs';

// Transport fixture only: never used as a generated image in the application.
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ1sAAAAASUVORK5CYII=';
const scene={prompt:'小发髻纸人在雨中等公交',size:'1024x1024',layout:'single'};
async function fixture(t,options={}){
  const server=createServer(createImageHandler(options));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const base=`http://127.0.0.1:${server.address().port}`;
  return {base,post:(body=scene,headers={})=>fetch(`${base}/api/images/generate`,{
    method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)
  })};
}
const configured={getConfig:()=>({OPENAI_API_KEY:'private-test-key'})};

test('unconfigured service reports setup without making a paid request',async t=>{
  const {base,post}=await fixture(t,{getConfig:()=>({}),fetchImpl:()=>assert.fail('Unexpected upstream call')});
  assert.deepEqual(await(await fetch(`${base}/api/images/status`)).json(),{configured:false,provider:'OpenAI'});
  const res=await post();assert.equal(res.status,503);assert.equal((await res.json()).code,'NOT_CONFIGURED');
});

test('valid request preserves Chinese scene, style, layout and server-only credentials',async t=>{
  let upstream;
  const {base,post}=await fixture(t,{getConfig:()=>({OPENAI_API_KEY:'private-test-key',OPENAI_IMAGE_MODEL:'gpt-image-2'}),
    fetchImpl:async(url,options)=>{upstream={url,...options};return Response.json({data:[{b64_json:png}]});}});
  const status=await(await fetch(`${base}/api/images/status`)).text();assert.ok(!status.includes('private-test-key'));
  const res=await post({...scene,layout:'sheet',size:'1024x1536'});
  assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
  const result=await res.json();assert.equal(result.image,`data:image/png;base64,${png}`);assert.equal(result.prompt,scene.prompt);
  assert.equal(upstream.url,'https://api.openai.com/v1/images/generations');
  assert.equal(upstream.headers.Authorization,'Bearer private-test-key');
  const body=JSON.parse(upstream.body);
  assert.equal(body.model,'gpt-image-2');assert.equal(body.output_format,'png');assert.equal(body.n,1);
  assert.equal(body.size,'1024x1536');assert.ok(body.prompt.includes(STYLE));
  assert.ok(body.prompt.includes(scene.prompt));assert.match(body.prompt,/2 by 2/);
  assert.ok(!JSON.stringify(result).includes('private-test-key'));
});

test('invalid input and cross-origin requests never reach upstream',async t=>{
  const {base,post}=await fixture(t,{...configured,fetchImpl:()=>assert.fail('Unexpected upstream call')});
  for(const body of [null,{...scene,prompt:''},{...scene,prompt:'a'.repeat(1201)},{...scene,size:'999x999'},{...scene,layout:'free'}]){
    assert.equal((await post(body)).status,400);
  }
  assert.equal((await post(scene,{Origin:'https://other.example'})).status,403);
  assert.equal((await post(scene,{'Content-Type':'text/plain'})).status,415);
  assert.equal((await fetch(`${base}/api/images/generate`)).status,405);
  assert.equal((await fetch(`${base}/api/images/generate`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{broken'})).status,400);
});

test('upstream errors are safely translated and release the next request',async t=>{
  let calls=0;
  const {post}=await fixture(t,{...configured,fetchImpl:async()=>{
    calls++;return calls===1?Response.json({error:'private-test-key upstream details'},{status:401}):Response.json({data:[{b64_json:png}]});
  }});
  const failed=await post();assert.equal(failed.status,502);assert.ok(!(await failed.text()).includes('private-test-key'));
  assert.equal((await post()).status,200);
});

test('invalid image is rejected rather than presented as success',async t=>{
  const {post}=await fixture(t,{...configured,fetchImpl:async()=>Response.json({data:[{url:'https://unexpected.example/image'}]})});
  assert.equal((await post()).status,502);
});

test('concurrent submissions do not trigger duplicate generation',async t=>{
  let release,started;
  const start=new Promise(resolve=>{started=resolve;});
  const pending=new Promise(resolve=>{release=resolve;});
  const {post}=await fixture(t,{...configured,fetchImpl:async()=>{started();await pending;return Response.json({data:[{b64_json:png}]});}});
  const first=post();await start;
  assert.equal((await post()).status,429);release();assert.equal((await first).status,200);
});

test('timeout aborts upstream and allows retry',async t=>{
  let calls=0;
  const {post}=await fixture(t,{...configured,timeoutMs:25,fetchImpl:async(_url,{signal})=>{
    if(++calls>1)return Response.json({data:[{b64_json:png}]});
    return new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}));
  }});
  assert.equal((await post()).status,504);assert.equal((await post()).status,200);
});
