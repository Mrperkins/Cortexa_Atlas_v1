import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildArchivePatternSignal,
  buildMetadataOnlyLiteratureRecord,
  getRuntimeInfo,
  hasSufficientClinicalContent,
  isDemoDataEnabled,
  resolveDataEnvironment,
} from "./truth.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

assert.equal(resolveDataEnvironment("production", "development"), "production");
assert.equal(resolveDataEnvironment("invalid", "production"), "production");
assert.equal(resolveDataEnvironment(undefined, "development"), "development");
assert.equal(isDemoDataEnabled("production", "true"), false);
assert.equal(isDemoDataEnabled("development", "true"), false);
assert.equal(isDemoDataEnabled("demo", "true"), true);

const demoRuntime = getRuntimeInfo("demo", "production", "true");
assert.equal(demoRuntime.demoDataEnabled, true);
assert.equal(demoRuntime.bannerRequired, true);
assert.match(demoRuntime.bannerLabel ?? "", /SYNTHETIC DEMO DATA/);

const signal = buildArchivePatternSignal({
  id: "SIG-001",
  tag: "NEUROLOGICAL",
  observedCount: 17,
  unresolvedRecordCount: 4,
  countries: ["United States", "Canada"],
  dataEnvironment: "development",
});
assert.equal(signal.cases, null);
assert.equal(signal.deaths, null);
assert.equal(signal.date, null);
assert.equal(signal.lat, null);
assert.equal(signal.lng, null);
assert.equal(signal.severity, "unknown");
assert.equal(signal.isEpidemiologicalEvent, false);
assert.match(signal.summary, /not a verified incidence change or infectious outbreak/);
assert.ok(signal.limitations.length >= 3);

const metadata = buildMetadataOnlyLiteratureRecord(
  { title: "A title without an abstract", source: "PubMed", pmid: "123" },
  "staging",
);
assert.equal(metadata.recordType, "metadata_only");
assert.equal(metadata.clinicalMatchingEligible, false);
assert.equal(metadata.modelEvaluationEligible, false);
assert.equal(metadata.dataEnvironment, "staging");

assert.equal(hasSufficientClinicalContent("short title only"), false);
assert.equal(
  hasSufficientClinicalContent(
    "A 42 year old patient presented with progressive weakness and fever over three weeks. " +
      "Examination showed proximal weakness and laboratory testing demonstrated elevated creatine kinase. " +
      "Magnetic resonance imaging and biopsy findings were reported with treatment response and follow-up.",
  ),
  true,
);

const storageSource = fs.readFileSync(path.join(root, "server/storage.ts"), "utf8");
const routeSource = fs.readFileSync(path.join(root, "server/routes.ts"), "utf8");
const serverEntrySource = fs.readFileSync(path.join(root, "server/index.ts"), "utf8");
const outbreakPageSource = fs.readFileSync(path.join(root, "client/src/pages/outbreaks.tsx"), "utf8");
const dashboardSource = fs.readFileSync(path.join(root, "client/src/pages/dashboard.tsx"), "utf8");
const sourcerPageSource = fs.readFileSync(path.join(root, "client/src/pages/case-sourcer.tsx"), "utf8");

for (const forbidden of [
  "Math.floor(caseCount * 0.02)",
  "Math.floor(unresolvedCount * 0.15)",
  "abstract not available -- infer from title",
  "FEEDS CONNECTED -- NO REGISTRATION REQUIRED",
  "These feeds pull now",
  "will infer from title",
  "real-time outbreak surveillance",
]) {
  assert.equal(
    `${storageSource}\n${routeSource}\n${serverEntrySource}\n${outbreakPageSource}\n${dashboardSource}\n${sourcerPageSource}`.toLowerCase().includes(forbidden.toLowerCase()),
    false,
    `forbidden unsupported claim remains: ${forbidden}`,
  );
}

assert.match(routeSource, /hasSufficientClinicalContent/);
assert.match(routeSource, /clinicalMatchingEligible/);
assert.match(serverEntrySource, /hasSufficientClinicalContent\(article\?\.abstract\)/);
assert.match(routeSource, /app\.get\("\/api\/signals"/);
assert.match(outbreakPageSource, /runtimeInfo\?\.demoDataEnabled/);
assert.match(dashboardSource, /runtimeInfo\?\.demoDataEnabled/);

console.log("truth-safety proof passed");
