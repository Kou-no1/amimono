"""Run with Python Playwright and Chromium. Uses only disposable contexts."""
import http.server, json, os, re, threading, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

KEY = 'manabitane-crochet-v1'
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def dismiss_stitch_hint(page):
    hint = page.locator('#stitch-hint')
    hint.wait_for()
    assert 'このV1こが「1目（ひとめ）」' in hint.inner_text()
    hint.locator('[data-act=close-hint]').click()
    assert not hint.is_visible()

def run(browser, width):
    context = browser.new_context(viewport={'width': width, 'height': 844})
    page = context.new_page()
    page.set_default_timeout(3500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.goto(url)
    def act(name):
        page.locator(f'[data-act="{name}"]').first.click()
    def data():
        return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))', KEY)['profiles'][0]
    def work():
        page.locator('.grid button').first.click()
    work()
    act('plus')
    page.wait_for_function("document.querySelector('output').textContent.includes('1')")
    dismiss_stitch_hint(page)
    page.evaluate("()=>{window.write=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw Error('quota')}}")
    act('plus')
    page.locator('[data-act=retry]').wait_for()
    page.locator('nav [data-go=home]').click()
    assert data()['counts']['0'] == 1
    page.evaluate('()=>{Storage.prototype.setItem=window.write}')
    act('retry')
    page.wait_for_function("document.querySelector('#warn').textContent.includes('保存できた')")
    page.reload()
    work()
    assert page.locator('output').inner_text() == '2 目'
    act('save')
    page.locator('.reward').wait_for()
    assert len(data()['records']) == 2
    page.locator('footer summary').click()
    with page.expect_download() as event:
        act('export')
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/'test.json'
        event.value.save_as(path)
        saved = data()
        assert json.loads(path.read_text())['data']['profiles'][0] == saved
        page.locator('nav [data-go=log]').click()
        page.locator('[data-remove]').first.click()
        page.wait_for_function("document.querySelectorAll('[data-remove]').length===1")
        page.set_input_files('#backup',path)
        page.get_by_text('記録を復元しました。').wait_for()
        assert data() == saved
    other = context.new_page()
    other.goto(url)
    other.locator('.grid button').first.click()
    other.locator('[data-act=plus]').click()
    page.locator('[data-act=reload]').wait_for()
    act('reload')
    work()
    assert page.locator('output').inner_text() == '3 目'
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    assert not errors, errors
    context.close()
    print('PASS',width)

def check_exports(browser):
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(5000)
    page.on('dialog', lambda d: d.accept())
    page.goto(url)
    page.locator('.grid button').first.click()
    page.locator('[data-act=plus]').click()
    page.wait_for_function("document.querySelector('output').textContent.includes('1')")
    dismiss_stitch_hint(page)
    def stored():
        return page.evaluate('(key)=>localStorage.getItem(key)', KEY)
    original = stored()
    candidate = json.loads(original)
    candidate['profiles'][0]['counts']['0'] = 99
    page.evaluate("()=>{Storage.prototype.setItem=()=>{throw Error('quota')}}")
    page.set_input_files('#backup', {
        'name':'restore.json', 'mimeType':'application/json',
        'buffer':json.dumps({'app':KEY,'data':candidate}).encode()
    })
    page.locator('[data-act=retry]').wait_for()
    def export_at(selector):
        with page.expect_download() as event:
            page.locator(selector+' [data-act=export]').click()
        return event.value
    page.locator('footer summary').click()
    for selector in ['#warn','footer']:
        assert page.locator(selector+' [data-act=export]').inner_text() == '今の記録を保存する'
        download = export_at(selector)
        assert json.loads(download.path().read_bytes()) == {'app':KEY,'data':json.loads(original)}
        assert stored() == original
    page.reload()
    for broken in ['  {"壊れた":\r\n  ', '']:
        page.evaluate('([key,value])=>localStorage.setItem(key,value)', [KEY,broken])
        page.reload()
        download = export_at('#warn')
        assert re.fullmatch(r'amimono-raw-\d{4}-\d{2}-\d{2}\.txt',download.suggested_filename)
        assert download.path().read_bytes() == broken.encode()
        assert stored() == broken
    context.close()
    print('PASS pending restore and raw exports')

