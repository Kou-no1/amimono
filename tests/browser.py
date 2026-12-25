"""Run with Python Playwright and Chromium. Uses only disposable contexts."""
import http.server, json, os, re, threading, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

KEY = 'manabitane-crochet-v1'
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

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

with http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler) as server, sync_playwright() as pw:
    url = f'http://127.0.0.1:{server.server_port}/'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    for width in [390,768]:
        run(browser,width)
    check_exports(browser)
    recovery(browser)
    rollback_choices(browser)
    browser.close()
    server.shutdown()
