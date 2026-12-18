"""Prepare the Mandarin recognizer for the hosted app and double-click file: use.
Usage: python scripts/bundle-voice.py DIRECTORY_WITH_THE_FOUR_INPUTS
Inputs, URLs and checksums below. No audio samples are bundled.
"""
import base64, gzip, hashlib, io, pathlib, re, sys, tarfile, zipfile
base = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parents[1] / 'dist' / 'vendor' / 'voice'
out.mkdir(exist_ok=True, parents=True)
notices = ['''Speech recognition in Zhiyu AI

vosk-browser 0.0.8 by Ciaran O'Reilly, Apache License 2.0
https://github.com/ccoreilly/vosk-browser
Includes Vosk (Alpha Cephei) and Kaldi compiled to WebAssembly.
The worker is modified to use a local Blob, keep files in memory only,
and distinguish the last result from intermediate sentence endings.

vosk-model-small-cn-0.22, Alpha Cephei, Apache License 2.0
https://alphacephei.com/vosk/models
Repackaged, unchanged model data. Data files load only on request.
''']
def verify(name, link, expected):
    content = (base / name).read_bytes()
    if hashlib.sha256(content).hexdigest() != expected:
        raise ValueError('Checksum mismatch: ' + name)
    notices.append(name+'  '+link+'\nSHA-256 '+expected)
    return io.BytesIO(content)

js_source = verify('voice-browser.tgz','https://registry.npmjs.org/vosk-browser/-/vosk-browser-0.0.8.tgz',
                   'fd16fc7e64c935d7a79cf07c8f67d84232b6485376a59144af8a234979a9a4b4')
cn = verify('voice-cn.zip','https://alphacephei.com/vosk/models/vosk-model-small-cn-0.22.zip',
            '3af8b0e7e0f835ae9d414ce5df580237a3cfb08d586c9fbbb0f7ff29ad5b14ba')
apache = verify('voice-apache.txt','https://www.apache.org/licenses/LICENSE-2.0.txt',
                'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30')
uuid = verify('voice-uuid.txt','https://cdn.jsdelivr.net/npm/uuid@9.0.0/LICENSE.md',
              'beaa6b04fb82e41dd2ad679e19e27953afb5999b1abbb455b6564e78ebfeb332')
notices.extend([apache.read().decode(), 'uuid 9.0.0', uuid.read().decode()])
(out / 'LICENSE.txt').write_text('\n\n'.join(notices), encoding='utf8',newline='\n')

with tarfile.open(fileobj=js_source) as src:
    js = src.extractfile('package/dist/vosk.js').read().decode().replace('\r','')
enc = re.search(r'[A-Za-z0-9+/=]{100000,}',js)[0]
worker = base64.b64decode(enc).decode().replace('\r','')
def replace(old,new):
    global worker
    if worker.count(old) != 1:
        raise ValueError(old)
    worker = worker.replace(old,new)

replace('this.Vosk.FS.mount(this.Vosk.IDBFS, {}, storagePath);','')
replace('return this.Vosk.syncFilesystem(true);','')
replace('return this.Vosk.syncFilesystem(false);','')
replace('const modelPath = storagePath + "/" + modelUrl.replace(/[\\W]/g, "_");','const modelPath = storagePath + "/zh";')
replace('new URL(modelUrl, location.href.replace(/^blob:/, ""))','modelUrl')
replace('this.Vosk.downloadAndExtract(fullModelUrl.toString(), modelPath)','this.Vosk.downloadAndExtract(fullModelUrl, modelPath)')
replace('let response=yield fetch(url);','let response=new Response(url);')
start = worker.index('retrieveFinalResult(recognizerId) {')
p = worker.index('event: "result",',start)
worker = worker[:p] + 'flush: true, ' + worker[p:]
js = js.replace(enc,base64.b64encode(worker.encode()).decode())
note = '// vosk-browser 0.0.8 · Apache-2.0, see LICENSE.txt. Modified for in-memory local loading and flush messages.\n'
(out / 'vosk.js').write_text(note+js, encoding='utf8',newline='\n')

buf=io.BytesIO()
with zipfile.ZipFile(cn) as z, gzip.GzipFile(fileobj=buf,mode='wb',compresslevel=7,mtime=0) as gz, tarfile.open(fileobj=gz,mode='w',format=tarfile.USTAR_FORMAT) as tar:
    # The WASM archive reader needs explicit parent directory entries.
    dirs = {parent for name in z.namelist() for parent in pathlib.PurePosixPath(name).parents if len(parent.parts)>1}
    for folder in sorted(dirs, key=lambda item:(len(item.parts),str(item))):
        info=tarfile.TarInfo(str(folder)+'/')
        info.type=tarfile.DIRTYPE
        info.mode=0o755
        tar.addfile(info)
    for f in z.infolist():
        if not f.is_dir():
            data = z.read(f)
            info = tarfile.TarInfo(f.filename)
            info.size = len(data)
            tar.addfile(info,io.BytesIO(data))
packed = buf.getvalue()
# Each small classic script hands its own bytes straight back to its loader.
# file: URLs do not normally support fetch or ES module imports.
step = (len(packed)+7)//8
for n in range(8):
    block = packed[n*step:(n+1)*step]
    code = '// vosk-model-small-cn-0.22 · see LICENSE.txt\ndocument.currentScript.voicePart("'+base64.b64encode(block).decode()+'");\n'
    (out / ('cn-%d.js'%n)).write_text(code,encoding='utf8',newline='\n')
print('8 model shards',len(packed),'bytes',hashlib.sha256(packed).hexdigest())

