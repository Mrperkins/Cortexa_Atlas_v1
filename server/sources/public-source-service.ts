import {evaluatePolicy,type AtlasRequestContext} from '../../shared/security.ts';
import {publicServiceDecisionSchema} from '../../shared/public-source-service.ts';
import {assertWorldDraftAccess} from '../command/world-drafts.ts';
import {assertPrincipalDeploymentScope} from '../security/deployment-scope.ts';
export function publicSourceServiceDecision(c:AtlasRequestContext,now=Date.now()){
 const p=c.principal;
 // Preserve all existing synthetic administration and production denial semantics.
 if(p.synthetic===true||p.actorType==='synthetic'){assertWorldDraftAccess(c,now);return null;}
 if(process.env.ATLAS_PUBLIC_SOURCE_SERVICE_ENABLED!=='true')throw Error('public_probe_service_not_enabled');
 try{assertPrincipalDeploymentScope(p,c.dataEnvironment);}catch{throw Error('public_probe_service_access_denied');}
 if(c.dataEnvironment!=='development'||p.synthetic!==false||p.actorType!=='service'||p.purposeOfUse!=='system_operations'||!p.roles.includes('administrator')||p.breakGlass||[p.patientIds,p.facilityIds,p.regionIds,p.investigationIds].some(ids=>!Array.isArray(ids)||ids.length!==0)||!Number.isFinite(Date.parse(p.issuedAt))||Date.parse(p.issuedAt)>now||!Number.isFinite(Date.parse(p.expiresAt))||Date.parse(p.expiresAt)<=now||!evaluatePolicy(p,{permission:'administration:manage',allowedPurposes:['system_operations'],resource:{tenantId:p.tenantId,dataEnvironment:c.dataEnvironment}}).allowed)throw Error('public_probe_service_access_denied');
 let raw;try{raw=JSON.parse(process.env.ATLAS_PUBLIC_SOURCE_SERVICE_ACCESS_JSON??'null');}catch{throw Error('public_probe_service_access_denied');}
 const parsed=publicServiceDecisionSchema.safeParse(raw);if(!parsed.success)throw Error('public_probe_service_access_denied');const d=parsed.data;
 if(d.actorId!==p.actorId||d.subject!==p.subject||d.tenantId!==p.tenantId||d.organizationId!==p.organizationId||Date.parse(d.approvedAt)>now||Date.parse(d.expiresAt)<=now)throw Error('public_probe_service_access_denied');
 return d;
}
