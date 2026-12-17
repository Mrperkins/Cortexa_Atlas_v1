import {validateCaseHistoryRevisionEvent,assertCaseHistoryRevisionCaseScope} from "./case-history-revisions.ts";
import {manifestFingerprint} from "./source-manifests.ts";
import {assertStructuredCaseHistory} from "../../shared/case-history.ts";
import crypto from "crypto";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import {
  domainEventsTable,
  eventProjectorCheckpointsTable,
} from "../../shared/schema.ts";
import type {
  ActionStatus,
  InvestigationState,
  SignalLifecycleState,
} from "../../shared/command.ts";
import {
  signalTransitionAllowed,
} from "../../shared/workflow-transitions.ts";
import { db } from "../db.ts";
import { getDeploymentScope } from "../security/deployment-scope.ts";
import type { CanonicalProjectionEvent } from "./reducer.ts";
import {
  assertActionTransition,
  assertInvestigationTransition,
  isActionStatus,
  isInvestigationState,
} from "./transitions.ts";

export const COMMAND_PROJECTOR_NAME = "atlas-command-clinical-core-v2";
const PROJECTOR_BATCH_SIZE = 100;

function requiredString(
  payload: Record<string, unknown>,
  key: string,
): string {
  const value = payload[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`projection_payload_${key}_required`);
  }
  return value;
}

function optionalString(
  payload: Record<string, unknown>,
  key: string,
): string | null {
  const value = payload[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new Error(`projection_payload_${key}_invalid`);
  return value;
}

function requiredObject(
  payload: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  const value = payload[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`projection_payload_${key}_required`);
  }
  return value as Record<string, unknown>;
}

function optionalObject(
  payload: Record<string, unknown>,
  key: string,
): Record<string, unknown> | null {
  const value = payload[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`projection_payload_${key}_invalid`);
  }
  return value as Record<string, unknown>;
}

function optionalNumber(
  payload: Record<string, unknown>,
  key: string,
): number | null {
  const value = payload[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`projection_payload_${key}_invalid`);
  }
  return value;
}

function stringArray(
  payload: Record<string, unknown>,
  key: string,
): string[] {
  const value = payload[key];
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every(item => typeof item === "string")) {
    throw new Error(`projection_payload_${key}_invalid`);
  }
  return value;
}

function isoDate(
  payload: Record<string, unknown>,
  key: string,
  fallback?: Date,
): Date {
  const value = payload[key];
  if (value === undefined && fallback) return fallback;
  if (typeof value !== "string") throw new Error(`projection_payload_${key}_required`);
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new Error(`projection_payload_${key}_invalid`);
  return new Date(timestamp);
}

function assertSyntheticPayload(event: CanonicalProjectionEvent): void {
  if (event.payload.synthetic !== true) {
    throw new Error("canonical_v1_projection_requires_synthetic_event");
  }
  if (
    event.dataEnvironment === "production" ||
    event.dataEnvironment === "staging"
  ) {
    throw new Error("synthetic_projection_forbidden_in_production_like_environment");
  }
}

function assertStream(
  event: CanonicalProjectionEvent,
  aggregateType: string,
  idKey: string,
): string {
  const aggregateId = requiredString(event.payload, idKey);
  if (event.streamId !== `${aggregateType}:${aggregateId}`) {
    throw new Error("projection_stream_identity_mismatch");
  }
  return aggregateId;
}

function assertCreateEvent(
  event: CanonicalProjectionEvent,
  aggregateType: string,
  idKey: string,
): void {
  assertStream(event, aggregateType, idKey);
  if (event.streamSequence !== 1) {
    throw new Error("projection_create_event_sequence_invalid");
  }
}

function investigationState(value: unknown): InvestigationState {
  if (isInvestigationState(value)) return value;
  throw new Error("projection_investigation_state_invalid");
}

function actionStatus(value: unknown): ActionStatus {
  if (isActionStatus(value)) return value;
  throw new Error("projection_action_status_invalid");
}

type ProjectorTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function applyFacility(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO facilities (
      id, tenant_id, organization_id, data_environment, display_name,
      facility_type, status, location, geographic_precision, capabilities,
      synthetic, provenance, verification, source_event_id, projection_version,
      created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "facilityId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "displayName")},
      ${requiredString(payload, "facilityType")},
      ${requiredString(payload, "status")},
      ${JSON.stringify(requiredObject(payload, "location"))}::jsonb,
      ${requiredString(payload, "geographicPrecision")},
      ${JSON.stringify(stringArray(payload, "capabilities"))}::jsonb,
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      display_name = EXCLUDED.display_name,
      facility_type = EXCLUDED.facility_type,
      status = EXCLUDED.status,
      location = EXCLUDED.location,
      geographic_precision = EXCLUDED.geographic_precision,
      capabilities = EXCLUDED.capabilities,
      provenance = EXCLUDED.provenance,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE facilities.projection_version < EXCLUDED.projection_version
  `);
}

async function applyPatient(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO patients (
      id, tenant_id, organization_id, data_environment, pseudonym,
      demographics, identity_confidence, linkage_state, active, synthetic,
      provenance, verification, source_event_id, projection_version,
      created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "patientId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "pseudonym")},
      ${JSON.stringify(requiredObject(payload, "demographics"))}::jsonb,
      ${optionalNumber(payload, "identityConfidence")},
      ${requiredString(payload, "linkageState")},
      true,
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      pseudonym = EXCLUDED.pseudonym,
      demographics = EXCLUDED.demographics,
      identity_confidence = EXCLUDED.identity_confidence,
      linkage_state = EXCLUDED.linkage_state,
      provenance = EXCLUDED.provenance,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE patients.projection_version < EXCLUDED.projection_version
  `);
}

