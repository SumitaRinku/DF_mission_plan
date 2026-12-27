# 从系统里的 Noto Sans SC（OFL 许可）抽出标题要用的字，生成 src/head.woff2
# 改了页面文字后重跑：python tools/font.py
import json, pathlib, sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
root = pathlib.Path(__file__).resolve().parent.parent
season = json.loads((root/'src/season.json').read_text('utf8'))
text = ''.join((root/'src'/f).read_text('utf8') for f in ('data.js', 'planner.js', 'app.js', 'index.html', 'season.json', 'progress.js', 'run.js', 'seasons/s%d.js' % season['id']))
chars = {c for c in text if ord(c) > 0x2000} | {chr(i) for i in range(32, 127)} | {'×'}
font = TTFont(sys.argv[1] if len(sys.argv) > 1 else r'C:\Windows\Fonts\NotoSansSC-VF.ttf')
o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern']; o.hinting = False; o.name_IDs = [0, 1, 2, 13, 14]
s = subset.Subsetter(o); s.populate(text=''.join(chars)); s.subset(font)
font = instantiateVariableFont(font, {'wght': 900})
font.flavor = 'woff2'; font.save(root/'src'/'head.woff2')
print(len(chars), 'chars', (root/'src'/'head.woff2').stat().st_size, 'bytes')
