import {z} from "zod";
import {placeDraftQuerySchema} from "./place-drafts.ts";
import {placeEvidenceQuerySchema} from "./place-evidence.ts";
import {placeClaimPreviewSchema,claimAssessmentSchema} from "./place-claims.ts";
const hash=z.string().regex(/^[a-f0-9]{64}$/),stamp=z.string().datetime({offset:true}),id=z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const common={expectedSequence:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),idempotencyKey:z.string().regex(/^place-claim-content-[A-Za-z0-9-]{8,100}$/)};
export const placeClaimContentInputSchema=z.discriminatedUnion("operation",[
 z.object({...common,operation:z.literal("capture"),pin:placeEvidenceQuerySchema}).strict(),
 z.object({...common,operation:z.literal("withdraw"),query:placeDraftQuerySchema,withdrawsEventId:id,reason:z.literal("operator_withdrawal")}).strict(),
]);
export const placeClaimContentPayloadSchema=z.object({policy:z.literal("synthetic_place_claim_content_v1"),synthetic:z.literal(true),tenantId:z.string(),organizationId:z.string(),dataEnvironment:z.enum(["demo","synthetic_validation","development"]),actorId:z.string().min(1).max(100),request:placeClaimContentInputSchema,requestHash:hash,evaluatedAt:stamp,validUntil:stamp.nullable(),preview:placeClaimPreviewSchema.nullable(),contentHash:hash}).strict();
export const placeClaimContentVersionSchema=z.object({eventId:id,sequence:z.number().int().positive(),recordedAt:stamp,actorId:z.string(),operation:z.enum(["capture","withdraw"]),validUntil:stamp.nullable(),pin:placeEvidenceQuerySchema.nullable(),withdrawsEventId:id.nullable(),requestHash:hash,contentHash:hash,documentCount:z.number().int().nonnegative().max(10),documentHashes:z.array(hash).max(10)}).strict();
export const placeClaimContentOverviewSchema=z.object({policy:z.literal("saved_place_claim_content_v1"),query:placeDraftQuerySchema,evaluatedAt:stamp,writeEnabled:z.boolean(),latest:placeClaimContentVersionSchema.nullable(),history:z.array(placeClaimContentVersionSchema).max(20),historyTruncated:z.boolean(),currentFixtureFit:z.boolean(),currentRows:z.array(claimAssessmentSchema).max(10),reasons:z.array(z.string()).min(1),publisherContentRetained:z.literal(false),sourceIndependence:z.literal("unassessed"),sourceAdmissionAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false),publicRecordsImported:z.literal(0)}).strict().superRefine((r,c)=>{
 if(r.currentFixtureFit!==(r.currentRows.length>0)||r.currentFixtureFit&&r.latest?.operation!=="capture"||r.currentRows.some(row=>row.state!=="supported_fixture"||!row.document||!row.span))c.addIssue({code:"custom",message:"Retained content currentness is inconsistent"});
 if(r.latest?.eventId!==r.history[0]?.eventId||r.latest?.sequence!==r.history[0]?.sequence)c.addIssue({code:"custom",message:"Retained content head/history mismatch"});
});
export type PlaceClaimContentInput=z.infer<typeof placeClaimContentInputSchema>;
export type PlaceClaimContentOverview=z.infer<typeof placeClaimContentOverviewSchema>;
export const placeClaimContentReceiptSchema=z.object({eventId:id,streamSequence:z.number().int().positive(),replayed:z.boolean(),contentPersisted:z.literal(true),publisherContentRetained:z.literal(false),sourceAdmissionAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false),publicRecordsImported:z.literal(0)}).strict();
export function parsePlaceClaimContentResponse(candidate:unknown,expected:unknown){
 const result=placeClaimContentOverviewSchema.parse(candidate),query=placeDraftQuerySchema.parse(expected);
 if(result.query.regionId!==query.regionId||result.query.use!==query.use)throw Error("place_claim_content_response_scope_conflict");
 return result;
}
