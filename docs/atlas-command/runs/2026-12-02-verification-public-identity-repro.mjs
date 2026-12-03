// Audit-only regression. Imports unchanged current application parser/resolver.
// All response bytes and receipt IDs are synthetic; publisher calls/imports0.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {parseNwsAlerts} from '../../../server/sources/nws-alerts.ts';
import {resolvePublicMessageLineage} from '../../../server/sources/public-message-lineage.ts';
import {alertFixture,envelope} from '../../../scripts/fixtures/public-source-jobs.mjs';
const now=Date.now(),bytes=v=>new TextEncoder().encode(JSON.stringify(v));
const a=alertFixture(now,{id:'SYN-SHARED-IDENTIFIER',sender:'SYN-ISSUER-A.invalid'});a.id=a.properties.id;
const b=alertFixture(now,{id:'SYN-SHARED-IDENTIFIER',sender:'SYN-ISSUER-B.invalid'});b.id=b.properties.id;
const separate=[a,b].map(f=>parseNwsAlerts(bytes(envelope([f])),now));
assert.ok(separate.every(r=>r.accepted===1&&r.rejected===0));
const combined=parseNwsAlerts(bytes(envelope([a,b])),now);
const independentReceipts=separate.map(result=>({id:randomUUID(),transport:'recorded_fixture',completedAt:new Date(now).toISOString(),result}));
const separateView=resolvePublicMessageLineage(independentReceipts);
console.log(JSON.stringify({tested_sha:'5e0d01646299b70d7c946cb690644ee5d095f140',fixture_only:true,publisher_calls:0,public_imports:0,distinct_senders:[a.properties.sender,b.properties.sender],shared_identifier:a.properties.id,separate_parser_accepted:separate.map(r=>r.accepted),separate_history_unique_message_versions:separateView.messageVersionsExamined,combined:{accepted:combined.accepted,rejected:combined.rejected,duplicates:combined.duplicates,rejections:combined.rejections,checkpoint:combined.checkpoint}},null,2));
assert.equal(combined.accepted,2,'Distinct source sender/identifier/sent identities accepted separately must not become identifier-only duplicate conflicts in one response');
assert.equal(combined.rejected,0);
