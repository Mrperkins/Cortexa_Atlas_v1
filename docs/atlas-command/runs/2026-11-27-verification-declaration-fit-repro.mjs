// Independent audit reproduction. Exit0 means the documented limitation was
// reproduced, not that complete source/record admission passed. No app mutation.
import assert from 'node:assert/strict';
import {auditWorldReferences} from '../../../server/command/world-references.ts';
import {worldEvidenceFixtures} from '../../../server/command/world-evidence-preview.ts';
import {sourceManifestSchema} from '../../../shared/source-manifests.ts';
import {manifestFingerprint} from '../../../server/command/source-manifests.ts';
const keys=['ATLAS_DATA_ENVIRONMENT','ATLAS_TENANT_ID','ATLAS_ORGANIZATION_ID'];
const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
process.env.ATLAS_DATA_ENVIRONMENT='synthetic_validation';process.env.ATLAS_TENANT_ID='synthetic-tenant';process.env.ATLAS_ORGANIZATION_ID='synthetic-organization';
try{
 const now=Date.now(),at=new Date(now).toISOString(),earlier=new Date(now-1000).toISOString();
 const context={dataEnvironment:'synthetic_validation',requestId:'SYN-AUDIT-REQUEST',correlationId:'SYN-AUDIT-CORRELATION',principal:{actorId:'SYN-AUDITOR',actorType:'synthetic',synthetic:true,subject:'SYN-AUDITOR',tenantId:'synthetic-tenant',organizationId:'synthetic-organization',roles:['administrator'],purposeOfUse:'healthcare_operations',patientIds:[],facilityIds:[],regionIds:[],investigationIds:[],issuedAt:earlier,expiresAt:new Date(now+60000).toISOString(),tokenId:'SYN-AUDIT-TOKEN',breakGlass:null}};
 const records=worldEvidenceFixtures(context.principal.tenantId,context.dataEnvironment,at);
 const manifest=sourceManifestSchema.parse({declarationVersion:1,publisherVersion:'fixture_v1',parserVersion:'SYN-PARSER',endpoints:['https://fixture.synthetic.test/feed'],authMode:'unknown',evidenceKind:'forecast',cadence:{pollIntervalSeconds:null,expectedLagSeconds:null,staleAfterSeconds:null,requestsPerDay:null},coverage:{state:'declared',regionIds:['SYN-OTHER-REGION'],precision:'state'},intendedUses:['regional_briefing','case_context'],termsUrl:null,rawRetention:'metadata_only',recordFields:{externalId:null,publisherVersion:null,eventTime:null,publicationTime:null,unit:null}});
 const registryPin={updatedAt:earlier,fingerprint:manifestFingerprint({id:'SYN-SOURCE',sourceType:'synthetic',license:'SYN-DECLARED-ONLY',permittedUses:['regional_briefing','case_context'],coverage:{regionIds:['SYN-REGION']}})};
 const contentHash=manifestFingerprint({sourceId:'SYN-SOURCE',manifest,registryPin,withdrawsEventId:null});
 const registry={sources:[{id:'SYN-SOURCE',license:'SYN-DECLARED-ONLY',permittedUses:['regional_briefing','case_context'],updatedAt:earlier}],regions:[],cases:[],caseReadAllowed:true,declarations:[{sourceId:'SYN-SOURCE',result:{current:{eventId:'SYN-DECLARATION',sequence:1,recordedAt:earlier,manifestHash:contentHash,operation:'declare',manifest,withdrawsEventId:null},history:[],historyTruncated:false,registry:registryPin,bindingState:'unreviewed'}}]};
 // Registry/declaration results above are explicit synthetic fakes. Execute the
 // actual current resolver; this does not claim SQL storage/rights approval.
 const audit=auditWorldReferences(context,{eventId:'SYN-SNAPSHOT',sequence:1,recordedAt:at,asOf:at},records,registry,now);
 const air=records.find(r=>r.kind==='environmental_observation'),edge=audit.edges.find(e=>e.fromId===air.id&&e.relation==='source');
 assert.equal(air.evidenceState,'observed');assert.deepEqual(air.coverage.regionIds,['SYN-REGION']);
 assert.equal(edge.state,'declaration_match_unreviewed');assert.ok(!edge.reasons.some(r=>/coverage|evidence_kind/.test(r)));
 assert.equal(audit.sourceAdmissionAllowed,false);assert.equal(audit.clinicalUseAllowed,false);assert.equal(audit.referencesFullyResolved,false);
 console.log(JSON.stringify({finding:'AUDIT-20261127-DECL-FIT-01',classification:'unimplemented_admission_fit_not_current_clinical_authorization_bypass',observedRecord:{evidenceState:air.evidenceState,regionIds:air.coverage.regionIds,precision:air.coverage.geographicPrecision},contradictoryDeclaration:{evidenceKind:manifest.evidenceKind,coverage:manifest.coverage,recordFields:manifest.recordFields},actualEdge:edge,sourceAdmissionAllowed:audit.sourceAdmissionAllowed,clinicalUseAllowed:audit.clinicalUseAllowed,referencesFullyResolved:audit.referencesFullyResolved,limitation:'Publisher version and requested-use matching do not validate declaration-to-record coverage, evidence-kind, parser or field/time/unit semantics. Existing global non-admission is preserved.'},null,2));
}finally{for(const k of keys){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
