"""ヘッドレスの Chromium で各ページを開き、エラーが無いこと・ステージを通れること・演出の入切を確かめる。
使い方: python3 test/smoke.py   （要 playwright）"""
import pathlib, sys
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
ok = True
def check(name, cond, info=''):
    global ok
    print(('OK  ' if cond else 'NG  ') + name, info); ok = ok and bool(cond)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for page in ['index.html', 'compare/size.html', 'compare/eyes.html', 'compare/hero.html', 'compare/chibi.html', 'compare/chibi-eyes.html', 'legacy/01.html', 'index.html?hero=white', 'index.html?hero=modern']:
        pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('file://' + str(root) + '/' + page); pg.wait_for_timeout(1200)
        check(page + ' がエラーなく動く', not errs, errs)
        pg.close()
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + str(root / 'index.html') + '?manual'); pg.wait_for_timeout(300)
    r = pg.evaluate("""()=>{const g=window.__game,s=g.sim,o={};const run=(k,n)=>{g.input(k);for(let i=0;i<n;i++)g.step(1)};
      s.p.x=44*16;s.p.y=352;run({},5);run({right:true,dash:true},14);run({right:true,dash:true,jump:true},40);run({right:true},20);o.pit=[Math.round(s.p.x/16),s.p.y];
      s.p.x=62*16;s.p.y=352;run({},5);for(let i=0;i<260&&s.p.y>240;i++)run({right:true,jump:(i%14)<3},1);run({right:true},20);o.tower=s.p.y;
      s.p.x=89*16+8;s.p.y=352;run({},5);for(let i=0;i<400&&s.p.y>192;i++)run({right:true,jump:(i%14)<3},1);run({right:true},25);o.shaft=s.p.y;
      o.post=[g.POST.ok,g.POST.on,g.POST.dofFront];g.POST.on=false;g.postShow();g.step(1);o.glOff=document.getElementById('gl').style.display;return o}""")
    check('穴をダッシュジャンプで越える', r['pit'][0] >= 55 and r['pit'][1] == 352, r['pit'])
    check('塔に壁蹴りで登る', r['tower'] == 240, r['tower'])
    check('縦穴を登って台地に出る', r['shaft'] == 192, r['shaft'])
    check('演出が使え、手前のボケは既定で切れている', r['post'] == [True, True, False], r['post'])
    check('演出を切ると WebGL の面が隠れる', r['glOff'] == 'none', r['glOff'])
    h = pg.evaluate("""()=>{const g=window.__game,b=document.getElementById('heroBtn'),o=[];b.click();g.step(3);o.push(g.ACT[0][0].look,b.textContent);b.click();g.step(3);o.push(g.ACT[0][0].look||'',b.textContent);return o}""")
    check('キャラのボタンで、フードの男と今の主人公が替わる', h == ['white', 'キャラ：フードの男', '', 'キャラ：今の主人公'], h)
    check('通しでエラーなし', not errs, errs)
    b.close()
sys.exit(0 if ok else 1)
