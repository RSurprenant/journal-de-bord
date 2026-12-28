# Lancer depuis n'importe où : python3 tests/navigateur/import_trace.py (demande playwright)
import _volets
import asyncio,subprocess,os,sys,json
from playwright.async_api import async_playwright as P
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); srv=subprocess.Popen(['python3','-m','http.server','8151','-d',R],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8151/'; bad=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
L=[(48.9+i*.0004,-66.18+(i*.0003 if i<60 else .018-(i-60)*.0002),500+i*4 if i<80 else 820-(i-80)*2) for i in range(121)]
gpx=lambda alt=True,rep=True:'<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">'+('<wpt lat="%f" lon="%f"><name>Lac &amp; refuge</name></wpt><wpt lat="%f" lon="%f"><name>Col</name></wpt><wpt lat="47" lon="-66"><name>Loin</name></wpt>'%(L[50][0],L[50][1]+.0003,L[80][0],L[80][1]) if rep else '')+'<trk><name>Mont Albert</name><trkseg>'+''.join('<trkpt lat="%f" lon="%f">%s</trkpt>'%(a,b,f'<ele>{c}</ele>' if alt else '') for a,b,c in L)+'</trkseg></trk></gpx>'
cal=json.dumps({'type':'FeatureCollection','features':[{'type':'Feature','geometry':None,'properties':{'title':'Dossier','class':'Folder'}},{'type':'Feature','geometry':{'type':'Point','coordinates':[L[50][1],L[50][0],0,0]},'properties':{'title':'<img src=x onerror=alert(1)>','class':'Marker'}},{'type':'Feature','geometry':{'type':'LineString','coordinates':[[b,a,0,0] for a,b,c in L]},'properties':{'title':'Ligne A','class':'Shape'}},{'type':'Feature','geometry':{'type':'LineString','coordinates':[[b+.1,a,0,0] for a,b,c in L[:30]]},'properties':{'title':'Ligne B','class':'Shape'}}]})
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); cx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2); g=await cx.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('dialog',lambda d:er.append('alerte '+d.message)); await g.goto(U); await g.wait_for_timeout(900)
    await g.get_by_role('button',name='Nouvelle sortie').click(); await g.get_by_label('Début',exact=True).fill('16 01 2027'); await g.get_by_role('button',name='Créer la journée').click(); await g.wait_for_timeout(200)
    async def fichier(n,t): await g.locator('input[type=file]').set_input_files({'name':n,'mimeType':'application/octet-stream','buffer':t.encode()}); await g.wait_for_timeout(250)
    D=g.locator('dialog'); seg=lambda i,l:g.locator('.seg').nth(i).get_by_label(l,exact=True).input_value()
    await fichier('a.gpx',gpx()); t=await D.inner_text(); ck('aperçu',all(x in t for x in ['Lac & refuge','Col','3 segments','1 repère à plus de 100 m']),t); len(sys.argv)>1 and await g.screenshot(path=sys.argv[1]+'/trace.png')
    await D.get_by_role('button',name='Importer',exact=True).click(); await g.wait_for_timeout(200)
    ck('3 segments',await g.locator('.seg').count()==3); v=[await seg(0,x) for x in ('Jusqu’à','Distance (m)','Dénivelé + (m)','Dénivelé - (m)','Azimut magnétique','Coordonnées UTM')]; print('   ',v); ck('valeurs',v[0]=='Lac & refuge' and abs(int(v[2])-200)<=2 and v[3]=='0' and v[4]=='43°' and v[5].startswith('19U '),v)
    ck('départ',await g.get_by_label('Altitude de départ (m)',exact=True).input_value()=='500'); ck('totaux','+320 m' in await g.locator('.totaux').inner_text() and '-80 m' in await g.locator('.totaux').inner_text(),await g.locator('.totaux').inner_text())
    await g.locator('.toast').get_by_text('Annuler').click(); await g.wait_for_timeout(200); ck('annulé au complet',await g.locator('.seg').count()==0 and await g.get_by_label('Altitude de départ (m)',exact=True).input_value()=='')
    # une journée d'un long tracé : du lac au col, sens inverse
    await fichier('a.gpx',gpx()); await D.get_by_role('button',name='Inverser le sens').click(); await D.get_by_label('Début du tracé').uncheck(); await D.get_by_label('Fin du tracé').uncheck(); t=await D.inner_text(); ck('un seul segment','1 segment,' in t,t); await D.get_by_role('button',name='Importer',exact=True).click(); await g.wait_for_timeout(200)
    ck('du col au lac',await seg(0,'Jusqu’à')=='Lac & refuge' and abs(int(await seg(0,'Dénivelé - (m)'))-120)<=2 and await g.get_by_label('Point de départ',exact=True).input_value()=='Col',await seg(0,'Dénivelé - (m)'))
    # CalTopo : deux lignes, sans altitude, titre hostile ; ajouter puis remplacer
    await fichier('b.json',cal); t=await D.inner_text(); ck('CalTopo',all(x in t for x in ['Ligne A','Ligne B','ne contient pas l’altitude','Ajouter après']),t); await D.get_by_role('button',name='Importer',exact=True).click(); await g.wait_for_timeout(200); ck('ajoutés à la suite',await g.locator('.seg').count()==3); ck('dénivelé laissé vide',await seg(1,'Dénivelé + (m)')=='')
    await fichier('b.json',cal); await D.get_by_role('button',name='Ligne B').click(); await D.get_by_role('button',name='Remplacer').click(); await D.get_by_role('button',name='Importer',exact=True).click(); await g.wait_for_timeout(200); ck('remplacés',await g.locator('.seg').count()==1); await g.locator('.toast').get_by_text('Annuler').click(); await g.wait_for_timeout(200); ck('remplacement annulé',await g.locator('.seg').count()==3)
    for n,t,x in [('x.gpx','<gpx><trk>','abîmé'),('x.txt','bonjour','Format non reconnu'),('x.json','{"type":"FeatureCollection","features":[]}','Aucun tracé'),('x.json','{oups','abîmé')]: await fichier(n,t); ck('refus : '+x,x in await g.locator('.toast').inner_text(),await g.locator('.toast').inner_text())
    ck('débordement',await g.evaluate('document.documentElement.scrollWidth-innerWidth')<=0); ck('erreurs',not er,er); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS',bad)
sys.exit(bool(bad))
