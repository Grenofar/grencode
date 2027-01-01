export function identifiant(nom, pris) {
  let id = nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!id) id = 'ia';
  if (id.length > 40) id = id.slice(0, 40).replace(/-+$/, '');
  if (pris.includes(id)) {
    for (let n = 2; n < 100; n++) {
      const suffixe = '-' + n;
      let base = id;
      if (base.length + suffixe.length > 40) base = base.slice(0, 40 - suffixe.length).replace(/-+$/, '');
      const essai = base + suffixe;
      if (!pris.includes(essai)) return essai;
    }
    return id.slice(0, 40).replace(/-+$/, '');
  }
  return id;
}

export function pageIa(e, { P, h, appel, dire, garderVite, reglages, choisirIa, actualiserIa }) {
  const racine = h('div');
  racine.append(h('p', { text: 'Choisis l\u2019IA qui travaille pour toi. Toutes celles compatibles avec l\u2019API OpenAI marchent : Ollama, LM Studio, llama.cpp ou un service en ligne.' }));

  // ---------- Liste des profils ----------
  const liste = h('div');
  function dessinerListe() {
    liste.replaceChildren();
    for (const p of P.ias) {
      const actif = P.ia === p.id;
      const choix = actif ? h('span', { text: 'Choisie', style: 'align-self:center;color:var(--texte-2);padding:0 8px' }) : h('button.bouton', { text: 'Choisir', onclick: async () => { await choisirIa(p.id); dessinerListe(); } });
      const modif = h('button.bouton', { text: 'Modifier', onclick: () => afficherFormulaire(p) });
      const retirer = h('button.bouton', { text: 'Retirer', onclick: async () => {
        await appel('cle_ecrire', { id: p.id, cle: '' });
        P.ias = P.ias.filter(x => x.id !== p.id);
        if (P.ia === p.id) P.ia = null;
        await garderVite();
        actualiserIa();
        dessinerListe();
      }});
      liste.append(h('div.reglage', {},
        h('div', {},
          p.nom,
          h('small', { text: `${p.modele} · ${p.url}` })
        ),
        h('div', { style: 'display:flex;gap:6px;flex-shrink:0' }, choix, modif, retirer)
      ));
    }
  }
  dessinerListe();
  racine.append(liste);
  e.append(racine);

  // ---------- Boutons d'action ----------
  const actions = h('div', { style: 'display:flex;gap:8px;margin-top:14px' });

  const chercher = h('button.bouton', { text: 'Chercher sur ce PC', onclick: async () => {
    chercher.disabled = true; chercher.textContent = 'Recherche…';
    try {
      const resultats = await appel('ia_detecter');
      afficherResultats(resultats);
    } catch (e) { dire(String(e)); }
    chercher.disabled = false; chercher.textContent = 'Chercher sur ce PC';
  }});

  const ajouter = h('button.bouton', { text: 'Ajouter une IA', onclick: () => afficherFormulaire(null) });
  actions.append(chercher, ajouter);
  racine.append(actions);

  // ---------- Résultats de recherche ----------
  let conteneurResultats = null;
  function afficherResultats(listeModels) {
    if (conteneurResultats) conteneurResultats.remove();
    if (!listeModels || listeModels.length === 0) {
      conteneurResultats = h('p.avertir', { text: 'Aucune IA trouvée. Lance Ollama, LM Studio ou llama-server, puis réessaie.' });
      racine.append(conteneurResultats);
      return;
    }
    conteneurResultats = h('div');
    for (const { nom, url, modeles } of listeModels) {
      for (const modele of modeles) {
        const ajout = h('button.bouton', { text: 'Ajouter', onclick: () => {
          afficherFormulaire({ nom, url, modele }, true);
          if (conteneurResultats) conteneurResultats.remove();
        }});
        conteneurResultats.append(h('div.reglage', {},
          h('div', {}, modele, h('small', { text: nom })),
          ajout
        ));
      }
    }
    racine.append(conteneurResultats);
  }

  // ---------- Formulaire ----------
  let formulaire = null;
  function effacerFormulaire() {
    if (formulaire) { formulaire.remove(); formulaire = null; }
  }

  // neuf : profil trouvé par la recherche, pas encore enregistré
  function afficherFormulaire(profil, neuf = !profil) {
    effacerFormulaire();
    const v = { nom: '', url: '', modele: '', contexte: 32768, images: false, commande: '', ...profil };
    const enEdit = !neuf;
    const form = h('form.formulaire', { onsubmit: e => { e.preventDefault(); enregistrer(v, enEdit); }});

    // Nom
    form.append(h('label', {}, 'Nom', h('input', { type: 'text', value: v.nom, 'aria-label': 'Nom', id: 'champ-nom' })));
    // Adresse
    form.append(h('label', {}, 'Adresse', h('input', { type: 'text', value: v.url, placeholder: 'http://127.0.0.1:11434/v1', 'aria-label': 'Adresse', id: 'champ-url' })));
    // Modèle
    form.append(h('label', {}, 'Modèle', h('input', { type: 'text', value: v.modele, 'aria-label': 'Modèle', id: 'champ-modele' })));
    // Contexte
    form.append(h('label', {}, 'Contexte (tokens)', h('input', { type: 'number', value: v.contexte, min: 2048, max: 2000000, 'aria-label': 'Contexte en tokens', id: 'champ-contexte' })));
    // Images
    form.append(h('label.case', {}, h('input', { type: 'checkbox', checked: v.images, id: 'champ-images' }), 'Sait lire les images'));
    // Clé
    form.append(h('label', {}, 'Clé (facultative)', h('input', { type: 'password', value: '', placeholder: enEdit ? 'inchangée si vide' : '', 'aria-label': 'Clé API', id: 'champ-cle' })));
    // Commande
    form.append(h('label', {}, 'Commande de démarrage (facultative)', h('input', { type: 'text', value: v.commande, placeholder: 'llama-server -m modele.gguf --port 8080', 'aria-label': 'Commande de démarrage', id: 'champ-commande' })));
    // Boutons
    const boutons = h('div', { style: 'display:flex;gap:8px;margin-top:6px' });
    boutons.append(h('button.bouton.fort', { type: 'submit', text: 'Enregistrer' }));
    boutons.append(h('button.bouton', { type: 'button', text: 'Annuler', onclick: effacerFormulaire }));
    form.append(boutons);
    racine.append(form);
    formulaire = form;
    form.scrollIntoView({ block: 'nearest' });
    form.querySelector('input').focus();
  }

  async function enregistrer(v, enEdit) {
    // Lecture des champs
    const nom = document.getElementById('champ-nom').value.trim();
    const url = document.getElementById('champ-url').value.trim();
    const modele = document.getElementById('champ-modele').value.trim();
    const contexte = Number(document.getElementById('champ-contexte').value);
    const images = document.getElementById('champ-images').checked;
    const cle = document.getElementById('champ-cle').value;
    const commande = document.getElementById('champ-commande').value.trim();

    // Validation
    if (!nom || !modele) { dire('Donne un nom et le modèle exact.'); return; }
    if (!/^https?:\/\//i.test(url)) { dire('L\u2019adresse doit commencer par http:// ou https://'); return; }
    if (!Number.isInteger(contexte) || contexte < 2048 || contexte > 2000000) { dire('Le contexte doit être entre 2 048 et 2 000 000 tokens.'); return; }

    const pris = P.ias.map(p => p.id);
    const id = identifiant(nom, pris);

    if (enEdit) {
      // Modification : conserve l'existing profil, met à jour les champs
      const p = P.ias.find(x => x.id === v.id);
      if (p) {
        p.nom = nom;
        p.url = url;
        p.modele = modele;
        p.contexte = contexte;
        p.images = images;
        if (commande) p.commande = commande;
        else delete p.commande;
      }
      // Clé : en modification, une clé laissée vide ne change rien
      if (cle) {
        await appel('cle_ecrire', { id: v.id, cle }).catch(e => dire('Clé non enregistrée : ' + e));
      }
    } else {
      // Nouveau profil
      const nouveau = { id, nom, url, modele, contexte, images };
      if (commande) nouveau.commande = commande;
      P.ias.push(nouveau);
      // Clé pour nouveau profil
      if (cle) {
        await appel('cle_ecrire', { id, cle }).catch(e => dire('Clé non enregistrée : ' + e));
      }
      // Si aucune IA n'était choisie, choisis celle-ci
      if (!P.ia) await choisirIa(id);
    }

    effacerFormulaire();
    await garderVite();
    actualiserIa();
    reglages('ia');
  }
}
