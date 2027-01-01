export function pageMcp(e, { h, appel, dire, reglages, segments }) {
  const racine = h('div');
  racine.append(h('p', { text: 'Un connecteur MCP donne de nouveaux outils à ton IA : recherche, navigateur, base de données…' }));

  // ---------- Liste des connecteurs ----------
  const liste = h('div');
  async function dessinerListe() {
    liste.replaceChildren();
    try {
      const connecteurs = await appel('mcp_lister');
      for (const c of connecteurs) {
        const bouton = h('button.bouton', {
          text: c.actif ? 'Couper' : 'Activer',
          disabled: c.actif ? '' : null,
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
  const actions = h('div', { style: 'display:flex;gap:8px;margin-top:14px' });
  const ajouter = h('button.bouton', { text: 'Ajouter un connecteur', onclick: () => afficherFormulaire() });
  actions.append(ajouter);
  racine.append(liste, actions);
  e.append(racine);

  // ---------- Formulaire ----------
  let formulaire = null;

  async function rouvrir() {
    dessinerListe();
  }

  function effacerFormulaire() {
    if (formulaire) { formulaire.remove(); formulaire = null; }
  }

  function afficherFormulaire() {
    effacerFormulaire();
    const v = { type: 'web', url: '', entetes: '', commande: '', env: '' };

    const form = h('form.formulaire', { onsubmit: e => { e.preventDefault(); enregistrer(v); }});

    // Nom
    form.append(h('label', {}, 'Nom', h('input', { type: 'text', value: '', placeholder: 'exa', 'aria-label': 'Nom', id: 'champ-mcp-nom' })));

    // Type (web / commande)
    form.append(h('label', {}, 'Type', segments([['web', 'Adresse web'], ['commande', 'Commande']], v.type, valeur => {
      v.type = valeur;
      v.formulaire.replaceChildren();
      remplirFormulaire(v, form);
    })));

    remplirFormulaire(v, form);

    // Boutons
    const boutons = h('div', { style: 'display:flex;gap:8px;margin-top:6px' });
    boutons.append(h('button.bouton.fort', { type: 'submit', text: 'Ajouter' }));
    boutons.append(h('button.bouton', { type: 'button', text: 'Annuler', onclick: effacerFormulaire }));
    form.append(boutons);
    racine.append(form);
    formulaire = form;
    form.scrollIntoView({ block: 'nearest' });
    form.querySelector('input').focus();
  }

  function remplirFormulaire(v, form) {
    // Champ Adresse (web)
    if (v.type === 'web') {
      form.append(h('label', {}, 'Adresse', h('input', { type: 'text', value: v.url, placeholder: 'https://mcp.exa.ai/mcp', 'aria-label': 'Adresse', id: 'champ-mcp-url' })));
      form.append(h('label', {}, 'En-têtes', h('textarea', { value: v.entetes, placeholder: 'Cle-API=abc123', 'aria-label': 'En-têtes', id: 'champ-mcp-entetes' })));
    }
    // Champ Commande (commande)
    else {
      form.append(h('label', {}, 'Commande', h('input', { type: 'text', value: v.commande, placeholder: 'npx -y @playwright/mcp@latest', 'aria-label': 'Commande', id: 'champ-mcp-commande' })));
      form.append(h('label', {}, 'Variables', h('textarea', { value: v.env, placeholder: 'NODE_PATH=/usr/bin\nPATH=/usr/local/bin', 'aria-label': 'Variables d\u2019environnement', id: 'champ-mcp-env' })));
      form.append(h('p.avertir', { text: 'Cette commande sera lancée sur ton PC. N\u2019ajoute que des connecteurs de confiance.' }));
    }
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
      await rouvrir();
      reglages('mcp');
    } catch (err) { dire(String(err)); }
  }

  // ---------- Exemples ----------
  const exemples = h('div', { style: 'display:flex;gap:8px;margin-top:14px' });
  exemples.append(h('button.bouton', { text: 'Exa', onclick: () => {
    afficherFormulaire();
    const v = { type: 'web', url: 'https://mcp.exa.ai/mcp', entetes: '', commande: '', env: '' };
    document.getElementById('champ-mcp-nom').value = 'exa';
    document.getElementById('champ-mcp-url').value = 'https://mcp.exa.ai/mcp';
  }}));
  exemples.append(h('button.bouton', { text: 'Playwright', onclick: () => {
    afficherFormulaire();
    const v = { type: 'commande', url: '', entetes: '', commande: 'npx -y @playwright/mcp@latest', env: '' };
    document.getElementById('champ-mcp-nom').value = 'playwright';
    document.getElementById('champ-mcp-commande').value = 'npx -y @playwright/mcp@latest';
  }}));
  racine.append(exemples);

  // Initial draw
  dessinerListe();
}
