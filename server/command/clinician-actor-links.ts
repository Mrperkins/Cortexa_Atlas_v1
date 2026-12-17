import { sql, type SQL } from "drizzle-orm";
import { evaluatePolicy, type AtlasRequestContext } from "../../shared/security.ts";
import { workflowFingerprint } from "../../shared/continuous-workflow.ts";
import {
  clinicianActorLinkInputSchema, clinicianActorLinkSchema,
  type ClinicianActorLinkInput, type ClinicianActorLinkOverview,
} from "../../shared/clinician-actor-links.ts";
import type { SyntheticCommandInput } from "./commands.ts";

export const CLINICIAN_ACTOR_LINK_EVENT = "atlas.identity.synthetic_clinician_actor_link.recorded.v1";
type Database = { execute(query: SQL): Promise<{ rows: unknown[] }> };

export function assertSyntheticActorLinkAccess(context: AtlasRequestContext): void {
  if (!["demo","synthetic_validation","development"].includes(context.dataEnvironment) ||
      !context.principal.synthetic || context.principal.actorType !== "synthetic") {
    throw new Error("clinician_actor_link_requires_synthetic");
  }
  if (!evaluatePolicy(context.principal, {
    permission: "administration:manage",
    allowedPurposes: ["healthcare_operations","system_operations"],
    resource: { tenantId: context.principal.tenantId, dataEnvironment: context.dataEnvironment },
  }).allowed) throw new Error("clinician_actor_link_access_denied");
}

export async function prepareClinicianActorLink(
  database: Database, context: AtlasRequestContext, candidate: ClinicianActorLinkInput,
): Promise<SyntheticCommandInput> {
  assertSyntheticActorLinkAccess(context);
  const input = clinicianActorLinkInputSchema.parse(candidate);
  const linkId = "SYN-CLINK-" + workflowFingerprint({ actorId: input.actorId });
  // Revocation must still work after the original contribution is unavailable.
  // Its lineage comes from the prior immutable link, never a new identity claim.
  const source = input.state === "revoked" ? await database.execute(sql`
    SELECT payload->>'contributionEventId' AS "eventId"
    FROM domain_events
    WHERE tenant_id = ${context.principal.tenantId}
      AND data_environment = ${context.dataEnvironment}
      AND stream_id = ${"clinician_actor_link:" + linkId}
      AND event_type = ${CLINICIAN_ACTOR_LINK_EVENT}
      AND source_system = 'atlas.synthetic.command' AND actor_type = 'synthetic'
      AND payload->>'policy' = 'synthetic_actor_link_v1'
      AND payload->>'synthetic' = 'true'
      AND payload->>'actorId' = ${input.actorId}
      AND payload->>'reviewerActorId' = actor_id
      AND payload->>'contributionId' = ${input.contributionId}
    ORDER BY stream_sequence DESC LIMIT 1
  `) : await database.execute(sql`
    SELECT contribution.source_event_id AS "eventId"
    FROM investigation_contributions AS contribution
    JOIN domain_events AS event
      ON event.event_id = contribution.source_event_id
      AND event.tenant_id = contribution.tenant_id
      AND event.data_environment = contribution.data_environment
    WHERE contribution.tenant_id = ${context.principal.tenantId}
      AND contribution.data_environment = ${context.dataEnvironment}
      AND contribution.synthetic = true
      AND contribution.id = ${input.contributionId}
      AND contribution.author_id = ${input.actorId}
      AND event.actor_id = contribution.author_id
      AND event.actor_type = 'synthetic'
      AND event.event_type = 'atlas.command.investigation.contribution.added.v1'
      AND event.source_system = 'atlas.synthetic.command'
      AND event.payload->>'authorId' = contribution.author_id
      AND event.payload->>'contributionId' = contribution.id
      AND event.payload->>'investigationId' = contribution.investigation_id
      AND event.payload->>'synthetic' = 'true'
      AND event.recorded_at <= NOW() AND event.occurred_at <= NOW()
  `);
  const contributionEventId = (source.rows[0] as { eventId?: string } | undefined)?.eventId;
  if (source.rows.length !== 1 || !contributionEventId) throw new Error("clinician_actor_link_source_not_ready");
  if (input.clinicianId !== null) {
    const target = await database.execute(sql`
      SELECT id FROM clinicians
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment}
        AND id = ${input.clinicianId} AND synthetic = true
        AND identity_verification = 'synthetic_verified'
        AND credential_verification = 'synthetic_verified'
    `);
    if (target.rows.length !== 1) throw new Error("clinician_actor_link_target_not_ready");
  }
  return {
    aggregateType: "clinician_actor_link", aggregateId: linkId,
    eventType: CLINICIAN_ACTOR_LINK_EVENT,
    expectedStreamSequence: input.expectedSequence,
    idempotencyKey: input.idempotencyKey,
    payload: {
      policy: "synthetic_actor_link_v1", linkId, actorId: input.actorId,
      clinicianId: input.clinicianId, state: input.state, reason: input.reason,
      contributionId: input.contributionId, contributionEventId,
      reviewerActorId: context.principal.actorId,
    },
  };
}

