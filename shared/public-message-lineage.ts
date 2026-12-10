import {z} from "zod";
const stamp=z.string().datetime({offset:true}),hash=z.string().regex(/^[a-f0-9]{64}$/),text=z.string().min(1).max(200);
function lineageSchema<V extends string>(version:V,limit:number){return z.object({
 version:z.literal(version),state:z.enum(["available","history_limit"]),scope:z.literal("current_admission_only"),receiptsExamined:z.number().int().min(0).max(limit+1),messageVersionsExamined:z.number().int().min(0).max(1000),
 edges:z.array(z.object({sourceReceiptId:z.string().uuid(),sourceTransport:z.enum(["public_network","recorded_fixture"]),sourceRecordHash:hash,sourceSender:text,sourceIdentifier:text,sourceSent:stamp,messageType:z.enum(["Update","Cancel"]),target:z.object({sender:text,identifier:text,sent:stamp}).strict(),resolution:z.enum(["resolved","missing","conflicting","not_earlier","source_conflicting"]),targetReceiptId:z.string().uuid().nullable(),targetTransport:z.enum(["public_network","recorded_fixture"]).nullable(),targetRecordHash:hash.nullable()}).strict()).max(1000),
 clinicalUseAllowed:z.literal(false),correctionsApplied:z.literal(false),patientLinkAllowed:z.literal(false)
}).strict().superRefine((v,c)=>{if(v.state==="history_limit"&&(v.edges.length||v.messageVersionsExamined)||v.edges.some(e=>(e.resolution==="resolved")!==!!(e.targetReceiptId&&e.targetRecordHash)||(e.targetReceiptId===null)!==(e.targetRecordHash===null)||(e.targetReceiptId===null)!==(e.targetTransport===null)))c.addIssue({code:"custom",message:"Lineage evidence must agree with resolution and bounded history"});});
}
export const publicMessageLineageSchema=lineageSchema("public_message_lineage_v1",100);
export const publicMessageLineageAuditSchema=lineageSchema("public_message_lineage_audit_v2",1000);
export type PublicMessageLineageAudit=z.infer<typeof publicMessageLineageAuditSchema>;
export type PublicMessageLineage=z.infer<typeof publicMessageLineageSchema>;
