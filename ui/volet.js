// Panneau de droite à onglets : modifications, navigateur, fichiers, terminaux, conversation annexe et tâches.
import { creerNavigateur } from './navigateur.js';
import { creerAnnexe } from './annexe.js';
import { creerTaches } from './taches.js';

export function creerVolet(o) {
  const { P, h, ico, md, colorer, appel, dire, menu, garder, ecouter, dossier, modifsSession, joindre } = o;
  const $ = s => document.querySelector(s), volet = $('#volet'), barre = $('#onglets'), corps = $('#volet-corps');
  const base = p => (p || '').split('/').filter(Boolean).pop() || '';
  const poids = n => n > 1048576 ? (n / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo' : n > 1024 ? Math.round(n / 1024) + ' Ko' : n + ' o';
  const bouton = (i, titre, onclick) => h('button.icone', { type: 'button', html: ico(i), title: titre, 'aria-label': titre, onclick });
  let onglets = [], actif = null, ouvert = false, plein = false, numero = 0, ici = null;

  // ---------- Modifications ----------
  const lignesDiff = d => h('pre.diff', {}, d.split('\n').slice(0, 2500).map(l => h('span' + (l[0] === '+' ? '.aj' : l[0] === '-' ? '.re' : l.startsWith('@@') ? '.zone' : ''), { text: l[0] === '-' ? '−' + l.slice(1) : l.startsWith('@@') ? l.replace(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?/, 'ligne $1  ').replace(/^@@ (.*) @@$/, '$1') : l || ' ' })));
  function vueModifs() {
    const tete = h('div.volet-tete'), liste = h('div.volet-page'), el = h('div.volet-vue', {}, tete, liste), plies = new Map(); let n = 0;
    async function actualise() {
      const moi = ++n, d = dossier(), m = d ? await appel('modifications', { dossier: d }).catch(e => ({ erreur: String(e), fichiers: [] })) : { fichiers: [] }; if (moi !== n) return;
      const F = m.git ? m.fichiers : modifsSession(), plus = F.reduce((a, f) => a + f.plus, 0), moins = F.reduce((a, f) => a + f.moins, 0), haut = liste.scrollTop;
      tete.replaceChildren(h('span', { text: !F.length ? 'Aucune modification' : `${F.length} fichier${F.length > 1 ? 's' : ''}` }), F.length ? h('span.plusmoins', { html: `<span class="plus1">+${plus}</span> <span class="moins1">−${moins}</span>` }) : '', h('span.vide'), bouton('recharge', 'Actualiser', actualise));
      liste.replaceChildren(...(F.length ? F.map(f => {
        const ouverte = plies.get(f.chemin) ?? (F.length < 6 && f.plus + f.moins < 300), nom = base(f.chemin), b = h('button.fichier-modif', { type: 'button', 'aria-expanded': String(ouverte), title: f.chemin }, h('span', { html: ico('chevron', 'bout'), style: 'display:contents' }), h('span.long', {}, nom, h('em', { text: f.chemin.includes('/') ? '  ' + f.chemin.slice(0, -nom.length - 1) : '' })), f.etat !== 'modifié' ? h('em', { text: f.etat }) : null, h('span.plusmoins', { html: `<span class="plus1">+${f.plus}</span> <span class="moins1">−${f.moins}</span>` }));
        const bloc = h('section', {}, b); const voir = v => { plies.set(f.chemin, v); b.setAttribute('aria-expanded', String(v)); if (v && !bloc.children[1]) bloc.append(lignesDiff(f.diff)); else if (!v) bloc.children[1]?.remove(); };
        b.onclick = () => voir(b.getAttribute('aria-expanded') !== 'true'); if (ouverte) bloc.append(lignesDiff(f.diff)); return bloc;
      }) : [h('div.volet-vide', {}, h('p', { text: m.erreur || (!d ? 'Choisis un dossier pour voir ses modifications.' : m.git ? 'Tout est enregistré dans Git. Les prochains changements apparaîtront ici.' : 'Les fichiers modifiés par ton IA apparaîtront ici. Ce dossier n\u2019est pas un dépôt Git.') }))]));
      liste.scrollTop = haut;
    }
    return { el, actualise, montre: v => v && actualise(), ferme() {} };
  }

  // ---------- Fichiers ----------
  function vueFichiers() {
    const arbre = h('div.arbre', { role: 'tree', 'aria-label': 'Fichiers du projet' }), vue = h('div.apercu'), el = h('div.volet-vue.fichiers', {}, arbre, vue), deplies = new Set(['']); let choisi = '', pour = null, n = 0;
    async function branche(chemin, niveau) {
      const L = await appel('fichiers_lister', { dossier: pour, chemin }), r = [];
      for (const f of L) {
        const c = chemin ? chemin + '/' + f.nom : f.nom, plie = !deplies.has(c);
        r.push(h('button.noeud' + (c === choisi ? '.active' : ''), { type: 'button', role: 'treeitem', title: c, style: `padding-left:${9 + niveau * 15}px`, ...(f.dossier ? { 'aria-expanded': String(!plie) } : {}), onclick: () => { if (f.dossier) { plie ? deplies.add(c) : deplies.delete(c); dessiner(); } else lire(c); } }, h('span', { html: ico(f.dossier ? plie ? 'dossier' : 'ouvert' : 'lire'), style: 'display:flex' }), h('span', { text: f.nom })));
        if (f.dossier && !plie) r.push(...await branche(c, niveau + 1).catch(() => []));
      }
      return r;
    }
    async function dessiner() {
      const moi = ++n; if (pour !== dossier()) { pour = dossier(); deplies.clear(); deplies.add(''); choisi = ''; vide(); }
      if (!pour) { arbre.replaceChildren(h('div.volet-vide', {}, h('p', { text: 'Choisis un dossier d\u2019abord.' }))); return; }
      const r = await branche('', 0).catch(e => [h('div.volet-vide', {}, h('p', { text: String(e) }))]); if (moi !== n) return; const haut = arbre.scrollTop; arbre.replaceChildren(...r); arbre.scrollTop = haut;
    }
    const vide = () => vue.replaceChildren(h('div.volet-vide', {}, h('p', { text: 'Choisis un fichier à gauche.' })));
    async function lire(c, code) {
      choisi = c; dessiner(); let f; try { f = await appel('fichier_lire', { dossier: pour, chemin: c }); } catch (e) { return dire(String(e)); } if (choisi !== c) return;
      const ext = c.split('.').pop().toLowerCase(), doc = /^(md|markdown)$/.test(ext), corpsF = f.genre === 'image' ? h('div.image', {}, h('img', { src: f.url, alt: base(c) })) : f.genre === 'binaire' ? h('div.volet-vide', {}, h('p', { text: 'Ce fichier n\u2019est pas du texte.' })) : doc && !code ? h('div.md', { html: md(f.texte) }) : h('div.source', {}, h('pre.numeros', { 'aria-hidden': 'true', text: f.texte.split('\n').map((_, i) => i + 1).join('\n') }), h('pre', { html: colorer(f.texte, ext) }));
      vue.replaceChildren(h('div.volet-tete', {}, h('span.long', { text: base(c), title: c }), h('em', { text: poids(f.taille) + (f.coupe ? ', début seulement' : '') }), h('span.vide'), doc ? h('button.bouton', { type: 'button', text: code ? 'Aperçu' : 'Code', onclick: () => lire(c, !code) }) : null, bouton('trombone', 'Joindre au message', () => joindre(f.complet))), h('div.volet-page', {}, corpsF));
    }
    vide(); return { el, actualise: dessiner, montre: v => v && dessiner(), ferme() {} };
  }

  // ---------- Terminal ----------
  const terminaux = new Map();
  ecouter('terminal', ({ payload: p }) => { const t = terminaux.get(p.id); if (!t) return; if (p.fin) { terminaux.delete(p.id); t.fini(); } else t.ecrit(p.t); });
  function vueTerminal(onglet) {
    const id = ++numero, zone = h('div.terminal'), el = h('div.volet-vue', {}, zone); let term, ajuste, file = Promise.resolve(), pret = false;
    const envoyer = t => { file = file.then(() => appel('terminal_ecrire', { id, texte: t })).catch(() => {}); };
    const caler = () => { if (!pret || !zone.clientWidth) return; ajuste.fit(); appel('terminal_taille', { id, colonnes: term.cols, lignes: term.rows }); };
    async function demarrer() {
      if (!$('#css-terminal')) document.head.append(h('link', { id: 'css-terminal', rel: 'stylesheet', href: 'xterm/xterm.css' }));
      const [{ Terminal }, { FitAddon }] = await Promise.all([import('./xterm/xterm.mjs'), import('./xterm/addon-fit.mjs')]), c = getComputedStyle(document.documentElement), v = n => c.getPropertyValue(n).trim(), clair = P.theme === 'clair';
      term = new Terminal({ fontFamily: 'monospace', fontSize: 13, lineHeight: 1.2, cursorBlink: true, scrollback: 4000, macOptionIsMeta: false,
        theme: { background: v('--fond'), foreground: v('--texte'), cursor: v('--accent'), cursorAccent: v('--fond'), selectionBackground: '#7f6df055', ...(clair ? { black: '#1d1d1d', red: '#bf3239', green: '#1d7d4d', yellow: '#946200', blue: '#1f66cc', magenta: '#7a3fb5', cyan: '#0f7480', white: '#5c5c5c', brightBlack: '#707070', brightRed: '#bf3239', brightGreen: '#1d7d4d', brightYellow: '#946200', brightBlue: '#1f66cc', brightMagenta: '#7a3fb5', brightCyan: '#0f7480', brightWhite: '#1d1d1d' } : { black: '#2b2b2b', red: '#f0787c', green: '#54c08a', yellow: '#f0b429', blue: '#6ea3f5', magenta: '#b9aeff', cyan: '#6cc7d1', white: '#d6d6d6', brightBlack: '#8a8a8a', brightRed: '#ff9a9d', brightGreen: '#7cd8a8', brightYellow: '#ffcb57', brightBlue: '#94bdff', brightMagenta: '#cfc7ff', brightCyan: '#94dde5', brightWhite: '#ffffff' }) } });
      ajuste = new FitAddon(); term.loadAddon(ajuste);
      // Sans carte graphique, WebKit mesure mal les lettres dans un canevas : on force la mesure dans la page.
      const canevas = window.OffscreenCanvas; window.OffscreenCanvas = undefined; try { term.open(zone); } finally { window.OffscreenCanvas = canevas; }
      ajuste.fit(); pret = true;
      term.attachCustomKeyEventHandler(e => { if (e.ctrlKey && e.shiftKey && e.type === 'keydown' && e.key.toLowerCase() === 'c') { const s = term.getSelection(); if (s) o.copier(s); e.preventDefault(); return false; } return !(e.ctrlKey && (e.key === '²' || e.shiftKey)); });
      term.onData(envoyer); term.onTitleChange(t => { onglet.titre = t.split('/').pop().slice(0, 26) || 'Terminal'; dessiner(); });
      terminaux.set(id, { ecrit: t => term.write(t), fini: () => fermer(onglet) });
      try { await appel('terminal_ouvrir', { id, dossier: dossier() || '', colonnes: term.cols, lignes: term.rows }); } catch (e) { term.write(String(e)); }
      new ResizeObserver(() => { clearTimeout(caler.t); caler.t = setTimeout(caler, 60); }).observe(zone); if (actif === onglet) term.focus();
    }
    return { el, montre: v => { if (!v) return; if (!term) demarrer().catch(e => dire('Terminal indisponible : ' + e)); else { caler(); term.focus(); } }, ferme() { terminaux.delete(id); appel('terminal_fermer', { id }); term?.dispose(); } };
  }

  // ---------- Onglets ----------
  const TYPES = {
    modifs: ['Modifications', 'modifs', 'Ctrl + Maj + D', vueModifs], nav: ['Navigateur', 'web', 'Ctrl + L', g => creerNavigateur({ ...o, demander: () => ouvrir('nav'), renommer: t => { if (g.titre !== t) { g.titre = t; dessiner(); } } })],
    fichiers: ['Fichiers', 'dossier', 'Ctrl + Maj + F', vueFichiers], terminal: ['Terminal', 'terminal', 'Ctrl + ²', vueTerminal],
    annexe: ['Conversation annexe', 'bulles', 'Ctrl + ;', () => annexe], taches: ['Tâches en arrière-plan', 'taches', 'Ctrl + Maj + B', () => creerTaches({ ...o, ouvrirSite: u => nav.vue.aller(u) })]
  };
  // Une seule conversation annexe : elle continue de recevoir sa réponse quand l'onglet est fermé.
  const annexe = creerAnnexe(o);
  // Le navigateur existe dès le départ : l'IA peut demander à l'ouvrir à tout moment.
  const nav = { type: 'nav', titre: 'Navigateur' }; nav.vue = TYPES.nav[3](nav);
  const choix = () => Object.entries(TYPES).map(([t, [nom, , touche]]) => [nom, touche, () => ouvrir(t, t === 'terminal')]);
  function dessiner() {
    barre.replaceChildren(...onglets.map(g => h('div.onglet' + (g === actif ? '.actif' : ''), {}, h('button', { type: 'button', role: 'tab', 'aria-selected': String(g === actif), title: g.titre, onclick: () => activer(g), onauxclick: e => e.button === 1 && fermer(g) }, h('span', { html: ico(TYPES[g.type][1]), style: 'display:flex' }), h('span', { text: g.titre })), h('button.fermer-onglet', { type: 'button', html: ico('croix'), 'aria-label': 'Fermer ' + g.titre, onclick: () => fermer(g) }))));
    $('#volet-plein').title = plein ? 'Réduire le panneau' : 'Agrandir le panneau';
  }
  function activer(g) { if (actif && actif !== g) actif.vue.montre(false); actif = g; for (const x of corps.children) x.hidden = true; if (g) { if (!g.vue.el.isConnected) corps.append(g.vue.el); g.vue.el.hidden = false; } $('#volet-accueil')?.remove(); if (!g) corps.append(accueil()); dessiner(); if (g && ouvert) g.vue.montre(true); }
  const accueil = () => h('div.volet-vide', { id: 'volet-accueil' }, h('div.choix-volet', {}, Object.entries(TYPES).map(([t, [nom, i, touche]]) => h('button', { type: 'button', onclick: () => ouvrir(t) }, h('span', { html: ico(i), style: 'display:flex' }), h('span', { text: nom }), h('span.vide'), h('em', { text: touche })))));
  function ouvrir(type, neuf) {
    let g = !neuf && onglets.find(x => x.type === type); const deja = ouvert; ouvert = true; volet.hidden = false; document.body.classList.add('avec-volet'); largeur();
    if (!type) { activer(actif || onglets[0] || null); return; }
    if (!g) { if (type === 'nav') g = nav; else { g = { type, titre: TYPES[type][0] }; g.vue = TYPES[type][3](g); } if (!onglets.includes(g)) onglets.push(g); }
    if (actif !== g || !deja) activer(g); return g;
  }
  function fermer(g) { const i = onglets.indexOf(g); if (i < 0) return; onglets.splice(i, 1); g.vue.montre(false); g.vue.ferme(); g.vue.el.remove(); if (actif === g) { actif = null; if (onglets.length) activer(onglets[Math.min(i, onglets.length - 1)]); else masquer(); } else dessiner(); }
  function masquer() { ouvert = false; plein = false; volet.hidden = true; document.body.classList.remove('avec-volet', 'volet-plein'); actif?.vue.montre(false); }
  const basculer = type => { const a = ouvert && actif?.type === type; a ? masquer() : type === 'terminal' ? ouvrir('terminal') : ouvrir(type); };
  const largeur = () => volet.style.setProperty('--volet-l', Math.round(Math.max(360, Math.min(innerWidth - 560, P.voletLargeur || innerWidth * .44))) + 'px');

  const poignee = $('#volet-poignee'); let glisse = false;
  poignee.onpointerdown = e => { glisse = true; nav.vue.fige(true); poignee.setPointerCapture(e.pointerId); };
  poignee.onpointermove = e => { if (glisse) { P.voletLargeur = innerWidth - e.clientX; largeur(); } };
  poignee.onpointerup = poignee.onpointercancel = () => { if (glisse) { glisse = false; nav.vue.fige(false); garder(); } };
  poignee.onkeydown = e => { const d = { ArrowLeft: 40, ArrowRight: -40 }[e.key]; if (d) { e.preventDefault(); P.voletLargeur = volet.offsetWidth + d; largeur(); garder(); } };
  $('#onglet-plus').onclick = e => menu(e.currentTarget, choix()); $('#volet-masquer').onclick = masquer; $('#voir-volet').onclick = () => ouvrir();
  $('#volet-plein').onclick = () => { plein = !plein; document.body.classList.toggle('volet-plein', plein); dessiner(); };
  addEventListener('resize', () => ouvert && largeur());
  return { ouvrir, basculer, masquer, estOuvert: () => ouvert, nav: nav.vue, annexeOccupee: annexe.occupee,
    // Appelé quand on change de session ou qu'une réponse se termine.
    actualiser() { const d = dossier(); if (ouvert && actif && (d !== ici || actif.type !== 'terminal')) actif.vue.actualise?.(); ici = d; } };
}
