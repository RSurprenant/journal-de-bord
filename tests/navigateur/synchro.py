# Lancer depuis n'importe où : python3 tests/navigateur/synchro.py (demande playwright). Simule le serveur Firestore ; le vrai module Firebase est utilisé.
import _volets
import asyncio,subprocess,os,sys,json,time,datetime as dt
from playwright.async_api import async_playwright as P
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); srv=subprocess.Popen(['python3','-m','http.server','8150','-d',R],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL); U='http://localhost:8150/'; bad=[]
def ck(n,c,x=''): print('ok ' if c else 'KO ',n,'' if c else x); (c or bad.append(n))
KEY='AIzaSyCkZ3XbBQRXSQWCGdlGqESer_8T067rhCU'; D={}; MODE={'m':'ok'}; N={'commit':0,'conflit':0}; T0=[time.time()]
def ts(): T0[0]=max(time.time(),T0[0]+.001); return dt.datetime.fromtimestamp(T0[0],dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%f000Z')
def docu(n): d=D[n]; return {'name':n,'fields':d['fields'],'createTime':d['u'],'updateTime':d['u']}
async def fs(route):
    q=route.request; H={'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'application/json'}
    if q.method=='OPTIONS': return await route.fulfill(status=200,headers=H)
    if MODE['m']=='panne': return await route.abort('connectionfailed')
    if MODE['m']=='muet': return
    err=lambda c,s:route.fulfill(status=c,headers=H,body=json.dumps({'error':{'code':c,'message':s,'status':s}}))
    if MODE['m']=='refus': return await err(403,'PERMISSION_DENIED')
    if 'Bearer jeton' not in (q.headers.get('authorization') or ''): return await err(403,'PERMISSION_DENIED')
    b=json.loads(q.post_data or '{}'); now=ts()
    if ':runQuery' in q.url:
        s=b['structuredQuery']; L=[(d['fields']['maj']['timestampValue'],n) for n,d in D.items()]; k=lambda v:v.rstrip('Z').ljust(29,'0')[:29] if '.' in v else (v.rstrip('Z')+'.').ljust(29,'0')
        w=s.get('where',{}); f=w.get('fieldFilter') or w.get('compositeFilter',{}).get('filters',[{}])[0].get('fieldFilter')
        assert f['op']=='GREATER_THAN_OR_EQUAL'; m=k(f['value']['timestampValue']); L=sorted((k(a),n) for a,n in L if k(a)>=m)
        if s.get('startAt'): v=s['startAt']['values']; c=(k(v[0]['timestampValue']),v[1]['referenceValue']); L=[x for x in L if x>c]
        lim=s.get('limit'); lim=lim['value'] if isinstance(lim,dict) else lim; L=L[:lim]
        return await route.fulfill(status=200,headers=H,body=json.dumps([{'document':docu(n),'readTime':now} for _,n in L] or [{'readTime':now}]))
    if ':batchGet' in q.url: return await route.fulfill(status=200,headers=H,body=json.dumps([({'found':docu(n)} if n in D else {'missing':n})|{'readTime':now} for n in b['documents']]))
    if ':commit' in q.url:
        for w in b['writes']:
            n=(w.get('update') or {}).get('name') or w.get('verify'); c=w.get('currentDocument') or {}; a=D.get(n)
            if ('exists' in c and c['exists']!=bool(a)) or ('updateTime' in c and (not a or a['u']!=c['updateTime'])): N['conflit']+=1; return await err(400,'FAILED_PRECONDITION')
        for w in b['writes']:
            if 'update' in w:
                f=dict(w['update'].get('fields',{}))
                for t in w.get('updateTransforms',[]): f[t['fieldPath']]={'timestampValue':now}
                D[w['update']['name']]={'fields':f,'u':now}; N['commit']+=1
        return await route.fulfill(status=200,headers=H,body=json.dumps({'writeResults':[{'updateTime':now} for _ in b['writes']],'commitTime':now}))
    print('requête inconnue',q.url); await route.abort()
async def ident(route):
    H={'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'application/json'}
    await route.fulfill(status=200,headers=H,body=json.dumps({'users':[{'localId':'moi','email':'moi@exemple.com','emailVerified':True,'providerUserInfo':[]}]}))
USER={'uid':'moi','email':'moi@exemple.com','emailVerified':True,'isAnonymous':False,'providerData':[],'stsTokenManager':{'refreshToken':'r','accessToken':'jeton','expirationTime':int(time.time()*1000)+36e5*20},'createdAt':'1','lastLoginAt':'1','apiKey':KEY,'appName':'[DEFAULT]'}
CONN=f"localStorage.setItem('firebase:authUser:{KEY}:[DEFAULT]',{json.dumps(json.dumps(USER))});localStorage.setItem('sync_actif','1')"
async def m():
  async with P() as p:
    await asyncio.sleep(.5); b=await p.chromium.launch(); er=[]
    async def appareil(large):
      cx=await b.new_context(viewport={'width':1300 if large else 390,'height':844},service_workers='block'); await cx.route('https://firestore.googleapis.com/**',fs); await cx.route('https://identitytoolkit.googleapis.com/**',ident); await cx.route('https://securetoken.googleapis.com/**',ident)
      g=await cx.new_page(); g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda c:er.append(c.text) if 'Content Security' in c.text else None); g.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await g.goto(U); await g.wait_for_timeout(500); return cx,g
    async def sync(g):
      h=await g.evaluate('location.hash'); await g.evaluate("location.hash='#/reglages'"); await g.get_by_role('button',name='Synchroniser maintenant').click(); await g.wait_for_timeout(700); await g.evaluate(f"location.hash='{h or '#/'}'"); await g.wait_for_timeout(200)
    L=lambda g,l:g.get_by_label(l,exact=True).first
    c1,tel=await appareil(False)
    # sans compte : tout marche, bouton prêt
    await tel.evaluate("location.hash='#/reglages'"); await tel.wait_for_timeout(900); ck('bouton de connexion prêt',await tel.get_by_role('button',name='Se connecter avec Google').is_enabled())
    await tel.evaluate("location.hash='#/'"); await tel.get_by_role('button',name='Nouvelle sortie').click(); await L(tel,'Nom de la sortie').fill('Mont Albert'); await L(tel,'Début').fill("aujourd'hui"); await tel.get_by_role('button',name='Créer la journée').click(); await tel.wait_for_timeout(200); J=await tel.evaluate('location.hash')
    await tel.locator('.barre').get_by_text('Note',exact=True).click(); await tel.keyboard.type('Écrit avant la connexion'); await tel.get_by_role('link',name='Terminé').click()
    await tel.evaluate(CONN); await tel.reload(); await tel.wait_for_timeout(4000); ck('envoi automatique après connexion',len(D)==3,len(D))
    c2,ordi=await appareil(True); await ordi.evaluate(CONN); await ordi.reload(); await ordi.wait_for_timeout(3500); await ordi.evaluate("location.hash='#/'"); await ordi.wait_for_timeout(200); ck('ordinateur : sortie reçue',await ordi.locator('.liste').get_by_role('link',name='Mont Albert').count()==1); ck('état affiché',await ordi.get_by_text('Synchronisé aujourd').count()==1)
    await ordi.evaluate(f"location.hash='{J}'"); await ordi.wait_for_timeout(200); ck('note reçue',await ordi.locator('.fil').get_by_text('Écrit avant la connexion').count()==1)
    # hors ligne sur le téléphone, planification sur l'ordinateur : champs différents, puis même champ
    await c1.set_offline(True); await tel.evaluate(f"location.hash='{J}'"); await tel.wait_for_timeout(150)
    for g in (tel,ordi): await g.locator('details.sec').evaluate_all('l=>l.forEach(e=>e.open=true)')
    await L(tel,'Azimut de secours').fill('270 du téléphone'); await L(tel,'Références des cartes').fill('Carte A'); await tel.wait_for_timeout(1200); await L(ordi,'Risques et obstacles anticipés').fill('Vent au sommet'); await L(ordi,'Azimut de secours').fill('90 de l’ordi'); await sync(ordi)
    ck('téléphone hors ligne : toujours là',await L(tel,'Azimut de secours').input_value()=='270 du téléphone'); await tel.evaluate("location.hash='#/'"); await tel.wait_for_timeout(200); ck('dit qu’il reste à envoyer','à envoyer' in await tel.locator('main').inner_text(),await tel.locator('main').inner_text())
    await c1.set_offline(False); await tel.wait_for_timeout(1500); await sync(tel); await sync(ordi); await sync(tel)
    for n,g in (('tél',tel),('ordi',ordi)):
      await g.evaluate(f"location.hash='{J}'"); await g.wait_for_timeout(200); v=[await L(g,x).input_value() for x in ('Azimut de secours','Références des cartes','Risques et obstacles anticipés')]; ck(f'{n} : fusion champ par champ',v==['90 de l’ordi','Carte A','Vent au sommet'],v)
    await tel.evaluate("location.hash='#/reglages'"); await tel.wait_for_timeout(200); t=await tel.locator('main').inner_text(); ck('conflit : l’autre version gardée','270 du téléphone' in t and t.count('Versions gardées')==1,t[-300:])
    # mise à jour simple : pas de fausse version gardée
    await L(ordi,'Références des cartes').fill('Carte B'); await sync(ordi); await sync(tel); t=await tel.locator('main').inner_text(); ck('pas de faux conflit','Carte A' not in t,t[-300:])
    # rien à faire = rien d'écrit
    await tel.wait_for_timeout(5500); n=N['commit']; await sync(tel); await sync(ordi); await sync(tel); ck('au repos, aucune écriture',N['commit']==n,N['commit']-n)
    # suppression et restauration
    await tel.evaluate("location.hash='#/'"); await tel.locator('.liste').get_by_role('link',name='Mont Albert').click(); await tel.get_by_role('button',name='Supprimer la sortie').click(); await sync(tel); await sync(ordi); await ordi.evaluate("location.hash='#/'"); await ordi.wait_for_timeout(200); ck('suppression transmise',await ordi.locator('.liste').count()==0)
    await ordi.evaluate("location.hash='#/reglages'"); await ordi.get_by_role('button',name='Restaurer').click(); await sync(ordi); await sync(tel); await tel.evaluate("location.hash='#/'"); await tel.wait_for_timeout(200); ck('restauration transmise',await tel.locator('.liste').get_by_role('link',name='Mont Albert').count()==1)
    # envoi automatique en écrivant, sans déranger la saisie
    await tel.evaluate(f"location.hash='{J}'"); await tel.locator('.barre').get_by_text('Note',exact=True).click(); await tel.keyboard.type('Je tape'); await tel.wait_for_timeout(6500); await tel.keyboard.type(' encore'); ck('saisie pas interrompue',await tel.locator('textarea').input_value()=='Je tape encore'); ck('envoyée toute seule',any('Je tape' in d['fields']['json']['stringValue'] for d in D.values()))
    # pannes
    for mode,txt in (('refus','refuse ce compte'),('panne','')):
      MODE['m']=mode; await sync(tel); await tel.evaluate("location.hash='#/reglages'"); await tel.wait_for_timeout(300); t=await tel.locator('main').inner_text(); ck(f'{mode} : expliqué',(txt or 'reprendra') in t or 'réessaiera' in t,t[:500])
    MODE['m']='muet'; await tel.reload(); await tel.wait_for_timeout(2500); await tel.evaluate(f"location.hash='{J}'"); await tel.wait_for_timeout(200); ck('Firebase muet : l’app marche',await tel.locator('.fil').get_by_text('Je tape encore').count()==1); MODE['m']='ok'
    # beaucoup de fiches : pagination
    await ordi.evaluate("(async()=>{const S=await import('/js/store.js');for(let i=0;i<450;i++)S.enregistrer(S.creer('note','JJ',{texte:'n'+i}))})()"); await ordi.wait_for_timeout(300); await sync(ordi); await ordi.wait_for_timeout(9000); ck('450 fiches envoyées',len(D)>=454,len(D)); await tel.reload(); await tel.wait_for_timeout(6000); n=await tel.evaluate("import('/js/store.js').then(S=>[...S.recs.values()].filter(r=>r.parent==='JJ').length)"); ck('450 fiches reçues',n==450,n)
    # déconnexion
    await tel.evaluate("location.hash='#/reglages'"); await tel.wait_for_timeout(300); await tel.get_by_role('button',name='Se déconnecter').click(); await tel.wait_for_timeout(500); await tel.evaluate("location.hash='#/'"); await tel.wait_for_timeout(200); ck('déconnecté : sorties toujours là',await tel.locator('.liste').get_by_role('link',name='Mont Albert').count()==1)
    ck('erreurs',not er,er[:3]); print('écritures',N); await b.close()
try: asyncio.run(m())
finally: srv.kill(); print('ÉCHECS',bad)
sys.exit(bool(bad))
