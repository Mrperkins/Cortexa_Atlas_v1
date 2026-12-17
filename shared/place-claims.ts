import {z} from "zod";
import {placeEvidenceQuerySchema} from "./place-evidence.ts";
import {sourceWorldPinSchema} from "./source-world.ts";

const stamp=z.string().datetime({offset:true}),hash=z.string().regex(/^[a-f0-9]{64}$/);
export const CLAIM_FIXTURE_VERSION="synthetic_structured_claim_v1" as const;
export const claimScenarioSchema=z.enum(["exact","missing_span","metadata_only","value_conflict","unit_conflict","evidence_conflict","region_conflict","time_conflict","future_publication","hash_conflict","quote_conflict","retention_denied","use_denied","retracted","prompt_text"]);
export const placeClaimQuerySchema=placeEvidenceQuerySchema.extend({scenario:claimScenarioSchema}).strict();
export const structuredObservationClaimSchema=z.object({parameter:z.string().min(1).max(100),value:z.number().finite(),unit:z.string().min(1).max(100),evidenceState:z.enum(["observed","reported","modeled","forecast"]),regionId:z.string().min(1).max(100),eventAt:stamp}).strict();
export const observationClaimSchema=structuredObservationClaimSchema.extend({value:z.number().finite().nullable(),unit:z.string().min(1).max(100).nullable(),eventAt:stamp.nullable()}).strict();
export const claimDocumentSchema=z.object({
 version:z.literal(CLAIM_FIXTURE_VERSION),origin:z.literal("server_generated_fixture"),sourcePin:sourceWorldPinSchema,
 text:z.string().max(8192),documentHash:hash,hashMethod:z.literal("canonical_json_sha256_of_text"),publishedAt:stamp,
 contentKind:z.enum(["structured_observation","metadata_only"]),retention:z.enum(["synthetic_fixture","not_permitted"]),
 permittedUses:z.array(z.enum(["regional_briefing","case_context"])).max(2),status:z.enum(["current","retracted"]),
}).strict();
export const claimSpanSchema=z.object({start:z.number().int().nonnegative(),end:z.number().int().positive(),offsetUnit:z.literal("utf16_code_unit"),quote:z.string().min(1).max(4096)}).strict();
export const claimAssessmentSchema=z.object({
 recordId:z.string(),claim:observationClaimSchema,sourcePin:sourceWorldPinSchema,
 document:claimDocumentSchema.nullable(),span:claimSpanSchema.nullable(),
 state:z.enum(["supported_fixture","contradicted","unavailable","ineligible"]),reasons:z.array(z.string()).min(1),
 publisherEntailment:z.literal("unavailable"),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false),
}).strict();
export const placeClaimPreviewSchema=z.object({
 policy:z.literal("place_structured_claim_preview_v1"),evaluatedAt:stamp,query:placeClaimQuerySchema,
 currentFixtureFit:z.boolean(),rows:z.array(claimAssessmentSchema).max(10),resultHash:hash,
 persistenceApplied:z.literal(false),sourceAdmissionAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false),publicRecordsImported:z.literal(0),
 limitations:z.array(z.string()).min(1),
}).strict();
export type ClaimDocument=z.infer<typeof claimDocumentSchema>;
export type ClaimSpan=z.infer<typeof claimSpanSchema>;
export type StructuredObservationClaim=z.infer<typeof structuredObservationClaimSchema>;
export type ClaimAssessment=z.infer<typeof claimAssessmentSchema>;
export type PlaceClaimPreview=z.infer<typeof placeClaimPreviewSchema>;
export function parsePlaceClaimResponse(candidate:unknown,expected:unknown){
 const result=placeClaimPreviewSchema.parse(candidate),query=placeClaimQuerySchema.parse(expected);
 if(Object.keys(query).some(key=>result.query[key as keyof typeof query]!==query[key as keyof typeof query]))throw Error("place_claim_response_pin_conflict");
 return result;
}
