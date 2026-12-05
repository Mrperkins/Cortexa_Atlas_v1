import {z} from "zod";
import {casePlaceObservationQuerySchema,casePlaceObservationSchema} from "./case-place-observations.ts";
const identifier=z.string().min(1).max(100).regex(/^[A-Za-z0-9:._-]+$/);
const sequence=z.union([z.number(),z.string().regex(/^[1-9]\d{0,15}$/).transform(Number)]).pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER));
export const investigationCasePlaceQuerySchema=casePlaceObservationQuerySchema.extend({
 investigationId:identifier.regex(/^SYN-INV-/),investigationEventId:identifier,investigationSequence:sequence,
}).strict();
export const investigationCasePlaceSchema=z.object({
 policy:z.literal("synthetic_investigation_case_place_inspection_v1"),query:investigationCasePlaceQuerySchema,
 evaluatedAt:z.string().datetime(),openingEventId:identifier,caseLinkId:identifier,
 relationship:z.literal("context_only_unreviewed"),observation:casePlaceObservationSchema,
 evidenceAttached:z.literal(false),hypothesisSupportEstablished:z.literal(false),outcomeCreditAllowed:z.literal(false),
 clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false),
}).strict().superRefine((v,c)=>{if(v.query.caseId!==v.observation.caseId||v.query.snapshotId!==v.observation.snapshotId||Date.parse(v.evaluatedAt)<Date.parse(v.observation.evaluatedAt))c.addIssue({code:"custom",message:"Investigation observation pins mismatch"});});
export type InvestigationCasePlace=z.infer<typeof investigationCasePlaceSchema>;
