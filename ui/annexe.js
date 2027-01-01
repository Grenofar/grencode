// Conversation annexe : une question à côté de la session principale, sans rien y ajouter.
// Recopier toute la session obligerait une IA locale à tout relire (52 s mesurées pour une petite session).
// On lui donne un résumé de l'état de la session ; elle lit elle-même les fichiers s'il lui manque un détail.
import { separerSuite, suiteDe, brancherSuite } from './suite.js';
const CONSIGNE = '[Conversation annexe. La personne te pose une question à côté de la session principale, qui continue sans toi. Réponds en quelques phrases, dans sa langue. Tu peux lire les fichiers du projet, mais tu ne modifies rien et tu ne lances rien. ';
const couper = (t, n) => { t = (t || '').trim(); return t.length > n ? t.slice(0, n) + ' […]' : t; };
const unique = l => [...new Set(l.filter(Boolean))];

/// L'état de la session en quelques lignes : demandes, fichiers modifiés, commandes et réponses. Les plus récentes d'abord gardées.
export function resumer(tours, dossier = '', max = 9000) {
  const court = f => (f || '').startsWith(dossier + '/') ? f.slice(dossier.length + 1) : f;
  const blocs = tours.map(t => {
    const O = t.items.filter(i => i.k === 'outil' && i.ok !== false), noms = f => unique(O.filter(f).map(i => court(i.args?.file_path || i.args?.absolute_path)));
    const ecrits = noms(i => i.nom === 'edit' || i.nom === 'write_file'), lus = noms(i => i.nom === 'read_file').filter(f => !ecrits.includes(f)), faits = unique(O.filter(i => i.nom === 'run_shell_command').map(i => couper(i.args?.description || i.args?.command, 90)));
    const textes = t.items.filter(i => i.k === 'texte').map(i => separerSuite(i.t).texte).filter(Boolean), erreur = t.items.find(i => i.k === 'erreur');
    return [`Demande : ${couper(t.demande, 700)}`, ecrits.length && `Fichiers modifiés : ${ecrits.slice(-12).join(', ')}`, lus.length && `Fichiers lus : ${lus.slice(-12).join(', ')}`, faits.length && `Commandes : ${faits.slice(-8).join(' ; ')}`, erreur && `Erreur : ${couper(erreur.t, 300)}`,
      t.fini ? `Réponse : ${couper(textes.at(-1), 1100) || 'aucune'}` : `Encore en cours.${textes.length ? ' Dernier message : ' + couper(textes.at(-1), 500) : ''}`].filter(Boolean).join('\n');
  });
  const gardes = []; let n = 0, i = blocs.length - 1;
  for (; i >= 0 && (n + blocs[i].length <= max || !gardes.length); i--) { gardes.unshift(blocs[i]); n += blocs[i].length; }
  if (i >= 0) gardes.unshift(`Première demande : ${couper(tours[0].demande, 400)}\n(${i + 1} échange${i ? 's' : ''} plus ancien${i ? 's' : ''} non repris ici)`);
  return gardes.join('\n\n');
}
/// Le message envoyé à l'IA. « avant » est l'état déjà donné : inutile de le répéter s'il n'a pas changé.
export function message(question, etat, avant) {
  if (avant === undefined) return `${CONSIGNE}${etat ? 'Voici où en est la session principale.]\n' + etat : 'La session principale n\u2019a pas encore commencé.]'}\n[Fin du résumé]\n\n${question}`;
  return etat === avant ? question : `[La session principale a avancé. Son nouvel état :]\n${etat}\n[Fin du résumé]\n\n${question}`;
}