def recovery(browser):
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(10000)
    dialogs = []
    def accept(dialog):
        dialogs.append(dialog.message)
        dialog.accept()
    page.on('dialog',accept)
    page.goto(url)
    def stored():
        return page.evaluate('(key)=>localStorage.getItem(key)',KEY)
    def warned():
        return page.evaluate("!dispatchEvent(new Event('beforeunload',{cancelable:true}))")
    def upload(value):
        page.set_input_files('#backup',{'name':'a.json','mimeType':'application/json',
                                        'buffer':json.dumps(value).encode()})
    def alert(text):
        page.locator('#warn').filter(has_text=text).wait_for()
    def download():
        with page.expect_download() as ev:
            page.locator('#warn [data-act=export]').click()
        return ev.value.path().read_bytes()
    def put(tab,raw):
        tab.evaluate('([k,v])=>localStorage.setItem(k,v)',[KEY,raw])
    assert not warned()
    assert page.evaluate('!!navigator.locks')
    page.locator('.grid button').first.click()
    page.evaluate("""async key=>{
      await new Promise(ready=>navigator.locks.request(key+':write',()=>new Promise(done=>{
        window.releaseLock=done;ready()
      })))
    }""",KEY)
    page.locator('[data-act=plus]').click()
    assert warned() and stored() is None
    page.evaluate('window.releaseLock()')
    page.wait_for_function("document.querySelector('output').textContent.includes('1')")
    dismiss_stitch_hint(page)
    assert not warned()
    page.locator('[data-act=save]').click()
    page.locator('.reward').wait_for()
    original = stored()
    source = json.loads(original)
    assert source['profiles'][0]['records'][0]['date'] == page.evaluate(
        "async()=> (await import('./core.js')).today()")
    source['profiles'][0]['records'][0]['date']='2400-02-29'
    candidate = {'app':KEY,'data':source}
    for value,reason in [({},'壊れたファイル'),({'app':'other'},'別のアプリ'),
                         ({'app':KEY,'data':{'version':2}},'新しい版')]:
        upload(value)
        alert(reason)
        assert stored()==original
    upload(candidate)
    alert('記録を復元しました')
    assert '2件' in dialogs[-1] and '2400-02-29' in dialogs[-1]
    assert json.loads(stored())==source
    page.locator('footer summary').click()
    page.locator('[data-act=rollback]').click()
    page.wait_for_function('([k,v])=>localStorage.getItem(k)===v',arg=[KEY,original])
    assert '復元前' in dialogs[-1]
    assert page.evaluate("""async()=>{const m=await import('./core.js')
      return JSON.parse(m.readableBackups(localStorage)[0].raw)}""")==source
    page.evaluate("()=>{Storage.prototype.setItem=()=>{throw Error('quota')}}")
    upload(candidate)
    page.locator('[data-act=retry]').wait_for()
    assert warned()
    other=context.new_page()
    other.goto(url)
    current=json.loads(original)
    current['profiles'][0]['counts']['0']=77
    put(other,json.dumps(current))
    alert('別のタブ')
    assert json.loads(download())['data']==current
    broken='  {壊れた\r\n'
    put(other,broken)
    assert download()==broken.encode() and stored()==broken
    page.locator('[data-act=reload]').click()
    assert not warned()
    newer='{"version":2,"extra":"未来"}'
    put(other,newer)
    page.reload()
    alert('新しい版')
    assert page.locator('[data-act=import]:enabled,[data-act=rollback]:enabled').count()==0
    if not page.locator('footer details').evaluate('(el)=>el.open'):
        page.locator('footer summary').click()
    assert page.locator('[data-act=import]:visible,[data-act=rollback]:visible').count()==0
    assert page.locator('footer [data-act=import]').evaluate("(el)=>getComputedStyle(el).display==='none'")
    assert page.locator('footer [data-act=rollback]').evaluate("(el)=>getComputedStyle(el).display==='none'")
    assert download()==newer.encode() and stored()==newer
    context.close()
    print('PASS locks, unload, rollback, dates, import errors, conflict and newer version')

def rollback_choices(browser):
    context = browser.new_context()
    page = context.new_page()
    page.set_default_timeout(10000)
    prompts, confirms = [], []
    def dialog_handler(dialog):
        if dialog.type == 'prompt':
            prompts.append(dialog.message)
            dialog.accept('２')
        else:
            confirms.append(dialog.message)
            dialog.accept()
    page.on('dialog',dialog_handler)
    page.goto(url)
    page.evaluate("""async()=>{
      const m=await import('./core.js')
      const make=(n,date)=>{
        const s=m.fresh()
        for(let i=0;i<n;i++)m.addRecord(s,s.active,m.makeRecord({skill:0,value:1,type:'count',date}))
        return JSON.stringify(s)
      }
      const current=make(1,'2026-01-01'), first=make(2,'2026-02-02'), second=make(50,'2026-03-03')
      localStorage.setItem(m.KEY,current)
      localStorage.setItem(m.BACKUP+'-5-current',current)
      localStorage.setItem(m.BACKUP+'-4-first',first)
      localStorage.setItem(m.BACKUP+'-3-duplicate',JSON.stringify(JSON.parse(first),null,2))
      localStorage.setItem(m.BACKUP+'-2-second',second)
    }""")
    page.reload()
    page.locator('footer summary').click()
    page.locator('[data-act=rollback]').click()
    page.get_by_text('記録を復元しました。').wait_for()
    assert len(prompts)==1
    assert '1　2件　最後の日付 2026-02-02' in prompts[0]
    assert '2　50件　最後の日付 2026-03-03' in prompts[0]
    assert '2026-01-01' not in prompts[0] and prompts[0].count('件')==2
    assert '50件' in confirms[-1] and '2026-03-03' in confirms[-1]
    assert page.evaluate('(k)=>JSON.parse(localStorage.getItem(k)).profiles[0].records.length',KEY)==50
    context.close()
    print('PASS unique rollback list, dates and fullwidth choice')


