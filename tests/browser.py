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
    def finish():
        while page.locator('[data-step="1"]').count():
            assert page.locator('[data-act=save]').count()==0
            assert page.locator('[data-act=practice]').count()==0
            assert page.locator('.step-instruction').count()==1
            click('[data-step="1"]')
        assert page.locator('[data-act=practice]').is_visible()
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
    finish()
    assert 'つづきから' in start.inner_text()
    click('.play-start')
    finish()
    click('.play-start')
    count(0)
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
    assert page.locator('.chain-mark').inner_text()=='10'
    click('[data-act=minus]')
    count(9)
    click('[data-act=plus]')
    count(10)
    screenshot('lesson')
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

with http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler) as server, sync_playwright() as pw:
    url = f'http://127.0.0.1:{server.server_port}/'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    for width in [390,768]:
        run(browser,width)
        play_phase2(browser,width)
    check_exports(browser)
    recovery(browser)
    rollback_choices(browser)
    browser.close()
    server.shutdown()
