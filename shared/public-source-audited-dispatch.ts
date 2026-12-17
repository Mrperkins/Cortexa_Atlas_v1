import {z} from 'zod';
import {publicHistoryResourcesSchema} from './public-source-history-audit.ts';
import {PUBLIC_ADAPTER} from './public-source-jobs.ts';
import {publicJournalPinSchema} from './public-source-journal.ts';
import {publicDispatchResultSchema} from './public-source-dispatch.ts';
export const publicAuditedDispatchInputSchema=z.object({}).strict();
export const publicAuditedDispatchResultSchema=z.object({
 policy:z.literal('public_source_audited_due_dispatch_v2'),adapter:z.literal(PUBLIC_ADAPTER.id),manifestHash:z.string().regex(/^[a-f0-9]{64}$/),parserVersion:z.literal(PUBLIC_ADAPTER.parserVersion),dataEnvironment:z.enum(['demo','synthetic_validation','development']),evaluatedAt:z.string().datetime({offset:true}),admission:z.enum(['disabled','missing_or_invalid','expired_or_scope_mismatch','configured_external_evidence']),
 state:z.enum(['mode_disabled','admission_unavailable','job_unregistered','history_limit','evaluated']),
 audit:z.object({pin:publicJournalPinSchema,evaluatedAt:z.string().datetime({offset:true}),complete:z.boolean(),receiptsScanned:z.number().int().min(0).max(1001),recordsScanned:z.number().int().min(0).max(25250),pagesRead:z.number().int().min(1).max(41),resources:publicHistoryResourcesSchema.optional(),limitReason:z.enum(['receipt_limit','record_limit','graph_limit','payload_limit']).nullable()}).strict().nullable(),
 result:publicDispatchResultSchema.nullable(),sourceFreshness:z.literal('unassessed'),sourceIndependence:z.literal('unassessed'),publicRecordsImported:z.literal(0),publisherContentRetained:z.literal(false),clinicalUseAllowed:z.literal(false)
}).strict().superRefine((v,c)=>{
 if(v.audit?.limitReason==='payload_limit'&&(!v.audit.resources||v.audit.resources.preflightQueries!==v.audit.pagesRead+1))c.addIssue({code:'custom',message:'Missing payload preflight refusal'});
 if(v.audit?.resources&&(v.audit.resources.preflightQueries!==v.audit.pagesRead+(v.audit.limitReason==='payload_limit'?1:0)||v.audit.resources.payloadBytesRead>v.audit.pagesRead*25*1048576||v.audit.receiptsScanned>0&&v.audit.resources.payloadBytesRead===0))c.addIssue({code:'custom',message:'Audited dispatch payload counters mismatch'});
 const evaluated=v.state==='evaluated',active=evaluated||v.state==='history_limit',a=v.audit,r=v.result;
 if(evaluated!==(r!==null)||active!==(a!==null)||active&&v.admission!=='configured_external_evidence'||v.state==='admission_unavailable'&&v.admission==='configured_external_evidence'||v.state==='job_unregistered'&&v.admission!=='configured_external_evidence'||a&&(a.complete!==evaluated||a.evaluatedAt!==v.evaluatedAt||(a.limitReason===null)!==a.complete||a.receiptsScanned>a.pagesRead*25||a.recordsScanned>a.receiptsScanned*250||a.complete&&(a.receiptsScanned>1000||a.recordsScanned>25000))||r&&(r.observedVersion!==a?.pin.jobVersion||r.evaluatedAt!==v.evaluatedAt||r.adapter!==v.adapter||r.manifestHash!==v.manifestHash||r.parserVersion!==v.parserVersion||r.admission!==v.admission||r.dataEnvironment!==v.dataEnvironment))c.addIssue({code:'custom',message:'Audited dispatch evidence mismatch'});
});
export type PublicAuditedDispatchResult=z.infer<typeof publicAuditedDispatchResultSchema>;
