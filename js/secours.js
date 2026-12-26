// Filet de sécurité, indépendant du reste de l'app : si rien ne s'affiche, dire quoi faire au lieu d'un écran vide.
(function () {
  var erreur = '';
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
    var m = document.querySelector('main'); if (!m || m.childElementCount) return;
    m.append(p('L’app ne démarre pas. Tes données restent sur l’appareil.'), bouton('Recharger', function () { location.reload(); }), bouton('Réinstaller les fichiers de l’app (avec réseau)', reparer), p(erreur ? 'Détail : ' + erreur : 'Détail : le démarrage prend trop de temps.'));
  }, 5000);
})();
