"""Test the installed app entry point with fictitious data and local browser failures."""
import functools,json,os,threading,tempfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as pw:
        args={'headless':True,'args':['--no-sandbox']}
        if os.environ.get('CHROMIUM_PATH'): args['executable_path']=os.environ['CHROMIUM_PATH']
        browser=pw.chromium.launch(**args)
        context=browser.new_context(viewport={'width':390,'height':844},accept_downloads=True)
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(e.stack or str(e)))
        page.goto(url)
        expect(page.locator('#project-title')).to_have_text('El archivo de la niebla')
        page.locator('#new-scene').click()
        page.locator('#scene-form [name=title]').fill('Escena ficticia')
        page.locator('#scene-form [name=body]').fill('Primer borrador de escena')
        expect(page.locator('#draft-state')).to_contain_text('guardado')
        page.locator('#scene-cancel').click()
        page.locator('[data-view=conversations]').click()
        page.locator('#new-conversation').click()
        page.locator('#conversation-form').get_by_label('Título',exact=True).fill('Conversación ficticia')
        page.locator('#conversation-form').get_by_label('Introducción',exact=True).fill('Texto de diálogo pendiente')
        page.locator('#conversation-form').get_by_role('button',name='+ Pregunta',exact=True).click()
        page.locator('#conversation-form').get_by_label('Pregunta',exact=True).fill('Pregunta todavía sin respuestas')
        page.locator('#conversation-close').click()
        page.reload()
        expect(page.locator('#draft-notice')).to_be_visible()
        page.locator('#restore-draft').click()
        expect(page.locator('#scene-form [name=body]')).to_have_value('Primer borrador de escena')
        # Simulate quota failure after the prior draft was saved.
        page.evaluate("""() => { const old=Storage.prototype.setItem; window.failSave=true;
            Storage.prototype.setItem=function(key,value){if(key==='dedalo:archive:v1'&&window.failSave)throw new DOMException('Cuota ficticia','QuotaExceededError');return old.call(this,key,value)} }""")
        page.locator('#scene-form [name=body]').fill('Texto más reciente que no cabe')
        expect(page.locator('#draft-state')).to_contain_text('No se confirmó')
        page.locator('#scene-form button[type=submit]').click()
        expect(page.locator('#scene-dialog')).to_be_visible()
        expect(page.locator('#scene-form [data-error]')).to_contain_text('Cuota ficticia')
        raw=json.loads(page.evaluate("localStorage.getItem('dedalo:archive:v1')"))
        assert any(d['type']=='scene' and d['value']['body']=='Primer borrador de escena' for d in raw['drafts'])
        with page.expect_download() as info:
            page.locator('#export-scene-draft').click()
        value=json.loads(info.value.path().read_text())
        assert len(value['drafts'])==2
        assert value['integrity']['algorithm']=='SHA-256'
        assert any(d['type']=='scene' and d['value']['body']=='Texto más reciente que no cabe' for d in value['drafts'])
        page.evaluate("window.failSave=false")
        page.locator('#scene-form button[type=submit]').click()
        expect(page.locator('#scene-dialog')).not_to_be_visible()
        page.reload()
        expect(page.locator('#draft-notice')).not_to_be_visible()
        raw=json.loads(page.evaluate("localStorage.getItem('dedalo:archive:v1')"))
        assert any(s['title']=='Escena ficticia' and s['body']=='Texto más reciente que no cabe' for s in raw['projects'][0]['scenes'])
        page.locator('[data-view=conversations]').click()
        page.locator('#recover-conversation').click()
        expect(page.locator('#conversation-form').get_by_label('Introducción',exact=True)).to_have_value('Texto de diálogo pendiente')
        page.locator('#conversation-form').get_by_role('button',name='Guardar conversación').click()
        expect(page.locator('#conversation-dialog')).to_be_visible() # incomplete question is not discarded
        page.locator('#conversation-close').click()
        # Valid backup can be imported into another clean installation.
        fresh=browser.new_context()
        other=fresh.new_page();other.goto(url)
        other.locator('#file').set_input_files(str(info.value.path()))
        expect(other.locator('#import-dialog')).to_be_visible()
        expect(other.locator('#import-summary')).to_contain_text('2 borradores')
        other.locator('#import-merge').click()
        expect(other.locator('#project-list button')).to_have_count(2)
        # Altered backup cannot overwrite anything.
        with tempfile.TemporaryDirectory() as tmp:
            value['drafts'][0]['value']['title']='Alteración'
            bad=Path(tmp)/'alterado.json';bad.write_text(json.dumps(value))
            before=other.evaluate("localStorage.getItem('dedalo:archive:v1')")
            other.locator('#file').set_input_files(str(bad))
            expect(other.locator('#local-status')).to_contain_text('integridad')
            assert other.evaluate("localStorage.getItem('dedalo:archive:v1')")==before
        assert not errors,errors
        browser.close()
        print('Dédalo: escenas y conversaciones recuperadas, cuota fallida sin pérdidas, exportación verificada e importación intacta en Chromium.')
finally: server.shutdown()
