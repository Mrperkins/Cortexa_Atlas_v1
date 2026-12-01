import React from "react";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {PlaceDraftPanel} from "./place-drafts";
import {RegionBoundaryPanel} from "./region-boundaries";
import {regionBoundaryOverviewSchema} from "../../../../shared/region-boundaries.ts";
import type {PlaceDraftInput} from "../../../../shared/place-drafts.ts";
export function BoundaryBoundPlacePanel({evidence}:{evidence:Omit<PlaceDraftInput,"caseId"|"expectedSequence"|"idempotencyKey"|"boundaryPin">}){
 const endpoint="/api/v1/command/region-boundaries",regionId=evidence.regionId;
 const query=useQuery({queryKey:[endpoint,regionId],retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>regionBoundaryOverviewSchema.parse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({regionId}))).json())});
 const current=!query.isError&&!query.isFetching&&query.data?.currentBindingMatches?query.data.latest:null;
 const boundaryPin=current?{eventId:current.eventId,sequence:current.sequence,boundaryHash:current.boundaryHash}:undefined;
 return <section><RegionBoundaryPanel regionId={regionId}/><PlaceDraftPanel evidence={evidence} boundaryRequired boundaryPin={boundaryPin}/></section>;
}
