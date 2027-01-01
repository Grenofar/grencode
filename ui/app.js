import { md, esc, colorer } from './md.js';
import { creerVolet } from './volet.js';
import { separerSuite, suiteDe, brancherSuite } from './suite.js';
import { pageIa } from './page-ia.js';
import { pageMcp } from './page-mcp.js';
import { pageMaj, chercherMaj } from './page-maj.js';
const T = window.__TAURI__, appel = T.core.invoke, $ = s => document.querySelector(s);

// ---------- Petits outils ----------
const TRACES = {
  taches: 'M4 6.500h.01M8 6.500h12M4 12h.01M8 12h12M4 17.500h.01M8 17.500h12',
  panneauD: 'M4 5h16v14H4zM14.500 5v14', plein: 'M14 4h6v6M20 4l-6.500 6.500M10 20H4v-6M4 20l6.500-6.500', modifs: 'M4 4h16v16H4zM12 7.500v5M9.500 10h5M9.500 15.500h5', serveur: 'M4 5h16v5.500H4zM4 13.500h16V19H4zM7.500 7.800h.01M7.500 16.300h.01', lecture: 'M8 5.500v13l10.500-6.500z',
  recharge: 'M19.500 12a7.500 7.500 0 1 1-2.200-5.300M19.500 4v4.500H15', telephone: 'M8 3h8a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 16 21H8a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 8 3M11 18h2', photo: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400', externe: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5', oeil: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  menu: 'M4 7h16M4 12h11M4 17h16', gauche: 'M14.5 6l-6 6 6 6', droite: 'M9.5 6l6 6-6 6', portable: 'M6 5.5h12V15H6zM6 15l-2.5 3.5h17L18 15', cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.7 5l-3.4 14', bulles: 'M7 16l-3.5 2 1-4A6.5 6.5 0 1 1 7 16M14 19.5a6 6 0 0 0 3 .3l3.500 1.700-1-3.500a6 6 0 0 0-1-8',
  nouveau: 'M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6M10 14l.8-3.300L18.300 3.200a1.700 1.700 0 0 1 2.500 2.500L13.300 13.200z', ouvert: 'M3 18V7a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2V11M3 18l2.600-6a1.600 1.600 0 0 1 1.500-1H21.500l-2.800 6.600a2 2 0 0 1-1.900 1.300H4a1 1 0 0 1-1-.9', details: 'M4 5h16v14H4zM8 9.500h.01M11 9.500h5M8 14.500h.01M11 14.500h5', note: 'M5 4h14v10l-5 6H5zM14 20v-6h5', prise: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4', reduire: 'M7 16h10', agrandir: 'M8 8h8v8H8z',
  branche: 'M7 4v11M7 15a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M17 4a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M17 9c0 4-4 4.500-8 6.500', rond: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16', fait: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17M8.300 12.300l2.500 2.500 4.800-5.300', arc: 'M12 4a8 8 0 1 0 8 8', horloge: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17M12 7.500V12l3 2', eclair: 'M13 3L5 14h6l-1 7 8-11h-6z',
  plus: 'M12 5v14M5 12h14', loupe: 'M20 20l-4-4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0', panneau: 'M4 5h16v14H4zM9.5 5v14', dossier: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5', fleche: 'M12 19V5M6 11l6-6 6 6', bas: 'M12 5v14M6 13l6 6 6-6', stop: 'M7.5 7.5h9v9h-9z', trombone: 'M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7',
  bouclier: 'M12 3l7 3v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6z', chevron: 'M9 6l6 6-6 6', points: 'M5 12h.01M12 12h.01M19 12h.01', croix: 'M6 6l12 12M18 6L6 18', coche: 'M5 12.5l4.5 4.5L19 7.5', copier: 'M9 9h11v11H9zM5 15H4V4h11v1',
  pense: 'M12 4v3M12 17v3M4 12h3M17 12h3M6.5 6.5l2 2M15.5 15.5l2 2M17.5 6.5l-2 2M8.5 15.5l-2 2', lire: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', ecrire: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z', terminal: 'M5 7l5 5-5 5M12.5 17H19', web: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  outil: 'M14 6.5a4 4 0 0 1 5.4 4.9L21 13l-3 3-1.6-1.6M14 6.5L4.5 16a2.1 2.1 0 0 0 3 3l9-9M14 6.5L11 4 7 5', bulle: 'M4 5h16v11H11l-5 4v-4H4z', graphe: 'M5 20v-7M12 20V5M19 20v-10', puce: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', clavier: 'M3 7h18v10H3zM7 11h.01M12 11h.01M17 11h.01M8 14h8'
};
const ico = (n, cl) => `<svg${cl ? ` class="${cl}"` : ''} viewBox="0 0 24 24" aria-hidden="true"><path d="${TRACES[n]}"/></svg>`;
function h(tag, p = {}, ...enfants) {
  const [t, ...cl] = tag.split('.'), e = document.createElement(t || 'div');
  if (cl.length) e.className = cl.join(' ');
  for (const [k, v] of Object.entries(p)) {
    if (v == null || v === false) continue;
    if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e[k] = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...enfants.flat(9).filter(x => x != null && x !== false));
  return e;
}
const nf = new Intl.NumberFormat('fr-FR'), nb = n => nf.format(Math.round(n || 0)), vit = v => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const court = n => n >= 1e6 ? (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' M' : n >= 1e4 ? nb(n / 1e3) + ' k' : nb(n);
const duree = ms => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`; };
const depuis = t => { const m = (Date.now() - t) / 6e4; return m < 1 ? 'à l’instant' : m < 60 ? `${Math.floor(m)} min` : m < 1440 ? `${Math.floor(m / 60)} h` : m < 10080 ? `${Math.floor(m / 1440)} j` : new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
const base = p => (p || '').replace(/\/+$/, '').split('/').pop() || p;
const mo = n => n >= 1024 ? (n / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Go' : nb(n) + ' Mo';
function dire(t) { const d = h('div', { text: t }); $('#annonces').append(d); setTimeout(() => d.remove(), 6000); }
const copier = async t => { try { await navigator.clipboard.writeText(t); } catch { const a = h('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } };

// ---------- État ----------
let volet = null;
let P = { theme: 'sombre', taille: 15, mode: 'auto', ias: [], ia: null, vue: 'code', noms: {}, masquees: {}, dossiers: [], replis: {}, dossier: null, replie: false, details: true };
const S = { liste: [], conv: new Map(), id: null, moteur: { etat: 'arrete' }, DISC: '', pieces: [], brouillons: {}, plus: {}, passe: [], futur: [] };
const garderVite = () => { clearTimeout(ecriture); return appel('etat_ecrire', { etat: P }).catch(e => dire('Réglages non enregistrés : ' + e)); };
let ecriture; const garder = () => { clearTimeout(ecriture); ecriture = setTimeout(() => appel('etat_ecrire', { etat: P }).catch(e => dire('Réglages non enregistrés : ' + e)), 250); };
const MODES = {
  plan: ['Plan', 'Lit et propose, ne modifie rien'], default: ['Demander', 'Demande avant chaque modification et commande'],
  'auto-edit': ['Modifications auto', 'Modifie les fichiers seul, demande pour les commandes'], auto: ['Auto', 'Fait seul ce qu’il juge sûr, demande pour le reste'], yolo: ['YOLO', 'Fait tout sans demander. Il peut se tromper.']
};
const iaChoisie = () => P.ias.find(i => i.id === P.ia) || null;
const cur = () => S.conv.get(S.id), estDisc = c => c.dossier === S.DISC;
const titreDe = c => P.noms[c.id] || (c.titre || '').replace(/\s+/g, ' ') || 'Nouvelle session';

// ---------- Colonne de gauche ----------
async function actualiser() {
  const vus = await appel('lister').catch(e => (dire('Discussions illisibles : ' + e), []));
  const ids = new Set(vus.map(s => s.id));
  for (const c of S.conv.values()) if (!ids.has(c.id) && c.tours.length) vus.push({ id: c.id, dossier: c.dossier, titre: c.titre, date: c.date });
  S.liste = vus.sort((a, b) => b.date - a.date); dessinerListe();
}
const pointDe = id => { const c = S.conv.get(id); if (!c?.tour) return c?.nonlu ? h('span.point.nonlu', { title: 'Terminé' }) : null; const q = c.tour.items.some(i => i.k === 'accord' && !i.fait); return h(`span.point.${q ? 'question' : 'actif'}`, { title: q ? 'Attend ta réponse' : 'En cours' }); };
const optionsSession = (s, l) => [['Renommer', '', () => renommer(s, l)], ['Copier l’identifiant', 'Pour la reprendre dans un terminal', () => copier(s.id).then(() => dire('Identifiant copié.'))], null,
  ['Retirer de la liste', 'Le fichier reste sur ton PC', () => { P.masquees[s.id] = 1; garder(); if (S.id === s.id) nouvelle(); else dessinerListe(); }]];
function ligneSession(s) {
  const l = h('div.session' + (s.id === S.id ? '.active' : ''), { 'data-id': s.id },
    h('button.ouvrir', { text: titreDe(s), title: `${titreDe(s)}\n${depuis(s.date)}`, onclick: () => ouvrir(s.id), ondblclick: () => renommer(s, l) }), pointDe(s.id),
    h('button.icone', { html: ico('points'), 'aria-label': 'Options de la session', onclick: e => menu(e.currentTarget, optionsSession(s, l)) }));
  return l;
}
function renommer(s, l) {
  const i = h('input.nommer', { 'aria-label': 'Nouveau nom' }); i.value = titreDe(s); l.replaceChildren(i); i.focus(); i.select();
  let fait; const fin = ok => { if (fait) return; fait = 1; const v = i.value.trim(); if (ok && v) { P.noms[s.id] = v; garder(); } dessinerListe(); dessinerTitre(); };
  i.onblur = () => fin(true); i.onkeydown = e => { if (e.key === 'Enter') fin(true); if (e.key === 'Escape') { e.stopPropagation(); fin(false); } };
}
function dessinerListe() {
  const code = P.vue === 'code', q = $('#cherche').value.trim().toLowerCase(), L = $('#liste'), haut = L.scrollTop;
  document.querySelectorAll('.bascule button').forEach(b => b.setAttribute('aria-selected', b.dataset.vue === P.vue));
  $('#nouveau').innerHTML = ico('nouveau') + (code ? 'Nouvelle session' : 'Nouvelle discussion'); $('#ajouter').hidden = !code;
  const vis = S.liste.filter(s => !P.masquees[s.id] && (s.dossier === S.DISC) !== code && (!q || (titreDe(s) + ' ' + (code ? base(s.dossier) : '')).toLowerCase().includes(q)));
  const r = [h('div.intitule', { text: code ? 'Dossiers' : 'Discussions' })]; L.classList.toggle('plat', !code);
  if (!vis.length && (q || !code || !P.dossiers.length)) r.push(h('div.rien', { text: q ? 'Aucun résultat.' : code ? 'Ajoute un dossier pour commencer à coder.' : 'Tes discussions apparaîtront ici.' }));
  if (code) {
    const G = new Map(); for (const s of vis) (G.get(s.dossier) || G.set(s.dossier, []).get(s.dossier)).push(s);
    if (!q) for (const d of P.dossiers) if (!G.has(d)) G.set(d, []);
    for (const [d, ss] of G) {
      const ferme = P.replis[d] && !q, max = q || S.plus[d] ? 999 : 4;
      r.push(h('div.tete', {},
        h('button.nom', { html: ico(ferme || !ss.length ? 'dossier' : 'ouvert') + `<b>${esc(base(d))}</b>`, title: d, 'aria-expanded': String(!ferme), onclick: () => { P.replis[d] = !P.replis[d]; garder(); dessinerListe(); } }),
        h('button.icone', { html: ico('points'), 'aria-label': 'Options du dossier', onclick: e => menu(e.currentTarget, [['Ouvrir dans les fichiers', d, () => appel('ouvrir', { cible: d }).catch(dire)], ...(ss.length ? [] : [['Retirer ce dossier', 'Rien n’est supprimé du disque', () => { P.dossiers = P.dossiers.filter(x => x !== d); garder(); dessinerListe(); }]])]) }),
        h('button.icone', { html: ico('plus'), title: 'Nouvelle session ici', 'aria-label': 'Nouvelle session dans ' + base(d), onclick: () => nouvelle(d) })));
      if (ferme) continue; r.push(...ss.slice(0, max).map(ligneSession));
      if (ss.length > 4 && !q) r.push(h('button.afficher', { text: S.plus[d] ? 'Afficher moins' : 'Afficher plus', onclick: () => { S.plus[d] = !S.plus[d]; dessinerListe(); } }));
    }
  } else r.push(...vis.map(ligneSession));
  L.replaceChildren(...r); L.scrollTop = haut;
}
async function choisirDossier() {
  const d = await T.dialog.open({ directory: true, title: 'Choisir un dossier de projet' }).catch(e => dire(String(e)));
  if (!d) return; if (!P.dossiers.includes(d)) P.dossiers.push(d); passerA(d);
}

// ---------- Sessions ----------
const creer = (id, dossier, x = {}) => { const c = { id, dossier, tours: [], neuve: true, titre: '', date: Date.now(), ctx: 0, file: [], ...x }; S.conv.set(id, c); return c; };
function noterBrouillon() { if (S.id) S.brouillons[S.id] = $('#texte').value; }
function voyager(de, vers) { const id = de.pop(); if (!id) return; if (cur()?.tours.length) vers.push(S.id); P.vue = S.liste.find(s => s.id === id)?.dossier === S.DISC ? 'chat' : 'code'; ouvrir(id, true); }
function nouvelle(d) {
  noterBrouillon(); const vide = cur(); if (vide?.tours.length) S.passe.push(vide.id);
  if (vide && !vide.tours.length && !vide.tour) S.conv.delete(vide.id);
  const dossier = P.vue === 'chat' ? S.DISC : d || P.dossier || S.liste.find(s => s.dossier !== S.DISC)?.dossier || P.dossiers[0] || null;
  if (P.vue === 'code' && dossier) { P.dossier = dossier; garder(); }
  S.id = creer(crypto.randomUUID(), dossier).id; $('#texte').value = ''; tout(); $('#texte').focus();
}
// Change de dossier, ou passe sans dossier, en gardant ce qui est déjà écrit.
function passerA(d) { const t = $('#texte').value; P.vue = d ? 'code' : 'chat'; garder(); nouvelle(d); if (t) { $('#texte').value = t; ajuster(); } }
async function ouvrir(id, nav) {
  if (id === S.id) return; noterBrouillon(); if (!nav) { if (cur()?.tours.length) S.passe.push(S.id); S.futur = []; } const vide = cur(); if (vide && !vide.tours.length && !vide.tour) S.conv.delete(vide.id);
  const s = S.liste.find(x => x.id === id); S.id = id; if (S.conv.get(id)) S.conv.get(id).nonlu = false;
  if (!S.conv.has(id)) {
    const c = creer(id, s.dossier, { neuve: false, titre: s.titre, date: s.date, charge: true }); tout();
    try { const [l, m] = await Promise.all([appel('lire', { id }), appel('mesures')]); historique(c, l, m.filter(x => x.s === id)); } catch (e) { c.tours.push({ demande: '', items: [{ k: 'erreur', t: 'Discussion illisible : ' + e }], fini: true }); }
    c.charge = false;
  }
  if (s && s.dossier !== S.DISC) { P.dossier = s.dossier; garder(); }
  if (S.id === id) { $('#texte').value = S.brouillons[id] || ''; tout(); }
  // Garde en mémoire les 6 dernières conversations au repos.
  for (const [k, c] of S.conv) { if (S.conv.size <= 6) break; if (k !== S.id && !c.tour && !c.file.length) S.conv.delete(k); }
}
const deplier = (nom, args) => { if (nom === 'tool_call' && args?.name) return [args.name, args.arguments || {}]; return [nom, args || {}]; };
function historique(c, L, mes) {
  let t = null; const outils = new Map();
  for (const m of L) {
    const ts = Date.parse(m.ts);
    if (m.r === 'u') { const dem = separer(m.t); t = { demande: dem.texte, items: dem.items, debut: ts, fin: ts, ecrits: 0, fini: true, gen: 0 }; c.tours.push(t); continue; }
    if (!t) continue; t.fin = ts;
    if (m.r === 'a') {
      t.ecrits += m.ecrits || 0; if (m.lus) { t.ctx = c.ctx = m.lus + (m.ecrits || 0); } if (m.fenetre) c.fenetre = m.fenetre;
      for (const b of m.blocs) { if (b.k === 'outil') { const [nom, args] = deplier(b.nom, b.args), o = { k: 'outil', id: b.id, nom, args }; outils.set(b.id, o); t.items.push(o); } else t.items.push({ k: b.k, t: b.t }); }
    } else for (const r of m.res) { const o = outils.get(r.id); if (o) { o.res = r.t; o.ok = r.ok; } }
  }
  for (const x of mes) { const y = c.tours[x.i]; if (y) { y.duree = x.duree; y.gen = x.gen; y.mes = x.mes; y.ecrits = x.ecrits || y.ecrits; } }
}

// ---------- Envoi ----------
// Qwen Code ne lit pas un message pendant son travail. On attend la fin de l'action en cours, puis on lui passe la main avec le message.
const RELAIS = '[Message envoyé pendant ton travail : tiens-en compte, puis termine la demande en cours.]\n\n';
const sansRelais = t => (t || '').startsWith(RELAIS) ? t.slice(RELAIS.length) : t;
// Quand l'IA choisie ne voit pas les images, une autre les regarde et écrit un compte rendu, placé devant le message.
const EST_IMAGE = /\.(png|jpe?g|webp|gif)$/i, RAPPORT = /^\[Compte rendu de l'image ([^\]\n]*)\]\n([\s\S]*?)\n\[Fin du compte rendu\]\n\n/;
const rapport = (image, texte) => `[Compte rendu de l'image ${image.replace(/[\]\n]/g, ' ')}]\n${texte.replaceAll('[Fin du compte rendu]', '')}\n[Fin du compte rendu]\n\n`;
const etapeImage = (image, res) => ({ k: 'outil', nom: 'compte_rendu', args: { image }, res, ok: true });
function separer(t) { const items = []; let m; t = sansRelais(t); while ((m = t.match(RAPPORT))) { items.push(etapeImage(m[1], m[2])); t = t.slice(m[0].length); } return { texte: t, items }; }
const iaImages = () => P.ias.find(i => i.images);
const aveugle = () => S.pieces.some(p => EST_IMAGE.test(p)) && iaChoisie() && !iaChoisie().images;
async function regarder(c, t, images, question) {
  const v = iaImages(); let texte = ''; t.regarde = v.id; t.etape = `Charge ${v.nom}`;
  if (!await pret(t, v.id)) { if (t.coupe) return ''; throw `${v.nom} ne démarre pas. Ferme les jeux et le navigateur, puis réessaie.`; }
  for (const i of images) { if (t.coupe) break; t.etape = 'Regarde l’image'; const r = await appel('image_decrire', { ia: v.id, chemin: i, question }); t.items.push(etapeImage(base(i), r)); if (c.id === S.id) dessinerTour(t); texte += rapport(base(i), `Fichier : ${i}\n${r}`); }
  t.regarde = null; t.etape = 'Reprend la discussion'; return texte;
}
function relayer(c) {
  const t = c.tour; if (!t || t.relais || t.coupe || !t.parti) return; t.relais = true; t.etape = 'Prend en compte ton message'; attente();
  appel('controler', { session: c.id, message: { type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'interrupt' } } }).catch(() => finir(c));
}
async function envoyer(regard = false) {
  const c = cur(), txt = $('#texte').value.trim(); if (!txt && !S.pieces.length) return;
  if (!iaChoisie()) { dire('Ajoute d’abord une IA.'); return reglages('ia'); }
  if (!c.dossier) { c.dossier = S.DISC; P.vue = 'chat'; garder(); } // aucun dossier choisi : c'est une discussion
  let images = [];
  if (aveugle()) {
    if (!regard) { attente(); $('#attente .fort')?.focus(); return; }
    if (occupe()) return dire('Attends la fin de la réponse en cours pour montrer une image.');
    images = S.pieces.filter(p => EST_IMAGE.test(p));
  }
  const demande = [txt || (images.length ? 'Regarde cette image et aide-moi.' : ''), ...S.pieces.filter(p => !images.includes(p)).map(p => '@' + p.replace(/ /g, '\\ '))].filter(Boolean).join('\n');
  $('#texte').value = ''; S.pieces = []; delete S.brouillons[c.id]; pieces(); ajuster();
  if (c.tour) { c.file.push(demande); attente(); return; }
  partir(c, demande, false, images);
}
async function partir(c, demande, relais, images = []) {
  const t = c.tour = { demande, items: [], debut: Date.now(), ecrits: 0, gen: 0, car: 0, etape: 'Démarrage' }; c.tours.push(t); c.date = Date.now(); if (!c.titre) c.titre = demande.split('\n')[0].slice(0, 90);
  if (!S.liste.some(s => s.id === c.id)) S.liste.unshift({ id: c.id, dossier: c.dossier, titre: c.titre, date: c.date });
  if (c.id === S.id) { tout(); versBas(true); } else dessinerListe();
  battre();
  try {
    const vu = images.length ? await regarder(c, t, images, demande) : '';
    if (t.coupe) return finir(c);
    if (!await pret(t)) throw await raisonEchec();
    if (t.coupe) return finir(c);
    t.etape = 'Lecture'; t.parti = true;
    await appel('envoyer', { session: c.id, dossier: c.dossier, texte: (relais ? RELAIS : '') + vu + demande, reprise: !c.neuve, mode: P.mode, ia: P.ia }); c.neuve = false;
  } catch (e) { if (!t.coupe) t.items.push({ k: 'erreur', t: String(e) }); finir(c); }
}
async function etatMoteur(ia = P.ia) { S.moteur = await appel('moteur_etat', { ia: ia || '' }).catch(() => ({ etat: 'arrete' })); dessinerModele(); return S.moteur; }
async function raisonEchec() {
  const p = iaChoisie(); if (!p) return 'Aucune IA choisie.';
  if (S.moteur.etat === 'charge') return 'L’IA charge encore : réessaie dans un instant.';
  if (!p.commande) return `${p.nom} ne répond pas à l’adresse ${p.url}. Vérifie qu’elle est lancée.`;
  return `${p.nom} ne démarre pas.\n${await appel('moteur_journal').catch(() => '')}`;
}
async function pret(t, id = P.ia) {
  const p = P.ias.find(i => i.id === id); let e = await etatMoteur(id);
  // Une autre IA lancée par l'app occupe la mémoire : on l'arrête d'abord.
  if (e.lance && e.lance !== id) { if (t) t.etape = 'Change d’IA'; if (!await appel('moteur_arreter', { ia: e.lance })) throw 'L’ancienne IA reste chargée : un autre programme l’utilise.'; e = await etatMoteur(id); }
  if (e.etat === 'cle') throw 'La clé de cette IA est refusée. Vérifie-la dans Paramètres, IA.';
  if (e.etat === 'pret') { await appel('moteur_demarrer', { ia: id }).catch(() => {}); return true; }
  if (!p?.commande && e.etat !== 'charge') return false;
  if (t) t.etape = 'Chargement de l’IA'; await appel('moteur_demarrer', { ia: id }); S.moteur = { ...S.moteur, etat: 'charge' }; dessinerModele();
  for (let i = 0, mort = 0; i < 240; i++) { await new Promise(r => setTimeout(r, 1000)); const s = (await etatMoteur(id)).etat; if (s === 'pret') return true; mort = s === 'arrete' ? mort + 1 : 0; if (mort > 25 || t?.coupe) return !!t?.coupe; }
  return false;
}
function arreter() {
  const c = cur(), t = c?.tour; if (!t) return; t.coupe = true; c.file = []; attente();
  if (!t.parti) { if (t.regarde) { t.etape = 'Arrêt'; appel('moteur_arreter', { ia: t.regarde }); } return; } t.etape = 'Arrêt';
  appel('controler', { session: c.id, message: { type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'interrupt' } } }).catch(() => finir(c));
}
function finir(c) {
  const t = c.tour; if (!t) return; c.tour = null; t.fini = true; t.fin = Date.now(); t.duree = t.fin - t.debut;
  for (const i of t.items) if (i.k === 'accord' && !i.fait) i.fait = 'Annulé';
  if (t.coupe) t.items.push({ k: 'note', t: 'Arrêté.' });
  if (t.ecrits) appel('mesure_ajouter', { mesure: { s: c.id, i: c.tours.indexOf(t), duree: t.duree, gen: t.gen, mes: t.mes, ecrits: t.ecrits, fin: t.fin } }).catch(() => {});
  if (c.id === S.id) { dessinerTour(t); bouton(); dessinerContexte(); dessinerDetails(); } else { c.nonlu = true; dire('Terminé : ' + titreDe(c)); }
  if (c.id === S.id) { volet?.actualiser(); compterTaches(); }
  dessinerListe(); if (c.file.length) { const n = c.file.join('\n\n'); c.file = []; attente(); partir(c, n, t.relais); }
}