def play_phase2(browser, width):
    context = browser.new_context(viewport={'width': width, 'height': 844}, reduced_motion='reduce')
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    def click(selector):
        page.locator(selector).click()
    def no_overflow():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && document.body.scrollWidth<=innerWidth')
    def count(n):
        page.wait_for_function("(n)=>document.querySelector('output').textContent===n+' 目'", arg=n)
        assert page.locator('.chain-stitch').count() == min(n,30)
        assert page.locator('.chain-window').get_attribute('data-total') == str(n)
        assert page.locator('.chain-stitch').evaluate_all('(els)=>els.map(e=>+e.dataset.number)') == list(range(max(1,n-29),n+1))
        assert page.locator('.tenth').evaluate_all('(els)=>els.map(e=>+e.dataset.number)') == [v for v in range(max(1,n-29),n+1) if v%10==0]
        assert page.locator('output').get_attribute('aria-live') == 'polite'
        no_overflow()
    def record_buttons(visible, label=None):
        for act in ('save','practice'):
            assert page.locator(f'[data-act={act}]').count()==int(visible)
            if visible:
                assert page.locator(f'[data-act={act}]').is_visible()
        if visible and label:
            assert page.locator('[data-act=save]').evaluate("""el=>{
              const c=el.cloneNode(true);c.querySelectorAll('rt').forEach(r=>r.remove());return c.textContent.trim()
            }""")==label
    def finish():
        while page.locator('[data-step="1"]').count():
            record_buttons(False)  # New lesson, before final step and no target reached.
            assert page.locator('.step-instruction').count()==1
            click('[data-step="1"]')
        record_buttons(True,'できた！')  # (a) final step
        click('[data-act=save]')
        page.locator('.reward').wait_for()
        click('nav [data-go=home]')
    def screenshot(name):
        Path('screenshots').mkdir(exist_ok=True)
        page.screenshot(path=f'screenshots/{name}-{width}.png', full_page=True, animations='disabled')
    start=page.locator('.play-start')
    assert 'いっしょに' in start.inner_text()
    assert page.locator('.play-hero button').count()==1
    assert page.locator('.play-hero p').count()==0
    assert page.locator('.hero-chain span').first.evaluate('(e)=>getComputedStyle(e).animationName')=='none'
    assert page.locator('.hero-chain span').evaluate_all('els=>els.slice(1).every((e,i)=>e.getBoundingClientRect().left-els[i].getBoundingClientRect().right>=5)')
    no_overflow()
    screenshot('home')
    click('.play-start')
    assert page.locator('.step-instruction').count()==1
    assert page.locator('[data-step="-1"]').is_disabled()
    first=page.locator('.step-instruction').inner_text()
    click('[data-step="1"]')
    assert page.locator('.step-instruction').inner_text()!=first
    click('[data-step="-1"]')
    assert page.locator('.step-instruction').inner_text()==first
    assert page.locator('.lesson-video').get_attribute('href').startswith('https://www.youtube.com/')
    assert page.locator('.lesson .video-note').evaluate("""el=>{const c=el.cloneNode(true);c.querySelectorAll('rt').forEach(r=>r.remove());return c.textContent}""")=='おうちの人と見てね。YouTubeが別のタブで開くよ。'
    assert page.locator('.lesson-video').get_attribute('target')=='_blank'
    finish()
    # (b) a previous completed lesson can be recorded at the first and middle steps.
    click('nav [data-go=rank]')
    click('[data-go="grade/0"]')
    click('[data-go="learn/0/1"]')
    record_buttons(True,'できた！')
    click('[data-step="1"]')
    record_buttons(True,'できた！')
    click('nav [data-go=home]')
    assert 'つづきから' in start.inner_text()
    click('.play-start')
    finish()
    click('.play-start')
    count(0)
    record_buttons(False)
    click('[data-act=minus]')
    count(0)
    click('[data-act=plus]')
    count(1)
    dismiss_stitch_hint(page)
    assert page.locator('.chain-stitch.newest').evaluate('(e)=>getComputedStyle(e).animationName')=='none'
    click('[data-step="1"]')
    count(1)
    click('[data-step="-1"]')
    count(1)
    for n in range(2,11):
        click('[data-act=plus]')
        count(n)
        record_buttons(n>=5,'できた！' if n>=5 else None)
        if n==5:
            assert 'たっせい！' in page.locator('.counter b').inner_text()
            assert 'あと 0目' not in page.locator('.counter b').inner_text()
            # (c) plus and minus change visibility immediately at the target.
            click('[data-act=minus]')
            count(4)
            record_buttons(False)
            assert 'あと 1目' in page.locator('.counter b').inner_text()
            click('[data-act=plus]')
            count(5)
            record_buttons(True,'できた！')
    assert page.locator('.chain-mark').inner_text()=='10'
    click('[data-act=minus]')
    count(9)
    click('[data-act=plus]')
    count(10)
    screenshot('lesson')
    # An unfinished chain may be recorded on its final step, including before the goal.
    while page.locator('[data-step="1"]').count():
        click('[data-step="1"]')
    for n in range(9,3,-1):
        click('[data-act=minus]')
        count(n)
    record_buttons(True,'目数を記録')
    click('[data-step="-1"]')
    record_buttons(False)
    click('[data-step="1"]')
    record_buttons(True,'目数を記録')
    click('[data-act=practice]')
    page.locator('.reward').wait_for()
    # (b) even practice is prior experience; no target reached, but buttons remain.
    click('nav [data-go=home]')
    click('.play-start')
    count(4)
    record_buttons(True,'目数を記録')
    click('[data-act=plus]')
    count(5)
    record_buttons(True,'できた！')
    click('[data-act=minus]')
    count(4)
    record_buttons(True,'目数を記録')
    # Each of the three existing project counters is independent and uses the same renderer.
    for i in range(3):
        click('nav [data-go=home]')
        click(f'.grid [data-go="work/{i}"]')
        count(0)
        click('[data-act=plus]')
        count(1)
        assert not page.locator('#stitch-hint').is_visible()
        click('[data-act=minus]')
        count(0)
    # Seed only existing fields in the disposable context, then check the actual reloaded UI.
    page.evaluate("""key=>{const data=JSON.parse(localStorage.getItem(key));
      data.profiles[0].counts['3']=9999;localStorage.setItem(key,JSON.stringify(data))}""",KEY)
    page.reload()
    click('.play-start')
    count(9999)
    assert page.locator('.chain-ellipsis').is_visible()
    click('[data-act=plus]')
    count(9999)
    click('[data-act=minus]')
    count(9998)
    click('[data-step="1"]')
    count(9998)
    assert not errors, errors
    context.close()
    print('PASS Phase 2-A chain, steps, projects, reduced motion and viewport',width)


