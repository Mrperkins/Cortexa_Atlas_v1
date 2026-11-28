import { readSourceManifest } from "./source-manifests.ts";
import { declarationRecordFit } from "../../shared/source-normalization.ts";
import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { evaluatePolicy, type AtlasRequestContext } from "../../shared/security.ts";
import { worldRecordSchema, type WorldRecord } from "../../shared/world-evidence.ts";
import { worldDraftVersionSchema } from "../../shared/world-drafts.ts";
import { worldReferencePinSchema, worldReferenceAuditSchema, type WorldReferenceAudit, type WorldReferenceEdge } from "../../shared/world-references.ts";
import { assertWorldDraftAccess, readWorldDrafts } from "./world-drafts.ts";

type Reader = { execute(query: SQL): Promise<{ rows: unknown[] }> };
type Database = Reader & { transaction<T>(fn: (tx: Reader) => Promise<T>, config: { isolationLevel: "repeatable read"; accessMode: "read only" }): Promise<T> };
type Snapshot = z.infer<typeof worldDraftVersionSchema>;
const stamp = z.string().datetime({offset:true});
const sourceRow = z.object({id:z.string(),license:z.string().nullable(),permittedUses:z.array(z.string()).max(100),updatedAt:stamp}).strict();
const regionRow = z.object({id:z.string(),updatedAt:stamp}).strict();
const caseRow = z.object({id:z.string(),projectionVersion:z.number().int().positive(),updatedAt:stamp,sourceRecordedAt:stamp}).strict();
export type WorldReferenceRegistry = { sources:z.infer<typeof sourceRow>[]; regions:z.infer<typeof regionRow>[]; cases:z.infer<typeof caseRow>[]; caseReadAllowed:boolean; declarations?:{sourceId:string;result:Awaited<ReturnType<typeof readSourceManifest>>}[] };

function references(record: WorldRecord): {relation:WorldReferenceEdge["relation"];id:string|null;internal:boolean;kinds?:WorldRecord["kind"][]}[] {
  const out:ReturnType<typeof references> = [ {relation:"source",id:record.source.sourceId,internal:false},
    ...record.coverage.regionIds.map(id=>({relation:"region" as const,id,internal:false})) ];
  const add=(relation:WorldReferenceEdge["relation"],id:string|null,internal:boolean,kinds?:WorldRecord["kind"][])=>out.push({relation,id,internal,kinds});
  if(record.supersedesId)add("supersedes",record.supersedesId,true,[record.kind]);
  switch(record.kind){
    case "service_area": add("boundary",record.payload.boundaryRef,false);break;
    case "hazard": add("clinical_review",record.payload.clinicalReviewRef,false);break;
    case "industrial_asset": record.payload.permitRefs.forEach(id=>add("permit",id,false));record.payload.releaseEvidenceIds.forEach(id=>add("release",id,true,["environmental_observation"]));break;
    case "forecast_artifact": record.payload.inputEvidenceIds.forEach(id=>add("forecast_input",id,true,["population_series","environmental_observation","vector_observation"]));add("model_validation",record.payload.validationRef,false);break;
    case "exposure_context": add("case",record.payload.caseId,false);add("place",record.payload.placeId,true,["service_area","industrial_asset"]);record.payload.evidenceIds.forEach(id=>add("evidence",id,true));break;
    case "briefing_card": add("place",record.payload.serviceAreaId,true,["service_area"]);record.payload.evidenceIds.forEach(id=>add("evidence",id,true));break;
    case "briefing": add("place",record.payload.serviceAreaId,true,["service_area"]);record.payload.cardIds.forEach(id=>add("card",id,true,["briefing_card"]));break;
  }
  return out;
}

