# Lancer depuis n'importe où : python3 tests/navigateur/eau.py (demande playwright et poppler-utils). Le service des marées est simulé, avec son vrai format.
import asyncio,subprocess,os,sys,json,tempfile,datetime as dt,urllib.parse as up
from playwright.async_api import async_playwright as P
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); SH=(sys.argv[1] if len(sys.argv)>1 else tempfile.mkdtemp())+'/'; srv=subprocess.Popen(['python3','-m','http.server','8152','-d',R],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8152/'; bad=[]; MODE={'m':'ok'}; REQ=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
async def shc(route):
    u=up.urlparse(route.request.url); q=up.parse_qs(u.query); H={'access-control-allow-origin':'*','content-type':'application/json'}; REQ.append(route.request.url)
    if MODE['m']=='panne': return await route.fulfill(status=503,headers=H,body='[]')
    if u.path.endswith('/stations'): return await route.fulfill(headers=H,body=json.dumps([{'id':'g','code':'02320','officialName':'Gaspé','latitude':48.827,'longitude':-64.475},{'id':'r','code':'02330','officialName':'Rivière-au-Renard','latitude':48.997,'longitude':-64.38},{'id':'v','code':'7735','officialName':'Vancouver','latitude':49.29,'longitude':-123.1}]))
    f=lambda k:dt.datetime.fromisoformat(q[k][0].replace('Z','+00:00')); a,b=f('from'),f('to'); assert (b-a).days<=6; t=dt.datetime(2027,7,10,5,19,tzinfo=dt.timezone.utc); L=[]
    for i in range(-20,60):
        e=t+dt.timedelta(minutes=372*i)
        if a<=e<=b: L.append({'eventDate':e.strftime('%Y-%m-%dT%H:%M:%SZ'),'qcFlagCode':'1','reviewed':False,'timeSeriesId':'x','value':1.568 if i%2 else .504})
    await route.fulfill(headers=H,body=json.dumps(L))
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); cx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,timezone_id='America/Toronto',locale='fr-CA'); await cx.route('https://api-iwls.dfo-mpo.gc.ca/**',shc); g=await cx.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda c:er.append(c.text) if 'Content Security' in c.text else None)
    T=lambda d,h,mi:g.clock.set_system_time(dt.datetime(2027,7,d,h+4,mi,tzinfo=dt.timezone.utc)); w=lambda t=150:g.wait_for_timeout(t); V=lambda l,n=0:g.get_by_label(l,exact=True).nth(n); B=lambda n,i=0:g.get_by_role('button',name=n,exact=True).nth(i); D=g.locator('dialog')
    async def sortie(nom,lieu,act,deb,fin):
      await g.goto(U+'#/'); await w(); await B('Nouvelle sortie').click()
      for l,v in [('Nom de la sortie',nom),('Lieu',lieu),('Activité',act),('Début',deb),('Fin',fin)]: await V(l).fill(v)
      await g.get_by_role('button',name='Créer l').click(); await w()
    await T(10,6,0); await g.goto(U); await w(1200)
    # ---- mer
    await sortie('Forillon','Forillon','Kayak de mer','10 07 2027','12 07 2027'); await g.get_by_role('link',name='Jour 1').click(); await w(); await g.locator('details.sec').evaluate_all('l=>l.forEach(e=>e.open=true)')
    ck('boutons mer',(await g.locator('.barre .btn').all_inner_texts())[:3]==['Note','Météo','Mer']); ck('lune',await V('Phase de la lune').get_attribute('placeholder')=='Premier quartier, 49 % éclairée',await V('Phase de la lune').get_attribute('placeholder')); ck('pas de randonnée en mer',await g.locator('details[id$=-rando]').count()==0); ck('ajouts après le bilan',await g.evaluate("!!(document.querySelector('details[id$=-bilan]').compareDocumentPosition([...document.querySelectorAll('.droite p')].find(e=>e.textContent==='Ajouter une section'))&4)")); ck('pas de section ski en mer',await g.locator('details[id$=-neige]').count()==0); ck('pas de section rivière',await g.locator('details[id$=-riviere]').count()==0)
    await V('Vent maximum du groupe (km/h)').fill('28'); await V('Vagues maximum du groupe (m)').fill('0,5'); await w(); ck('limites en haut',await g.get_by_text('Limites du groupe : vent 28 km/h, vagues 0,5 m').count()==1)
    await B('Télécharger les marées').click(); await w(); ck('licence d’abord, aucune requête',not REQ and 'licence' in await D.inner_text()); await B('J’ai lu et j’accepte').click(); await w(); ck('nom exigé',not REQ); await D.get_by_label('Ton nom',exact=True).fill('Raoul'); await B('J’ai lu et j’accepte').click(); await w(300)
    t=await D.inner_text(); ck('stations proches d’abord',t.index('Gaspé')<t.index('Vancouver') and 'Rivière-au-Renard' in t,t); await g.screenshot(path=SH+'stations.png'); await D.get_by_role('button',name='Rivière-au-Renard').click(); await w(400)
    t=await g.locator('.marees').inner_text(); ck('marées du jour',all(x in t for x in ['1 h 19','7 h 31','Basse mer','Pleine mer','0,5 m','1,6 m','Ne pas utiliser pour la navigation','préliminaires','La mer monte jusqu’à 7 h 31','Préparé par Raoul']),t); await g.evaluate('scrollTo(0,0)'); await g.locator('.toast button').last.click(); await g.screenshot(path=SH+'mer.png')
    await T(10,10,0); await g.locator('.barre').get_by_text('Mer',exact=True).click(); await g.locator('summary',has_text='Échelle de l’état').click(); await g.get_by_role('button',name='Belle 0,1').click(); await V('Hauteur des vagues (m)').fill('0,3-0,4'); await V('Force du courant (nœuds)').fill('1'); await B('SE').click(); await g.get_by_role('link',name='Terminé').click(); await w()
    f=(await g.locator('.fil').inner_text()).replace('\u00a0',' '); ck('fil mer','mer Belle, vagues 0,3-0,4, courant 1 nd vers SE' in f,f)
    # hors ligne, autre jour
    await cx.set_offline(True); await g.get_by_role('link',name='Jour suivant').click(); await w(); t=await g.locator('.marees').inner_text(); ck('jour 2 hors ligne','Basse mer' in t and 'jusqu' not in t,t); ck('limites reprises','vent 28' in await g.locator('.gauche').inner_text()); await cx.set_offline(False)
    await g.locator('details[id$=-mer]').evaluate('e=>e.open=true'); MODE['m']='panne'; await g.evaluate("import('/js/eau.js')"); await B('Télécharger de nouveau les marées').click(); await w(300); await D.get_by_role('button',name='Gaspé').click(); await w(300); t=await D.inner_text(); ck('panne expliquée','503' in t and 'Tables officielles' in t,t); await B('Annuler').click(); await w(); ck('anciennes marées gardées',await g.locator('.marees').count()==1); MODE['m']='ok'
    await g.get_by_role('link',name='Jour précédent').click(); await w()
    async with g.expect_download() as d: await B('PDF de la journée').click()
    await (await d.value).save_as(SH+'mer.pdf'); t=subprocess.run(['pdftotext','-layout',SH+'mer.pdf','-'],capture_output=True,text=True).stdout; ck('pdf mer',all(x in t for x in ['Phase de la lune','Premier quartier','mer Belle','28 km/h']),t[-1200:]); ck('pas de tableau de randonnée vide','sentiers' not in t); ck('marées téléchargées pas imprimées','7 h 31' not in t and '_marees' not in t and 'eventDate' not in t)
    # ---- rivière
    await sortie('York','Rivière York, Gaspé','Canot','10 07 2027','10 07 2027'); await w(); ck('boutons rivière',(await g.locator('.barre .btn').all_inner_texts())[:4]==['Note','Météo','Rapide','Portage']); await g.screenshot(path=SH+'york.png'); ck('texte des boutons entier',await g.locator('.barre .btn').evaluate_all('l=>l.every(e=>e.scrollWidth<=e.clientWidth+1)')); ck('pas de section mer',await g.locator('details[id$=-mer]').count()==0)
    await g.locator('details.sec').evaluate_all('l=>l.forEach(e=>e.open=true)'); await g.locator('summary',has_text='Réglages du temps').click(); await g.get_by_role('button',name='3,5 canot').click(); await g.get_by_role('button',name='2,5 bon sentier').click()
    for i,(n,dd,x) in enumerate([('Pont','7 km',{'Courant (km/h)':'+3,5'}),('Fosse','1000',{'Type de segment':'Portage','Portage : nombre de trajets':'3'})]):
      await B('Ajouter un segment').click(); q=g.locator('.seg').nth(i); await q.get_by_label('Jusqu’à',exact=True).fill(n); await q.get_by_label('Distance (m)',exact=True).fill(dd)
      for k,v in x.items(): await q.get_by_role('textbox',name=k,exact=True).fill(v)
    await w(); e=[await g.locator('.seg').nth(i).get_by_label('Temps estimé',exact=True).get_attribute('placeholder') for i in (0,1)]; ck('temps eau et portage',e==['1 h 00','1 h 10'],e)
    await V('Débit (m³/s)').fill('23'); await V('Station et heure du relevé').fill('Estimé au pont, 9 h'); await g.locator('.barre').get_by_text('Rapide').click(); await V('Nom ou repère').fill('Seuil 1'); await B('II').click(); await B('Reconnu').click(); await B('Descendu').click(); await g.get_by_role('link',name='Terminé').click(); await w()
    await g.locator('.barre').get_by_text('Portage').click(); await V('Longueur (m)').fill('400'); await B('Boueux').click(); await g.get_by_role('link',name='Terminé').click(); await w(); f=(await g.locator('.fil').inner_text()).replace('\u00a0',' '); ck('fil rivière','Seuil 1, classe II, Reconnu, Descendu' in f and 'Portage : 400 m, Boueux' in f,f)
    async with g.expect_download() as d: await B('PDF de la journée').click()
    await (await d.value).save_as(SH+'york.pdf'); t=subprocess.run(['pdftotext','-layout',SH+'york.pdf','-'],capture_output=True,text=True).stdout; ck('pdf rivière',all(x in t for x in ['Rivière et lac','Débit (m³/s)','23','classe II','1 h 10']),t[-1200:])
    # ---- lac, randonnée, ajout à la main
    await sortie('Lac','Lac York','Canot sur lac','10 07 2027','10 07 2027'); ck('lac : portage sans rapide',(await g.locator('.barre .btn').all_inner_texts())[:3]==['Note','Météo','Portage'],await g.locator('.barre .btn').all_inner_texts())
    await sortie('Rando','Forillon','Randonnée','10 07 2027','10 07 2027'); ck('rando inchangée',await g.locator('.barre .btn').count()==3 and await g.locator('details[id$=-mer]').count()==0); ck('pas de ski en rando',await g.locator('details[id$=-neige]').count()==0); await B('Ski et neige').click(); await w(); ck('ski ajouté à la main',await g.locator('details[id$=-neige]').count()==1 and 'Neige' in await g.locator('.barre').inner_text()); await B('Mer').click(); await w(); ck('section ajoutée',await g.locator('details[id$=-mer]').count()==1); ck('débordement',await g.evaluate('document.documentElement.scrollWidth-innerWidth')<=0)
    R=lambda:g.evaluate("['rando','neige','mer','riviere'].filter(k=>document.querySelector(`details[id$=-${k}]`)).join()")
    for act,att in [('Randonnée','rando'),('Ski de randonnée','neige'),('Randonnée en raquette','rando,neige'),('Canot','riviere'),('Ski de randonnée, randonnée','rando,neige'),('Kayak de mer','mer'),('Vélo','rando'),('','rando')]:
      await sortie('S '+act,'Forillon',act,'10 07 2027','10 07 2027'); v=await R(); ck(f'sections pour « {act} »',v==att,v)
    await sortie('Ajout','Forillon','Canot','10 07 2027','10 07 2027'); await B('Randonnée').click(); await w(); ck('randonnée ajoutée à la main',await R()=='rando,riviere',await R()); await V('Nom et numéro des sentiers').fill('GR A1'); await w()
    # retirer : vide sans question, pleine avec question, annuler, rajouter, PDF
    q=[]; oui=[False]; g.on('dialog',lambda d:(q.append(d.message),asyncio.ensure_future(d.accept() if oui[0] else d.dismiss())))
    ret=lambda k:g.locator(f'details[id$=-{k}]').get_by_role('button',name='Retirer cette section'); await g.locator('details.sec').evaluate_all('l=>l.forEach(e=>e.open=true)')
    await ret('riviere').click(); await w(); ck('section vide retirée sans question',await R()=='rando' and not q,await R()); ck('bouton du bas retiré aussi','Rapide' not in await g.locator('.barre').inner_text()); await g.locator('.toast').get_by_text('Annuler').click(); await w(); ck('retrait annulé',await R()=='rando,riviere')
    await V('Vent maximum du groupe (km/h)').fill('20'); await ret('riviere').click(); await w(); ck('limites du groupe : demande',len(q)==1 and await R()=='rando,riviere',q); q.clear(); await V('Vent maximum du groupe (km/h)').fill('')
    await ret('rando').click(); await w(); ck('pleine : demande, refus respecté',len(q)==1 and await R()=='rando,riviere'); oui[0]=True; await ret('rando').click(); await w(); ck('pleine : retirée',await R()=='riviere')
    async with g.expect_download() as d: await B('PDF de la journée').click()
    await (await d.value).save_as(SH+'r.pdf'); x=subprocess.run(['pdftotext','-layout',SH+'r.pdf','-'],capture_output=True,text=True).stdout; ck('absente du PDF','GR A1' not in x and 'Rivière et lac' in x)
    await g.reload(); await w(400); ck('reste retirée',await R()=='riviere'); await B('Randonnée').click(); await w(); ck('rajoutée, données revenues',await V('Nom et numéro des sentiers').input_value()=='GR A1')
    async with g.expect_download() as d: await B('Sauvegarder').click()
    await (await d.value).save_as(SH+'e.json'); await g.goto(U+'#/reglages'); await g.locator('input[type=file]').set_input_files(SH+'e.json'); await w(); ck('réimport','Import réussi : 0' in await g.locator('.toast').inner_text(),await g.locator('.toast').inner_text()); await g.goto(U+'#/symboles'); await w(); ck('fiche','Classes de rapides' in await g.locator('main').inner_text())
    ck('erreurs',not er,er[:3]); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS',bad)
sys.exit(bool(bad))
