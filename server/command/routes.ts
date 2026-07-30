import { and, desc, eq, inArray, or } from "drizzle-orm";
import type { Express, Request, Response } from "express";
import { z, ZodError } from "zod";
import {
  ATLAS_CONCEPT_REGISTRY_VERSION,
  CLINICAL_CONCEPTS,
  descendantsOf,
  resolveClinicalConcepts,
} from "../../shared/clinical-concepts.ts";
import {
  explorerQuerySchema,
  queryFingerprint,
  validateExplorerConcepts,
  type ActionStatus,
  type InvestigationState,
} from "../../shared/command.ts";
import {
  commandActionsTable,
  canonicalCasesTable,
  domainEventsTable,
  facilitiesTable,
  investigationLinksTable,
  investigationsTable,
  patientsTable,
  savedViewsTable,
  subscriptionsTable,
} from "../../shared/schema.ts";
import { db } from "../db.ts";
import { getRuntimeInfo } from "../safety/truth.ts";
import {
  getAtlasContext,
  requireAtlasPermission,
} from "../security/auth.ts";
import {
  actionAssignedCommandSchema,
  actionTransitionCommandSchema,
  canonicalCaseOpenedCommandSchema,
  diagnosisAssertedCommandSchema,
  encounterRecordedCommandSchema,
  facilityRegisteredCommandSchema,
  investigationOpenedCommandSchema,
  investigationTransitionCommandSchema,
  observationRecordedCommandSchema,
  patientRegisteredCommandSchema,
  savedViewCreatedCommandSchema,
  signalDetectedCommandSchema,
  subscriptionCreatedCommandSchema,
  syntheticIdSchema,
} from "./contracts.ts";
import {
  appendSyntheticCommand,
  commandWriteStatus,
} from "./commands.ts";
import {
  executeExplorerQuery,
  planExplorerQuery,
} from "./explorer.ts";
import {
  assertActionTransition,
  assertInvestigationTransition,
} from "./transitions.ts";

const ALL_PURPOSES = [
  "treatment",
  "healthcare_operations",
  "public_health",
  "research",
  "patient_access",
  "system_operations",
] as const;
const CLINICAL_PURPOSES = ["treatment", "healthcare_operations"] as const;
const INVESTIGATION_PURPOSES = [
  "treatment",
  "healthcare_operations",
  "public_health",
] as const;

function param(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function bodyId(req: Request, key: string): string | undefined {
  const value = (req.body as Record<string, unknown> | undefined)?.[key];
  return typeof value === "string" ? value : undefined;
}

function routeError(res: Response, error: unknown): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Invalid Atlas Command request",
      code: "ATLAS_COMMAND_VALIDATION_FAILED",
      issues: error.issues.map(issue => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }
  const reason = error instanceof Error ? error.message : "command_failed";
  if (
    reason === "ATLAS_CANONICAL_WRITE_not_enabled" ||
    reason.includes("forbidden_in_staging_and_production") ||
    reason.includes("synthetic_principals_only")
  ) {
    res.status(503).json({
      message: "Atlas Command canonical writes are disabled",
      code: "ATLAS_COMMAND_WRITES_DISABLED",
      reason,
    });
    return;
  }
  if (reason === "event_idempotency_conflict") {
    res.status(409).json({
      message: "Idempotency key conflicts with an existing command",
      code: "ATLAS_COMMAND_IDEMPOTENCY_CONFLICT",
    });
    return;
  }
  if (
    reason === "event_stream_sequence_conflict" ||
    reason.startsWith("invalid_investigation_transition:") ||
    reason.startsWith("invalid_action_transition:")
  ) {
    res.status(409).json({
      message: "Canonical aggregate changed or the requested transition is invalid",
      code: "ATLAS_COMMAND_TRANSITION_CONFLICT",
      reason,
    });
    return;
  }
  if (reason.endsWith("_not_registered")) {
    res.status(409).json({
      message: "Referenced canonical aggregate is not registered",
      code: "ATLAS_COMMAND_AGGREGATE_NOT_FOUND",
      reason,
    });
    return;
  }
  if (reason.endsWith("_scope_mismatch")) {
    res.status(409).json({
      message: "Referenced canonical aggregates do not share the required scope",
      code: "ATLAS_COMMAND_SCOPE_MISMATCH",
      reason,
    });
    return;
  }
  if (reason.endsWith("_access_denied")) {
    res.status(403).json({
      message: "Access to the referenced canonical aggregate is denied",
      code: "ATLAS_COMMAND_REFERENCE_DENIED",
      reason,
    });
    return;
  }
  console.error("[command] request failed", { reason });
  res.status(500).json({
    message: "Atlas Command request failed",
    code: "ATLAS_COMMAND_FAILED",
  });
}

