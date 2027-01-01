// Proposition de la suite : l'IA écrit à la fin de sa réponse le message que la personne enverrait sûrement ensuite.
// Aucun appel en plus : une IA locale devrait sinon relire la discussion, et la réponse suivante en serait ralentie.
const LIGNE = /\s*<suite>([\s\S]*?)(?:<\/suite>|$)/g, COUPEE = /\s*<(?:s(?:u(?:i(?:t(?:e)?)?)?)?)?$/;

/// Sépare le texte à montrer de la proposition. Pendant l'écriture, une balise à moitié arrivée reste cachée.
export function separerSuite(t) {
  let suite = ''; const texte = (t || '').replace(LIGNE, (_, x) => { suite = x; return ''; }).replace(COUPEE, '');
  suite = suite.trim().replace(/^[«"“\s]+|[»"”\s]+$/g, '').replace(/\s+/g, ' ');
  return { texte, suite: suite.length > 1 && suite.length <= 90 && !/[<>]/.test(suite) ? suite : '' };
}
/// La proposition d'une conversation : celle de la dernière réponse, si elle est allée au bout.
export function suiteDe(items) { const d = items?.at(-1); return d?.k === 'texte' ? separerSuite(d.t).suite : ''; }

/// Montre la proposition dans un champ vide. Tab ou un clic sur la touche l'accepte, écrire autre chose l'ignore.
export function brancherSuite(champ, touche, { proposer, accepter }) {
  const voir = () => { const s = champ.value ? '' : proposer(); touche.hidden = !s; return s; };
  const prendre = () => { const s = voir(); if (!s) return false; champ.value = s; accepter(); touche.hidden = true; champ.focus(); champ.setSelectionRange(s.length, s.length); return true; };
  champ.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.isComposing && prendre()) e.preventDefault(); });
  touche.onclick = prendre; return voir;
}