async function applyEncounter(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const endedAt = optionalString(payload, "endedAt");
  await tx.execute(sql`
    INSERT INTO encounters (
      id, tenant_id, organization_id, data_environment, patient_id, facility_id,
      encounter_type, encounter_class, status, service_line, started_at, ended_at,
      source_id, synthetic, provenance, verification, source_event_id,
      projection_version, created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "encounterId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "patientId")},
      ${optionalString(payload, "facilityId")},
      ${requiredString(payload, "encounterType")},
      ${requiredString(payload, "encounterClass")},
      ${requiredString(payload, "status")},
      ${optionalString(payload, "serviceLine")},
      ${isoDate(payload, "startedAt")},
      ${endedAt ? new Date(endedAt) : null},
      ${requiredString(payload, "sourceId")},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      status = EXCLUDED.status,
      ended_at = EXCLUDED.ended_at,
      service_line = EXCLUDED.service_line,
      provenance = EXCLUDED.provenance,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE encounters.projection_version < EXCLUDED.projection_version
  `);
}

async function applyObservation(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const canonicalValue = optionalObject(payload, "canonicalValue");
  await tx.execute(sql`
    INSERT INTO observations (
      id, tenant_id, organization_id, data_environment, patient_id, encounter_id,
      phenotype_concept_id, observation_code, original_text, canonical_value,
      unit, interpretation, method, status, observed_at, data_quality, synthetic,
      provenance, verification, source_event_id, projection_version,
      created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "observationId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "patientId")},
      ${optionalString(payload, "encounterId")},
      ${optionalString(payload, "phenotypeConceptId")},
      ${optionalString(payload, "observationCode")},
      ${optionalString(payload, "originalText")},
      ${canonicalValue ? JSON.stringify(canonicalValue) : null}::jsonb,
      ${optionalString(payload, "unit")},
      ${optionalString(payload, "interpretation")},
      ${optionalString(payload, "method")},
      ${requiredString(payload, "status")},
      ${isoDate(payload, "observedAt")},
      ${requiredString(payload, "dataQuality")},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      canonical_value = EXCLUDED.canonical_value,
      interpretation = EXCLUDED.interpretation,
      status = EXCLUDED.status,
      data_quality = EXCLUDED.data_quality,
      provenance = EXCLUDED.provenance,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE observations.projection_version < EXCLUDED.projection_version
  `);
}

async function applyDiagnosisAssertion(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const abatedAt = optionalString(payload, "abatedAt");
  await tx.execute(sql`
    INSERT INTO diagnosis_assertions (
      id, tenant_id, organization_id, data_environment, patient_id, encounter_id,
      disease_concept_id, original_wording, assertion_state, certainty,
      assertion_method, asserter_id, effective_at, abated_at,
      supersedes_assertion_id, synthetic, provenance, verification,
      source_event_id, projection_version, created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "assertionId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "patientId")},
      ${optionalString(payload, "encounterId")},
      ${requiredString(payload, "diseaseConceptId")},
      ${optionalString(payload, "originalWording")},
      ${requiredString(payload, "assertionState")},
      ${optionalNumber(payload, "certainty")},
      ${requiredString(payload, "assertionMethod")},
      ${event.actorId},
      ${isoDate(payload, "effectiveAt")},
      ${abatedAt ? new Date(abatedAt) : null},
      ${optionalString(payload, "supersedesAssertionId")},
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      assertion_state = EXCLUDED.assertion_state,
      certainty = EXCLUDED.certainty,
      abated_at = EXCLUDED.abated_at,
      supersedes_assertion_id = EXCLUDED.supersedes_assertion_id,
      provenance = EXCLUDED.provenance,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE diagnosis_assertions.projection_version < EXCLUDED.projection_version
  `);
}

async function applyCanonicalCase(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const capsule=requiredObject(payload,"capsule");assertStructuredCaseHistory(capsule);
  await tx.execute(sql`
    INSERT INTO canonical_cases (
      id, tenant_id, organization_id, data_environment, patient_id,
      subject_type, title, status, unresolved_question, capsule,
      teaching_use_approved, synthetic, provenance, verification,
      source_event_id, projection_version, created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "caseId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${optionalString(payload, "patientId")},
      ${requiredString(payload, "subjectType")},
      ${requiredString(payload, "title")},
      'open',
      ${requiredString(payload, "unresolvedQuestion")},
      ${JSON.stringify(capsule)}::jsonb,
      false,
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      title = EXCLUDED.title,
      unresolved_question = EXCLUDED.unresolved_question,
      capsule = EXCLUDED.capsule,
      provenance = EXCLUDED.provenance,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE canonical_cases.projection_version < EXCLUDED.projection_version
  `);
}

