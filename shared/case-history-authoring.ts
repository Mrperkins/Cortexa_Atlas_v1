import {z} from "zod";
import {structuredCaseHistorySchema,type StructuredCaseHistory} from "./case-history.ts";
// Narrower UI subset of canonical case POST; its server policy remains authority.
export const syntheticCaseAuthoringSchema=z.object({
 caseId:z.string().regex(/^SYN-[A-Za-z0-9._:-]{1,96}$/),idempotencyKey:z.string().trim().min(8).max(180),
 subjectType:z.literal("deidentified_subject"),title:z.string().trim().min(1).max(200),unresolvedQuestion:z.string().trim().min(10).max(2000),
 capsule:z.object({patientStory:z.string().trim().min(1).max(5000),structuredHistory:structuredCaseHistorySchema}).strict(),verification:z.literal("unverified"),
}).strict().superRefine((v,c)=>{for(const kind of ["findings","episodes","investigations"] as const)for(const [i,row] of v.capsule.structuredHistory[kind].entries())if(!row.report.originalText.trim())c.addIssue({code:"custom",path:["capsule","structuredHistory",kind,i,"report","originalText"],message:"Original report statement required"});});
export type SyntheticCaseAuthoringRequest=z.infer<typeof syntheticCaseAuthoringSchema>;
export function emptyReportedHistory():StructuredCaseHistory{return{version:"case_history_v1",onsetAge:{precision:"unknown",value:null,unit:null},findings:[],episodes:[],investigations:[]};}
export function assertCaseAuthoringAccepted(value:unknown,caseId:string){return z.object({dataEnvironment:z.enum(["demo","synthetic_validation","development"]),synthetic:z.literal(true),accepted:z.literal(true),sourceOfTruth:z.literal("domain_event"),projectionStatus:z.literal("pending"),event:z.object({eventId:z.string().min(1),streamId:z.literal("case:"+caseId),streamSequence:z.literal(1),eventType:z.literal("atlas.command.case.opened.v1"),recordedAt:z.string().datetime({offset:true}),replayed:z.boolean()}).passthrough()}).passthrough().parse(value);}
