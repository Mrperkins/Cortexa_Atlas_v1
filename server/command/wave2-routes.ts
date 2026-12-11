import {stepPublicSourceHealthRebuild,readPublicSourceHealthProjection,rebuildPublicSourceHealthProjection} from "../sources/public-source-jobs.ts";
import {dispatchAuditedPublicSourceJob} from "../sources/public-source-audited-dispatch.ts";
import {publicAuditedDispatchInputSchema} from "../../shared/public-source-audited-dispatch.ts";
import {readPublicSourceHistoryAudit} from "../sources/public-source-jobs.ts";
import {readPublicSourceJournal} from "../sources/public-source-jobs.ts";
import {dispatchDuePublicSourceJob} from "../sources/public-source-dispatch.ts";
import {publicDispatchInputSchema} from "../../shared/public-source-dispatch.ts";
import {recordCasePairInvestigation} from "./workflow.ts";
import {recordCaseInvestigation} from "./workflow.ts";
import {readInvestigationCasePresentation} from "./investigation-case-presentation.ts";
import {readContextDisposition} from "./investigation-context-dispositions.ts";
import {recordContextDisposition} from "./workflow.ts";
import {readInvestigationContextReference,discoverInvestigationContextReferences} from "./investigation-context-references.ts";
import {recordInvestigationContextReference} from "./workflow.ts";
import {readInvestigationCasePlace} from "./investigation-case-place.ts";
import {readCasePlaceObservation} from "./case-place-observations.ts";
import {recordCasePlaceObservation} from "./workflow.ts";
import {readCasePlaceContext} from "./case-place-context.ts";
import {readCaseHistoryObservation} from "./case-history-observations.ts";
import {recordCaseHistoryObservation} from "./workflow.ts";
import {readCaseHistoryVersions} from "./case-history-versions.ts";
import {recordCaseHistoryRevision} from "./workflow.ts";
import {readCaseHistory} from "./case-history.ts";
import {readReportedCaseComparison} from "./reported-case-comparison.ts";
import {readPublicSourceJob,executePublicSourceJob} from "../sources/public-source-jobs.ts";
import {readRegionBoundaries} from "./region-boundaries.ts";
import {recordRegionBoundary} from "./workflow.ts";
import {readPlaceEvidence} from "./place-evidence.ts";
import {readPlaceClaimPreview} from "./place-claims.ts";
import {readPlaceClaimContent} from "./place-claim-content.ts";
import {recordPlaceClaimContent} from "./workflow.ts";
import {readPlaceDrafts} from "./place-drafts.ts";
import {recordPlaceDraft} from "./workflow.ts";
import {readSourceWorldReferences} from "./source-world-references.ts";
import {readSourceWorldSnapshots} from "./source-world-snapshots.ts";
import {recordSourceWorldSnapshot} from "./workflow.ts";
import {readSourceWorld} from "./source-world.ts";
import {readSourceInbox} from "./source-inbox.ts";
import { readSourceManifestOverview } from "./source-manifests.ts";
import { readSourceNormalization } from "./source-normalization.ts";
import { readSourceWorker } from "./source-worker.ts";
import { recordSourceWorker } from "./workflow.ts";
import { readNormalizationReceipts } from "./source-normalization-receipts.ts";
import { recordNormalizationReceipt } from "./workflow.ts";
import { readWorldReferenceAudit } from "./world-references.ts";
import { worldReferenceQuerySchema } from "../../shared/world-references.ts";
import { prepareWorldDraft, readWorldDrafts } from "./world-drafts.ts";
import { appendSyntheticCommand } from "./commands.ts";
import { contributionUsefulnessInputSchema } from "../../shared/contribution-usefulness.ts";
import { readContributionUsefulness } from "./contribution-usefulness.ts";
import { readReputationReconciliation } from "./reputation-reconciliation.ts";
import { previewWorldEvidence } from "./world-evidence-preview.ts";
import { sql } from "drizzle-orm";
import type { Express, Request, Response } from "express";
import { z, ZodError } from "zod";
import {
  connectorBatchSchema,
  connectorManifestSchema,
  huddleRevealSchema,
  investigationContributionSchema,
  investigationDecisionSchema,
  investigationHypothesisSchema,
  investigationOutcomeSchema,
  signalTransitionSchema,
} from "../../shared/continuous-workflow.ts";
import { getClinicalConcept } from "../../shared/clinical-concepts.ts";
import { clinicianActorLinkInputSchema } from "../../shared/clinician-actor-links.ts";
import { readClinicianActorLinks } from "./clinician-actor-links.ts";
import { db } from "../db.ts";
import { getRuntimeInfo } from "../safety/truth.ts";
import {
  getAtlasContext,
  requireAtlasPermission,
} from "../security/auth.ts";
import {
  ingestSyntheticConnectorBatch,
  listConnectorHealth,
  registerSyntheticConnector,
} from "./connectors.ts";
import {
  activateProjectionGeneration,
  rebuildSyntheticProjection,
} from "./rebuild.ts";
import {
  aggregateSymptomMap,
  aggregateDiseaseMap,
  detectSyntheticGastrointestinalSignal,
  listAuthorizedSyntheticSignalMembers,
  listSyntheticSignals,
  transitionSyntheticSignal,
} from "./signals.ts";
import {
  installSyntheticContinuousScenario,
  SYNTHETIC_REGION_ID,
} from "./synthetic-scenario.ts";
import {
  listSyntheticNotifications,
} from "./notifications.ts";
import {
  recordSourceManifestDeclaration,
  addInvestigationContribution,
  addInvestigationHypothesis,
  commandEventTimeline,
  commandQueue,
  confirmInvestigationOutcome,
  explainClinicianMatches,
  getInvestigationWorkspace,
  openInvestigationForSignal,
  recordInvestigationDecision,
  recordSyntheticClinicianActorLink,
  recordSyntheticContributionUsefulness,
  revealHuddleOpinions,
} from "./workflow.ts";