// Structural reference inspection only. Neither same-snapshot pins nor mutable
// registry matches authorize evidence, resolve geometry or establish entailment.
export function auditWorldReferences(context: AtlasRequestContext, snapshot: Snapshot, candidates: unknown[], registry: WorldReferenceRegistry, now=Date.now()): WorldReferenceAudit {
  assertWorldDraftAccess(context,now);worldDraftVersionSchema.parse(snapshot);
  const records=z.array(worldRecordSchema).max(100).parse(candidates), byId=new Map(records.map(r=>[r.id,r]));
  if(byId.size!==records.length)throw new Error("world_reference_duplicate_not_ready");
  for(const r of records)if(r.tenantId!==context.principal.tenantId||r.dataEnvironment!==context.dataEnvironment||r.sensitivity!=="synthetic")throw new Error("world_reference_access_denied");
  if(Date.parse(snapshot.recordedAt)>now||Date.parse(snapshot.asOf)>Date.parse(snapshot.recordedAt))throw new Error("world_reference_snapshot_not_ready");
  const adjacency=new Map(records.map(r=>[r.id,references(r).filter(e=>e.internal&&e.id&&byId.has(e.id)).map(e=>e.id!)]));
  const reaches=(start:string,target:string,seen=new Set<string>()):boolean=>{if(start===target)return true;if(seen.has(start))return false;seen.add(start);return(adjacency.get(start)??[]).some(id=>reaches(id,target,seen));};
  const edges:WorldReferenceEdge[]=[];
  for(const from of records)for(const ref of references(from)){
    const reasons:string[]=[],target=ref.internal&&ref.id?byId.get(ref.id):undefined;
    let state:WorldReferenceEdge["state"]="unavailable",targetVersion:WorldReferenceEdge["targetVersion"]=null,declarationPin:WorldReferenceEdge["declarationPin"]=null;
    if(ref.internal){
      if(!target)reasons.push("target_missing_from_pinned_snapshot");
      else {
        if(ref.kinds&&!ref.kinds.includes(target.kind))reasons.push("target_kind_mismatch");
        if(reaches(target.id,from.id))reasons.push("reference_cycle");
        if(!target.times.publishedAt||Date.parse(target.times.publishedAt)>Date.parse(snapshot.asOf)||Date.parse(target.times.ingestedAt)>Date.parse(snapshot.asOf))reasons.push("target_not_available_at_snapshot");
        if(target.times.expiresAt&&Date.parse(target.times.expiresAt)<=now)reasons.push("target_expired");
        const use=from.kind==="exposure_context"?"case_context":"regional_briefing";
        if(target.source.rightsState!=="reviewed"||!target.source.permittedUses.includes(use))reasons.push("target_source_use_unavailable");
        if(from.coverage.state!=="covered"||target.coverage.state!=="covered"||from.coverage.regionIds.some(id=>!target.coverage.regionIds.includes(id)))reasons.push("target_coverage_mismatch");
        if(from.kind==="briefing_card"&&target.evidenceState==="forecast"&&from.evidenceState!=="forecast")reasons.push("forecast_state_not_preserved");
        if(!reasons.length){state="snapshot_match";targetVersion={eventId:snapshot.eventId,sequence:snapshot.sequence,sourceVersion:target.source.version,rawSnapshotHash:target.source.rawSnapshotHash};reasons.push("same_snapshot_structure_only");}
      }
    }else {
      const match=ref.relation==="source"?registry.sources.find(r=>r.id===ref.id):ref.relation==="region"?registry.regions.find(r=>r.id===ref.id):ref.relation==="case"&&registry.caseReadAllowed?registry.cases.find(r=>r.id===ref.id):undefined;
      if(match){
        state="registry_match_unversioned";
        if(Date.parse(match.updatedAt)>now){state="unavailable";reasons.push("registry_timestamp_future");}
        reasons.push(ref.relation==="source"?"immutable_source_manifest_unavailable":ref.relation==="region"?"registry_boundary_version_unavailable":"case_projection_version_not_pinned");
        if(Date.parse(match.updatedAt)>Date.parse(snapshot.asOf))reasons.push("registry_changed_after_snapshot");
        if(ref.relation==="source"){
          const source=match as z.infer<typeof sourceRow>;
          const use=from.kind==="exposure_context"?"case_context":"regional_briefing";
          if(!source.license)reasons.push("registry_license_unknown");
          if(!source.permittedUses.includes(use))reasons.push("registry_use_not_declared");
        }
        if(ref.relation==="case"&&Date.parse((match as z.infer<typeof caseRow>).sourceRecordedAt)>Date.parse(snapshot.asOf))reasons.push("case_source_not_available_at_snapshot");
      }else reasons.push(ref.relation==="case"&&!registry.caseReadAllowed?"case_reference_policy_denied":ref.id===null?"reference_unknown":"reference_missing_or_policy_ineligible");
    }
    if(ref.relation==="source"){
      const declared=registry.declarations?.find(d=>d.sourceId===ref.id)?.result;
      if(declared?.current){
        if(Date.parse(declared.current.recordedAt)>Date.parse(snapshot.asOf))reasons.push("declaration_recorded_after_snapshot");
        declarationPin={eventId:declared.current.eventId,sequence:declared.current.sequence,manifestHash:declared.current.manifestHash};
        if(declared.bindingState!=="unreviewed"){state="unavailable";reasons.push("declaration_"+declared.bindingState);}
        else if(declared.current.manifest?.publisherVersion!==from.source.version){state="unavailable";reasons.push("declaration_publisher_version_unmatched");}
        else if(!declared.current.manifest.intendedUses.includes(from.kind==="exposure_context"?"case_context":"regional_briefing")){state="unavailable";reasons.push("declaration_use_not_requested");}
        else if(declarationRecordFit(declared.current.manifest,from).length){state="unavailable";reasons.push(...declarationRecordFit(declared.current.manifest,from));}
        else if(state==="registry_match_unversioned"){state="declaration_match_unreviewed";reasons.push("declaration_semantics_only_rights_unreviewed");}
      }
    }
    edges.push({fromId:from.id,relation:ref.relation,targetId:ref.id,state,reasons,targetVersion,declarationPin});
    if(edges.length>1000)throw new Error("world_reference_graph_not_ready");
  }
  return worldReferenceAuditSchema.parse({policy:"world_reference_audit_v1",sourceMode:"saved_synthetic_fixture",snapshot,evaluatedAt:new Date(now).toISOString(),clinicalUseAllowed:false,sourceAdmissionAllowed:false,referencesFullyResolved:false,publicRecordsImported:0,edges,
    limitations:["Snapshot matches bind only structural references to immutable saved fixture bytes; they do not establish entailment, clinical truth or independent sources.","Mutable source/region/case registries lack the required immutable manifest, boundary or case pins. ID matches never admit rights or patient evidence.","Only synthetic deidentified canonical-case metadata is inspected; patient-linked cases are excluded. Geography IDs are not spatial containment, dose or causation."]});
}

