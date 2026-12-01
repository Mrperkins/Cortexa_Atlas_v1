import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {manifestFingerprint} from '../server/command/source-manifests.ts';

// Captured with the actual schemas at the named pre-upgrade Git head. These
// outputs are not regenerated in CI: persisted hashes and legacy DTOs must stay
// compatible when the validation/ORM implementation changes.
const corpus=JSON.parse(readFileSync(new URL('./fixtures/dependency-compatibility-v1.json',import.meta.url),'utf8'));
assert.equal(corpus.baselineSHA,'69a53859343e06ef27d4080465f65b51d4a0520e');
assert.equal(corpus.rows.length,28);
for(const row of corpus.rows){
 const module=await import(new URL('../'+row.module,import.meta.url));
 const parsed=module[row.schema].parse(row.input);
 assert.deepEqual(JSON.parse(JSON.stringify(parsed)),row.expected,row.name+' changed its pre-upgrade DTO');
 assert.equal(manifestFingerprint(parsed),row.expectedFingerprint,row.name+' changed its stable hash');
}
console.log('Dependency migration compatibility passed28pre-upgrade legacy/source/world/Place/boundary schema outputs and stable fingerprints; zero is preserved and legacy Place has no invented boundary default.');