# Grade 1–3 characters (Japanese elementary school curriculum).
EARLY_KANJI = set(
    '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六'
    '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話'
    '悪安暗医委意育員院飲運泳駅央横屋温化荷界開階寒感漢館岸起期客究急級宮球去橋業曲局銀区苦具君係軽血決研県庫湖向幸港号根祭皿仕死使始指歯詩次事持式実写者主守取酒受州拾終習集住重宿所暑助昭消商章勝乗植申身神真深進世整昔全相送想息速族他打対待代第題炭短談着注柱丁帳調追定庭笛鉄転都度投豆島湯登等動童農波配倍箱畑発反坂板皮悲美鼻筆氷表秒病品負部服福物平返勉放味命面問役薬由油有遊予羊洋葉陽様落流旅両緑礼列練路和'
)
def check_readings(browser,width):
    context=browser.new_context(viewport={'width':width,'height':844})
    page=context.new_page()
    page.goto(url)
    def audit():
        # Include text in closed help/details as well, but not ruby readings, certificates,
        # or the separately preserved storage warning/adult area.
        plain=page.evaluate("""()=>{
          return [...document.querySelectorAll('nav,main')].map(el=>{
            const c=el.cloneNode(true);
            c.querySelectorAll('ruby,.certificate,svg').forEach(n=>n.remove());
            return c.textContent
          }).join(' ')
        }""")
        unknown=set(re.findall(r'[一-龯]',plain))-EARLY_KANJI
        assert not unknown, (width,unknown,plain)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && document.body.scrollWidth<=innerWidth')
    def click(s): page.locator(s).first.click()
    audit()
    click('nav [data-go=log]')
    audit()
    click('nav [data-go=video]')
    audit()
    for j in range(5):
        click('nav [data-go=rank]')
        audit()
        click(f'[data-go="grade/{j}"]')
        audit()
        paths=page.locator('main [data-go^="learn/"]').evaluate_all('els=>els.map(e=>e.dataset.go)')
        for path in paths:
            click(f'[data-go="{path}"]')
            audit()
            while page.locator('[data-step="1"]').count():
                click('[data-step="1"]')
                audit()
            click('nav [data-go=rank]')
            click(f'[data-go="grade/{j}"]')
    for i in range(3):
        click('nav [data-go=home]')
        click(f'.grid [data-go="work/{i}"]')
        page.locator('main details summary').click()
        audit()
    # Populated rank, certificates, completed project cards and history.
    page.evaluate("""async()=>{const m=await import('./core.js');const s=m.fresh();
      for(let skill=0;skill<6;skill++)m.addRecord(s,s.active,m.makeRecord({skill,value:skill===2?20:1,type:'count',date:m.today(),...(skill===5?{project:0}:{})}));
      localStorage.setItem(m.KEY,JSON.stringify(s))}""")
    page.reload()
    audit()
    click('nav [data-go=rank]')
    audit()
    click('[data-go="grade/4"]')
    audit()
    assert page.locator('.certificate').is_visible()
    assert page.locator('.certificate ruby').count()==0
    click('[data-go=works]')
    audit()
    click('nav [data-go=log]')
    audit()
    context.close()
    print('PASS child-screen reading aids',width)

def project_length(browser, width):
    context = browser.new_context(viewport={'width':width, 'height':844}, reduced_motion='reduce')
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.goto(url)
    page.evaluate("""async()=>{
      const m=await import('./core.js'), s=m.fresh()
      m.profile(s).counts={0:9,1:11,2:10,3:20}
      m.addRecord(s,s.active,m.makeRecord({skill:2,value:20,type:'count',date:m.today()}))
      localStorage.setItem(m.KEY,JSON.stringify(s))
    }""")
    page.reload()
    def work(i):
        page.locator('nav [data-go=home]').click()
        page.locator(f'.grid [data-go="work/{i}"]').click()
        assert page.locator('.counter').count()==1
    def submit():
        page.locator('.length-plan [type=submit]').click()
    def fill(name, value):
        page.locator(f'[name="{name}"]').fill(value)
    def stored():
        return page.evaluate('JSON.stringify(localStorage)')
    def audit(photo=None, anchor='.length-plan'):
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && document.body.scrollWidth<=innerWidth')
        plain = page.locator('.length-plan').evaluate("""el=>{
          const s=el.cloneNode(true);s.querySelectorAll('ruby').forEach(e=>e.remove());return s.textContent
        }""")
        assert not set(re.findall(r'[一-龯]',plain))-EARLY_KANJI, plain
        assert page.locator('.length-plan *').evaluate_all(
            "els=>els.every(el=>getComputedStyle(el).animationName==='none')")
        if photo:
            Path('screenshots').mkdir(exist_ok=True)
            page.locator(anchor).evaluate("el=>el.scrollIntoView({block:'start'})")
            page.screenshot(path=f'screenshots/amimono-{photo}-{width}.png', animations='disabled')
    def click(action):
        page.locator(f'[data-length="{action}"]').click()
    def goal(n):
        assert f'目あて {n}目' in page.locator('.counter-goal').inner_text()
    def predict(guess, expected, row, interval):
        assert not page.locator('.length-plan table,.counter-goal').count()
        fill('guess',guess)
        submit()
        assert not page.locator('.counter-goal').count()
        assert not page.locator('[data-length=reveal]').is_visible()
        assert '10目' in page.locator('tbody th').first.inner_text()
        assert '20目' in page.locator('tbody th').nth(1).inner_text()
        assert '目あての長さの すぐ近くは どれかな？' in page.locator('.length-plan').inner_text()
        assert page.locator('tr.near').count()==0
        def select(n):
            page.locator(f'tr[data-stitches="{n}"] button').click()
        def miss(n, direction):
            select(n)
            assert page.locator('.comparison').inner_text()=='目あてより'+direction+'ね'
            assert not page.locator('[data-length=reveal]').is_visible()
            assert page.locator('tr.near,.counter-goal').count()==0
        if expected==12:
            miss(30,'長い')
            select(20)
            assert page.locator('[data-length=reveal]').is_visible()
            miss(30,'長い')  # Changing the selection must clear the earlier hint.
        elif expected==50:
            miss(40,'短い')
            miss(60,'長い')
        else:
            miss(20,'短い')
            select(70)
            assert page.locator('[data-length=reveal]').is_visible()
        select(row)
        assert page.locator('[data-length=reveal]').is_visible()
        assert interval in page.locator('.comparison[role=status]').inner_text()
        assert not page.locator('.counter-goal').count()
        assert page.locator('tr.near').count()==(1 if expected==50 else 2)
        audit('table' if expected==12 else None)
        click('reveal')
        goal(expected)
        reason = {12:'10目で9cm 5mm。あと1cm 9mmだから、2目くらい ふやすよ。',
                  50:'50目で ちょうど35cmになるよ。',
                  68:'60目で30cm。あと4cmだから、8目くらい ふやすよ。'}
        assert page.locator('.goal-reason').inner_text()==reason[expected]
        audit('goal' if expected==12 else None, '.counter')
    work(0)
    assert page.locator('.first-ten').is_visible()
    page.locator('[data-act=plus]').click()
    page.locator('[name=sampleCm]').wait_for()
    assert page.locator('.measure-art[role=img]').get_attribute('aria-label')
    assert page.get_by_role('textbox').count()==4
    before=stored()
    for value in ['', '0','-3','4.5','1000']:
        fill('sampleCm',value)
        submit()
        assert page.locator('#length-error[role=alert]').is_visible()
        audit()
    fill('sampleCm','0')
    fill('sampleMm','1')
    fill('sizeCm','97')
    submit()
    # Out-of-range data must be rejected before the old 10000-stitch calculation.
    assert page.locator('#length-error').inner_text()=='はかりなおしてみよう。2〜15cmで入れてね。'
    assert page.locator('[name=sampleCm]:focus').count()==1
    assert not page.locator('.counter-goal').count()
    fill('sampleCm','４')
    fill('sampleMm','５')
    fill('sizeCm','２')
    fill('sizeMm','４')
    submit()
    assert page.locator('#length-error').inner_text()=='はかりなおしてみよう。5〜45cmで入れてね。'
    assert page.locator('[name=sizeCm]:focus').count()==1
    assert not page.locator('.aim,.counter-goal').count()
    fill('sampleCm','９')
    fill('sizeCm','８')
    assert not page.locator('#length-error,[aria-invalid=true]').count()
    audit('measure')
    submit()
    assert '11cm 4mm' in page.locator('.aim').inner_text()
    for value in ['', '0', '-1', '3.5', '10000']:
        fill('guess',value)
        submit()
        assert page.locator('#length-error').is_visible()
        assert not page.locator('.length-plan table').count()
    predict('１５',12,10,'10目と 20目')
    assert 'あと 2目' in page.locator('.counter-goal').inner_text()
    assert stored()==before
    work(1)
    assert not page.locator('.counter-goal').count()
    assert page.get_by_role('textbox').count()==2
    fill('sampleCm','7')
    submit()
    assert '35cm' in page.locator('.aim').inner_text()
    predict('50',50,50,'50目と 同じ')
    work(2)
    assert 'ものさしに当てよう' in page.locator('.length-plan').inner_text()
    fill('sampleCm','5')
    fill('sizeCm','14')
    submit()
    assert '34cm' in page.locator('.aim').inner_text()
    predict('６０',68,60,'60目と 70目')
    assert stored()==before
    page.reload()
    for project,expected in [(2,68),(1,50),(0,12)]:
        work(project)
        goal(expected)
    assert '15目' in page.locator('.length-plan').inner_text()
    click('measure')
    assert page.locator('[name=sampleMm]').input_value()=='5'
    assert page.locator('[name=sizeMm]').input_value()=='4'
    submit()
    assert not page.locator('.counter-goal').count()
    predict('15',12,20,'10目と 20目')
    assert stored()==before
    page.locator('footer summary').click()
    with page.expect_download() as ev:
        page.locator('footer [data-act=export]').click()
    assert json.loads(ev.value.path().read_bytes())=={'app':KEY,'data':json.loads(json.loads(before)[KEY])}
    assert stored()==before
    assert page.locator('output').inner_text()=='10 目'
    assert not page.locator('.counter b[aria-live],.fit[role=status],.fit[aria-live]').count()
    assert page.locator('output[aria-live=polite]').count()==1
    notice=page.locator('.goal-notice[role=status]')
    assert not notice.text_content()
    for n in [11,12]:
        page.locator('[data-act=plus]').click()
        page.wait_for_function('(n)=>document.querySelector("output").textContent===n+" 目"',arg=n)
        assert notice.text_content()==('目あてに とどいたよ！' if n==12 else '')
    assert '本に当てて' in page.locator('.fit').inner_text()
    assert 'たっせい' in page.locator('.counter-goal').inner_text()
    assert not page.locator('.fit-tip').is_visible()
    audit('fit','.counter')
    page.locator('[data-act=minus]').click()
    page.locator('.counter-goal').filter(has_text='あと 1目').wait_for()
    assert 'つづき' in page.locator('.fit').inner_text()
    for action,n in [('plus',12),('plus',13),('minus',12),('minus',11)]:
        page.locator(f'[data-act={action}]').click()
        page.wait_for_function('(n)=>document.querySelector("output").textContent===n+" 目"',arg=n)
        assert not notice.text_content()
    page.locator('[data-act=save]').click()
    page.locator('.reward').wait_for()
    records=json.loads(json.loads(stored())[KEY])['profiles'][0]['records']
    assert [(r['skill'],r['value']) for r in records]==[(2,20),(5,1),(2,11)]
    assert not errors,errors
    context.close()
    print('PASS Phase 2-B three projects, predictions, counter, session and storage',width)

