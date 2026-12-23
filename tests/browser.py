"""Run with Python Playwright and Chromium. Uses only disposable contexts."""
import http.server, json, os, threading, tempfile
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

with http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler) as server, sync_playwright() as pw:
    url = f'http://127.0.0.1:{server.server_port}/'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    for width in [390,768]:
        run(browser,width)
    browser.close()
    server.shutdown()
