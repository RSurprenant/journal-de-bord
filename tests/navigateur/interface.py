"""Revue de l'interface (1.8.0) : tailles d'écran, texte agrandi, sections selon ce qui est noté, fiches courtes."""
import asyncio,json,subprocess,os,datetime as dt
from playwright.async_api import async_playwright as P
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); srv=subprocess.Popen(['python3','-m','http.server','8171','-d',R],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); U='http://localhost:8171/'
bad=[]; errs=[]
def ck(n,o,x=''):
  print('ok ' if o else 'NON',n,'' if o else x); o or bad.append(n)
def F(id,t,p,**f): return dict(id=id,type=t,parent=p,f=f,t={k:1 for k in f},h=[])
def fiches(act='Ski de randonnée'):
  l=[F('A','sortie','',nom='Mont Albert',lieu='Mont Albert',activite=act,debut='26 12 2026',fin='28 12 2026')]+[F(f'A{i}','jour','A',ordre=str(i)) for i in range(3)]
  l+=[F(f's{i}','segment','A1',ordre=str(i+1),nom=n,distance='2000',dplus='300') for i,n in enumerate(['Refuge','Plateau'])]
  return l+[F('m','meteo','A1',heure='6 h 15',temp='-9',precip='Neige légère',pression='1010'),F('g','neige','A1',heure='6 h 20',pente='31')]
