import {casePairRequestSchema,casePairAckSchema} from "../../shared/case-pair-investigation.ts";
import {prepareCasePairInvestigation} from "./case-pair-investigation.ts";
import {prepareCaseInvestigation,caseInvestigationClock} from "./case-investigation-start.ts";
import {caseInvestigationStartSchema,caseInvestigationAckSchema} from "../../shared/case-investigation-start.ts";
import {writeContextDisposition} from "./investigation-context-dispositions.ts";
import {writeInvestigationContextReference} from "./investigation-context-references.ts";
import {captureCasePlaceObservation} from "./case-place-observations.ts";
import {captureCaseHistoryObservation} from "./case-history-observations.ts";
import {prepareCaseHistoryRevision} from "./case-history-revisions.ts";
import {prepareRegionBoundary} from "./region-boundaries.ts";
import {preparePlaceClaimContent} from "./place-claim-content.ts";
import {preparePlaceDraft} from "./place-drafts.ts";
import {prepareSourceWorldSnapshot} from "./source-world-snapshots.ts";
import { assertWorldDraftAccess } from "./world-drafts.ts";
import { advanceSourceWorker } from "./source-worker.ts";
import { prepareNormalizationReceipt } from "./source-normalization-receipts.ts";
import { prepareSourceManifest } from "./source-manifests.ts";
import { prepareContributionUsefulness } from "./contribution-usefulness.ts";
import type { ContributionUsefulnessInput } from "../../shared/contribution-usefulness.ts";
import { sql } from "drizzle-orm";
import type { AtlasRequestContext } from "../../shared/security.ts";
import {
  matchClinicians,
  projectEvidenceReputation,
  type ReputationEvidence,
  workflowFingerprint,
  type ClinicianCandidate,
  type ClinicianMatchRequest,
} from "../../shared/continuous-workflow.ts";
import { signalOutcomeTransitionPath } from "../../shared/workflow-transitions.ts";
import type {
  InvestigationState,
  SignalLifecycleState,
} from "../../shared/command.ts";
import { db } from "../db.ts";
import {
  appendSyntheticCommand,
  appendSyntheticCommandInTransaction,
  appendSyntheticCommandsTransaction,
  assertCommandWriteEnabled,
} from "./commands.ts";
import { drainCommandProjector } from "./signals.ts";
import { evaluateSyntheticSignalSubscriptions } from "./notifications.ts";
import { assertInvestigationTransition } from "./transitions.ts";
import { resolveOutcomeContributionReview } from "./outcome-attribution.ts";
import { prepareClinicianActorLink } from "./clinician-actor-links.ts";
import type { ClinicianActorLinkInput } from "../../shared/clinician-actor-links.ts";

export async function recordSourceManifestDeclaration(context: AtlasRequestContext, input: unknown) {
  assertWorldDraftAccess(context);
  assertCommandWriteEnabled(context);
  return db.transaction(async tx => {
    const command = await prepareSourceManifest(tx, context, input);
    const event = await appendSyntheticCommandInTransaction(tx, context, command);
    return { ...event, sourceAdmissionAllowed: false, liveFetchAllowed: false, clinicalUseAllowed: false };
  });
}

export async function recordSourceWorldSnapshot(context: AtlasRequestContext, input: unknown) {
  assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
  return db.transaction(async tx=>{const command=await prepareSourceWorldSnapshot(tx,context,input);const event=await appendSyntheticCommandInTransaction(tx,context,command);assertWorldDraftAccess(context);return{...event,snapshotPersisted:true,sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0};});
}

export async function recordSourceWorker(context: AtlasRequestContext, input: unknown) {
  assertWorldDraftAccess(context);
  assertCommandWriteEnabled(context);
  return db.transaction(tx => advanceSourceWorker(tx, context, input, command => appendSyntheticCommandInTransaction(tx, context, command)));
}

export async function recordNormalizationReceipt(context: AtlasRequestContext, input: unknown) {
  assertWorldDraftAccess(context);
  assertCommandWriteEnabled(context);
  return db.transaction(async tx => {
    const command = await prepareNormalizationReceipt(tx, context, input);
    const event = await appendSyntheticCommandInTransaction(tx, context, command);
    assertWorldDraftAccess(context);
    return { ...event, receiptPersisted: true, sourceAdmissionAllowed: false, liveFetchAllowed: false, clinicalUseAllowed: false, publicRecordsImported: 0 };
  });
}

export async function recordSyntheticClinicianActorLink(context: AtlasRequestContext, input: ClinicianActorLinkInput) {
  assertCommandWriteEnabled(context);
  const command = await prepareClinicianActorLink(db, context, input);
  const event = await appendSyntheticCommand(context, command);
  return { ...event, linkId: command.aggregateId, realIdentityVerified: false,
    credentialsVerified: false, clinicalRoutingAllowed: false };
}

export async function recordSyntheticContributionUsefulness(context: AtlasRequestContext, input: ContributionUsefulnessInput) {
  assertCommandWriteEnabled(context);
  const command = await prepareContributionUsefulness(db, context, input);
  const event = await appendSyntheticCommand(context, command);
  return { ...event, reviewId: command.aggregateId, creditAwarded: false, clinicalUseAuthorized: false };
}

