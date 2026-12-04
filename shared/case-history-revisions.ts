import {z} from "zod";
import {caseHistoryQuerySchema,structuredCaseHistorySchema} from "./case-history.ts";
export const CASE_HISTORY_REVISED="atlas.command.case.history_revised.v1";
export const caseHistoryRevisionSchema=z.object({
 caseId:caseHistoryQuerySchema.shape.caseId,
 prior:z.object({sequence:z.number().int().positive().max(1000000),eventId:z.string().min(1).max(200),historyHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
 history:structuredCaseHistorySchema,
 reason:z.string().min(1).max(1000).refine(v=>v.trim().length>0,"Reason required"),
 idempotencyKey:z.string().min(1).max(180).regex(/^[A-Za-z0-9:._-]+$/),
}).strict();
export const caseHistoryRevisionPayloadSchema=z.object({policy:z.literal("synthetic_case_history_revision_v1"),synthetic:z.literal(true),actorId:z.string().min(1),scope:z.object({tenantId:z.string().min(1),organizationId:z.string().min(1),dataEnvironment:z.enum(["demo","synthetic_validation","development"])}).strict(),request:caseHistoryRevisionSchema,requestHash:z.string().regex(/^[a-f0-9]{64}$/),historyHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
