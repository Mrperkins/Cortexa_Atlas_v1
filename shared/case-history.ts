import {z} from "zod";
const text=z.string().min(1).max(1000).refine(v=>v.trim().length>0,"Blank text"),id=z.string().min(1).max(200).regex(/^[A-Za-z0-9:._/-]+$/);
export const historyTimeSchema=z.discriminatedUnion("precision",[
 z.object({precision:z.literal("unknown"),value:z.null()}).strict(),
 z.object({precision:z.literal("exact"),value:z.string().datetime({offset:true})}).strict(),
 z.object({precision:z.literal("day"),value:z.string().regex(/^[12]\d{3}-\d{2}-\d{2}$/)}).strict(),
 z.object({precision:z.literal("month"),value:z.string().regex(/^[12]\d{3}-\d{2}$/)}).strict(),
 z.object({precision:z.literal("year"),value:z.string().regex(/^[12]\d{3}$/)}).strict(),
]).superRefine((v,c)=>{if(v.precision!=="unknown"&&v.precision!=="exact"){
 const day=v.precision==="year"?v.value+"-01-01":v.precision==="month"?v.value+"-01":v.value;
 const n=Date.parse(day+"T00:00:00.000Z");if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==day)c.addIssue({code:"custom",message:"Invalid calendar date"});
}});
export type HistoryTime=z.infer<typeof historyTimeSchema>;
// Internal comparison bounds never replace the source precision in the payload/UI.
export function historyTimeBounds(t:HistoryTime):[number,number]|null{
 if(t.precision==="unknown")return null;
 if(t.precision==="exact"){const n=Date.parse(t.value);return[n,n];}
 const [year,month=1,day=1]=t.value.split("-").map(Number),start=Date.UTC(year,month-1,day);
 const end=t.precision==="year"?Date.UTC(year+1,0,1):t.precision==="month"?Date.UTC(year,month,1):Date.UTC(year,month-1,day+1);
 return[start,end-1];
}
const age=z.object({precision:z.enum(["exact","approximate","unknown"]),value:z.number().finite().min(0).max(1000000).nullable(),unit:z.enum(["days","months","years"]).nullable()}).strict().superRefine((v,c)=>{if(v.precision==="unknown"?(v.value!==null||v.unit!==null):(v.value===null||v.unit===null))c.addIssue({code:"custom",message:"Age precision and value must agree"});});
const report=z.object({kind:z.enum(["source_report","patient_report","caregiver_report","recorded_fixture"]),sourceRef:id,originalText:z.string().min(1).max(1000)}).strict();
const finding=z.object({id,label:text,state:z.enum(["present","absent","unknown"]),onset:historyTimeSchema,report}).strict();
export const caseHistoryFindingSchema=finding;
const episode=z.object({id,kind:z.enum(["residence","travel","occupation","exposure","family_history","medication","intervention"]),label:text,start:historyTimeSchema,end:historyTimeSchema,placeRef:id.optional(),route:text.optional(),report}).strict().superRefine((v,c)=>{const a=historyTimeBounds(v.start),b=historyTimeBounds(v.end);if(a&&b&&a[0]>b[1])c.addIssue({code:"custom",message:"History window end certainly precedes start"});});
export const caseHistoryEpisodeSchema=episode;
const investigation=z.object({id,label:text,state:z.enum(["measured","unknown","not_performed"]),value:z.number().finite().nullable(),unit:z.string().min(1).max(40).refine(v=>v.trim().length>0,"Blank unit").nullable(),at:historyTimeSchema,report}).strict().superRefine((v,c)=>{if(v.state==="measured"?(v.value===null||v.unit===null):v.value!==null)c.addIssue({code:"custom",message:"Measurement state/value/unit disagree"});});
export const structuredCaseHistorySchema=z.object({version:z.literal("case_history_v1"),onsetAge:age,findings:z.array(finding).max(100),episodes:z.array(episode).max(100),investigations:z.array(investigation).max(100)}).strict().superRefine((v,c)=>{const ids=[...v.findings,...v.episodes,...v.investigations].map(x=>x.id);if(new Set(ids).size!==ids.length)c.addIssue({code:"custom",message:"History IDs must be unique"});});
export type StructuredCaseHistory=z.infer<typeof structuredCaseHistorySchema>;
// Legacy connector capsules were opaque JSON. Only the explicit new version is
// interpreted; unknown historical fields are retained unchanged, never admitted
// as structured history. New case-command intake accepts v1 only.
export function assertStructuredCaseHistory(capsule:Record<string,unknown>){const v=capsule.structuredHistory;if(v&&typeof v==="object"&&!Array.isArray(v)&&(v as Record<string,unknown>).version==="case_history_v1")structuredCaseHistorySchema.parse(v);}
export const caseHistoryQuerySchema=z.object({caseId:z.string().regex(/^SYN-[A-Za-z0-9._:-]{1,96}$/)}).strict();
export const caseHistoryOverviewSchema=z.object({dataEnvironment:z.enum(["demo","synthetic_validation","development"]),synthetic:z.literal(true),caseId:caseHistoryQuerySchema.shape.caseId,projectionVersion:z.number().int().positive(),sourceEventId:z.string().min(1).max(200),historyHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),availability:z.enum(["available","not_recorded","unsupported"]),history:structuredCaseHistorySchema.nullable(),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false)}).strict().superRefine((v,c)=>{if((v.availability==="available")!==(v.history!==null))c.addIssue({code:"custom",message:"History availability must agree with payload"});});
export type CaseHistoryOverview=z.infer<typeof caseHistoryOverviewSchema>;
