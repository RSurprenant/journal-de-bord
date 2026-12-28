# Lancer depuis n'importe où : python3 tests/navigateur/plusieurs_copies.py (demande playwright)
import _volets
import asyncio,subprocess,os,sys,json
from playwright.async_api import async_playwright as P
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); srv=subprocess.Popen(['python3','-m','http.server','8143','-d',R],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8143/'; bad=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
CACHER="(v)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))}"
VERROU="new Promise(ok=>{const r=indexedDB.open('journal-de-bord');r.onsuccess=()=>{const s=r.result.transaction('fiches','readwrite').objectStore('fiches');const t=()=>{if(!window.stop1)s.get('x').onsuccess=t};t();ok()}})"
MUETTE="IDBFactory.prototype.open=function(){return {}}"
ANCIENNE="new Promise(ok=>{const r=indexedDB.open('journal-de-bord',1);r.onupgradeneeded=()=>r.result.createObjectStore('fiches',{keyPath:'id'});r.onsuccess=()=>{const t=r.result.transaction('fiches','readwrite'),s=t.objectStore('fiches');s.put({id:'A',type:'sortie',parent:'',f:{nom:'Ancienne sortie'},t:{nom:5},h:[]});s.put({id:'B',type:'jour',parent:'A',f:{ordre:'0',lieu:'Forillon'},t:{ordre:5,lieu:5},h:[]});t.oncomplete=()=>{r.result.close();ok()}}})"
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); er=[]; T=lambda g:g.locator('main').inner_text(); L=lambda g,n:g.locator('.liste').get_by_role('link',name=n).count()
    async def onglet(cx,h='',init=None):
      g=await cx.new_page(); g.on('pageerror',lambda e:er.append(str(e))); init and await g.add_init_script(init); await g.goto(U+h); await g.wait_for_timeout(500); return g
    # 1. anciennes données, base bloquée par une autre copie : comme sur le téléphone
    cx=await b.new_context(viewport={'width':390,'height':844}); v=await cx.new_page(); await v.goto(U+'manifest.webmanifest'); await v.evaluate(ANCIENNE); await v.evaluate(VERROU)
    g=await onglet(cx,'#/'); await g.wait_for_timeout(1500); t=await T(g); ck('s’ouvre malgré la base bloquée','Nouvelle sortie' in t and 'pas encore récupérées' in t and 'Aucune sortie' not in t,t); len(sys.argv)>1 and await g.screenshot(path=sys.argv[1]+'/avis.png')
    await g.get_by_role('button',name='Nouvelle sortie').click(); await g.get_by_label('Nom de la sortie').fill('Pendant le blocage'); await g.get_by_role('button',name='Créer la journée').click(); await g.wait_for_timeout(200); await g.reload(); await g.wait_for_timeout(1900); await g.goto(U+'#/'); await g.wait_for_timeout(200); ck('écrit pendant le blocage, gardé',await L(g,'Pendant le blocage')==1)
    await v.evaluate('window.stop1=1'); await g.wait_for_timeout(700); t=await T(g); ck('anciennes sorties récupérées',await L(g,'Ancienne sortie')==1 and await L(g,'Pendant le blocage')==1 and 'pas encore' not in t,t)
    # 2. une fois recopiées, la base peut rester muette pour toujours
    await v.close(); await g.close(); g=await onglet(cx,'#/',MUETTE); ck('base muette : tout est là, tout de suite',await L(g,'Ancienne sortie')==1 and 'pas encore' not in await T(g)); await g.goto(U+'#/jour/B'); await g.wait_for_timeout(150); await g.locator('.barre').get_by_text('Note',exact=True).click(); await g.keyboard.type('Sans base'); await g.close()
    g=await onglet(cx,'#/jour/B',MUETTE); ck('note gardée sans base, coupure immédiate',await g.get_by_text('Sans base').count()==1); await g.close()
    g=await onglet(cx,'#/jour/B'); await g.wait_for_timeout(500); n=await g.evaluate("new Promise(ok=>{const r=indexedDB.open('journal-de-bord-2');r.onsuccess=()=>{r.result.transaction('fiches').objectStore('fiches').getAll().onsuccess=e=>ok(e.target.result.filter(x=>x.f.texte==='Sans base').length)}})"); ck('deuxième copie rattrapée',n==1,n)
    # 3. deux copies ouvertes, champs différents de la même fiche
    k=await onglet(cx,'#/jour/B'); await g.get_by_label('Azimut de secours').evaluate("e=>e.closest('details').open=true"); await k.get_by_label('Azimut de secours').evaluate("e=>e.closest('details').open=true")
    await g.get_by_label('Azimut de secours').fill('270'); await k.get_by_label('Références des cartes').fill('22A'); await g.wait_for_timeout(200); await g.reload(); await g.wait_for_timeout(400); ck('deux copies : rien d’écrasé',await g.get_by_label('Azimut de secours').input_value()=='270' and await g.get_by_label('Références des cartes').input_value()=='22A')
    # 4. cachée puis revenue
    await k.evaluate(CACHER,True); await k.wait_for_timeout(150); await k.evaluate(CACHER,False); await k.wait_for_timeout(200); await k.get_by_label('Lieu',exact=True).first.fill('Percé'); await k.wait_for_timeout(200); await k.reload(); await k.wait_for_timeout(300); ck('enregistre après un retour','Percé' in await k.locator('.titre').inner_text())
    # 5. copie locale pleine : la base prend le relais
    await k.evaluate("(()=>{let s='x'.repeat(5e5);try{for(let i=0;;i++)localStorage.setItem('plein'+i,s)}catch{}s='x'.repeat(500);try{for(let i=0;;i++)localStorage.setItem('petit'+i,s)}catch{}})()")
    await k.locator('.barre').get_by_text('Note',exact=True).click(); await k.locator('textarea').fill('Stockage plein '+'y'*900); await k.wait_for_timeout(400); ck('enregistré quand même',await k.locator('.etat').inner_text()=='Enregistré',await k.locator('.etat').inner_text()); h=await k.evaluate('location.hash'); await k.close(); k=await onglet(cx,h); await k.wait_for_timeout(600); ck('relu depuis la base',(await k.locator('textarea').input_value()).startswith('Stockage plein')); await cx.close()
    # 5b. lecture groupée muette et une fiche illisible : les autres reviennent
    cx=await b.new_context(viewport={'width':390,'height':844}); v=await cx.new_page(); await v.goto(U+'manifest.webmanifest'); await v.evaluate(ANCIENNE); await v.evaluate("new Promise(ok=>{const r=indexedDB.open('journal-de-bord');r.onsuccess=()=>{const t=r.result.transaction('fiches','readwrite');t.objectStore('fiches').put({id:'0',type:'note',parent:'B',f:{texte:'abîmée'},t:{texte:1},h:[]});t.oncomplete=()=>{r.result.close();ok()}}})"); await v.close()
    PIEGE="{const ga=IDBObjectStore.prototype.getAll,g=IDBObjectStore.prototype.get;IDBObjectStore.prototype.getAll=function(){return this.transaction.db.name==='journal-de-bord'?{}:ga.call(this)};IDBObjectStore.prototype.get=function(k){return k==='0'?{}:g.call(this,k)}}"
    g=await onglet(cx,'#/',PIEGE); await g.wait_for_timeout(4200); t=await T(g); ck('fiche illisible : les autres reviennent','2 fiches récupérées sur 3' in t,t); await g.goto(U+'#/reglages'); await g.wait_for_timeout(100); await g.goto(U+'#/'); await g.wait_for_timeout(200); ck('sortie visible',await L(g,'Ancienne sortie')==1); len(sys.argv)>1 and await g.screenshot(path=sys.argv[1]+'/avis.png')
    await g.get_by_role('button',name='Continuer sans elles').click(); await g.wait_for_timeout(150); await g.reload(); await g.wait_for_timeout(2000); ck('avis caché pour de bon','récupérées' not in await T(g)); await g.close(); g=await onglet(cx,'#/jour/B'); await g.wait_for_timeout(500); ck('récupérée plus tard, même après',await g.get_by_text('abîmée').count()==1); await cx.close()
    # 5c. Accueil depuis chaque page, avec le bouton de mise à jour affiché
    cx=await b.new_context(viewport={'width':390,'height':844}); g=await onglet(cx); await g.get_by_role('button',name='Nouvelle sortie').click(); await g.get_by_label('Nom de la sortie').fill('Essai'); await g.get_by_label('Début',exact=True).fill("aujourd'hui"); await g.get_by_role('button',name='Créer la journée').click(); await g.wait_for_timeout(150); J=await g.evaluate('location.hash'); S=await g.locator('#retour').get_attribute('href'); await g.locator('.barre').get_by_text('Météo').click(); await g.locator('.suite > summary').click(); await g.get_by_label('Remarque',exact=True).fill('x'); M=await g.evaluate('location.hash')
    await g.evaluate("document.querySelector('#maj').hidden=false")
    for n in (S,J,M,'#/reglages','#/symboles'):
      await g.evaluate(f"location.hash='{n}'"); await g.wait_for_timeout(150); d=await g.evaluate('document.documentElement.scrollWidth-innerWidth'); await g.get_by_role('link',name='Accueil').click(); await g.wait_for_timeout(120); ck(f'Accueil depuis {n[:8]}',d<=0 and await L(g,'Essai')==1,d)
    ck('pas d’Accueil sur la liste',not await g.locator('#accueil').is_visible()); await cx.close()
    # 6. tout neuf
    cx=await b.new_context(); g=await onglet(cx); ck('appareil neuf','Aucune sortie' in await T(g) and 'récupérées' not in await T(g)); ck('ancienne base pas recréée',await g.evaluate("indexedDB.databases().then(l=>!l.some(x=>x.name==='journal-de-bord'))")); ck('erreurs',not er,er); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS',bad)
sys.exit(bool(bad))