export async function readClinicianActorLinks(
  database: Database, context: AtlasRequestContext,
): Promise<ClinicianActorLinkOverview> {
  assertSyntheticActorLinkAccess(context);
  const [events, clinicians] = await Promise.all([
    database.execute(sql`
      WITH latest AS (
        SELECT DISTINCT ON (stream_id) stream_id, event_id, stream_sequence, actor_id, recorded_at, payload
        FROM domain_events
        WHERE tenant_id = ${context.principal.tenantId}
          AND data_environment = ${context.dataEnvironment}
          AND event_type = ${CLINICIAN_ACTOR_LINK_EVENT}
          AND source_system = 'atlas.synthetic.command'
          AND actor_type = 'synthetic'
        ORDER BY stream_id, stream_sequence DESC
      )
      SELECT latest.*, clinician.id AS "targetId"
      FROM latest
      LEFT JOIN clinicians AS clinician
        ON clinician.tenant_id = ${context.principal.tenantId}
        AND clinician.data_environment = ${context.dataEnvironment}
        AND clinician.id = latest.payload->>'clinicianId'
        AND clinician.synthetic = true
        AND clinician.identity_verification = 'synthetic_verified'
        AND clinician.credential_verification = 'synthetic_verified'
      ORDER BY latest.stream_id
    `),
    database.execute(sql`
      SELECT id, display_name AS "displayName" FROM clinicians
      WHERE tenant_id = ${context.principal.tenantId}
        AND data_environment = ${context.dataEnvironment} AND synthetic = true
        AND identity_verification = 'synthetic_verified'
        AND credential_verification = 'synthetic_verified'
      ORDER BY id
    `),
  ]);
  const links: ClinicianActorLinkOverview["links"] = [];
  let unavailableCount = 0;
  for (const raw of events.rows as Record<string, unknown>[]) {
    const payload = raw.payload && typeof raw.payload === "object" ? raw.payload as Record<string, unknown> : {};
    const recordedAt = raw.recorded_at instanceof Date ? raw.recorded_at.toISOString() : String(raw.recorded_at);
    if (!Number.isFinite(Date.parse(recordedAt))) { unavailableCount++; continue; }
    const parsed = clinicianActorLinkSchema.safeParse({
      ...payload, eventId: raw.event_id, sequence: Number(raw.stream_sequence),
      recordedAt: new Date(recordedAt).toISOString(),
    });
    if (!parsed.success ||
        raw.stream_id !== "clinician_actor_link:" + parsed.data.linkId ||
        parsed.data.linkId !== "SYN-CLINK-" + workflowFingerprint({ actorId: parsed.data.actorId }) ||
        parsed.data.reviewerActorId !== raw.actor_id ||
        (parsed.data.state === "linked" && raw.targetId !== parsed.data.clinicianId)) {
      unavailableCount++; continue;
    }
    links.push(parsed.data);
  }
  return {
    links, clinicians: clinicians.rows as ClinicianActorLinkOverview["clinicians"], unavailableCount,
    realIdentityVerified: false, credentialsVerified: false, clinicalRoutingAllowed: false,
  };
}