interface InvestigationProjection {
  id: string;
  state: InvestigationState;
  projection_version: number;
  owner_id: string | null;
}

async function investigationProjection(
  context: AtlasRequestContext,
  investigationId: string,
): Promise<InvestigationProjection> {
  const result = await db.execute(sql`
    SELECT id, state, projection_version, owner_id
    FROM investigations
    WHERE organization_id = ${context.principal.organizationId}
      AND tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND id = ${investigationId}
      AND synthetic = true
    LIMIT 1
  `);
  const row = result.rows[0] as unknown as
    | InvestigationProjection
    | undefined;
  if (!row) throw new Error("investigation_not_registered");
  return row;
}

export async function openInvestigationForSignal(
  context: AtlasRequestContext,
  input: {
    signalId: string;
    ownerId?: string;
    priority: "routine" | "watch" | "high" | "critical";
    reason: string;
    openedAt: string;
    idempotencyKey: string;
  },
): Promise<Record<string, unknown>> {
  assertCommandWriteEnabled(context);
  await drainCommandProjector();
  const signalResult = await db.execute(sql`
    SELECT
      id,
      lifecycle_state,
      title,
      observed_value,
      expected_value,
      facility_ids,
      geography,
      projection_version,
      investigation_id
    FROM clinical_signals
    WHERE organization_id = ${context.principal.organizationId}
      AND tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND id = ${input.signalId}
      AND synthetic = true
    LIMIT 1
  `);
  const signal = signalResult.rows[0] as Record<string, unknown> | undefined;
  if (!signal) throw new Error("signal_not_registered");
  if (signal.investigation_id) {
    return {
      signalId: input.signalId,
      investigationId: signal.investigation_id,
      replayed: true,
    };
  }
  if (signal.lifecycle_state !== "detected") {
    throw new Error(
      `signal_investigation_requires_detected_state:${String(signal.lifecycle_state)}`,
    );
  }
  const investigationId = `SYN-INV-${workflowFingerprint({
    signalId: input.signalId,
  })}`;
  const events = await appendSyntheticCommandsTransaction(context, [
    {
      aggregateType: "signal",
      aggregateId: input.signalId,
      eventType: "atlas.command.signal.transitioned.v1",
      idempotencyKey: `${input.idempotencyKey}:signal`,
      expectedStreamSequence: Number(signal.projection_version),
      occurredAt: input.openedAt,
      verification: "clinician_verified",
      payload: {
        signalId: input.signalId,
        lifecycleState: "under_review",
        previousLifecycleState: "detected",
        reason: input.reason,
        reviewerId: context.principal.actorId,
        reviewedAt: input.openedAt,
        confounders: [],
        investigationId,
      },
    },
    {
      aggregateType: "investigation",
      aggregateId: investigationId,
      eventType: "atlas.command.investigation.opened.v1",
      idempotencyKey: `${input.idempotencyKey}:investigation`,
      expectedStreamSequence: 0,
      occurredAt: input.openedAt,
      verification: "clinician_verified",
      payload: {
        investigationId,
        investigationType: "symptom_cluster",
        title: `Investigation: ${String(signal.title)}`,
        state: "open",
        ownerId: input.ownerId ?? context.principal.actorId,
        priority: input.priority,
        detectionSummary:
          `${String(signal.observed_value ?? "Unavailable")} observed versus ` +
          `${String(signal.expected_value ?? "unavailable")} expected. ` +
          `${input.reason}`,
        scope: {
          patientIds: [],
          caseIds: [],
          signalIds: [input.signalId],
          facilityIds: Array.isArray(signal.facility_ids)
            ? signal.facility_ids
            : [],
          regionIds:
            signal.geography &&
            typeof signal.geography === "object" &&
            Array.isArray(
              (signal.geography as Record<string, unknown>).regionIds,
            )
              ? (signal.geography as Record<string, unknown>).regionIds
              : [],
        },
        openedAt: input.openedAt,
      },
    },
  ]);
  await drainCommandProjector();
  return {
    signalId: input.signalId,
    investigationId,
    canonicalEventIds: events.map(event => event.eventId),
    state: "open",
    signalState: "under_review",
  };
}

export async function addInvestigationHypothesis(
  context: AtlasRequestContext,
  input: {
    hypothesisId: string;
    investigationId: string;
    diseaseConceptId?: string;
    freeText?: string;
    status: string;
    confidence?: number;
    evidence: {
      supporting: string[];
      contradicting: string[];
      missing: string[];
    };
    consensusState: string;
    proposedAt: string;
    idempotencyKey: string;
  },
): Promise<Record<string, unknown>> {
  assertCommandWriteEnabled(context);
  await investigationProjection(context, input.investigationId);
  const event = await appendSyntheticCommand(context, {
    aggregateType: "hypothesis",
    aggregateId: input.hypothesisId,
    eventType: "atlas.command.investigation.hypothesis.proposed.v1",
    idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: 0,
    occurredAt: input.proposedAt,
    payload: {
      ...input,
      authorId: context.principal.actorId,
    },
  });
  await drainCommandProjector();
  return {
    hypothesisId: input.hypothesisId,
    investigationId: input.investigationId,
    canonicalEventId: event.eventId,
  };
}

