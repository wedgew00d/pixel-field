"""1ファイルの HTML にまとめる（Claude のアーティファクトに出すとき用）。
使い方: python3 tools/build_single.py [size|eyes|hero|chibi|chibi-eyes] > out.html"""
import sys, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
flag = sys.argv[1] if len(sys.argv) > 1 else ''
src = {'': 'index.html', 'size': 'compare/size.html', 'eyes': 'compare/eyes.html', 'hero': 'compare/hero.html', 'chibi': 'compare/chibi.html', 'chibi-eyes': 'compare/chibi-eyes.html'}[flag]
html = (root / src).read_text()
html = re.sub(r'<link rel="stylesheet" href="[^"]*css/style.css">', lambda m: '<style>\n' + (root / 'css/style.css').read_text() + '</style>', html)
html = re.sub(r'<script src="[^"]*js/(\w+)\.js"></script>', lambda m: '<script>\n' + (root / 'js' / (m.group(1) + '.js')).read_text() + '\n</script>', html)
sys.stdout.write(html)
