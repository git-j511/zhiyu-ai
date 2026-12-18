"""Prepare an isolated static web root for CloudBase. Never publish the repo."""
import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
MODEL_URL = 'https://modelscope.cn/models/Qwen/Qwen3-0.6B-GGUF/resolve/6abe20cd0aed577f4d0b267935868ecae190aee9/Qwen3-0.6B-Q8_0.gguf'
MODEL_SHA = '9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031'
STATIC = {'assets': {'.svg', '.webp'}, 'vendor': {'.js', '.txt'}, 'samples': {'.csv', '.json'}}


def build(target):
    if target.exists() and any(target.iterdir()):
        raise SystemExit('Choose a new, empty output directory.')
    index = (DIST / 'index.html').read_text(encoding='utf-8')
    files = {}
    used = {'index.html'}

    def bundle(pattern, ext, template, separator):
        # Preserve original script and CSS order. Lazy runtimes keep their own URLs.
        items = list(re.finditer(pattern, index))
        if not items:
            raise ValueError('Missing entry assets: ' + ext)
        parts = []
        for item in items:
            name = item.group(1)
            if '..' in name or not name.endswith('.' + ext):
                raise ValueError(name)
            src = (DIST / name).read_text(encoding='utf-8')
            if name == 'vendor/tutor/model.js':
                model = json.loads(src.removeprefix('window.zhiyuModel=').strip().rstrip(';'))
                if model['sha'] != MODEL_SHA or model['size'] != 639446688:
                    raise ValueError('Re-verify the corresponding ModelScope revision first.')
                model['url'] = MODEL_URL
                src = 'window.zhiyuModel=' + json.dumps(model, separators=(',', ':')) + ';'
            used.add(name)
            parts.append(src)
        data = separator.join(parts).encode('utf-8')
        filename = 'study.' + hashlib.sha256(data).hexdigest()[:12] + '.' + ext
        files[filename] = data
        return re.sub(pattern, lambda m: template.format(filename) if m.start() == items[0].start() else '', index)

    index = bundle(r'<link rel="stylesheet" href="([\w./-]+)(?:\?[^"]*)?">',
                   'css', '<link rel="stylesheet" href="{}">', '\n')
    index = bundle(r'<script defer src="([\w./-]+)(?:\?[^"]*)?"></script>',
                   'js', '<script defer src="{}"></script>', '\n;\n')
    if 'vendor/tutor/model.js' not in used or b'huggingface.co/' in next(
            data for name, data in files.items() if name.endswith('.js')):
        raise ValueError('Unexpected model source.')
    for path in sorted(DIST.rglob('*')):
        if path.is_symlink():
            raise ValueError(path)
        if not path.is_file():
            continue
        relative = path.relative_to(DIST)
        name = relative.as_posix()
        if name in used:
            continue
        if path.suffix not in STATIC.get(relative.parts[0], set()) or any(
                component.startswith('.') for component in relative.parts):
            raise ValueError('Check unexpected public asset: ' + name)
        files[name] = path.read_bytes()
    files['index.html'] = re.sub(r'\n[ \t]*(?=\n)', '', index).encode('utf-8')
    for name, data in files.items():
        dest = target / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    print(f'{len(files)} public files, {sum(map(len, files.values()))} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='new or empty public directory')
    build(parser.parse_args().output)