export async function addInvestigationContribution(
  context: AtlasRequestContext,
  input: {
    contributionId: string;
    investigationId: string;
    contributionType: string;
    body: string;
    hypothesisId?: string;
    evidenceIds: string[];
    independentInitialOpinion: boolean;
    revealGroupId?: string;
    contributedAt: string;
    idempotencyKey: string;
  },
): Promise<Record<string, unknown>> {
  assertCommandWriteEnabled(context);
  await investigationProjection(context, input.investigationId);
  if (input.independentInitialOpinion && !input.revealGroupId) {
    throw new Error("independent_opinion_requires_reveal_group");
  }
  const event = await appendSyntheticCommand(context, {
    aggregateType: "contribution",
    aggregateId: input.contributionId,
    eventType: "atlas.command.investigation.contribution.added.v1",
    idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: 0,
    occurredAt: input.contributedAt,
    payload: {
      ...input,
      authorId: context.principal.actorId,
    },
  });
  await drainCommandProjector();
  return {
    contributionId: input.contributionId,
    investigationId: input.investigationId,
    canonicalEventId: event.eventId,
    controlledReveal:
      input.independentInitialOpinion && input.revealGroupId
        ? "hidden_until_reveal"
        : "not_applicable",
  };
}

export async function revealHuddleOpinions(
  context: AtlasRequestContext,
  input: {
    revealGroupId: string;
    investigationId: string;
    reason: string;
    revealedAt: string;
    idempotencyKey: string;
  },
): Promise<Record<string, unknown>> {
  assertCommandWriteEnabled(context);
  await investigationProjection(context, input.investigationId);
  const pending = await db.execute(sql`
    SELECT COUNT(*)::integer AS count
    FROM investigation_contributions
    WHERE organization_id = ${context.principal.organizationId}
      AND tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND investigation_id = ${input.investigationId}
      AND reveal_group_id = ${input.revealGroupId}
      AND independent_initial_opinion = true
      AND revealed_at IS NULL
  `);
  if (Number((pending.rows[0] as { count?: unknown } | undefined)?.count ?? 0) === 0) {
    throw new Error("huddle_reveal_group_not_ready");
  }
  const event = await appendSyntheticCommand(context, {
    aggregateType: "huddle-reveal",
    aggregateId: input.revealGroupId,
    eventType: "atlas.command.investigation.huddle.revealed.v1",
    idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: 0,
    occurredAt: input.revealedAt,
    payload: {
      ...input,
      revealedBy: context.principal.actorId,
    },
  });
  await drainCommandProjector();
  return {
    revealGroupId: input.revealGroupId,
    investigationId: input.investigationId,
    canonicalEventId: event.eventId,
  };
}

export async function recordInvestigationDecision(
  context: AtlasRequestContext,
  input: {
    decisionId: string;
    investigationId: string;
    decisionType: string;
    summary: string;
    rationale: string;
    supportingEvidenceIds: string[];
    dissentContributionIds: string[];
    decidedAt: string;
    idempotencyKey: string;
  },
): Promise<Record<string, unknown>> {
  assertCommandWriteEnabled(context);
  await investigationProjection(context, input.investigationId);
  const event = await appendSyntheticCommand(context, {
    aggregateType: "decision",
    aggregateId: input.decisionId,
    eventType: "atlas.command.investigation.decision.recorded.v1",
    idempotencyKey: input.idempotencyKey,
    expectedStreamSequence: 0,
    occurredAt: input.decidedAt,
    verification: "clinician_verified",
    payload: {
      ...input,
      decidedBy: context.principal.actorId,
    },
  });
  await drainCommandProjector();
  return {
    decisionId: input.decisionId,
    investigationId: input.investigationId,
    canonicalEventId: event.eventId,
  };
}

async function coldCaseCandidates(
  context: AtlasRequestContext,
  diseaseConceptIds: string[],
  phenotypeConceptIds: string[],
): Promise<string[]> {
  if (diseaseConceptIds.length === 0 && phenotypeConceptIds.length === 0) {
    return [];
  }
  const diseaseFilter =
    diseaseConceptIds.length === 0
      ? sql`FALSE`
      : sql`diagnosis.disease_concept_id IN (${
          sql.join(diseaseConceptIds.map(id => sql`${id}`), sql`, `)
        })`;
  const phenotypeFilter =
    phenotypeConceptIds.length === 0
      ? sql`FALSE`
      : sql`observation.phenotype_concept_id IN (${
          sql.join(phenotypeConceptIds.map(id => sql`${id}`), sql`, `)
        })`;
  const result = await db.execute(sql`
    SELECT DISTINCT canonical_case.id
    FROM canonical_cases AS canonical_case
    LEFT JOIN diagnosis_assertions AS diagnosis
      ON diagnosis.tenant_id = canonical_case.tenant_id
      AND diagnosis.data_environment = canonical_case.data_environment
      AND diagnosis.patient_id = canonical_case.patient_id
      AND diagnosis.organization_id = canonical_case.organization_id
      AND diagnosis.assertion_state NOT IN ('excluded', 'entered_in_error')
    LEFT JOIN observations AS observation
      ON observation.tenant_id = canonical_case.tenant_id
      AND observation.data_environment = canonical_case.data_environment
      AND observation.patient_id = canonical_case.patient_id
      AND observation.organization_id = canonical_case.organization_id
      AND observation.status <> 'entered_in_error'
    WHERE canonical_case.organization_id = ${context.principal.organizationId}
      AND canonical_case.tenant_id = ${context.principal.tenantId}
      AND canonical_case.data_environment = ${context.dataEnvironment}
      AND canonical_case.synthetic = true
      AND canonical_case.status = 'open'
      AND (${diseaseFilter} OR ${phenotypeFilter})
    ORDER BY canonical_case.id
    LIMIT 500
  `);
  return (result.rows as { id: string }[]).map(row => row.id);
}

