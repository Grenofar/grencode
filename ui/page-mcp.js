export function pageMcp(e, { h, appel, dire, reglages, segments }) {
  const racine = h('div');
  racine.append(h('p', { text: 'Un connecteur MCP donne de nouveaux outils à ton IA : recherche, navigateur, base de données…' }));

  // ---------- Liste des connecteurs ----------
  const liste = h('div');
  async function dessinerListe() {
    liste.replaceChildren();
    try {
      const connecteurs = await appel('mcp_lister');
      if (!connecteurs.length) liste.append(h('div.rien', { text: 'Aucun connecteur pour le moment.' }));
      for (const c of connecteurs) {
        const bouton = h('button.bouton', {
          text: c.actif ? 'Couper' : 'Activer',
          onclick: async () => {
            try {
              await appel('mcp_activer', { nom: c.nom, actif: !c.actif });
              dire('Pris en compte au prochain message.');
              await rouvrir();
            } catch (err) { dire(String(err)); }
          }
        });
        const retirer = h('button.bouton', { text: 'Retirer', onclick: async () => {
          try {
            await appel('mcp_retirer', { nom: c.nom });
            dire('Pris en compte au prochain message.');
            await rouvrir();
          } catch (err) { dire(String(err)); }
        }});
        liste.append(h('div.reglage', {},
          h('div', {},
            c.nom,
            h('small', { text: c.detail })
          ),
          h('div', { style: 'display:flex;gap:6px;flex-shrink:0' }, bouton, retirer)
        ));
      }
    } catch (err) { dire(String(err)); }
  }

  // ---------- Bouton Ajouter ----------
  const actions = h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-top:14px' });
  const ajouter = h('button.bouton', { text: 'Ajouter un connecteur', onclick: () => afficherFormulaire() });
  actions.append(ajouter);
  racine.append(liste, actions);
  const surLePc = h('div'); racine.append(surLePc);
  e.append(racine);

  // ---------- Formulaire ----------
  let formulaire = null;

  async function rouvrir() {
    dessinerListe(); dessinerLocaux();
  }

  // ---------- Connecteurs déjà présents sur le PC ----------
  async function dessinerLocaux() {
    const L = await appel('mcp_locaux').catch(err => { dire(String(err)); return []; });
    surLePc.replaceChildren(...(!L.length ? [] : [h('h3', { text: 'Trouvés sur ton PC' }), h('p', { text: 'Déclarés dans une autre app ou dans un de tes dossiers. Ils lancent un programme sur ton PC, et en mode YOLO ton IA s\u2019en sert sans demander.' }), ...L.map(c => h('div.reglage', {},
      h('div', { style: 'min-width:0;overflow-wrap:anywhere' }, c.nom, h('small', { text: `${c.source} · ${c.detail}${c.cles.length ? ' · avec sa clé ' + c.cles.join(', ') : ''}` })),
      c.introuvable ? h('small', { text: 'Programme introuvable', style: 'flex-shrink:0' }) : h('button.bouton', { type: 'button', text: 'Ajouter', 'aria-label': 'Ajouter ' + c.nom, onclick: async () => {
        try { const nom = await appel('mcp_local_ajouter', { nom: c.nom, source: c.source, detail: c.detail }); dire(`${nom} ajouté. Pris en compte au prochain message.`); await rouvrir(); } catch (err) { dire(String(err)); }
      } })))]));
  }

  function effacerFormulaire() {
    if (formulaire) { formulaire.remove(); formulaire = null; }
  }

  // depart : valeurs d'un exemple, pour préremplir
  function afficherFormulaire(depart = {}) {
    effacerFormulaire();
    const v = { nom: '', type: 'web', url: '', commande: '', ...depart }, champs = h('div', { style: 'display:grid;gap:13px' });
    const choix = segments([['web', 'Adresse web'], ['commande', 'Commande']], v.type, type => { v.type = type; remplir(v, champs); });
    choix.style.width = 'fit-content';
    const form = h('form.formulaire', { onsubmit: ev => { ev.preventDefault(); enregistrer(v); } },
      h('label', {}, 'Nom', h('input', { type: 'text', value: v.nom, placeholder: 'exa', id: 'champ-mcp-nom' })), choix, champs,
      h('div', { style: 'display:flex;gap:8px;margin-top:6px' }, h('button.bouton.fort', { type: 'submit', text: 'Ajouter' }), h('button.bouton', { type: 'button', text: 'Annuler', onclick: effacerFormulaire })));
    remplir(v, champs);
    racine.append(form);
    formulaire = form;
    form.scrollIntoView({ block: 'nearest' });
    form.querySelector('input').focus();
  }

  function remplir(v, champs) {
    if (v.type === 'web') champs.replaceChildren(
      h('label', {}, 'Adresse', h('input', { type: 'text', value: v.url, placeholder: 'https://mcp.exa.ai/mcp', id: 'champ-mcp-url' })),
      h('label', {}, 'En-têtes, un par ligne (facultatif)', h('textarea', { placeholder: 'Authorization=Bearer ta-clé', id: 'champ-mcp-entetes' })));
    else champs.replaceChildren(
      h('label', {}, 'Commande', h('input', { type: 'text', value: v.commande, placeholder: 'npx -y @playwright/mcp@latest', id: 'champ-mcp-commande' })),
      h('label', {}, 'Variables, une par ligne (facultatif)', h('textarea', { placeholder: 'NOM=valeur', id: 'champ-mcp-env' })),
      h('p.avertir', { text: 'Cette commande sera lancée sur ton PC. N\u2019ajoute que des connecteurs de confiance.' }));
  }

  async function enregistrer(v) {
    const nom = document.getElementById('champ-mcp-nom').value.trim();
    if (v.type === 'web') {
      v.url = document.getElementById('champ-mcp-url').value.trim();
      v.entetes = document.getElementById('champ-mcp-entetes').value.trim();
    } else {
      v.commande = document.getElementById('champ-mcp-commande').value.trim();
      v.env = document.getElementById('champ-mcp-env').value.trim();
    }

    if (!nom) { dire('Donne un nom au connecteur.'); return; }
    if (v.type === 'web' && !v.url) { dire('Donne une adresse web.'); return; }
    if (v.type === 'commande' && !v.commande) { dire('Donne une commande.'); return; }

    const parsePairs = (txt) => {
      const res = {};
      for (const ligne of txt.split('\n')) {
        const p = ligne.trim();
        if (!p) continue;
        const eq = p.indexOf('=');
        if (eq > 0) res[p.slice(0, eq).trim()] = p.slice(eq + 1).trim();
      }
      return res;
    };

    try {
      if (v.type === 'web') {
        await appel('mcp_ajouter', {
          nom,
          serveur: { type: 'web', url: v.url, entetes: parsePairs(v.entetes) }
        });
      } else {
        await appel('mcp_ajouter', {
          nom,
          serveur: { type: 'commande', commande: v.commande, env: parsePairs(v.env) }
        });
      }
      dire('Pris en compte au prochain message.');
      reglages('mcp');
    } catch (err) { dire(String(err)); }
  }

  // ---------- Exemples ----------
  for (const [nom, depart] of [['Exa : recherche', { nom: 'exa', url: 'https://mcp.exa.ai/mcp' }], ['Playwright : navigateur', { nom: 'playwright', type: 'commande', commande: 'npx -y @playwright/mcp@latest' }]])
    actions.append(h('button.bouton', { text: nom, onclick: () => afficherFormulaire(depart) }));

  dessinerListe(); dessinerLocaux();
}
