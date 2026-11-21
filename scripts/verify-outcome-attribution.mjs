import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import React from "react";
import { ZodError } from "zod";
import { renderToStaticMarkup } from "react-dom/server";
import { PgDialect } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { resolveOutcomeContributionReview } from "../server/command/outcome-attribution.ts";
import { workflowFingerprint } from "../shared/continuous-workflow.ts";
import { assertInvestigationTransition } from "../server/command/transitions.ts";
import { OutcomeContributionAttribution, OutcomeContributionSelection } from "../client/src/components/command/outcome-contribution-attribution.tsx";

const context = { principal: { tenantId: "fixture", actorId: "SYN-REVIEWER" }, dataEnvironment: "synthetic_validation" };
const input = { investigationId: "SYN-INV", decisiveContributionIds: ["SYN-C"], confirmedAt: "2026-02-01T00:00:00Z" };
const row = { contributionId: "SYN-C", authorId: "SYN-AUTHOR", sourceEventId: "SYN-EVENT" };
const dialect = new PgDialect();
let queries = [];
const database = { execute: async query => {
  const compiled = dialect.sqlToQuery(query); queries.push(compiled);
  return { rows: compiled.sql.includes("FROM investigation_contributions") ? [row] : [] };
}};
const review = await resolveOutcomeContributionReview(database, context, input);
assert.deepEqual(review.contributions, [row]);
assert.equal(review.reviewerActorId, context.principal.actorId);
assert.deepEqual(await resolveOutcomeContributionReview(database, context, input), review);
const count = queries.length;
assert.deepEqual((await resolveOutcomeContributionReview(database, context, { ...input, decisiveContributionIds: [] })).contributions, []);
assert.equal(queries.length, count, "empty attribution performs no source query");
for (const ids of [["SYN-C","SYN-C"], ["SYN-MISSING"]]) {
  await assert.rejects(resolveOutcomeContributionReview({ execute: async () => ({ rows: [] }) }, context,
    { ...input, decisiveContributionIds: ids }), /outcome_contribution_reference_not_ready/);
}
await assert.rejects(resolveOutcomeContributionReview(database, context, { ...input, confirmedAt: "invalid" }), /not_ready/);

const source = ts.createSourceFile("workflow.ts", readFileSync("server/command/workflow.ts", "utf8"), ts.ScriptTarget.Latest, true);
const fn = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "confirmInvestigationOutcome");
const js = ts.transpileModule("(" + fn.getText(source).replace("export ", "") + ")", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
let appended = [];
let resolver = resolveOutcomeContributionReview;
const services = {
  assertCommandWriteEnabled: () => {}, investigationProjection: async () => ({ state: "active", projection_version: 1 }),
  assertInvestigationTransition, resolveOutcomeContributionReview: (...args) => resolver(...args),
  db: database, coldCaseCandidates: async () => [], workflowFingerprint, sql,
  appendSyntheticCommandsTransaction: async (_context, commands) => {
    appended.push(...commands); return commands.map((_, i) => ({ eventId: "SYN-APPENDED-" + i }));
  }, drainCommandProjector: async () => {}, evaluateSyntheticSignalSubscriptions: async () => 0,
};
const run = new Function(...Object.keys(services), "return " + js)(...Object.values(services));
const request = { ...input, outcomeId: "SYN-OUTCOME", confirmedBy: "SYN-REVIEWER", certainty: "inconclusive",
  diseaseConceptIds: [], phenotypeConceptIds: [], idempotencyKey: "synthetic-outcome", decisiveContributionReview: { forged: true } };
const result = await run(context, request);
assert.deepEqual(result.decisiveContributionReview, review);
assert.deepEqual(appended[0].payload.decisiveContributionReview, review, "caller attribution cannot override server provenance");
appended = [];
resolver = async () => { throw new Error("outcome_contribution_reference_not_ready"); };
await assert.rejects(run(context, request), /not_ready/);
assert.equal(appended.length, 0, "invalid contribution prevents all outcome/signal/reanalysis writes");
await assert.rejects(run(context, { ...request, confirmedBy: "SYN-OTHER" }), /confirmer_must_match/);
assert.equal(appended.length, 0);

const markup = renderToStaticMarkup(React.createElement(OutcomeContributionAttribution, { review }));
assert.match(markup, /SYN-C/); assert.match(markup, /SYN-AUTHOR/); assert.match(markup, /SYN-EVENT/);
assert.match(markup, /does not award reputation/);
assert.match(renderToStaticMarkup(React.createElement(OutcomeContributionAttribution, { review: null })), /attribution unavailable/);
assert.match(renderToStaticMarkup(React.createElement(OutcomeContributionAttribution, { review: { ...review, contributions: [] } })), /No decisive contributions/);
const choices = renderToStaticMarkup(React.createElement(OutcomeContributionSelection, {
  contributions: [{ id: "SYN-C", body: "Visible contribution", hidden: false },
    { id: "SYN-HIDDEN", body: "Private independent opinion", hidden: true }],
  selectedIds: ["SYN-C"], onChange: () => {},
}));
assert.match(choices, /Visible contribution/); assert.match(choices, /checked/);
assert.doesNotMatch(choices, /Private independent opinion|SYN-HIDDEN/);
const page = ts.createSourceFile("investigation-workspace.tsx", readFileSync("client/src/components/command/investigation-workspace.tsx", "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let mutation;
function visit(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(page) === "outcomeMutation") {
    mutation = node.initializer.arguments[0].properties.find(p => p.name?.getText(page) === "mutationFn").initializer;
  }
  ts.forEachChild(node, visit);
}
visit(page); assert.ok(mutation);
const mutationJs = ts.transpileModule("(" + mutation.getText(page) + ")", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const submit = new Function("jsonRequest", "selectedId", "syntheticId", "outcomeText", "outcomeCertainty", "decisiveContributionIds", "workspaceQuery", "return " + mutationJs)(
  async (method, path, body) => ({ method, path, body }), "SYN-INV", prefix => "SYN-" + prefix,
  "Synthetic reviewed explanation", "inconclusive", ["SYN-C","SYN-HIDDEN","SYN-STALE"],
  { data: { contributions: [{ id: "SYN-C", hidden: false }, { id: "SYN-HIDDEN", hidden: true }] } });
const submitted = await submit();
assert.equal(submitted.path, "/api/v1/command/workspaces/investigations/SYN-INV/outcomes");
assert.deepEqual(submitted.body.decisiveContributionIds, ["SYN-C"], "actual UI callback submits only current visible contribution IDs");
const routes = ts.createSourceFile("wave2-routes.ts", readFileSync("server/command/wave2-routes.ts", "utf8"), ts.ScriptTarget.Latest, true);
const errorHandler = routes.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "wave2Error");
const errorJs = ts.transpileModule("(" + errorHandler.getText(routes) + ")", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const handle = new Function("ZodError", "return " + errorJs)(ZodError);
let status, response;
const res = { status: value => { status = value; return res; }, json: value => { response = value; return res; } };
handle(res, new Error("outcome_contribution_reference_not_ready"));
assert.equal(status, 409); assert.equal(response.code, "ATLAS_WAVE2_STATE_CONFLICT");
console.log("Outcome attribution behavior passed: authoritative review payload, rejection before writes, repeat resolution, unknown/empty display and hidden opinion suppression (fake services + SSR; no DB/network).");

