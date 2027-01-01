import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumer, message } from '../ui/annexe.js';
const tour = (demande, items = [], fini = true) => ({ demande, items, fini }), outil = (nom, args, ok = true) => ({ k: 'outil', nom, args, ok }), dit = t => ({ k: 'texte', t });

test('le résumé dit ce qui a été demandé, fait et répondu', () => {
  const r = resumer([tour('Ajoute un bouton', [outil('read_file', { file_path: '/p/a.js' }), outil('edit', { file_path: '/p/a.js' }), outil('write_file', { file_path: '/p/rate.js' }, false), outil('run_shell_command', { command: 'npm test', description: 'Lance les tests' }), dit('Je regarde.'), dit('Le bouton est là.')])], '/p');
  assert.match(r, /Demande : Ajoute un bouton/); assert.match(r, /Fichiers modifiés : a\.js\n/); assert.match(r, /Commandes : Lance les tests/); assert.match(r, /Réponse : Le bouton est là\./); assert.ok(!/rate\.js|Je regarde|Fichiers lus/.test(r));
});
test('une demande en cours est annoncée comme telle', () => assert.match(resumer([tour('Corrige', [dit('Je cherche')], false)]), /Encore en cours\. Dernier message : Je cherche/));
test('une longue session garde la première demande et la fin', () => {
  const r = resumer(Array.from({ length: 60 }, (_, i) => tour(`demande ${i} ` + 'x'.repeat(300), [dit('réponse ' + i)])), '', 4000);
  assert.ok(r.length < 5200 && r.includes('réponse 59') && !r.includes('réponse 10\n')); assert.match(r, /^Première demande : demande 0 /); assert.match(r, /échanges plus anciens non repris/);
});
test('un échange plus gros que la limite reste repris', () => assert.match(resumer([tour('a'.repeat(5000), [dit('b'.repeat(5000))])], '', 100), /Réponse : b/));
test('l’état n’est renvoyé que s’il a changé', () => {
  assert.match(message('Q ?', 'ETAT'), /^\[Conversation annexe[\s\S]*ETAT\n\[Fin du résumé\]\n\nQ \?$/); assert.match(message('Q ?', ''), /pas encore commencé/);
  assert.equal(message('Q2 ?', 'ETAT', 'ETAT'), 'Q2 ?'); assert.match(message('Q2 ?', 'NEUF', 'ETAT'), /a avancé[\s\S]*NEUF[\s\S]*Q2 \?$/);
});
