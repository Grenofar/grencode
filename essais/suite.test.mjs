import { test } from 'node:test';
import assert from 'node:assert/strict';
import { separerSuite, suiteDe, brancherSuite } from '../ui/suite.js';

test('la proposition est retirée du texte', () => assert.deepEqual(separerSuite('C\u2019est fait.\n\n<suite>Ajoute un bouton pour couper le son</suite>'), { texte: 'C\u2019est fait.', suite: 'Ajoute un bouton pour couper le son' }));
test('pendant l\u2019écriture, rien ne clignote', () => {
  const t = 'Voilà.\n<suite>Lance le site</suite>'; for (let n = 1; n <= t.length; n++) { const v = separerSuite(t.slice(0, n)).texte; assert.ok('Voilà.'.startsWith(v.trim()), JSON.stringify(v)); }
});
test('un texte normal ne change pas', () => { for (const t of ['a < b', 'if (a <', '<section>', 'x <su', 'Écris `<strong>`', '']) assert.ok(separerSuite(t + '.').texte === t + '.', t); });
test('une proposition inutilisable est cachée, pas montrée', () => { for (const s of ['', ' ', 'x'.repeat(91), 'a <b>c</b>']) assert.deepEqual(separerSuite(`Ok.\n<suite>${s}</suite>`), { texte: 'Ok.', suite: '' }); });
test('les guillemets autour sont retirés', () => assert.equal(separerSuite('<suite>« Oui, vas-y »</suite>').suite, 'Oui, vas-y'));
test('seule une vraie fin de réponse propose', () => {
  const d = { k: 'texte', t: 'Ok <suite>Continue</suite>' }; assert.equal(suiteDe([d]), 'Continue'); assert.equal(suiteDe([d, { k: 'note', t: 'Arrêté.' }]), ''); assert.equal(suiteDe([]), ''); assert.equal(suiteDe(undefined), '');
});
test('Tab accepte dans un champ vide, et seulement là', () => {
  let touche, pris = 0, f; const champ = { value: '', addEventListener: (_, g) => { f = g; }, focus() {}, setSelectionRange() {} }, b = { hidden: true }; const voir = brancherSuite(champ, b, { proposer: () => touche, accepter: () => pris++ });
  const tab = (x = {}) => { let bloque = false; f({ key: 'Tab', preventDefault: () => { bloque = true; }, ...x }); return bloque; };
  touche = ''; voir(); assert.ok(b.hidden && !tab()); touche = 'Lance le site'; voir(); assert.ok(!b.hidden); assert.ok(!tab({ shiftKey: true }) && champ.value === ''); assert.ok(tab()); assert.equal(champ.value, 'Lance le site'); assert.equal(pris, 1); assert.ok(b.hidden && !tab());
  champ.value = 'autre'; voir(); assert.ok(b.hidden && !tab()); assert.equal(champ.value, 'autre'); champ.value = ''; b.onclick(); assert.equal(champ.value, 'Lance le site');
});
