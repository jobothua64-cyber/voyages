// La version de l'appli : savoir laquelle est ouverte, revenir à celle d'avant, reprendre la dernière.
const sw = () => navigator.serviceWorker?.controller;
export function demande(quoi) {
  return new Promise((oui, non) => {
    const c = sw(); if (!c) { non(new Error('L’appli n’est pas encore rangée dans ce téléphone.')); return; }
    const m = new MessageChannel(), t = setTimeout(() => non(new Error('Pas de réponse, relance l’appli.')), 5000);
    m.port1.onmessage = e => { clearTimeout(t); oui(e.data); }; c.postMessage({ quoi }, [m.port2]);
  });
}
export const jolie = v => { const m = /(\d{4})-(\d\d)-(\d\d)-(\d+)/.exec(v || ''); return m ? `${+m[3]}/${m[2]}/${m[1]}, n° ${m[4]}` : 'inconnue'; };
// Une nouvelle version est arrivée. Personne n'a rien touché : on bascule seul. Sinon, `prete` montre le bandeau.
export function surveille({ touche, prete }) {
  if (!('serviceWorker' in navigator)) return;
  if (sw()) navigator.serviceWorker.addEventListener('controllerchange', () => { if (touche()) prete(); else location.reload(); }, { once: true });
  navigator.serviceWorker.register('sw.js').then(r => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {});
}
