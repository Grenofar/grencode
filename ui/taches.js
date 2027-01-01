// Onglet « Tâches en arrière-plan » : ce que l'IA laisse tourner, sa sortie, et de quoi l'arrêter.
export function duree(t, maintenant) {
  if (!t.debut) return '';
  const s = Math.max(0, Math.floor(((t.fin ? Date.parse(t.fin) : maintenant) - Date.parse(t.debut)) / 1000)), m = Math.floor(s / 60);
  return s < 60 ? `${s} s` : m < 60 ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}
const ETATS = { 'en cours': 'En cours', 'terminée': 'Terminée', 'échec': 'Échec', 'arrêtée': 'Arrêtée' };
const encours = t => t.etat === 'en cours';

export function creerTaches({ h, ico, appel, dire, session, agents, ouvrirSite, compter, rythme = 1500 }) {
  const tete = h('div.volet-tete'), liste = h('div.volet-page'), el = h('div.volet-vue', {}, tete, liste);
  // Une ligne par tâche, gardée d'une lecture à l'autre : sinon un clic tomberait sur une ligne déjà remplacée.
  let lignes = new Map(), pour = null, minuterie = 0, n = 0, ordre = '';

  async function lireSortie(l) {
    if (!l.pre) return; const s = session(), t = await appel('tache_sortie', { session: s, id: l.id }).catch(e => String(e)); if (!l.pre || s !== session()) return;
    const p = l.pre, bas = p.scrollTop + p.clientHeight >= p.scrollHeight - 4; p.textContent = t || 'Rien d\u2019affiché pour l\u2019instant.'; if (bas) p.scrollTop = p.scrollHeight;
  }
  function basculer(l) {
    if (l.pre) { l.pre.remove(); l.pre = null; } else l.el.append(l.pre = h('pre.sortie', { text: 'Lecture…' }));
    l.ligne.setAttribute('aria-expanded', String(!!l.pre)); return lireSortie(l);
  }
  async function arreter(nom, suite) { try { await appel(nom, { session: session(), ...suite }); } catch (e) { dire(String(e)); } return actualise(); }
  function dessinLigne(l, t) {
    const point = h('span.point' + (encours(t) ? '.actif' : t.etat === 'échec' ? '.mal' : '')), nom = h('span.tache-nom', {}, h('b', { text: t.titre }), t.commande && t.commande !== t.titre ? h('code', { text: t.commande, title: t.commande }) : null);
    l.temps = h('em'); const etat = h('em', { text: ETATS[t.etat] + (t.etat === 'échec' && t.code ? `, code ${t.code}` : '') });
    l.ligne = t.genre ? h('div.tache-ligne', {}, point, nom, etat, l.temps) : h('button.tache-ligne', { type: 'button', 'aria-expanded': String(!!l.pre), title: 'Voir la sortie', onclick: () => basculer(l) }, point, nom, etat, l.temps);
    l.el.replaceChildren(h('div.tache-tete', {}, l.ligne, encours(t) && !t.genre ? [...(t.sites || []).map(p => h('button.bouton', { type: 'button', text: `localhost:${p}`, title: 'Ouvrir dans le navigateur intégré', onclick: () => ouvrirSite(`http://localhost:${p}`) })), h('button.bouton', { type: 'button', text: 'Arrêter', onclick: () => arreter('tache_arreter', { id: t.id }) })] : null), ...(l.pre ? [l.pre] : []));
  }
  function dessiner(L) {
    const vives = L.filter(encours), neuves = new Map(), suite = [];
    for (const t of L) {
      const l = lignes.get(t.id) || { id: t.id, el: h('section.tache-bloc') }, cle = [t.etat, t.titre, t.code, t.sites].join('|'); neuves.set(t.id, l);
      if (l.cle !== cle) { dessinLigne(l, t); l.cle = cle; if (l.pre) suite.push(l); } else if (l.pre && encours(t)) suite.push(l);
      l.temps.textContent = duree(t, Date.now());
    }
    lignes = neuves; const o = JSON.stringify(L.map(t => t.id));
    if (o !== ordre) { const hauts = L.map(t => lignes.get(t.id).pre?.scrollTop); liste.replaceChildren(...(L.length ? L.map(t => lignes.get(t.id).el) : [h('div.volet-vide', {}, h('p', { text: 'Aucune tâche en arrière-plan. Quand ton IA lance un site ou une commande longue, tu la suis et tu l\u2019arrêtes ici.' }))])); L.forEach((t, i) => { const p = lignes.get(t.id).pre; if (p) p.scrollTop = hauts[i]; }); ordre = o; }
    tete.replaceChildren(h('span', { text: vives.length ? `${vives.length} en cours` : 'Aucune en cours' }), vives.length ? h('em', { text: 'S\u2019arrêtent si tu fermes GrenCode' }) : '', h('span.vide'),
      // Une surveillance n'a pas de bouton à elle : Qwen Code ne dit pas quel programme la fait tourner.
      vives.some(t => t.genre === 'surveillance') || vives.filter(t => !t.genre).length > 1 ? h('button.bouton', { type: 'button', text: 'Tout arrêter', onclick: () => arreter('taches_arreter') }) : '');
    compter(vives.length); return Promise.all(suite.map(lireSortie));
  }
  async function actualise() {
    const moi = ++n, s = session(); if (s !== pour) { pour = s; lignes = new Map(); ordre = ''; }
    try {
      const L = [...(s ? await appel('taches_lister', { session: s }) : []), ...agents()]; if (moi !== n || s !== session()) return;
      const date = t => t.debut ? Date.parse(t.debut) : 0; await dessiner(L.sort((a, b) => encours(b) - encours(a) || date(b) - date(a)));
    } catch (e) { if (moi === n) { ordre = ''; liste.replaceChildren(h('div.volet-vide', {}, h('p', { text: String(e) }))); } }
  }
  const stop = () => { clearInterval(minuterie); minuterie = 0; };
  return { el, actualise, montre(v) { stop(); if (v) { minuterie = setInterval(actualise, rythme); actualise(); } }, ferme() { stop(); n++; } };
}
