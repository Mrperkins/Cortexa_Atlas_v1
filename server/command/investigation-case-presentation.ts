import {sql,type SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {casePresentationQuerySchema,casePresentationSchema,reportedInventory} from "../../shared/investigation-case-presentation.ts";
import {readInvestigationCasePlaceParent} from "./investigation-case-place.ts";
import {readCaseHistoryVersions} from "./case-history-versions.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
import {manifestFingerprint} from "./source-manifests.ts";
type Reader={execute(q:SQL):Promise<{rows:unknown[]}>};
async function presentationClock(tx:Reader){const r=(await tx.execute(sql`SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS "readOnly",clock_timestamp() AS "now"`)).rows[0] as any;const at=r?.now instanceof Date?r.now.toISOString():r?.now;if(r?.isolation!=="repeatable read"||r?.readOnly!=="on"||typeof at!=="string"||!Number.isFinite(Date.parse(at)))throw Error("case_presentation_not_ready");return new Date(at).toISOString();}
export async function readInvestigationCasePresentation(tx:Reader,c:AtlasRequestContext,candidate:unknown){
 assertWorldDraftAccess(c);const q=casePresentationQuerySchema.parse(candidate),start=await presentationClock(tx);assertWorldDraftAccess(c,Date.parse(start));
 const parent=await readInvestigationCasePlaceParent(tx,c,q);if(!parent)return null;
 const versions=await readCaseHistoryVersions(tx,c,{caseId:q.caseId});if(!versions)return null;const history=versions.selected;
 if(history.caseId!==q.caseId||history.dataEnvironment!==c.dataEnvironment||history.history&&history.historyHash!==manifestFingerprint(history.history))throw Error("case_presentation_not_ready");
 const result=casePresentationSchema.parse({policy:"synthetic_investigation_reported_presentation_v1",query:q,evaluatedAt:await presentationClock(tx),...parent,case:history,inventory:history.history?reportedInventory(history.history):null,relationship:"reported_case_presentation_only",sourceIndependence:"unassessed",evidenceAttached:false,hypothesisSupportEstablished:false,outcomeCreditAllowed:false,clinicalUseAllowed:false,patientLinkAllowed:false});
 assertWorldDraftAccess(c,Date.parse(await presentationClock(tx)));return result;
}
