import {z} from "zod";
import {caseHistoryQuerySchema} from "./case-history.ts";
import {caseHistoryVersionsSchema} from "./case-history-versions.ts";
export const CASE_HISTORY_OBSERVED="atlas.history.case_observation.captured.v1";
const snapshotId=z.string().regex(/^SYN-HISTORY-OBS-[a-f0-9-]{36}$/);
export const caseHistoryObservationQuerySchema=z.object({caseId:caseHistoryQuerySchema.shape.caseId,snapshotId}).strict();
export const caseHistoryObservationInputSchema=caseHistoryObservationQuerySchema.extend({prior:z.object({sequence:z.number().int().min(1).max(100),eventId:z.string().min(1).max(200),historyHash:z.string().regex(/^[a-f0-9]{64}$/).nullable()}).strict()}).strict();
export const caseHistoryObservationPayloadSchema=z.object({policy:z.literal("synthetic_case_history_observation_v1"),synthetic:z.literal(true),actorId:z.string().min(1).max(100),scope:z.object({tenantId:z.string(),organizationId:z.string(),dataEnvironment:z.enum(["demo","synthetic_validation","development"])}).strict(),request:caseHistoryObservationInputSchema,requestHash:z.string().regex(/^[a-f0-9]{64}$/),observedAt:z.string().datetime(),history:caseHistoryVersionsSchema,observationHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict().superRefine((v,c)=>{
 const h=v.history,p=v.request.prior;
 if(h.caseId!==v.request.caseId||h.dataEnvironment!==v.scope.dataEnvironment||h.current.sequence!==p.sequence||h.current.eventId!==p.eventId||h.selected.projectionVersion!==p.sequence||(h.selected.historyHash??null)!==p.historyHash||h.versions.some(x=>Date.parse(x.recordedAt)>Date.parse(v.observedAt)))c.addIssue({code:"custom",message:"Observation pins or recording interval mismatch"});
});
export const caseHistoryObservationSchema=z.object({basis:z.literal("observed_repeatable_read_transaction"),snapshotId,caseId:caseHistoryQuerySchema.shape.caseId,observedAt:z.string().datetime(),captureEventId:z.string().min(1),captureRecordedAt:z.string().datetime(),observationHash:z.string().regex(/^[a-f0-9]{64}$/),history:caseHistoryVersionsSchema,replayed:z.boolean(),arbitraryAsOfSupported:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false)}).strict().superRefine((v,c)=>{if(v.caseId!==v.history.caseId)c.addIssue({code:"custom",message:"Observation case mismatch"});});
export type CaseHistoryObservation=z.infer<typeof caseHistoryObservationSchema>;
