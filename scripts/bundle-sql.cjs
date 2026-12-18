'use strict';
// Keep the engine readable in scripts/ and ship it as a plain string so
// the Web Worker works when opening an unpacked offline copy via file:.
const fs=require('node:fs'),path=require('node:path');
const engine=fs.readFileSync(path.join(__dirname,'sql-lab.py'),'utf8').replaceAll('\r\n','\n');
fs.writeFileSync(path.join(__dirname,'../dist/sql-engine.js'),"const sqlProgram="+JSON.stringify(engine)+";\n");
