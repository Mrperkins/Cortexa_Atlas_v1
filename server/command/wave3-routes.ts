import type { Express, Response } from "express";
import { z, ZodError } from "zod";
import {
  EXTERNAL_ACTION_STATES,
  PATIENT_REVIEW_SIGNAL_STATES,
  enforceFederatedAggregatePrivacy,
  researchCohortRequestSchema,
} from "../../shared/longitudinal-enterprise.ts";
import { getRuntimeInfo } from "../safety/truth.ts";
import {
  getAtlasContext,
  requireAtlasPermission,
} from "../security/auth.ts";
import {
  enterpriseGovernanceOverview,
  installSyntheticWave3Scenario,
  listPatientReviewSignals,
  reviewSyntheticPatientSignal,
  transitionSyntheticExternalAction,
  verifiedPatientSummary,
  wave3RuntimeStatus,
} from "./longitudinal-enterprise.ts";
import {
  rebuildSyntheticWave3Projection,
} from "./wave3-projector.ts";

function param(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function envelope() {
  const runtime = getRuntimeInfo();
  return {
    dataEnvironment: runtime.dataEnvironment,
    synthetic: [
      "demo",
      "synthetic_validation",
      "development",
    ].includes(runtime.dataEnvironment),
    bannerRequired: runtime.bannerRequired,
    bannerLabel: runtime.bannerLabel,
    productionActivation: "blocked" as const,
  };
}

function wave3Error(res: Response, error: unknown): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Invalid Atlas Command Wave 3 request",
      code: "ATLAS_WAVE3_VALIDATION_FAILED",
      issues: error.issues.map(issue => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }
  const reason =
    error instanceof Error ? error.message : "wave3_request_failed";
  if (
    reason.includes("not_enabled") ||
    reason.includes("forbidden") ||
    reason.includes("requires_synthetic") ||
    reason.includes("not_activated")
  ) {
    res.status(503).json({
      message: "Atlas Command Wave 3 capability is disabled",
      code: "ATLAS_WAVE3_DISABLED",
      reason,
    });
    return;
  }
  if (reason.includes("not_found")) {
    res.status(404).json({
      message: "Requested Wave 3 object was not found",
      code: "ATLAS_WAVE3_NOT_FOUND",
    });
    return;
  }
  if (
    reason.includes("transition_invalid") ||
    reason.includes("previous_state_mismatch") ||
    reason.includes("projection_stale") ||
    reason.includes("sequence_conflict") ||
    reason.includes("idempotency_conflict")
  ) {
    res.status(409).json({
      message: "Wave 3 workflow state changed or violated a lifecycle guard",
      code: "ATLAS_WAVE3_STATE_CONFLICT",
      reason,
    });
    return;
  }
  console.error("[command-wave3] request failed", { reason });
  res.status(500).json({
    message: "Atlas Command Wave 3 request failed",
    code: "ATLAS_WAVE3_FAILED",
  });
}

