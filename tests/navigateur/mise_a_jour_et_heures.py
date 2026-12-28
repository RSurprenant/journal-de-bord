# Prépare d'abord une ancienne version : rm -rf /tmp/site && mkdir /tmp/site && git archive 9d7babb | tar x -C /tmp/site
# Lancer depuis n'importe où : python3 tests/navigateur/mise_a_jour_et_heures.py (demande playwright et poppler-utils)
import _volets
import os,tempfile; R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); SH=tempfile.mkdtemp()+'/'
import asyncio,subprocess,shutil,datetime as dt
from playwright.async_api import async_playwright as P
srv=subprocess.Popen(['python3','-m','http.server','8125','-d','/tmp/site'],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8125/'; bad=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); cx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,timezone_id='America/Toronto',locale='fr-CA',geolocation={'latitude':48.83,'longitude':-64.48,'accuracy':8},permissions=['geolocation'])
    g=await cx.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e)))
    # vrai comportement : pas d'événement si la valeur choisie est déjà là
    await g.add_init_script("HTMLInputElement.prototype.showPicker=function(){window.sel=this;window.avant=this.value};window.prendre=v=>{if(sel.value===v)return false;sel.value=v;sel.dispatchEvent(new Event('change'));return true}")
    L=lambda l,n=0:g.get_by_label(l,exact=True).nth(n); w=lambda t=120:g.wait_for_timeout(t)
    await g.goto(U); await w(900); await g.get_by_role('button',name='Nouvelle sortie').click(); await L('Nom de la sortie').fill('Ancienne donnée'); await L('Lieu').fill('Forillon'); await L('Début').fill("26 12 2026"); await L('Fin').fill('26 12 2026'); await g.get_by_role('button',name='Créer la journée').click(); await w()
    await L('Arrivée estimée').evaluate("e=>e.closest('details').open=true"); await L('Endroit',2).fill('Test gardé'); await w()
    await g.reload(); await w(500)
    # nouvelle version publiée
    subprocess.run('cp -r '+R+'/{index.html,sw.js,css,js,vendor,fonts} /tmp/site/',shell=True,executable='/bin/bash')
    await g.reload(); await w(4000); ck('bouton mise à jour',await g.locator('#maj').is_visible()); await g.locator('#maj').click(); await w(1200)
    ck('données gardées',await g.get_by_text('Forillon').count()>0 and await g.locator('input').evaluate_all("l=>l.some(e=>e.value==='Test gardé')"))
    t=await g.locator('.haut').inner_text()+' '+await g.locator('.titre').inner_text(); ck('soleil en haut','Lever du soleil 7 h' in t and 'coucher 15 h' in t,t); print(t.replace('\n',' | '))
    # pickers heure
    await g.locator('details[id$=-matin]').evaluate('e=>e.open=true')
    B=lambda n,i=0:g.get_by_role('button',name=n,exact=True).nth(i)
    D=g.locator('dialog.heure'); await B('Heure du départ : choisir l’heure').tap(); await D.get_by_role('button',name='8 h',exact=True).tap(); await D.get_by_role('button',name='5 min',exact=True).tap(); await D.get_by_role('button',name='Une minute de plus').tap(); await w(); await g.screenshot(path=SH+'c.png'); await D.get_by_role('button',name='Inscrire 8 h 06').tap(); await w(); ck('heure choisie',await L('Heure du départ').input_value()=='8 h 06')
    await B('Heure du départ : choisir l’heure').tap(); ck('reprend l’heure écrite',await D.locator('.lu').inner_text()=='8 h 06'); await D.get_by_role('button',name='23 h',exact=True).tap(); await D.get_by_role('button',name='Annuler').tap(); await w(); ck('annuler ne change rien',await L('Heure du départ').input_value()=='8 h 06' and await D.count()==0)
    n=await g.locator('main .ico[title="Choisir l’heure"]').count(); r=0
    for i in range(n):
      q=g.locator('main .ico[title="Choisir l’heure"]').nth(i); await q.evaluate("e=>{e.closest('details').open=true;e.scrollIntoView({block:'center'})}"); await q.tap(); await D.get_by_role('button',name='14 h',exact=True).tap(); await D.get_by_role('button',name='30 min',exact=True).tap(); await D.get_by_role('button',name='Inscrire 14 h 30').tap(); r+=await q.evaluate("e=>e.closest('.saisie').querySelector('input').value")=='14 h 30'
    for l in ['Lever du soleil','Coucher du soleil']: await L(l).fill('')
    await w(); ck(f'les {n} champs heure de la page',r==n and n>=5,r)
    await g.locator('details[id$=-prev]').evaluate('e=>e.open=true'); ck('source',await g.get_by_text('Calculé pour Forillon').count()==3)
    # GPS
    await g.locator('details[id$=-camp]').evaluate('e=>e.open=true'); await B('Coordonnées : inscrire ma position',0).evaluate('e=>e.click()'); await w(400); v=await g.locator('input').evaluate_all("l=>l.map(e=>e.value).filter(x=>/^20U/.test(x))"); ck('gps',set(v)=={'20U 391 383 E, 5 409 614 N'},v); ck('soleil par coordonnées',await g.get_by_text('Calculé pour tes coordonnées').count()==3)
    # date du jour
    await g.goto(U+'#/'); await g.get_by_role('button',name='Nouvelle sortie').click(); await B('Début : choisir la date').click(); td=dt.date.today().isoformat(); ok=await g.evaluate(f"prendre('{td}')"); await w(); y,mo,d=td.split('-'); ck('date du jour au premier clic',ok and await L('Début').input_value()==f'{d}/{mo}/{y}',await L('Début').input_value())
    await B('Fin : choisir la date').click(); await g.evaluate(f"prendre('{td}')"); await w(); await g.screenshot(path=SH+'a.png'); await g.get_by_role('button',name='Créer la journée').click(); await w()
    ck('lieu inconnu : aide',await g.get_by_text('Pour calculer le soleil').count()==1)
    await g.locator('.barre .fort').click(); await g.locator('.toast').get_by_text('Changer').click(); await g.locator('dialog.heure').get_by_role('button',name='6 h',exact=True).tap(); await g.locator('dialog.heure').get_by_role('button',name='40 min',exact=True).tap(); await g.locator('dialog.heure').get_by_role('button',name='Inscrire 6 h 40').tap(); await w(); ck('corriger le départ',await L('Heure du départ').input_value()=='6 h 40'); await g.locator('details[id$=-matin]').evaluate('e=>{e.open=true;e.scrollIntoView()}'); await w(); await g.locator('.toast button').click(); await g.screenshot(path=SH+'b.png')
    ck('largeur',await g.evaluate('document.documentElement.scrollWidth-innerWidth')<=0); ck('erreurs',not er,er)
    await g.set_viewport_size({'width':740,'height':360}); await B('Heure du lever : choisir l’heure').click(); ck('téléphone couché',await g.locator('dialog.heure').evaluate('e=>e.scrollHeight>=e.clientHeight&&e.getBoundingClientRect().top>=0')); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS',bad)
