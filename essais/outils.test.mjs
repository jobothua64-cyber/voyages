import test from 'node:test';
import assert from 'node:assert/strict';
import { ranger, requete } from '../outils/osm.mjs';
import { libre, lireReponse } from '../outils/credits.mjs';
test('points pratiques : privé écarté, position relevée', () => { const r = ranger({ elements: [{ lat: 41.4, lon: 2.1, tags: { amenity: 'toilets', fee: 'no' } }, { center: { lat: 41.41, lon: 2.11 }, tags: { amenity: 'pharmacy', name: 'A' } }, { lat: 1, lon: 1, tags: { amenity: 'toilets', access: 'private' } }] }, '2027-01-02'); assert.equal(r.points.length, 2); assert.equal(r.points.find(p => p.genre === 'toilettes').gratuit, true); assert.match(requete([2, 41, 3, 42]), /\(41,2,42,3\)/); });
test('crédits : auteur, licence, et une licence non libre est repérée', () => { const r = lireReponse({ query: { pages: { 1: { title: 'File:A.jpg', imageinfo: [{ descriptionurl: 'u', extmetadata: { Artist: { value: '<a>Zoé</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] }, 2: { title: 'File:B.jpg' } } } }); assert.equal(r['A.jpg'].auteur, 'Zoé'); assert.ok(libre(r['A.jpg'].licence)); assert.equal(r['B.jpg'], null); assert.ok(!libre('CC BY-NC 2.0')); assert.ok(libre('Public domain')); });
