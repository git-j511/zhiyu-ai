'use strict';
// Use the unpacked npm tarball of pyodide@314.0.8 together with MPL.txt and PSF.txt.
// The five original files stay byte-identical after decoding. A classic script
// makes the assets available on file: pages, where fetch is not available.
const fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib');
const src=process.argv[2],dest=path.join(__dirname,'../dist/vendor');
const version='314.0.8',python='3.14.2';
const read=file=>fs.readFileSync(path.join(src,file));
if(JSON.parse(read('package/package.json')).version!==version||
   JSON.parse(read('package/pyodide-lock.json')).info.python!==python) throw Error('Unexpected Python build');
const data={};
for(const name of ['pyodide.mjs','pyodide.asm.mjs','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip']){
  const original=read('package/'+name);
  data[name]=zlib.gzipSync(original,{level:9}).toString('base64');
  if(!zlib.gunzipSync(Buffer.from(data[name],'base64')).equals(original))throw Error('Bad encoding');
}
const notices=[
  'Pyodide '+version+' • Mozilla Public License 2.0',
  'Unmodified runtime distributed in gzip format. Source and build instructions:',
  'https://github.com/pyodide/pyodide/tree/'+version,
  'https://www.npmjs.com/package/pyodide/v/'+version,
  'CPython '+python+' • https://github.com/python/cpython/tree/v'+python,
  '',read('MPL.txt').toString(),'','CPython '+python,read('PSF.txt').toString()
];
fs.writeFileSync(path.join(dest,'python-LICENSE.txt'),notices.join('\n'));
fs.writeFileSync(path.join(dest,'python314.js'),'// Pyodide '+version+' + CPython '+python+' | see python-LICENSE.txt\nwindow.zhiyuPython314='+JSON.stringify(data)+';\n');
console.log('Runtime bytes',fs.statSync(path.join(dest,'python314.js')).size);
