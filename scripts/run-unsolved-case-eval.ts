/** Score the differential on published hard cases, without and with the context clue.
 * Uses the same instructions as the live differential, but no archive or literature
 * lookup, so it measures reasoning and context rather than retrieval.
 *   ANTHROPIC_API_KEY=... node --import tsx scripts/run-unsolved-case-eval.ts --limit 8
 *   add --dry-run to see the plan without calling a model */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { DDX_MAX_TOKENS, DDX_STREAM_SYSTEM } from "../server/ddx-contract.ts";
import { LEGACY_REASONING_MODEL } from "../shared/model-policy.ts";
import { describeExposures, type ExposureCategory } from "../shared/exposure-record.ts";
import { summarize, type EvalAnswer, type EvalCase } from "./eval-scoring.ts";

const option = (name: string) => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? undefined : process.argv[at + 1]; };
const dataset = JSON.parse(readFileSync(new URL("../eval/unsolved-cases.json", import.meta.url), "utf8")) as { version: number; cases: EvalCase[] };
const limit = Number(option("limit") ?? dataset.cases.length);
if (!Number.isInteger(limit) || limit < 1) throw new Error("--limit must be a positive whole number");
const cases = dataset.cases.slice(0, limit);
const jobs = cases.flatMap(entry => [{ entry, arm: "early" as const }, ...(entry.contextClue ? [{ entry, arm: "with_context" as const }] : [])]);
const model = option("model") ?? LEGACY_REASONING_MODEL;
console.log(`${cases.length} cases, ${jobs.length} model calls, model ${model}`);
if (process.argv.includes("--dry-run")) process.exit(0);

const apiKey = process.env.ANTHROPIC_API_KEY ?? process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;
if (!apiKey) throw new Error("Set ANTHROPIC_API_KEY. Do not paste it into a file or a chat.");
const client = new Anthropic({ apiKey, baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL });
const answers: EvalAnswer[] = [];
async function work() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { entry, arm } = job;
    const context = arm === "with_context"
      ? describeExposures({ version: "exposure_record_v1", items: [{ category: entry.contextType as ExposureCategory, state: "present", detail: entry.contextClue!.slice(0, 300) }] }) : "";
    try {
      const reply = await client.messages.create({ model, max_tokens: DDX_MAX_TOKENS, system: DDX_STREAM_SYSTEM, messages: [{ role: "user", content: `Clinical presentation: ${entry.early}${context}` }] });
      const text = reply.content.map(block => block.type === "text" ? block.text : "").join("").replace(/```json|```/g, "").trim();
      const result = JSON.parse(text);
      answers.push({ id: entry.id, arm, diagnoses: result.differential.slice(0, 5).map((item: any) => String(item.diagnosis)), askedAbout: (result.historyQuestions ?? []).map((item: any) => String(item.category)) });
    } catch { answers.push({ id: entry.id, arm, diagnoses: [], askedAbout: [], error: true }); }
    process.stdout.write(".");
  }
}
await Promise.all([work(), work(), work()]);
const summary = summarize(cases, answers);
mkdirSync("eval/results", { recursive: true });
const file = `eval/results/${new Date().toISOString().slice(0, 16).replace(":", "")}-${model}.json`;
writeFileSync(file, JSON.stringify({ datasetVersion: dataset.version, model, runAt: new Date().toISOString(), summary, answers }, null, 1));
console.log(`\n${JSON.stringify(summary, null, 2)}\nSaved ${file}`);
