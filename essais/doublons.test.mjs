import test from 'node:test';
import assert from 'node:assert/strict';
import { doublons, ressemble } from '../outils/doublons.mjs';
test('le même lieu écrit autrement', () => { for (const [a, b] of [['Plaça Reial', 'Plaza Reial'], ['Museu Picasso', 'Musée Picasso'], ['Casa Batlló', 'Casa Batllo'], ['Mercat de Sant Antoni', 'Marché Sant Antoni'], ['Els Encants', 'Mercat dels Encants']]) assert.equal(ressemble(a, b), 1, a + ' / ' + b); });
test('deux lieux différents ne sont pas confondus', () => { for (const [a, b] of [['Casa Vicens', 'Casa Batlló'], ['Mirador del Migdia', 'Mirador d’Horta'], ['Palau Güell', 'Palau de la Música']]) assert.ok(ressemble(a, b) < 1, a + ' / ' + b); });
test('même nom, autre bout de la ville : pas un doublon', () => { assert.equal(doublons([{ nom: 'Bar Central', pos: [41.40, 2.20] }], [{ id: 'c', nom: 'Bar Central', pos: [41.37, 2.15] }]).length, 0); assert.equal(doublons([{ nom: 'Bar Central', pos: [41.40, 2.20] }], [{ id: 'c', nom: 'Bar Central', pos: [41.4001, 2.2001] }])[0].sur, 'sûr'); });
