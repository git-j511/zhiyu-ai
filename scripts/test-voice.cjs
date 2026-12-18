'use strict';
// Offline smoke checks. No microphone, personal audio, browser or network needed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const source=n=>fs.readFileSync(path.join(__dirname,'..','dist',n),'utf8');
const {items}=require('./prepare-answers.cjs');
const probes=require('../dist/interview-probes.js');
const checks=Object.keys(probes).flatMap(i=>[items[+i].text,...probes[i].map(row=>row[0])]);

const sha=crypto.createHash('sha256');
for(let i=0;i<8;i++){
  const part=source('vendor/voice/cn-'+i+'.js').match(/voicePart\("([a-zA-Z0-9+/=]+)"\)/);
  assert(part);sha.update(Buffer.from(part[1],'base64'));
}
assert.equal(sha.digest('hex'),'29e42fcc9ed7c8510702fb151519b8b92b52db7253cc196abf2bba8ff9fb5c73');
assert(source('vendor/voice/LICENSE.txt').includes('Apache License'));

let service;
class Device{
  constructor(){service=this}
  start(){this.onstart()}
  stop(){this.onend()}
  abort(){this.off=true}
  send(t){this.onresult({results:t.map(transcript=>[{transcript}])})}
}
const env={document:{addEventListener(){}},window:{isSecureContext:true,SpeechRecognition:Device,addEventListener(){}},clearTimeout,setTimeout,queueMicrotask};
const audio=vm.runInNewContext(source('voice-engine.js')+'\ninterviewAudio',env);
const parts=vm.runInNewContext(source('interview-voice.js').replace('return {enter,newRoom,','return {phrases,enter,newRoom,')+'\ninterviewVoice.phrases',env);
assert.equal(checks.length,399);
for(const q of checks){
  const chunks=parts(q);
  assert(chunks.length&&chunks.every(s=>s.trim()&&s.length<=66),q);
}
assert(parts('解释 == 和 != 的区别。').join('').includes('双等号'));
const results=[],notes=[],states=[];
const events={text:s=>results.push(s),done:s=>notes.push(s),state:s=>states.push(s)};
const turn=audio.native(events);assert.equal(service.lang,'zh-CN');
assert(service.continuous&&service.interimResults);
service.send(['进']);service.send(['进程']);service.send(['进程','和线程']);service.send(['进程','和线程不同']);
const stale=service.onresult;
turn.stop();
stale({results:[[{transcript:'stale'}]]});
assert.deepEqual(results,['进','进程','进程和线程','进程和线程不同']);
assert.deepEqual(states,['waiting','listening']);
assert.deepEqual(notes,['']);assert(service.off);
const interrupted=audio.native(events);
interrupted.abort();assert(service.off);assert.equal(notes.length,1);
audio.native(events);service.onerror({error:'not-allowed'});assert.match(notes.at(-1),/权限/);
audio.native(events);service.onerror({error:'network'});assert.match(notes.at(-1),/连接失败/);
console.log('Voice OK: 8 model parts, 399 spoken prompts, interim replacements, stop, stale events, cancel and recognition failures.');