// ---------- Flux de Qwen Code ----------
T.event.listen('qwen', ({ payload: p }) => {
  const c = S.conv.get(p.session); if (!c) return;
  if (p.fin) { for (const t of c.tours) for (const i of t.items) if (i.fond === 'running') { i.fond = 'cancelled'; i.fin = Date.now(); } // Qwen Code fermé : ses surveillances aussi
    if (c.tour && c.tour.parti) { if (!c.tour.coupe) c.tour.items.push({ k: 'erreur', t: 'Qwen Code s’est arrêté.' + (p.erreur ? '\n' + p.erreur : '') }); finir(c); } return; }
  for (const l of p.lignes) { try { recevoir(c, JSON.parse(l)); } catch (e) { console.error(e, l.slice(0, 200)); } }
  if (c.id === S.id && c.tour) demanderDessin(c);
});
// Une surveillance lancée par l'IA peut la réveiller après sa réponse : la suite s'ajoute à cette réponse.
function reveiller(c, d) {
  const t = c.tours.at(-1), cause = d.type === 'user' && Array.isArray(d.message?.content) && d.message.content.find(b => b.type === 'text' && /^Monitor "/.test(b.text))?.text;
  if (!t || !cause) return null;
  Object.assign(t, { fini: false, coupe: false, relais: false, parti: true, vif: null, debut: Date.now() - (t.duree || 0), etape: 'Lecture' }); t.items.push({ k: 'note', t: 'Une surveillance a réveillé l’IA : ' + cause.replace(/^Monitor /, '').slice(0, 160) });
  c.tour = t; battre(); dessinerListe(); if (c.id === S.id) bouton(); return t;
}
function recevoir(c, d) {
  if (d.type === 'system') return suivreAgent(c, d);
  const t = c.tour || reveiller(c, d); if (!t) return; const now = performance.now(), dern = t.items[t.items.length - 1];
  if (d.type === 'stream_event' && !d.parent_tool_use_id) {
    const e = d.event;
    if (e.type === 'message_start') { t.t1 = 0; if (!t.relais) t.etape = 'Lecture'; }
    else if (e.type === 'content_block_start') { const b = e.content_block; t.items.push(b.type === 'tool_use' ? { k: 'outil', id: b.id, nom: b.name, args: {}, brut: '', vif: true } : { k: b.type === 'thinking' ? 'pense' : 'texte', t: '', vif: true, debut: now }); }
    else if (e.type === 'content_block_delta' && dern) {
      const x = e.delta.text ?? e.delta.thinking ?? e.delta.partial_json ?? ''; t.t1 ||= now; t.tn = now; t.car += x.length;
      if (dern.k === 'outil') { dern.brut += x; t.etape = 'Prépare une action'; } else { dern.t += x; t.etape = dern.k === 'pense' ? 'Réflexion' : 'Écriture'; }
    } else if (e.type === 'content_block_stop' && dern) { dern.vif = false; dern.fin = now; }
  } else if (d.type === 'assistant' && !d.parent_tool_use_id) {
    for (const b of d.message.content || []) if (b.type === 'tool_use') { let o = t.items.find(i => i.id === b.id && i.k === 'outil'); if (!o) t.items.push(o = { k: 'outil', id: b.id }); o.le ||= Date.now(); [o.nom, o.args] = deplier(b.name, b.input); o.vif = false; o.brut = ''; }
    const u = d.message.usage; if (u?.output_tokens) { t.ecrits += u.output_tokens; if (t.t1 && t.tn - t.t1 > 150) { t.gen += t.tn - t.t1; t.mes = (t.mes || 0) + u.output_tokens; } /* trop court pour mesurer une vitesse */ t.car = 0; t.t1 = 0; t.ctx = c.ctx = u.input_tokens + u.output_tokens; dessinerContexte(); }
  } else if (d.type === 'user') {
    for (const b of Array.isArray(d.message.content) ? d.message.content : []) if (b.type === 'tool_result') { const o = t.items.find(i => i.id === b.tool_use_id); if (o) { o.res = (typeof b.content === 'string' ? b.content : JSON.stringify(b.content) || '').slice(0, 6000); o.ok = !b.is_error; o.fin = Date.now(); if (/^Background shell \w+ started/.test(o.res)) compterTaches(); } t.etape = t.relais ? t.etape : 'Lecture'; }
    if (c.file.length && t.items.every(i => i.k !== 'outil' || i.ok !== undefined)) relayer(c);
  } else if (d.type === 'control_request' && d.request.subtype === 'can_use_tool') { const [nom, args] = deplier(d.request.tool_name, d.request.input); t.items.push({ k: 'accord', req: d.request_id, nom, args, entree: d.request.input }); t.etape = 'Attend ta réponse'; dessinerListe(); }
  else if (d.type === 'result') { if (d.is_error && !t.coupe && !t.relais) t.items.push({ k: 'erreur', t: d.error?.message || d.result || 'La demande a échoué.' }); finir(c); }
}
// ---------- Tâches en arrière-plan ----------
// Qwen Code annonce ses agents et ses surveillances. Les commandes, elles, sont suivies par Rust.
function suivreAgent(c, d) { const x = d.data || {}; for (const t of c.tours) for (const i of t.items) if (i.k === 'outil' && i.id === x.tool_use_id) { i.fond = x.status || 'running'; if (i.fond !== 'running') i.fin = Date.now(); } if (c.id === S.id) compterTaches(); }
const agents = () => { const c = cur(); return (c?.tours || []).flatMap(t => t.items.filter(i => i.k === 'outil' && (i.nom === 'agent' || i.nom === 'monitor')).map(i => {
  const cours = i.fond ? i.fond === 'running' : i.ok === undefined && t === c.tour, iso = x => x ? new Date(x).toISOString() : null;
  return { id: i.id, genre: i.nom === 'agent' ? 'agent' : 'surveillance', etat: cours ? 'en cours' : i.fond === 'failed' || i.ok === false ? 'échec' : i.fond === 'cancelled' ? 'arrêtée' : 'terminée', titre: (i.nom === 'agent' ? 'Agent : ' : 'Surveille : ') + (i.args?.description || ''), debut: iso(i.le), fin: cours ? null : iso(i.fin) };
})); };
let minuterie; function noterTaches(n) { S.taches = n; const b = $('#voir-taches'); b.hidden = !n; b.querySelector('b').textContent = n; b.title = n === 1 ? '1 tâche en arrière-plan' : `${n} tâches en arrière-plan`; b.setAttribute('aria-label', b.title); clearTimeout(minuterie); if (n) minuterie = setTimeout(compterTaches, 5000); }
async function compterTaches() { const id = S.id, l = await appel('taches_lister', { session: id }).catch(() => []); if (id === S.id) noterTaches([...l, ...agents()].filter(t => t.etat === 'en cours').length); }
const occupe = () => [...S.conv.values()].some(c => c.tour) || !!volet?.annexeOccupee();
// Ouverture d'un site externe par l'IA : la demande vient de l'app, pas de Qwen Code.
T.event.listen('navigateur-accord', ({ payload: p }) => {
  const c = S.conv.get(p.session), t = c?.tour; if (!t) return void appel('nav_accord', { id: p.id, oui: false });
  if (!t.items.some(i => i.nav && !i.fait && i.args.url === p.url)) { t.items.push({ k: 'accord', nav: p.id, nom: 'web_fetch', args: { url: p.url } }); t.etape = 'Attend ta réponse'; if (c.id !== S.id) dire('Ton IA attend ta réponse : ' + titreDe(c)); }
  if (c.id === S.id) dessinerTour(t); dessinerListe();
});
async function repondre(c, i, ok, reponses) {
  if (i.fait) return;
  if (i.nav) { i.fait = ok ? 'Autorisé' : 'Refusé'; appel('nav_accord', { id: i.nav, oui: ok }); if (c.tour) { c.tour.etape = 'Lecture'; dessinerTour(c.tour); } return dessinerListe(); } i.choisi = reponses && Object.values(reponses).join(', '); i.fait = reponses ? 'Réponse envoyée' : ok ? 'Autorisé' : 'Refusé'; if (c.tour) c.tour.etape = 'Lecture';
  const r = ok ? { behavior: 'allow', ...(reponses ? { updatedInput: { ...i.entree, answers: reponses } } : {}) } : { behavior: 'deny', message: 'Refusé par l’utilisateur.' };
  await appel('controler', { session: c.id, message: { type: 'control_response', response: { subtype: 'success', request_id: i.req, response: r } } }).catch(e => dire(String(e)));
  if (c.tour) dessinerTour(c.tour); dessinerListe();
}

// ---------- Dessin de la conversation ----------
const OUTILS = {
  compte_rendu: ['oeil', 'Regarde l’image', a => a.image], mcp__navigateur__ouvrir: ['web', 'Ouvre', a => a.url], mcp__navigateur__lire: ['web', 'Lit la page', () => ''], mcp__navigateur__cliquer: ['web', 'Clique sur l’élément', a => a.ref], mcp__navigateur__ecrire: ['web', 'Écrit dans la page', a => a.texte], mcp__navigateur__defiler: ['web', 'Se déplace dans la page', a => a.vers], mcp__navigateur__naviguer: ['web', 'Navigue', a => a.action], mcp__navigateur__taille: ['web', 'Affiche en taille', a => a.ecran], mcp__navigateur__voir: ['oeil', 'Regarde la page', () => ''],
  read_file: ['lire', 'Lit', a => base(a.file_path || a.absolute_path)], write_file: ['ecrire', 'Écrit', a => base(a.file_path)], edit: ['ecrire', 'Modifie', a => base(a.file_path)], run_shell_command: ['terminal', 'Lance', a => a.description || a.command], grep_search: ['loupe', 'Cherche', a => a.pattern], glob: ['loupe', 'Cherche des fichiers', a => a.pattern],
  list_directory: ['dossier', 'Parcourt', a => base(a.path)], web_fetch: ['web', 'Lit la page', a => a.url], mcp__exa__web_search_exa: ['web', 'Cherche sur Internet', a => a.query], mcp__exa__web_fetch_exa: ['web', 'Lit la page', a => (a.urls || []).join(', ')], ask_user_question: ['bulle', 'Te pose une question', () => ''], tool_search: ['outil', 'Prépare un outil', a => a.query], agent: ['outil', 'Délègue', a => a.description], skill: ['outil', 'Utilise la compétence', a => a.skill], todo_write: ['coche', 'Met à jour son plan', () => '']
};
const decrire = (nom, a) => { if (nom === 'run_shell_command' && a?.description) return ['terminal', a.description, '']; const o = OUTILS[nom]; return o ? [o[0], o[1], String(o[2](a || {}) ?? '')] : ['outil', (nom || 'outil').replace(/^mcp__/, '').replace(/__/g, ' : ').replace(/_/g, ' '), '']; };
function differences(a) {
  const av = (a.old_string || '').split('\n'), ap = (a.new_string ?? a.content ?? '').split('\n'); if (!a.old_string) av.length = 0;
  let d = 0, f = 0; while (d < av.length && d < ap.length && av[d] === ap[d]) d++; while (f < av.length - d && f < ap.length - d && av[av.length - 1 - f] === ap[ap.length - 1 - f]) f++;
  const re = av.slice(d, av.length - f), aj = ap.slice(d, ap.length - f);
  return { plus: aj.length, moins: re.length, l: [...av.slice(Math.max(0, d - 3), d).map(x => ['', x]), ...re.map(x => ['re', x]), ...aj.map(x => ['aj', x]), ...av.slice(av.length - f, av.length - f + 3).map(x => ['', x])] };
}
const blocDiff = a => { const d = differences(a); return h('pre.diff', {}, d.l.slice(0, 400).map(([c, x]) => h('span' + (c ? '.' + c : ''), { text: (c === 'aj' ? '+ ' : c === 're' ? '− ' : '  ') + x }))); };
const modif = i => (i.nom === 'edit' || i.nom === 'write_file') && i.args && (i.args.new_string != null || i.args.content != null);
function detailOutil(i) {
  const d = h('div.detail');
  if (modif(i)) d.append(blocDiff(i.args)); else if (i.nom === 'run_shell_command') d.append(h('pre', { html: colorer(i.args?.command || '', 'bash') })); else if (i.args && Object.keys(i.args).length) d.append(h('pre', { text: Object.entries(i.args).map(([k, v]) => `${k} : ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('\n').slice(0, 6000) }));
  if (i.res && !(modif(i) && i.ok)) d.append(h('pre', { text: i.res })); return d;
}
const chevron = () => h('span', { html: ico('chevron', 'bout'), style: 'display:contents' });
function ligneEtape(i) {
  const [, quoi, cible] = i.k === 'pense' ? ['', '', i.t.trim().replace(/\s+/g, ' ').slice(0, 220) || 'Réflexion'] : decrire(i.nom, i.args), e = h('div.etape' + (i.ok === false ? '.rate' : ''));
  const b = h('button', { type: 'button', 'aria-expanded': String(!!i.ouvert), onclick: () => { i.ouvert = !i.ouvert; b.setAttribute('aria-expanded', String(i.ouvert)); montrer(); } }, h('span', { text: [quoi, cible].filter(Boolean).join(' ') }));
  if (modif(i)) { const d = differences(i.args); b.append(h('span.plusmoins', { html: `<span class="plus1">+${d.plus}</span>${d.moins ? ` <span class="moins1">−${d.moins}</span>` : ''}` })); }
  b.insertAdjacentHTML('beforeend', ico('chevron', 'bout')); e.append(b);
  const montrer = () => { if (i.ouvert && !e.children[1]) e.append(i.k === 'pense' ? h('div.detail', { text: i.t.trim() }) : detailOutil(i)); else if (!i.ouvert) e.children[1]?.remove(); }; montrer(); return e;
}
const pl = (n, un, des) => n === 1 ? un : `${n} ${des}`;
function resumer(G) {
  const n = {}, noms = {}; for (const i of G) { const k = i.k === 'pense' ? 'p' : { run_shell_command: 'c', read_file: 'l', edit: 'm', write_file: 'm', web_fetch: 'w', mcp__exa__web_fetch_exa: 'w', mcp__exa__web_search_exa: 's', grep_search: 'r', glob: 'r', list_directory: 'r', compte_rendu: 'i' }[i.nom] || (i.nom?.startsWith('mcp__navigateur__') ? 'n' : 'o'); n[k] = (n[k] || 0) + 1; if (i.nom) noms[k] = decrire(i.nom, i.args)[2]; }
  const uns = k => new Set(G.filter(i => (k === 'm' ? modif(i) : i.nom === 'read_file')).map(i => i.args?.file_path || i.args?.absolute_path)).size || n[k];
  const r = [n.c && 'exécuté ' + pl(n.c, '1 commande', 'commandes'), n.m && (uns('m') === 1 ? 'modifié ' + noms.m : `modifié ${uns('m')} fichiers`), n.l && (uns('l') === 1 ? 'lu ' + noms.l : `lu ${uns('l')} fichiers`), n.r && 'cherché dans le projet', n.i && 'regardé ' + pl(n.i, '1 image', 'images'), n.n && 'utilisé le navigateur', n.s && 'cherché sur Internet', n.w && 'lu ' + pl(n.w, '1 page web', 'pages web'), n.o && 'utilisé ' + pl(n.o, '1 outil', 'outils')].filter(Boolean).join(', ') || 'réflexion';
  return r[0].toUpperCase() + r.slice(1);
}
function dessinGroupe(c, G) {
  const e = h('div.groupe-etapes'), o = G[0], b = h('button.resume', { type: 'button', 'aria-expanded': String(!!o.deplie), onclick: () => { o.deplie = !o.deplie; b.setAttribute('aria-expanded', String(o.deplie)); montrer(); } }, h('span', { text: resumer(G) }));
  b.insertAdjacentHTML('beforeend', ico('chevron', 'bout')); e.append(b);
  const montrer = () => { if (o.deplie && !e.children[1]) e.append(h('div.carte-etapes', {}, G.filter(i => i.k !== 'pense' || i.t.trim()).map(ligneEtape))); else if (!o.deplie) e.children[1]?.remove(); }; montrer(); return e;
}
const taches = i => (i.nom === 'todo_write' && Array.isArray(i.args?.todos)) ? i.args.todos : null;
function dessinItem(c, i) {
  if (Array.isArray(i)) return dessinGroupe(c, i);
  if (i.k === 'texte') return h('div.md.bloc', { html: md(separerSuite(i.t).texte) });
  if (i.k === 'erreur') return h('div.erreur', { text: i.t, role: 'alert' });
  if (i.k === 'note') return h('div.bilan', { text: i.t });
  if (taches(i)) return h('div.taches', {}, taches(i).map(t => h('div.' + (t.status || 'pending'), { html: ico({ completed: 'fait', in_progress: 'arc' }[t.status] || 'rond') + `<span>${esc(t.content || '')}</span>` })));
  if (i.k === 'accord') {
    const [n, quoi, cible] = decrire(i.nom, i.args); if (i.fait) return h('div.groupe-etapes', {}, h('div.resume', { html: `${ico(i.fait === 'Refusé' ? 'croix' : 'coche')}<span>${esc(`${i.fait} : ${i.choisi || quoi + ' ' + cible}`)}</span>` }));
    if (i.nom === 'ask_user_question') {
      const rep = i.rep ||= {}, Q = i.args.questions || [], e = h('div.accord');
      Q.forEach((q, k) => { e.append(h('b', { text: q.question })); for (const o of q.options || []) { const on = () => (rep[k] || []).includes(o.label); const b = h('button.option', { type: 'button', 'aria-pressed': String(on()), onclick: () => { rep[k] = q.multiSelect ? on() ? rep[k].filter(x => x !== o.label) : [...rep[k] || [], o.label] : [o.label]; if (Q.length === 1 && !q.multiSelect) return repondre(c, i, true, { 0: o.label }); i.ver = (i.ver || 0) + 1; dessinerTour(c.tour); } }, o.label, o.description ? h('small', { text: o.description }) : null); e.append(b); } });
      e.append(h('div.boutons', {}, Q.length > 1 || Q[0]?.multiSelect ? h('button.bouton.fort', { text: 'Envoyer mes réponses', onclick: () => Q.every((_, k) => rep[k]?.length) ? repondre(c, i, true, Object.fromEntries(Object.entries(rep).map(([k, v]) => [k, v.join(', ')]))) : dire('Réponds à toutes les questions d’abord.') }) : null, h('button.bouton', { text: 'Passer', onclick: () => repondre(c, i, false) }))); return e;
    }
    const e = h('div.accord', {}, h('b', { text: { run_shell_command: 'Lancer cette commande ?', write_file: `Écrire ${cible} ?`, edit: `Modifier ${cible} ?`, web_fetch: i.nav ? 'Ouvrir ce site externe dans le navigateur ?' : 'Ouvrir cette page ?', exit_plan_mode: 'Suivre ce plan ?' }[i.nom] || `Autoriser : ${quoi} ?` }));
    if (i.nom === 'exit_plan_mode') e.append(h('div.md.bloc', { html: md(i.args.plan || '') })); else if (modif(i)) e.append(blocDiff(i.args)); else e.append(h('pre', { html: i.nom === 'run_shell_command' ? colorer(i.args.command || '', 'bash') : esc(i.args.url || JSON.stringify(i.args, null, 2)) }));
    e.append(h('div.boutons', {}, h('button.bouton.fort', { text: 'Autoriser', onclick: () => repondre(c, i, true) }), h('button.bouton', { text: 'Refuser', onclick: () => repondre(c, i, false) }))); return e;
  }
}
// Réflexions et outils qui se suivent forment un seul groupe repliable.
function segments_(L) {
  const r = []; let derniereListe = -1; L.forEach((i, n) => { if (taches(i)) derniereListe = n; });
  L.forEach((i, n) => {
    if (taches(i) && n !== derniereListe) return; if (i.k === 'accord' && i.fait === 'Autorisé') return; if (i.k === 'texte' && !separerSuite(i.t).texte.trim()) return;
    if ((i.k === 'pense' || i.k === 'outil') && !taches(i)) { const d = r[r.length - 1]; Array.isArray(d) ? d.push(i) : r.push([i]); } else r.push(i);
  }); return r;
}
const cle = i => Array.isArray(i) ? i.map(cle).join('/') : [i.k, i.t?.length, i.nom, i.vif, i.res?.length, i.ok, i.fait, i.ver, i.vif ? 0 : Object.keys(i.args || {}).length].join('|');
function dessinerTour(t) {
  const c = cur(); if (!c?.tours.includes(t)) return; const colle = enBas();
  if (!t.el) {
    t.el = h('article.tour'); if (t.demande) { const b = h('div.demande', { text: t.demande }); if (t.demande.length > 900 || t.demande.split('\n').length > 11) { b.classList.add('longue'); b.title = 'Tout afficher'; b.onclick = () => { b.classList.remove('longue'); b.title = ''; }; } t.el.append(b); }
    t.corps = h('div'); t.bilan = h('div.bilan'); t.el.append(t.corps, t.bilan); $('#tours').append(t.el);
  }
  const segs = segments_(t.items); segs.forEach((i, n) => { const k = cle(i), v = t.corps.children[n]; if (v && v._k === k) return; const e = dessinItem(c, i); e._k = k; v ? v.replaceWith(e) : t.corps.append(e); });
  while (t.corps.children.length > segs.length) t.corps.lastChild.remove();
  bilan(c, t); if (colle) versBas();
}
const vitesse = t => t.gen > 0 ? (t.mes ?? t.ecrits) / (t.gen / 1000) : 0;
function bilan(c, t) {
  const part = t.ctx ? `contexte ${Math.round(t.ctx / fenetre(c) * 100)} %` : ''; t.bilan.classList.toggle('vif', !t.fini);
  if (!t.fini) {
    const est = t.car / 3.4, gen = t.gen + (t.t1 ? t.tn - t.t1 : 0), v = gen > 700 ? ((t.mes || 0) + (t.t1 ? est : 0)) / (gen / 1000) : 0, d = t.items[t.items.length - 1];
    if (!t.vif) { t.vif = h('span'); t.info = h('small'); t.bilan.replaceChildren(h('span.quatre', { html: '<i></i>'.repeat(4) }), t.vif, t.info); }
    const act = d?.k === 'outil' && d.nom && d.ok === undefined && !d.res ? decrire(d.nom, d.args).slice(1).join(' ').slice(0, 70) : t.etape;
    t.vif.textContent = `${act}  ${duree(Date.now() - t.debut)}`; t.info.textContent = [t.ecrits + est > 1 ? `${est ? '~' : ''}${nb(t.ecrits + est)} tokens` : '', v ? `~${vit(v)} tokens/s` : ''].filter(Boolean).join(' · ');
    if (c.id === S.id) mesureVive(c, t, v, t.ecrits + est); return;
  }
  const v = vitesse(t), d = t.duree || (t.fin - t.debut), txt = t.items.filter(i => i.k === 'texte').map(i => separerSuite(i.t).texte).filter(Boolean).join('\n\n');
  t.bilan.replaceChildren(...[txt ? h('button.icone', { html: ico('copier'), title: 'Copier la réponse', 'aria-label': 'Copier la réponse', onclick: e => { copier(txt); const b = e.currentTarget; b.innerHTML = ico('coche'); setTimeout(() => b.innerHTML = ico('copier'), 1500); } }) : null, d > 0 && h('span', { text: duree(d), title: 'Temps total de la demande' }), t.ecrits && h('span', { text: `${nb(t.ecrits)} tokens`, title: 'Tokens écrits, réflexion comprise' }), v && h('span', { text: `${vit(v)} tokens/s`, title: 'Vitesse d’écriture, hors lecture' }), part && h('span', { text: part })].filter(Boolean));
}
let prevu; function demanderDessin(c) { if (prevu) return; prevu = setTimeout(() => { prevu = 0; if (c.id === S.id && c.tour) dessinerTour(c.tour); }, 90); }
let coeur; function battre() { if (coeur) return; coeur = setInterval(() => { const c = cur(); if (![...S.conv.values()].some(x => x.tour)) { clearInterval(coeur); coeur = 0; return; } if (c?.tour?.vif && !document.hidden) bilan(c, c.tour); }, 250); }
const enBas = () => { const f = $('#fil'); return f.scrollHeight - f.scrollTop - f.clientHeight < 90; };
const versBas = () => { const f = $('#fil'); f.scrollTop = f.scrollHeight; };
function dessinerFil() {
  const c = cur(), T0 = $('#tours'); T0.replaceChildren(); for (const t of c.tours) t.el = t.vif = null;
  if (c.charge) return T0.append(h('div.rien', { text: 'Ouverture de la discussion…' }));
  if (!c.tours.length) {
    const chat = P.vue === 'chat', H = new Date().getHours();
    T0.append(h('div.accueil', {}, h('h1', { text: chat ? (H < 5 || H > 17 ? 'Bonsoir. ' : 'Bonjour. ') + 'De quoi on parle ?' : c.dossier ? `On construit quoi dans ${base(c.dossier)} ?` : 'On commence par quoi ?' }), h('p', { text: chat ? 'Pose une question, ou demande une recherche sur Internet. Aucun projet n’est ouvert.' : !c.dossier ? 'Écris directement pour discuter, ou choisis un dossier pour que l’IA travaille sur ses fichiers.' : 'L’IA lit et modifie les fichiers de ce dossier. Donne-lui une seule tâche à la fois : elle ira plus vite.' }), !chat && !c.dossier ? h('div.boutons', {}, h('button.bouton.fort', { text: 'Choisir un dossier', onclick: choisirDossier })) : null)); return;
  }
  c.tours.forEach(dessinerTour); versBas(); requestAnimationFrame(versBas);
}
const fenetre = c => S.moteur.contexte || iaChoisie()?.contexte || c.fenetre || 131072;
const partCtx = c => Math.min(1, (c?.ctx || 0) / fenetre(c || {})), teinte = p => p > .85 ? 'var(--mal)' : p > .65 ? 'var(--alerte)' : 'var(--accent)';
function dessinerContexte() {
  const p = partCtx(cur()), b = $('#contexte'), L = 2 * Math.PI * 9;
  b.innerHTML = `<svg class="anneau" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9" stroke="${p ? teinte(p) : 'none'}" stroke-dasharray="${p * L} ${L}"/></svg>`; b.title = `Contexte utilisé : ${Math.round(p * 100)} %`; b.setAttribute('aria-label', b.title);
  const z = $('#d-ctx'); if (z) { z.querySelector('b').textContent = Math.round(p * 100) + ' %'; const i = z.querySelector('i'); i.style.width = p * 100 + '%'; i.style.background = teinte(p); }
}
function dessinerTitre() {
  const c = cur(); if (!c) return; const t = $('#titre'), s = S.liste.find(x => x.id === c.id);
  t.innerHTML = ico(estDisc(c) ? 'bulles' : 'portable'); t.append(h('b', { text: c.tours.length || c.charge ? titreDe(c) : P.vue === 'chat' ? 'Nouvelle discussion' : 'Nouvelle session' }));
  if (s) t.append(h('button.icone', { html: ico('points'), 'aria-label': 'Options de la session', onclick: e => menu(e.currentTarget, optionsSession(s, document.querySelector(`[data-id="${s.id}"]`) || h('div'))) }));
  $('#avant').disabled = !S.passe.length; $('#apres').disabled = !S.futur.length;
}

// ---------- Panneau de droite ----------
let vives = {};
const rang = (i, t, x = {}, fin) => h((x.onclick ? 'button' : 'div') + '.rang', x, h('span', { html: ico(i), style: 'display:flex;flex:none' }), h('span', {}, t), fin);
async function dessinerDetails() {
  const c = cur(); if (!c || !P.details) return; const env = c.dossier ? await appel('environnement', { dossier: c.dossier }).catch(() => ({})) : {}; if (c !== cur()) return;
  const f = new Map(); for (const t of c.tours) for (const i of t.items) if (modif(i) && i.ok !== false) { const d = differences(i.args), k = i.args.file_path, a = f.get(k) || [0, 0]; f.set(k, [a[0] + d.plus, a[1] + d.moins]); }
  const T = c.tours, ec = T.reduce((a, t) => a + (t.ecrits || 0), 0), g = T.filter(t => t.gen > 0), v = g.reduce((a, t) => a + (t.mes ?? t.ecrits), 0) / (g.reduce((a, t) => a + t.gen, 0) / 1000), du = T.reduce((a, t) => a + (t.duree || (t.fin && t.fin - t.debut) || 0), 0);
  const val = (id, x) => vives[id] = h('b', { text: x }), sec = (t, ...e) => h('section', {}, t && h('h3', { text: t }), e);
  $('#details').replaceChildren(...[
    c.dossier && !estDisc(c) && sec('Environnement', rang('dossier', [base(c.dossier), h('em', { text: ' · ' + c.dossier.replace(/\/[^/]*$/, '').replace(/^\/home\/[^/]+/, '~') })], { title: c.dossier, onclick: () => appel('ouvrir', { cible: c.dossier }).catch(dire) }), env.branche && rang('branche', env.branche), rang('note', env.instructions ? 'Instructions' : ['Instructions', h('em', { text: ' · aucun QWEN.md' })], env.instructions ? { title: 'Ouvrir QWEN.md', onclick: () => appel('ouvrir_instructions', { dossier: c.dossier }).catch(dire) } : {})),
    sec('', h('div.rang', { id: 'd-ctx' }, h('span', { text: 'Contexte' }), h('b', {}), h('span.mini', { style: 'margin-left:0' }, h('i'))), rang('eclair', 'Vitesse', {}, val('v', g.length ? vit(v) + ' tokens/s' : '—')), rang('graphe', 'Tokens écrits', {}, val('t', nb(ec))), rang('horloge', 'Temps de travail', {}, val('d', du ? duree(du) : '—'))),
    f.size && sec('Fichiers modifiés', [...f].slice(-12).map(([k, [a, b]]) => rang('ecrire', base(k), { title: k }, h('b', { html: `<span class="plus1">+${a}</span>${b ? ` <span class="moins1">−${b}</span>` : ''}` })))),
    env.connecteurs?.length && sec('Connecteurs', env.connecteurs.map(n => rang('prise', n[0].toUpperCase() + n.slice(1))))].filter(Boolean)); dessinerContexte();
}
function mesureVive(c, t, v, n) { if (!P.details || !vives.t?.isConnected) return; if (v) vives.v.textContent = `~${vit(v)} tokens/s`; vives.t.textContent = nb(c.tours.reduce((a, x) => a + (x === t ? 0 : x.ecrits || 0), 0) + n); vives.d.textContent = duree(c.tours.reduce((a, x) => a + (x === t ? 0 : x.duree || (x.fin && x.fin - x.debut) || 0), 0) + Date.now() - t.debut); }
function bouton() { const occ = !!cur()?.tour, plein = $('#texte').value.trim() || S.pieces.length, b = $('#envoyer'); indice(); b.innerHTML = ico(occ && !plein ? 'stop' : 'fleche'); b.disabled = !occ && !plein; b.classList.toggle('pret', !!plein); b.classList.toggle('stop', occ && !plein); b.title = occ && !plein ? 'Arrêter (Échap)' : occ ? 'Transmettre pendant le travail (Entrée)' : 'Envoyer (Entrée)'; b.setAttribute('aria-label', b.title); }
function attente() {
  const c = cur(), n = c?.file.length, t = c?.tour;
  const v = !n && aveugle() && iaImages();
  if (!n && aveugle()) return $('#attente').replaceChildren(h('span.long', { text: v ? `Ton IA ne voit pas les images. ${v.nom} peut regarder celle-ci et écrire un compte rendu, puis la discussion reprend comme avant. Ça prend environ 1 minute.` : 'Ton IA ne voit pas les images. Ajoute une IA qui sait les lire.' }),
    h('button.bouton.fort', { type: 'button', text: v ? 'Faire le compte rendu' : 'Ajouter une IA', onclick: () => v ? envoyer(true) : reglages('ia') }), h('button.bouton', { type: 'button', text: 'Retirer l’image', onclick: () => { S.pieces = S.pieces.filter(p => !EST_IMAGE.test(p)); pieces(); } }));
  $('#attente').replaceChildren(...(n ? [h('span', { text: `${t?.relais ? 'Transmis à l’IA' : 'Après l’action en cours'} : ${c.file.join(' · ')}`, title: c.file.join('\n') }), !t?.relais && h('button.bouton', { text: 'Envoyer maintenant', title: 'Interrompt l’action en cours', onclick: () => relayer(c) }), !t?.relais && h('button.bouton', { text: 'Annuler', onclick: () => { $('#texte').value = [...c.file, $('#texte').value].filter(Boolean).join('\n'); c.file = []; attente(); ajuster(); } })].filter(Boolean) : []));
}
function dessinerModele() {
  const p = iaChoisie(), etat = p ? S.moteur.etat : 'arrete', e = $('#modele');
  const texte = !p ? 'Ajouter une IA' : { pret: 'IA prête', charge: 'Chargement de l’IA…', cle: 'Clé refusée' }[etat] || (p.commande ? 'Démarrer l’IA' : 'IA injoignable');
  e.replaceChildren(h(`span.point.${etat}`), h('span', { text: texte }), h('span.vide')); e.insertAdjacentHTML('beforeend', ico(p && etat !== 'arrete' ? 'points' : 'droite', 'bout'));
  $('#variante').replaceChildren(h('span', { text: p ? p.nom : 'Choisir une IA' }));
}
function choix() {
  const c = cur(), [n] = MODES[P.mode], m = $('#mode'), d = $('#dossier'); m.innerHTML = ico('bouclier') + `<span>${n}</span>`; m.classList.toggle('risque', P.mode === 'yolo');
  const sans = estDisc(c) || !c.dossier; d.innerHTML = ico(sans ? 'bulles' : 'cube') + `<span>${esc(sans ? 'Sans dossier' : base(c.dossier))}</span>`; d.title = sans ? 'L’IA discute, sans projet ouvert' : c.dossier; d.disabled = c.tours.length > 0;
}
function pieces() { $('#pieces').replaceChildren(...S.pieces.map((p, n) => h('span.piece', { title: p }, base(p), h('button', { type: 'button', html: ico('croix'), 'aria-label': 'Retirer ' + base(p), onclick: () => { S.pieces.splice(n, 1); pieces(); } })))); bouton(); attente(); }
// La proposition de l'IA s'affiche en gris dans la barre vide, tant qu'elle ne travaille pas.
const proposer = () => { const c = cur(); return P.suites === false || !c || c.tour || c.charge || S.pieces.length ? '' : suiteDe(c.tours.at(-1)?.items); };
const voirSuite = brancherSuite($('#texte'), $('#tab'), { proposer, accepter: () => ajuster() });
const indice = () => { $('#texte').placeholder = voirSuite() || (cur()?.tour ? 'Ajoute une précision, l’IA en tiendra compte' : P.vue === 'chat' ? 'Écris ton message' : 'Décris ce que tu veux faire'); };
function ajuster() { const t = $('#texte'); t.style.height = 'auto'; if (t.value && t.clientWidth) t.style.height = t.scrollHeight + 'px'; bouton(); }
let largeur = 0; new ResizeObserver(() => { const l = $('#texte').clientWidth; if (l !== largeur) { largeur = l; ajuster(); } }).observe($('#texte'));
function tout() { document.body.classList.remove('ouvert'); dessinerListe(); dessinerTitre(); choix(); dessinerFil(); dessinerContexte(); attente(); pieces(); ajuster(); dessinerDetails(); volet?.actualiser(); noterTaches(0); compterTaches(); $('#bas').hidden = true; }

// ---------- Menus ----------
function menu(ancre, items) {
  const m = $('#menu'); if (!m.hidden && m._a === ancre) return fermerMenu(); m._a = ancre;
  m.replaceChildren(...items.map(i => i ? h('button', { role: 'menuitem', onclick: () => { fermerMenu(); i[2](); } }, h('span', {}, i[0], i[1] && !/^Ctrl \+/.test(i[1]) ? h('small', { text: i[1] }) : null), /^Ctrl \+/.test(i[1]) ? h('em', { text: i[1].replace(/ /g, '') }) : null, i[3] ? h('span', { html: ico('coche'), style: 'flex:none' }) : null) : h('hr')));
  m.hidden = false; const a = ancre.getBoundingClientRect(), r = m.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(a.left, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, a.bottom + r.height + 8 > innerHeight ? a.top - r.height - 6 : a.bottom + 6) + 'px'; m.querySelector('button').focus();
}
function fermerMenu() { const m = $('#menu'); if (m.hidden) return; m.hidden = true; m._a?.isConnected && m._a.focus(); }
async function changerModele(id) {
  if (occupe()) return dire('Attends la fin de la demande en cours pour changer d’IA.');
  if (id !== P.ia && S.taches) dire('Les tâches en arrière-plan s’arrêteront à ton prochain message.');
  P.ia = id; garder(); await garderVite(); dessinerModele(); dessinerContexte();
  if (iaChoisie()?.commande) pret().then(async ok => ok || dire(await raisonEchec()), e => dire(String(e))); else { const l = S.moteur.lance; if (l) await appel('moteur_arreter', { ia: l }); etatMoteur(); }
}
const menuModele = e => menu(e.currentTarget, [...P.ias.map(p => [p.nom, `${p.modele} · contexte ${Math.round(p.contexte / 1024)}k`, () => changerModele(p.id), P.ia === p.id]), ...(P.ias.length ? [null] : []),
  ['Gérer les IA', 'Ajouter, modifier ou retirer', () => reglages('ia')], ...(iaChoisie()?.commande && ['pret', 'charge'].includes(S.moteur.etat) ? [['Éteindre', 'Libère la RAM et la carte graphique', async () => { if (occupe()) return dire('Arrête d’abord la demande en cours.'); if (!await appel('moteur_arreter', { ia: P.ia })) dire('L’IA reste chargée : un autre programme l’utilise.'); etatMoteur(); }]] : [])]);
$('#variante').onclick = menuModele; $('#modele').onclick = e => !iaChoisie() ? reglages('ia') : S.moteur.etat === 'arrete' && iaChoisie().commande ? changerModele(P.ia) : menuModele(e);
$('#mode').onclick = e => menu(e.currentTarget, Object.entries(MODES).map(([k, [n, d]]) => [n, d, () => { P.mode = k; garder(); choix(); const c = cur(); if (c.tour?.parti) appel('controler', { session: c.id, message: { type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'set_permission_mode', mode: k } } }).catch(() => {}); }, P.mode === k]));
$('#dossier').onclick = e => { const D = [...new Set([...S.liste.map(s => s.dossier).filter(d => d !== S.DISC), ...P.dossiers])].slice(0, 9); menu(e.currentTarget, [['Sans dossier', 'Juste discuter, sans projet', () => passerA(null), estDisc(cur())], null, ...D.map(d => [base(d), '', () => passerA(d), d === cur().dossier]), ...(D.length ? [null] : []), [D.length ? 'Choisir un autre dossier' : 'Choisir un dossier', '', choisirDossier]]); };
$('#contexte').onclick = e => { const c = cur(), f = fenetre(c); menu(e.currentTarget, [[`${nb(c.ctx)} tokens sur ${nb(f)}`, c.ctx / f > .65 ? 'La conversation devient longue : une nouvelle session ira plus vite.' : 'Tout ce que l’IA garde en tête dans cette session.', () => {}], ['Repartir à neuf', 'Nouvelle session dans le même dossier', () => nouvelle(c.dossier)]]); };

// ---------- Paramètres ----------
// Ce que les pages de réglages, chacune dans son fichier, peuvent utiliser.
const outils = { P, h, ico, md, appel, dire, garderVite, reglages: p => reglages(p), segments: (...a) => segments(...a), choisirIa: id => changerModele(id), actualiserIa: () => etatMoteur(), version: () => T.app.getVersion() };
const PAGES = { general: ['Général', 'reglages', pageGeneral], ia: ['IA', 'eclair', e => pageIa(e, outils)], mcp: ['Connecteurs', 'prise', e => pageMcp(e, outils)], tokens: ['Tokens', 'graphe', pageTokens], memoire: ['Mémoire', 'puce', pageMemoire], maj: ['Mises à jour', 'bas', e => pageMaj(e, outils)], touches: ['Raccourcis', 'clavier', pageTouches] };
let page = 'general';
function reglages(p = page) {
  page = p; const d = $('#reglages'), corps = h('div.page');
  d.replaceChildren(h('div.cadre', {}, h('nav', {}, h('b', { text: 'Paramètres' }), Object.entries(PAGES).map(([k, [n, i]]) => h('button', { html: ico(i) + n, 'aria-current': k === p ? 'page' : null, onclick: () => reglages(k) }))), corps));
  if (!d.open) d.showModal(); d.querySelector('[aria-current]').focus(); corps.append(h('button.icone.fermer', { html: ico('croix'), 'aria-label': 'Fermer', onclick: () => d.close() }), h('h2', { text: PAGES[p][0] })); PAGES[p][2](corps);
}
const segments = (opts, val, f) => { const s = h('div.segments'); s.append(...opts.map(([v, n]) => h('button', { type: 'button', text: n, 'aria-pressed': String(v === val), onclick: e => { [...s.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); f(v); } }))); return s; };
function apparence() { document.documentElement.dataset.theme = P.theme; document.documentElement.style.setProperty('--taille', P.taille + 'px'); document.body.classList.toggle('replie', P.replie); document.body.classList.toggle('sans-details', !P.details); }
function pageGeneral(e) {
  const l = (n, d, x) => h('div.reglage', {}, h('div', {}, n, h('small', { text: d })), x), nm = Object.keys(P.masquees).length;
  e.append(l('Thème', 'Couleurs de l’interface', segments([['sombre', 'Sombre'], ['clair', 'Clair']], P.theme, v => { P.theme = v; garder(); apparence(); })), l('Taille du texte', 'Dans les conversations', segments([[14, 'Petite'], [15, 'Normale'], [17, 'Grande']], P.taille, v => { P.taille = v; garder(); apparence(); })),
    l('Propositions', 'Ton IA propose ton prochain message, Tab pour l’accepter', segments([[true, 'Oui'], [false, 'Non']], P.suites !== false, v => { P.suites = v; garder(); indice(); })),
    l('Sessions retirées', nm ? `${nm} session${nm > 1 ? 's' : ''} retirée${nm > 1 ? 's' : ''} de la liste` : 'Aucune session retirée', nm ? h('button.bouton', { text: 'Tout réafficher', onclick: () => { P.masquees = {}; garder(); dessinerListe(); reglages(); } }) : null));
}
const survol = (el, f) => { const b = $('#bulle'); const voir = () => { b.replaceChildren(...f()); b.hidden = false; $('#reglages').append(b); const r = el.getBoundingClientRect(), w = b.getBoundingClientRect(); b.style.left = Math.max(8, Math.min(innerWidth - w.width - 8, r.left + r.width / 2 - w.width / 2)) + 'px'; b.style.top = Math.max(8, r.top - w.height - 6) + 'px'; }; el.onpointerenter = el.onfocus = voir; el.onpointerleave = el.onblur = () => { b.hidden = true; }; };
async function pageTokens(e) {
  const att = e.appendChild(h('p', { text: 'Calcul en cours…' })), [C, M] = await Promise.all([appel('consommation'), appel('mesures')]).catch(x => { att.textContent = String(x); return []; }); if (!C || !e.isConnected) return; att.remove();
  if (!C.length) return e.append(h('p', { text: 'Aucun token pour le moment. Envoie un premier message, puis reviens ici.' }));
  const J = 14, jour = t => new Date(t).setHours(0, 0, 0, 0), auj = new Date(); auj.setHours(0, 0, 0, 0);
  const jours = Array.from({ length: J }, (_, i) => { const d = new Date(auj); d.setDate(d.getDate() - (J - 1 - i)); return { d: d.getTime(), e: 0, l: 0, n: 0 }; }), D = new Map(); let E = 0, L = 0, K = 0;
  for (const [ts, ec, lu, ca, dos] of C) { E += ec || 0; L += lu || 0; K += ca || 0; const j = jours.find(x => x.d === jour(Date.parse(ts))); if (j) { j.e += ec || 0; j.l += lu || 0; j.n++; } const g = D.get(dos) || D.set(dos, { e: 0, l: 0, n: 0 }).get(dos); g.e += ec || 0; g.l += lu || 0; g.n++; }
  const mm = M.filter(m => m.gen > 0), vm = mm.reduce((a, m) => a + (m.mes ?? m.ecrits), 0) / (mm.reduce((a, m) => a + m.gen, 0) / 1000), max = Math.max(...jours.map(j => j.e), 1), pas = 10 ** Math.floor(Math.log10(max)), haut = Math.ceil(max / pas) * pas, fd = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('fr-FR', o);
  e.append(h('p', { text: 'Tout ce que tes IA ont lu et écrit avec Qwen Code, dans l’app et dans le terminal.' }),
    h('div.chiffres', {}, h('div', {}, h('small', { text: 'Tokens écrits, au total' }), h('b', { text: nb(E), title: nb(E) })), h('div', {}, h('small', { text: 'Tokens lus' }), h('b', { text: court(L), title: nb(L) }), h('small', { text: `${Math.round(K / (L || 1) * 100)} % déjà en mémoire` })), h('div', {}, h('small', { text: 'Vitesse moyenne' }), h('b', { text: mm.length ? vit(vm) + ' t/s' : '—' }), h('small', { text: mm.length ? 'dans cette app' : 'après ton premier message' }))),
    h('h3', { text: `Tokens écrits par jour, ${J} derniers jours` }));
  const g = h('div.graphe', { role: 'group', 'aria-label': 'Tokens écrits par jour' }); for (const j of jours) { const b = h('button', { 'aria-label': `${fd(j.d)} : ${nb(j.e)} tokens écrits` }, h('i', { style: `height:${j.e ? Math.max(2, j.e / haut * 100) : 0}%` })); survol(b, () => [h('b', { text: nb(j.e) + ' tokens écrits' }), `${fd(j.d, { weekday: 'long', day: 'numeric', month: 'long' })} · ${nb(j.n)} appels`]); g.append(b); }
  const table = (t, R) => h('table.donnees', {}, h('thead', {}, h('tr', {}, t.map(x => h('th', { text: x })))), h('tbody', {}, R.map(r => h('tr', {}, r.map(x => h('td', { text: x }))))));
  e.append(h('div', { style: 'position:relative' }, h('span.repere', { text: court(haut) }), h('span.repere', { text: court(haut / 2), style: 'top:78px' }), g), h('div.axe', {}, h('span', { text: fd(jours[0].d) }), h('span', { text: 'Aujourd’hui' })), h('h3', { text: 'Par dossier' }), table(['Dossier', 'Écrits', 'Lus', 'Appels'], [...D].sort((a, b) => b[1].e - a[1].e).slice(0, 12).map(([d, x]) => [d === S.DISC ? 'Discussions' : base(d), nb(x.e), court(x.l), nb(x.n)])),
    h('details', { style: 'margin-top:20px' }, h('summary', { text: 'Voir les jours en tableau', style: 'cursor:pointer;color:var(--texte-2);margin-bottom:8px' }), table(['Jour', 'Écrits', 'Lus', 'Appels'], jours.filter(j => j.n).map(j => [fd(j.d), nb(j.e), court(j.l), nb(j.n)]))));
}
async function pageMemoire(e) {
  const z = e.appendChild(h('div', { text: 'Mesure en cours…' }));
  while (e.isConnected && $('#reglages').open) {
    const m = await appel('memoire').catch(x => (z.textContent = String(x), null)); if (!m) return; const l = (n, d, v) => h('div.reglage', {}, h('div', {}, n, h('small', { text: d })), h('b', { text: v })), j = (n, u, t) => h('div', { style: 'margin:0 0 18px' }, h('div', { style: 'display:flex;justify-content:space-between' }, h('span', { text: n }), h('span', { text: `${mo(u)} sur ${mo(t)}` })), h('div.jauge', {}, h('i', { style: `width:${u / t * 100}%` })));
    z.replaceChildren(j('RAM du PC', m.total - m.libre, m.total), m.gpu?.length === 2 ? j('Carte graphique', ...m.gpu) : '', l('GrenCode', 'L\u2019app et sa fenêtre', mo(m.app)), l('Qwen Code', m.node ? 'Se ferme 45 secondes après la dernière demande' : 'Au repos : fermé, il ne prend rien', mo(m.node)), l('Modèle', 'Surtout du cache disque, que le PC peut reprendre', mo(m.modele)));
    await new Promise(r => setTimeout(r, 3000));
  }
}
function pageTouches(e) { e.append(h('div.touches', {}, [['Entrée', 'Envoyer, même pendant que l’IA travaille'], ['Tab', 'Accepter le message proposé, dans la barre vide'], ['Maj + Entrée', 'Aller à la ligne'], ['Échap', 'Arrêter la réponse en cours'], ['Ctrl + N', 'Nouvelle session'], ['Ctrl + K', 'Rechercher une discussion'], ['Ctrl + L', 'Ouvrir le navigateur'], ['Ctrl + Maj + D', 'Voir les modifications'], ['Ctrl + Maj + F', 'Voir les fichiers'], ['Ctrl + ²', 'Ouvrir le terminal'], ['Ctrl + ;', 'Poser une question annexe'], ['Ctrl + Maj + B', 'Voir les tâches en arrière-plan'], ['Ctrl + B', 'Afficher ou masquer les discussions'], ['Ctrl + J', 'Afficher ou masquer les détails'], ['Ctrl + V', 'Coller une image copiée'], ['Ctrl + ,', 'Ouvrir les paramètres']].flatMap(([k, t]) => [h('span', {}, h('kbd', { text: k })), h('span', { text: t })]))); }

// ---------- Événements ----------
document.querySelectorAll('[data-i]').forEach(e => e.insertAdjacentHTML('afterbegin', ico(e.dataset.i)));
$('#ajouter').innerHTML = ico('plus') + 'Ajouter un dossier<span class="vide"></span>' + ico('chevron', 'bout');
const etroit = () => innerWidth <= 820, cache = () => etroit() ? !document.body.classList.contains('ouvert') : P.replie, plier = () => { if (etroit()) return document.body.classList.toggle('ouvert'); P.replie = !P.replie; garder(); apparence(); }, chercher = () => { if (cache()) plier(); $('.recherche').hidden = false; $('#cherche').focus(); }, details = () => { if (innerWidth <= 1120) { P.details = true; document.body.classList.toggle('force-details'); } else { P.details = !P.details; garder(); } apparence(); dessinerDetails(); };
document.querySelectorAll('.plier').forEach(b => b.onclick = plier); $('#voir-details').onclick = details; $('#voir-taches').onclick = () => volet.ouvrir('taches'); $('#ajouter').onclick = choisirDossier; $('#rechercher').onclick = chercher;
document.querySelectorAll('[data-page]').forEach(b => b.onclick = () => reglages(b.dataset.page)); $('#nouveau').onclick = () => nouvelle();
$('#cherche').oninput = dessinerListe; $('#cherche').onblur = () => { if (!$('#cherche').value) $('.recherche').hidden = true; }; $('#cherche').onkeydown = e => { if (e.key === 'Escape') { $('#cherche').value = ''; $('#cherche').blur(); dessinerListe(); } };
$('#avant').onclick = () => voyager(S.passe, S.futur); $('#apres').onclick = () => voyager(S.futur, S.passe);
$('#general').onclick = e => menu(e.currentTarget, [['Nouvelle session', 'Ctrl + N', () => nouvelle()], ['Ajouter un dossier', '', choisirDossier], null, ['Paramètres', 'Ctrl + ,', () => reglages('general')], ['Raccourcis clavier', '', () => reglages('touches')], null, ['Quitter', '', () => T.window.getCurrentWindow().close()]]);
document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => T.window.getCurrentWindow()[b.dataset.f]().catch(x => dire(String(x))));
document.querySelectorAll('.bascule button').forEach(b => b.onclick = () => { if (P.vue === b.dataset.vue) return; P.vue = b.dataset.vue; garder(); const s = S.liste.find(x => (x.dossier === S.DISC) === (P.vue === 'chat') && S.conv.get(x.id)?.tour); s ? ouvrir(s.id) : nouvelle(); });
$('#saisie').onsubmit = e => { e.preventDefault(); cur().tour && !$('#texte').value.trim() && !S.pieces.length ? arreter() : envoyer(); };
$('#texte').oninput = ajuster; $('#texte').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); envoyer(); } };
$('#texte').onpaste = async e => { const f = [...e.clipboardData?.files || []].find(f => f.type.startsWith('image/')); if (!f) return; e.preventDefault(); try { S.pieces.push(await appel('image_enregistrer', { octets: [...new Uint8Array(await f.arrayBuffer())], ext: { 'image/jpeg': 'jpg' }[f.type] || f.type.split('/')[1] })); pieces(); } catch (x) { dire(String(x)); } };
const joindre = async () => { const f = await T.dialog.open({ multiple: true, title: 'Joindre des fichiers', defaultPath: cur().dossier || undefined }).catch(e => dire(String(e))); if (f) { S.pieces.push(...[f].flat()); pieces(); } };
const joindreChemin = f => { if (!S.pieces.includes(f)) S.pieces.push(f); pieces(); $('#texte').focus(); };
// Fichiers écrits par l'IA dans cette session, pour les dossiers sans Git.
function modifsSession() {
  const f = new Map(); for (const t of cur()?.tours || []) for (const i of t.items) if (modif(i) && i.ok !== false) { const d = differences(i.args), c = i.args.file_path || '?', a = f.get(c) || { chemin: c, etat: 'modifié', plus: 0, moins: 0, diff: [] }; a.plus += d.plus; a.moins += d.moins; a.diff.push('@@ modification @@', ...d.l.map(([x, l]) => (x === 'aj' ? '+' : x === 're' ? '-' : ' ') + l)); f.set(c, a); }
  return [...f.values()].map(x => ({ ...x, diff: x.diff.join('\n') }));
}
volet = creerVolet({ P, h, ico, md, colorer, appel, dire, garder, menu, copier, modifsSession, ecouter: T.event.listen, dossier: () => cur()?.dossier, session: () => S.id, tours: () => cur()?.tours || [], occupee: () => !!cur()?.tour, ia: () => iaChoisie() && P.ia, propositions: () => P.suites !== false, agents, compter: noterTaches, decrire, preparer: async t => { if (!await pret(t) && !t.coupe) throw await raisonEchec(); }, versPrincipale: t => { const x = $('#texte'); x.value = [x.value.trim(), t].filter(Boolean).join('\n\n'); ajuster(); x.focus(); }, montrerImage: joindreChemin, joindre: joindreChemin });
$('#joindre').onclick = e => menu(e.currentTarget, [['Joindre un fichier ou une image', 'Tu peux aussi le glisser ici', joindre], ['Navigateur intégré', 'Ton IA peut l’ouvrir et s’y déplacer', () => volet.ouvrir('nav')], ['Conversation annexe', 'Une question à part, sans rien ajouter ici', () => volet.ouvrir('annexe')], null, ['Connecteurs MCP', 'Donner d’autres outils à ton IA', () => reglages('mcp')]]);
T.event.listen('tauri://drag-enter', () => $('#saisie').classList.add('depot')); T.event.listen('tauri://drag-leave', () => $('#saisie').classList.remove('depot'));
T.event.listen('tauri://drag-drop', e => { $('#saisie').classList.remove('depot'); S.pieces.push(...e.payload.paths || []); pieces(); });
$('#centre').addEventListener('pointerdown', () => document.body.classList.remove('ouvert')); $('#fil').onscroll = () => { $('#bas').hidden = enBas(); }; $('#bas').onclick = () => versBas();
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (a) { e.preventDefault(); appel('ouvrir', { cible: a.href }).catch(x => dire(String(x))); }
  const b = e.target.closest('[data-copier]'); if (b) { copier(b.closest('.code').querySelector('code').textContent); b.textContent = 'Copié'; setTimeout(() => b.textContent = 'Copier', 1500); }
});
document.addEventListener('keydown', e => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.body.classList.add('clavier'); }, true);
document.addEventListener('pointerdown', e => { document.body.classList.remove('clavier'); const m = $('#menu'); if (!m.hidden && !m.contains(e.target) && !m._a?.contains(e.target)) m.hidden = true; });
document.addEventListener('keydown', e => {
  const m = $('#menu'); if (!m.hidden) { const B = [...m.querySelectorAll('button')], i = B.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); B[(i + (e.key === 'ArrowDown' ? 1 : -1) + B.length) % B.length].focus(); } if (e.key === 'Escape') { e.preventDefault(); fermerMenu(); } return; }
  if ($('#reglages').open) return;
  if (e.ctrlKey && !e.altKey && (e.key === '²' || e.key === ';' || (e.shiftKey && 'dfb'.includes(e.key.toLowerCase())))) { e.preventDefault(); return volet.basculer({ '²': 'terminal', ';': 'annexe', d: 'modifs', f: 'fichiers', b: 'taches' }[e.key.toLowerCase()]); }
  if (e.target.closest?.('.terminal')) return; // le terminal garde ses propres raccourcis
  if (e.key === 'Escape' && cur()?.tour) { e.preventDefault(); return arreter(); } if (!e.ctrlKey || e.altKey || e.shiftKey) return;
  const f = { n: () => nouvelle(), k: chercher, l: () => { volet.ouvrir('nav'); volet.nav.focus(); }, b: plier, j: details, ',': () => reglages() }[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); }
});
$('#reglages').onclick = e => { if (e.target === $('#reglages')) $('#reglages').close(); };

// ---------- Démarrage ----------
const [etat, disc] = await Promise.all([appel('etat_lire'), appel('dossier_discussions')]); Object.assign(P, etat); S.DISC = disc; apparence(); dessinerModele();
await actualiser(); nouvelle(); etatMoteur(); setInterval(() => { if (!document.hidden && S.moteur.etat !== 'charge') etatMoteur(); }, 10000); T.core.invoke('pret'); addEventListener('focus', actualiser);
const annoncer = () => chercherMaj(outils).then(m => { const b = $('#maj'); b.hidden = !m?.disponible; }).catch(() => {}); setTimeout(annoncer, 4000); setInterval(annoncer, 216e5); $('#maj').onclick = () => reglages('maj');