export function registerWave3CommandRoutes(app: Express): void {
  const requireAtlasRead = requireAtlasPermission("atlas:read", {
    allowedPurposes: [
      "treatment",
      "healthcare_operations",
      "public_health",
      "research",
      "patient_access",
      "system_operations",
    ],
    resourceType: "atlas_wave3",
  });
  const requireAdministration = requireAtlasPermission(
    "administration:manage",
    {
      allowedPurposes: ["healthcare_operations", "system_operations"],
      resourceType: "atlas_wave3_administration",
    },
  );
  const requirePatientQueueRead = requireAtlasPermission("patient:read", {
    allowedPurposes: ["treatment", "healthcare_operations"],
    resourceType: "patient_review_queue",
  });
  const requirePatientReview = requireAtlasPermission("patient:write", {
    allowedPurposes: ["treatment", "healthcare_operations"],
    resourceType: "patient_review_signal",
    resourceId: request => param(request.params.id) || null,
    resource: request => ({
      patientId:
        request.body &&
        typeof request.body === "object" &&
        "patientId" in request.body &&
        typeof request.body.patientId === "string"
          ? request.body.patientId
          : undefined,
    }),
  });
  const requirePatientSummaryRead = requireAtlasPermission("patient:read", {
    allowedPurposes: [
      "treatment",
      "healthcare_operations",
      "patient_access",
    ],
    resourceType: "patient_verified_summary",
    resourceId: request => param(request.params.id) || null,
    resource: request => ({
      patientId: param(request.params.id) || undefined,
    }),
  });
  const requirePatientSelfRead = requireAtlasPermission("patient:read", {
    allowedPurposes: ["patient_access"],
    resourceType: "patient_verified_summary",
    resourceId: request =>
      getAtlasContext(request).principal.patientIds[0] ?? null,
    resource: request => ({
      patientId: getAtlasContext(request).principal.patientIds[0],
    }),
  });
  const requireOperationsRead = requireAtlasPermission("facility:read", {
    allowedPurposes: [
      "treatment",
      "healthcare_operations",
      "public_health",
      "system_operations",
    ],
    resourceType: "enterprise_operations",
  });
  const requireActionWrite = requireAtlasPermission("action:write", {
    allowedPurposes: ["treatment", "healthcare_operations"],
    resourceType: "external_action_transaction",
    resourceId: request => param(request.params.id) || null,
    resource: request => ({
      patientId:
        request.body &&
        typeof request.body === "object" &&
        "targetResourceId" in request.body &&
        typeof request.body.targetResourceId === "string"
          ? request.body.targetResourceId
          : undefined,
    }),
  });
  const requireFederationRead = requireAtlasPermission("federation:read", {
    allowedPurposes: ["public_health", "research", "system_operations"],
    resourceType: "federated_privacy_preview",
  });
  const requireResearchRead = requireAtlasPermission("explorer:read", {
    allowedPurposes: ["research"],
    resourceType: "research_cohort_preview",
  });
  const requirePrivacyGovernanceRead = requireAtlasPermission("audit:read", {
    allowedPurposes: ["healthcare_operations", "system_operations"],
    resourceType: "privacy_governance_overview",
  });

  app.get(
    "/api/v1/command/wave3/status",
    requireAtlasRead,
    (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.json({
        ...envelope(),
        ...wave3RuntimeStatus(getAtlasContext(req)),
      });
    },
  );

  app.post(
    "/api/v1/command/wave3/scenarios/longitudinal-enterprise/install",
    requireAdministration,
    async (req, res) => {
      try {
        const input = z.object({
          anchor: z.string().datetime({ offset: true }),
        }).strict().parse(req.body);
        res.status(202).json({
          ...envelope(),
          ...(await installSyntheticWave3Scenario(
            getAtlasContext(req),
            new Date(input.anchor),
          )),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/wave3/patient-review-signals",
    requirePatientQueueRead,
    async (req, res) => {
      try {
        res.json({
          ...envelope(),
          signals: await listPatientReviewSignals(getAtlasContext(req)),
          diagnosticBoundary:
            "Review signals describe change from a versioned personal baseline. They are not diagnoses or treatment recommendations.",
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/wave3/patient-review-signals/:id/reviews",
    requirePatientReview,
    async (req, res) => {
      try {
        const input = z.object({
          patientId: z.string().trim().regex(/^SYN-/),
          decision: z.enum(PATIENT_REVIEW_SIGNAL_STATES).refine(
            value => value !== "detected",
            "A review must move the signal out of detected state",
          ),
          reason: z.string().trim().min(10).max(2_000),
          reviewedAt: z.string().datetime({ offset: true }),
          actionId: z.string().trim().regex(/^SYN-/).optional(),
          outcomeId: z.string().trim().regex(/^SYN-/).optional(),
          idempotencyKey: z.string().trim().min(8).max(180),
        }).strict().parse(req.body);
        res.status(202).json({
          ...envelope(),
          ...(await reviewSyntheticPatientSignal(getAtlasContext(req), {
            signalId: param(req.params.id),
            ...input,
          })),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/wave3/patients/:id/verified-summary",
    requirePatientSummaryRead,
    async (req, res) => {
      try {
        res.json({
          ...envelope(),
          ...(await verifiedPatientSummary(
            getAtlasContext(req),
            param(req.params.id),
          )),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/wave3/patient-self/verified-summary",
    requirePatientSelfRead,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        if (
          context.principal.roles.length !== 1 ||
          context.principal.roles[0] !== "patient"
        ) {
          throw new Error("wave3_patient_self_role_required");
        }
        const patientId = context.principal.patientIds[0];
        if (!patientId) throw new Error("wave3_patient_self_scope_not_found");
        res.json({
          ...envelope(),
          ...(await verifiedPatientSummary(context, patientId)),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/wave3/enterprise-overview",
    requireOperationsRead,
    async (req, res) => {
      try {
        res.json({
          ...envelope(),
          ...(await enterpriseGovernanceOverview(
            getAtlasContext(req),
            "operations",
          )),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/wave3/governance-overview",
    requireAdministration,
    async (req, res) => {
      try {
        res.json({
          ...envelope(),
          ...(await enterpriseGovernanceOverview(
            getAtlasContext(req),
            "administration",
          )),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/wave3/research-governance-overview",
    requireResearchRead,
    async (req, res) => {
      try {
        res.json({
          ...envelope(),
          ...(await enterpriseGovernanceOverview(
            getAtlasContext(req),
            "research",
          )),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/wave3/privacy-governance-overview",
    requirePrivacyGovernanceRead,
    async (req, res) => {
      try {
        res.json({
          ...envelope(),
          ...(await enterpriseGovernanceOverview(
            getAtlasContext(req),
            "research",
          )),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/wave3/external-actions/:id/transitions",
    requireActionWrite,
    async (req, res) => {
      try {
        const input = z.object({
          targetResourceId: z.string().trim().regex(/^SYN-/),
          state: z.enum(EXTERNAL_ACTION_STATES).refine(
            value => value !== "preview",
            "Transition target cannot be preview",
          ),
          transitionedAt: z.string().datetime({ offset: true }),
          reason: z.string().trim().min(10).max(2_000),
          idempotencyKey: z.string().trim().min(8).max(180),
          reconciliation: z.record(z.string(), z.unknown()).optional(),
        }).strict().parse(req.body);
        res.status(202).json({
          ...envelope(),
          ...(await transitionSyntheticExternalAction(getAtlasContext(req), {
            transactionId: param(req.params.id),
            ...input,
          })),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/wave3/federation/privacy-preview",
    requireFederationRead,
    (req, res) => {
      try {
        const input = z.object({
          cells: z.array(z.object({
            cellId: z.string().trim().min(1).max(180),
            sourceOrganizationCount: z.number().int().min(0),
            count: z.number().int().min(0),
          }).strict()).min(1).max(500),
          minimumCellSize: z.number().int().min(5).max(100),
          minimumOrganizations: z.number().int().min(2).max(20).default(2),
        }).strict().parse(req.body);
        res.json({
          ...envelope(),
          cells: enforceFederatedAggregatePrivacy(
            input.cells,
            input.minimumCellSize,
            input.minimumOrganizations,
          ),
          transportInvoked: false,
          limitations: [
            "Local privacy preview only; no federation peer was contacted.",
            "Small cells and cells from too few organizations are suppressed.",
          ],
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/wave3/research/cohorts/preview",
    requireResearchRead,
    (req, res) => {
      try {
        const request = researchCohortRequestSchema.parse(req.body);
        res.json({
          ...envelope(),
          request,
          reviewState: "privacy_review_required",
          exportEligible: false,
          recordsReturned: 0,
          limitations: [
            "Preview validates governance metadata only.",
            "No cohort is materialized or exported.",
            "Synthetic records remain ineligible for governed export and model evaluation.",
          ],
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/wave3/projections/rebuild",
    requireAdministration,
    async (req, res) => {
      try {
        res.status(202).json({
          ...envelope(),
          ...(await rebuildSyntheticWave3Projection(getAtlasContext(req))),
        });
      } catch (error) {
        wave3Error(res, error);
      }
    },
  );
}
