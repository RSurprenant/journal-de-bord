# Lancer depuis n'importe où : python3 tests/navigateur/plusieurs_copies.py (demande playwright)
import asyncio,subprocess,os,sys
from playwright.async_api import async_playwright as P
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); srv=subprocess.Popen(['python3','-m','http.server','8143','-d',R],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8143/'; bad=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
CACHER="(v)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))}"
VERROU="new Promise(ok=>{const r=indexedDB.open('journal-de-bord');r.onsuccess=()=>{const s=r.result.transaction('fiches','readwrite').objectStore('fiches');const t=()=>{if(!window.stop1)s.get('x').onsuccess=t};t();ok()}})"
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); cx=await b.new_context(viewport={'width':390,'height':844}); er=[]
    async def ouvrir(h=''): g=await cx.new_page(); g.on('pageerror',lambda e:er.append(str(e))); await g.goto(U+h); await g.wait_for_timeout(500); return g
    T=lambda g:g.locator('main').inner_text()
    a=await ouvrir(); await a.get_by_role('button',name='Nouvelle sortie').click(); await a.get_by_label('Nom de la sortie').fill('Ma sortie'); await a.get_by_label('Début',exact=True).fill("aujourd'hui"); await a.get_by_role('button',name='Créer la journée').click(); await a.wait_for_timeout(300)
    await a.evaluate(VERROU); g=await ouvrir('#/'); await g.wait_for_timeout(2000); t=await T(g); ck('explication au lieu d’une page vide','ne sont pas encore chargées' in t and 'lecture des sorties' in t,t)
    if len(sys.argv)>1: await g.screenshot(path=sys.argv[1]+'/verrou.png')
    await g.get_by_role('link',name='Réglages').click(); await g.wait_for_timeout(200); t=await T(g); ck('ni liste vide ni sauvegarde vide','Aucune sortie' not in t and 'Sauvegarder' not in t,t)
    await a.evaluate('window.stop1=1'); await g.wait_for_timeout(500); ck('se remplit seule',await g.get_by_text('Sauvegarde et réglages').count()==1); await g.goto(U+'#/'); await g.wait_for_timeout(200); ck('sorties là',await g.locator('.liste').get_by_role('link',name='Ma sortie').count()==1)
    # copie cachée : base libérée, puis relue
    await a.evaluate(CACHER,True); await a.wait_for_timeout(100)
    ck('copie cachée sans connexion',await g.evaluate("new Promise(ok=>{const r=indexedDB.open('journal-de-bord',1);r.onsuccess=()=>{r.result.close();ok(true)};setTimeout(()=>ok(false),1000)})"))
    await g.locator('.liste').get_by_role('link',name='Ma sortie').click(); await g.get_by_label('Lieu',exact=True).fill('Forillon'); await g.wait_for_timeout(200)
    j=await a.evaluate('location.hash'); await a.evaluate(CACHER,False); await a.wait_for_timeout(300); ck('relue au retour','Forillon' in await a.locator('.haut').inner_text(),await a.locator('.haut').inner_text())
    # écrire après un retour, et écriture lancée en se cachant
    await a.locator('.barre').get_by_text('Note',exact=True).click(); await a.locator('textarea').fill('Après le retour'); await a.evaluate(CACHER,True); await a.wait_for_timeout(200); await a.close(); g2=await ouvrir(j); ck('note gardée',await g2.get_by_text('Après le retour').count()==1)
    for i in range(20): await g2.evaluate(CACHER,True); await g2.evaluate(CACHER,False)
    await g2.wait_for_timeout(300); await g2.locator('.barre').get_by_text('Note',exact=True).click(); await g2.locator('textarea').fill('Après 20 allers-retours'); await g2.wait_for_timeout(200); await g2.reload(); await g2.wait_for_timeout(400); ck('encore enregistré',await g2.locator('textarea').input_value()=='Après 20 allers-retours'); ck('erreurs',not er,er); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS',bad)
sys.exit(bool(bad))