async function applyCaseHistoryRevision(tx:ProjectorTransaction,event:CanonicalProjectionEvent):Promise<void>{
 const p=validateCaseHistoryRevisionEvent(event),r=p.request;
 const result=await tx.execute(sql`SELECT id AS "caseId",tenant_id AS "tenantId",organization_id AS "organizationId",data_environment AS "dataEnvironment",synthetic,subject_type AS "subjectType",patient_id AS "patientId",capsule,source_event_id AS "eventId",projection_version AS sequence FROM canonical_cases WHERE tenant_id=${event.tenantId} AND organization_id=${event.organizationId} AND data_environment=${event.dataEnvironment} AND id=${r.caseId} AND synthetic=true AND subject_type='deidentified_subject' AND patient_id IS NULL FOR UPDATE`);
 if(result.rows.length!==1)throw Error("case_history_revision_projection_not_ready");
 const current=result.rows[0] as any;
 assertCaseHistoryRevisionCaseScope(p,current);
 if(Number(current.sequence)===event.streamSequence&&current.eventId===event.eventId&&manifestFingerprint(current.capsule?.structuredHistory)===p.historyHash)return;
 if(Number(current.sequence)!==r.prior.sequence||current.eventId!==r.prior.eventId||manifestFingerprint(current.capsule?.structuredHistory)!==r.prior.historyHash)throw Error("case_history_revision_projection_conflict");
 await tx.execute(sql`UPDATE canonical_cases SET capsule=jsonb_set(capsule,'{structuredHistory}',${JSON.stringify(r.history)}::jsonb),source_event_id=${event.eventId},projection_version=${event.streamSequence},updated_at=${event.recordedAt} WHERE tenant_id=${event.tenantId} AND organization_id=${event.organizationId} AND data_environment=${event.dataEnvironment} AND id=${r.caseId}`);
}

async function applySignal(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const observed = requiredObject(payload, "observed");
  const expected = requiredObject(payload, "expected");
  const subjectScope = requiredObject(payload, "subjectScope");
  const geography = requiredObject(payload, "geography");
  await tx.execute(sql`
    INSERT INTO clinical_signals (
      id, tenant_id, organization_id, data_environment, signal_type,
      lifecycle_state, title, subject_scope, observed_value,
      observed_availability, expected_value, expected_availability,
      absolute_difference, relative_increase, time_window_start, time_window_end,
      geography, geographic_precision, facility_ids, independent_source_count,
      earliest_observation_at, latest_observation_at, method, method_version,
      growth_rate, severity_indicators, source_dependence,
      confidence, limitations, confounders, synthetic, provenance, verification,
      source_event_id, projection_version, created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "signalId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "signalType")},
      ${requiredString(payload, "lifecycleState")},
      ${requiredString(payload, "title")},
      ${JSON.stringify(subjectScope)}::jsonb,
      ${optionalNumber(observed, "value")},
      ${requiredString(observed, "availability")},
      ${optionalNumber(expected, "value")},
      ${requiredString(expected, "availability")},
      ${optionalNumber(payload, "absoluteDifference")},
      ${optionalNumber(payload, "relativeIncrease")},
      ${isoDate(payload, "timeWindowStart")},
      ${isoDate(payload, "timeWindowEnd")},
      ${JSON.stringify(geography)}::jsonb,
      ${requiredString(payload, "geographicPrecision")},
      ${JSON.stringify(stringArray(subjectScope, "facilityIds"))}::jsonb,
      ${optionalNumber(payload, "independentSourceCount")},
      ${optionalString(payload, "earliestObservationAt")
        ? isoDate(payload, "earliestObservationAt")
        : null},
      ${optionalString(payload, "latestObservationAt")
        ? isoDate(payload, "latestObservationAt")
        : null},
      ${requiredString(payload, "method")},
      ${requiredString(payload, "methodVersion")},
      ${optionalNumber(payload, "growthRate")},
      ${JSON.stringify(
        optionalObject(payload, "severityIndicators") ?? {
          hospitalizations: null,
          icuAdmissions: null,
          deaths: null,
          availability: "unknown",
        },
      )}::jsonb,
      ${JSON.stringify(
        optionalObject(payload, "sourceDependence") ?? {},
      )}::jsonb,
      ${optionalNumber(payload, "confidence")},
      ${JSON.stringify(stringArray(payload, "limitations"))}::jsonb,
      ${JSON.stringify(stringArray(payload, "confounders"))}::jsonb,
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      lifecycle_state = EXCLUDED.lifecycle_state,
      reviewer_id = EXCLUDED.reviewer_id,
      investigation_id = EXCLUDED.investigation_id,
      limitations = EXCLUDED.limitations,
      confounders = EXCLUDED.confounders,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE clinical_signals.projection_version < EXCLUDED.projection_version
  `);
}