export function creerAnnexe({ h, ico, md, appel, dire, ecouter, decrire, session, dossier, tours, occupee, ia, preparer, versPrincipale, propositions }) {
  const toutes = new Map(), fil = h('div.annexe-fil'), page = h('div.volet-page', {}, fil), champ = h('textarea', { rows: '1', 'aria-label': 'Question annexe', placeholder: 'Pose une question à côté' });
  const envoi = h('button.icone.envoi', { type: 'submit' }), touche = h('button.touche-tab', { type: 'button', text: 'Tab', title: 'Accepter la proposition', 'aria-label': 'Accepter la proposition' }), form = h('form.annexe-saisie', {}, champ, touche, envoi), sousTitre = h('span.long'), neuf = h('button.icone', { type: 'button', html: ico('nouveau'), title: 'Recommencer à zéro', 'aria-label': 'Recommencer à zéro' });
  const el = h('div.volet-vue', {}, h('div.volet-tete', {}, sousTitre, h('span.vide'), neuf), page, form); let prevu = 0, affichee = null;
  const courante = () => { const s = session(); if (!s) return null; if (!toutes.has(s)) toutes.set(s, { id: crypto.randomUUID(), neuve: true, echanges: [], etat: undefined, brouillon: '' }); return toutes.get(s); };
  const active = a => a?.echanges.find(e => !e.fini);

  // ---------- Dessin ----------
  function dessinEchange(e) {
    const corps = [], lignes = e.items.filter(i => i.k === 'outil').map(i => decrire(i.nom, i.args).slice(1).filter(Boolean).join(' '));
    if (lignes.length) corps.push(h('div.annexe-etapes', { text: unique(lignes).slice(-4).join(', ') }));
    const texte = e.items.filter(i => i.k === 'texte').map(i => separerSuite(i.t).texte).filter(x => x.trim()).join('\n\n');
    if (texte) corps.push(h('div.md.bloc', { html: md(texte) }));
    if (e.erreur) corps.push(h('div.erreur', { role: 'alert', text: e.erreur }));
    if (!e.fini) corps.push(h('div.bilan.vif', {}, h('span.quatre', { html: '<i></i>'.repeat(4) }), h('span', { text: !texte && occupee() && e.etape === 'Lecture' ? 'Attend que l\u2019IA finisse son action en cours' : e.etape })));
    else if (texte) corps.push(h('div.bilan', {}, h('button.bouton', { type: 'button', text: 'Envoyer à la session principale', title: 'Place cette réponse dans ton prochain message', onclick: () => versPrincipale(texte) })));
    return h('article.tour', {}, h('div.demande', { text: e.question }), corps);
  }
  function dessiner() {
    const a = courante(), bas = page.scrollHeight - page.scrollTop - page.clientHeight < 60;
    if (a !== affichee) { if (affichee) affichee.brouillon = champ.value; affichee = a; champ.value = a?.brouillon || ''; }
    sousTitre.textContent = 'Rien n\u2019est ajouté à la session principale'; neuf.hidden = !a?.echanges.length; champ.disabled = !a || !dossier();
    if (!a?.echanges.length) fil.replaceChildren(h('div.volet-vide', {}, h('p', { text: dossier() ? 'Pose une question sans déranger le travail en cours. L\u2019IA sait où en est la session et peut lire les fichiers, mais elle ne modifie rien.' : 'Choisis un dossier d\u2019abord.' })));
    else { fil.replaceChildren(...a.echanges.map(dessinEchange)); if (bas) page.scrollTop = page.scrollHeight; }
    boutonEnvoi();
  }
  const bientot = a => { if (a === courante() && el.isConnected && !prevu) prevu = setTimeout(() => { prevu = 0; dessiner(); }, 90); };
  const voirSuite = brancherSuite(champ, touche, { proposer: () => { const e = courante()?.echanges.at(-1); return propositions() && e?.fini && !e.erreur ? suiteDe(e.items) : ''; }, accepter: () => ajuster() });
  function boutonEnvoi() { champ.placeholder = voirSuite() || 'Pose une question à côté'; const e = active(courante()), plein = champ.value.trim(); envoi.innerHTML = ico(e ? 'stop' : 'fleche'); envoi.disabled = !e && !plein; envoi.classList.toggle('pret', !e && !!plein); envoi.classList.toggle('stop', !!e); envoi.title = e ? 'Arrêter' : 'Envoyer (Entrée)'; envoi.setAttribute('aria-label', envoi.title); }

  // ---------- Dialogue ----------
  async function demander(a, question) {
    const e = { question, items: [], etape: 'Démarrage', fini: false }; a.echanges.push(e); dessiner(); page.scrollTop = page.scrollHeight;
    try {
      const d = dossier(), etat = resumer(tours(), d), texte = message(question, etat, a.etat);
      await preparer(e); if (e.coupe) return finir(a, e);
      e.etape = 'Lecture'; bientot(a); e.parti = true;
      await appel('envoyer', { session: a.id, dossier: d, texte, reprise: !a.neuve, mode: 'default', ia: ia(), annexe: true }); a.neuve = false; a.etat = etat;
    } catch (x) { if (!e.coupe) e.erreur = String(x); finir(a, e); }
  }
  function finir(a, e) { e.fini = true; if (e.coupe && !e.erreur) e.items.push({ k: 'texte', t: '*Arrêté.*' }); bientot(a); }
  function arreter(a, e) { e.coupe = true; e.etape = 'Arrêt'; bientot(a); if (e.parti) appel('controler', { session: a.id, message: { type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'interrupt' } } }).catch(() => finir(a, e)); }
  function recevoir(a, e, d) {
    const dern = e.items.at(-1);
    if (d.type === 'stream_event' && !d.parent_tool_use_id) {
      const v = d.event;
      if (v.type === 'content_block_start' && v.content_block.type !== 'tool_use') e.items.push({ k: v.content_block.type === 'thinking' ? 'pense' : 'texte', t: '' });
      else if (v.type === 'content_block_delta' && dern && dern.k !== 'outil') { dern.t += v.delta.text ?? v.delta.thinking ?? ''; if (!e.coupe) e.etape = dern.k === 'pense' ? 'Réflexion' : 'Écriture'; }
    } else if (d.type === 'assistant' && !d.parent_tool_use_id) { for (const b of d.message.content || []) if (b.type === 'tool_use') { e.items.push({ k: 'outil', nom: b.name, args: b.input }); if (!e.coupe) e.etape = 'Lit le projet'; } }
    else if (d.type === 'result') { if (d.is_error && !e.coupe) e.erreur = d.error?.message || d.result || 'La question a échoué.'; finir(a, e); }
  }
  ecouter('qwen', ({ payload: p }) => {
    const a = [...toutes.values()].find(a => a.id === p.session), e = active(a); if (!e) return;
    if (p.fin) { if (!e.parti) return; if (!e.coupe) e.erreur = 'Qwen Code s\u2019est arrêté.' + (p.erreur ? '\n' + p.erreur : ''); finir(a, e); return; }
    for (const l of p.lignes) { try { recevoir(a, e, JSON.parse(l)); } catch (x) { console.error(x); } if (e.fini) break; }
    bientot(a);
  });

  const ajuster = () => { champ.style.height = 'auto'; if (champ.value && champ.clientWidth) champ.style.height = Math.min(160, champ.scrollHeight) + 'px'; boutonEnvoi(); };
  champ.oninput = ajuster;
  champ.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } if (e.key === 'Escape') { e.stopPropagation(); const a = courante(), x = active(a); if (x) arreter(a, x); } };
  form.onsubmit = ev => {
    ev.preventDefault(); const a = courante(), e = active(a), q = champ.value.trim(); if (!a) return; if (e) return q ? dire('Attends la réponse à ta première question.') : arreter(a, e); if (!q) return;
    if (!ia()) return dire('Ajoute d\u2019abord une IA.'); champ.value = ''; a.brouillon = ''; ajuster(); demander(a, q);
  };
  neuf.onclick = () => { const a = courante(), e = active(a); if (e) arreter(a, e); affichee = null; toutes.delete(session()); dessiner(); champ.focus(); };
  return { el, actualise: dessiner, montre: v => { if (v) { dessiner(); champ.focus(); } }, ferme() {}, occupee: () => [...toutes.values()].some(active) };
}
