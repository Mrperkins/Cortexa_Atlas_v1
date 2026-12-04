import {z} from "zod";
import {caseHistoryEpisodeSchema,caseHistoryQuerySchema,historyTimeBounds,type StructuredCaseHistory} from "./case-history.ts";
import {placeEvidenceQuerySchema,placeEvidenceAssessmentSchema} from "./place-evidence.ts";
const sequence=z.union([z.number(),z.string().regex(/^[1-9]\d{0,15}$/).transform(Number)]).pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER));
export const casePlaceContextQuerySchema=placeEvidenceQuerySchema.omit({sequence:true}).extend({sequence,caseId:caseHistoryQuerySchema.shape.caseId,episodeId:z.string().min(1).max(200).regex(/^[A-Za-z0-9:._/-]+$/),caseSequence:sequence,caseEventId:z.string().min(1).max(200),caseHistoryHash:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
export const casePlaceIntervalFitSchema=z.enum(["certain_metadata_overlap","possible_metadata_overlap","disjoint_metadata_intervals","unknown_metadata_interval"]);
export function casePlaceIntervalFit(episode:StructuredCaseHistory["episodes"][number],eventStart:string|null,eventEnd:string|null):z.infer<typeof casePlaceIntervalFitSchema>{
 const s=historyTimeBounds(episode.start),e=historyTimeBounds(episode.end),a=eventStart===null?NaN:Date.parse(eventStart),b=eventEnd===null?NaN:Date.parse(eventEnd);
 if(!s||!e||!Number.isFinite(a)||!Number.isFinite(b)||a>b)return "unknown_metadata_interval";
 if(e[1]<a||s[0]>b)return "disjoint_metadata_intervals";
 if(s[1]<=b&&e[0]>=a)return "certain_metadata_overlap";
 return "possible_metadata_overlap";
}
export const casePlaceContextSchema=z.object({policy:z.literal("synthetic_case_place_context_v1"),query:casePlaceContextQuerySchema,evaluatedAt:z.string().datetime(),episode:caseHistoryEpisodeSchema,reportedPlaceFit:z.enum(["reported_reference_equal_only","reported_reference_differs","reported_reference_not_recorded"]),rows:z.array(placeEvidenceAssessmentSchema.shape.rows.element.extend({intervalFit:casePlaceIntervalFitSchema}).strict()).min(1).max(10),geographicContainmentEstablished:z.literal(false),exposureEstablished:z.literal(false),clinicalRelevanceEstablished:z.literal(false),sourceAuthorityEstablished:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false),publicRecordsImported:z.literal(0)}).strict().superRefine((v,c)=>{if(v.episode.id!==v.query.episodeId)c.addIssue({code:"custom",message:"Episode mismatch"});});
export type CasePlaceContext=z.infer<typeof casePlaceContextSchema>;
