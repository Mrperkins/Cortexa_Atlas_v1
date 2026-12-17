import {CasePlaceContextPanel} from "./case-place-context.tsx";
import React from "react";
import {PlaceClaimPanel} from "./place-claims.tsx";
import {PlaceClaimContentPanel} from "./place-claim-content.tsx";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {placeEvidenceAssessmentSchema,type PlaceEvidenceAssessment} from "../../../../shared/place-evidence.ts";
export function PlaceEvidenceView({data,failed,busy}:{data?:PlaceEvidenceAssessment;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Place evidence support"><h5>Place evidence support</h5><p>Structured metadata pointers do not verify publisher claims. A captured shape version does not approve boundary authority, containment or patient exposure.</p>
 {failed?<p role="alert">Evidence inspection unavailable; old details hidden. Reload the Place draft after a version conflict.</p>:busy?<p role="status">Checking evidence support…</p>:!visible?<p>No evidence inspection available.</p>:<><p>Draft {visible.draft.eventId}/{visible.draft.sequence}. Clinical use: blocked. {visible.reasons.join(", ")}.</p>
 {visible.capturedBoundary?<p>Captured boundary pin {visible.capturedBoundary.eventId}/{visible.capturedBoundary.sequence}; hash {visible.capturedBoundary.boundaryHash}; authority unreviewed.</p>:<p>Legacy draft: immutable boundary pin unavailable.</p>}{visible.boundary?<p>Current registry boundary {visible.boundary.regionId}: CRS {visible.boundary.srid}; valid {String(visible.boundary.valid)}; empty {String(visible.boundary.empty)}. Current diagnostic fingerprint {visible.boundary.currentGeometryFingerprint??"unavailable"}; registry geometry remains unversioned.</p>:<p>Current registry boundary unavailable.</p>}
 <ul>{visible.rows.map(r=><li key={r.recordId}>{r.measurement.parameter}: {r.measurement.value??"unknown"} {r.measurement.unit??"unit unknown"}; {r.evidenceState}, {r.verification}. <p>Exact saved-field pointers: {r.structuredSupport.paths.join(", ")}. Publisher span and entailment unavailable.</p><p>Published {r.temporal.publishedAt??"unknown"}; event {r.temporal.eventStart??"unknown"} to {r.temporal.eventEnd??"unknown"}; available at capture {String(r.temporal.availableAtCapture)}; requested-window overlap {String(r.temporal.overlapsRequestedWindow)}. {r.reasons.join(", ")}.</p></li>)}</ul></>}
 </section>;
}
export function PlaceEvidencePanel({pin}:{pin:{regionId:string;use:"regional_briefing"|"case_context";eventId:string;sequence:number;resultHash:string}}){
 const endpoint="/api/v1/command/place-drafts/evidence",query=useQuery({queryKey:[endpoint,pin],retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>placeEvidenceAssessmentSchema.parse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({...pin,sequence:String(pin.sequence)}))).json())});
 return <><PlaceEvidenceView data={query.data} failed={query.isError} busy={query.isFetching}/><PlaceClaimContentPanel key={pin.eventId+":"+pin.sequence+":"+pin.resultHash} scope={{regionId:pin.regionId,use:pin.use}} pin={query.data?.currentFixtureFit?pin:undefined} parentUnavailable={query.isError||query.isFetching}/>{!query.isError&&!query.isFetching&&query.data?.currentFixtureFit?<><PlaceClaimPanel key={pin.eventId+":"+pin.sequence+":"+pin.resultHash} pin={pin}/><CasePlaceContextPanel key={"case-context:"+pin.eventId+":"+pin.sequence+":"+pin.resultHash} pin={pin}/></>:null}</>;
}
