export function pageMaj(e, { h, appel, md }) {
  const racine = h('div');

  // ---------- Ligne version + bouton ----------
  const texteVersion = h('span', { text: '…', style: 'margin-left:auto;font-weight:600' });
  const chercher = h('button.bouton', { text: 'Chercher une mise à jour', onclick: async () => {
    chercher.disabled = true;
    chercher.textContent = 'Recherche…';
    await effectuerRecherche();
  }});
  const ligne = h('div.reglage', {},
    h('span', { text: 'Version installée' }),
    texteVersion,
    chercher
  );

  // ---------- Zone de résultats ----------
  const conteneurInfo = h('div');
  let conteneurErreur = null;

  async function effectuerRecherche() {
    // Si la page a été fermée, on arrête
    if (!e.isConnected) return;

    let resultat;
    try {
      resultat = await appel('maj_chercher');
    } catch (err) {
      if (!e.isConnected) return;
      afficherErreur(String(err));
      chercher.disabled = false;
      chercher.textContent = 'Chercher une mise à jour';
      return;
    }

    if (!e.isConnected) return;

    const { actuelle, disponible, version, notes } = resultat;
    texteVersion.textContent = disponible ? `${actuelle} → ${version}` : actuelle;

    // Effacer l'erreur précédente
    if (conteneurErreur) { conteneurErreur.remove(); conteneurErreur = null; }

    // Supprimer les éléments de résultat précédents
    const anciens = conteneurInfo.querySelectorAll('.info-maj, .conseil-maj, .bouton-installer');
    for (const el of anciens) el.remove();

    if (!disponible) {
      conteneurInfo.append(h('p.info-maj', { text: 'Tu as la dernière version.' }));
    } else {
      const info = h('p.info-maj', { text: `GrenCode ${version} est disponible` });
      info.append(h('div.md', { html: md(notes) }));
      conteneurInfo.append(info);

      const installer = h('button.bouton.fort.bouton-installer', { text: 'Installer', onclick: async () => {
        installer.disabled = true;
        installer.textContent = 'Installation…';

        try {
          await appel('maj_installer');

          installer.textContent = 'Redémarrer GrenCode';
          installer.classList.remove('fort', 'bouton-installer');
          installer.onclick = async () => {
            installer.disabled = true;
            installer.textContent = 'Redémarrage…';
            try { await appel('maj_redemarrer'); }
            catch (_) { /* l'app se ferme */ }
          };

          const conseil = h('p.conseil-maj', {
            text: 'Tes discussions sont gardées. La version précédente reste sur ton PC.'
          });
          conteneurInfo.append(conseil);
        } catch (err) {
          afficherErreur(String(err));
          installer.disabled = false;
          installer.textContent = 'Installer';
        }
      }});
      conteneurInfo.append(installer);
    }

    chercher.disabled = false;
    chercher.textContent = 'Chercher une mise à jour';
  }

  function afficherErreur(message) {
    if (!conteneurErreur) {
      conteneurErreur = h('div.erreur');
      conteneurInfo.append(conteneurErreur);
    }
    conteneurErreur.textContent = message;
  }

  racine.append(ligne, conteneurInfo);
  e.append(racine);

  // Recherche automatique à l'ouverture
  effectuerRecherche();
}

export async function chercherMaj({ appel }) { return appel('maj_chercher'); }
