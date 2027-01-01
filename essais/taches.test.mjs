// La page des tâches, essayée avec une fausse page web : on clique vraiment sur ses boutons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerTaches, duree } from '../ui/taches.js';

// Un test raté laisse une minuterie ouverte : on sort quand même.
setTimeout(() => process.exit(process.exitCode || 1), 8000).unref();

class El {
  constructor(t) { this.tag = t; this.enfants = []; this.attr = {}; this.scrollTop = 0; this.scrollHeight = 0; this.clientHeight = 0; this.parent = null; }
  get children() { return this.enfants.filter(x => x instanceof El); }
  get isConnected() { let e = this; while (e.parent) e = e.parent; return e === racine; }
  append(...x) { for (const e of x.flat(9)) { if (e instanceof El) { e.remove(); e.parent = this; } this.enfants.push(e); } }
  remove() { if (this.parent) this.parent.enfants = this.parent.enfants.filter(x => x !== this); this.parent = null; }
  replaceChildren(...x) { for (const e of this.children) e.parent = null; this.enfants = []; this.append(...x); }
  replaceWith(n) { const p = this.parent, i = p.enfants.indexOf(this); n.remove(); p.enfants[i] = n; n.parent = p; this.parent = null; }
  setAttribute(k, v) { this.attr[k] = String(v); } getAttribute(k) { return this.attr[k] ?? null; }
  get textContent() { return this.enfants.map(e => e instanceof El ? e.textContent : String(e)).join(''); }
  set textContent(t) { this.enfants = [String(t)]; }
  tous(f) { return this.children.flatMap(e => [...(f(e) ? [e] : []), ...e.tous(f)]); }
}
const racine = new El('body');
function h(tag, p = {}, ...enfants) {
  const [t, ...cl] = tag.split('.'), e = new El(t || 'div'); e.className = cl.join(' ');
  for (const [k, v] of Object.entries(p)) { if (v == null || v === false) continue; if (k === 'html') e.html = v; else if (k.startsWith('on')) e[k] = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); }
  e.append(...enfants.flat(9).filter(x => x != null && x !== false)); return e;
}
const repos = ms => new Promise(r => setTimeout(r, ms)), ilya = s => new Date(Date.now() - s * 1000).toISOString();
const SERVEUR = { id: 'bg_1', etat: 'en cours', titre: 'Lance le site', commande: 'npm run dev', debut: ilya(75), fin: null, code: null, sites: [3000] };
const FINIE = { id: 'bg_2', etat: 'terminée', titre: 'Compile', commande: 'npm run build', debut: ilya(100), fin: ilya(88), code: 0, sites: [] };
const RATEE = { id: 'bg_3', etat: 'échec', titre: 'Teste', commande: 'npm test', debut: ilya(100), fin: ilya(98), code: 2, sites: [] };
const AGENT = { id: 'a1', genre: 'agent', etat: 'en cours', titre: 'Cherche le bug' };

function page(taches, { agents = [], sortie = () => 'ligne 1\nligne 2', session = { id: 's1' }, rate } = {}) {
  const appels = [], sites = [], dits = [], comptes = [];
  const appel = async (nom, a) => { appels.push([nom, a]); if (rate === nom) throw 'Impossible'; if (nom === 'taches_lister') return structuredClone(typeof taches === 'function' ? taches(a.session) : taches); if (nom === 'tache_sortie') return sortie(a.id); };
  const v = creerTaches({ h, ico: n => `<svg ${n}>`, appel, dire: t => dits.push(t), session: () => session.id, agents: () => agents, ouvrirSite: u => sites.push(u), compter: n => comptes.push(n), rythme: 40 });
  racine.replaceChildren(v.el);
  const bouton = t => v.el.tous(e => e.tag === 'button' && e.textContent.includes(t) || e.attr['aria-label'] === t)[0];
  const clic = t => { const b = bouton(t); assert.ok(b, `bouton « ${t} » introuvable`); return b.onclick({ currentTarget: b, stopPropagation() {}, preventDefault() {} }); };
  return { v, appels, sites, dits, comptes, bouton, clic, texte: () => v.el.textContent, compte: n => appels.filter(a => a[0] === n).length };
}