async function applySignalTransition(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const signalId = requiredString(payload, "signalId");
  const nextState = requiredString(
    payload,
    "lifecycleState",
  ) as SignalLifecycleState;
  const previousState = requiredString(
    payload,
    "previousLifecycleState",
  ) as SignalLifecycleState;
  const current = await tx.execute(sql`
    SELECT lifecycle_state, projection_version
    FROM clinical_signals
    WHERE tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND id = ${signalId}
    FOR UPDATE
  `);
  const row = current.rows[0] as
    | { lifecycle_state: SignalLifecycleState; projection_version: number }
    | undefined;
  if (!row) throw new Error("projection_signal_not_detected");
  if (row.lifecycle_state !== previousState) {
    throw new Error("projection_signal_previous_state_mismatch");
  }
  if (!signalTransitionAllowed(row.lifecycle_state, nextState)) {
    throw new Error(
      `projection_invalid_signal_transition:${row.lifecycle_state}:${nextState}`,
    );
  }
  if (event.streamSequence !== Number(row.projection_version) + 1) {
    throw new Error("projection_signal_sequence_invalid");
  }
  await tx.execute(sql`
    UPDATE clinical_signals
    SET
      lifecycle_state = ${nextState},
      reviewer_id = ${requiredString(payload, "reviewerId")},
      investigation_id = COALESCE(
        ${optionalString(payload, "investigationId")},
        investigation_id
      ),
      confounders = ${JSON.stringify(stringArray(payload, "confounders"))}::jsonb,
      verification = ${event.verification},
      provenance = ${JSON.stringify(event.provenance)}::jsonb,
      source_event_id = ${event.eventId},
      projection_version = ${event.streamSequence},
      updated_at = ${event.recordedAt}
    WHERE tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND id = ${signalId}
  `);
}

async function applyInvestigationHypothesis(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO investigation_hypotheses (
      id,
      tenant_id,
      data_environment,
      investigation_id,
      disease_concept_id,
      free_text,
      status,
      author_id,
      confidence,
      evidence,
      consensus_state,
      source_event_id,
      created_at,
      updated_at
    ) VALUES (
      ${requiredString(payload, "hypothesisId")},
      ${event.tenantId},
      ${event.dataEnvironment},
      ${requiredString(payload, "investigationId")},
      ${optionalString(payload, "diseaseConceptId")},
      ${optionalString(payload, "freeText")},
      ${requiredString(payload, "status")},
      ${requiredString(payload, "authorId")},
      ${optionalNumber(payload, "confidence")},
      ${JSON.stringify(requiredObject(payload, "evidence"))}::jsonb,
      ${requiredString(payload, "consensusState")},
      ${event.eventId},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id)
    DO NOTHING
  `);
}

async function applyInvestigationContribution(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO investigation_contributions (
      id,
      tenant_id,
      organization_id,
      data_environment,
      investigation_id,
      contribution_type,
      body,
      author_id,
      hypothesis_id,
      evidence_ids,
      independent_initial_opinion,
      reveal_group_id,
      source_event_id,
      synthetic,
      created_at,
      updated_at
    ) VALUES (
      ${requiredString(payload, "contributionId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "investigationId")},
      ${requiredString(payload, "contributionType")},
      ${requiredString(payload, "body")},
      ${requiredString(payload, "authorId")},
      ${optionalString(payload, "hypothesisId")},
      ${JSON.stringify(stringArray(payload, "evidenceIds"))}::jsonb,
      ${payload.independentInitialOpinion === true},
      ${optionalString(payload, "revealGroupId")},
      ${event.eventId},
      true,
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id)
    DO NOTHING
  `);
}

async function applyHuddleReveal(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const result = await tx.execute(sql`
    UPDATE investigation_contributions
    SET
      revealed_at = ${isoDate(payload, "revealedAt", event.occurredAt)},
      updated_at = ${event.recordedAt}
    WHERE tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND investigation_id = ${requiredString(payload, "investigationId")}
      AND reveal_group_id = ${requiredString(payload, "revealGroupId")}
      AND revealed_at IS NULL
    RETURNING id
  `);
  if (result.rows.length === 0) {
    throw new Error("projection_huddle_reveal_group_empty");
  }
}

