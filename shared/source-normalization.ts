import {z} from "zod";
import type {SourceManifest} from "./source-manifests.ts";
import {sourceManifestIdSchema} from "./source-manifests.ts";
import type {WorldRecord} from "./world-evidence.ts";

export const FIXTURE_PARSER="synthetic-air-v1";
export const FIXTURE_MAPPING={externalId:"id",publisherVersion:"version",eventTime:"event_time",publicationTime:"published_at",unit:"unit"} as const;
export const normalizationScenarios=["valid","duplicate","schema_drift","publisher_mismatch","coverage_mismatch","evidence_mismatch","unit_mismatch","missing_time","future_publication","stale","correction","retraction","version_conflict"] as const;
const hash=z.string().regex(/^[a-f0-9]{64}$/),stamp=z.string().datetime({offset:true});
export const sourceNormalizationInputSchema=z.object({sourceId:sourceManifestIdSchema,eventId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),sequence:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),manifestHash:hash,scenario:z.enum(normalizationScenarios)}).strict();
export type SourceNormalizationInput=z.infer<typeof sourceNormalizationInputSchema>;
export const sourceNormalizationPreviewSchema=z.object({
 policy:z.literal("synthetic_normalization_preview_v1"),sourceMode:z.literal("server_generated_fixture"),evaluatedAt:stamp,
 sourceId:sourceManifestIdSchema,declarationPin:z.object({eventId:z.string(),sequence:z.number().int().positive(),manifestHash:hash,parserVersion:z.string().nullable()}).strict(),
 fixtureVersion:z.literal("synthetic-air-v1"),scenario:z.enum(normalizationScenarios),sourceAdmissionAllowed:z.literal(false),liveFetchAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),persistenceApplied:z.literal(false),publicRecordsImported:z.literal(0),
 counts:z.object({received:z.number().int().nonnegative(),normalized:z.number().int().nonnegative(),rejected:z.number().int().nonnegative()}).strict(),
 rows:z.array(z.object({index:z.number().int().nonnegative(),rawSnapshotHash:hash,state:z.enum(["normalized_unreviewed","rejected"]),reasons:z.array(z.string()).max(30),normalized:z.object({externalId:sourceManifestIdSchema,publisherVersion:z.string(),eventAt:stamp,publishedAt:stamp,ingestedAt:stamp,evidenceKind:z.literal("observed"),regionId:z.literal("SYN-REGION"),precision:z.literal("county"),value:z.number().finite().nullable(),recordVersion:z.string().optional(),recordOperation:z.enum(["upsert","retract"]).optional(),supersedesVersion:z.string().optional(),unit:z.literal("ug/m3"),requestedUses:z.array(z.enum(["regional_briefing","case_context"])),parserVersion:z.literal("synthetic-air-v1"),declarationEventId:z.string(),declarationHash:hash}).strict().nullable()}).strict()).max(10),
 limitations:z.array(z.string()).min(1),
}).strict();
export type SourceNormalizationPreview=z.infer<typeof sourceNormalizationPreviewSchema>;

// Necessary declared semantics only; no rights, spatial containment, parser
// execution or entailment is established by a matching declaration.
export function declarationRecordFit(manifest:SourceManifest,record:WorldRecord):string[]{
 const reasons:string[]=[];
 if(manifest.evidenceKind==="unknown"||manifest.evidenceKind!==record.evidenceState)reasons.push("declaration_evidence_kind_mismatch");
 if(manifest.coverage.state!=="declared"||record.coverage.state!=="covered"||!record.coverage.regionIds.length||record.coverage.regionIds.some(id=>!manifest.coverage.regionIds.includes(id))||manifest.coverage.precision!==record.coverage.geographicPrecision)reasons.push("declaration_coverage_mismatch");
 if(!manifest.parserVersion)reasons.push("declaration_parser_unknown");
 const fields=Object.values(manifest.recordFields);
 if(fields.some(v=>!v)||new Set(fields).size!==fields.length)reasons.push("declaration_required_mapping_unavailable");
 return reasons;
}