function responseEnvelope() {
  const runtime = getRuntimeInfo();
  return {
    dataEnvironment: runtime.dataEnvironment,
    synthetic: runtime.dataEnvironment !== "production",
    bannerRequired: runtime.bannerRequired,
    bannerLabel: runtime.bannerLabel,
  };
}

async function requireAggregateEvent(
  streamId: string,
  eventType: string,
  notFoundReason: string,
): Promise<{
  eventId: string;
  actorId: string;
  payload: Record<string, unknown>;
}> {
  const found = await db
    .select({
      eventId: domainEventsTable.eventId,
      actorId: domainEventsTable.actorId,
      payload: domainEventsTable.payload,
    })
    .from(domainEventsTable)
    .where(
      and(
        eq(domainEventsTable.streamId, streamId),
        eq(domainEventsTable.eventType, eventType),
      ),
    )
    .limit(1);
  if (!found[0]) throw new Error(notFoundReason);
  return found[0];
}

async function requireEncounterPatient(
  encounterId: string,
  patientId: string,
): Promise<void> {
  const encounter = await requireAggregateEvent(
    `encounter:${encounterId}`,
    "atlas.command.encounter.recorded.v1",
    "encounter_not_registered",
  );
  if (encounter.payload.patientId !== patientId) {
    throw new Error("encounter_patient_scope_mismatch");
  }
}

async function requireDiagnosisPatient(
  assertionId: string,
  patientId: string,
): Promise<void> {
  const assertion = await requireAggregateEvent(
    `diagnosis-assertion:${assertionId}`,
    "atlas.command.diagnosis.asserted.v1",
    "diagnosis_assertion_not_registered",
  );
  if (assertion.payload.patientId !== patientId) {
    throw new Error("diagnosis_assertion_patient_scope_mismatch");
  }
}

async function requireSavedViewAccess(
  actorId: string,
  savedViewId: string,
): Promise<void> {
  const savedView = await requireAggregateEvent(
    `saved-view:${savedViewId}`,
    "atlas.command.saved_view.created.v1",
    "saved_view_not_registered",
  );
  if (
    savedView.actorId !== actorId &&
    savedView.payload.sharedWithTeam !== true
  ) {
    throw new Error("saved_view_access_denied");
  }
}

async function latestAggregateState<T extends string>(
  streamId: string,
  stateKey: string,
  notFoundReason: string,
): Promise<{ state: T; streamSequence: number }> {
  const rows = await db
    .select({
      streamSequence: domainEventsTable.streamSequence,
      payload: domainEventsTable.payload,
    })
    .from(domainEventsTable)
    .where(eq(domainEventsTable.streamId, streamId))
    .orderBy(desc(domainEventsTable.streamSequence))
    .limit(1);
  const state = rows[0]?.payload[stateKey];
  if (!rows[0]) throw new Error(notFoundReason);
  if (typeof state !== "string") throw new Error("aggregate_state_invalid");
  return {
    state: state as T,
    streamSequence: rows[0].streamSequence,
  };
}

async function requireActionTarget(
  targetType: string,
  targetId: string,
): Promise<void> {
  const target: Record<string, { stream: string; event: string }> = {
    patient: {
      stream: `patient:${targetId}`,
      event: "atlas.command.patient.registered.v1",
    },
    case: {
      stream: `case:${targetId}`,
      event: "atlas.command.case.opened.v1",
    },
    signal: {
      stream: `signal:${targetId}`,
      event: "atlas.command.signal.detected.v1",
    },
    investigation: {
      stream: `investigation:${targetId}`,
      event: "atlas.command.investigation.opened.v1",
    },
    facility: {
      stream: `facility:${targetId}`,
      event: "atlas.command.facility.registered.v1",
    },
  };
  const registration = target[targetType];
  if (!registration) throw new Error(`${targetType}_not_registered`);
  await requireAggregateEvent(
    registration.stream,
    registration.event,
    `${targetType}_not_registered`,
  );
}

function accepted(
  res: Response,
  event: Awaited<ReturnType<typeof appendSyntheticCommand>>,
): void {
  res.status(202).json({
    ...responseEnvelope(),
    accepted: true,
    sourceOfTruth: "domain_event",
    projectionStatus: "pending",
    event,
  });
}

