# Lancer depuis n'importe où : python3 tests/navigateur/pdf.py (demande playwright et poppler-utils)
import _volets
import os,tempfile; R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); SH=tempfile.mkdtemp()+'/'
import asyncio,subprocess,json,time
from playwright.async_api import async_playwright as P
srv=subprocess.Popen(['python3','-m','http.server','8126','-d',R],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8126/'; bad=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
def F(id,t,p,**f): return dict(id=id,type=t,parent=p,f=f,t={k:1 for k in f},h=[])
def jour1(j,long=False):
  L=' '.join(['Le sentier était boueux et la neige au sommet a ralenti la progression du groupe.']*(140 if long else 2))
  r=[F(j,'jour','S',ordre='0' if j=='J1' else '1',cartes='1:50 000, 22N/08',declinaison='19° Ouest',geodesie='NAD27',guides='S/O',azimutSecours='270°, route 389',planif='Risques de sentiers boueux et de neige en altitude.\nAprès le sommet, le sentier n’est plus en forêt.',retro=L,dep_nom='Refuge Bivouac',dep_coord='19U 554 800 E, 5 702 200 N',dep_alt='415',dep_eau='Rivière',dep_site='Refuge, toilette sèche, foyer',dep_zone='3',dep_terrain='Site de camping, arbres morts',lever='7 h 15',depart='9 h 30',dinerDebut='11 h 45',dinerFin='12 h 30',din_nom='Lac Castor',din_eau='Lac',din_alt='700',din_zone='4',arr_alt='900',arr_site='Abri « lean-to »',arr_eau='Lac Quintin',arr_zone='4',distance='10,2',bulletin='AM 5°/2° 40 % PDP\n12 km/h SO\nPM 12°/6° 60 % PDP',interpretation='Fortes probabilités de précipitations continues',sentiers='Sentier Provencher',etatSentier='Boueux, enneigé en haut',commentaires='Possibilité d’un grand groupe au refuge')]
  for i,x in enumerate([('Lac Castor','574 032','E, N-E','4500','315','0','2H15','Sentier en forêt, montée facile à modérée','11 h 45'),('Cairn Sud Mt. Prov.','583 044','E, N','1700','275','0','1H15','Ascension engagée','14 h 00'),('Lac Quintin','606 043','N-E / E','3500','70','170','1H30','Au-dessus de la limite des arbres','15 h 45')]*(8 if long else 1)):
    r.append(F(f'{j}s{i}','segment',j,ordre=str(i+1),**dict(zip(['nom','coord','azimut','distance','dplus','dmoins','estime','terrain','arrivee'],x))))
  M=[('7 h 00','5','↗','2/8','Cirrus','','10','SO','998','→'),('12 h 15','11-12, ça monte','↑','4/8','Stratocumulus, Cumulus, Cirrus','','15','S','996','↘'),('16 h 40','9','↘','7/8','Nimbostratus','Pluie légère continue','20','SE','994','↘'),('19 h 25','7','↘','8/8','Nimbostratus','Pluie modérée continue, Brouillard','10','S','993','↓'),('2 h 00','3','↓','Ciel caché','','Neige légère continue, Orage','5','NO','984','↓')]
  for i,x in enumerate(M): r.append(F(f'{j}m{i}','meteo',j,**{k:v for k,v in zip(['heure','temp','tempTend','ciel','nuages','precip','vent','ventDir','pression','pressionTend'],x) if v}))
  for i,(a,t) in enumerate([('15 h 50','Santé : début de douleur au genou gauche, J.'),('10 h 20','Faune et flore : lagopède près du lac 🐦 ≥ 2 individus, œufs → nid'),('','Qui est Paul Provencher ?')]+([('18 h 00','Mot'+'trèslong'*60),('18 h 10','\n'.join(f'ligne {n}' for n in range(90)))] if long else [])): r.append(F(f'{j}n{i}','note',j,texte=t,**({'heure':a} if a else {})))
  return r
S=F('S','sortie','',nom='Monts Groulx / Uapishka : traversée',lieu='Monts Groulx',activite='Randonnée',responsable='M. P.',debut='3 octobre 2026',fin='4 octobre 2026')
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); cx=await b.new_context(viewport={'width':390,'height':844},timezone_id='America/Toronto',locale='fr-CA'); g=await cx.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda c:er.append(c.text) if c.type=='error' else None)
    json.dump(dict(format='journal-de-bord',version=1,fiches=[S]+jour1('J1')+jour1('J2',True)+[F('V','sortie','',nom='Vide'),F('VJ','jour','V',ordre='0')]),open('/tmp/x.json','w'))
    await g.goto(U+'#/reglages'); await g.wait_for_timeout(1500); await g.reload(); await g.wait_for_timeout(500); await g.locator('input[type=file]').set_input_files('/tmp/x.json'); await g.wait_for_timeout(400)
    srv.kill(); srv.wait(); await cx.set_offline(True); await g.reload(); await g.wait_for_timeout(400)
    async def fait(h,bouton,sante,out):
      await g.goto(U+h); await g.wait_for_timeout(300); t=time.time()
      async with g.expect_download(timeout=30000) as d:
        await g.get_by_role('button',name=bouton).click()
        if sante: await g.get_by_role('button',name=sante).click()
      d=await d.value; await d.save_as(out); print(d.suggested_filename,round(time.time()-t,1),'s'); return d.suggested_filename
    n=await fait('#/jour/J1','PDF de la journée','Créer avec toutes','/tmp/p1.pdf'); ck('nom de fichier propre',not set('/:')&set(n))
    await fait('#/jour/J1','PDF de la journée','Créer sans','/tmp/p2.pdf'); await fait('#/sortie/S','PDF de la sortie','Créer avec toutes','/tmp/p3.pdf'); await fait('#/jour/VJ','PDF de la journée',None,'/tmp/p4.pdf')
    ck('erreurs',not er,er); await b.close()
  T=lambda f:subprocess.run(['pdftotext','-layout',f,'-'],capture_output=True,text=True).stdout
  a,b2,c,d=[T(f'/tmp/p{i}.pdf') for i in (1,2,3,4)]
  ck('contenu',all(x in a for x in ['samedi 3 octobre 2026','1,85','1,63','5 h 30','Refuge Bivouac','début de douleur','270°','16 h 40','œufs']),a[:300]); ck('santé retirée','douleur' not in b2 and '1 note de santé' in b2)
  ck('long texte complet',c.count('ralenti')>=140 and all(f'ligne {n}' in c for n in range(90)),c.count('ralenti')); ck('24 segments',c.count('Lac Quintin')>=9); 
  for i in (1,3,4): print(i,subprocess.run(f"pdfinfo /tmp/p{i}.pdf | grep -E 'Pages|size'; rm -f /tmp/r{i}-*; pdftoppm -r 80 -png /tmp/p{i}.pdf /tmp/r{i}",shell=True,capture_output=True,text=True).stdout.replace('\n',' '))
asyncio.run(m()); srv.kill(); print('ÉCHECS',bad)
