// Filet de sécurité, indépendant du reste de l'app : si rien ne s'affiche, dire quoi faire au lieu d'un écran vide.
(function () {
  var erreur = '', debut = Date.now();
  // Étapes du démarrage, pour savoir où ça bloque sur un vrai téléphone.
  var etapes = self.etapes = []; self.etape = function (n) { etapes.push(n + ' ' + (Date.now() - debut) + ' ms'); };
  function detail() {
    var nav = (performance.getEntriesByType('navigation')[0] || {}).type, sw = navigator.serviceWorker;
    return [erreur || 'aucune erreur signalée', 'étapes : ' + (etapes.join(', ') || 'aucune'), 'ouverture : ' + nav, 'copie locale : ' + (sw ? (sw.controller ? 'active' : 'inactive') : 'non offerte'), navigator.userAgent].join(' | ');
  }
  // Journal des derniers démarrages (aucun contenu saisi) : ce que le téléphone affiche vraiment, à copier depuis les réglages.
  function etat() {
    var m = document.querySelector('main'), t = document.querySelector('main h1'), r = t && t.getBoundingClientRect(), e = r && document.elementFromPoint(r.left + 4, r.top + r.height / 2);
    return { blocs: m ? m.childElementCount : -1, titre: t ? t.textContent.slice(0, 12) : '', visible: !!(e && t.contains(e)), haut: r ? Math.round(r.top) : null, defil: Math.round(scrollY), page: document.documentElement.scrollHeight };
  }
  var fiche = { quand: new Date().toISOString().slice(0, 19), adresse: (location.search ? '?' : '') + location.hash.split('/').slice(0, 2).join('/'), etats: {} };
  function noter(cle) {
    try {
      var nav = performance.getEntriesByType('navigation')[0] || {}, sw = navigator.serviceWorker; if (cle) fiche.etats[cle] = etat();
      fiche.ouverture = nav.type; fiche.copie = !!(sw && sw.controller); fiche.installee = matchMedia('(display-mode: standalone)').matches; fiche.ecran = innerWidth + 'x' + innerHeight; fiche.erreur = erreur; fiche.etapes = etapes.slice(0, 8);
      var l = JSON.parse(localStorage.getItem('demarrages') || '[]').filter(function (x) { return x.quand !== fiche.quand; }); l.push(fiche); localStorage.setItem('demarrages', JSON.stringify(l.slice(-6)));
    } catch (e) {}
  }
  noter(); [500, 1500, 4000].forEach(function (t) { setTimeout(function () { noter(t + ' ms'); }, t); });
  self.diagnostic = function () { return caches.keys().then(function (v) { return JSON.stringify({ versions: v, appareil: navigator.userAgent, demarrages: JSON.parse(localStorage.getItem('demarrages') || '[]') }); }); };
  function vide() { var m = document.querySelector('main'); return m && !m.childElementCount; }
  // Une ouverture neuve marche là où un rechargement reste bloqué : on la tente une seule fois, sans rien effacer.
  setTimeout(function () {
    if (!vide() || /[?&]r=/.test(location.search)) return;
    try { localStorage.setItem('demarrage', new Date().toISOString().slice(0, 16) + ' | ' + detail()); } catch (e) {}
    location.replace(location.pathname + '?r=' + Date.now() + location.hash);
  }, 3000);
  addEventListener('error', function (e) { erreur = erreur || e.message || 'un fichier de l’app ne s’est pas chargé'; }, true);
  addEventListener('unhandledrejection', function (e) { erreur = erreur || String(e.reason && e.reason.message || e.reason); });
  function bouton(txt, f) { var b = document.createElement('button'); b.className = 'btn'; b.textContent = txt; b.onclick = f; return b; }
  function p(txt) { var e = document.createElement('p'); e.textContent = txt; return e; }
  function reparer() {
    // Jamais sans réseau : effacer la copie locale rendrait l'app inutilisable.
    fetch('sw.js?verif=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return navigator.serviceWorker ? navigator.serviceWorker.getRegistrations() : []; })
      .then(function (l) { return Promise.all(l.map(function (x) { return x.unregister(); })); }).then(function () { return caches.keys(); })
      .then(function (l) { return Promise.all(l.map(function (k) { return caches.delete(k); })); }).then(function () { location.reload(); })
      .catch(function () { alert('La réparation demande du réseau. Rien n’a été modifié.'); });
  }
  setTimeout(function () {
    var m = document.querySelector('main'); if (!vide()) return;
    m.append(p('L’app ne démarre pas. Tes données restent sur l’appareil.'), bouton('Recharger', function () { location.reload(); }), bouton('Réinstaller les fichiers de l’app (avec réseau)', reparer), bouton('Copier le diagnostic', function () { self.diagnostic().then(function (t) { return navigator.clipboard.writeText(t); }).then(function () { alert('Copié.'); }); }), p('Détail : ' + detail()));
  }, 6000);
})();
