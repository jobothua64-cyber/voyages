// Filet : si l'appli ne démarre pas en 12 secondes, proposer la version d'avant. Petit fichier à part, il marche même si le reste est cassé.
setTimeout(function () {
  if (window.DEMARRE) return;
  var b = document.createElement('div'), t = document.createElement('p'), a = document.createElement('button'), c = navigator.serviceWorker && navigator.serviceWorker.controller;
  b.className = 'secours'; t.textContent = 'L’appli ne s’ouvre pas. Ton tri est toujours dans le téléphone.'; a.textContent = c ? 'Ouvrir la version d’avant' : 'Réessayer';
  a.onclick = function () { if (!c) { location.reload(); return; } var m = new MessageChannel(); m.port1.onmessage = function () { location.reload(); }; c.postMessage({ quoi: 'avant' }, [m.port2]); setTimeout(function () { location.reload(); }, 3000); };
  b.append(t, a); document.body.append(b);
}, 12000);