const OPERATIONS_PURPOSES = [
  "treatment",
  "healthcare_operations",
  "public_health",
  "system_operations",
] as const;

function param(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function responseEnvelope() {
  const runtime = getRuntimeInfo();
  const synthetic = [
    "demo",
    "synthetic_validation",
    "development",
  ].includes(runtime.dataEnvironment);
  return {
    dataEnvironment: runtime.dataEnvironment,
    synthetic,
    bannerRequired: runtime.bannerRequired,
    bannerLabel: runtime.bannerLabel,
    productionActivation: "blocked",
  };
}

function wave2Error(res: Response, error: unknown): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Invalid Atlas Command Wave 2 request",
      code: "ATLAS_WAVE2_VALIDATION_FAILED",
      issues: error.issues.map(issue => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }
  const reason = error instanceof Error ? error.message : "wave2_request_failed";
  if (
    reason.includes("not_enabled") ||
    reason.includes("forbidden_in_production") ||
    reason.includes("requires_synthetic")
  ) {
    res.status(503).json({
      message: "Atlas Command Wave 2 capability is disabled",
      code: "ATLAS_WAVE2_DISABLED",
      reason,
    });
    return;
  }
  if (
    reason.includes("not_registered") ||
    reason.includes("not_found")
  ) {
    res.status(404).json({
      message: "Requested canonical object was not found",
      code: "ATLAS_WAVE2_NOT_FOUND",
    });
    return;
  }
  if (
    reason.includes("conflict") ||
    reason === "region_boundary_unusable" ||
    reason === "region_boundary_unavailable" ||
    reason.includes("transition") ||
    reason.includes("stale") ||
    reason.includes("not_ready") ||
    reason.includes("requires_recovery") ||
    reason.includes("already_")
  ) {
    res.status(409).json({
      message: "Canonical workflow state changed or failed a safety precondition",
      code: "ATLAS_WAVE2_STATE_CONFLICT",
      reason,
    });
    return;
  }
  if (
    reason.includes("access_denied") ||
    reason.includes("confirmer_must_match") ||
    reason.includes("reviewer_must_match")
  ) {
    res.status(403).json({
      message: "The authenticated principal cannot perform this operation",
      code: "ATLAS_WAVE2_ACCESS_DENIED",
    });
    return;
  }
  console.error("[command-wave2] request failed", { reason });
  res.status(500).json({
    message: "Atlas Command Wave 2 request failed",
    code: "ATLAS_WAVE2_FAILED",
  });
}

async function postgisStatus(): Promise<{
  available: boolean;
  version: string | null;
}> {
  try {
    const result = await db.execute(sql`
      SELECT PostGIS_Version() AS version
    `);
    return {
      available: true,
      version: String(
        (result.rows[0] as Record<string, unknown> | undefined)?.version ?? "",
      ) || null,
    };
  } catch {
    return { available: false, version: null };
  }
}

