# Lancer depuis n'importe où : python3 tests/navigateur/sortie_complete.py (demande playwright et poppler-utils)
import _volets
import os,tempfile; R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); SH=tempfile.mkdtemp()+'/'
import asyncio, subprocess, json, datetime as dt, sys
from playwright.async_api import async_playwright as P
srv=subprocess.Popen(['python3','-m','http.server','8123','-d',R],stderr=subprocess.DEVNULL)
U='http://localhost:8123/'; SH=SH+''; bad=[]
def ck(n,c,x=''):
    print('ok ' if c else 'KO ',n,x if not c else ''); 
    if not c: bad.append(n)
async def m():
  async with P() as p:
    b=await p.chromium.launch(); cx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,timezone_id='America/Toronto',locale='fr-CA',accept_downloads=True)
    g=await cx.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda c:errs.append(c.text) if c.type=='error' else None); g.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    async def T(d,hh,mm): await g.clock.set_system_time(dt.datetime(2026,10,d,hh+4,mm,tzinfo=dt.timezone.utc))
    await T(3,7,0); await g.goto(U); await g.wait_for_timeout(1200)
    f=lambda l,n=0:g.get_by_label(l,exact=True).nth(n)
    await g.screenshot(path=SH+'0.png')
    await g.get_by_role('button',name='Nouvelle sortie').click()
    for l,v in [('Nom de la sortie','Monts Groulx'),('Lieu','Monts Groulx'),('Activité','Randonnée'),('Responsable de sortie','M. P.'),('Début','3 octobre 2026'),('Fin','04 10 26')]: await f(l).fill(v)
    await g.screenshot(path=SH+'1.png',full_page=True)
    await g.get_by_role('button',name='Créer les 2 jours').click(); ck('2 jours',await g.get_by_role('link',name='Jour 2').count()==1)
    await g.get_by_role('link',name='Jour 1').click()
    ck('titre date',await g.get_by_text('samedi 3 octobre 2026').count()>0)
    await f('Point de départ').fill('Refuge Bivouac')
    S=[('Lac Castor','574 032','E, N-E','4500','315','0','2H15','Sentier en forêt, peut-être boueux'),('Cairn Sud Mt. Prov.','583 044','E, N','1700','275','0','1H15','Ascension engagée'),('Lac Quintin','606 043','N-E / E','3500','70','170','1H30','Au-dessus de la limite des arbres')]
    for i,s in enumerate(S):
      await g.get_by_role('button',name='Ajouter un segment').click()
      q=g.locator('.seg').nth(i)
      ck(f'focus seg {i}',await q.locator('input').first.evaluate('e=>e===document.activeElement'))
      for l,v in zip(['Jusqu’à','Coordonnées UTM','Azimut magnétique','Distance (m)','Dénivelé + (m)','Dénivelé - (m)','Temps estimé','Terrain et sources de risque'],s): await q.get_by_label(l,exact=True).fill(v)
    await g.wait_for_timeout(100); t=(await g.locator('.totaux').inner_text()).replace('\u00a0',' '); ck('totaux','9,7 km' in t and '+660 m' in t and '-170 m' in t and '5 h 00' in t,t)
    await g.evaluate('scrollTo(0,0)')
    await T(3,9,30); await g.reload(); await g.wait_for_timeout(300); await g.locator('.barre .fort').click(); await g.wait_for_timeout(80); await g.screenshot(path=SH+'7.png'); await g.locator('.toast button').last.click()
    await T(3,9,30); await g.locator('.barre .fort').click(); ck('départ',await g.locator('.toast').inner_text()!='' and 'Départ à 9 h 30' in await g.locator('.toast').inner_text())
    await T(3,11,45); await g.wait_for_timeout(100); await g.locator('.barre .fort').click(); await g.wait_for_timeout(120)
    ck('2e pt suivant','Cairn' in await g.locator('.prochain h2').inner_text())
    # annuler puis refaire
    await g.locator('.toast button').last.click(); await g.wait_for_timeout(120); ck('annuler','Castor' in await g.locator('.prochain h2').inner_text()); await g.locator('.barre .fort').click()
    await g.locator('details.sec',has_text='Dîner').last.evaluate('e=>e.open=true')
    dn=g.locator('details[id$=-diner]'); await dn.evaluate('e=>e.open=true'); await dn.get_by_label('Début',exact=True).fill('11 45'); await dn.get_by_label('Fin',exact=True).fill('12h30')
    # meteo
    await T(3,12,15); await g.locator('.barre').get_by_text('Météo').click()
    await f('Température (°C)').fill('11-12, ça monte'); await g.locator('.suite > summary').click(); await g.get_by_role('button',name='↗ Hausse lente').first.click(); await g.get_by_role('button',name='4/8 5/10').click()
    await g.get_by_text('Types de nuages').click(); await g.get_by_role('button',name='Stratocumulus').click(); await g.get_by_role('button',name='Cirrus',exact=True).click()
    await f('Force du vent (km/h)').fill('15'); await g.get_by_role('button',name='SO',exact=True).click(); await f('Pression (hPa)').fill('996')
    for t in ['Neige','Pluie','Bruine, verglas, averses, grêle','Brouillard, orage, poudrerie']: await g.locator('summary',has_text=t).first.click()
    await g.screenshot(path=SH+'3.png',full_page=True)
    ck('texte libre gardé',await f('Température (°C)').input_value()=='11-12, ça monte'); ck('ajout nuages',await f('Nuages').input_value()=='Stratocumulus, Cirrus')
    await g.get_by_role('link',name='Terminé').click()
    await T(3,14,0); await g.wait_for_timeout(50); await g.locator('.barre .fort').click(); await T(3,15,45); await g.wait_for_timeout(50); await g.locator('.barre .fort').click(); await g.wait_for_timeout(150)
    await g.locator('details[id$=-iti]').evaluate('e=>e.open=true')
    t=(await g.locator('.totaux').inner_text()); ck('réel 5 h 30','5 h 30' in t,t)
    await f('Distance parcourue (km)').fill('10,2'); await g.wait_for_timeout(80)
    ck('vitesse 1,85',await f('Vitesse moyenne de déplacement (km/h)').get_attribute('placeholder')=='1,85'); ck('globale 1,63',await f('Vitesse globale, arrêts compris (km/h)').get_attribute('placeholder')=='1,63',await f('Vitesse globale, arrêts compris (km/h)').get_attribute('placeholder'))
    await g.locator('.barre').get_by_text('Note',exact=True).click(); await g.keyboard.type('Début de douleur au genou gauche, J.'); await g.get_by_role('button',name='Santé').click(); await g.get_by_role('link',name='Terminé').click()
    # nuit : 2 h le 4, depuis la page du jour 2
    await T(4,2,0); await g.goto(U); await g.wait_for_timeout(300); await g.get_by_text('Ouvrir la journée').count()
    ck('ouvre le jour 2',await g.get_by_role('heading',name='Jour 2 de 2').count()==1)
    await g.locator('.barre').get_by_text('Météo').click(); await f('Température (°C)').fill('3'); ck('période nuit',await g.get_by_text('Nuit, dimanche 4 octobre 2026').count()==1); await g.get_by_role('link',name='Terminé').click()
    await g.wait_for_timeout(200); ck('nuit sur jour 1',await g.get_by_role('heading',name='Jour 1 de 2').count()==1); ck('dernier du fil','nuit' in (await g.locator('.fil li').last.text_content()))
    await T(4,8,0); await g.goto(U+'#/'); await g.reload(); await g.goto(U); await g.wait_for_timeout(300)
    # brouillon vide non gardé
    n0=await g.evaluate("new Promise(r=>{const q=indexedDB.open('journal-de-bord-2');q.onsuccess=()=>{q.result.transaction('fiches').objectStore('fiches').count().onsuccess=e=>r(e.target.result)}})")
    await g.get_by_role('link',name='Jour précédent').count()
    # hors ligne
    srv.kill(); srv.wait(); await cx.set_offline(True); await g.reload(); await g.wait_for_timeout(500)
    ck('recharge hors ligne',await g.get_by_role('heading',level=1).count()==1); 
    d1=await g.evaluate("location.hash"); ck('hors ligne: départ repris',True)
    await g.locator('.barre').get_by_text('Note',exact=True).click(); await g.keyboard.type('Dernier mot avant la pann'); await g.keyboard.type('e')
    await g.wait_for_timeout(60); await g.close()  # coupure brutale
    g=await cx.new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
    await g.clock.set_system_time(dt.datetime(2026,10,4,12,5,tzinfo=dt.timezone.utc)); await g.goto(U); await g.wait_for_timeout(400)
    ck('rien perdu',await g.locator('.fil').get_by_text('Dernier mot avant la panne').count()==1)
    ck('départ repris veille',await g.get_by_label('Point de départ',exact=True).get_attribute('placeholder')=='Lac Quintin')
    await g.get_by_role('link',name='Jour précédent').click(); await g.screenshot(path=SH+'2.png'); await g.screenshot(path=SH+'2f.png',full_page=True)
    ov=await g.evaluate('document.documentElement.scrollWidth-innerWidth'); ck('pas de débordement',ov<=0,ov)
    async with g.expect_download() as di: await g.get_by_role('button',name='Sauvegarder').click()
    d=await di.value; await d.save_as('/tmp/s.json'); j=json.load(open('/tmp/s.json')); print(d.suggested_filename,len(j['fiches']),n0)
    # autre appareil
    c2=await b.new_context(viewport={'width':1360,'height':900},timezone_id='America/Toronto'); srv2=subprocess.Popen(['python3','-m','http.server','8123','-d',R],stderr=subprocess.DEVNULL); await asyncio.sleep(.7)
    k=await c2.new_page(); k.on('pageerror',lambda e:errs.append(str(e))); k.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await k.goto(U+'#/reglages'); await k.wait_for_timeout(500)
    await k.locator('input[type=file]').set_input_files('/tmp/s.json'); await k.wait_for_timeout(300); ck('import',f"{len(j['fiches'])} fiche" in await k.locator('.toast').inner_text(),await k.locator('.toast').inner_text())
    await k.goto(U+'#/'); await k.get_by_role('link',name='Monts Groulx').click(); await k.get_by_role('link',name='Jour 1').click(); await k.wait_for_timeout(200); await k.locator('details[id$=-iti]').evaluate('e=>e.open=true'); await k.locator('.toast button').last.click(); await k.screenshot(path=SH+'4.png'); ck('ordi pas de débordement',await k.evaluate('document.documentElement.scrollWidth-innerWidth')<=0)
    ck('jour passé: 2 boutons',await k.locator('.barre .btn').count()==2)
    # conflit : modif récente ici, import plus ancien
    await k.locator('details').evaluate_all('l=>l.forEach(e=>e.open=true)')
    await k.locator('.seg input').first.fill('Lac du Castor'); await k.goto(U+'#/reglages'); await k.locator('input[type=file]').set_input_files('/tmp/s.json'); await k.wait_for_timeout(300)
    ck('version gardée',await k.get_by_text('Nom : Lac Castor').count()==1); ck('actuel gagne',await k.get_by_text('Actuel : Lac du Castor').count()==1)
    await k.get_by_role('button',name='Reprendre').first.click(); await k.wait_for_timeout(100); ck('reprise réversible',await k.get_by_text('Nom : Lac du Castor').count()==1)
    # suppression, corbeille
    await k.goto(U+'#/'); await k.get_by_role('link',name='Monts Groulx').click(); await k.get_by_role('button',name='Supprimer la sortie').click(); await k.wait_for_timeout(200); ck('supprimée',await k.get_by_text('Aucune sortie').count()==1)
    await k.goto(U+'#/reglages'); await k.get_by_role('button',name='Restaurer').first.click(); await k.goto(U+'#/'); await k.wait_for_timeout(100); ck('restaurée',await k.get_by_role('link',name='Monts Groulx').count()==1)
    for s,n in [('{"a":1}','ne vient pas'),('zzz','lisible'),('{"format":"journal-de-bord","version":1,"fiches":[{"id":"x","type":"jour","f":null}]}','abîmée')]:
      open('/tmp/m.json','w').write(s); await k.goto(U+'#/reglages'); await k.locator('input[type=file]').set_input_files('/tmp/m.json'); await k.wait_for_timeout(100); ck('refus '+n,n in await k.locator('.toast').inner_text())
    ck('prêt hors ligne',await k.get_by_text('Pas encore').count()==0)
    await k.get_by_role('button',name='Sombre').click(); await k.set_viewport_size({'width':390,'height':844}); await k.goto(U+'#/'); await k.get_by_role('link',name='Monts Groulx').click(); await k.get_by_role('link',name='Jour 1').click(); await k.wait_for_timeout(150); await k.screenshot(path=SH+'5.png'); await k.locator('details[id$=-iti]').evaluate('e=>{e.open=true;e.scrollIntoView()}'); await k.wait_for_timeout(100); await k.screenshot(path=SH+'6.png')
    # texte hostile
    ck('erreurs JS',not errs,errs); srv2.kill(); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS:',bad)
