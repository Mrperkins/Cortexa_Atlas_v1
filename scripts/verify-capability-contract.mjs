import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const repositoryRoot = resolve(import.meta.dirname, "..");
const contractPath = resolve(
  repositoryRoot,
  "docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json",
);

function fail(message) {
  console.error(`Atlas capability contract failed: ${message}`);
  process.exitCode = 1;
}

let contract;
try {
  contract = JSON.parse(readFileSync(contractPath, "utf8"));
} catch (error) {
  fail(`cannot read or parse ${contractPath}: ${error.message}`);
  process.exit();
}

if (contract.schemaVersion !== 1) {
  fail(`unsupported schemaVersion ${String(contract.schemaVersion)}`);
}

if (!Array.isArray(contract.sourceFiles) || contract.sourceFiles.length === 0) {
  fail("sourceFiles must be a non-empty array");
}

if (!Array.isArray(contract.capabilities) || contract.capabilities.length === 0) {
  fail("capabilities must be a non-empty array");
}

const sourceText = new Map();
for (const sourceFile of contract.sourceFiles ?? []) {
  if (typeof sourceFile !== "string" || sourceFile.trim() === "") {
    fail("every source file must be a non-empty string");
    continue;
  }

  try {
    sourceText.set(
      sourceFile,
      readFileSync(resolve(repositoryRoot, sourceFile), "utf8"),
    );
  } catch (error) {
    fail(`cannot read source file ${sourceFile}: ${error.message}`);
  }
}

const capabilityIds = new Set();
for (const capability of contract.capabilities ?? []) {
  if (
    typeof capability?.id !== "string" ||
    capability.id.trim() === "" ||
    typeof capability?.description !== "string" ||
    capability.description.trim() === ""
  ) {
    fail("every capability requires a non-empty id and description");
    continue;
  }

  if (capabilityIds.has(capability.id)) {
    fail(`duplicate capability id ${capability.id}`);
  }
  capabilityIds.add(capability.id);

  if (
    !Array.isArray(capability.requiredSourceTokens) ||
    capability.requiredSourceTokens.length === 0
  ) {
    fail(`${capability.id} has no requiredSourceTokens`);
    continue;
  }

  for (const token of capability.requiredSourceTokens) {
    if (typeof token !== "string" || token.trim() === "") {
      fail(`${capability.id} contains an empty required source token`);
      continue;
    }

    const locations = [...sourceText.entries()]
      .filter(([, content]) => content.includes(token))
      .map(([sourceFile]) => sourceFile);

    if (locations.length === 0) {
      fail(`${capability.id} is missing required source token ${JSON.stringify(token)}`);
    }
  }
}

if (!process.exitCode) {
  console.log(
    `Atlas capability contract passed (${capabilityIds.size} capabilities across ${sourceText.size} source files).`,
  );
}
