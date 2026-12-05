import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import ts from "typescript";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq, sql } from "drizzle-orm";
import { domainEventsTable, eventOutboxTable } from "../shared/schema.ts";
import { prepareContributionUsefulness, readContributionUsefulness, CONTRIBUTION_USEFULNESS_EVENT } from "../server/command/contribution-usefulness.ts";
import { prepareClinicianActorLink, readClinicianActorLinks, CLINICIAN_ACTOR_LINK_EVENT } from "../server/command/clinician-actor-links.ts";

const url = new URL(process.env.DATABASE_URL ?? "postgres://missing.invalid");
assert.equal(process.env.ATLAS_CLINICIAN_LINK_TEST_DATABASE, "true");
assert.equal(url.hostname,"127.0.0.1"); assert.equal(url.pathname,"/atlas_wave2");
const client = new pg.Client({ connectionString: url.href });
const schema = "clinician_link_fixture_" + crypto.randomUUID().replaceAll("-","");
const previousFlag = process.env.ATLAS_CANONICAL_WRITE;
process.env.ATLAS_CANONICAL_WRITE = "true";
await client.connect();
function functions(path, names) {
  const file = ts.createSourceFile(path, readFileSync(path,"utf8"), ts.ScriptTarget.Latest,true);
  return names.map(name => {
    const fn = file.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === name);
    assert.ok(fn, name); return fn.getText(file).replace(/^export /,"");
  }).join("\n");
}
function bind(code, services, result) {
  const js = ts.transpileModule(code + "\nreturn " + result, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return new Function(...Object.keys(services), js)(...Object.values(services));
}
try {
  await client.query("CREATE SCHEMA " + schema);
  await client.query("SET search_path TO " + schema);
  // Run authoritative event-table DDL in a private schema. The Wave 2 job's
  // public tables are deliberately incomplete; never rely on them as templates.
  const migrations = [
    "migrations/0001_atlas_command_foundation.sql",
    "migrations/0002_atlas_command_governance.sql",
    "migrations/0003_atlas_command_clinical_core.sql",
  ].map(path => readFileSync(path, "utf8"));
  function tableDdl(source, table) {
    const match = source.match(new RegExp("CREATE TABLE IF NOT EXISTS " + table + " \\([\\s\\S]*?\\n\\);"));
    assert.ok(match, table + " migration DDL"); return match[0];
  }
  await client.query(tableDdl(migrations[0], "event_stream_heads"));
  await client.query(tableDdl(migrations[0], "domain_events"));
  for (const source of migrations.slice(1)) {
    const alter = source.match(/ALTER TABLE domain_events[\s\S]*?;/);
    assert.ok(alter); await client.query(alter[0]);
  }
  await client.query(tableDdl(migrations[1], "event_outbox"));
  for (const source of migrations) {
    for (const match of source.matchAll(/CREATE (?:UNIQUE )?INDEX IF NOT EXISTS \w+\s+ON (?:domain_events|event_outbox)\([\s\S]*?\);/g)) {
      await client.query(match[0]);
    }
  }
  await client.query(`
    CREATE TABLE clinicians (id text, tenant_id text, data_environment text, display_name text,
      synthetic boolean, identity_verification text, credential_verification text);
    CREATE TABLE investigation_contributions (id text, tenant_id text, organization_id text DEFAULT 'fixture-org', data_environment text,
      investigation_id text, author_id text, source_event_id text, synthetic boolean,
      independent_initial_opinion boolean DEFAULT false, reveal_group_id text, revealed_at timestamptz);
    CREATE TABLE investigation_outcomes (id text, tenant_id text, data_environment text,
      investigation_id text, source_event_id text, certainty text, synthetic boolean);
    INSERT INTO clinicians VALUES ('SYN-CLINICIAN','fixture','synthetic_validation','Synthetic clinician',true,'synthetic_verified','synthetic_verified');
  `);
  const database = drizzle(client);
  const append = bind(functions("server/security/audit.ts",
    ["stableValue","stableStringify","integrityHash","appendDomainEventInTransaction"]), {
    crypto, sql, and, eq, domainEventsTable, eventOutboxTable,
    integrityKey: () => "synthetic-actor-link-fixture-integrity-key",
  }, "appendDomainEventInTransaction");
  const appendEvent = (context, input) => database.transaction(tx => append(tx, context, input));
  const commandFns = bind(functions("server/command/commands.ts",
    ["commandWriteStatus","assertCommandWriteEnabled","syntheticProvenance","domainEventInput","appendSyntheticCommand"]), {
    NON_PRODUCTION_ENVIRONMENTS: new Set(["demo","synthetic_validation","development"]),
    appendDomainEvent: appendEvent,
  }, "({assertCommandWriteEnabled,appendSyntheticCommand})");
  const write = bind(functions("server/command/workflow.ts", ["recordSyntheticClinicianActorLink"]), {
    ...commandFns, prepareClinicianActorLink, db: database,
  }, "recordSyntheticClinicianActorLink");
  const context = { dataEnvironment: "synthetic_validation", correlationId: "SYN-CORRELATION", principal: {
    actorId: "synthetic-admin", actorType: "synthetic", synthetic: true, tenantId: "fixture",
    organizationId: "fixture-org", roles: ["administrator"], purposeOfUse: "healthcare_operations",
    facilityIds: [], regionIds: [], patientIds: [], investigationIds: [],
  }};
  const origin = await appendEvent({ ...context, principal: { ...context.principal, actorId: "synthetic-author" } }, {
    streamId: "contribution:SYN-C", eventType: "atlas.command.investigation.contribution.added.v1",
    sourceSystem: "atlas.synthetic.command", expectedStreamSequence: 0, idempotencyKey: "fixture-source",
    provenance: { sourceId: "synthetic-fixture", permittedUses: ["synthetic_validation"] },
    payload: { contributionId: "SYN-C", investigationId: "SYN-INV", authorId: "synthetic-author", synthetic: true, independentInitialOpinion: false },
  });
  await client.query("INSERT INTO investigation_contributions (id,tenant_id,data_environment,investigation_id,author_id,source_event_id,synthetic) VALUES ('SYN-C','fixture','synthetic_validation','SYN-INV','synthetic-author',$1,true)",[origin.eventId]);
  const input = { actorId: "synthetic-author", contributionId: "SYN-C", clinicianId: "SYN-CLINICIAN",
    state: "linked", reason: "Reviewed synthetic account evidence", expectedSequence: 0, idempotencyKey: "fixture-link" };
  process.env.ATLAS_CANONICAL_WRITE = "false";
  await assert.rejects(write(context,input), /not_enabled/);
  process.env.ATLAS_CANONICAL_WRITE = "true";
  const first = await write(context,input);
  assert.equal(first.streamSequence,1); assert.equal(first.replayed,false);
  const replay = await write(context,input);
  assert.equal(replay.eventId,first.eventId); assert.equal(replay.replayed,true);
  await assert.rejects(write(context,{ ...input, reason: "Changed request using same idempotency key" }), /idempotency_conflict/);
  await assert.rejects(write(context,{ ...input, idempotencyKey: "fixture-stale" }), /sequence_conflict/);
  let overview = await readClinicianActorLinks(database,context);
  assert.equal(overview.links.length,1); assert.equal(overview.links[0].sequence,1);
  assert.equal(overview.links[0].contributionEventId,origin.eventId);
  assert.equal(overview.realIdentityVerified,false); assert.equal(overview.clinicalRoutingAllowed,false);
  for (const ctx of [{ ...context,dataEnvironment:"demo" },
    { ...context, principal:{ ...context.principal,tenantId:"other" } }]) {
    assert.equal((await readClinicianActorLinks(database,ctx)).links.length,0);
    await assert.rejects(write(ctx,input), /source_not_ready/);
  }
  await client.query("UPDATE clinicians SET synthetic=false");
  await assert.rejects(write(context,{ ...input,expectedSequence:1,idempotencyKey:"fixture-non-synthetic" }), /target_not_ready/);
  await client.query("UPDATE clinicians SET synthetic=true");
  const writeUsefulness = bind(functions("server/command/workflow.ts", ["recordSyntheticContributionUsefulness"]), {
    ...commandFns, prepareContributionUsefulness, db: database,
  }, "recordSyntheticContributionUsefulness");
  const confirmedAt = new Date().toISOString();
  const outcome = await appendEvent(context, {
    streamId:"outcome:SYN-OUTCOME", eventType:"atlas.command.investigation.outcome.confirmed.v1",
    sourceSystem:"atlas.synthetic.command",expectedStreamSequence:0,idempotencyKey:"fixture-useful-outcome",
    provenance:{sourceId:"synthetic-fixture",permittedUses:["synthetic_validation"]},
    payload:{outcomeId:"SYN-OUTCOME",investigationId:"SYN-INV",certainty:"clinician_confirmed",synthetic:true,
      confirmedBy:context.principal.actorId,confirmedAt,decisiveContributionReview:{policy:"outcome_attribution_v1",
        reviewerActorId:context.principal.actorId,reviewedAt:confirmedAt,
        contributions:[{contributionId:"SYN-C",authorId:"synthetic-author",sourceEventId:origin.eventId}]}},
  });
  await client.query("INSERT INTO investigation_outcomes VALUES ('SYN-OUTCOME','fixture','synthetic_validation','SYN-INV',$1,'clinician_confirmed',true)",[outcome.eventId]);
  const usefulInput = {investigationId:"SYN-INV",outcomeId:"SYN-OUTCOME",contributionId:"SYN-C",verdict:"useful",
    reason:"Independent reviewed contribution usefulness",expectedSequence:0,idempotencyKey:"fixture-useful-1"};
  const usefulness = await writeUsefulness(context,usefulInput);
  assert.equal(usefulness.streamSequence,1);assert.equal(usefulness.creditAwarded,false);
  assert.equal((await writeUsefulness(context,usefulInput)).replayed,true);
  await assert.rejects(writeUsefulness(context,{...usefulInput,reason:"Changed reason with reused idempotency key"}),/idempotency_conflict/);
  await assert.rejects(writeUsefulness(context,{...usefulInput,idempotencyKey:"fixture-useful-stale"}),/sequence_conflict/);
  await assert.rejects(writeUsefulness({...context,principal:{...context.principal,actorId:"synthetic-author"}},
    {...usefulInput,idempotencyKey:"fixture-self-review"}),/self_review_access_denied/);
  let usefulnessView = await readContributionUsefulness(database,context,"SYN-INV");
  assert.equal(usefulnessView.reviews[0].syntheticPrerequisitesMet,true);assert.equal(usefulnessView.creditAwarded,false);
  assert.equal(usefulnessView.clinicalUseAuthorized,false);
  assert.equal(usefulnessView.syntheticExpertise.clinicians[0].score,6);
  assert.deepEqual(usefulnessView.syntheticExpertise.clinicians[0].cases[0].reviewEventIds,[usefulness.eventId]);
  assert.deepEqual(usefulnessView.syntheticExpertise.clinicians[0].cases[0].clinicianLinkEventIds,[first.eventId]);
  assert.equal((await readContributionUsefulness(database,context,"SYN-INV")).syntheticExpertise.clinicians[0].score,6);
  for (const ctx of [{...context,dataEnvironment:"demo"},{...context,principal:{...context.principal,tenantId:"other"}}]) {
    assert.equal((await readContributionUsefulness(database,ctx,"SYN-INV")).reviews.length,0);
    assert.deepEqual((await readContributionUsefulness(database,ctx,"SYN-INV")).syntheticExpertise.clinicians,[]);
    await assert.rejects(writeUsefulness(ctx,usefulInput),/source_not_ready/);
  }
  await client.query("UPDATE investigation_outcomes SET source_event_id='SYN-MISSING'");
  usefulnessView = await readContributionUsefulness(database,context,"SYN-INV");
  assert.equal(usefulnessView.reviews[0].syntheticPrerequisitesMet,false);
  assert.ok(usefulnessView.reviews[0].blockers.includes("source_unavailable_or_changed"));
  assert.equal(usefulnessView.syntheticExpertise.clinicians[0].score,null);
  await client.query("UPDATE investigation_outcomes SET source_event_id=$1",[outcome.eventId]);
  let outcomeSequence = 1;
  for (const certainty of ["clinician_confirmed","possible","probable","inconclusive","false_signal"]) {
    const revisedAt = new Date().toISOString();
    const revised = await appendEvent(context, {
      streamId:"outcome:SYN-OUTCOME",
      eventType:"atlas.command.investigation.outcome.confirmed.v1",sourceSystem:"atlas.synthetic.command",
      expectedStreamSequence:outcomeSequence++,idempotencyKey:"fixture-outcome-revision-"+certainty,
      provenance:{sourceId:"synthetic-fixture",permittedUses:["synthetic_validation"]},
      payload:{outcomeId:"SYN-OUTCOME",investigationId:"SYN-INV",certainty,synthetic:true,
        confirmedBy:context.principal.actorId,confirmedAt:revisedAt,
        decisiveContributionReview:{policy:"outcome_attribution_v1",reviewerActorId:context.principal.actorId,
          reviewedAt:revisedAt,contributions:[{contributionId:"SYN-C",authorId:"synthetic-author",sourceEventId:origin.eventId}]}},
    });
    // This pointer change models a corrected projection; immutable prior events stay intact.
    await client.query("UPDATE investigation_outcomes SET certainty=$1,source_event_id=$2",[certainty,revised.eventId]);
    usefulnessView = await readContributionUsefulness(database,context,"SYN-INV");
    assert.ok(usefulnessView.reviews[0].blockers.includes("source_unavailable_or_changed"));
    assert.equal(usefulnessView.syntheticExpertise.clinicians[0].score,null);
    if (certainty!=="clinician_confirmed") assert.ok(usefulnessView.reviews[0].blockers.includes("outcome_not_confirmed"));
  }
  await client.query("UPDATE investigation_outcomes SET certainty='clinician_confirmed',source_event_id=$1",[outcome.eventId]);
  await client.query("UPDATE domain_events SET stream_id='wrong:SYN-OUTCOME' WHERE event_id=$1",[outcome.eventId]);
  await assert.rejects(writeUsefulness(context,{...usefulInput,expectedSequence:1,idempotencyKey:"fixture-wrong-stream"}),/source_not_ready/);
  await client.query("UPDATE domain_events SET stream_id='outcome:SYN-OUTCOME' WHERE event_id=$1",[outcome.eventId]);
  const corrected = await writeUsefulness(context,{...usefulInput,verdict:"not_useful",expectedSequence:1,idempotencyKey:"fixture-useful-correct"});
  assert.equal(corrected.streamSequence,2);
  usefulnessView = await readContributionUsefulness(database,context,"SYN-INV");
  assert.equal(usefulnessView.reviews[0].verdict,"not_useful");assert.equal(usefulnessView.reviews[0].syntheticPrerequisitesMet,false);
  assert.equal(usefulnessView.syntheticExpertise.clinicians[0].score,null);
  const restored = await writeUsefulness(context,{...usefulInput,expectedSequence:2,idempotencyKey:"fixture-useful-restore"});
  assert.equal(restored.streamSequence,3);
  assert.equal((await readContributionUsefulness(database,context,"SYN-INV")).syntheticExpertise.clinicians[0].score,6);
  const withdrawCurrent = {...usefulInput,verdict:"withdrawn",expectedSequence:3,idempotencyKey:"fixture-useful-withdraw-current"};
  assert.equal((await writeUsefulness(context,withdrawCurrent)).streamSequence,4);
  assert.equal((await writeUsefulness(context,withdrawCurrent)).replayed,true);
  assert.equal((await readContributionUsefulness(database,context,"SYN-INV")).syntheticExpertise.clinicians[0].score,null,
    "withdrawal alone removes the score while its source and identity link still exist");
  assert.equal((await writeUsefulness(context,{...usefulInput,expectedSequence:4,idempotencyKey:"fixture-useful-restore-again"})).streamSequence,5);
  assert.equal((await readContributionUsefulness(database,context,"SYN-INV")).syntheticExpertise.clinicians[0].score,6);
  const revoke = { ...input, clinicianId:null, state:"revoked",expectedSequence:1,idempotencyKey:"fixture-revoke" };
  const second = await write(context,revoke);
  assert.equal(second.streamSequence,2);
  assert.equal((await write(context,revoke)).replayed,true);
  overview = await readClinicianActorLinks(database,context);
  assert.equal(overview.links[0].state,"revoked"); assert.equal(overview.links[0].clinicianId,null);
  usefulnessView = await readContributionUsefulness(database,context,"SYN-INV");
  assert.ok(usefulnessView.reviews[0].blockers.includes("clinician_link_unavailable"));
  assert.deepEqual(usefulnessView.syntheticExpertise.clinicians,[],"revocation removes previously positive synthetic points");
  await client.query("DELETE FROM investigation_contributions");
  const withdrawnInput = {...usefulInput,verdict:"withdrawn",expectedSequence:5,idempotencyKey:"fixture-useful-withdraw"};
  const withdrawn = await writeUsefulness(context,withdrawnInput);
  assert.equal(withdrawn.streamSequence,6);assert.equal((await writeUsefulness(context,withdrawnInput)).replayed,true);
  usefulnessView = await readContributionUsefulness(database,context,"SYN-INV");
  assert.equal(usefulnessView.reviews[0].verdict,"withdrawn");assert.equal(usefulnessView.reviews[0].syntheticPrerequisitesMet,false);
  const reviewCount = await client.query("SELECT count(*)::int AS n FROM domain_events WHERE event_type=$1",[CONTRIBUTION_USEFULNESS_EVENT]);
  assert.equal(reviewCount.rows[0].n,6,"correction/restoration/withdrawal append once; replay/conflict does not duplicate");
  const reviewOutbox = await client.query("SELECT count(*)::int AS n FROM event_outbox AS box JOIN domain_events AS event ON box.event_id=event.event_id WHERE event.event_type=$1",[CONTRIBUTION_USEFULNESS_EVENT]);
  assert.equal(reviewOutbox.rows[0].n,6);
  console.log("Contribution usefulness PostgreSQL passed actual writer/outbox replay/conflicts, source-derived 6-point synthetic expertise, correction/restoration, revocation and withdrawal after source removal; no real credit awarded.");
  const last = overview.links[0];
  await appendEvent(context, {
    streamId: second.streamId, eventType: CLINICIAN_ACTOR_LINK_EVENT, sourceSystem:"atlas.synthetic.command",
    expectedStreamSequence:2,idempotencyKey:"fixture-malformed",
    provenance:{sourceId:"synthetic-fixture",permittedUses:["synthetic_validation"]},
    payload:{...last,eventId:undefined,sequence:undefined,recordedAt:undefined,policy:"invalid-policy"},
  });
  overview = await readClinicianActorLinks(database,context);
  assert.equal(overview.links.length,0); assert.equal(overview.unavailableCount,1,
    "malformed latest canonical link cannot expose an older mapping");
  assert.equal((await readContributionUsefulness(database,context,"SYN-INV")).syntheticExpertise.status,"unavailable");
  const outbox = await client.query("SELECT count(*)::int AS n FROM event_outbox WHERE topic='atlas.domain_event' AND status='pending' AND event_id IN (SELECT event_id FROM domain_events WHERE event_type=$1 OR event_id=$2)",[CLINICIAN_ACTOR_LINK_EVENT,origin.eventId]);
  assert.equal(outbox.rows[0].n,4,"origin and three link versions each have one durable outbox record");
  const count = await client.query("SELECT count(*)::int AS n FROM domain_events WHERE event_type=$1",[CLINICIAN_ACTOR_LINK_EVENT]);
  assert.equal(count.rows[0].n,3,"replays/conflicts did not append events");
  console.log("Clinician actor links PostgreSQL passed actual event append/outbox, replay/idempotency/conflict, scope, synthetic target, revocation after source removal and malformed-latest isolation (real Drizzle, disposable schema).");
} finally {
  await client.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
  await client.end();
  if (previousFlag === undefined) delete process.env.ATLAS_CANONICAL_WRITE;
  else process.env.ATLAS_CANONICAL_WRITE = previousFlag;
}

