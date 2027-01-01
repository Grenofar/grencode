import { test } from 'node:test';
import assert from 'node:assert/strict';
import { identifiant } from '../ui/page-ia.js';

test('le nom devient un identifiant simple', () => {
  assert.equal(identifiant('Qwen 3.6 (Été)', []), 'qwen-3-6-ete');
  assert.equal(identifiant('  --Ollama!!  ', []), 'ollama');
  assert.equal(identifiant('日本', []), 'ia');
});
test('les doublons sont numérotés', () => {
  assert.equal(identifiant('Ollama', ['ollama']), 'ollama-2');
  assert.equal(identifiant('Ollama', ['ollama', 'ollama-2']), 'ollama-3');
});
test('jamais plus de 40 caractères, jamais de tiret au bout', () => {
  const long = 'a'.repeat(39) + ' b'.repeat(20), un = identifiant(long, []);
  assert.ok(un.length <= 40 && /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(un), un);
  const deux = identifiant(long, [un]);
  assert.ok(deux.length <= 40 && deux !== un && /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(deux), deux);
});
