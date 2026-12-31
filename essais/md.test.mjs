import { test } from 'node:test';
import assert from 'node:assert/strict';
import { md } from '../ui/md.js';

test('le HTML du modèle est échappé', () => assert.ok(!md('<script>x</script>').includes('<script>')));
test('les liens javascript: sont refusés', () => assert.ok(!md('[a](javascript:alert(1))').includes('<a')));
test('deux listes de types différents restent séparées', () => assert.match(md('- a\n\n1. b'), /<\/ul><ol/));
test('un bloc de code non fini s’affiche', () => assert.match(md('```js\nlet a'), /<pre>/));
