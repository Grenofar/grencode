// Outils de lecture et d'action, exécutés dans un monde isolé : la page ne peut ni les voir ni les modifier.
(() => {
  if (globalThis.__gren) return;
  const refs = new Map(); let n = 0;
  const net = s => (s || '').replace(/\s+/g, ' ').trim(), court = (s, m = 120) => { s = net(s); return s.length > m ? s.slice(0, m) + '…' : s; };
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0 && (r.width > 0 && r.height > 0 || s.display === 'contents'); };
  const ACTIF = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=checkbox],[role=switch],[role=menuitem],[onclick],[contenteditable=true]';
  const SAUTER = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'HEAD', 'META', 'LINK']);
  const nom = e => court(e.getAttribute('aria-label') || [...(e.labels || [])].map(l => l.innerText).join(' ') || e.innerText || e.getAttribute('placeholder') || e.title || e.querySelector?.('img')?.alt || e.name || e.id || '');
  const genre = e => { const t = e.tagName, r = e.getAttribute('role'); if (t === 'A') return 'lien'; if (t === 'SELECT') return 'liste'; if (t === 'TEXTAREA') return 'zone de texte'; if (t === 'INPUT') return { checkbox: 'case', radio: 'choix', submit: 'bouton', button: 'bouton', file: 'fichier', range: 'curseur' }[e.type] || 'champ ' + e.type; return { tab: 'onglet', checkbox: 'case', switch: 'interrupteur', link: 'lien' }[r] || 'bouton'; };
  function decrire(e) {
    const g = genre(e), plus = [];
    if (e.disabled || e.getAttribute('aria-disabled') === 'true') plus.push('désactivé');
    if (e.type === 'checkbox' || e.type === 'radio') plus.push(e.checked ? 'coché' : 'pas coché');
    else if (e.type === 'password') plus.push(e.value ? 'rempli' : 'vide');
    else if (e.tagName === 'SELECT') plus.push('choisi : ' + court(e.selectedOptions[0]?.text, 40), 'options : ' + [...e.options].slice(0, 12).map(o => court(o.text, 30)).join(', '));
    else if ('value' in e && e.tagName !== 'BUTTON' && !['submit', 'button'].includes(e.type)) plus.push(e.value ? `contient « ${court(e.value, 60)} »` : 'vide');
    if (e.getAttribute('aria-expanded')) plus.push(e.getAttribute('aria-expanded') === 'true' ? 'ouvert' : 'fermé');
    if (e.tagName === 'A') plus.push('vers ' + court(e.getAttribute('href'), 80));
    return `${g} « ${e.type === 'submit' && e.tagName === 'INPUT' ? e.value : nom(e)} »${plus.length ? ` (${plus.join(', ')})` : ''}`;
  }
  const trouver = r => { const e = refs.get(+r); if (!e) throw `Aucun élément [${r}]. Utilise lire pour avoir les numéros à jour.`; if (!e.isConnected) throw `L'élément [${r}] a disparu de la page. Utilise lire pour avoir les numéros à jour.`; return e; };
  const montrer = e => { try { e.animate([{ outline: '3px solid #a092ff', outlineOffset: '2px' }, { outline: '3px solid transparent', outlineOffset: '2px' }], 900); } catch {} };
  globalThis.__gren = {
    lire() {
      refs.clear(); n = 0; const L = []; let ligne = '', taille = 0, coupe = false;
      const pousser = s => { s = net(s); if (!s || coupe) return; taille += s.length; if (taille > 7000 || L.length > 320) { coupe = true; return; } L.push(s); }, vider = () => { pousser(ligne); ligne = ''; };
      const visiter = x => {
        if (coupe) return; if (x.nodeType === 3) { ligne += x.data; return; } if (x.nodeType !== 1 || SAUTER.has(x.tagName.toUpperCase()) || !visible(x)) return;
        if (x.matches(ACTIF)) { vider(); refs.set(++n, x); pousser(`[${n}] ${decrire(x)}`); return; }
        if (x.tagName === 'LABEL' && x.control && x.contains(x.control)) { vider(); visiter(x.control); return; }
        if (/^H[1-6]$/.test(x.tagName)) { vider(); pousser('#'.repeat(+x.tagName[1]) + ' ' + x.innerText); return; }
        if (x.tagName === 'IMG') { vider(); pousser(`image « ${court(x.alt) || 'sans texte alternatif'} »${x.complete && !x.naturalWidth ? ' (ne se charge pas)' : ''}`); return; }
        if (x.tagName === 'IFRAME') { vider(); pousser('cadre vers ' + court(x.src, 80)); return; }
        const bloc = !/^(inline|contents)/.test(getComputedStyle(x).display); if (bloc) vider(); for (const c of (x.shadowRoot || x).childNodes) visiter(c); if (bloc) vider(); else ligne += ' ';
      };
      if (document.body) visiter(document.body); vider();
      const d = document.documentElement, deb = d.scrollWidth - innerWidth, pas = Math.max(1, d.scrollHeight - innerHeight);
      return [`Adresse : ${location.href}`, `Titre : ${document.title || '(aucun)'}`, `Fenêtre : ${innerWidth} × ${innerHeight}, page haute de ${d.scrollHeight}, position ${Math.round(scrollY / pas * 100)} %`, deb > 1 ? `Attention : la page dépasse de ${deb} px en largeur.` : '', '', ...L, coupe ? '… (page longue, suite coupée)' : ''].filter((x, i) => x || i === 4).join('\n');
    },
    cliquer(r) {
      const e = trouver(r); if (e.disabled) throw `${decrire(e)} est désactivé : rien ne se passerait.`;
      e.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = e.getBoundingClientRect(); if (!b.width || !b.height) throw `${decrire(e)} n'est pas visible.`;
      const x = b.left + b.width / 2, y = b.top + b.height / 2, t = document.elementFromPoint(x, y);
      if (t && !e.contains(t) && !t.contains(e) && ![...(e.labels || [])].some(l => l.contains(t))) throw `${decrire(e)} est caché par un autre élément : <${t.tagName.toLowerCase()}${t.id ? ' id=' + t.id : ''}${t.className && typeof t.className === 'string' ? ' class=' + court(t.className, 50) : ''}>. Une personne ne pourrait pas cliquer dessus.`;
      const d = decrire(e), o = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y }; montrer(e);
      e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new MouseEvent('mousedown', o)); e.focus?.({ preventScroll: true }); e.dispatchEvent(new PointerEvent('pointerup', o)); e.dispatchEvent(new MouseEvent('mouseup', o)); e.click(); return 'Clic sur ' + d;
    },
    ecrire(r, texte, entree) {
      const e = trouver(r); if (e.disabled || e.readOnly) throw `${decrire(e)} n'est pas modifiable.`; if (['checkbox', 'radio', 'file'].includes(e.type)) throw `${decrire(e)} ne se remplit pas avec du texte.`;
      e.scrollIntoView({ block: 'center', behavior: 'instant' }); e.focus?.({ preventScroll: true }); montrer(e);
      if (e.tagName === 'SELECT') { const o = [...e.options].find(o => net(o.text) === net(texte) || o.value === texte); if (!o) throw `« ${texte} » n'est pas dans la liste.`; e.value = o.value; }
      else if ('value' in e) Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, texte); else if (e.isContentEditable) e.textContent = texte; else throw `${decrire(e)} ne se remplit pas avec du texte.`;
      e.dispatchEvent(new InputEvent('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
      if (entree) { const k = { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true }, suite = e.dispatchEvent(new KeyboardEvent('keydown', k)); e.dispatchEvent(new KeyboardEvent('keyup', k)); if (suite && e.form && e.tagName !== 'TEXTAREA') e.form.requestSubmit(); }
      return 'Écrit dans ' + decrire(e) + (entree ? ', puis Entrée' : '');
    },
    defiler(vers) {
      const p = innerHeight * .8, r = /^\d+$/.test(vers) ? trouver(vers) : null; if (r) { r.scrollIntoView({ block: 'center', behavior: 'instant' }); montrer(r); } else scrollTo({ top: { haut: scrollY - p, bas: scrollY + p, debut: 0, fin: 1e9 }[vers] ?? scrollY + p, behavior: 'instant' });
      return `Position : ${Math.round(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 100)} % de la page`;
    }
  };
})();