test('durée lisible', () => {
  const d = Date.parse('2027-01-01T10:00:00Z');
  assert.equal(duree({ debut: '2027-01-01T10:00:00Z', fin: '2027-01-01T10:00:12Z' }, d), '12 s');
  assert.equal(duree({ debut: '2027-01-01T10:00:00Z', fin: null }, d + 75_000), '1 min 15 s');
  assert.equal(duree({ debut: '2027-01-01T10:00:00Z', fin: null }, d + 3_780_000), '1 h 03');
  assert.equal(duree({}, d), '');
});
test('rien en cours : un message l’explique', async () => {
  const p = page([]); await p.v.actualise(); assert.match(p.texte(), /Aucune tâche/); p.v.ferme();
});
test('les tâches et les agents sont listés, ceux en cours d’abord', async () => {
  const p = page([FINIE, RATEE, SERVEUR], { agents: [AGENT] }); await p.v.actualise(); const t = p.texte();
  for (const x of ['Lance le site', 'npm run dev', 'Compile', 'Cherche le bug', '2 en cours']) assert.ok(t.includes(x), x + ' manque');
  assert.ok(t.indexOf('Lance le site') < t.indexOf('Compile') && t.indexOf('Cherche le bug') < t.indexOf('Compile'));
  assert.match(t, /code 2/); assert.ok(!/code 0/.test(t)); assert.equal(p.comptes.at(-1), 2); p.v.ferme();
});
test('le bouton Arrêter arrête la bonne tâche, puis la liste est relue', async () => {
  const p = page([FINIE, SERVEUR]); await p.v.actualise(); const avant = p.compte('taches_lister'); await p.clic('Arrêter'); await repos(20);
  assert.deepEqual(p.appels.find(a => a[0] === 'tache_arreter')[1], { session: 's1', id: 'bg_1' }); assert.ok(p.compte('taches_lister') > avant); p.v.ferme();
});
test('une tâche finie ou un agent n’a pas de bouton Arrêter', async () => {
  const p = page([FINIE], { agents: [AGENT] }); await p.v.actualise(); assert.equal(p.bouton('Arrêter'), undefined); p.v.ferme();
});
test('un arrêt refusé est dit à la personne', async () => {
  const p = page([SERVEUR], { rate: 'tache_arreter' }); await p.v.actualise(); await p.clic('Arrêter'); await repos(10); assert.match(p.dits.join(), /Impossible/); p.v.ferme();
});
test('le site s’ouvre dans le navigateur intégré', async () => {
  const p = page([SERVEUR]); await p.v.actualise(); p.clic('localhost:3000'); assert.deepEqual(p.sites, ['http://localhost:3000']); p.v.ferme();
});
test('cliquer sur une tâche montre sa sortie, recliquer la cache', async () => {
  const p = page([SERVEUR, FINIE]); await p.v.actualise(); assert.ok(!p.texte().includes('ligne 2')); await p.clic('Lance le site'); await repos(20);
  assert.ok(p.texte().includes('ligne 2')); assert.deepEqual(p.appels.find(a => a[0] === 'tache_sortie')[1], { session: 's1', id: 'bg_1' });
  await p.clic('Lance le site'); await repos(20); assert.ok(!p.texte().includes('ligne 2')); p.v.ferme();
});
test('une sortie vide est annoncée', async () => {
  const p = page([SERVEUR], { sortie: () => '' }); await p.v.actualise(); await p.clic('Lance le site'); await repos(20); assert.match(p.texte(), /Rien d.affiché pour l.instant/); p.v.ferme();
});
test('visible : la liste et la sortie ouverte se mettent à jour seules ; cachée : plus aucun appel', async () => {
  let n = 0; const p = page([SERVEUR], { sortie: () => 'tour ' + ++n }); p.v.montre(true); await repos(20); await p.clic('Lance le site'); await repos(200);
  assert.ok(p.compte('taches_lister') >= 3, 'la liste n’est pas relue'); assert.ok(n >= 3, 'la sortie n’est pas relue'); assert.ok(p.texte().includes('tour '));
  p.v.montre(false); await repos(60); const avant = p.appels.length; await repos(150); assert.equal(p.appels.length, avant, 'elle appelle encore une fois cachée'); p.v.ferme();
});
test('montrer deux fois ne double pas les appels', async () => {
  const p = page([SERVEUR]); p.v.montre(true); p.v.montre(true); await repos(230); const n = p.compte('taches_lister'); p.v.ferme(); assert.ok(n <= 8, `${n} appels`);
});
test('la sortie ne saute pas quand on remonte pour la lire', async () => {
  const p = page([SERVEUR]); p.v.montre(true); await repos(20); await p.clic('Lance le site'); await repos(20);
  const pre = () => p.v.el.tous(e => e.tag === 'pre').find(e => e.textContent.includes('ligne 2')); Object.assign(pre(), { scrollHeight: 900, clientHeight: 200, scrollTop: 50 });
  await repos(120); assert.equal(pre().scrollTop, 50); p.v.ferme();
});
test('une réponse en retard d’une autre session est ignorée', async () => {
  const session = { id: 's1' }; let lacher; const p = page([], { session });
  const v = creerTaches({ h, ico: () => '', dire() {}, session: () => session.id, agents: () => [], ouvrirSite() {}, compter() {}, rythme: 1e6, appel: (n, a) => a.session === 's1' ? new Promise(r => { lacher = () => r([SERVEUR]); }) : Promise.resolve([FINIE]) });
  racine.replaceChildren(v.el); const lente = v.actualise(); session.id = 's2'; await v.actualise(); lacher(); await lente; assert.ok(v.el.textContent.includes('Compile') && !v.el.textContent.includes('Lance le site')); v.ferme(); p.v.ferme();
});
test('une erreur de lecture est affichée', async () => {
  const p = page([], { rate: 'taches_lister' }); await p.v.actualise(); assert.match(p.texte(), /Impossible/); p.v.ferme();
});
