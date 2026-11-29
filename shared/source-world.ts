import {z} from "zod";
import {sourceManifestIdSchema} from "./source-manifests.ts";
import {worldRecordSchema} from "./world-evidence.ts";
const stamp=z.string().datetime({offset:true}),hash=z.string().regex(/^[a-f0-9]{64}$/);
export const sourceWorldQuerySchema=z.object({sourceId:sourceManifestIdSchema,inboxSequence:z.coerce.number().int().min(0).max(1000),regionId:sourceManifestIdSchema,use:z.enum(["regional_briefing","case_context","research"]),windowStart:stamp,windowEnd:stamp}).strict().refine(q=>Date.parse(q.windowStart)<=Date.parse(q.windowEnd),{message:"Window end precedes start"});
export type SourceWorldQuery=z.infer<typeof sourceWorldQuerySchema>;
export const sourceWorldPinSchema=z.object({sourceId:sourceManifestIdSchema,inboxSequence:z.number().int().positive(),inboxEventId:z.string(),receiptEventId:z.string(),receiptSequence:z.number().int().positive(),declarationEventId:z.string(),declarationHash:hash,externalId:sourceManifestIdSchema,recordVersion:z.string(),publisherVersion:z.string(),parserVersion:z.string(),rawSnapshotHash:hash}).strict();
export const sourceWorldOverviewSchema=z.object({sourceMode:z.literal("saved_fixture_inbox_derived_world"),evaluatedAt:stamp,query:sourceWorldQuerySchema,inboxSequence:z.number().int().nonnegative(),persistenceApplied:z.literal(false),sourceAdmissionAllowed:z.literal(false),liveFetchAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),publicRecordsImported:z.literal(0),
 rows:z.array(z.object({pin:sourceWorldPinSchema,record:worldRecordSchema.refine(r=>r.kind==="environmental_observation"&&r.sensitivity==="synthetic"&&r.verification==="unverified"&&r.source.rightsState==="unknown",{message:"Only unreviewed synthetic environmental observations are available"}),fit:z.object({usableAsContext:z.literal(false),reasons:z.array(z.string()).min(1),clinicalUseAllowed:z.literal(false)}).strict()}).strict()).max(1000),
 excluded:z.array(z.object({externalId:sourceManifestIdSchema,recordVersion:z.string(),reasons:z.array(z.string()).min(1)}).strict()).max(1000),reasons:z.array(z.string()).min(1),
}).strict();
export type SourceWorldOverview=z.infer<typeof sourceWorldOverviewSchema>;
