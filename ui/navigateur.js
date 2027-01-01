// Onglet « Navigateur ». La page est une vraie vue WebKit posée par Rust sur la zone #nav-page.
export function creerNavigateur({ h, ico, appel, dire, ecouter, montrerImage, demander, renommer }) {
  const $ = s => document.querySelector(s), panneau = h('div.nav');
  let ouvert = false, telephone = false, fige = false, etat = { url: '', erreur: '', charge: false }, avant = '';
  const bouton = (i, titre, onclick) => h('button.icone', { type: 'button', html: ico(i), title: titre, 'aria-label': titre, onclick });
  const agir = action => appel('nav_action', { action }).catch(e => dire(String(e)));
  const champ = h('input', { type: 'text', spellcheck: 'false', placeholder: 'localhost:3000', 'aria-label': 'Adresse de la page' });
  const recharge = bouton('recharge', 'Recharger', () => agir(etat.charge ? 'stop' : 'recharge'));
  const tel = bouton('telephone', 'Largeur d\u2019un téléphone', () => taille(!telephone));
  const page = h('div', { id: 'nav-page' }), message = h('div.nav-message'), ruban = h('div.nav-ia', { hidden: '', text: 'Ton IA utilise cette page' });
  page.append(message);
  panneau.append(h('form.nav-barre', { onsubmit: e => { e.preventDefault(); aller(champ.value); } },
    bouton('gauche', 'Page précédente', () => agir('retour')), bouton('droite', 'Page suivante', () => agir('avance')), recharge, champ, tel,
    bouton('photo', 'Montrer cette page à l\u2019IA', () => appel('nav_photo').then(montrerImage, e => dire(String(e)))),
    bouton('externe', 'Ouvrir dans ton navigateur habituel', () => etat.url && appel('ouvrir', { cible: etat.url }).catch(e => dire(String(e))))), ruban, page);

  function placer() {
    const r = page.getBoundingClientRect(), m = $('#menu'), b = m.getBoundingClientRect();
    const sousMenu = !m.hidden && b.right > r.left && b.bottom > r.top && b.top < r.bottom;
    const l = Math.round(telephone ? Math.min(390, r.width) : r.width), v = { x: Math.round(r.left + (r.width - l) / 2), y: Math.round(r.top), l, h: Math.round(r.height), visible: ouvert && !!etat.url && !etat.erreur && !fige && !sousMenu && !$('#reglages').open };
    const cle = JSON.stringify(v); if (cle === avant) return; avant = cle; appel('nav_placer', v).catch(() => {});
  }
  function dessiner() {
    if (document.activeElement !== champ) champ.value = etat.url || '';
    recharge.innerHTML = ico(etat.charge ? 'croix' : 'recharge'); recharge.title = etat.charge ? 'Arrêter' : 'Recharger'; recharge.setAttribute('aria-label', recharge.title);
    if (etat.erreur) message.replaceChildren(h('b', { text: 'La page ne s\u2019ouvre pas' }), h('p', { text: etat.erreur }), h('button.bouton', { type: 'button', text: 'Réessayer', onclick: () => aller(etat.url) }));
    else if (etat.url) message.replaceChildren(); else accueil();
    renommer(etat.titre || (etat.url ? etat.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : 'Navigateur'));
    tel.setAttribute('aria-pressed', String(telephone)); placer();
  }
  // Page vide : les serveurs déjà lancés sur ce PC, à ouvrir d'un clic.
  let accueilVu = 0;
  async function accueil() {
    const n = ++accueilVu, l = await appel('serveurs').catch(() => []); if (n !== accueilVu || etat.url) return;
    message.replaceChildren(...l.map(s => h('button.serveur', { type: 'button', onclick: () => aller('127.0.0.1:' + s.port) }, h('span', { html: ico('serveur'), style: 'display:flex' }), h('span', { text: s.nom }), h('span.vide'), h('em', { text: ':' + s.port }), h('span.lire', { html: ico('lecture') }))),
      h('p', { text: l.length ? 'Serveurs lancés sur ton PC. Ton IA peut aussi ouvrir une page et la tester.' : 'Lance un serveur pour voir ton site, ou tape une adresse. Ton IA peut aussi ouvrir une page et la tester : elle clique seulement sur les sites de ce PC.' }));
  }
  function montre(v) { ouvert = v; if (v) { dessiner(); if (!etat.url) setTimeout(() => champ.focus(), 30); } else placer(); }
  function ferme() { ouvert = false; etat = { url: '', erreur: '', charge: false }; placer(); avant = ''; agir('fermer'); }
  async function aller(url) { if (!url.trim()) return; demander(); champ.blur(); try { await appel('nav_aller', { url }); } catch (e) { dire(String(e)); } }
  function taille(t) { telephone = t; dessiner(); }

  let fin; ecouter('navigateur', ({ payload: p }) => {
    etat = p; if (p.ouvrir) demander(); if (p.ia) { ruban.hidden = false; clearTimeout(fin); fin = setTimeout(() => { ruban.hidden = true; }, 4000); } if (ouvert) dessiner();
  });
  ecouter('navigateur-taille', ({ payload }) => { demander(); taille(payload); });
  new ResizeObserver(placer).observe(page); addEventListener('resize', placer);
  for (const e of [$('#menu'), $('#reglages')]) new MutationObserver(placer).observe(e, { attributes: true, attributeFilter: ['hidden', 'open', 'style'] });
  // fige : cache la page pendant qu'on redimensionne le panneau, sinon elle capte la souris.
  return { el: panneau, montre, ferme, aller, fige: v => { fige = v; placer(); }, focus: () => { champ.focus(); champ.select(); } };
}