interface LinkedSignalProjection {
  id: string;
  lifecycle_state: SignalLifecycleState;
  projection_version: number;
  confounders: string[];
}

export async function confirmInvestigationOutcome(
  context: AtlasRequestContext,
  input: {
    outcomeId: string;
    investigationId: string;
    explanation: string;
    certainty: string;
    diseaseConceptIds: string[];
    phenotypeConceptIds: string[];
    confirmingEvidenceIds: string[];
    decisiveContributionIds: string[];
    misleadingHypothesisIds: string[];
    intervention?: string;
    response?: string;
    teachingUseApproved: boolean;
    confirmedAt: string;
    confirmedBy: string;
    idempotencyKey: string;
  },
): Promise<Record<string, unknown>> {
  assertCommandWriteEnabled(context);
  const investigation = await investigationProjection(
    context,
    input.investigationId,
  );
  assertInvestigationTransition(investigation.state, "resolved");
  if (input.confirmedBy !== context.principal.actorId) {
    throw new Error("outcome_confirmer_must_match_authenticated_actor");
  }
  const decisiveContributionReview = await resolveOutcomeContributionReview(db, context, input);
  const candidateCaseIds = await coldCaseCandidates(
    context,
    input.diseaseConceptIds,
    input.phenotypeConceptIds,
  );
  const reanalysisId = `SYN-REANALYSIS-${workflowFingerprint({
    outcomeId: input.outcomeId,
  })}`;
  const outcomeOperationFingerprint = workflowFingerprint({
    idempotencyKey: input.idempotencyKey,
    investigationId: input.investigationId,
    outcomeId: input.outcomeId,
  });
  const linkedSignalResult = await db.execute(sql`
    SELECT
      signal.id,
      signal.lifecycle_state,
      signal.projection_version,
      signal.confounders
    FROM investigation_links AS link
    JOIN clinical_signals AS signal
      ON signal.tenant_id = link.tenant_id
      AND signal.data_environment = link.data_environment
      AND signal.id = link.target_id
    WHERE link.tenant_id = ${context.principal.tenantId}
      AND link.data_environment = ${context.dataEnvironment}
      AND link.investigation_id = ${input.investigationId}
      AND link.target_type = 'signal'
      AND signal.synthetic = true
      AND signal.organization_id = ${context.principal.organizationId}
      AND EXISTS (SELECT 1 FROM domain_events AS source
        WHERE source.event_id = link.source_event_id
          AND source.tenant_id = link.tenant_id
          AND source.data_environment = link.data_environment
          AND source.organization_id = ${context.principal.organizationId})
    ORDER BY signal.id
  `);
  const linkedSignals =
    linkedSignalResult.rows as unknown as LinkedSignalProjection[];
  const signalCommands: Parameters<
    typeof appendSyntheticCommandsTransaction
  >[1] = [];
  const finalSignalStates: Record<string, string> = {};
  for (const signal of linkedSignals) {
    let previous = signal.lifecycle_state;
    let expectedSequence = Number(signal.projection_version);
    for (
      const next of signalOutcomeTransitionPath(previous, input.certainty)
    ) {
      signalCommands.push({
        aggregateType: "signal",
        aggregateId: signal.id,
        eventType: "atlas.command.signal.transitioned.v1",
        idempotencyKey: `outcome-signal:${workflowFingerprint({
          outcomeOperationFingerprint,
          signalId: signal.id,
          next,
        })}`,
        expectedStreamSequence: expectedSequence,
        occurredAt: input.confirmedAt,
        verification: "clinician_verified",
        payload: {
          signalId: signal.id,
          lifecycleState: next,
          previousLifecycleState: previous,
          reason:
            `Authorized outcome ${input.outcomeId} recorded ${input.certainty} evidence.`,
          reviewerId: context.principal.actorId,
          reviewedAt: input.confirmedAt,
          confounders: Array.isArray(signal.confounders)
            ? signal.confounders
            : [],
          investigationId: input.investigationId,
        },
      });
      previous = next;
      expectedSequence += 1;
    }
    finalSignalStates[signal.id] = previous;
  }
  const events = await appendSyntheticCommandsTransaction(context, [
    {
      aggregateType: "outcome",
      aggregateId: input.outcomeId,
      eventType: "atlas.command.investigation.outcome.confirmed.v1",
      idempotencyKey: `outcome:${outcomeOperationFingerprint}`,
      expectedStreamSequence: 0,
      occurredAt: input.confirmedAt,
      verification: "clinician_verified",
      payload: { ...input, decisiveContributionReview },
    },
    {
      aggregateType: "investigation",
      aggregateId: input.investigationId,
      eventType: "atlas.command.investigation.transitioned.v1",
      idempotencyKey: `outcome-investigation:${outcomeOperationFingerprint}`,
      expectedStreamSequence: Number(investigation.projection_version),
      occurredAt: input.confirmedAt,
      verification: "clinician_verified",
      payload: {
        investigationId: input.investigationId,
        state: "resolved",
        reason: `Outcome ${input.outcomeId} was confirmed by an authorized human reviewer.`,
        ownerId: investigation.owner_id,
        outcome: {
          outcomeId: input.outcomeId,
          explanation: input.explanation,
          certainty: input.certainty,
          confirmedAt: input.confirmedAt,
        },
        transitionedAt: input.confirmedAt,
      },
    },
    {
      aggregateType: "reanalysis",
      aggregateId: reanalysisId,
      eventType: "atlas.command.cold_case_reanalysis.triggered.v1",
      idempotencyKey: `outcome-reanalysis:${outcomeOperationFingerprint}`,
      expectedStreamSequence: 0,
      occurredAt: input.confirmedAt,
      payload: {
        reanalysisId,
        outcomeId: input.outcomeId,
        status: "queued_for_human_review",
        candidateCaseIds,
        reviewedCaseIds: [],
        limitations: [
          "Candidates are selected only through explicit normalized disease/phenotype links.",
          "No diagnosis is inferred or written; each candidate requires human review.",
        ],
        startedAt: input.confirmedAt,
      },
    },
    ...signalCommands,
  ]);
  await drainCommandProjector();
  const notificationCount = (
    await Promise.all(
      linkedSignals.map(signal =>
        evaluateSyntheticSignalSubscriptions(context, signal.id),
      ),
    )
  ).reduce((sum, count) => sum + count, 0);
  return {
    outcomeId: input.outcomeId,
    decisiveContributionReview,
    investigationId: input.investigationId,
    investigationState: "resolved",
    coldCaseReanalysis: {
      id: reanalysisId,
      candidateCaseIds,
      status: "queued_for_human_review",
    },
    signalStates: finalSignalStates,
    notificationCount,
    canonicalEventIds: events.map(event => event.eventId),
  };
}

