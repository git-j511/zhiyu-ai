"""Build the local Qwen3 web runtime. Weight data stays out of the hosted site.

python scripts/bundle-tutor.py INPUTS runtime
python scripts/bundle-tutor.py INPUTS model [OFFLINE_DIR]
python scripts/bundle-tutor.py INPUTS offline OFFLINE_DIR
The paths of the three runtime inputs and the .gguf source are listed below.
"""
import sys, hashlib, base64, io, json, tarfile, shutil
from pathlib import Path
base=Path(sys.argv[1])
dist=Path(__file__).resolve().parents[1]/'dist'
vendor=dist/'vendor'/'tutor'
vendor.mkdir(parents=True,exist_ok=True)
command=sys.argv[2]
model='Qwen3-0.6B-Q8_0.gguf'
url='https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/'
sha='9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031'
size=639446688
chunk=8*1024**2

def checked(file, digest):
    payload=(base/file).read_bytes()
    if hashlib.sha256(payload).hexdigest()!=digest: raise ValueError(file)
    return payload.decode().replace('\r\n','\n')

if command=='runtime':
    # https://registry.npmjs.org/@wllama/wllama/-/wllama-2.3.7.tgz
    lib=(base/'llm-wllama-2.3.7.tgz').read_bytes()
    if hashlib.sha512(lib).digest()!=base64.b64decode('T273gBEqEZCHAoyNZDg+X6boQWktaq+efNF6bJo5aHToJr7jS1kCYImKXDdBi2/CccRuBUcMBHHLHiQN4+OfKQ=='):
        raise ValueError('wllama integrity')
    with tarfile.open(fileobj=io.BytesIO(lib)) as t:
        license=t.extractfile('package/LICENCE').read().decode()
        source=t.extractfile('package/esm/index.min.js').read().decode()
        binary=t.extractfile('package/esm/single-thread/wllama.wasm').read()
    # file: pages need a classic script, and a worker cannot fetch relative
    # files there. Inline the single-thread WASM as data, with no CDN helpers.
    assert source.rsplit('export{',1)[1].strip().endswith('};')
    source=source.rsplit('export{',1)[0]
    # Module workers cannot load a blob:null source on some offline file origins.
    source=source.replace('return new Worker(r,{type:"module"})','const w=new Worker(r);const done=()=>URL.revokeObjectURL(r);w.addEventListener("message",done,{once:true});w.addEventListener("error",done,{once:true});return w')
    wrap="// @wllama/wllama 2.3.7, MIT. Repackaged for local use. See LICENSE.txt.\n(()=>{\n"+source
    wrap+="\nwindow.ZhiyuRuntime={Wllama,wasm:'data:application/wasm;base64,"+base64.b64encode(binary).decode()+"'};\n})();\n"
    (vendor/'runtime.js').write_text(wrap,encoding='utf8',newline='\n')
    text='\n\n'.join([
        'wllama 2.3.7 (classic script wrapper and embedded WASM)\nhttps://github.com/ngxson/wllama',license,
        'llama.cpp and ggml\nhttps://raw.githubusercontent.com/ggml-org/llama.cpp/master/LICENSE',
        checked('llm-llama-license.txt','94f29bbed6a22c35b992c5c6ebf0e7c92f13b836b90f36f461c9cf2f0f1d010d'),
        'Qwen3-0.6B-GGUF, Qwen Team, Alibaba Cloud\n'+url+model+'\nSHA-256 '+sha+
        '\nThe offline edition splits the unmodified model bytes into base64 chunks. The online edition downloads them only on request.\n'+url+'LICENSE',
        checked('llm-license.txt','5de36594c10839788a8c589443a8ef9d8b8d17c65a1b5807206ae037fc36c6bd')])
    (vendor/'LICENSE.txt').write_text(text,encoding='utf8',newline='\n')
    (vendor/'source.js').write_text('window.zhiyuBundledModel=false;\n',encoding='utf8',newline='\n')
    print('runtime',len(wrap),'bytes')
elif command in ['model','offline']:
    manifest={'file':model,'url':url+model,'sha':sha,'size':size,'chunk':chunk,'parts':[]}
    if (base/model).stat().st_size!=size: raise ValueError('Model download not complete')
    if len(sys.argv)>3:
        root=Path(sys.argv[3])
        assets=root/'vendor'/'tutor'
        package=assets/'weights'
        package.mkdir(exist_ok=True,parents=True)
    digest=hashlib.sha256()
    with (base/model).open('rb') as inp:
        while part:=inp.read(chunk):
            i=len(manifest['parts'])
            digest.update(part)
            manifest['parts'].append(hashlib.sha256(part).hexdigest())
            if len(sys.argv)>3:
                (package/f'{i}.js').write_bytes(b'// Qwen3 Q8_0. See ../LICENSE.txt\n'+b'document.currentScript.onShard("'+base64.b64encode(part)+b'");\n')
    if digest.hexdigest()!=sha: raise ValueError('GGUF integrity')
    rendered='window.zhiyuModel='+json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+';\n'
    if command=='model':
        (vendor/'model.js').write_text(rendered,encoding='utf8',newline='\n')
    if command=='offline':
        if (vendor/'model.js').read_text(encoding='utf8')!=rendered: raise ValueError('Stale GGUF manifest')
        shutil.copytree(dist,root,dirs_exist_ok=True)
        for title,route in [('AI助手','assistant'),('AI批改','bank/t=问答与项目'),('语音面试','interviews')]:
            (root/('打开'+title+'.html')).write_text(
                '<!doctype html><html lang="zh-CN"><meta charset="utf-8">'
                f'<title>知屿 AI · {title}</title>'
                f'<meta http-equiv="refresh" content="0;url=index.html#{route}">'
                f'<a href="index.html#{route}">打开知屿 AI {title}</a></html>\n',
                encoding='utf8',newline='\n')
    if len(sys.argv)>3:
        (assets/'source.js').write_text('window.zhiyuBundledModel=true;\n',encoding='utf8',newline='\n')
    print('Verified',len(manifest['parts']),'blocks',digest.hexdigest())
else:
    raise ValueError(command)