export function registerCommandRoutes(app: Express): void {
  const requireConceptRead = requireAtlasPermission("concept:read", {
    allowedPurposes: [...ALL_PURPOSES],
    resourceType: "concept_registry",
  });
  const requireExplorerRead = requireAtlasPermission("explorer:read", {
    allowedPurposes: [...ALL_PURPOSES],
    resourceType: "explorer_query",
  });
  const requireFacilityRead = requireAtlasPermission("facility:read", {
    allowedPurposes: [...ALL_PURPOSES],
    resourceType: "facility",
    resourceId: req => param(req.params.id) || null,
    resource: req => ({
      facilityId: param(req.params.id) || undefined,
    }),
  });
  const requireFacilityWrite = requireAtlasPermission("facility:write", {
    allowedPurposes: ["healthcare_operations", "system_operations"],
    resourceType: "facility",
    resourceId: req => bodyId(req, "facilityId") ?? null,
    resource: req => ({
      facilityId: bodyId(req, "facilityId"),
    }),
  });
  const requirePatientRead = requireAtlasPermission("patient:read", {
    allowedPurposes: [
      "treatment",
      "healthcare_operations",
      "research",
      "patient_access",
    ],
    resourceType: "patient",
    resourceId: req => param(req.params.id) || null,
    resource: req => ({ patientId: param(req.params.id) || undefined }),
  });
  const requirePatientWrite = requireAtlasPermission("patient:write", {
    allowedPurposes: [...CLINICAL_PURPOSES],
    resourceType: "patient",
    resourceId: req => bodyId(req, "patientId") ?? null,
    resource: req => ({ patientId: bodyId(req, "patientId") }),
  });
  const requireCanonicalCaseRead = requireAtlasPermission("case:read", {
    allowedPurposes: [
      "treatment",
      "healthcare_operations",
      "research",
      "patient_access",
    ],
    resourceType: "canonical_case",
    resourceId: req => param(req.params.caseId) || null,
    resource: req => ({
      patientId: param(req.params.patientId) || undefined,
    }),
  });
  const requireCanonicalCaseWrite = requireAtlasPermission("case:write", {
    allowedPurposes: [...CLINICAL_PURPOSES],
    resourceType: "canonical_case",
    resourceId: req => bodyId(req, "caseId") ?? null,
    resource: req => ({
      patientId: bodyId(req, "patientId"),
    }),
  });
  const requireInvestigationRead = requireAtlasPermission("investigation:read", {
    allowedPurposes: [...INVESTIGATION_PURPOSES],
    resourceType: "investigation",
    resourceId: req => param(req.params.id) || null,
    resource: req => ({
      investigationId: param(req.params.id) || undefined,
    }),
  });
  const requireInvestigationWrite = requireAtlasPermission("investigation:write", {
    allowedPurposes: [...INVESTIGATION_PURPOSES],
    resourceType: "investigation",
    resourceId: req =>
      param(req.params.id) || bodyId(req, "investigationId") || null,
    resource: req => ({
      investigationId:
        param(req.params.id) || bodyId(req, "investigationId") || undefined,
    }),
  });
  const requireActionRead = requireAtlasPermission("action:read", {
    allowedPurposes: [...INVESTIGATION_PURPOSES],
    resourceType: "action",
    resourceId: req => param(req.params.id) || null,
  });
  const requireActionWrite = requireAtlasPermission("action:write", {
    allowedPurposes: [...INVESTIGATION_PURPOSES],
    resourceType: "action",
    resourceId: req => param(req.params.id) || bodyId(req, "actionId") || null,
    resource: req => ({
      investigationId: bodyId(req, "investigationId"),
      patientId:
        bodyId(req, "targetType") === "patient"
          ? bodyId(req, "targetId")
          : undefined,
    }),
  });
  const requireSignalWrite = requireAtlasPermission("signal:review", {
    allowedPurposes: [...INVESTIGATION_PURPOSES],
    resourceType: "signal",
    resourceId: req => bodyId(req, "signalId") ?? null,
    resource: req => ({
      patientId:
        (
          (req.body as Record<string, unknown> | undefined)?.subjectScope as
            | Record<string, unknown>
            | undefined
        )?.subject === "patient"
          ? (
              (req.body as Record<string, unknown>).subjectScope as
                Record<string, unknown>
            ).patientId as string | undefined
          : undefined,
    }),
  });
  const requireSavedViewManage = requireAtlasPermission("saved_view:manage", {
    allowedPurposes: [...ALL_PURPOSES],
    resourceType: "saved_view",
    resourceId: req => bodyId(req, "id") ?? null,
  });
  const requireSubscriptionManage = requireAtlasPermission("subscription:manage", {
    allowedPurposes: [...ALL_PURPOSES],
    resourceType: "subscription",
    resourceId: req => bodyId(req, "id") ?? null,
  });

  app.get("/api/v1/command/status", requireConceptRead, (req, res) => {
    const context = getAtlasContext(req);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ...responseEnvelope(),
      canonicalWrites: commandWriteStatus(context),
      eventSourceOfTruth: true,
      projector: "atlas-command-clinical-core-v2",
      productionActivation: "blocked",
      limitations: [
        "Canonical writes accept synthetic principals only in this checkpoint.",
        "Only synthetic test connectors and governed synthetic baselines can be enabled; real connectors and production clinical ingestion remain unavailable.",
      ],
    });
  });

  app.post(
    "/api/v1/command/facilities",
    requireFacilityWrite,
    async (req, res) => {
      try {
        const input = facilityRegisteredCommandSchema.parse(req.body);
        accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
          aggregateType: "facility",
          aggregateId: input.facilityId,
          eventType: "atlas.command.facility.registered.v1",
          idempotencyKey: input.idempotencyKey,
          expectedStreamSequence: 0,
          occurredAt: input.occurredAt,
          sourceRecordId: input.sourceRecordId,
          verification: input.verification,
          payload: {
            facilityId: input.facilityId,
            displayName: input.displayName,
            facilityType: input.facilityType,
            status: input.status,
            location: input.location,
            geographicPrecision: input.geographicPrecision,
            capabilities: input.capabilities,
          },
        }));
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/facilities",
    requireFacilityRead,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        const rows = await db
          .select()
          .from(facilitiesTable)
          .where(
            and(
              eq(facilitiesTable.tenantId, context.principal.tenantId),
              eq(facilitiesTable.dataEnvironment, context.dataEnvironment),
              context.principal.facilityIds.length > 0
                ? inArray(facilitiesTable.id, context.principal.facilityIds)
                : undefined,
            ),
          )
          .orderBy(facilitiesTable.displayName)
          .limit(250);
        res.json({ ...responseEnvelope(), facilities: rows });
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.get("/api/v1/explorer/concepts", requireConceptRead, (req, res) => {
    const kind = req.query.kind;
    const parentId = req.query.parentId;
    const includeDescendants = req.query.includeDescendants === "true";
    if (
      kind !== undefined &&
      kind !== "disease" &&
      kind !== "phenotype"
    ) {
      res.status(400).json({
        message: "kind must be disease or phenotype",
        code: "ATLAS_CONCEPT_KIND_INVALID",
      });
      return;
    }
    const parent = typeof parentId === "string" ? parentId : null;
    let concepts = CLINICAL_CONCEPTS.filter(
      concept => !kind || concept.kind === kind,
    );
    if (parent) {
      const allowed = new Set([
        parent,
        ...(includeDescendants
          ? descendantsOf(parent).map(concept => concept.id)
          : []),
      ]);
      concepts = concepts.filter(concept =>
        includeDescendants
          ? allowed.has(concept.id)
          : concept.parentId === parent
      );
    }
    res.json({
      ...responseEnvelope(),
      registryVersion: ATLAS_CONCEPT_REGISTRY_VERSION,
      terminologyNotice:
        "Atlas roadmap-derived starter registry; concepts remain draft, clinical terminology review is required, and terminologyCodes remain empty until licensed, reviewed mappings are supplied.",
      concepts,
    });
  });

  app.post("/api/v1/explorer/resolve", requireConceptRead, (req, res) => {
    try {
      const input = z.object({
        query: z.string().trim().min(1).max(200),
        kind: z.enum(["disease", "phenotype"]).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }).strict().parse(req.body);
      res.json({
        ...responseEnvelope(),
        registryVersion: ATLAS_CONCEPT_REGISTRY_VERSION,
        ...resolveClinicalConcepts(input.query, {
          kind: input.kind,
          limit: input.limit,
        }),
      });
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post("/api/v1/explorer/validate", requireExplorerRead, (req, res) => {
    try {
      const query = explorerQuerySchema.parse(req.body);
      const context = getAtlasContext(req);
      res.json({
        ...responseEnvelope(),
        validation: validateExplorerConcepts(query),
        plan: planExplorerQuery(context, query),
        normalizedQuery: query,
      });
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post("/api/v1/explorer/preview", requireExplorerRead, (req, res) => {
    try {
      const query = explorerQuerySchema.parse(req.body);
      res.json({
        ...responseEnvelope(),
        plan: planExplorerQuery(getAtlasContext(req), query),
      });
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post("/api/v1/explorer/query", requireExplorerRead, async (req, res) => {
    try {
      const query = explorerQuerySchema.parse(req.body);
      res.json(await executeExplorerQuery(getAtlasContext(req), query));
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post("/api/v1/command/patients", requirePatientWrite, async (req, res) => {
    try {
      const input = patientRegisteredCommandSchema.parse(req.body);
      accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
        aggregateType: "patient",
        aggregateId: input.patientId,
        eventType: "atlas.command.patient.registered.v1",
        idempotencyKey: input.idempotencyKey,
        expectedStreamSequence: 0,
        occurredAt: input.occurredAt,
        sourceRecordId: input.sourceRecordId,
        payload: {
          patientId: input.patientId,
          pseudonym: input.pseudonym,
          demographics: input.demographics,
          identityConfidence: input.identityConfidence,
          linkageState: input.linkageState,
        },
      }));
    } catch (error) {
      routeError(res, error);
    }
  });

  app.get("/api/v1/command/patients/:id", requirePatientRead, async (req, res) => {
    try {
      const context = getAtlasContext(req);
      const patientId = syntheticIdSchema.parse(param(req.params.id));
      const rows = await db
        .select()
        .from(patientsTable)
        .where(
          and(
            eq(patientsTable.id, patientId),
            eq(patientsTable.tenantId, context.principal.tenantId),
            eq(patientsTable.dataEnvironment, context.dataEnvironment),
          ),
        )
        .limit(1);
      if (!rows[0]) {
        res.status(404).json({
          message: "Patient projection not found",
          code: "ATLAS_PATIENT_NOT_FOUND",
        });
        return;
      }
      res.json({ ...responseEnvelope(), patient: rows[0] });
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post("/api/v1/command/encounters", requirePatientWrite, async (req, res) => {
    try {
      const input = encounterRecordedCommandSchema.parse(req.body);
      await requireAggregateEvent(
        `patient:${input.patientId}`,
        "atlas.command.patient.registered.v1",
        "patient_not_registered",
      );
      if (input.facilityId) {
        await requireActionTarget("facility", input.facilityId);
      }
      accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
        aggregateType: "encounter",
        aggregateId: input.encounterId,
        eventType: "atlas.command.encounter.recorded.v1",
        idempotencyKey: input.idempotencyKey,
        expectedStreamSequence: 0,
        occurredAt: input.occurredAt ?? input.startedAt,
        sourceRecordId: input.sourceRecordId,
        payload: {
          encounterId: input.encounterId,
          patientId: input.patientId,
          facilityId: input.facilityId,
          encounterType: input.encounterType,
          encounterClass: input.encounterClass,
          status: input.status,
          serviceLine: input.serviceLine,
          startedAt: input.startedAt,
          endedAt: input.endedAt,
          sourceId: input.sourceId,
        },
      }));
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post("/api/v1/command/observations", requirePatientWrite, async (req, res) => {
    try {
      const input = observationRecordedCommandSchema.parse(req.body);
      await requireAggregateEvent(
        `patient:${input.patientId}`,
        "atlas.command.patient.registered.v1",
        "patient_not_registered",
      );
      if (input.encounterId) {
        await requireEncounterPatient(input.encounterId, input.patientId);
      }
      accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
        aggregateType: "observation",
        aggregateId: input.observationId,
        eventType: "atlas.command.observation.recorded.v1",
        idempotencyKey: input.idempotencyKey,
        expectedStreamSequence: 0,
        occurredAt: input.occurredAt ?? input.observedAt,
        sourceRecordId: input.sourceRecordId,
        verification: input.verification,
        payload: {
          observationId: input.observationId,
          patientId: input.patientId,
          encounterId: input.encounterId,
          phenotypeConceptId: input.phenotypeConceptId,
          observationCode: input.observationCode,
          originalText: input.originalText,
          canonicalValue: input.canonicalValue,
          unit: input.unit,
          interpretation: input.interpretation,
          method: input.method,
          status: input.status,
          observedAt: input.observedAt,
          dataQuality: input.dataQuality,
        },
      }));
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post(
    "/api/v1/command/diagnosis-assertions",
    requirePatientWrite,
    async (req, res) => {
      try {
        const input = diagnosisAssertedCommandSchema.parse(req.body);
        await requireAggregateEvent(
          `patient:${input.patientId}`,
          "atlas.command.patient.registered.v1",
          "patient_not_registered",
        );
        if (input.encounterId) {
          await requireEncounterPatient(input.encounterId, input.patientId);
        }
        if (input.supersedesAssertionId) {
          await requireDiagnosisPatient(
            input.supersedesAssertionId,
            input.patientId,
          );
        }
        accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
          aggregateType: "diagnosis-assertion",
          aggregateId: input.assertionId,
          eventType: "atlas.command.diagnosis.asserted.v1",
          idempotencyKey: input.idempotencyKey,
          expectedStreamSequence: 0,
          occurredAt: input.occurredAt ?? input.effectiveAt,
          sourceRecordId: input.sourceRecordId,
          verification: input.verification,
          confidence: input.certainty,
          payload: {
            assertionId: input.assertionId,
            patientId: input.patientId,
            encounterId: input.encounterId,
            diseaseConceptId: input.diseaseConceptId,
            originalWording: input.originalWording,
            assertionState: input.assertionState,
            certainty: input.certainty,
            assertionMethod: input.assertionMethod,
            effectiveAt: input.effectiveAt,
            abatedAt: input.abatedAt,
            supersedesAssertionId: input.supersedesAssertionId,
          },
        }));
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/cases",
    requireCanonicalCaseWrite,
    async (req, res) => {
      try {
        const input = canonicalCaseOpenedCommandSchema.parse(req.body);
        if (input.patientId) {
          await requireAggregateEvent(
            `patient:${input.patientId}`,
            "atlas.command.patient.registered.v1",
            "patient_not_registered",
          );
        }
        accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
          aggregateType: "case",
          aggregateId: input.caseId,
          eventType: "atlas.command.case.opened.v1",
          idempotencyKey: input.idempotencyKey,
          expectedStreamSequence: 0,
          occurredAt: input.occurredAt,
          sourceRecordId: input.sourceRecordId,
          verification: input.verification,
          payload: {
            caseId: input.caseId,
            patientId: input.patientId,
            subjectType: input.subjectType,
            title: input.title,
            unresolvedQuestion: input.unresolvedQuestion,
            capsule: input.capsule,
          },
        }));
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/patients/:patientId/cases/:caseId",
    requireCanonicalCaseRead,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        const patientId = syntheticIdSchema.parse(param(req.params.patientId));
        const caseId = syntheticIdSchema.parse(param(req.params.caseId));
        const rows = await db
          .select()
          .from(canonicalCasesTable)
          .where(
            and(
              eq(canonicalCasesTable.id, caseId),
              eq(canonicalCasesTable.patientId, patientId),
              eq(canonicalCasesTable.tenantId, context.principal.tenantId),
              eq(canonicalCasesTable.dataEnvironment, context.dataEnvironment),
            ),
          )
          .limit(1);
        if (!rows[0]) {
          res.status(404).json({
            message: "Canonical case projection not found",
            code: "ATLAS_CANONICAL_CASE_NOT_FOUND",
          });
          return;
        }
        res.json({ ...responseEnvelope(), case: rows[0] });
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.post("/api/v1/command/signals", requireSignalWrite, async (req, res) => {
    try {
      const input = signalDetectedCommandSchema.parse(req.body);
      if (input.subjectScope.patientId) {
        await requireActionTarget("patient", input.subjectScope.patientId);
      }
      for (const facilityId of input.subjectScope.facilityIds) {
        await requireActionTarget("facility", facilityId);
      }
      let absoluteDifference: number | undefined;
      let relativeIncrease: number | undefined;
      if (
        input.observed.availability === "available" &&
        input.expected.availability === "available"
      ) {
        absoluteDifference = input.observed.value - input.expected.value;
        relativeIncrease = input.expected.value === 0
          ? undefined
          : absoluteDifference / input.expected.value;
      }
      accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
        aggregateType: "signal",
        aggregateId: input.signalId,
        eventType: "atlas.command.signal.detected.v1",
        idempotencyKey: input.idempotencyKey,
        expectedStreamSequence: 0,
        occurredAt: input.occurredAt ?? input.timeWindowEnd,
        sourceRecordId: input.sourceRecordId,
        verification: input.verification,
        confidence: input.confidence,
        payload: {
          signalId: input.signalId,
          signalType: input.signalType,
          lifecycleState: input.lifecycleState,
          title: input.title,
          subjectScope: input.subjectScope,
          observed: input.observed,
          expected: input.expected,
          absoluteDifference,
          relativeIncrease,
          timeWindowStart: input.timeWindowStart,
          timeWindowEnd: input.timeWindowEnd,
          geography: input.geography,
          geographicPrecision: input.geographicPrecision,
          independentSourceCount: input.independentSourceCount,
          earliestObservationAt: input.earliestObservationAt,
          latestObservationAt: input.latestObservationAt,
          growthRate: input.growthRate,
          severityIndicators: input.severityIndicators,
          sourceDependence: input.sourceDependence,
          method: input.method,
          methodVersion: input.methodVersion,
          confidence: input.confidence,
          limitations: input.limitations,
          confounders: input.confounders,
        },
      }));
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post(
    "/api/v1/command/investigations",
    requireInvestigationWrite,
    async (req, res) => {
      try {
        const input = investigationOpenedCommandSchema.parse(req.body);
        for (const patientId of input.scope.patientIds) {
          await requireActionTarget("patient", patientId);
        }
        for (const caseId of input.scope.caseIds) {
          await requireActionTarget("case", caseId);
        }
        for (const signalId of input.scope.signalIds) {
          await requireActionTarget("signal", signalId);
        }
        for (const facilityId of input.scope.facilityIds) {
          await requireActionTarget("facility", facilityId);
        }
        accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
          aggregateType: "investigation",
          aggregateId: input.investigationId,
          eventType: "atlas.command.investigation.opened.v1",
          idempotencyKey: input.idempotencyKey,
          expectedStreamSequence: 0,
          occurredAt: input.occurredAt ?? input.openedAt,
          sourceRecordId: input.sourceRecordId,
          verification: input.verification,
          payload: {
            investigationId: input.investigationId,
            investigationType: input.investigationType,
            title: input.title,
            state: input.state,
            ownerId: input.ownerId,
            priority: input.priority,
            detectionSummary: input.detectionSummary,
            scope: input.scope,
            openedAt: input.openedAt,
          },
        }));
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.post(
    "/api/v1/command/investigations/:id/transitions",
    requireInvestigationWrite,
    async (req, res) => {
      try {
        const investigationId = syntheticIdSchema.parse(param(req.params.id));
        const input = investigationTransitionCommandSchema.parse(req.body);
        const current = await latestAggregateState<InvestigationState>(
          `investigation:${investigationId}`,
          "state",
          "investigation_not_registered",
        );
        assertInvestigationTransition(current.state, input.state);
        accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
          aggregateType: "investigation",
          aggregateId: investigationId,
          eventType: "atlas.command.investigation.transitioned.v1",
          idempotencyKey: input.idempotencyKey,
          expectedStreamSequence: current.streamSequence,
          occurredAt: input.occurredAt ?? input.transitionedAt,
          sourceRecordId: input.sourceRecordId,
          payload: {
            investigationId,
            state: input.state,
            reason: input.reason,
            ownerId: input.ownerId,
            outcome: input.outcome,
            transitionedAt: input.transitionedAt,
          },
        }));
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/investigations",
    requireInvestigationRead,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        const scope = context.principal.investigationIds;
        const rows = await db
          .select()
          .from(investigationsTable)
          .where(
            and(
              eq(investigationsTable.tenantId, context.principal.tenantId),
              eq(investigationsTable.dataEnvironment, context.dataEnvironment),
              scope.length > 0
                ? inArray(investigationsTable.id, scope)
                : undefined,
            ),
          )
          .orderBy(desc(investigationsTable.updatedAt))
          .limit(100);
        res.json({ ...responseEnvelope(), investigations: rows });
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.get(
    "/api/v1/command/investigations/:id",
    requireInvestigationRead,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        const investigationId = syntheticIdSchema.parse(param(req.params.id));
        const [investigation] = await db
          .select()
          .from(investigationsTable)
          .where(
            and(
              eq(investigationsTable.id, investigationId),
              eq(investigationsTable.tenantId, context.principal.tenantId),
              eq(investigationsTable.dataEnvironment, context.dataEnvironment),
            ),
          )
          .limit(1);
        if (!investigation) {
          res.status(404).json({
            message: "Investigation projection not found",
            code: "ATLAS_INVESTIGATION_NOT_FOUND",
          });
          return;
        }
        const [links, actions] = await Promise.all([
          db
            .select()
            .from(investigationLinksTable)
            .where(
              and(
                eq(investigationLinksTable.investigationId, investigationId),
                eq(
                  investigationLinksTable.tenantId,
                  context.principal.tenantId,
                ),
                eq(
                  investigationLinksTable.dataEnvironment,
                  context.dataEnvironment,
                ),
              ),
            ),
          db
            .select()
            .from(commandActionsTable)
            .where(
              and(
                eq(commandActionsTable.investigationId, investigationId),
                eq(commandActionsTable.tenantId, context.principal.tenantId),
                eq(
                  commandActionsTable.dataEnvironment,
                  context.dataEnvironment,
                ),
              ),
            )
            .orderBy(desc(commandActionsTable.updatedAt)),
        ]);
        res.json({
          ...responseEnvelope(),
          investigation,
          links,
          actions,
        });
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.post("/api/v1/command/actions", requireActionWrite, async (req, res) => {
    try {
      const input = actionAssignedCommandSchema.parse(req.body);
      if (input.investigationId) {
        await requireAggregateEvent(
          `investigation:${input.investigationId}`,
          "atlas.command.investigation.opened.v1",
          "investigation_not_registered",
        );
      }
      await requireActionTarget(input.targetType, input.targetId);
      accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
        aggregateType: "action",
        aggregateId: input.actionId,
        eventType: "atlas.command.action.assigned.v1",
        idempotencyKey: input.idempotencyKey,
        expectedStreamSequence: 0,
        occurredAt: input.occurredAt,
        sourceRecordId: input.sourceRecordId,
        payload: {
          actionId: input.actionId,
          investigationId: input.investigationId,
          actionType: input.actionType,
          assignedToId: input.assignedToId,
          reason: input.reason,
          targetType: input.targetType,
          targetId: input.targetId,
          dueAt: input.dueAt,
          evidence: input.evidence,
          status: "assigned",
        },
      }));
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post(
    "/api/v1/command/actions/:id/transitions",
    requireActionWrite,
    async (req, res) => {
      try {
        const actionId = syntheticIdSchema.parse(param(req.params.id));
        const input = actionTransitionCommandSchema.parse(req.body);
        const current = await latestAggregateState<ActionStatus>(
          `action:${actionId}`,
          "status",
          "action_not_registered",
        );
        assertActionTransition(current.state, input.status);
        accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
          aggregateType: "action",
          aggregateId: actionId,
          eventType: "atlas.command.action.transitioned.v1",
          idempotencyKey: input.idempotencyKey,
          expectedStreamSequence: current.streamSequence,
          occurredAt: input.occurredAt ?? input.transitionedAt,
          sourceRecordId: input.sourceRecordId,
          payload: {
            actionId,
            status: input.status,
            reason: input.reason,
            evidence: input.evidence,
            completionResult: input.completionResult,
            transitionedAt: input.transitionedAt,
          },
        }));
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.get("/api/v1/command/actions", requireActionRead, async (req, res) => {
    try {
      const context = getAtlasContext(req);
      const assignedToMe = req.query.assignedToMe !== "false";
      const rows = await db
        .select()
        .from(commandActionsTable)
        .where(
          and(
            eq(commandActionsTable.tenantId, context.principal.tenantId),
            eq(commandActionsTable.dataEnvironment, context.dataEnvironment),
            assignedToMe
              ? eq(commandActionsTable.assignedToId, context.principal.actorId)
              : undefined,
            context.principal.investigationIds.length > 0
              ? or(
                  inArray(
                    commandActionsTable.investigationId,
                    context.principal.investigationIds,
                  ),
                  eq(commandActionsTable.assignedToId, context.principal.actorId),
                )
              : undefined,
          ),
        )
        .orderBy(desc(commandActionsTable.updatedAt))
        .limit(100);
      res.json({ ...responseEnvelope(), actions: rows });
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post("/api/v1/saved-views", requireSavedViewManage, async (req, res) => {
    try {
      const input = savedViewCreatedCommandSchema.parse(req.body);
      accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
        aggregateType: "saved-view",
        aggregateId: input.id,
        eventType: "atlas.command.saved_view.created.v1",
        idempotencyKey: input.idempotencyKey,
        expectedStreamSequence: 0,
        payload: {
          savedViewId: input.id,
          name: input.name,
          description: input.description,
          query: input.query,
          queryFingerprint: queryFingerprint(input.query),
          presentation: input.presentation,
          sharedWithTeam: input.sharedWithTeam,
        },
      }));
    } catch (error) {
      routeError(res, error);
    }
  });

  app.get("/api/v1/saved-views", requireSavedViewManage, async (req, res) => {
    try {
      const context = getAtlasContext(req);
      const rows = await db
        .select()
        .from(savedViewsTable)
        .where(
          and(
            eq(savedViewsTable.tenantId, context.principal.tenantId),
            eq(savedViewsTable.dataEnvironment, context.dataEnvironment),
            eq(savedViewsTable.active, true),
            or(
              eq(savedViewsTable.ownerId, context.principal.actorId),
              eq(savedViewsTable.sharedWithTeam, true),
            ),
          ),
        )
        .orderBy(desc(savedViewsTable.updatedAt))
        .limit(100);
      res.json({ ...responseEnvelope(), savedViews: rows });
    } catch (error) {
      routeError(res, error);
    }
  });

  app.post(
    "/api/v1/subscriptions",
    requireSubscriptionManage,
    async (req, res) => {
      try {
        const input = subscriptionCreatedCommandSchema.parse(req.body);
        const context = getAtlasContext(req);
        if (input.savedViewId) {
          await requireSavedViewAccess(
            context.principal.actorId,
            input.savedViewId,
          );
        }
        accepted(res, await appendSyntheticCommand(getAtlasContext(req), {
          aggregateType: "subscription",
          aggregateId: input.id,
          eventType: "atlas.command.subscription.created.v1",
          idempotencyKey: input.idempotencyKey,
          expectedStreamSequence: 0,
          payload: {
            subscriptionId: input.id,
            savedViewId: input.savedViewId,
            query: input.query,
            queryFingerprint: queryFingerprint(input.query),
            cadence: input.cadence,
            minimumConfidence: input.minimumConfidence,
            minimumIndependentSources: input.minimumIndependentSources,
            quietHours: input.quietHours,
            escalation: input.escalation,
          },
        }));
      } catch (error) {
        routeError(res, error);
      }
    },
  );

  app.get(
    "/api/v1/subscriptions",
    requireSubscriptionManage,
    async (req, res) => {
      try {
        const context = getAtlasContext(req);
        const rows = await db
          .select()
          .from(subscriptionsTable)
          .where(
            and(
              eq(subscriptionsTable.tenantId, context.principal.tenantId),
              eq(subscriptionsTable.dataEnvironment, context.dataEnvironment),
              eq(subscriptionsTable.ownerId, context.principal.actorId),
            ),
          )
          .orderBy(desc(subscriptionsTable.updatedAt))
          .limit(100);
        res.json({ ...responseEnvelope(), subscriptions: rows });
      } catch (error) {
        routeError(res, error);
      }
    },
  );
}