async function applyInvestigationDecision(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO investigation_decisions (
      id,
      tenant_id,
      organization_id,
      data_environment,
      investigation_id,
      decision_type,
      summary,
      rationale,
      decided_by,
      supporting_evidence_ids,
      dissent_contribution_ids,
      source_event_id,
      synthetic,
      decided_at,
      created_at
    ) VALUES (
      ${requiredString(payload, "decisionId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "investigationId")},
      ${requiredString(payload, "decisionType")},
      ${requiredString(payload, "summary")},
      ${requiredString(payload, "rationale")},
      ${requiredString(payload, "decidedBy")},
      ${JSON.stringify(stringArray(payload, "supportingEvidenceIds"))}::jsonb,
      ${JSON.stringify(stringArray(payload, "dissentContributionIds"))}::jsonb,
      ${event.eventId},
      true,
      ${isoDate(payload, "decidedAt", event.occurredAt)},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id)
    DO NOTHING
  `);
}

async function applyInvestigationOutcome(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO investigation_outcomes (
      id,
      tenant_id,
      organization_id,
      data_environment,
      investigation_id,
      explanation,
      certainty,
      disease_concept_ids,
      phenotype_concept_ids,
      confirming_evidence_ids,
      decisive_contribution_ids,
      misleading_hypothesis_ids,
      intervention,
      response,
      teaching_use_approved,
      confirmed_by,
      confirmed_at,
      source_event_id,
      synthetic,
      created_at
    ) VALUES (
      ${requiredString(payload, "outcomeId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "investigationId")},
      ${requiredString(payload, "explanation")},
      ${requiredString(payload, "certainty")},
      ${JSON.stringify(stringArray(payload, "diseaseConceptIds"))}::jsonb,
      ${JSON.stringify(stringArray(payload, "phenotypeConceptIds"))}::jsonb,
      ${JSON.stringify(stringArray(payload, "confirmingEvidenceIds"))}::jsonb,
      ${JSON.stringify(stringArray(payload, "decisiveContributionIds"))}::jsonb,
      ${JSON.stringify(stringArray(payload, "misleadingHypothesisIds"))}::jsonb,
      ${optionalString(payload, "intervention")},
      ${optionalString(payload, "response")},
      ${payload.teachingUseApproved === true},
      ${requiredString(payload, "confirmedBy")},
      ${isoDate(payload, "confirmedAt", event.occurredAt)},
      ${event.eventId},
      true,
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id)
    DO NOTHING
  `);
}

async function applyColdCaseReanalysis(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  await tx.execute(sql`
    INSERT INTO cold_case_reanalysis_runs (
      id,
      tenant_id,
      organization_id,
      data_environment,
      outcome_id,
      status,
      candidate_case_ids,
      reviewed_case_ids,
      limitations,
      started_at,
      synthetic,
      created_at,
      updated_at
    ) VALUES (
      ${requiredString(payload, "reanalysisId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "outcomeId")},
      ${requiredString(payload, "status")},
      ${JSON.stringify(stringArray(payload, "candidateCaseIds"))}::jsonb,
      ${JSON.stringify(stringArray(payload, "reviewedCaseIds"))}::jsonb,
      ${JSON.stringify(stringArray(payload, "limitations"))}::jsonb,
      ${isoDate(payload, "startedAt", event.occurredAt)},
      true,
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id)
    DO NOTHING
  `);
}

function investigationLinkId(
  investigationId: string,
  targetType: string,
  targetId: string,
): string {
  const digest = crypto
    .createHash("sha256")
    .update(`${investigationId}:${targetType}:${targetId}`)
    .digest("hex")
    .slice(0, 32);
  return `SYN-LINK-${digest}`;
}

async function applyInvestigationOpened(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const investigationId = requiredString(payload, "investigationId");
  const scope = requiredObject(payload, "scope");
  await tx.execute(sql`
    INSERT INTO investigations (
      id, tenant_id, organization_id, data_environment, investigation_type,
      title, state, owner_id, priority, detection_summary, scope, permissions,
      outcome, synthetic, provenance, verification, source_event_id,
      projection_version, opened_at, created_at, updated_at
    )
    VALUES (
      ${investigationId},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${requiredString(payload, "investigationType")},
      ${requiredString(payload, "title")},
      ${requiredString(payload, "state")},
      ${optionalString(payload, "ownerId")},
      ${requiredString(payload, "priority")},
      ${requiredString(payload, "detectionSummary")},
      ${JSON.stringify(scope)}::jsonb,
      '{}'::jsonb,
      NULL,
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${isoDate(payload, "openedAt", event.occurredAt)},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      title = EXCLUDED.title,
      state = EXCLUDED.state,
      owner_id = EXCLUDED.owner_id,
      priority = EXCLUDED.priority,
      detection_summary = EXCLUDED.detection_summary,
      scope = EXCLUDED.scope,
      provenance = EXCLUDED.provenance,
      verification = EXCLUDED.verification,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE investigations.projection_version < EXCLUDED.projection_version
  `);

  const scopeTargets: Array<[string, string[]]> = [
    ["patient", stringArray(scope, "patientIds")],
    ["case", stringArray(scope, "caseIds")],
    ["signal", stringArray(scope, "signalIds")],
    ["facility", stringArray(scope, "facilityIds")],
    ["region", stringArray(scope, "regionIds")],
  ];
  for (const [targetType, targetIds] of scopeTargets) {
    for (const targetId of targetIds) {
      await tx.execute(sql`
        INSERT INTO investigation_links (
          id, tenant_id, data_environment, investigation_id, target_type,
          target_id, relationship, source_event_id, created_at
        )
        VALUES (
          ${investigationLinkId(investigationId, targetType, targetId)},
          ${event.tenantId},
          ${event.dataEnvironment},
          ${investigationId},
          ${targetType},
          ${targetId},
          'in_scope',
          ${event.eventId},
          ${event.recordedAt}
        )
        ON CONFLICT (
          tenant_id,
          data_environment,
          investigation_id,
          target_type,
          target_id,
          relationship
        ) DO NOTHING
      `);
    }
  }
}

async function applyInvestigationTransition(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const state = requiredString(payload, "state");
  const outcome = optionalObject(payload, "outcome");
  const transitionedAt = isoDate(payload, "transitionedAt", event.occurredAt);
  const closed = new Set(["resolved", "closed", "inconclusive"]).has(state);
  const currentResult = await tx.execute(sql`
    SELECT state, projection_version
    FROM investigations
    WHERE id = ${requiredString(payload, "investigationId")}
      AND tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
    FOR UPDATE
  `);
  const current = currentResult.rows[0] as
    | { state?: unknown; projection_version?: unknown }
    | undefined;
  if (!current) {
    throw new Error("projection_investigation_transition_target_missing");
  }
  if (Number(current.projection_version) + 1 !== event.streamSequence) {
    throw new Error("projection_investigation_transition_sequence_invalid");
  }
  assertInvestigationTransition(
    investigationState(current.state),
    investigationState(state),
  );
  const result = await tx.execute(sql`
    UPDATE investigations
    SET
      state = ${state},
      owner_id = COALESCE(
        ${optionalString(payload, "ownerId")},
        investigations.owner_id
      ),
      outcome = COALESCE(
        ${outcome ? JSON.stringify(outcome) : null}::jsonb,
        investigations.outcome
      ),
      closed_at = CASE WHEN ${closed} THEN ${transitionedAt}::timestamptz ELSE NULL END,
      source_event_id = ${event.eventId},
      projection_version = ${event.streamSequence},
      updated_at = ${event.recordedAt}
    WHERE id = ${requiredString(payload, "investigationId")}
      AND tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND projection_version = ${event.streamSequence - 1}
  `);
  if (result.rowCount !== 1) {
    throw new Error("projection_investigation_transition_target_missing_or_stale");
  }
}

async function applyActionAssigned(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const dueAt = optionalString(payload, "dueAt");
  await tx.execute(sql`
    INSERT INTO command_actions (
      id, tenant_id, organization_id, data_environment, investigation_id,
      action_type, authorized_actor_id, assigned_to_id, reason, target_type,
      target_id, due_at, status, evidence, completion_result,
      external_effect_state, synthetic, provenance, verification,
      source_event_id, projection_version, created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "actionId")},
      ${event.tenantId},
      ${event.organizationId},
      ${event.dataEnvironment},
      ${optionalString(payload, "investigationId")},
      ${requiredString(payload, "actionType")},
      ${event.actorId},
      ${optionalString(payload, "assignedToId")},
      ${requiredString(payload, "reason")},
      ${requiredString(payload, "targetType")},
      ${requiredString(payload, "targetId")},
      ${dueAt ? new Date(dueAt) : null},
      'assigned',
      ${JSON.stringify(stringArray(payload, "evidence"))}::jsonb,
      NULL,
      'none',
      true,
      ${JSON.stringify(event.provenance)}::jsonb,
      ${event.verification},
      ${event.eventId},
      ${event.streamSequence},
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      assigned_to_id = EXCLUDED.assigned_to_id,
      reason = EXCLUDED.reason,
      due_at = EXCLUDED.due_at,
      evidence = EXCLUDED.evidence,
      source_event_id = EXCLUDED.source_event_id,
      projection_version = EXCLUDED.projection_version,
      updated_at = EXCLUDED.updated_at
    WHERE command_actions.projection_version < EXCLUDED.projection_version
  `);
}

async function applyActionTransition(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const completionResult = optionalObject(payload, "completionResult");
  const currentResult = await tx.execute(sql`
    SELECT status, projection_version
    FROM command_actions
    WHERE id = ${requiredString(payload, "actionId")}
      AND tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
    FOR UPDATE
  `);
  const current = currentResult.rows[0] as
    | { status?: unknown; projection_version?: unknown }
    | undefined;
  if (!current) {
    throw new Error("projection_action_transition_target_missing");
  }
  if (Number(current.projection_version) + 1 !== event.streamSequence) {
    throw new Error("projection_action_transition_sequence_invalid");
  }
  assertActionTransition(
    actionStatus(current.status),
    actionStatus(payload.status),
  );
  const result = await tx.execute(sql`
    UPDATE command_actions
    SET
      status = ${requiredString(payload, "status")},
      evidence = ${JSON.stringify(stringArray(payload, "evidence"))}::jsonb,
      completion_result = COALESCE(
        ${completionResult ? JSON.stringify(completionResult) : null}::jsonb,
        command_actions.completion_result
      ),
      source_event_id = ${event.eventId},
      projection_version = ${event.streamSequence},
      updated_at = ${event.recordedAt}
    WHERE id = ${requiredString(payload, "actionId")}
      AND tenant_id = ${event.tenantId}
      AND data_environment = ${event.dataEnvironment}
      AND projection_version = ${event.streamSequence - 1}
  `);
  if (result.rowCount !== 1) {
    throw new Error("projection_action_transition_target_missing_or_stale");
  }
}

async function applySavedViewCreated(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const query = requiredObject(payload, "query");
  await tx.execute(sql`
    INSERT INTO saved_views (
      id, tenant_id, data_environment, owner_id, name, description,
      query_version, registry_version, normalized_query, query_fingerprint,
      presentation, shared_with_team, active, synthetic, created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "savedViewId")},
      ${event.tenantId},
      ${event.dataEnvironment},
      ${event.actorId},
      ${requiredString(payload, "name")},
      ${optionalString(payload, "description")},
      ${requiredString(query, "queryVersion")},
      ${requiredString(query, "registryVersion")},
      ${JSON.stringify(query)}::jsonb,
      ${requiredString(payload, "queryFingerprint")},
      ${JSON.stringify(requiredObject(payload, "presentation"))}::jsonb,
      ${payload.sharedWithTeam === true},
      true,
      true,
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      name = EXCLUDED.name,
      description = EXCLUDED.description,
      normalized_query = EXCLUDED.normalized_query,
      query_fingerprint = EXCLUDED.query_fingerprint,
      presentation = EXCLUDED.presentation,
      shared_with_team = EXCLUDED.shared_with_team,
      active = true,
      updated_at = EXCLUDED.updated_at
    WHERE saved_views.owner_id = EXCLUDED.owner_id
  `);
}

async function applySubscriptionCreated(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  const payload = event.payload;
  const query = requiredObject(payload, "query");
  const quietHours = optionalObject(payload, "quietHours");
  await tx.execute(sql`
    INSERT INTO subscriptions (
      id, tenant_id, data_environment, owner_id, saved_view_id,
      normalized_query, query_fingerprint, cadence, minimum_confidence,
      minimum_independent_sources, quiet_hours, escalation, status,
      synthetic, created_at, updated_at
    )
    VALUES (
      ${requiredString(payload, "subscriptionId")},
      ${event.tenantId},
      ${event.dataEnvironment},
      ${event.actorId},
      ${optionalString(payload, "savedViewId")},
      ${JSON.stringify(query)}::jsonb,
      ${requiredString(payload, "queryFingerprint")},
      ${requiredString(payload, "cadence")},
      ${optionalNumber(payload, "minimumConfidence")},
      ${optionalNumber(payload, "minimumIndependentSources") ?? 1},
      ${quietHours ? JSON.stringify(quietHours) : null}::jsonb,
      ${JSON.stringify(stringArray(payload, "escalation"))}::jsonb,
      'active',
      true,
      ${event.recordedAt},
      ${event.recordedAt}
    )
    ON CONFLICT (tenant_id, data_environment, id) DO UPDATE SET
      saved_view_id = EXCLUDED.saved_view_id,
      normalized_query = EXCLUDED.normalized_query,
      query_fingerprint = EXCLUDED.query_fingerprint,
      cadence = EXCLUDED.cadence,
      minimum_confidence = EXCLUDED.minimum_confidence,
      minimum_independent_sources = EXCLUDED.minimum_independent_sources,
      quiet_hours = EXCLUDED.quiet_hours,
      escalation = EXCLUDED.escalation,
      status = 'active',
      updated_at = EXCLUDED.updated_at
    WHERE subscriptions.owner_id = EXCLUDED.owner_id
  `);
}

async function applyProjectionEvent(
  tx: ProjectorTransaction,
  event: CanonicalProjectionEvent,
): Promise<void> {
  if (!event.eventType.startsWith("atlas.command.")) return;
  assertSyntheticPayload(event);
  switch (event.eventType) {
    case "atlas.command.facility.registered.v1":
      assertCreateEvent(event, "facility", "facilityId");
      return applyFacility(tx, event);
    case "atlas.command.patient.registered.v1":
      assertCreateEvent(event, "patient", "patientId");
      return applyPatient(tx, event);
    case "atlas.command.encounter.recorded.v1":
      assertCreateEvent(event, "encounter", "encounterId");
      return applyEncounter(tx, event);
    case "atlas.command.observation.recorded.v1":
      assertCreateEvent(event, "observation", "observationId");
      return applyObservation(tx, event);
    case "atlas.command.diagnosis.asserted.v1":
      assertCreateEvent(event, "diagnosis-assertion", "assertionId");
      return applyDiagnosisAssertion(tx, event);
    case "atlas.command.case.history_revised.v1":
      return applyCaseHistoryRevision(tx,event);
    case "atlas.command.case.opened.v1":
      assertCreateEvent(event, "case", "caseId");
      return applyCanonicalCase(tx, event);
    case "atlas.command.signal.detected.v1":
      assertCreateEvent(event, "signal", "signalId");
      if (event.payload.lifecycleState !== "detected") {
        throw new Error("projection_signal_initial_state_invalid");
      }
      return applySignal(tx, event);
    case "atlas.command.signal.transitioned.v1":
      assertStream(event, "signal", "signalId");
      return applySignalTransition(tx, event);
    case "atlas.command.investigation.opened.v1":
      assertCreateEvent(event, "investigation", "investigationId");
      if (event.payload.state !== "open") {
        throw new Error("projection_investigation_initial_state_invalid");
      }
      return applyInvestigationOpened(tx, event);
    case "atlas.command.investigation.transitioned.v1":
      assertStream(event, "investigation", "investigationId");
      return applyInvestigationTransition(tx, event);
    case "atlas.command.investigation.hypothesis.proposed.v1":
      assertCreateEvent(event, "hypothesis", "hypothesisId");
      return applyInvestigationHypothesis(tx, event);
    case "atlas.command.investigation.contribution.added.v1":
      assertCreateEvent(event, "contribution", "contributionId");
      return applyInvestigationContribution(tx, event);
    case "atlas.command.investigation.huddle.revealed.v1":
      assertCreateEvent(event, "huddle-reveal", "revealGroupId");
      return applyHuddleReveal(tx, event);
    case "atlas.command.investigation.decision.recorded.v1":
      assertCreateEvent(event, "decision", "decisionId");
      return applyInvestigationDecision(tx, event);
    case "atlas.command.investigation.outcome.confirmed.v1":
      assertCreateEvent(event, "outcome", "outcomeId");
      return applyInvestigationOutcome(tx, event);
    case "atlas.command.cold_case_reanalysis.triggered.v1":
      assertCreateEvent(event, "reanalysis", "reanalysisId");
      return applyColdCaseReanalysis(tx, event);
    case "atlas.command.action.assigned.v1":
      assertCreateEvent(event, "action", "actionId");
      return applyActionAssigned(tx, event);
    case "atlas.command.action.transitioned.v1":
      assertStream(event, "action", "actionId");
      return applyActionTransition(tx, event);
    case "atlas.command.saved_view.created.v1":
      assertCreateEvent(event, "saved-view", "savedViewId");
      return applySavedViewCreated(tx, event);
    case "atlas.command.subscription.created.v1":
      assertCreateEvent(event, "subscription", "subscriptionId");
      return applySubscriptionCreated(tx, event);
    default:
      throw new Error(`unsupported_command_event_type:${event.eventType}`);
  }
}

export async function projectCommandEventsOnce(): Promise<number> {
  const scope = getDeploymentScope();
  return db.transaction(async tx => {
    await tx.execute(sql`
      SELECT pg_advisory_xact_lock(hashtextextended(${COMMAND_PROJECTOR_NAME}, 0))
    `);
    const checkpoint = await tx
      .select({
        lastEventPosition: eventProjectorCheckpointsTable.lastEventPosition,
      })
      .from(eventProjectorCheckpointsTable)
      .where(
        and(
          eq(eventProjectorCheckpointsTable.tenantId, scope.tenantId),
          eq(eventProjectorCheckpointsTable.dataEnvironment, scope.dataEnvironment),
          eq(eventProjectorCheckpointsTable.projectorName, COMMAND_PROJECTOR_NAME),
        ),
      )
      .limit(1);
    const cursorFilter = checkpoint[0]?.lastEventPosition
      ? gt(domainEventsTable.eventPosition, checkpoint[0].lastEventPosition)
      : undefined;
    const rows = await tx
      .select()
      .from(domainEventsTable)
      .where(
        and(
          eq(domainEventsTable.tenantId, scope.tenantId),
          eq(domainEventsTable.dataEnvironment, scope.dataEnvironment),
          cursorFilter,
        ),
      )
      .orderBy(asc(domainEventsTable.eventPosition))
      .limit(PROJECTOR_BATCH_SIZE);
    for (const row of rows) {
      await applyProjectionEvent(tx, {
        eventId: row.eventId,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        dataEnvironment: row.dataEnvironment,
        streamId: row.streamId,
        streamSequence: row.streamSequence,
        eventType: row.eventType,
        actorId: row.actorId,
        occurredAt: row.occurredAt,
        recordedAt: row.recordedAt,
        provenance: row.provenance,
        verification: row.verification,
        confidence: row.confidence ?? null,
        payload: row.payload,
      });
    }
    const last = rows.at(-1);
    if (last) {
      await tx
        .insert(eventProjectorCheckpointsTable)
        .values({
          tenantId: scope.tenantId,
          dataEnvironment: scope.dataEnvironment,
          projectorName: COMMAND_PROJECTOR_NAME,
          lastEventPosition: last.eventPosition,
          lastEventId: last.eventId,
          lastRecordedAt: last.recordedAt,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            eventProjectorCheckpointsTable.tenantId,
            eventProjectorCheckpointsTable.dataEnvironment,
            eventProjectorCheckpointsTable.projectorName,
          ],
          set: {
            lastEventPosition: last.eventPosition,
            lastEventId: last.eventId,
            lastRecordedAt: last.recordedAt,
            updatedAt: new Date(),
          },
        });
      await tx.execute(sql`
        UPDATE projection_generations
        SET
          status = 'stale',
          updated_at = NOW()
        WHERE tenant_id = ${scope.tenantId}
          AND data_environment = ${scope.dataEnvironment}
          AND projector_name = ${COMMAND_PROJECTOR_NAME}
          AND status = 'active'
          AND source_last_event_position < ${last.eventPosition}
      `);
      await tx.execute(sql`
        UPDATE projection_aliases AS alias
        SET
          active_generation_id = NULL,
          updated_at = NOW()
        FROM projection_generations AS generation
        WHERE alias.tenant_id = ${scope.tenantId}
          AND alias.data_environment = ${scope.dataEnvironment}
          AND alias.projector_name = ${COMMAND_PROJECTOR_NAME}
          AND generation.tenant_id = alias.tenant_id
          AND generation.data_environment = alias.data_environment
          AND generation.id = alias.active_generation_id
          AND generation.status = 'stale'
      `);
    }
    return rows.length;
  });
}

export function startCommandProjectorWorker(options?: {
  intervalMs?: number;
}): () => void {
  const intervalMs = Math.max(1_000, options?.intervalMs ?? 2_000);
  let active = true;
  let running = false;
  const run = async () => {
    if (!active || running) return;
    running = true;
    try {
      let projected = await projectCommandEventsOnce();
      while (active && projected === PROJECTOR_BATCH_SIZE) {
        projected = await projectCommandEventsOnce();
      }
    } catch (error) {
      console.error("[command-projector] batch failed", {
        error: error instanceof Error ? error.message : "projection_failed",
      });
    } finally {
      running = false;
    }
  };
  const timer = setInterval(run, intervalMs);
  timer.unref?.();
  void run();
  return () => {
    active = false;
    clearInterval(timer);
  };
}
