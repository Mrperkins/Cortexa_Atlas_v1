import { z } from "zod";
export const sourceManifestIdSchema=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/);
const stamp=z.string().datetime({offset:true}).transform(v=>new Date(v).toISOString());
const field=z.string().regex(/^[A-Za-z_][A-Za-z0-9_.-]{0,79}$/).nullable();
// A declaration never dispatches a request. Credentials/query tokens, IP literals,
// local hosts, fragments and non-HTTPS endpoints cannot enter this draft contract.
export const declarationUrlSchema=z.string().max(600).superRefine((value,ctx)=>{
  try{const u=new URL(value),host=u.hostname.toLowerCase();if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.port||!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/.test(host)||/\.(local|internal|localhost)$/.test(host)||host.endsWith('.localhost'))throw Error();}
  catch{ctx.addIssue({code:z.ZodIssueCode.custom,message:"Public HTTPS URL without credentials, query, fragment, port or local/IP host required"});}
});
export const sourceManifestSchema=z.object({
  declarationVersion:z.literal(1), publisherVersion:z.string().trim().min(1).max(100).nullable(),
  parserVersion:z.string().trim().min(1).max(100).nullable(), endpoints:z.array(declarationUrlSchema).min(1).max(5),
  authMode:z.enum(["unknown","none","credential_required"]), evidenceKind:z.enum(["unknown","observed","reported","modeled","forecast"]),
  cadence:z.object({pollIntervalSeconds:z.number().int().min(60).max(31536000).nullable(),expectedLagSeconds:z.number().int().min(0).max(31536000).nullable(),staleAfterSeconds:z.number().int().min(60).max(31536000).nullable(),requestsPerDay:z.number().int().min(1).max(100000).nullable()}).strict(),
  coverage:z.object({state:z.enum(["unknown","declared"]),regionIds:z.array(sourceManifestIdSchema).max(50),precision:z.enum(["county","state","country","grid","unknown"])}).strict(),
  intendedUses:z.array(z.enum(["regional_briefing","case_context","research"])).min(1).max(3),
  termsUrl:declarationUrlSchema.nullable(),rawRetention:z.enum(["metadata_only","undetermined"]),
  recordFields:z.object({externalId:field,publisherVersion:field,eventTime:field,publicationTime:field,unit:field}).strict(),
}).strict().superRefine((m,ctx)=>{
  if(new Set(m.endpoints.map(v=>{try{return new URL(v).href}catch{return v}})).size!==m.endpoints.length||new Set(m.intendedUses).size!==m.intendedUses.length||new Set(m.coverage.regionIds).size!==m.coverage.regionIds.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Duplicate declarations are not independent evidence"});
  if(m.coverage.state==="declared"&&(!m.coverage.regionIds.length||m.coverage.precision==="unknown"))ctx.addIssue({code:z.ZodIssueCode.custom,message:"Declared coverage needs explicit region/precision"});
  if(m.coverage.state==="unknown"&&(m.coverage.regionIds.length||m.coverage.precision!=="unknown"))ctx.addIssue({code:z.ZodIssueCode.custom,message:"Unknown coverage cannot assert regions or precision"});
  if(m.cadence.pollIntervalSeconds&&m.cadence.staleAfterSeconds&&m.cadence.staleAfterSeconds<m.cadence.pollIntervalSeconds)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Stale threshold precedes poll interval"});
});
export type SourceManifest=z.infer<typeof sourceManifestSchema>;
const base={sourceId:sourceManifestIdSchema,idempotencyKey:z.string().regex(/^source-manifest-[A-Za-z0-9-]{8,100}$/),expectedSequence:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)};
export const sourceManifestInputSchema=z.discriminatedUnion("operation",[
 z.object({...base,operation:z.literal("declare"),expectedRegistryUpdatedAt:stamp,expectedRegistryFingerprint:z.string().regex(/^[a-f0-9]{64}$/),manifest:sourceManifestSchema}).strict(),
 z.object({...base,operation:z.literal("withdraw"),withdrawsEventId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),reason:z.enum(["superseded","source_removed","review_pending","operator_withdrawal"])}).strict(),
]);
export type SourceManifestInput=z.infer<typeof sourceManifestInputSchema>;
const hash=z.string().regex(/^[a-f0-9]{64}$/);
export const sourceManifestPayloadSchema=z.object({policy:z.literal("source_manifest_declaration_v1"),synthetic:z.literal(true),actorId:z.string().min(1).max(100),request:sourceManifestInputSchema,requestHash:hash,registryPin:z.object({updatedAt:stamp,fingerprint:hash}).strict().nullable(),manifestHash:hash,reviewState:z.literal("unreviewed"),sourceAdmissionAllowed:z.literal(false),liveFetchAllowed:z.literal(false)}).strict();
export const sourceManifestVersionSchema=z.object({eventId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),sequence:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),recordedAt:stamp,manifestHash:hash,operation:z.enum(["declare","withdraw"]),manifest:sourceManifestSchema.nullable(),withdrawsEventId:z.string().nullable()}).strict();
export const sourceManifestOverviewSchema=z.object({
 sourceMode:z.literal("synthetic_declaration"),reviewState:z.literal("unreviewed"),sourceAdmissionAllowed:z.literal(false),liveFetchAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),publicRecordsImported:z.literal(0),writeEnabled:z.boolean(),
 sources:z.array(z.object({id:sourceManifestIdSchema,updatedAt:stamp}).strict()).max(100),sourcesTruncated:z.boolean(),selectedSourceId:sourceManifestIdSchema.nullable(),
 registry:z.object({updatedAt:stamp,fingerprint:hash}).strict().nullable(),bindingState:z.enum(["no_declaration","unreviewed","withdrawn","registry_changed","registry_unavailable"]),
 current:sourceManifestVersionSchema.nullable(),history:z.array(sourceManifestVersionSchema).max(20),historyTruncated:z.boolean(),
}).strict();
export type SourceManifestOverview=z.infer<typeof sourceManifestOverviewSchema>;
export const sourceManifestQuerySchema=z.object({sourceId:sourceManifestIdSchema.optional()}).strict();
