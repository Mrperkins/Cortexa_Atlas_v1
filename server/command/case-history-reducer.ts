import {reduceCanonicalEvent,type CanonicalProjectionState,type CanonicalProjectionEvent} from "./reducer.ts";
import {validateCaseHistoryRevisionEvent,assertCaseHistoryRevisionCaseScope} from "./case-history-revisions.ts";
import {manifestFingerprint} from "./source-manifests.ts";
// The original reducer/proofs remain dependency-free. The installed server's
// rebuild path explicitly adds the typed history decoder; no event is skipped.
export function reduceCanonicalEventWithHistory(state:CanonicalProjectionState,event:CanonicalProjectionEvent):CanonicalProjectionState{
 if(event.eventType!=="atlas.command.case.history_revised.v1")return reduceCanonicalEvent(state,event);
 const p=validateCaseHistoryRevisionEvent(event),r=p.request,current=state.cases[r.caseId],capsule=current?.capsule as Record<string,unknown>|undefined;
 if(!current)throw Error("case_history_revision_projection_conflict");
 assertCaseHistoryRevisionCaseScope(p,current);
 if(!current||current.subjectType!=="deidentified_subject"||current.patientId||current.sourceEventId!==r.prior.eventId||current.projectionVersion!==r.prior.sequence||manifestFingerprint(capsule?.structuredHistory)!==r.prior.historyHash)throw Error("case_history_revision_projection_conflict");
 return{...state,cases:{...state.cases,[r.caseId]:{...current,capsule:{...capsule,structuredHistory:r.history},sourceEventId:event.eventId,projectionVersion:event.streamSequence}}};
}