export async function getInvestigationWorkspace(
  context: AtlasRequestContext,
  investigationId: string,
): Promise<Record<string, unknown>> {
  await drainCommandProjector();
  await investigationProjection(context, investigationId);
  const [
    investigationResult,
    linksResult,
    hypothesisResult,
    contributionResult,
    decisionResult,
    actionResult,
    outcomeResult,
    timelineResult,
  ] = await Promise.all([
    db.execute(sql`
      SELECT *
      FROM investigations
      WHERE organization_id = ${context.principal.organizationId}
        AND synthetic = true
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND id = ${investigationId}
      LIMIT 1
    `),
    db.execute(sql`
      SELECT id, target_type AS "targetType", target_id AS "targetId",
        relationship, created_at AS "createdAt"
      FROM investigation_links
      WHERE EXISTS (
        SELECT 1 FROM domain_events AS source
        WHERE source.event_id = investigation_links.source_event_id
          AND source.tenant_id = investigation_links.tenant_id
          AND source.data_environment = investigation_links.data_environment
          AND source.organization_id = ${context.principal.organizationId}
      )
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND investigation_id = ${investigationId}
      ORDER BY created_at
    `),
    db.execute(sql`
      SELECT *
      FROM investigation_hypotheses
      WHERE EXISTS (
        SELECT 1 FROM domain_events AS source
        WHERE source.event_id = investigation_hypotheses.source_event_id
          AND source.tenant_id = investigation_hypotheses.tenant_id
          AND source.data_environment = investigation_hypotheses.data_environment
          AND source.organization_id = ${context.principal.organizationId}
      )
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND investigation_id = ${investigationId}
      ORDER BY created_at
    `),
    db.execute(sql`
      SELECT *
      FROM investigation_contributions
      WHERE investigation_contributions.organization_id = ${context.principal.organizationId}
        AND investigation_contributions.synthetic = true
        AND EXISTS (
        SELECT 1 FROM domain_events AS source
        WHERE source.event_id = investigation_contributions.source_event_id
          AND source.tenant_id = investigation_contributions.tenant_id
          AND source.data_environment = investigation_contributions.data_environment
          AND source.organization_id = ${context.principal.organizationId}
      )
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND investigation_id = ${investigationId}
      ORDER BY created_at
    `),
    db.execute(sql`
      SELECT *
      FROM investigation_decisions
      WHERE investigation_decisions.organization_id = ${context.principal.organizationId}
        AND investigation_decisions.synthetic = true
        AND EXISTS (
        SELECT 1 FROM domain_events AS source
        WHERE source.event_id = investigation_decisions.source_event_id
          AND source.tenant_id = investigation_decisions.tenant_id
          AND source.data_environment = investigation_decisions.data_environment
          AND source.organization_id = ${context.principal.organizationId}
      )
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND investigation_id = ${investigationId}
      ORDER BY decided_at
    `),
    db.execute(sql`
      SELECT *
      FROM command_actions
      WHERE command_actions.organization_id = ${context.principal.organizationId}
        AND command_actions.synthetic = true
        AND EXISTS (
        SELECT 1 FROM domain_events AS source
        WHERE source.event_id = command_actions.source_event_id
          AND source.tenant_id = command_actions.tenant_id
          AND source.data_environment = command_actions.data_environment
          AND source.organization_id = ${context.principal.organizationId}
      )
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND investigation_id = ${investigationId}
      ORDER BY updated_at DESC
    `),
    db.execute(sql`
      SELECT outcome.*, event.payload->'decisiveContributionReview' AS "decisiveContributionReview"
      FROM investigation_outcomes AS outcome
      LEFT JOIN domain_events AS event
        ON event.event_id = outcome.source_event_id
        AND event.tenant_id = outcome.tenant_id
        AND event.organization_id = ${context.principal.organizationId}
        AND event.data_environment = outcome.data_environment
        AND event.event_type = 'atlas.command.investigation.outcome.confirmed.v1'
        AND event.payload->>'outcomeId' = outcome.id
        AND event.payload->>'investigationId' = outcome.investigation_id
      WHERE outcome.organization_id = ${context.principal.organizationId}
        AND outcome.synthetic = true
        AND event.organization_id = ${context.principal.organizationId}
        AND outcome.tenant_id = ${context.principal.tenantId}
        AND outcome.data_environment = ${context.dataEnvironment}
        AND outcome.investigation_id = ${investigationId}
      LIMIT 1
    `),
    db.execute(sql`
      SELECT
        event_id AS "eventId",
        event_type AS "eventType",
        actor_id AS "actorId",
        occurred_at AS "occurredAt",
        recorded_at AS "recordedAt",
        verification
      FROM domain_events
      WHERE organization_id = ${context.principal.organizationId}
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND (
          stream_id = ${`investigation:${investigationId}`}
          OR payload ->> 'investigationId' = ${investigationId}
        )
      ORDER BY event_position
      LIMIT 500
    `),
  ]);
  const contributions = (
    contributionResult.rows as Record<string, unknown>[]
  ).map(contribution => {
    const hidden =
      contribution.independent_initial_opinion === true &&
      contribution.revealed_at === null &&
      contribution.author_id !== context.principal.actorId;
    return hidden
      ? {
          ...contribution,
          body: "Independent opinion hidden until controlled reveal.",
          evidence_ids: [],
          hidden: true,
        }
      : { ...contribution, hidden: false };
  });
  return {
    investigation: investigationResult.rows[0],
    links: linksResult.rows,
    evidenceBoard: hypothesisResult.rows,
    contributions,
    decisions: decisionResult.rows,
    actions: actionResult.rows,
    outcome: outcomeResult.rows[0] ?? null,
    timeline: timelineResult.rows,
    limitations: [
      "Synthetic workspace; no external communication or clinical order is executed.",
      "Independent initial opinions remain hidden until an authorized reveal event.",
    ],
  };
}

