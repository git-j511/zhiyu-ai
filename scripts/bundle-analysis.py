"""Prepare offline JS assets. Pass the same unpacked py-runtime-314 folder as
bundle-python.cjs, with wheels/ from the official Pyodide v314.0.8/full CDN
and NotoSansSC.ttf + font-OFL.txt from google/fonts/ofl/notosanssc.
No wheel is modified. Keep the release pinned to vendor/python314.js.
"""
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile

source = Path(sys.argv[1])
vendor = Path(__file__).resolve().parents[1] / "dist" / "vendor"
target = vendor / "analysis"
target.mkdir(exist_ok=True)
lock = json.loads((source / "package/pyodide-lock.json").read_text(encoding="utf8"))
if lock["info"]["python"] != "3.14.2":
    raise ValueError("Incorrect Pyodide package index")
groups = {
    "numpy": ["numpy"],
    "common": ["python-dateutil", "six", "pytz"],
    "pandas": ["pandas"],
    "graphics": ["contourpy", "cycler", "fonttools", "kiwisolver", "packaging", "pillow", "pyparsing"],
    "matplotlib": ["matplotlib"],
}
included = {name for names in groups.values() for name in names}
notices = ["Pyodide 314.0.8 | https://cdn.jsdelivr.net/pyodide/v314.0.8/full/"]

def emit(group, data):
    payload = {k: base64.b64encode(v).decode("ascii") for k, v in data.items()}
    script = "window.zhiyuModules[" + json.dumps(group) + "]=" + json.dumps(payload, separators=(",", ":")) + ";\n"
    (target / (group + ".js")).write_text(script, encoding="ascii", newline="\n")
    print(group, len(script))

for group, names in groups.items():
    assets = {}
    for name in names:
        meta = lock["packages"][name]
        if not set(meta["depends"]) <= included:
            raise ValueError("Missing dependencies of " + name)
        filename = meta["file_name"]
        wheel = source / "wheels" / filename
        binary = wheel.read_bytes()
        if hashlib.sha256(binary).hexdigest() != meta["sha256"]:
            raise ValueError("Unexpected package digest " + filename)
        assets[filename] = binary
        notices.append("\n\n" + filename + "\nSHA-256 " + meta["sha256"])
        with zipfile.ZipFile(wheel) as archive:
            for path in archive.namelist():
                if ".dist-info/" in path and any(t in path.lower() for t in ("license", "copying", "notice")) and not path.endswith("/"):
                    blob = archive.read(path)
                    if b"\0" not in blob:
                        notices.extend([path, blob.decode("utf8", "replace")])
    emit(group, assets)

# Use the already verified pure Python fonttools wheel to make a normal-weight
# subset containing the GB2312 repertoire and chart symbols, for canvas labels.
sys.path.insert(0, str(source / "wheels" / lock["packages"]["fonttools"]["file_name"]))
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont

font = TTFont(source / "NotoSansSC.ttf", recalcTimestamp=False)
chars = set(range(0x20, 0x100)) | set(range(0x2000, 0x2300)) | set(range(0x3000, 0x3040)) | set(range(0xff00, 0xfff0))
for a in range(161, 248):
    for b in range(161, 255):
        text = bytes([a, b]).decode("gb2312", errors="ignore")
        if text:
            chars.add(ord(text))
options = subset.Options()
options.layout_features = []
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=chars)
subsetter.subset(font)
instantiateVariableFont(font, {"wght": 400}, inplace=True)
names = {1:"Zhiyu Chart SC", 2:"Regular", 3:"ZhiyuChartSC-Regular", 4:"Zhiyu Chart SC", 6:"ZhiyuChartSC-Regular", 16:"Zhiyu Chart SC", 17:"Regular"}
for record in font["name"].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
out = io.BytesIO()
font.save(out)
emit("chinese", {"zhiyu-sc.ttf.gz": gzip.compress(out.getvalue(), mtime=0)})
notices.extend(["\nZhiyu Chart SC | Noto Sans SC, regular Chinese subset, renamed for chart output",
                "https://github.com/google/fonts/tree/main/ofl/notosanssc",
                (source / "font-OFL.txt").read_text(encoding="utf8")])
(target / "LICENSE.txt").write_text("\n".join(notices), encoding="utf8", newline="\n")

