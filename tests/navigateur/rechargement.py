# Lancer depuis n'importe où : python3 tests/navigateur/rechargement.py (demande playwright)
import asyncio,subprocess,os,sys,shutil,tempfile
from playwright.async_api import async_playwright as P
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); W=tempfile.mkdtemp(); subprocess.run(f"cd '{R}' && cp -r index.html sw.js manifest.webmanifest css js icons vendor fonts '{W}'",shell=True,check=True)
srv=subprocess.Popen(['python3','-m','http.server','8133','-d',W],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8133/'; bad=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); cx=await b.new_context(); g=await cx.new_page(); H=lambda:g.evaluate("document.querySelector('h1')?.innerText"); w=lambda t=400:g.wait_for_timeout(t)
    await g.goto(U); await w(1500); await g.get_by_role('button',name='Nouvelle sortie').click(); await g.get_by_label('Début',exact=True).fill("aujourd'hui"); await g.get_by_role('button',name='Créer la journée').click(); await w(200)
    await g.go_back(); await w(150); await g.go_back(); await w(); ck('retour à la liste',await H()=='Sorties')
    for i in range(3): await g.reload(); await w(); ck(f'liste gardée au rechargement {i+1}',await H()=='Sorties',await H())
    n=await cx.new_page(); await n.goto(U); await n.wait_for_timeout(400); ck('ouvrir l’app mène à la journée',await n.evaluate("document.querySelector('h1').innerText")=='Jour 1 de 1'); await n.reload(); await n.wait_for_timeout(400); ck('journée gardée',await n.evaluate("document.querySelector('h1').innerText")=='Jour 1 de 1'); await n.close()
    # invitation d'installation de Chrome, avant et après le chargement des données ; Accueil depuis chaque page
    x=await cx.new_page(); await x.set_viewport_size({'width':390,'height':844}); await x.add_init_script("for(const t of [0,5,20,80,400])setTimeout(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{};dispatchEvent(e)},t)"); await x.goto(U); await x.wait_for_timeout(600)
    J=await x.evaluate('location.hash'); S=await x.locator('#retour').get_attribute('href'); await x.locator('.barre').get_by_text('Météo').click(); await x.get_by_label('Remarque',exact=True).fill('x'); M=await x.evaluate('location.hash')
    for n,l in [('liste','#/'),('sortie',S),('jour',J),('météo',M),('réglages','#/reglages'),('symboles','#/symboles')]:
      await x.goto(U+l); await x.wait_for_timeout(150); a=await x.locator('h1').first.inner_text(); await x.reload(); await x.wait_for_timeout(600); v=await x.evaluate("(()=>{const h=document.querySelector('h1'),r=h.getBoundingClientRect(),e=document.elementFromPoint(r.x+5,r.y+r.height/2);return h.contains(e)&&document.documentElement.scrollWidth<=innerWidth})()"); ck(f'{n} : même page, visible après rechargement',await x.locator('h1').first.inner_text()==a and v)
      if l!='#/': await x.get_by_role('link',name='Accueil').click(); await x.wait_for_timeout(120); ck(f'{n} : Accueil mène à la liste',await x.locator('h1').first.inner_text()=='Sorties' and await x.locator('.liste li').count()==1)
    if len(sys.argv)>1: await x.goto(U+M); await x.evaluate("document.querySelector('#maj').hidden=false"); await x.wait_for_timeout(200); await x.screenshot(path=sys.argv[1]+'/tete.png',clip={'x':0,'y':0,'width':390,'height':200})
    await x.close()
    x=await cx.new_page(); await x.goto(U+'#/reglages'); await x.wait_for_timeout(300); await x.get_by_role('button',name='Tester un rechargement').click(); await x.wait_for_timeout(1900); t=await x.evaluate('diagnostic()'); ck('diagnostic','"ouverture":"reload"' in t and '"visible":true' in t and 'Aujourd' not in t,t); print('   ',len(t),'caractères'); ck('pas de rechargement en glissant',await x.evaluate("getComputedStyle(document.documentElement).overscrollBehaviorY")=='contain'); await x.close()
    # base muette au rechargement seulement, comme sur le téléphone de Raoul : relance automatique
    x=await cx.new_page(); await x.goto(U+'#/'); await x.wait_for_timeout(400); await x.add_init_script("if((performance.getEntriesByType('navigation')[0]||{}).type==='reload'){const o=IDBFactory.prototype.open;IDBFactory.prototype.open=function(){return {}}}")
    await x.reload(); await x.wait_for_timeout(1000); ck('bloquée d’abord',await x.locator('main > *').count()==0); await x.wait_for_timeout(3500); ck('relancée seule, même page',await x.evaluate("document.querySelector('h1')?.innerText")=='Sorties' and await x.evaluate('location.search+location.hash')=='#/',await x.evaluate('location.href')); ck('étapes notées','base demandée' in await x.evaluate("localStorage.demarrage")); print('   ',await x.evaluate("localStorage.demarrage")); await x.close()
    # premier appel sans réponse, deuxième normal
    x=await cx.new_page(); await x.add_init_script("{const o=IDBFactory.prototype.open;let n=0;IDBFactory.prototype.open=function(...a){return n++?o.apply(this,a):{}}}"); await x.goto(U+'#/'); await x.wait_for_timeout(1900); ck('base redemandée',await x.evaluate("document.querySelector('h1')?.innerText")=='Sorties'); await x.close()
    # frappe puis rechargement immédiat
    x=await cx.new_page(); await x.goto(U); await x.wait_for_timeout(500); await x.locator('.barre').get_by_text('Note',exact=True).click(); await x.keyboard.type('Écrit juste avant de recharger'); await x.reload(); await x.wait_for_timeout(500); ck('rien perdu au rechargement',await x.locator('textarea').input_value()=='Écrit juste avant de recharger'); await x.close()
    # publication incomplète : un fichier d'une autre version
    s=open(W+'/sw.js').read(); open(W+'/sw.js','w').write(s.replace("VERSION = '","VERSION = '9.")); open(W+'/js/ui.js','a').write('\n// autre version'); await g.reload(); await w(2500)
    ck('mise à jour incomplète refusée',not await g.locator('#maj').is_visible() and await H()=='Sorties'); ck('ancienne version intacte',len(await g.evaluate('caches.keys()'))==1,await g.evaluate('caches.keys()'))
    # copie locale abîmée
    await g.evaluate("(async()=>{const k=(await caches.keys())[0],c=await caches.open(k);await c.put('js/ui.js',new Response('export const x=1',{headers:{'content-type':'text/javascript'}}))})()")
    await g.reload(); await w(3000); await w(7000); t=await g.locator('main').inner_text(); ck('message au lieu d’un écran vide','ne démarre pas' in t,t)
    await cx.set_offline(True); d=[]; g.on('dialog',lambda x:(d.append(x.message),asyncio.ensure_future(x.accept()))); srv.kill(); srv.wait(); await g.get_by_role('button',name='Réinstaller').click(); await w(600); ck('réparation refusée sans réseau',d and 'réseau' in d[0] and len(await g.evaluate('caches.keys()'))==1,d)
    await cx.set_offline(False); shutil.copy(R+'/js/ui.js',W+'/js/ui.js'); s2=subprocess.Popen(['python3','-m','http.server','8133','-d',W],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); await asyncio.sleep(.6)
    await g.get_by_role('button',name='Réinstaller').click(); await w(2500); ck('réparée, données gardées',await H()=='Sorties' and await g.locator('.liste li').count()==1,await H()); s2.kill(); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS',bad)
sys.exit(bool(bad))