export async function explainClinicianMatches(
  context: AtlasRequestContext,
  request: ClinicianMatchRequest,
): Promise<Record<string, unknown>[]> {
  // Preserve milliseconds if a driver supplies Date objects rather than text.
  const timestampToIso = (value: unknown): string => value instanceof Date
    ? value.toISOString() : new Date(String(value)).toISOString();
  const [clinicianResult, evidenceResult] = await Promise.all([
    db.execute(sql`
      SELECT
        id,
        display_name,
        specialties,
        care_settings,
        languages,
        availability,
        conflicts,
        synthetic
      FROM clinicians
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
    `),
    db.execute(sql`
      SELECT
        id,
        clinician_id,
        evidence_type,
        disease_concept_ids,
        phenotype_concept_ids,
        care_settings,
        verified,
        outcome_confirmed,
        occurred_at,
        expires_at,
        source_event_id
      FROM expertise_evidence
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND synthetic = true
        AND verified = true
        AND occurred_at <= ${request.asOf}
        AND (expires_at IS NULL OR expires_at > ${request.asOf})
        AND EXISTS (
          SELECT 1 FROM domain_events AS event
          WHERE event.event_id = expertise_evidence.source_event_id
            AND event.tenant_id = expertise_evidence.tenant_id
            AND event.data_environment = expertise_evidence.data_environment
            AND event.recorded_at <= ${request.asOf}
            AND event.payload->>'evidenceId' = expertise_evidence.id
            AND event.payload->>'clinicianId' = expertise_evidence.clinician_id
            AND event.payload->>'evidenceType' = expertise_evidence.evidence_type
            AND event.event_type = 'atlas.fixture.expertise_evidence.recorded.v1'
            AND event.payload->>'outcomeConfirmed' = expertise_evidence.outcome_confirmed::text
            AND event.verification = 'system_verified'
        )
    `),
  ]);
  const evidenceByClinician = new Map<string, Record<string, unknown>[]>();
  for (const evidence of evidenceResult.rows as Record<string, unknown>[]) {
    const clinicianId = String(evidence.clinician_id);
    const current = evidenceByClinician.get(clinicianId) ?? [];
    current.push(evidence);
    evidenceByClinician.set(clinicianId, current);
  }
  const candidates: ClinicianCandidate[] = (
    clinicianResult.rows as Record<string, unknown>[]
  ).map(row => ({
    clinicianId: String(row.id),
    displayName: String(row.display_name),
    specialties: Array.isArray(row.specialties)
      ? row.specialties.map(String)
      : [],
    careSettings: Array.isArray(row.care_settings)
      ? row.care_settings.map(String)
      : [],
    languages: Array.isArray(row.languages) ? row.languages.map(String) : [],
    available:
      !!row.availability &&
      typeof row.availability === "object" &&
      (row.availability as Record<string, unknown>).available === true,
    conflicts: Array.isArray(row.conflicts) ? row.conflicts.map(String) : [],
    evidence: (evidenceByClinician.get(String(row.id)) ?? []).map(value => ({
      evidenceId: String(value.id),
      clinicianId: String(value.clinician_id),
      evidenceType: String(value.evidence_type) as
        ClinicianCandidate["evidence"][number]["evidenceType"],
      diseaseConceptIds: Array.isArray(value.disease_concept_ids)
        ? value.disease_concept_ids.map(String)
        : [],
      phenotypeConceptIds: Array.isArray(value.phenotype_concept_ids)
        ? value.phenotype_concept_ids.map(String)
        : [],
      careSettings: Array.isArray(value.care_settings)
        ? value.care_settings.map(String)
        : [],
      verified: value.verified === true,
      outcomeConfirmed: value.outcome_confirmed === true,
      occurredAt: timestampToIso(value.occurred_at),
    })),
  }));
  return matchClinicians(request, candidates).map(match => ({
    ...match,
    reputation: projectEvidenceReputation(
      match.clinicianId,
      request.asOf,
      (evidenceByClinician.get(match.clinicianId) ?? []).map(value => ({
        evidenceId: String(value.id),
        sourceEventId: String(value.source_event_id),
        clinicianId: String(value.clinician_id),
        evidenceType: String(value.evidence_type) as ReputationEvidence["evidenceType"],
        diseaseConceptIds: [],
        phenotypeConceptIds: [],
        careSettings: [],
        verified: value.verified === true,
        outcomeConfirmed: value.outcome_confirmed === true,
        occurredAt: timestampToIso(value.occurred_at),
        expiresAt: value.expires_at == null ? null : timestampToIso(value.expires_at),
      })),
    ),
    synthetic: true,
    credentialBoundary:
      "Synthetic verification only; not eligible for real consultation routing.",
  }));
}

