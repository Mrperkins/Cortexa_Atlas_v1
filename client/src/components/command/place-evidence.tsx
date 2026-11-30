import React from "react";
import {RegionBoundaryPanel} from "./region-boundaries.tsx";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {placeEvidenceAssessmentSchema,type PlaceEvidenceAssessment} from "../../../../shared/place-evidence.ts";
export function PlaceEvidenceView({data,failed,busy}:{data?:PlaceEvidenceAssessment;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Place evidence support"><h5>Place evidence support</h5><p>Structured metadata pointers do not verify publisher claims. Current boundary geometry is not an immutable approved boundary or patient exposure.</p>
 {failed?<p role="alert">Evidence inspection unavailable; old details hidden. Reload the Place draft after a version conflict.</p>:busy?<p role="status">Checking evidence support…</p>:!visible?<p>No evidence inspection available.</p>:<><p>Draft {visible.draft.eventId}/{visible.draft.sequence}. Clinical use: blocked. {visible.reasons.join(", ")}.</p>
 {visible.boundary?<p>Boundary {visible.boundary.regionId}: CRS {visible.boundary.srid}; valid {String(visible.boundary.valid)}; empty {String(visible.boundary.empty)}. Current fingerprint {visible.boundary.currentGeometryFingerprint??"unavailable"}; immutable boundary pin unavailable.</p>:<p>Boundary unavailable.</p>}
 <ul>{visible.rows.map(r=><li key={r.recordId}>{r.measurement.parameter}: {r.measurement.value??"unknown"} {r.measurement.unit??"unit unknown"}; {r.evidenceState}, {r.verification}. <p>Exact saved-field pointers: {r.structuredSupport.paths.join(", ")}. Publisher span and entailment unavailable.</p><p>Published {r.temporal.publishedAt??"unknown"}; event {r.temporal.eventStart??"unknown"} to {r.temporal.eventEnd??"unknown"}; available at capture {String(r.temporal.availableAtCapture)}; requested-window overlap {String(r.temporal.overlapsRequestedWindow)}. {r.reasons.join(", ")}.</p></li>)}</ul></>}
 </section>;
}
export function PlaceEvidencePanel({pin}:{pin:{regionId:string;use:"regional_briefing"|"case_context";eventId:string;sequence:number;resultHash:string}}){
 const endpoint="/api/v1/command/place-drafts/evidence",query=useQuery({queryKey:[endpoint,pin],retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>placeEvidenceAssessmentSchema.parse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({...pin,sequence:String(pin.sequence)}))).json())});
 return <><PlaceEvidenceView data={query.data} failed={query.isError} busy={query.isFetching}/><RegionBoundaryPanel key={pin.regionId} regionId={pin.regionId}/></>;
}