export function registerWave2CommandRoutes(app: Express): void {
  const requireAtlasRead = requireAtlasPermission("atlas:read", {
    allowedPurposes: [
      "treatment",
      "healthcare_operations",
      "public_health",
      "research",
      "patient_access",
      "system_operations",
    ],
    resourceType: "atlas_command",
  });
  const requireAdministration = requireAtlasPermission(
    "administration:manage",
    {
      allowedPurposes: ["healthcare_operations", "system_operations"],
      resourceType: "atlas_wave2_administration",
    },
  );
  app.get("/api/v1/command/clinician-actor-links", requireAdministration, async (req, res) => {
    try {
      res.json({ ...responseEnvelope(), ...(await readClinicianActorLinks(db, getAtlasContext(req))) });
    } catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/clinician-actor-links", requireAdministration, async (req, res) => {
    try {
      const input = clinicianActorLinkInputSchema.parse(req.body);
      res.status(202).json({ ...responseEnvelope(), ...(await recordSyntheticClinicianActorLink(getAtlasContext(req), input)) });
    } catch (error) { wave2Error(res, error); }
  });
  app.get("/api/v1/command/workspaces/investigations/:id/contribution-usefulness", requireAdministration, async (req, res) => {
    try {
      res.json({ ...responseEnvelope(), ...(await readContributionUsefulness(db, getAtlasContext(req), param(req.params.id))) });
    } catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/source-normalization/preview", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await readSourceNormalization(db, getAtlasContext(req), req.body)); }
    catch (error) { wave2Error(res, error); }
  });
  app.get("/api/v1/command/workspaces/investigations/:id/context-dispositions",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");try{const result=await db.transaction(tx=>readContextDisposition(tx,getAtlasContext(req),{...req.query,investigationId:param(req.params.id)}),{isolationLevel:"repeatable read",accessMode:"read only"});if(!result){res.status(404).json({code:"ATLAS_CONTEXT_DISPOSITION_NOT_FOUND"});return;}res.json(result);}catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/workspaces/investigations/:id/context-dispositions",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");try{if(req.body?.query?.investigationId!==param(req.params.id)){res.status(400).json({code:"ATLAS_CONTEXT_DISPOSITION_PATH_MISMATCH"});return;}res.status(202).json(await recordContextDisposition(getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/workspaces/investigations/:id/context-reference-discovery",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");try{const result=await db.transaction(tx=>discoverInvestigationContextReferences(tx,getAtlasContext(req),{...req.query,investigationId:param(req.params.id)}),{isolationLevel:"repeatable read",accessMode:"read only"});if(!result){res.status(404).json({code:"ATLAS_CONTEXT_REFERENCE_DISCOVERY_NOT_FOUND"});return;}res.json(result);}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/workspaces/investigations/:id/context-references",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");try{const result=await db.transaction(tx=>readInvestigationContextReference(tx,getAtlasContext(req),{...req.query,investigationId:param(req.params.id)}),{isolationLevel:"repeatable read",accessMode:"read only"});if(!result){res.status(404).json({code:"ATLAS_CONTEXT_REFERENCE_NOT_FOUND"});return;}res.json(result);}catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/workspaces/investigations/:id/context-references",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");try{res.status(202).json(await recordInvestigationContextReference(getAtlasContext(req),{...req.body,investigationId:param(req.params.id)}));}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/workspaces/investigations/:id/case-presentation", requireAdministration, async (req,res)=>{res.setHeader("Cache-Control","no-store");try{const result=await db.transaction(tx=>readInvestigationCasePresentation(tx,getAtlasContext(req),{...req.query,investigationId:param(req.params.id)}),{isolationLevel:"repeatable read",accessMode:"read only"});if(!result){res.status(404).json({error:"case_presentation_not_found"});return;}res.json(result);}catch(error){wave2Error(res,error);}});
  app.get("/api/v1/command/workspaces/investigations/:id/case-place-context",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{const result=await db.transaction(tx=>readInvestigationCasePlace(tx,getAtlasContext(req),{...req.query,investigationId:param(req.params.id)}),{isolationLevel:"repeatable read",accessMode:"read only"});if(!result){res.status(404).json({code:"ATLAS_INVESTIGATION_CONTEXT_NOT_FOUND"});return;}res.json(result);}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/place-drafts/evidence",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.json(await db.transaction(tx=>readPlaceEvidence(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"}));}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/place-drafts/claim-preview",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.json(await db.transaction(tx=>readPlaceClaimPreview(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"}));}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/place-drafts/claim-content",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.json(await db.transaction(tx=>readPlaceClaimContent(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"}));}catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/place-drafts/claim-content",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.status(202).json(await recordPlaceClaimContent(getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/region-boundaries",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.json(await db.transaction(tx=>readRegionBoundaries(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"}));}catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/region-boundaries",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.status(202).json(await recordRegionBoundary(getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/place-drafts",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.json(await db.transaction(tx=>readPlaceDrafts(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"}));}catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/place-drafts",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.status(202).json(await recordPlaceDraft(getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/source-world/references", requireAdministration, async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.json(await db.transaction(tx=>readSourceWorldReferences(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"}));}
    catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/source-world/snapshots", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await db.transaction(tx=>readSourceWorldSnapshots(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"})); }
    catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/source-world/snapshots", requireAdministration, async(req,res)=>{
    res.setHeader("Cache-Control", "no-store");
    try{res.status(202).json(await recordSourceWorldSnapshot(getAtlasContext(req),req.body));}
    catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/source-world", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await db.transaction(tx => readSourceWorld(tx, getAtlasContext(req), req.query), { isolationLevel: "repeatable read", accessMode: "read only" })); }
    catch (error) { wave2Error(res, error); }
  });
  app.get("/api/v1/command/source-inbox", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await db.transaction(tx => readSourceInbox(tx, getAtlasContext(req), req.query), { isolationLevel: "repeatable read", accessMode: "read only" })); }
    catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/public-source-jobs/health-rebuild-step",requireAdministration,async(req,res)=>{res.setHeader("Cache-Control","no-store");try{res.json(await stepPublicSourceHealthRebuild(db,getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}});
  app.get("/api/v1/command/public-source-jobs/health-projection",requireAdministration,async(req,res)=>{res.setHeader("Cache-Control","no-store");try{res.json(await readPublicSourceHealthProjection(db,getAtlasContext(req),req.query));}catch(error){wave2Error(res,error);}});
  app.post("/api/v1/command/public-source-jobs/health-projection",requireAdministration,async(req,res)=>{res.setHeader("Cache-Control","no-store");try{res.json(await rebuildPublicSourceHealthProjection(db,getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}});
  app.get("/api/v1/command/public-source-jobs/history-audit", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await readPublicSourceHistoryAudit(db, getAtlasContext(req), req.query)); }
    catch (error) { wave2Error(res, error); }
  });
  app.get("/api/v1/command/public-source-jobs/journal",requireAdministration,async(req,res)=>{res.setHeader("Cache-Control","no-store");try{res.json(await readPublicSourceJournal(db,getAtlasContext(req),req.query));}catch(error){wave2Error(res,error);}});
  app.post("/api/v1/command/public-source-jobs/audited-dispatch",requireAdministration,async(req,res)=>{res.setHeader("Cache-Control","no-store");try{publicAuditedDispatchInputSchema.parse(req.body);res.json(await dispatchAuditedPublicSourceJob(db,getAtlasContext(req)));}catch(error){wave2Error(res,error);}});
  app.post("/api/v1/command/public-source-jobs/dispatch",requireAdministration,async(req,res)=>{res.setHeader("Cache-Control","no-store");try{publicDispatchInputSchema.parse(req.body);res.json(await dispatchDuePublicSourceJob(db,getAtlasContext(req)));}catch(error){wave2Error(res,error);}});
  app.get("/api/v1/command/public-source-jobs", requireAdministration, async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try { z.object({}).strict().parse(req.query);res.json(await readPublicSourceJob(db,getAtlasContext(req))); } catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/public-source-jobs", requireAdministration, async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try { res.status(202).json(await executePublicSourceJob(db,getAtlasContext(req),req.body)); } catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/source-worker", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await db.transaction(tx => readSourceWorker(tx, getAtlasContext(req), req.query), { isolationLevel: "repeatable read", accessMode: "read only" })); }
    catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/source-worker", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.status(202).json(await recordSourceWorker(getAtlasContext(req), req.body)); }
    catch (error) { wave2Error(res, error); }
  });
  app.get("/api/v1/command/source-normalization/receipts", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await db.transaction(tx => readNormalizationReceipts(tx, getAtlasContext(req), req.query), { isolationLevel: "repeatable read", accessMode: "read only" })); }
    catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/source-normalization/receipts", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.status(202).json(await recordNormalizationReceipt(getAtlasContext(req), req.body)); }
    catch (error) { wave2Error(res, error); }
  });
  app.get("/api/v1/command/source-manifests", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await db.transaction(tx => readSourceManifestOverview(tx, getAtlasContext(req), req.query), { isolationLevel: "repeatable read", accessMode: "read only" })); }
    catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/source-manifests", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.status(202).json(await recordSourceManifestDeclaration(getAtlasContext(req), req.body)); }
    catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/case-history/revisions",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{res.status(202).json(await recordCaseHistoryRevision(getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/case-history/observations",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{const value=await recordCaseHistoryObservation(getAtlasContext(req),req.body);if(!value){res.status(404).json({code:"ATLAS_CASE_HISTORY_NOT_FOUND"});return;}res.status(201).json(value);}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/case-history/observations",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{const value=await db.transaction(tx=>readCaseHistoryObservation(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"});if(!value){res.status(404).json({code:"ATLAS_CASE_HISTORY_NOT_FOUND"});return;}res.json(value);}catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/case-place-context/observations",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{const value=await recordCasePlaceObservation(getAtlasContext(req),req.body);if(!value){res.status(404).json({code:"ATLAS_CASE_HISTORY_NOT_FOUND"});return;}res.status(201).json(value);}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/case-place-context/observations",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{const value=await db.transaction(tx=>readCasePlaceObservation(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"});if(!value){res.status(404).json({code:"ATLAS_CASE_HISTORY_NOT_FOUND"});return;}res.json(value);}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/case-place-context",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{const value=await db.transaction(tx=>readCasePlaceContext(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"});if(!value){res.status(404).json({code:"ATLAS_CASE_HISTORY_NOT_FOUND"});return;}res.json(value);}catch(error){wave2Error(res,error);}
  });
  app.get("/api/v1/command/case-history/versions",requireAdministration,async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{const value=await db.transaction(tx=>readCaseHistoryVersions(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"});if(!value){res.status(404).json({code:"ATLAS_CASE_HISTORY_NOT_FOUND"});return;}res.json(value);}catch(error){wave2Error(res,error);}
  });
  app.post("/api/v1/command/case-history/comparison-investigations",requireAdministration,async(req,res)=>{res.setHeader("Cache-Control","no-store");try{res.status(202).json(await recordCasePairInvestigation(getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}});
  app.get("/api/v1/command/case-history/comparisons",requireAdministration,async(req,res)=>{res.setHeader("Cache-Control","no-store");try{const value=await db.transaction(tx=>readReportedCaseComparison(tx,getAtlasContext(req),req.query),{isolationLevel:"repeatable read",accessMode:"read only"});if(!value){res.status(404).json({code:"ATLAS_CASE_HISTORY_NOT_FOUND"});return;}res.json(value);}catch(error){wave2Error(res,error);}});
  app.post("/api/v1/command/case-history/investigations", requireAdministration, async(req,res)=>{res.setHeader("Cache-Control","no-store");try{res.status(202).json(await recordCaseInvestigation(getAtlasContext(req),req.body));}catch(error){wave2Error(res,error);}});

  app.get("/api/v1/command/case-history", requireAdministration, async (req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try{const value=await readCaseHistory(db,getAtlasContext(req),req.query);res.setHeader("Cache-Control","no-store");if(!value){res.status(404).json({code:"ATLAS_CASE_HISTORY_NOT_FOUND"});return;}res.json(value);}catch(error){wave2Error(res,error);}
  });

  app.get("/api/v1/command/world-drafts/references", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await readWorldReferenceAudit(db, getAtlasContext(req), worldReferenceQuerySchema.parse(req.query))); }
    catch (error) { wave2Error(res, error); }
  });
  app.get("/api/v1/command/world-drafts", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await readWorldDrafts(db, getAtlasContext(req))); }
    catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/world-drafts", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const context = getAtlasContext(req);
      const command = prepareWorldDraft(context, req.body);
      const event = await appendSyntheticCommand(context, command);
      res.status(202).json({ event, clinicalUseAllowed: false, publicRecordsImported: 0 });
    } catch (error) { wave2Error(res, error); }
  });

  app.get("/api/v1/command/world-evidence-preview", requireAdministration, (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      res.json(previewWorldEvidence(getAtlasContext(req)));
    } catch (error) { wave2Error(res, error); }
  });

  app.get("/api/v1/command/reputation-reconciliation", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      res.json({ ...responseEnvelope(), ...(await readReputationReconciliation(db, getAtlasContext(req),
        (context, asOf) => explainClinicianMatches(context, { diseaseConceptIds: [], phenotypeConceptIds: [], asOf }))) });
    } catch (error) { wave2Error(res, error); }
  });
  app.post("/api/v1/command/workspaces/investigations/:id/contribution-usefulness", requireAdministration, async (req, res) => {
    try {
      const input = contributionUsefulnessInputSchema.parse({ ...req.body, investigationId: param(req.params.id) });
      res.status(202).json({ ...responseEnvelope(), ...(await recordSyntheticContributionUsefulness(getAtlasContext(req), input)) });
    } catch (error) { wave2Error(res, error); }
  });
  const requireConnectorAppend = requireAtlasPermission("event:append", {
    allowedPurposes: ["healthcare_operations", "system_operations"],
    resourceType: "connector_inbox",
  });
  const requireSignalRead = requireAtlasPermission("signal:read", {
    allowedPurposes: [
      "treatment",
      "healthcare_operations",
      "public_health",
      "research",
    ],
    resourceType: "signal",
    resourceId: request => param(request.params.id) || null,
  });
  const requireSignalReview = requireAtlasPermission("signal:review", {
    allowedPurposes: ["treatment", "healthcare_operations", "public_health"],
    resourceType: "signal",
    resourceId: request => param(request.params.id) || null,
  });
  const requireSignalMembershipRead = requireAtlasPermission("patient:read", {
    allowedPurposes: ["treatment", "healthcare_operations"],
    resourceType: "synthetic_signal_membership",
    resourceId: request => param(request.params.id) || null,
  });
  const requireExplorerRead = requireAtlasPermission("explorer:read", {
    allowedPurposes: [
      "treatment",
      "healthcare_operations",
      "public_health",
      "research",
    ],
    resourceType: "aggregate_map",
  });
  const requireInvestigationRead = requireAtlasPermission(
    "investigation:read",
    {
      allowedPurposes: [...OPERATIONS_PURPOSES],
      resourceType: "investigation",
      resourceId: request => param(request.params.id) || null,
    },
  );
  const requireInvestigationWrite = requireAtlasPermission(
    "investigation:write",
    {
      allowedPurposes: [...OPERATIONS_PURPOSES],
      resourceType: "investigation",
      resourceId: request =>
        (request.path.includes("/workspaces/investigations/")
          ? param(request.params.id)
          : "") ||
        (
          request.body &&
          typeof request.body === "object" &&
          "investigationId" in request.body &&
          typeof request.body.investigationId === "string"
            ? request.body.investigationId
            : null
        ),
    },
  );

  app.get(
    "/api/v1/command/wave2/status",
    requireAtlasRead,
    async (_req, res) => {
      const postgis = await postgisStatus();
      const envelope = responseEnvelope();
      res.setHeader("Cache-Control", "no-store");
      res.json({
        ...envelope,
        phase: "continuous_workflow",
        projector: "atlas-command-clinical-core-v2",
        featureFlags: {
          syntheticIngest:
            envelope.synthetic &&
            process.env.ATLAS_WAVE2_SYNTHETIC_INGEST === "true",
          signalPipeline:
            envelope.synthetic &&
            process.env.ATLAS_WAVE2_SIGNAL_PIPELINE === "true",
          aggregateMap:
            envelope.synthetic &&
            process.env.ATLAS_COMMAND_MAP === "true",
          projectionRebuild:
            envelope.synthetic &&
            process.env.ATLAS_WAVE2_PROJECTION_REBUILD === "true",
        },
        postgis,
        boundaries: {
          syntheticOnly: true,
          realConnectors: false,
          externalNotifications: false,
          writeBack: false,
          patientDots: false,
          productionClinicalUse: false,
        },
      });
    },
  );

  app.post(
    "/api/v1/command/connectors",
    requireAdministration,
    async (req, res) => {
      try {
        const input = z.object({
          instanceId: z.string().trim().regex(/^SYN-/),
          manifest: connectorManifestSchema,
        }).strict().parse(req.body);
        await registerSyntheticConnector(
          getAtlasContext(req),
          input.manifest,
          input.instanceId,
        );
        res.status(201).json({
          ...responseEnvelope(),
          instanceId: input.instanceId,
          status: "healthy",
          syntheticTestAdapter: true,
          liveSourceConnected: false,
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/connectors",
    requireAtlasRead,
    async (req, res) => {
      try {
        res.json({
          ...responseEnvelope(),
          connectors: await listConnectorHealth(getAtlasContext(req)),
          notice:
            "Healthy synthetic adapters validate contract execution only and never imply a real source connection.",
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/connectors/:id/batches",
    requireConnectorAppend,
    async (req, res) => {
      try {
        const batch = connectorBatchSchema.parse(req.body);
        if (batch.connectorInstanceId !== param(req.params.id)) {
          throw new Error("connector_instance_route_body_mismatch");
        }
        const result = await ingestSyntheticConnectorBatch(
          getAtlasContext(req),
          batch,
        );
        res.status(result.status === "duplicate_batch" ? 200 : 202).json({
          ...responseEnvelope(),
          ...result,
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/scenarios/gi-multifacility/install",
    requireAdministration,
    async (req, res) => {
      try {
        const input = z.object({
          anchor: z.string().datetime({ offset: true }).optional(),
        }).strict().parse(req.body ?? {});
        const anchor = input.anchor ? new Date(input.anchor) : new Date();
        if (anchor.getTime() > Date.now() + 60_000) {
          throw new Error("synthetic_scenario_anchor_in_future");
        }
        res.status(202).json({
          ...responseEnvelope(),
          ...(await installSyntheticContinuousScenario(
            getAtlasContext(req),
            anchor,
          )),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/signals/detect/acute-gastrointestinal",
    requireSignalReview,
    async (req, res) => {
      try {
        const input = z.object({
          windowEnd: z.string().datetime({ offset: true }).optional(),
        }).strict().parse(req.body ?? {});
        res.status(202).json({
          ...responseEnvelope(),
          ...(await detectSyntheticGastrointestinalSignal(
            getAtlasContext(req),
            input.windowEnd ? new Date(input.windowEnd) : new Date(),
          )),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/signals",
    requireSignalRead,
    async (req, res) => {
      try {
        res.json({
          ...responseEnvelope(),
          signals: await listSyntheticSignals(getAtlasContext(req)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/signals/:id/memberships",
    requireSignalRead,
    requireSignalMembershipRead,
    async (req, res) => {
      try {
        res.json({
          ...responseEnvelope(),
          signalId: param(req.params.id),
          members: await listAuthorizedSyntheticSignalMembers(
            getAtlasContext(req),
            param(req.params.id),
          ),
          limitations: [
            "Synthetic patient references only; this endpoint is disabled in staging and production.",
            "Facility and patient scopes are applied before membership rows are returned.",
          ],
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/signals/:id/transitions",
    requireSignalReview,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        const input = signalTransitionSchema.parse({
          ...req.body,
          reviewerId: context.principal.actorId,
        });
        res.status(202).json({
          ...responseEnvelope(),
          ...(await transitionSyntheticSignal(
            context,
            param(req.params.id),
            input,
          )),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/signals/:id/investigation",
    requireSignalReview,
    requireInvestigationWrite,
    async (req, res) => {
      try {
        const input = z.object({
          ownerId: z.string().trim().min(1).max(100).optional(),
          priority: z.enum(["routine", "watch", "high", "critical"]),
          reason: z.string().trim().min(10).max(2_000),
          openedAt: z.string().datetime({ offset: true }),
          idempotencyKey: z.string().trim().min(8).max(150),
        }).strict().parse(req.body);
        res.status(202).json({
          ...responseEnvelope(),
          ...(await openInvestigationForSignal(getAtlasContext(req), {
            signalId: param(req.params.id),
            ...input,
          })),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/map/symptom-activity",
    requireExplorerRead,
    async (req, res) => {
      try {
        const input = z.object({
          phenotypeConceptIds: z.array(
            z.string().trim().regex(/^atlas:phenotype:/),
          ).min(1).max(25),
          start: z.string().datetime({ offset: true }),
          end: z.string().datetime({ offset: true }),
          regionId: z.string().trim().min(1).max(160),
          minimumCellSize: z.number().int().min(5).max(100).optional(),
        }).strict().parse(req.body);
        for (const id of input.phenotypeConceptIds) {
          const concept = getClinicalConcept(id);
          if (!concept || concept.kind !== "phenotype") {
            throw new Error(`unknown_phenotype_concept:${id}`);
          }
        }
        res.json({
          ...responseEnvelope(),
          mode: "symptom_activity",
          regionId: input.regionId,
          ...(await aggregateSymptomMap(getAtlasContext(req), input)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/map/disease-burden",
    requireExplorerRead,
    async (req, res) => {
      try {
        const input = z.object({
          diseaseConceptIds: z.array(
            z.string().trim().regex(/^atlas:disease:/),
          ).min(1).max(25),
          assertionStates: z.array(z.enum([
            "suspected",
            "working",
            "possible",
            "probable",
            "clinician_confirmed",
            "laboratory_confirmed",
            "pathology_confirmed",
            "genetically_confirmed",
            "historical",
            "resolved",
            "excluded",
            "entered_in_error",
          ])).min(1).max(12),
          start: z.string().datetime({ offset: true }),
          end: z.string().datetime({ offset: true }),
          regionId: z.string().trim().min(1).max(160),
          minimumCellSize: z.number().int().min(5).max(100).optional(),
        }).strict().parse(req.body);
        for (const id of input.diseaseConceptIds) {
          const concept = getClinicalConcept(id);
          if (!concept || concept.kind !== "disease") {
            throw new Error(`unknown_disease_concept:${id}`);
          }
        }
        res.json({
          ...responseEnvelope(),
          mode: "disease_burden",
          regionId: input.regionId,
          ...(await aggregateDiseaseMap(getAtlasContext(req), input)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/queue",
    requireAtlasRead,
    async (req, res) => {
      try {
        res.json({
          ...responseEnvelope(),
          queue: await commandQueue(getAtlasContext(req)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/notifications",
    requireAtlasRead,
    async (req, res) => {
      try {
        res.json({
          ...responseEnvelope(),
          notifications: await listSyntheticNotifications(
            getAtlasContext(req),
          ),
          deliveryBoundary:
            "In-app synthetic delivery only; no email, SMS, public-health notification, or external escalation adapter is active.",
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/workspaces/investigations/:id",
    requireInvestigationRead,
    async (req, res) => {
      res.set("Cache-Control", "no-store");
      try {
        res.json({
          ...responseEnvelope(),
          ...(await getInvestigationWorkspace(
            getAtlasContext(req),
            param(req.params.id),
          )),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/workspaces/investigations/:id/hypotheses",
    requireInvestigationWrite,
    async (req, res) => {
      try {
        const input = investigationHypothesisSchema.parse({
          ...req.body,
          investigationId: param(req.params.id),
        });
        if (input.diseaseConceptId) {
          const concept = getClinicalConcept(input.diseaseConceptId);
          if (!concept || concept.kind !== "disease") {
            throw new Error(
              `unknown_disease_concept:${input.diseaseConceptId}`,
            );
          }
        }
        res.status(202).json({
          ...responseEnvelope(),
          ...(await addInvestigationHypothesis(getAtlasContext(req), input)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/workspaces/investigations/:id/contributions",
    requireInvestigationWrite,
    async (req, res) => {
      try {
        const input = investigationContributionSchema.parse({
          ...req.body,
          investigationId: param(req.params.id),
        });
        res.status(202).json({
          ...responseEnvelope(),
          ...(await addInvestigationContribution(getAtlasContext(req), input)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/workspaces/investigations/:id/huddle-reveal",
    requireInvestigationWrite,
    async (req, res) => {
      try {
        const input = huddleRevealSchema.parse({
          ...req.body,
          investigationId: param(req.params.id),
        });
        res.status(202).json({
          ...responseEnvelope(),
          ...(await revealHuddleOpinions(getAtlasContext(req), input)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/workspaces/investigations/:id/decisions",
    requireInvestigationWrite,
    async (req, res) => {
      try {
        const input = investigationDecisionSchema.parse({
          ...req.body,
          investigationId: param(req.params.id),
        });
        res.status(202).json({
          ...responseEnvelope(),
          ...(await recordInvestigationDecision(getAtlasContext(req), input)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/workspaces/investigations/:id/outcomes",
    requireInvestigationWrite,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        const input = investigationOutcomeSchema.parse({
          ...req.body,
          investigationId: param(req.params.id),
          confirmedBy: context.principal.actorId,
        });
        for (const id of input.diseaseConceptIds) {
          const concept = getClinicalConcept(id);
          if (!concept || concept.kind !== "disease") {
            throw new Error(`unknown_disease_concept:${id}`);
          }
        }
        for (const id of input.phenotypeConceptIds) {
          const concept = getClinicalConcept(id);
          if (!concept || concept.kind !== "phenotype") {
            throw new Error(`unknown_phenotype_concept:${id}`);
          }
        }
        res.status(202).json({
          ...responseEnvelope(),
          ...(await confirmInvestigationOutcome(context, input)),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/workspaces/investigations/:id/clinician-matches",
    requireInvestigationRead,
    async (req, res) => {
      try {
        const input = z.object({
          diseaseConceptIds: z.array(
            z.string().trim().regex(/^atlas:disease:/),
          ).max(25).default([]),
          phenotypeConceptIds: z.array(
            z.string().trim().regex(/^atlas:phenotype:/),
          ).max(25).default([]),
          careSetting: z.string().trim().min(1).max(80).optional(),
          language: z.string().trim().min(1).max(80).optional(),
          asOf: z.string().datetime({ offset: true }),
        }).strict().parse(req.body);
        for (const id of input.diseaseConceptIds) {
          const concept = getClinicalConcept(id);
          if (!concept || concept.kind !== "disease") {
            throw new Error(`unknown_disease_concept:${id}`);
          }
        }
        for (const id of input.phenotypeConceptIds) {
          const concept = getClinicalConcept(id);
          if (!concept || concept.kind !== "phenotype") {
            throw new Error(`unknown_phenotype_concept:${id}`);
          }
        }
        res.json({
          ...responseEnvelope(),
          investigationId: param(req.params.id),
          matches: await explainClinicianMatches(
            getAtlasContext(req),
            input,
          ),
          rankingPolicy:
            "Verified outcome evidence and confirmed pivots outweigh publications, endorsements, and activity. Unavailable or conflicted clinicians are ineligible.",
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/projections/rebuild",
    requireAdministration,
    async (req, res) => {
      try {
        res.status(202).json({
          ...responseEnvelope(),
          ...(await rebuildSyntheticProjection(getAtlasContext(req))),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/projections/generations/:id/activate",
    requireAdministration,
    async (req, res) => {
      try {
        res.json({
          ...responseEnvelope(),
          ...(await activateProjectionGeneration(
            getAtlasContext(req),
            param(req.params.id),
          )),
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/overview",
    requireAtlasRead,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        const [queue, signals, connectors, timeline] = await Promise.all([
          commandQueue(context),
          listSyntheticSignals(context),
          listConnectorHealth(context),
          commandEventTimeline(context),
        ]);
        res.json({
          ...responseEnvelope(),
          regionId: SYNTHETIC_REGION_ID,
          queue,
          signals,
          connectors,
          timeline,
          limitations: [
            "Synthetic validation command view; no real clinical or public-health activity.",
            "Patient-level drill-through remains separately authorized and is not included.",
          ],
        });
      } catch (error) {
        wave2Error(res, error);
      }
    },
  );
}