export async function commandQueue(
  context: AtlasRequestContext,
): Promise<Record<string, unknown>[]> {
  const result = await db.execute(sql`
    SELECT *
    FROM (
      SELECT
        CONCAT('signal:', id) AS id,
        'signal' AS kind,
        title,
        lifecycle_state AS state,
        CASE lifecycle_state
          WHEN 'detected' THEN 1
          WHEN 'under_review' THEN 2
          ELSE 5
        END AS sort_priority,
        time_window_end AS occurred_at,
        jsonb_build_object(
          'observedCount', observed_value,
          'expectedCount', expected_value,
          'independentSourceCount', independent_source_count,
          'confidence', confidence
        ) AS detail
      FROM clinical_signals
      WHERE organization_id = ${context.principal.organizationId}
        AND synthetic = true
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND lifecycle_state NOT IN ('closed', 'false_signal')

      UNION ALL

      SELECT
        CONCAT('investigation:', id),
        'investigation',
        title,
        state,
        CASE priority
          WHEN 'critical' THEN 1
          WHEN 'high' THEN 2
          WHEN 'watch' THEN 3
          ELSE 5
        END,
        updated_at,
        jsonb_build_object('ownerId', owner_id, 'priority', priority)
      FROM investigations
      WHERE organization_id = ${context.principal.organizationId}
        AND synthetic = true
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND state NOT IN ('closed', 'resolved')

      UNION ALL

      SELECT
        CONCAT('action:', id),
        'action',
        reason,
        status,
        CASE WHEN due_at < NOW() THEN 1 ELSE 4 END,
        updated_at,
        jsonb_build_object(
          'assignedToId', assigned_to_id,
          'dueAt', due_at,
          'actionType', action_type
        )
      FROM command_actions
      WHERE organization_id = ${context.principal.organizationId}
        AND synthetic = true
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND status NOT IN ('completed', 'cancelled')
        AND (
          assigned_to_id = ${context.principal.actorId}
          OR assigned_to_id IS NULL
        )

      UNION ALL

      SELECT
        CONCAT('connector:', id),
        'data_quality',
        CONCAT(connector_key, ' connector requires review'),
        state,
        1,
        updated_at,
        jsonb_build_object(
          'errorState', error_state,
          'lastSuccessfulSyncAt', last_successful_sync_at
        )
      FROM connector_instances
      WHERE organization_id = ${context.principal.organizationId}
        AND tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND state IN ('degraded', 'error', 'revoked')
    ) AS queue
    ORDER BY sort_priority, occurred_at DESC
    LIMIT 200
  `);
  return result.rows as Record<string, unknown>[];
}

