import {z} from "zod";
import {investigationCasePlaceQuerySchema} from "./investigation-case-place.ts";
import {caseHistoryOverviewSchema,type StructuredCaseHistory} from "./case-history.ts";
export const casePresentationQuerySchema=investigationCasePlaceQuerySchema.omit({snapshotId:true}).strict();
const kinds=["residence","travel","occupation","exposure","family_history","medication","intervention"] as const;
const count=z.number().int().min(0).max(100);
export const reportedInventorySchema=z.object({
 findings:z.object({present:count,absent:count,unknown:count,unknownOnset:count}).strict(),
 mixedLabels:z.array(z.object({label:z.string().min(1).max(1000),ids:z.array(z.string()).min(2).max(100),states:z.array(z.enum(["present","absent","unknown"])).min(2).max(3),onsetVariants:z.number().int().min(1).max(100)}).strict()).max(50),
 episodes:z.array(z.object({kind:z.enum(kinds),recorded:count}).strict()).length(7),
 investigations:z.object({measured:count,unknown:count,notPerformed:count}).strict(),
 onsetAgeRecorded:z.boolean(),
}).strict();
// Exact source labels only: no synonym/ontology matching, diagnosis inference,
// source-independence count or reconciliation of apparently conflicting reports.
export function reportedInventory(history:StructuredCaseHistory){
 const labels=new Map<string,StructuredCaseHistory["findings"]>();for(const f of history.findings){const list=labels.get(f.label)??[];list.push(f);labels.set(f.label,list);}
 return {findings:{present:history.findings.filter(f=>f.state==="present").length,absent:history.findings.filter(f=>f.state==="absent").length,unknown:history.findings.filter(f=>f.state==="unknown").length,unknownOnset:history.findings.filter(f=>f.onset.precision==="unknown").length},
 mixedLabels:[...labels].filter(([,v])=>new Set(v.map(f=>f.state)).size>1).map(([label,v])=>({label,ids:v.map(f=>f.id),states:[...new Set(v.map(f=>f.state))].sort(),onsetVariants:new Set(v.map(f=>JSON.stringify(f.onset))).size})),
 episodes:kinds.map(kind=>({kind,recorded:history.episodes.filter(e=>e.kind===kind).length})),
 investigations:{measured:history.investigations.filter(i=>i.state==="measured").length,unknown:history.investigations.filter(i=>i.state==="unknown").length,notPerformed:history.investigations.filter(i=>i.state==="not_performed").length},onsetAgeRecorded:history.onsetAge.precision!=="unknown"};
}
export const casePresentationSchema=z.object({policy:z.literal("synthetic_investigation_reported_presentation_v1"),query:casePresentationQuerySchema,evaluatedAt:z.string().datetime(),openingEventId:z.string().min(1).max(100),caseLinkId:z.string().min(1).max(100),case:caseHistoryOverviewSchema,inventory:reportedInventorySchema.nullable(),relationship:z.literal("reported_case_presentation_only"),sourceIndependence:z.literal("unassessed"),evidenceAttached:z.literal(false),hypothesisSupportEstablished:z.literal(false),outcomeCreditAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false)}).strict().superRefine((v,c)=>{if(v.query.caseId!==v.case.caseId||JSON.stringify(v.inventory)!==JSON.stringify(v.case.history?reportedInventory(v.case.history):null))c.addIssue({code:"custom",message:"Reported presentation/inventory binding mismatch"});});
export type CasePresentation=z.infer<typeof casePresentationSchema>;
