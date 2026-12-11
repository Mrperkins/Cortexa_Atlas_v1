import {z} from 'zod';
import {PUBLIC_ADAPTER,publicJobStateSchema} from './public-source-jobs.ts';
import {publicJournalPinSchema} from './public-source-journal.ts';
import {publicProbeHealthAuditSchema} from './public-probe-health.ts';
import {publicMessageLineageAuditSchema} from './public-message-lineage.ts';
import {publicRevisionPreviewAuditSchema} from './public-message-revisions.ts';
export const PUBLIC_AUDIT_PAYLOAD_BUDGET=64*1024*1024;
export const publicHistoryResourcesSchema=z.object({payloadByteBudget:z.literal(PUBLIC_AUDIT_PAYLOAD_BUDGET),payloadBytesRead:z.number().int().min(0).max(PUBLIC_AUDIT_PAYLOAD_BUDGET),preflightQueries:z.number().int().min(0).max(41)}).strict();
export const publicHistoryAuditQuerySchema=z.object({}).strict();
export const publicHistoryAuditSchema=z.object({
 policy:z.literal('public_source_history_audit_v2'),adapter:z.literal(PUBLIC_ADAPTER.id),manifestHash:z.string().regex(/^[a-f0-9]{64}$/),parserVersion:z.literal(PUBLIC_ADAPTER.parserVersion),dataEnvironment:z.enum(['demo','synthetic_validation','development']),evaluatedAt:z.string().datetime({offset:true}),
 admission:z.enum(['disabled','missing_or_invalid','expired_or_scope_mismatch','configured_external_evidence']),state:z.enum(['available','history_limit','no_job','admission_unavailable']),pin:publicJournalPinSchema.nullable(),job:publicJobStateSchema.nullable(),
 pageSize:z.literal(25),receiptBudget:z.literal(1000),recordBudget:z.literal(25000),recordsScanned:z.number().int().min(0).max(25250),receiptsScanned:z.number().int().min(0).max(1001),pagesRead:z.number().int().min(0).max(41),complete:z.boolean(),limitReason:z.enum(['receipt_limit','record_limit','graph_limit','payload_limit']).nullable(),
 resources:publicHistoryResourcesSchema.optional(),
 health:publicProbeHealthAuditSchema.nullable(),lineage:publicMessageLineageAuditSchema.nullable(),revisionPreview:publicRevisionPreviewAuditSchema.nullable(),
 sourceFreshness:z.literal('unassessed'),sourceIndependence:z.literal('unassessed'),publicRecordsImported:z.literal(0),publisherContentRetained:z.literal(false),clinicalUseAllowed:z.literal(false),dispatchAuthorized:z.literal(false)
}).strict().superRefine((v,c)=>{
 if(v.limitReason==='payload_limit'&&(!v.resources||v.resources.preflightQueries!==v.pagesRead+1)||v.resources&&(v.resources.preflightQueries<v.pagesRead||!['payload_limit'].includes(v.limitReason??'')&&v.resources.preflightQueries!==v.pagesRead||!v.receiptsScanned&&v.resources.payloadBytesRead!==0||v.receiptsScanned>0&&v.resources.payloadBytesRead===0||v.resources.payloadBytesRead>v.pagesRead*25*1048576))c.addIssue({code:'custom',message:'History payload budget mismatch'});
 const active=['available','history_limit'].includes(v.state),ready=v.state==='available';
 if(active!==(v.pin!==null)||active!==(v.job!==null)||v.complete!==ready||ready!==(!!v.health&&!!v.lineage&&!!v.revisionPreview)||!ready&&(v.health||v.lineage||v.revisionPreview)||(v.state==='history_limit')!==(v.limitReason!==null)||!active&&(v.receiptsScanned||v.pagesRead||v.recordsScanned)||active&&v.admission!=='configured_external_evidence'||active&&v.pin!.jobVersion!==v.job!.version)c.addIssue({code:'custom',message:'History audit availability mismatch'});
 if(ready&&(!v.health!.historyComplete||v.health!.receiptsExamined!==v.receiptsScanned||v.health!.evaluatedAt!==v.evaluatedAt||v.health!.latestReceiptId!==v.pin!.headReceiptId||v.lineage!.state!=='available'||v.lineage!.receiptsExamined!==v.receiptsScanned||v.revisionPreview!.state!=='available'||v.receiptsScanned>1000||v.recordsScanned>25000||v.limitReason!==null))c.addIssue({code:'custom',message:'Incomplete history cannot establish counts or lineage'});
 if(ready&&(v.lineage!.messageVersionsExamined>v.recordsScanned||v.lineage!.messageVersionsExamined!==v.revisionPreview!.components.reduce((n,x)=>n+x.members.length,0))||v.recordsScanned>v.receiptsScanned*250)c.addIssue({code:'custom',message:'History record and graph counts mismatch'});
 if(v.limitReason==='record_limit'&&v.recordsScanned<=25000||v.limitReason==='receipt_limit'&&v.receiptsScanned!==1001||v.receiptsScanned>v.pagesRead*25||v.pagesRead>0&&v.pagesRead<Math.ceil(v.receiptsScanned/25))c.addIssue({code:'custom',message:'History scan budget mismatch'});
});
export type PublicHistoryAudit=z.infer<typeof publicHistoryAuditSchema>;