export async function commandEventTimeline(
  context: AtlasRequestContext,
): Promise<Record<string, unknown>[]> {
  if (
    context.dataEnvironment === "production" ||
    context.dataEnvironment === "staging"
  ) {
    return [];
  }
  const result = await db.execute(sql`
    SELECT
      event_id AS "eventId",
      event_type AS "eventType",
      actor_id AS "actorId",
      split_part(stream_id, ':', 1) AS "aggregateType",
      occurred_at AS "occurredAt",
      recorded_at AS "recordedAt",
      verification
    FROM domain_events
    WHERE organization_id = ${context.principal.organizationId}
      AND tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND event_type LIKE 'atlas.command.%'
    ORDER BY event_position DESC
    LIMIT 100
  `);
  return result.rows as Record<string, unknown>[];
}

export async function recordPlaceDraft(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
 return db.transaction(async tx=>{const command=await preparePlaceDraft(tx,context,input);const event=await appendSyntheticCommandInTransaction(tx,context,command);assertWorldDraftAccess(context);return{...event,placeDraftPersisted:true,clinicalUseAllowed:false,sourceAdmissionAllowed:false,patientLinkAllowed:false,publicRecordsImported:0};});
}

export async function recordRegionBoundary(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
 return db.transaction(async tx=>{const command=await prepareRegionBoundary(tx,context,input);const event=await appendSyntheticCommandInTransaction(tx,context,command);assertWorldDraftAccess(context);return{...event,regionBoundaryPersisted:true,authorityApproved:false,clinicalUseAllowed:false,patientLinkAllowed:false,publicRecordsImported:0};});
}

export async function recordPlaceClaimContent(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
 return db.transaction(async tx=>{const command=await preparePlaceClaimContent(tx,context,input);const event=await appendSyntheticCommandInTransaction(tx,context,command);assertWorldDraftAccess(context);return{eventId:event.eventId,streamSequence:event.streamSequence,replayed:event.replayed,contentPersisted:true,publisherContentRetained:false,clinicalUseAllowed:false,sourceAdmissionAllowed:false,patientLinkAllowed:false,publicRecordsImported:0};});
}

export async function recordCaseHistoryRevision(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
 return db.transaction(async tx=>{const command=await prepareCaseHistoryRevision(tx,context,input);const event=await appendSyntheticCommandInTransaction(tx,context,command);assertWorldDraftAccess(context);return{event,projectionStatus:"pending",clinicalUseAllowed:false,patientLinkAllowed:false};});
}

export async function recordCaseHistoryObservation(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
 return db.transaction(tx=>captureCaseHistoryObservation(tx,context,input,(_tx,c,command)=>appendSyntheticCommandInTransaction(tx,c,command)),{isolationLevel:"repeatable read",accessMode:"read write"});
}

export async function recordCasePlaceObservation(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
 return db.transaction(tx=>captureCasePlaceObservation(tx,context,input,(_tx,c,command)=>appendSyntheticCommandInTransaction(tx,c,command)),{isolationLevel:"repeatable read",accessMode:"read write"});
}

export async function recordInvestigationContextReference(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
 return db.transaction(tx=>writeInvestigationContextReference(tx,context,input,(_tx,c,command)=>appendSyntheticCommandInTransaction(tx,c,command)),{isolationLevel:"repeatable read",accessMode:"read write"});
}

export async function recordContextDisposition(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);
 return db.transaction(tx=>writeContextDisposition(tx,context,input,(_tx,c,command)=>appendSyntheticCommandInTransaction(tx,c,command)),{isolationLevel:"repeatable read",accessMode:"read write"});
}

export async function recordCaseInvestigation(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);const request=caseInvestigationStartSchema.parse(input);
 return db.transaction(async tx=>{const command=await prepareCaseInvestigation(tx,context,request),event=await appendSyntheticCommandInTransaction(tx,context,command);await caseInvestigationClock(tx,context);return caseInvestigationAckSchema.parse({dataEnvironment:context.dataEnvironment,synthetic:true,accepted:true,sourceOfTruth:"domain_event",projectionStatus:"pending",caseLinkProjectionConfirmed:false,caseId:request.caseId,investigationId:request.investigationId,caseHistory:request.prior,event,clinicalUseAllowed:false,patientLinkAllowed:false});},{isolationLevel:"read committed",accessMode:"read write"});
}

export async function recordCasePairInvestigation(context:AtlasRequestContext,input:unknown){
 assertWorldDraftAccess(context);assertCommandWriteEnabled(context);const request=casePairRequestSchema.parse(input);
 return db.transaction(async tx=>{const command=await prepareCasePairInvestigation(tx,context,request),event=await appendSyntheticCommandInTransaction(tx,context,command);await caseInvestigationClock(tx,context);return casePairAckSchema.parse({dataEnvironment:context.dataEnvironment,synthetic:true,accepted:true,sourceOfTruth:"domain_event",projectionStatus:"pending",caseLinkProjectionConfirmed:false,anchor:request.anchor,candidate:request.candidate,investigationId:request.investigationId,event,sourceIndependence:"unassessed",clusterEstablished:false,clinicalUseAllowed:false,patientLinkAllowed:false});},{isolationLevel:"read committed",accessMode:"read write"});
}