function normalizeRows(rows:unknown[],schema:typeof sourceRow|typeof regionRow|typeof caseRow):any[] {
  return rows.map((candidate:any)=>{
    const raw={...candidate};
    for(const key of ["updatedAt","sourceRecordedAt"])if(key in raw){const n=raw[key] instanceof Date?raw[key].getTime():typeof raw[key]==="string"?Date.parse(raw[key]):NaN;if(!Number.isFinite(n))throw new Error("world_reference_registry_not_ready");raw[key]=new Date(n).toISOString();}
    const parsed=schema.safeParse(raw);if(!parsed.success)throw new Error("world_reference_registry_not_ready");return parsed.data;
  });
}

export async function readWorldReferenceAudit(database:Database,context:AtlasRequestContext,candidate:unknown,now=Date.now()):Promise<WorldReferenceAudit>{
  assertWorldDraftAccess(context,now);const pin=worldReferencePinSchema.parse(candidate);
  return database.transaction(async tx=>{
    const saved=await readWorldDrafts(tx,context,now);
    if(!saved.current||saved.current.eventId!==pin.eventId||saved.current.sequence!==pin.sequence)throw new Error("world_reference_snapshot_conflict");
    const ids=(relation:WorldReferenceEdge["relation"])=>[...new Set(saved.records.flatMap(r=>references(r)).filter(r=>r.relation===relation&&r.id!==null).map(r=>r.id!))];
    const list=(values:string[])=>sql.join(values.map(v=>sql`${v}`),sql`, `);
    const sourceIds=ids("source"),regionIds=ids("region"),caseIds=ids("case");
    const sources=sourceIds.length?await tx.execute(sql`SELECT id,license,permitted_uses AS "permittedUses",updated_at AS "updatedAt" FROM data_sources WHERE tenant_id=${context.principal.tenantId} AND data_environment=${context.dataEnvironment} AND id IN (${list(sourceIds)}) ORDER BY id LIMIT 101`):{rows:[]};
    const regions=regionIds.length?await tx.execute(sql`SELECT id,updated_at AS "updatedAt" FROM regions WHERE tenant_id=${context.principal.tenantId} AND organization_id=${context.principal.organizationId} AND data_environment=${context.dataEnvironment} AND synthetic=true AND review_state='synthetic_verified' AND id IN (${list(regionIds)}) ORDER BY id LIMIT 101`):{rows:[]};
    const caseReadAllowed=evaluatePolicy(context.principal,{permission:"case:read",allowedPurposes:["healthcare_operations","system_operations"],resource:{tenantId:context.principal.tenantId,dataEnvironment:context.dataEnvironment}}).allowed;
    // Never query patient identifiers, titles, capsules, diagnoses or legacy cases.
    // A matching patient-linked ID is indistinguishable from missing/ineligible.
    const cases=caseIds.length&&caseReadAllowed?await tx.execute(sql`SELECT c.id,c.projection_version AS "projectionVersion",c.updated_at AS "updatedAt",e.recorded_at AS "sourceRecordedAt"
      FROM canonical_cases c JOIN domain_events e ON e.event_id=c.source_event_id AND e.tenant_id=c.tenant_id AND e.organization_id=c.organization_id AND e.data_environment=c.data_environment
      WHERE c.tenant_id=${context.principal.tenantId} AND c.organization_id=${context.principal.organizationId} AND c.data_environment=${context.dataEnvironment}
        AND c.synthetic=true AND c.subject_type='deidentified_subject' AND c.patient_id IS NULL AND c.id IN (${list(caseIds)})
        AND e.event_type='atlas.command.case.opened.v1' AND e.actor_type='synthetic' AND e.source_system='atlas.synthetic.command'
        AND e.payload->>'synthetic'='true' AND e.payload->>'caseId'=c.id AND e.recorded_at<=${new Date(now)}
      ORDER BY c.id LIMIT 101`):{rows:[]};
    const declarations=[];
    for(const sourceId of sourceIds)declarations.push({sourceId,result:await readSourceManifest(tx,context,sourceId,now,false)});
    return auditWorldReferences(context,saved.current,saved.records,{sources:normalizeRows(sources.rows,sourceRow),regions:normalizeRows(regions.rows,regionRow),cases:normalizeRows(cases.rows,caseRow),caseReadAllowed,declarations},now);
  },{isolationLevel:"repeatable read",accessMode:"read only"});
}