def measure_limits(browser):
    context=browser.new_context(viewport={'width':390,'height':844})
    page=context.new_page()
    page.set_default_timeout(10000)
    page.goto(url)
    page.evaluate("""async()=>{
      const m=await import('./core.js'),s=m.fresh()
      m.profile(s).counts={0:10,1:10,2:10}
      localStorage.setItem(m.KEY,JSON.stringify(s))
    }""")
    original=page.evaluate('JSON.stringify(localStorage)')
    for project,field,low,high in [(1,'sample',20,150),(0,'size',50,450),(2,'size',80,250)]:
        for mm in [low-1,low,high,high+1]:
            sample=mm if project==1 else 60
            size=None if project==1 else mm
            valid=low<=mm<=high
            page.evaluate("""([i,sample,size])=>{
              sessionStorage.setItem('amimono-length-'+i,JSON.stringify({sample,size,guess:23}))
            }""",[project,sample,size])
            page.reload()
            page.locator(f'[data-go="work/{project}"]').click()
            if valid:
                assert page.locator('.length-plan table').is_visible()
                page.locator('[data-length=guess]').click()
                page.locator('[data-length=measure]').click()
            else:
                assert 'はかりなおしてみよう' in page.locator('#length-error').inner_text()
                assert page.locator(f'[name={field}Cm]:focus').count()==1
                assert page.locator('.aim,table,.counter-goal').count()==0
            for key,value in [('sample',sample),('size',size)]:
                if value is None: continue
                page.locator(f'[name={key}Cm]').fill(str(value//10))
                page.locator(f'[name={key}Mm]').fill(str(value%10))
            page.locator('.length-plan [type=submit]').click()
            if valid:
                assert page.locator('[name=guess]').is_visible()
            else:
                assert 'はかりなおしてみよう' in page.locator('#length-error').inner_text()
                assert page.locator(f'[name={field}Cm]:focus').count()==1
                assert not page.locator('.aim,[name=guess],.counter-goal').count()
    assert page.evaluate('JSON.stringify(localStorage)')==original
    context.close()
    print('PASS measurement limits on form and session restore')


def short_goal(browser):
    context=browser.new_context(viewport={'width':390,'height':844})
    page=context.new_page()
    page.goto(url)
    page.evaluate("""async()=>{
      const m=await import('./core.js'),s=m.fresh()
      m.profile(s).counts={0:10}
      localStorage.setItem(m.KEY,JSON.stringify(s))
      sessionStorage.setItem('amimono-length-0',JSON.stringify({sample:100,size:50,guess:9}))
    }""")
    page.reload()
    page.locator('[data-go="work/0"]').click()
    page.locator('tr[data-stitches="20"] button').click()
    assert page.locator('.comparison').inner_text()=='目あてより長いね'
    assert not page.locator('[data-length=reveal]').is_visible()
    page.locator('tr[data-stitches="10"] button').click()
    assert page.locator('.comparison').inner_text()=='10目より 短いね。'
    assert page.locator('tr.near').count()==1
    page.locator('[data-length=reveal]').click()
    assert '目あて 8目' in page.locator('.counter-goal').inner_text()
    assert page.locator('.goal-reason').inner_text()=='10目で10cmだから、2目くらい へらすと近いよ。'
    assert page.locator('output').inner_text()=='10 目'
    assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
    context.close()
    print('PASS goal below ten stitches, row choice and reason')


def session_fallback(browser):
    context=browser.new_context(viewport={'width':390,'height':844})
    context.add_init_script("""Object.defineProperty(window,'sessionStorage',{get(){throw Error('blocked')}})""")
    page=context.new_page()
    page.goto(url)
    page.evaluate("""async()=>{
      const m=await import('./core.js'),s=m.fresh()
      m.profile(s).counts={1:10}
      localStorage.setItem(m.KEY,JSON.stringify(s))
    }""")
    page.reload()
    before=page.evaluate('JSON.stringify(localStorage)')
    page.locator('[data-go="work/1"]').click()
    page.locator('[name=sampleCm]').fill('7')
    page.locator('.length-plan [type=submit]').click()
    page.locator('[name=guess]').fill('40')
    page.locator('.length-plan [type=submit]').click()
    page.locator('[data-length=compare]').first.click()
    assert not page.locator('[data-length=reveal]').is_visible()
    page.locator('tr[data-stitches="50"] button').click()
    page.locator('[data-length=reveal]').click()
    assert '50目' in page.locator('.counter-goal').inner_text()
    page.reload()
    page.locator('[data-go="work/1"]').click()
    assert page.locator('[name=sampleCm]').input_value()==''
    assert page.evaluate('JSON.stringify(localStorage)')==before
    context.close()
    print('PASS Phase 2-B sessionStorage unavailable')



def tension(browser,width,blocked=False):
    context=browser.new_context(viewport={'width':width,'height':844 if width==390 else 1024},reduced_motion='reduce')
    if blocked:
        context.add_init_script("Object.defineProperty(window,'sessionStorage',{get(){throw Error('blocked')}})")
    page=context.new_page()
    page.set_default_timeout(5000)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(url)
    page.evaluate("""async()=>{
      const m=await import('./core.js'),s=m.fresh()
      m.profile(s).counts={0:12,1:11,2:10,3:20}
      m.addRecord(s,s.active,m.makeRecord({skill:2,value:20,type:'count',date:m.today()}))
      localStorage.setItem(m.KEY,JSON.stringify(s))
    }""")
    page.reload()
    def stored(): return page.evaluate('JSON.stringify(localStorage)')
    before=stored()
    box=page.get_by_role('dialog')
    def audit(expected):
        box.wait_for()
        plain,kanji=box.evaluate("""e=>{
          const c=e.cloneNode(true)
          c.querySelectorAll('rt').forEach(n=>n.remove())
          const plain=c.textContent
          c.querySelectorAll('ruby').forEach(n=>n.remove())
          return [plain,c.textContent]
        }""")
        assert expected in plain,plain
        assert not set(re.findall(r'[一-龯]',kanji))-EARLY_KANJI,kanji
        assert box.evaluate("""e=>e.scrollWidth<=e.clientWidth && document.documentElement.scrollWidth<=innerWidth &&
           [...e.querySelectorAll('*')].every(n=>getComputedStyle(n).animationName==='none' && getComputedStyle(n).transitionDuration==='0s')""")
        assert box.get_attribute('aria-labelledby')=='practice-title'
        assert box.locator('.counter,output,[data-act]').count()==0
        assert stored()==before
        return plain
    def press(action,expected):
        box.locator(f'[data-practice="{action}"]').click()
        assert box.locator('h2:focus').count()==1
        return audit(expected)
    def photo(name):
        if blocked:return
        Path('screenshots').mkdir(exist_ok=True)
        page.screenshot(path=f'screenshots/tension-{name}-{width}.png',animations='disabled')
    def measure(cm,mm):
        audit('はじめのむすび目と、針の輪は 入れないよ')
        box.locator('[name=tenCm]').fill(cm)
        box.locator('[name=tenMm]').fill(mm)
        box.locator('[type=submit]').click()
    def widths():
        assert box.locator('.strand i').count()==20
        return box.locator('.strand').evaluate_all('els=>els.map(e=>e.getBoundingClientRect().width)')
    if blocked:
        for path in ['rank','grade/2','learn/2/10']:
            page.locator(f'[data-go="{path}"]').first.click()
    else:
        page.locator('[data-go="work/0"]').click()
        page.locator('[name=sampleCm]').fill('6')
        page.locator('[name=sizeCm]').fill('16')
        page.locator('.length-plan [type=submit]').click()
        page.locator('[name=guess]').fill('30')
        page.locator('.length-plan [type=submit]').click()
        page.locator('tr[data-stitches="30"] button').click()
        page.locator('[data-length=reveal]').click()
        plan=page.evaluate('sessionStorage.getItem("amimono-length-0")')
        assert plan
    page.locator('[data-tension]').click()
    first=audit('れんしゅう用の毛糸')
    if not blocked: assert '作品の輪に短い色糸を通してから、針を抜こう' in first
    press('next','1回目の長さ')
    for c,m in [('',''),('0','0'),('-2',''),('2.5',''),('1','9'),('15','1'),('2','10')]:
        measure(c,m)
        audit('はかりなおしてみよう')
        assert box.locator('input[aria-invalid=true]:focus').count()==1
    measure('６','０')
    audit('1回目のくさりを ほどこう')
    def check_measure(cm,mm):
        assert box.locator('[name=tenCm]').input_value()==cm
        assert box.locator('[name=tenMm]').input_value()==mm
    press('back','1回目の長さ')
    check_measure('6','0')
    measure('６','０')
    options=press('next','あむ前に よそうしよう')
    assert all(x in options for x in ['長くなる','短くなる','同じくらい'])
    assert not box.locator('input,[data-practice=next]').count()
    press('1','ゆったり 10目あもう')
    if not blocked:
        page.reload()
        audit('ゆったり 10目あもう')
    press('next','2回目の長さ')
    if not blocked:
        box.locator('[name=tenCm]').fill('７')
        page.reload()
        audit('2回目の長さ')
        assert box.locator('[name=tenCm]').input_value()=='７'
    box.locator('[name=tenCm]').fill('７')
    box.locator('[name=tenMm]').fill('０５')
    for times in (2,3):
        for _ in range(times):
            page.keyboard.press('Escape')
        audit('もとにもどろう')
        assert box.locator('[data-practice=close]').is_visible()
        press('stay','2回目の長さ')
        check_measure('７','０５')
    # A native close must recover even without storage. Also exercise the
    # entrance before the queued close event has a chance to run.
    page.evaluate("document.querySelector('#tension').close()")
    audit('2回目の長さ')
    check_measure('７','０５')
    page.evaluate('''()=>{
        document.querySelector('#tension').close()
        document.querySelector('[data-tension]').click()
    }''')
    audit('2回目の長さ')
    check_measure('７','０５')
    measure('７','５')
    result=audit('2回目のほうが 1cm 5mm 長いね')
    assert '短くなる' in result and not re.search('正解|合格|ざんねん',result)
    a,b=widths()
    assert abs(a-b*60/75)<0.1
    photo('compare')
    press('back','2回目の長さ')
    check_measure('7','5')
    box.locator('[type=submit]').click()
    audit('2回目のほうが 1cm 5mm 長いね')
    press('next','手もとのV')
    for j,tip in enumerate(['針の太いところ','指にかけた糸を、少しだけ ぴんとしよう。','つまむ場所','その力で']):
        press(j,tip)
        if j!=3:press('back','手もとのV')
    for label in ['さっきのくさりは ほどこう','はじめの10目','10こ目のVに 短い色糸','さらに10目','前半の10目']:
        press('next',label)
    measure('2','0')
    audit('後半の10目')
    press('back','前半の10目')
    check_measure('2','0')
    box.locator('[type=submit]').click()
    measure('2','1')
    audit('後半のほうが 1mm 長いね')
    a,b=widths()
    assert abs(a-b*20/21)<0.1
    photo('halves')
    press('back','後半の10目')
    check_measure('2','1')
    measure('2','0')
    audit('同じ長さだね')
    a,b=widths()
    assert a==b
    press('back','後半の10目')
    measure('15','0')
    audit('13cm 長いね')
    press('exit','かたづけよう' if blocked else '作品の輪を針にもどしてから、色糸を抜こう')
    box.locator('[data-practice=close]').click()
    assert not box.is_visible()
    assert page.locator('output').inner_text()==('20 目' if blocked else '12 目')
    if not blocked:
        assert page.evaluate('sessionStorage.getItem("amimono-tension")') is None
        assert page.evaluate('sessionStorage.getItem("amimono-length-0")')==plan
        assert '32目' in page.locator('.counter-goal').inner_text()
        for i in [1,2]:
            page.locator('nav [data-go=home]').click()
            page.locator(f'[data-go="work/{i}"]').click()
            page.locator('[name=sampleCm]').fill('7')
            page.locator('[data-tension]').click()
            audit('作品の輪')
            page.keyboard.press('Escape')
            audit('色糸を抜こう')
            box.locator('[data-practice=close]').click()
            assert page.locator('[name=sampleCm]').input_value()=='7'
    assert stored()==before and not errors,errors
    context.close()
    print('PASS Phase 3-A',width,'lesson without sessionStorage' if blocked else 'projects and resume')


def rescue(browser,width):
    context=browser.new_context(viewport={'width':width,'height':844 if width==390 else 1024},reduced_motion='reduce')
    page=context.new_page()
    page.set_default_timeout(5000)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(url)
    page.evaluate("""async()=>{
      const m=await import('./core.js'),s=m.fresh()
      m.profile(s).counts={0:12,1:11,2:10,3:20}
      m.addRecord(s,s.active,m.makeRecord({skill:2,value:20,type:'count',date:m.today()}))
      localStorage.setItem(m.KEY,JSON.stringify(s))
    }""")
    page.reload()
    def click(selector):page.locator(selector).click()
    def snapshot():
        return page.evaluate("""()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage),
          document.querySelector('main').innerText,
          [...document.querySelectorAll('main input')].map(e=>e.value)]""")
    def audit(expected):
        dialog=page.get_by_role('dialog')
        dialog.wait_for()
        plain,words=dialog.evaluate("""e=>{
          const copy=e.cloneNode(true)
          copy.querySelectorAll('rt').forEach(n=>n.remove())
          const plain=copy.textContent
          copy.querySelectorAll('ruby').forEach(n=>n.remove())
          return [plain,copy.textContent]
        }""")
        assert expected in plain,plain
        assert 'ほどいても だいじょうぶ。何回でも やりなおせるよ。' in plain
        assert not set(re.findall(r'[一-龯]',words))-EARLY_KANJI,words
        assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth && document.documentElement.scrollWidth<=innerWidth')
        assert not re.search('点数|合格|不正解|失敗',plain)
        assert snapshot()==before
        return plain
    def photo(name):
        Path('screenshots').mkdir(exist_ok=True)
        page.screenshot(path=f'screenshots/rescue-{name}-{width}.png',animations='disabled')
    def enter():
        click('[data-rescue]')
        audit('あれ？を じぶんで なおそう')
        assert page.locator('#rescue h2:focus').count()==1
    def leave(esc):
        if esc:page.keyboard.press('Escape')
        else:click('#rescue .between [data-help=close]')
        page.locator('#rescue').wait_for(state='hidden')
        page.locator('[data-rescue]:focus').wait_for()
        assert snapshot()==before
    def help_button(action):click(f'#rescue [data-help="{action}"]')
    for path in ['rank','grade/2','learn/2/10']:
        page.locator(f'[data-go="{path}"]').first.click()
    click('[data-step="1"]')
    click('.lesson details summary')
    assert page.locator('.lesson details [data-rescue]').is_visible()
    before=snapshot()
    enter()
    photo('menu')
    cases=[
        ('針が通らない',['かぎ針を そっと持ち上げて、輪を大きくしよう。','輪を針の太いところに合わせよう。']),
        ('糸が引っかかる',['少し下','ゆっくり引き抜こう']),
        ('Vが見つからない',['机に置こう','面を上に']),
        ('何目か分からない',['むすび目と針の輪','5目ごと']),
        ('あみすぎた',['針を抜こう','1目ほどこう','針をもどそう']),
        ('針が外れた',['残っている輪','ねじれていないか']),
        ('くさりがねじれた',['机に置こう','Vの向き'])]
    for i,(name,steps) in enumerate(cases):
        help_button(i)
        plain=audit(name)
        assert '目あての数まで' not in plain
        assert page.locator('#rescue li').count()==len(steps)
        for j,step in enumerate(steps):
            assert step in page.locator('#rescue li').nth(j).evaluate("e=>{const c=e.cloneNode(true);c.querySelectorAll('rt').forEach(n=>n.remove());return c.textContent}")
        if i==4:assert '「−」を1回' in plain
        help_button('menu')
    leave(True)
    def check_undo(has_goal,esc=True,photo_undo=False):
        nonlocal before
        assert page.locator('.counter-goal').is_visible()==has_goal
        before=snapshot()
        enter()
        help_button(4)
        plain=audit('あみすぎた')
        assert '「−」を1回' in plain
        assert ('ほどくのは 目あての数まで' in plain)==has_goal
        assert page.locator('#rescue .stop-at').is_visible()==has_goal
        if photo_undo:photo('undo')
        leave(esc)
    for i in range(3):
        click('nav [data-go=home]')
        click(f'[data-go="work/{i}"]')
        # Keep a valid in-progress Phase 3-A snapshot alongside the project draft.
        page.evaluate("""i=>sessionStorage.setItem('amimono-tension',JSON.stringify({
          origin:'work/'+i,answers:[true,60,true,0,true],draft:['７','５'],exit:false}))""",i)
        page.locator('[name=sampleCm]').fill('６')
        check_undo(False,esc=i!=1)
        if i!=1:page.locator('[name=sizeCm]').fill('16')
        click('.length-plan [type=submit]')
        page.locator('[name=guess]').fill('３')
        assert page.evaluate("i=>!!sessionStorage.getItem('amimono-length-'+i)",i)
        check_undo(False)
        click('.length-plan [type=submit]')
        row=[30,50,60][i]
        click(f'[data-stitches="{row}"] button')
        check_undo(False)
        click('[data-length=reveal]')
        check_undo(True,esc=i!=1,photo_undo=i==0)
    enter()
    kinds=set()
    for turn in range(3):
        help_button('play')
        audit('どこがちがう？')
        tiles=page.locator('#rescue .v-picks button')
        items=tiles.evaluate_all("""els=>els.map(e=>[e.offsetWidth,e.offsetHeight,
          getComputedStyle(e).color,getComputedStyle(e).backgroundColor,
          e.querySelector('svg').getBoundingClientRect().width,e.getAttribute('aria-label')])""")
        assert len(items)==10 and all(w>=44 and h>=44 for w,h,*_ in items)
        assert len({(t[2],t[3]) for t in items})==1
        sizes=[t[4] for t in items]
        common=max(sizes,key=sizes.count)
        assert sizes.count(common) in (9,10)
        answer=next((i for i,x in enumerate(sizes,1) if x!=common),0)
        kind=('小さい' if sizes[answer-1]<common else '大きい') if answer else '同じ'
        kinds.add(kind)
        for i,t in enumerate(items,1):
            label=kind if i==answer else 'ふつう'
            assert t[5]==f'{i}こ目のV、{label}'
        if kind=='小さい':photo('puzzle')
        click(f'[data-pick="{0 if answer else 1}"]')
        audit('もういちど 見てみよう')
        assert not page.locator('#rescue .found').count()
        if kind=='大きい':help_button('reveal')
        else:click(f'[data-pick="{answer}"]')
        result=audit('手もとのくさりも 見てみよう')
        assert {'小さい':'少しゆるめよう','大きい':'ぴんとしよう','同じ':'その力で'}[kind] in result
        assert page.locator('#rescue .found').get_attribute('data-pick')==str(answer)
        if kind=='大きい':photo('answer')
    assert kinds=={'小さい','大きい','同じ'}
    leave(True)
    assert not errors,errors
    context.close()
    print('PASS Phase 3-B lesson, three projects, seven fixes, three puzzles and storage',width)


with http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler) as server, sync_playwright() as pw:
    url = f'http://127.0.0.1:{server.server_port}/'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    for width in [390,768]:
        run(browser,width)
        play_phase2(browser,width)
        check_readings(browser,width)
        project_length(browser,width)
        tension(browser,width)
        rescue(browser,width)
    tension(browser,390,True)
    tension(browser,768,True)
    session_fallback(browser)
    measure_limits(browser)
    short_goal(browser)
    check_exports(browser)
    recovery(browser)
    rollback_choices(browser)
    browser.close()
    server.shutdown()
