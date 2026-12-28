# Lancer depuis n'importe où : python3 tests/navigateur/neige_et_calculs.py (demande playwright et poppler-utils)
import _volets
import asyncio,subprocess,json,os,sys,tempfile,datetime as dt
from playwright.async_api import async_playwright as P
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); SH=(sys.argv[1] if len(sys.argv)>1 else tempfile.mkdtemp())+'/'
srv=subprocess.Popen(['python3','-m','http.server','8127','-d',R],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8127/'; bad=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); cx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,timezone_id='America/Toronto',locale='fr-CA'); g=await cx.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda c:er.append(c.text) if c.type=='error' else None)
    T=lambda h,mi:g.clock.set_system_time(dt.datetime(2027,1,16,h+5,mi,tzinfo=dt.timezone.utc)); w=lambda t=150:g.wait_for_timeout(t)
    await T(8,0); await g.goto(U); await w(1500); V=lambda l,n=0:g.get_by_label(l,exact=True).nth(n); B=lambda n,i=0:g.get_by_role('button',name=n,exact=True).nth(i)
    ph=lambda l,n=0:V(l,n).get_attribute('placeholder')
    await B('Nouvelle sortie').click()
    for l,v in [('Nom de la sortie','Mont Albert'),('Lieu','Mont Albert'),('Activité','Ski de randonnée'),('Début','16 01 2027'),('Fin','16 01 2027')]: await V(l).fill(v)
    await B('Créer la journée').click(); await w(); ck('4 boutons',await g.locator('.barre .btn').count()==4); ck('largeur barre',await g.locator('.barre .btn').evaluate_all('l=>l.every(e=>e.scrollWidth<=e.clientWidth+1)'))
    await g.locator('details.sec').evaluate_all('l=>l.forEach(e=>e.open=true)')
    ck('déclinaison',(await ph('Déclinaison magnétique')).startswith('16,8') and 'Ouest' in await ph('Déclinaison magnétique'),await ph('Déclinaison magnétique')); await V('Système géodésique').fill('NAD27')
    # temps estimé
    await g.locator('summary',has_text='Réglages du temps').click(); await g.get_by_role('button',name='2,5 sentier').click(); await V('Minutes par 330 m de descente').fill('0')
    await V('Coordonnées').fill('19U 554 800 E, 5 702 200 N'); await w(); ck('lat/long de secours et NAD27',"51° 28,10' N" in await g.locator('.champ',has_text='Lat/long').first.inner_text() and await g.get_by_text('Carte NAD27').count()>0,[await g.locator('.champ',has_text='Lat/long').evaluate_all('l=>l.map(e=>[e.innerText,e.outerHTML.slice(-420)])')])
    await V('Coordonnées').fill('')
    for i,(n,d,h) in enumerate([('Cabane','3 km','330'),('Col','2,5 km','')]):
      await B('Ajouter un segment').click(); s=g.locator('.seg').nth(i); await s.get_by_label('Jusqu’à',exact=True).fill(n); await s.get_by_label('Distance (m)',exact=True).fill(d); await s.get_by_label('Dénivelé + (m)',exact=True).fill(h)
    await w(); ck('estimé 1',await ph('Temps estimé',0)=='2 h 10',await ph('Temps estimé',0)); ck('estimé 2',await ph('Temps estimé',1)=='1 h 00'); ck('total estimé','3 h 10' in await g.locator('.totaux').inner_text())
    await g.locator('.seg').nth(1).get_by_label('Vitesse de base (km/h)',exact=True).fill('plus lent'); await w(); ck('vitesse pas claire: rien',await ph('Temps estimé',1)=='2 h 15' and await g.locator('.seg').nth(1).locator('.calcul button').count()==0); await g.locator('.seg').nth(1).get_by_label('Vitesse de base (km/h)',exact=True).fill('')
    # avalanche
    await V('Bulletin d’avalanche').fill('Avalanche Québec, 7 h 30'); await B('3 Considérable').click(); await B('2 Modéré',1).click(); await g.locator('summary',has_text='Types de problèmes').click(); await B('Plaque à vent').click(); await B('Corniche').click(); await V('Heure de demi-tour').fill('13 h 00'); await w()
    ck('problèmes',await V('Problèmes d’avalanche').input_value()=='Plaque à vent, Corniche'); await g.locator('details[id$=-neige]').screenshot(path=SH+'ski.png'); await g.evaluate('scrollTo(0,0)'); await g.locator('.barre .fort').click(); await w(); await g.screenshot(path=SH+'jour.png'); ck('demi-tour affiché',await g.locator('.pas-demi',has_text='13 h 00').count()==1)
    ck('arrivée estimée 11 h 10',await ph('Arrivée estimée')=='11 h 10')
    # météo, tendances
    for h,t,pr in [(8,'-12','1012'),(11,'-8','1003')]:
      await T(h,30); await g.locator('.barre').get_by_text('Météo').click(); await V('Température (°C)').fill(t); await V('Pression (hPa)').fill(pr); await w(); last=[await ph('Tendance de la température'),await ph('Tendance de la pression')]; await g.get_by_role('link',name='Terminé').click()
    ck('tendances',last==['↗','↓'],last); ck('fil','-8 °C ↗' in (await g.locator('.fil').text_content()).replace('\u00a0',' '))
    await g.locator('.barre').get_by_text('Météo').click(); await g.get_by_role('link',name='Fiche des symboles').click(); await w(); await g.screenshot(path=SH+'fiche.png',full_page=True); ck('fiche',await g.locator('.fiche svg').count()==52,await g.locator('.fiche svg').count()); await g.get_by_role('link',name='Retour').click(); await w(); ck('retour au relevé',await g.get_by_role('heading',name='Relevé météo').count()==1); await g.get_by_role('link',name='Terminé').click()
    # neige
    await g.locator('.barre').get_by_text('Neige').click(); await B('Whoumf').click(); await V('Neige fraîche (cm)').fill('25'); await V('Inclinaison (°)').fill('32'); await B('SE').click(); await g.screenshot(path=SH+'neige.png'); await g.get_by_role('link',name='Terminé').click()
    await g.locator('details[id$=-neige]').evaluate('e=>e.open=true'); await B('Test du manteau').click(); await g.get_by_role('button',name='CT test de compression').click(); await V('Résultat').fill('CTM 15, SP'); await V('Profondeur de la rupture (cm)').fill('35'); await g.get_by_role('link',name='Terminé').click(); await w()
    f=(await g.locator('.fil').text_content()).replace('\u00a0',' '); ck('neige dans le fil','signes : Whoumf' in f and 'Test : CT, CTM 15, SP, à 35 cm' in f,f)
    await T(13,5); await g.reload(); await w(300); ck('demi-tour passé',await g.get_by_text('Heure de demi-tour passée').count()==1); ck('débordement',await g.evaluate('document.documentElement.scrollWidth-innerWidth')<=0)
    async with g.expect_download() as d: await B('PDF de la journée').click()
    await (await d.value).save_as(SH+'ski.pdf'); t=subprocess.run(['pdftotext','-layout',SH+'ski.pdf','-'],capture_output=True,text=True).stdout
    ck('pdf',all(x in t for x in ['Ski et neige','3 Considérable','Plaque à vent, Corniche','CTM 15','13 h 00','2 h 10','16,8']),t[-1500:])
    async with g.expect_download() as d: await B('Sauvegarder').click()
    await (await d.value).save_as(SH+'s.json'); await g.goto(U+'#/reglages'); await g.locator('input[type=file]').set_input_files(SH+'s.json'); await w(); ck('réimport','Import réussi : 0' in await g.locator('.toast').inner_text(),await g.locator('.toast').inner_text())
    ck('erreurs',not er,er); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS',bad)
sys.exit(bool(bad))