async def main():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch()
    async def ouvrir(w,h,act='Ski de randonnée',heure=(7,0),hash='#/jour/A1',charge=True):
      cx=await b.new_context(viewport={'width':w,'height':h},timezone_id='America/Toronto',locale='fr-CA',has_touch=w<900); g=await cx.new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
      await g.clock.set_system_time(dt.datetime(2026,12,27,heure[0]+5,heure[1],tzinfo=dt.timezone.utc)); await g.goto(U+'#/reglages'); await g.wait_for_timeout(400)
      if charge: await g.locator('input[type=file]').set_input_files(files=[dict(name='s.json',mimeType='application/json',buffer=json.dumps(dict(format='journal-de-bord',version=3,fiches=fiches(act))).encode())]); await g.wait_for_timeout(200); await g.evaluate("document.querySelector('.toast')?.remove()")
      await g.evaluate(f"location.hash='{hash}'"); await g.wait_for_timeout(250); return g
    ouvertes=lambda g:g.locator('details.sec[open]').evaluate_all("l=>l.map(e=>e.id.split('-')[1])")
    # texte agrandi à 200 % : largeur logique divisée par deux
    for act in ('Ski de randonnée','Canot','Randonnée','Ski et canot'):
      for w in (195,360,390):
        g=await ouvrir(w,640,act); r=await g.evaluate("""()=>({d:document.documentElement.scrollWidth-innerWidth,b:[...document.querySelectorAll('.barre .btn')].filter(x=>[...x.childNodes].some(n=>{const r=document.createRange();r.selectNodeContents(n);return n.nodeName!=='SMALL'&&r.getBoundingClientRect().width>x.clientWidth})).map(x=>x.innerText)})""")
        ck(f'{act} {w}px : rien ne déborde',r['d']<=0 and not r['b'],r); await g.context.close()
    for page in ('#/meteo/m','#/neige/g','#/sortie/A','#/','#/reglages'):
      g=await ouvrir(195,422,hash=page); ck(f'200 % {page}',await g.evaluate('document.documentElement.scrollWidth-innerWidth')<=0,await g.evaluate("[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>e.tagName+'.'+e.className+':'+e.innerText?.slice(0,30)).slice(0,12)")); await g.context.close()
    # ordinateur : la barre ne touche pas le formulaire
    for w in (1000,1200,1440,1920):
      g=await ouvrir(w,900); r=await g.evaluate("()=>[document.querySelector('.barre').getBoundingClientRect().right,document.querySelector('.droite').getBoundingClientRect().left]"); ck(f'ordi {w} : barre à gauche',r[0]<=r[1],r); await g.context.close()
    # couché : prochain point visible, page plus haute que le clavier ouvert
    g=await ouvrir(844,390,heure=(10,0)); r=await g.evaluate("()=>{const q=s=>document.querySelector(s).getBoundingClientRect();return [q('.prochain h2').bottom,q('.prochain').right,q('.barre').left]}"); ck('couché : prochain point visible',r[0]<390 and r[1]<=r[2],r); await g.context.close()
    # sections selon ce qui est noté
    g=await ouvrir(390,844); ck('avant le départ',await ouvertes(g)==['matin','neige'],await ouvertes(g))
    await g.locator('.barre .fort').click(); await g.locator('.barre').get_by_text('Note',exact=True).click(); await g.get_by_role('link',name='Terminé').click(); await g.wait_for_timeout(200); ck('parti : tout replié',await ouvertes(g)==[],await ouvertes(g))
    await g.locator('details[id$=-prev] > summary').click(); await g.wait_for_timeout(100); await g.reload(); await g.wait_for_timeout(400); ck('section ouverte à la main retenue',await ouvertes(g)==['prev'],await ouvertes(g))
    for _ in range(2): await g.locator('.barre .fort').click(); await g.wait_for_timeout(100)
    await g.reload(); await g.wait_for_timeout(400); ck('arrivé : camp ouvert',await ouvertes(g)==['prev','camp'],await ouvertes(g))
    await g.clock.set_system_time(dt.datetime(2026,12,27,17,0,tzinfo=dt.timezone.utc)); await g.reload(); await g.wait_for_timeout(300); ck('rentré à midi : dîner replié','diner' not in await ouvertes(g))
    # segments
    await g.locator('details[id$=-iti] > summary').click(); s=g.locator('.seg').first; t=(await s.locator('summary').first.inner_text()).replace('\u00a0',' '); ck('résumé du segment',t.startswith('1. Refuge') and '2000 m, +300 m' in t and 'arrivé à 7 h 00' in t,t); ck('replié',not await s.get_by_label('Jusqu’à',exact=True).is_visible())
    await s.locator('summary').first.click(); await s.get_by_label('Jusqu’à',exact=True).fill('Refuge du lac'); await g.wait_for_timeout(80); ck('résumé à jour','1. Refuge du lac' in await s.locator('summary').first.inner_text())
    await g.get_by_role('button',name='Ajouter un segment').click(); ck('ajout : seul le nouveau est ouvert',await g.locator('.seg').evaluate_all('l=>l.map(e=>e.open)')==[False,False,True])
    await g.locator('.fil').get_by_text('Refuge du lac').click(); await g.wait_for_timeout(100); ck('le déroulement ouvre le segment',await s.get_by_label('Jusqu’à',exact=True).is_visible())
    ck('degré collé',await g.locator('.fil').get_by_text('pente 31°').count()==1); await g.context.close()
    # météo courte, Terminé visible, contenu replié annoncé
    g=await ouvrir(390,844,hash='#/meteo/m'); bx=await g.get_by_role('link',name='Terminé').bounding_box(); ck('Terminé visible',bx['y']+bx['height']<=844,bx); ck('contenu replié annoncé','Neige légère' in await g.locator('.suite > summary').inner_text()); ck('champs du haut',await g.locator('main label').evaluate_all("l=>l.filter(e=>e.checkVisibility()).map(e=>e.childNodes[0].textContent)")==['Heure','Température (°C)','Nébulosité','Force du vent (km/h)','Le vent vient de','Pression (hPa)'])
    await g.evaluate('scrollTo(0,1e5)'); r=await g.evaluate("()=>[document.querySelector('.suite').getBoundingClientRect().bottom,document.querySelector('.pied').getBoundingClientRect().top]"); ck('rien caché sous Terminé',r[0]<=r[1],r)
    await g.get_by_role('link',name='Terminé').click(); await g.wait_for_timeout(200); await g.evaluate('scrollTo(0,1e5)'); r=await g.evaluate("()=>[document.querySelector('.droite').getBoundingClientRect().bottom,document.querySelector('.barre').getBoundingClientRect().top]"); ck('rien caché sous la barre',r[0]<=r[1],r)
    ck('flèches',await g.get_by_role('link',name='Jour précédent').count()==1 and await g.get_by_role('link',name='Jour suivant').count()==1)
    # sortie et accueil
    await g.goto(U+'#/sortie/A'); await g.wait_for_timeout(150); r=await g.evaluate("()=>[document.querySelector('.liste').getBoundingClientRect().top,document.querySelector('details.sec').getBoundingClientRect().top]"); ck('jours avant les renseignements',r[0]<r[1]); await g.get_by_text('Renseignements de la sortie').click(); ck('renseignements modifiables',await g.get_by_label('Nom de la sortie').is_visible())
    await g.goto(U+'#/'); await g.wait_for_timeout(150); ck('accueil : journée en cours',await g.locator('main .btn.fort').all_inner_texts()==['Ouvrir la journée en cours\nMont Albert'],await g.locator('main .btn.fort').all_inner_texts()); await g.context.close()
    g=await ouvrir(390,844,hash='#/',charge=False); ck('vide : pas de sauvegarde',await g.get_by_role('button',name='Sauvegarder').count()==0 and await g.locator('main .btn.fort').inner_text()=='Nouvelle sortie')
    await b.close(); print('ERREURS',errs,'ÉCHECS',bad)
try: asyncio.run(main())
finally: srv.kill()
raise SystemExit(bool(bad or errs))
