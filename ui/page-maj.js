export function pageMaj(e, { h }) { e.append(h('p', { text: 'Bientôt.' })); }

export async function chercherMaj({ appel }) { return appel('maj_chercher'); }
