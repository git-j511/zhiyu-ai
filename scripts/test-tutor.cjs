'use strict';
// node scripts/test-tutor.cjs [path-to-offline-directory]
// Validate the hosted assets and, if present, every byte in the offline GGUF.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const dist=path.resolve(__dirname,'../dist'),offline=process.argv[2];
const read=(root,name)=>fs.readFileSync(path.join(root,name),'utf8');
const base='vendor/tutor/';
const model=JSON.parse(read(dist,base+'model.js').trim().replace(/^window\.zhiyuModel=/,'').replace(/;$/,''));
assert.equal(model.parts.length,Math.ceil(model.size/model.chunk));
assert.equal(model.sha,'9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031');
assert.equal(new URL(model.url).origin,'https://huggingface.co');
assert.equal(read(dist,base+'source.js').trim(),'window.zhiyuBundledModel=false;');
const runtime=read(dist,base+'runtime.js').match(/data:application\/wasm;base64,([A-Za-z0-9+/=]+)/);
assert(runtime&&WebAssembly.validate(Buffer.from(runtime[1],'base64')),'invalid WebAssembly runtime');
assert(!fs.existsSync(path.join(dist,base,'weights')),'Keep the weights outside the site archive');
console.log('Runtime, hosting mode and Qwen3 manifest OK');
if(offline){
  for(const name of ['index.html','app.js','tutor.js','tutor.css','tutor-engine.js','review-model.js','local-review.js',
    'local-review.css','answer-evaluator.js','answer-review.js','projects.js','interviews.js','interview-engine.js',
    'interview-voice.js',base+'model.js',base+'runtime.js',base+'LICENSE.txt']){
    assert(read(dist,name)===read(offline,name),name+' differs from dist');
  }
  assert.equal(read(offline,base+'source.js').trim(),'window.zhiyuBundledModel=true;');
  assert(read(offline,'打开AI助手.html').includes('index.html#assistant'));
  assert(read(offline,'打开AI批改.html').includes('index.html#bank/t=问答与项目'));
  assert(read(offline,'打开语音面试.html').includes('index.html#interviews'));
  const digest=createHash('sha256');
  let count=0;
  for(const [i,hash] of model.parts.entries()){
    const script=read(offline,base+'weights/'+i+'.js');
    const match=/document\.currentScript\.onShard\("([A-Za-z0-9+/=]+)"\);\s*$/.exec(script);
    assert(match,'missing part '+i);
    const part=Buffer.from(match[1],'base64');
    assert.equal(part.length,Math.min(model.chunk,model.size-count));
    assert.equal(createHash('sha256').update(part).digest('hex'),hash,'damaged part '+i);
    count+=part.length;digest.update(part);
  }
  assert.equal(count,model.size);
  assert.equal(digest.digest('hex'),model.sha);
  console.log('Offline entry, runtime and '+model.parts.length+' GGUF chunks verified, '+count+' model bytes');
}
