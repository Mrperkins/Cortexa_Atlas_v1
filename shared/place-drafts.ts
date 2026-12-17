import {z} from "zod";
import {regionBoundaryPinSchema,regionBoundaryVersionSchema} from "./region-boundaries.ts";
import {sourceManifestIdSchema} from "./source-manifests.ts";
import {sourceWorldReferenceQuerySchema,sourceWorldReferenceAuditSchema} from "./source-world-references.ts";
import {sourceWorldOverviewSchema} from "./source-world.ts";
const hash=z.string().regex(/^[a-f0-9]{64}$/),stamp=z.string().datetime({offset:true});
export const placeDraftQuerySchema=z.object({regionId:sourceManifestIdSchema,use:z.enum(["regional_briefing","case_context"])}).strict();
export const placeDraftPinSchema=sourceWorldReferenceQuerySchema.omit({caseId:true}).strict();
export const placeDraftInputSchema=z.object({
 regionId:sourceManifestIdSchema,use:z.enum(["regional_briefing","case_context"]),windowStart:stamp,windowEnd:stamp,caseId:sourceManifestIdSchema.optional(),
 pins:z.array(placeDraftPinSchema).min(1).max(10),boundaryPin:regionBoundaryPinSchema.optional(),expectedSequence:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1),idempotencyKey:z.string().regex(/^place-draft-[A-Za-z0-9-]{8,100}$/),
}).strict().superRefine((r,c)=>{if(Date.parse(r.windowStart)>Date.parse(r.windowEnd))c.addIssue({code:"custom",message:"Window end precedes start"});if(r.caseId&&r.use!=="case_context")c.addIssue({code:"custom",message:"Case inspection requires case-context use"});if(new Set(r.pins.map(p=>p.sourceId+":"+p.recordId)).size!==r.pins.length)c.addIssue({code:"custom",message:"Duplicate evidence pin"});});
export type PlaceDraftInput=z.infer<typeof placeDraftInputSchema>;
export const placeDraftCardSchema=z.object({pin:placeDraftPinSchema,observation:sourceWorldOverviewSchema.shape.rows.element,reference:sourceWorldReferenceAuditSchema}).strict();
export const placeDraftPayloadSchema=z.object({policy:z.enum(["synthetic_place_draft_v1","synthetic_place_draft_v2"]),synthetic:z.literal(true),actorId:z.string().min(1).max(100),request:placeDraftInputSchema,requestHash:hash,evaluatedAt:stamp,cards:z.array(placeDraftCardSchema).min(1).max(10),boundary:regionBoundaryVersionSchema.optional(),resultHash:hash}).strict();
export const placeDraftVersionSchema=z.object({eventId:z.string(),sequence:z.number().int().positive(),recordedAt:stamp,actorId:z.string(),request:placeDraftInputSchema,requestHash:hash,resultHash:hash,cardCount:z.number().int().positive().max(10),boundary:regionBoundaryVersionSchema.optional()}).strict();
export const placeDraftOverviewSchema=z.object({policy:z.literal("saved_synthetic_place_drafts_v1"),query:placeDraftQuerySchema,evaluatedAt:stamp,writeEnabled:z.boolean(),latest:placeDraftVersionSchema.nullable(),history:z.array(placeDraftVersionSchema).max(20),historyTruncated:z.boolean(),currentFixtureFit:z.boolean(),currentCards:z.array(placeDraftCardSchema).max(10),reasons:z.array(z.string()).min(1),clinicalUseAllowed:z.literal(false),sourceAdmissionAllowed:z.literal(false),patientLinkAllowed:z.literal(false),publicRecordsImported:z.literal(0)}).strict();
export type PlaceDraftOverview=z.infer<typeof placeDraftOverviewSchema>;
