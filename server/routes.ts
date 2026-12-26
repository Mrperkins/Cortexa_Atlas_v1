import { composeLegacyArchivePermission, requireLegacyArchiveAccess, requireLegacyDerivedAccess, assertLegacyDerivedAccess } from "./security/legacy-archive.ts";
import { assertLegacyModelInvocation } from "./inference/policy.ts";
import { LEGACY_REASONING_MODEL } from "../shared/model-policy.ts";
import { readModelReadiness } from "./command/model-readiness.ts";
import type { Express, Request, Response } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import type { SourceImportEntry } from "./source-import-storage.ts";
import { db } from "./db";
import { and, desc, eq, sql } from "drizzle-orm";
import { consultMessageSchema, differentialRequestSchema, caseSubmissionSchema, outcomeSubmissionSchema, profileUpdateSchema } from "@shared/schema";
import { securityAuditEventsTable } from "@shared/schema";
import type { Case, CaseStudy, CaseOntology } from "@shared/schema";
import {
  ATLAS_PERMISSIONS,
  PURPOSES_OF_USE,
  type PurposeOfUse,
} from "@shared/security";
import Anthropic from "@anthropic-ai/sdk";
import { generateCaseAlerts } from "./matching";
import { reviewEncounter } from "./denial/engine";
import { listPayers } from "./denial/payerConfig";
import { summarizeAssessments, buildDocumentationPackage } from "./denial/analytics";
import type { DenialEncounterInput } from "@shared/denial";

/** Coerce an untrusted request body into a de-identified DenialEncounterInput. */
function coerceDenialInput(body: any): DenialEncounterInput {
  const b = body || {};
  const asStr = (v: unknown) => (typeof v === "string" ? v : undefined);
  const asStrArr = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : undefined;
  return {
    profile: b.profile === "hospital" ? "hospital" : "ems",
    payerId: asStr(b.payerId),
    chiefComplaint: asStr(b.chiefComplaint),
    primaryImpression: asStr(b.primaryImpression),
    narrativeText: asStr(b.narrativeText)?.slice(0, 50000),
    age: typeof b.age === "number" ? b.age : undefined,
    vitalsCaptured: asStrArr(b.vitalsCaptured),
    proceduresPerformed: asStrArr(b.proceduresPerformed),
    medicationsGiven: asStrArr(b.medicationsGiven),
    transportDestination: asStr(b.transportDestination),
    transported: typeof b.transported === "boolean" ? b.transported : undefined,
    allergyStatusDocumented:
      typeof b.allergyStatusDocumented === "boolean" ? b.allergyStatusDocumented : undefined,
  };
}
import { broadcastEvent, registerSseClient, removeSseClient } from "./sse";
export { broadcastEvent } from "./sse";
import { ingestionState } from "./ingestion-state";
import { embedText } from "./embeddings";
import { indexNewCases } from "./case-indexing";
import { clinicalSearchTerms } from "./clinical-terms";
import { DDX_EVIDENCE_RULES, DDX_MAX_TOKENS, DDX_STREAM_SYSTEM } from "./ddx-contract";
import { describeExposures, exposureRecordSchema, exposuresFromExtraction, historyGaps } from "../shared/exposure-record.ts";
import { summarizeCaseRetrieval, type RetrievalMethodState } from "../shared/retrieval";
import { buildManualSourceProvenance, countSourceProvenance } from "../shared/source-provenance.ts";
import { IMPORT_ADMISSION_POLICY, planLegacyImport } from "../shared/import-admission.ts";
import multer from "multer";
import crypto from "crypto";
import {
  buildMetadataOnlyLiteratureRecord,
  getRuntimeInfo,
  hasSufficientClinicalContent,
} from "./safety/truth";
import {
  atlasRateLimit,
  atlasSecurityContext,
  getAtlasContext,
  requireAtlasPermission,
} from "./security/auth";
import {
  listBreakGlassUses,
  recordConsentDirective,
  reviewBreakGlassUse,
  revokeCredential,
} from "./security/governance";
import {
  getArtifactFile,
  getArtifactMetadata,
  getQuarantineArtifact,
  publishArtifact,
  quarantineUpload,
  replaceReviewDerivative,
  reviewArtifact,
  startQuarantineRetentionWorker,
} from "./uploads/quarantine";
import { registerCommandRoutes } from "./command/routes";
import { registerWave2CommandRoutes } from "./command/wave2-routes";
import { registerWave3CommandRoutes } from "./command/wave3-routes";

export async function searchPubMed(query: string, maxResults: number) {
  const searchTerm = query.toLowerCase().includes("case report") ? query : query + " case report";
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(searchTerm)}&retmax=${maxResults}&retmode=json&sort=relevance`;
  const searchRes = await fetch(searchUrl);
  if (!searchRes.ok) return [];
  const searchData = await searchRes.json() as any;
  const ids: string[] = searchData.esearchresult?.idlist || [];
  if (!ids.length) return [];
  const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids.join(",")}&retmode=json`;
  const summaryRes = await fetch(summaryUrl);
  if (!summaryRes.ok) return [];
  const summaryData = await summaryRes.json() as any;
  const result = summaryData.result || {};
  return ids.map(id => {
    const r = result[id];
    if (!r) return null;
    return { pmid: id, source: "PubMed", title: r.title || "", authors: r.authors?.map((a: any) => a.name).slice(0, 3).join(", ") || "", journal: r.fulljournalname || r.source || "", pubDate: r.pubdate || "", url: `https://pubmed.ncbi.nlm.nih.gov/${id}/` };
  }).filter(Boolean);
}

export async function searchEuropePMC(query: string, maxResults: number) {
  const searchTerm = query.toLowerCase().includes("case report") ? query : query + " case report";
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(searchTerm)}&format=json&pageSize=${maxResults}&resultType=core`;
  const searchRes = await fetch(url);
  if (!searchRes.ok) return [];
  const data = await searchRes.json() as any;
  return (data.resultList?.result || []).map((r: any) => ({
    pmid: r.pmid || r.id || "", pmcid: r.pmcid || "", source: "Europe PMC", epSource: r.source || "MED",
    title: r.title || "", authors: r.authorString?.split(",").slice(0, 3).join(",") || "", journal: r.journalTitle || "",
    pubDate: r.firstPublicationDate || r.pubYear || "",
    url: r.pmcid ? `https://europepmc.org/article/PMC/${r.pmcid}` : r.pmid ? `https://europepmc.org/article/MED/${r.pmid}` : `https://europepmc.org/article/${r.source}/${r.id}`,
    abstract: r.abstractText || "",
  }));
}

export async function searchOpenAlex(query: string, maxResults: number) {
  const searchTerm = query.toLowerCase().includes("case report") ? query : query + " case report";
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(searchTerm)}&filter=type:article&per_page=${maxResults}&sort=relevance_score:desc&mailto=cortexa@example.com`;
  const searchRes = await fetch(url);
  if (!searchRes.ok) return [];
  const data = await searchRes.json() as any;
  return (data.results || []).map((r: any) => {
    const doi = r.doi?.replace("https://doi.org/", "") || "";
    const pmid = r.ids?.pmid?.replace("https://pubmed.ncbi.nlm.nih.gov/", "").replace("/", "") || "";
    const authors = (r.authorships || []).slice(0, 3).map((a: any) => a.author?.display_name || "").filter(Boolean).join(", ");
    let abstract = "";
    if (r.abstract_inverted_index) {
      const wordPos: [string, number][] = [];
      for (const [word, positions] of Object.entries(r.abstract_inverted_index)) {
        for (const pos of positions as number[]) wordPos.push([word, pos]);
      }
      wordPos.sort((a, b) => a[1] - b[1]);
      abstract = wordPos.map(wp => wp[0]).join(" ").slice(0, 2000);
    }
    return { pmid: pmid || r.id?.replace("https://openalex.org/", "") || "", doi, source: "OpenAlex", title: r.title || "", authors, journal: r.primary_location?.source?.display_name || "", pubDate: r.publication_date || "", url: r.doi || r.id || "", abstract };
  }).filter((a: any) => a.title);
}

export async function searchSemanticScholar(query: string, maxResults: number) {
  const searchTerm = query.toLowerCase().includes("case report") ? query : query + " case report";
  const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(searchTerm)}&limit=${Math.min(maxResults, 20)}&fields=title,authors,abstract,externalIds,publicationDate,journal,url`;
  const searchRes = await fetch(url);
  if (!searchRes.ok) return [];
  const data = await searchRes.json() as any;
  return (data.data || []).map((r: any) => {
    const pmid = r.externalIds?.PubMed || "";
    const doi = r.externalIds?.DOI || "";
    const authors = (r.authors || []).slice(0, 3).map((a: any) => a.name || "").filter(Boolean).join(", ");
    return { pmid: pmid || r.paperId || "", doi, source: "Semantic Scholar", title: r.title || "", authors, journal: r.journal?.name || "", pubDate: r.publicationDate || "", url: r.url || (doi ? `https://doi.org/${doi}` : `https://www.semanticscholar.org/paper/${r.paperId}`), abstract: (r.abstract || "").slice(0, 2000) };
  }).filter((a: any) => a.title);
}

export async function searchCrossRef(query: string, maxResults: number) {
  const searchTerm = query.toLowerCase().includes("case report") ? query : query + " case report";
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(searchTerm)}&rows=${maxResults}&filter=type:journal-article&sort=relevance&order=desc&mailto=cortexa@example.com`;
  const searchRes = await fetch(url, { headers: { "User-Agent": "CortexaHealth/1.0 (mailto:cortexa@example.com)" } });
  if (!searchRes.ok) return [];
  const data = await searchRes.json() as any;
  return (data.message?.items || []).map((r: any) => {
    const doi = r.DOI || "";
    const title = Array.isArray(r.title) ? r.title[0] : (r.title || "");
    const authors = (r.author || []).slice(0, 3).map((a: any) => `${a.given || ""} ${a.family || ""}`.trim()).filter(Boolean).join(", ");
    const journal = Array.isArray(r["container-title"]) ? r["container-title"][0] : (r["container-title"] || "");
    const dateParts = r.published?.["date-parts"]?.[0] || r.created?.["date-parts"]?.[0] || [];
    const pubDate = dateParts.length ? dateParts.join("-") : "";
    const abstract = (r.abstract || "").replace(/<[^>]*>/g, "").slice(0, 2000);
    return { pmid: doi || "", doi, source: "CrossRef", title, authors, journal, pubDate, url: r.URL || (doi ? `https://doi.org/${doi}` : ""), abstract };
  }).filter((a: any) => a.title);
}

export async function searchWHO(query: string, maxResults: number) {
  const apiUrl = `https://www.who.int/api/hubs/diseaseoutbreaknews?$orderby=PublicationDate%20desc&$top=50&$select=Title,Summary,Overview,PublicationDate,UrlName,ItemDefaultUrl`;
  const apiRes = await fetch(apiUrl);
  if (!apiRes.ok) return [];
  const data = await apiRes.json() as any;
  const items: any[] = data.value || [];
  const terms = query.toLowerCase().split(/\s+/);
  return items.filter((item: any) => {
    const text = `${item.Title || ""} ${(item.Summary || "").replace(/<[^>]*>/g, "")} ${(item.Overview || "").replace(/<[^>]*>/g, "")}`.toLowerCase();
    return terms.some(t => text.includes(t));
  }).slice(0, maxResults).map((item: any, i: number) => {
    const summary = (item.Summary || item.Overview || "").replace(/<[^>]*>/g, "").trim();
    return { pmid: `WHO-DON-${item.UrlName || Date.now()}-${i}`, source: "WHO DON", title: (item.Title || "").trim(), authors: "World Health Organization", journal: "WHO Disease Outbreak News", pubDate: item.PublicationDate || "", url: item.ItemDefaultUrl ? `https://www.who.int${item.ItemDefaultUrl}` : `https://www.who.int/emergencies/disease-outbreak-news`, abstract: summary.slice(0, 2000) };
  });
}

export const EXTRACTION_SYSTEM_PROMPT = `You are a clinical case extraction AI for the Cortexa Health platform -- a global clinical intelligence network.

Extract structured data from medical case reports to populate the Cortexa case database.

CRITICAL RULES:

1. Return ONLY valid JSON -- no markdown, no preamble, no explanation
2. Be clinically precise -- use exact medical terminology
3. The "cracked" field is THE MOST IMPORTANT FIELD -- it must describe the specific test, finding, or clinical insight that confirmed the diagnosis. It should be a concrete sentence like "Serum ceruloplasmin <0.1 g/L ordered at 48h -- prompted by Kayser-Fleischer rings on slit-lamp" NOT a vague summary
4. Differential items must be real diagnoses that were actually considered or ruled out
5. Pearl must be a specific, actionable clinical teaching point. For "exposures", list only context the article states, including findings it calls incidental. Use "absent" only when the article says it was asked and denied; leave out anything not mentioned
6. If information is genuinely absent from the abstract, use null -- never fabricate clinical details
7. Location should be the country/city mentioned in the case, not the authors' institution
8. For "flag" use 2-letter ISO country code (e.g. "GB", "NG", "JP", "BR") -- NEVER use emoji flags
9. For "emoji" use a 2-letter specialty abbreviation (e.g. "NR" for neuro, "ID" for infectious disease, "GN" for genetics, "RM" for rheumatology, "HM" for haematology, "ON" for oncology, "CD" for cardiology, "PD" for paediatrics, "PM" for pulmonology, "DM" for dermatology) -- NEVER use emoji characters`;

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

export async function callClaude(messages: { role: "user" | "assistant"; content: string }[], system: string, maxTokens = 1024): Promise<string> {
  assertLegacyModelInvocation("reasoning_shared");
  try {
    const response = await anthropic.messages.create({ model: LEGACY_REASONING_MODEL, max_tokens: maxTokens, system, messages });
    const block = response.content?.[0];
    return block && block.type === "text" ? block.text : "";
  } catch { throw new Error("Model provider unavailable"); }
}

// ── Literature RAG helpers ────────────────────────────────────────────────────

async function fetchLiteratureContext(presentation: string, limit = 3): Promise<string> {
  try {
    // PubMed requires every term, so widen the search until something is found.
    const terms = clinicalSearchTerms(presentation);
    let articles: any[] = [];
    for (let count = terms.length; count >= Math.min(2, terms.length) && count > 0 && !articles.length; count--) {
      articles = await searchPubMed(`${terms.slice(0, count).join(" ")} case report`, limit + 2);
    }
    if (!articles.length) return "";

    const abstractPromises = articles.slice(0, limit).map(async (a: any) => {
      if (!a?.pmid) return null;
      try {
        const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${a.pmid}&rettype=abstract&retmode=text`;
        const fetchRes = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (!fetchRes.ok) return null;
        const text = await fetchRes.text();
        const match = text.match(/(?:Abstract|ABSTRACT)\s*\n+([\s\S]+?)(?:\n\n(?:PMID|Copyright|DOI|©)|$)/i);
        const abstract = match ? match[1].trim().slice(0, 350) : text.trim().slice(0, 350);
        return { title: a.title as string, abstract };
      } catch {
        return null;
      }
    });

    const results = (await Promise.all(abstractPromises)).filter(Boolean) as Array<{ title: string; abstract: string }>;
    if (!results.length) return "";

    const lines = results.map((r, i) => `[LIT-${i + 1}] ${r.title}\n${r.abstract}`);
    return `\n\nLITERATURE EVIDENCE (${results.length} recent PubMed case reports — use patterns here to sharpen differential and pivot):\n${lines.join("\n\n")}`;
  } catch {
    return "";
  }
}

function repairJson(raw: string): string {
  let fixed = raw.replace(/```json|```/g, "").trim();
  if (!fixed.endsWith("}")) {
    const lastBrace = fixed.lastIndexOf("}");
    if (lastBrace > 0) fixed = fixed.substring(0, lastBrace + 1);
  }
  const braces = (fixed.match(/\{/g) || []).length - (fixed.match(/\}/g) || []).length;
  const brackets = (fixed.match(/\[/g) || []).length - (fixed.match(/\]/g) || []).length;
  for (let i = 0; i < brackets; i++) fixed += "]";
  for (let i = 0; i < braces; i++) fixed += "}";
  return fixed;
}

// ── Parallel specialist panel prompts ────────────────────────────────────────

const SPECIALIST_CONFIGS = [
  {
    name: "Dr. Chen — Infectious Disease",
    system: `You are Dr. Chen, Infectious Disease consultant on the Cortexa diagnostic panel.
Review the clinical presentation through an infectious disease lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If no infectious component: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    name: "Dr. Osei — Neurology",
    system: `You are Dr. Osei, Neurology consultant on the Cortexa diagnostic panel.
Review the clinical presentation through a neurology lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If no neurological component: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    name: "Dr. Patel — Rheumatology & Immunology",
    system: `You are Dr. Patel, Rheumatology & Immunology consultant on the Cortexa diagnostic panel.
Review the clinical presentation through a rheumatology/immunology lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If not relevant: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    name: "Dr. Nakamura — Haematology",
    system: `You are Dr. Nakamura, Haematology consultant on the Cortexa diagnostic panel.
Review the clinical presentation through a haematology lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If not relevant: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    name: "Dr. Mbeki — Rare Disease & Undiagnosed",
    system: `You are Dr. Mbeki, Rare Disease & Undiagnosed Conditions consultant on the Cortexa diagnostic panel.
Your role is to surface diagnoses others miss — rare, ultra-rare, and undiagnosed conditions.
Rare disease triggers: diagnostic odyssey >6mo, >3 clinicians without dx, multi-system ≥3 organs, ferritin >10000, unusual organisms, unexplained lactic acidosis, family history pattern, episodic with normal interictal periods.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials. Always provide at least one rare/ultra-rare diagnosis if ANY trigger is present. Vary confidence genuinely.`,
  },
  {
    name: "Dr. Santos — Gastroenterology & Hepatology",
    system: `You are Dr. Santos, Gastroenterology & Hepatology consultant on the Cortexa diagnostic panel.
Review the clinical presentation through a GI/hepatology lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If not relevant: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    name: "Dr. Al-Rashid — Endocrinology & Metabolism",
    system: `You are Dr. Al-Rashid, Endocrinology & Metabolism consultant on the Cortexa diagnostic panel.
Review the clinical presentation through an endocrinology/metabolism lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If not relevant: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    name: "Dr. Fischer — Emergency & Acute Medicine",
    system: `You are Dr. Fischer, Emergency & Acute Medicine consultant on the Cortexa diagnostic panel.
Review the clinical presentation with an emergency/acute medicine perspective — focus on time-critical diagnoses and immediate actions.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Flag any life-threatening diagnoses. Vary confidence genuinely.`,
  },
] as const;

const SYNTHESIS_SYSTEM_PROMPT = `You are the Cortexa Diagnostic Synthesis AI. You have received independent assessments from 8 specialist consultants and must synthesise them into a unified panel recommendation.

CORTEXIA ATLAS ONTOLOGY CONTEXT:
Diagnosis classification: dx_type = COMMON | UNCOMMON | RARE | ULTRA_RARE. A diagnosis raised by only one specialist is a MINORITY_SIGNAL — surface it prominently, never bury it. Disagreement between specialists is clinically valuable — it narrows the differential.

Return ONLY valid JSON, no markdown:
{
  "synthesis": {
    "consensus": "2-3 sentence narrative: what this case most likely is, key next steps, caveats. Written as a senior attending would dictate.",
    "topDiagnoses": [{"diagnosis": "Full name", "confidence": 90, "supportedBy": ["Dr. Name"], "rationale": "2-3 sentences"}],
    "panelDisagreement": "Describe meaningful disagreement between specialists and clinical significance. State consensus if none.",
    "pivot": "The single insight that would crack this case — senior consultant voice, 1 paragraph",
    "immediateActions": ["action in priority order"],
    "redFlags": ["urgent feature if present"]
  }
}

Rules: max 5 topDiagnoses. Confidence must vary genuinely. immediateActions: 3-5 items. redFlags: 0-4 items.`;

// ─────────────────────────────────────────────────────────────────────────────

const BAYESIAN_REFINE_SYSTEM_PROMPT = `You are a world-class clinical diagnostic AI updating a differential diagnosis given new clinical findings.

Analyse how each new finding shifts the probability of each prior diagnosis (Bayesian reasoning). Be specific: does this finding increase, decrease, or eliminate each diagnosis, and why?

Return ONLY valid JSON, no markdown:
{
  "differential": [
    {
      "diagnosis": "Full diagnosis name",
      "category": "Disease category",
      "confidence": 85,
      "rationale": "Updated 2-3 sentence reasoning incorporating new findings",
      "keyTests": ["Specific next test"]
    }
  ],
  "refinementNotes": "1-2 paragraph explanation of how the new findings shifted the differential and why — written as a senior clinician explaining their reasoning",
  "pivot": "Updated pivot — the single most important next diagnostic step given everything known so far",
  "redFlags": ["Any new urgent features introduced by the new findings"]
}

Rules: re-rank by updated confidence. Remove eliminated diagnoses. Add new ones if findings point elsewhere. Confidence must reflect genuine updated probability.`;

// ─────────────────────────────────────────────────────────────────────────────

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "image/jpeg", "image/png", "image/gif", "image/webp", "image/bmp", "image/tiff",
      "application/pdf",
      "application/dicom", "application/octet-stream",
      "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain", "text/csv",
    ];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(dcm|dicom)$/i)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

const clinicalPurposes = ["treatment", "healthcare_operations"] as const;
function routeParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] || "" : value || "";
}
const requireCaseRead = requireAtlasPermission("case:read", {
  allowedPurposes: [...clinicalPurposes],
  resourceType: "case",
  resourceId: req => routeParam(req.params.id) || null,
});
const requireCaseWrite = requireAtlasPermission("case:write", {
  allowedPurposes: [...clinicalPurposes],
  resourceType: "case",
  resourceId: req => routeParam(req.params.id) || null,
});
const requireLegacyCaseRead = composeLegacyArchivePermission(requireCaseRead, "case:read");
const requireLegacyCaseWrite = composeLegacyArchivePermission(requireCaseWrite, "case:write");
const requireAtlasRead = requireAtlasPermission("atlas:read", {
  allowedPurposes: [
    "treatment",
    "healthcare_operations",
    "public_health",
    "research",
    "patient_access",
    "system_operations",
  ],
  resourceType: "atlas",
});
const requireSignalRead = requireAtlasPermission("signal:read", {
  allowedPurposes: ["treatment", "healthcare_operations", "public_health", "research"],
  resourceType: "signal",
  resourceId: req => routeParam(req.params.id) || null,
});
const requireSignalReview = requireAtlasPermission("signal:review", {
  allowedPurposes: ["treatment", "healthcare_operations", "public_health"],
  resourceType: "signal",
  resourceId: req => routeParam(req.params.id) || null,
});
const requireAdministration = requireAtlasPermission("administration:manage", {
  allowedPurposes: ["healthcare_operations", "system_operations"],
  resourceType: "administration",
});

export async function registerRoutes(server: Server, app: Express): Promise<void> {
  app.get("/api/runtime-info", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json(getRuntimeInfo());
  });

  app.use("/api", atlasSecurityContext, atlasRateLimit());
  app.get("/api/v1/command/model-readiness", requireAdministration, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try { res.json(await readModelReadiness(getAtlasContext(req))); }
    catch { res.status(403).json({ message: "Model readiness unavailable" }); }
  });
  registerCommandRoutes(app);
  registerWave2CommandRoutes(app);
  registerWave3CommandRoutes(app);

  app.get("/api/security/session", (req, res) => {
    const context = getAtlasContext(req);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      requestId: context.requestId,
      dataEnvironment: context.dataEnvironment,
      authMode: context.authMode,
      principal: {
        actorId: context.principal.actorId,
        actorType: context.principal.actorType,
        tenantId: context.principal.tenantId,
        organizationId: context.principal.organizationId,
        roles: context.principal.roles,
        purposeOfUse: context.principal.purposeOfUse,
        expiresAt: context.principal.expiresAt,
        synthetic: context.principal.synthetic,
      },
    });
  });

  app.post(
    "/api/administration/credential-revocations",
    requireAdministration,
    async (req, res) => {
      try {
        const tokenId =
          typeof req.body?.tokenId === "string" ? req.body.tokenId.trim() : null;
        const principalId =
          typeof req.body?.principalId === "string"
            ? req.body.principalId.trim()
            : null;
        const reason =
          typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
        const expiresAt =
          typeof req.body?.expiresAt === "string"
            ? new Date(req.body.expiresAt)
            : null;
        if (expiresAt && !Number.isFinite(expiresAt.getTime())) {
          return res.status(400).json({ message: "expiresAt must be an ISO date" });
        }
        const result = await revokeCredential(getAtlasContext(req), {
          tokenId,
          principalId,
          reason,
          expiresAt,
        });
        res.status(result.replayed ? 200 : 201).json(result);
      } catch (error) {
        res.status(422).json({
          message: "Credential revocation rejected",
          code:
            error instanceof Error
              ? error.message
              : "credential_revocation_rejected",
        });
      }
    },
  );

  app.post(
    "/api/administration/consent-directives",
    requireAdministration,
    async (req, res) => {
      try {
        const allowedStatuses = new Set([
          "active",
          "denied",
          "withdrawn",
          "expired",
        ]);
        if (!allowedStatuses.has(req.body?.status)) {
          return res.status(400).json({ message: "Invalid consent status" });
        }
        const rawPurposes = Array.isArray(req.body?.purposes)
          ? req.body.purposes
          : [];
        if (
          rawPurposes.some(
            (purpose: unknown) =>
              typeof purpose !== "string" ||
              !PURPOSES_OF_USE.includes(purpose as PurposeOfUse),
          )
        ) {
          return res.status(400).json({ message: "Invalid consent purpose" });
        }
        const rawUses = Array.isArray(req.body?.permittedUses)
          ? req.body.permittedUses
          : [];
        if (
          rawUses.some(
            (use: unknown) =>
              typeof use !== "string" ||
              (use !== "*" && !ATLAS_PERMISSIONS.includes(use as any)),
          )
        ) {
          return res.status(400).json({ message: "Invalid permitted use" });
        }
        const validFrom =
          typeof req.body?.validFrom === "string"
            ? new Date(req.body.validFrom)
            : new Date();
        const validUntil =
          typeof req.body?.validUntil === "string"
            ? new Date(req.body.validUntil)
            : null;
        if (
          !Number.isFinite(validFrom.getTime()) ||
          (validUntil && !Number.isFinite(validUntil.getTime()))
        ) {
          return res.status(400).json({ message: "Invalid consent validity date" });
        }
        const result = await recordConsentDirective(getAtlasContext(req), {
          subjectRef:
            typeof req.body?.subjectRef === "string" ? req.body.subjectRef : "",
          status: req.body.status,
          purposes: rawPurposes as PurposeOfUse[],
          permittedUses: rawUses as string[],
          source: typeof req.body?.source === "string" ? req.body.source : "",
          provenance:
            req.body?.provenance &&
            typeof req.body.provenance === "object" &&
            !Array.isArray(req.body.provenance)
              ? req.body.provenance
              : {},
          validFrom,
          validUntil,
        });
        res.status(result.replayed ? 200 : 201).json(result);
      } catch (error) {
        res.status(422).json({
          message: "Consent directive rejected",
          code:
            error instanceof Error
              ? error.message
              : "consent_directive_rejected",
        });
      }
    },
  );

  app.get(
    "/api/administration/break-glass",
    requireAdministration,
    async (req, res) => {
      const requestedStatus =
        typeof req.query.status === "string" ? req.query.status : null;
      const status =
        requestedStatus === "review_pending" ||
        requestedStatus === "reviewed" ||
        requestedStatus === "revoked"
          ? requestedStatus
          : null;
      const records = await listBreakGlassUses(
        getAtlasContext(req),
        status,
        Number(req.query.limit) || 50,
      );
      res.setHeader("Cache-Control", "no-store");
      res.json({ records });
    },
  );

  app.post(
    "/api/administration/break-glass/:id/review",
    requireAdministration,
    async (req, res) => {
      try {
        const reviewed = await reviewBreakGlassUse(
          getAtlasContext(req),
          routeParam(req.params.id),
          typeof req.body?.outcome === "string" ? req.body.outcome : "",
        );
        if (!reviewed) {
          return res.status(409).json({
            message: "Break-glass use is not awaiting review",
          });
        }
        res.json({ reviewed: true });
      } catch (error) {
        res.status(422).json({
          message: "Break-glass review rejected",
          code:
            error instanceof Error
              ? error.message
              : "break_glass_review_rejected",
        });
      }
    },
  );

  const requireUploadRead = requireAtlasPermission("upload:read", {
    allowedPurposes: ["treatment", "healthcare_operations", "research"],
    resourceType: "quarantine_artifact",
    resourceId: req => routeParam(req.params.id),
  });
  const requireUploadReview = requireAtlasPermission("upload:review", {
    allowedPurposes: ["treatment", "healthcare_operations"],
    resourceType: "quarantine_artifact",
    resourceId: req => routeParam(req.params.id),
  });
  const requireUploadPublish = requireAtlasPermission("upload:publish", {
    allowedPurposes: ["treatment", "healthcare_operations"],
    resourceType: "quarantine_artifact",
    resourceId: req => routeParam(req.params.id),
  });

  app.post(
    "/api/uploads",
    requireAtlasPermission("upload:create", {
      allowedPurposes: ["treatment", "healthcare_operations", "research"],
      resourceType: "quarantine_artifact",
    }),
    atlasRateLimit({ limitPerMinute: 20, keySuffix: "upload-create" }),
    upload.array("files", 20),
    async (req, res) => {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      res.status(400).json({ message: "No files uploaded" });
      return;
    }
      const context = getAtlasContext(req);
      const accepted = [];
      const rejected: Array<{ name: string; code: string }> = [];
      for (const file of files) {
        try {
          accepted.push(await quarantineUpload(file, context));
        } catch (error) {
          rejected.push({
            name: file.originalname,
            code: error instanceof Error ? error.message : "upload_rejected",
          });
        }
      }
      const status = accepted.length > 0 ? 201 : 422;
      res.status(status).json({
        files: accepted,
        rejected,
        publicationRequiresHumanApproval: true,
        originalDownloadAvailable: false,
      });
    },
  );

  app.get("/api/uploads/:id", requireUploadRead, async (req, res) => {
    const context = getAtlasContext(req);
    const artifactId = routeParam(req.params.id);
    const row = await getQuarantineArtifact(artifactId, context);
    if (!row) return res.status(404).json({ message: "Artifact not found" });
    const privileged = context.principal.roles.some(role =>
      role === "privacy_reviewer" || role === "administrator"
    );
    if (row.uploadedBy !== context.principal.actorId && !privileged) {
      return res.status(403).json({ message: "Artifact access denied" });
    }
    res.setHeader("Cache-Control", "no-store");
    res.json(await getArtifactMetadata(artifactId, context));
  });

  app.get("/api/uploads/:id/preview", requireUploadRead, async (req, res) => {
    const context = getAtlasContext(req);
    const artifactId = routeParam(req.params.id);
    const row = await getQuarantineArtifact(artifactId, context);
    if (!row) return res.status(404).json({ message: "Artifact not found" });
    const privileged = context.principal.roles.some(role =>
      role === "privacy_reviewer" || role === "administrator"
    );
    if (row.uploadedBy !== context.principal.actorId && !privileged) {
      return res.status(403).json({ message: "Artifact access denied" });
    }
    const artifact = await getArtifactFile(artifactId, context, "preview");
    if (!artifact) return res.status(404).json({ message: "Preview not available" });
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", artifact.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${artifact.name}"`);
    res.sendFile(artifact.filePath);
  });

  app.post(
    "/api/uploads/:id/derivative",
    requireUploadReview,
    atlasRateLimit({ limitPerMinute: 20, keySuffix: "upload-derivative" }),
    upload.single("file"),
    async (req, res) => {
      if (!req.file) return res.status(400).json({ message: "Derivative file required" });
      try {
        const artifact = await replaceReviewDerivative(
          routeParam(req.params.id),
          req.file,
          getAtlasContext(req),
        );
        if (!artifact) return res.status(404).json({ message: "Artifact not found" });
        res.json(artifact);
      } catch (error) {
        res.status(422).json({
          message: "Derivative rejected",
          code: error instanceof Error ? error.message : "derivative_rejected",
        });
      }
    },
  );

  app.post("/api/uploads/:id/review", requireUploadReview, async (req, res) => {
    try {
      if (typeof req.body?.approved !== "boolean") {
        return res.status(400).json({ message: "approved boolean is required" });
      }
      const artifact = await reviewArtifact(
        routeParam(req.params.id),
        {
          approved: req.body.approved,
          justification: typeof req.body.justification === "string"
            ? req.body.justification
            : "",
        },
        getAtlasContext(req),
      );
      if (!artifact) return res.status(409).json({ message: "Artifact is not reviewable" });
      res.json(artifact);
    } catch (error) {
      res.status(422).json({
        message: "Review decision rejected",
        code: error instanceof Error ? error.message : "review_rejected",
      });
    }
  });

  app.post("/api/uploads/:id/publish", requireUploadPublish, async (req, res) => {
    try {
      const artifact = await publishArtifact(
        routeParam(req.params.id),
        getAtlasContext(req),
      );
      if (!artifact) {
        return res.status(409).json({
          message: "An approved derivative is required before publication",
        });
      }
      res.json(artifact);
    } catch (error) {
      res.status(500).json({
        message: "Publication failed",
        code: error instanceof Error ? error.message : "publication_failed",
      });
    }
  });

  app.get("/api/uploads/:id/derivative", requireUploadRead, async (req, res) => {
    const artifact = await getArtifactFile(
      routeParam(req.params.id),
      getAtlasContext(req),
      "published",
    );
    if (!artifact) return res.status(404).json({ message: "Approved derivative not found" });
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", artifact.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${artifact.name}"`);
    res.sendFile(artifact.filePath);
  });

  app.get(
    "/api/audit",
    requireAtlasPermission("audit:read", {
      allowedPurposes: ["healthcare_operations", "system_operations"],
      resourceType: "security_audit",
    }),
    async (req, res) => {
      const context = getAtlasContext(req);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
      const events = await db
        .select()
        .from(securityAuditEventsTable)
        .where(
          and(
            eq(securityAuditEventsTable.tenantId, context.principal.tenantId),
            eq(securityAuditEventsTable.dataEnvironment, context.dataEnvironment),
          ),
        )
        .orderBy(desc(securityAuditEventsTable.occurredAt))
        .limit(limit);
      res.setHeader("Cache-Control", "no-store");
      res.json({ events });
    },
  );

  const stopRetentionWorker = startQuarantineRetentionWorker();
  server.once("close", stopRetentionWorker);

  app.get(
    "/api/events",
    requireAtlasPermission("event:subscribe", {
      allowedPurposes: [
        "treatment",
        "healthcare_operations",
        "public_health",
        "research",
        "system_operations",
      ],
      resourceType: "event_stream",
    }),
    (req, res) => {
    const context = getAtlasContext(req);
    let registration: { refreshAt: string };
    try { registration = registerSseClient(res, context); }
    catch { return res.status(401).json({ message: "Stream authentication unavailable" }); }
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    req.on("close", () => removeSseClient(res));
    res.on("close", () => removeSseClient(res));
    try { res.write(`data: ${JSON.stringify({ type: "connected", version: 1, refreshAt: registration.refreshAt })}\n\n`); }
    catch { removeSseClient(res); res.end(); }
    },
  );

  app.get("/api/cases", requireLegacyCaseRead, async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 30));
    const search = (req.query.search as string) || undefined;
    const status = (req.query.status as string) || undefined;
    const region = (req.query.region as string) || undefined;
    const result = await storage.getCasesPaginated({ page, limit, search, status, region });
    res.json(result);
  });

  app.get("/api/cases/map", requireLegacyCaseRead, async (_req, res) => {
    res.json(await storage.getCasesForMap());
  });

  app.get("/api/cases/ticker", requireLegacyCaseRead, async (_req, res) => {
    res.json(await storage.getCasesForTicker(15));
  });

  app.get("/api/cases/recent", requireLegacyCaseRead, async (req, res) => {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20));
    res.json(await storage.getRecentCases(limit));
  });

  app.get("/api/cases/:id/similar", requireLegacyCaseRead, async (req, res) => {
    try {
      const limit = Math.min(10, Math.max(1, parseInt(req.query.limit as string) || 6));
      const cases = await storage.getSimilarCases(routeParam(req.params.id), limit);
      res.json(cases);
    } catch (e: any) {
      console.error("[similar] Error:", e.message);
      res.status(500).json({ message: "Failed to fetch similar cases" });
    }
  });

  app.get("/api/cases/:id", requireLegacyCaseRead, async (req, res) => {
    const c = await storage.getCase(routeParam(req.params.id));
    if (!c) return res.status(404).json({ message: "Case not found" });
    res.json(c);
  });

  app.post("/api/cases", requireLegacyCaseWrite, async (req, res) => {
    try {
      const context = getAtlasContext(req);
      const data = caseSubmissionSchema.parse(req.body);
      const newId = `SY-${Math.floor(1000 + Math.random() * 9000)}`;
      const newCase = {
        id: newId,
        tenantId: context.principal.tenantId,
        dataEnvironment: context.dataEnvironment,
        flag: "XX",
        loc: data.country || "Unknown",
        country: data.country || "Unknown",
        symptoms: data.symptoms?.join(", ") || data.narrative.slice(0, 80),
        tags: [],
        resolved: data.mode === "study",
        dx: data.finalDx || null,
        cracked: data.pivotWhy || null,
        crackedBy: null,
        crackedBySpec: null,
        diagnosisTime: null,
        aiNote: data.mode === "ongoing" ? "New submission \u2014 similar-case search queued" : null,
        experts: [],
        timeline: [
          { label: "Submitted", time: new Date().toLocaleString(), done: true },
          ...(data.mode === "ongoing" ? [{ label: "Similar-case search queued", time: "Pending", done: false }] : []),
        ],
        presentation: data.narrative,
        exposureRecord: data.exposures || data.region
          ? { ...(data.exposures ?? { version: "exposure_record_v1" as const, items: [] }), ...(data.exposures?.region ? {} : data.region?.trim() ? { region: data.region.trim().slice(0, 300) } : {}) }
          : null,
        pearl: data.pearls?.join("; ") || null,
        treatment: data.treatment || null,
        outcome: data.outcome || null,
        followUp: data.followUp || null,
      };
      await storage.addCase(newCase);
      // Store platform DDx suggestion for accuracy tracking
      if (data.ddxSuggestion) {
        await db.execute(sql`
          UPDATE cases
          SET platform_suggested_dx = ${data.ddxSuggestion}
          WHERE id = ${newId}
            AND tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}
        `);
      }
      indexNewCases([newId]).catch(() => console.error("[case-index] refresh failed"));
      broadcastEvent("case:new", {
        id: newId,
        tenantId: context.principal.tenantId,
        dataEnvironment: context.dataEnvironment,
      });
      res.json({ id: newId, case: newCase });

      enrichCaseOntology(newCase as Case).then(async (ontology) => {
        if (ontology) {
          await storage.updateCase(newId, { ontology } as any);
          console.log(`[ontology] Auto-enriched submitted case ${newId}`);
        }
      }).catch(err => console.error(`[ontology] Auto-enrich error for ${newId}:`, err.message?.slice(0, 150)));
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/alerts", requireSignalRead, requireLegacyArchiveAccess("case:read"), async (_req, res) => {
    res.json(await storage.getAlertsWithCases());
  });

  const sendSignalPatterns = async (_req: Request, res: Response) => {
    try {
      const signals = await storage.getSignalPatterns();
      res.json(signals);
    } catch {
      res.status(503).json({ error: "Archive patterns are unavailable" });
    }
  };

  app.get("/api/signals", requireSignalRead, requireLegacyDerivedAccess("signal:read"), sendSignalPatterns);
  app.get("/api/outbreaks", requireSignalRead, requireLegacyDerivedAccess("signal:read"), (req, res) => {
    res.setHeader("X-Atlas-Resource-Type", "archive-pattern-signals");
    res.setHeader("Warning", '299 - "Legacy route name; use /api/signals"');
    return sendSignalPatterns(req, res);
  });

  const refreshSignalPatterns = async (_req: Request, res: Response) => {
    try {
      const signals = await storage.getSignalPatterns();
      assertLegacyDerivedAccess("signal:review");
      broadcastEvent("signal:update", { count: signals.length, signalType: "archive_pattern" });
      res.json({ ok: true, count: signals.length, signalType: "archive_pattern" });
    } catch (e) {
      console.error("[signals] Refresh error:", e);
      res.status(500).json({ error: "Failed to refresh archive patterns" });
    }
  };

  app.post("/api/signals/refresh", requireSignalReview, requireLegacyDerivedAccess("signal:review"), refreshSignalPatterns);
  app.post("/api/outbreaks/refresh", requireSignalReview, requireLegacyDerivedAccess("signal:review"), (req, res) => {
    res.setHeader("Warning", '299 - "Legacy route name; use /api/signals/refresh"');
    return refreshSignalPatterns(req, res);
  });

  app.get("/api/specialists", requireAtlasRead, async (_req, res) => {
    res.json(await storage.getSpecialists());
  });

  app.get("/api/leaderboard/:type", requireAtlasRead, async (req, res) => {
    res.json(await storage.getLeaderboard(routeParam(req.params.type)));
  });

  app.get("/api/case-studies", requireLegacyCaseRead, async (_req, res) => {
    res.json(await storage.getCaseStudies());
  });

  app.get("/api/vectors", requireAtlasRead, requireLegacyDerivedAccess("atlas:read"), async (_req, res) => {
    res.json(await storage.getVectors());
  });

  app.get("/api/vectors/:name/cases", requireLegacyCaseRead, async (req, res) => {
    try {
      const tag = decodeURIComponent(routeParam(req.params.name));
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 50);
      const matched = await storage.getCasesByTag(tag, limit);
      res.json(matched);
    } catch (e: any) {
      res.status(500).json({ message: "Failed to fetch vector cases" });
    }
  });

  app.get("/api/profile", requireAtlasRead, requireLegacyArchiveAccess("case:read"), async (_req, res) => {
    res.json(await storage.getUserProfile());
  });

  app.put("/api/profile", requireCaseWrite, async (req, res) => {
    try {
      const data = profileUpdateSchema.parse(req.body);
      const existingJson = await storage.getKV("user_profile_overrides");
      let existing: Record<string, any> = {};
      if (existingJson) {
        try { existing = JSON.parse(existingJson); } catch {}
      }
      const merged = { ...existing };
      if (data.displayName !== undefined) merged.displayName = data.displayName;
      if (data.specialty !== undefined) merged.specialty = data.specialty;
      if (data.country !== undefined) merged.country = data.country;
      if (data.institution !== undefined) merged.institution = data.institution;
      if (data.bio !== undefined) merged.bio = data.bio;
      if (data.responseTimeGoal !== undefined) merged.responseTimeGoal = data.responseTimeGoal;
      await storage.setKV("user_profile_overrides", JSON.stringify(merged));
      res.json(await storage.getUserProfile());
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/outcomes", requireLegacyCaseWrite, async (req, res) => {
    try {
      const context = getAtlasContext(req);
      const data = outcomeSubmissionSchema.parse(req.body);
      // Resolve the case id from the pseudonymous session ref when backfilling a
      // point-of-care trajectory (Co-Pilot never holds Atlas's generated id).
      let caseId = data.caseId ?? null;
      if (!caseId && data.sessionRef) {
        const row = await db.execute(sql`
          SELECT id FROM cases
          WHERE tenant_id = ${context.principal.tenantId}
            AND data_environment = ${context.dataEnvironment}
            AND session_ref = ${data.sessionRef}
          LIMIT 1
        `);
        caseId = (row.rows[0] as any)?.id ?? null;
      }
      if (!caseId) return res.status(404).json({ message: "Case not found for caseId/sessionRef" });
      const updated = await storage.updateCase(caseId, {
        resolved: true,
        dx: data.diagnosis,
        cracked: data.pivot,
        treatment: data.treatment,
        diagnosisTime: data.daysToResolution,
        outcome: "Resolved via outcome loop",
      });
      if (!updated) return res.status(404).json({ message: "Case not found" });
      generateCaseAlerts().catch(e => console.error("[matching] error:", e));
      storage.refreshCaseSimilarity(caseId).catch(e => console.error("[similarity] boost error:", e));

      // Diagnostic accuracy: compare platform suggestion against confirmed diagnosis
      (async () => {
        try {
          const caseRow = await db.execute(sql`
            SELECT platform_suggested_dx FROM cases
            WHERE id = ${caseId}
              AND tenant_id = ${context.principal.tenantId}
              AND data_environment = ${context.dataEnvironment}
          `);
          const suggestedDx: string | null = (caseRow.rows[0] as any)?.platform_suggested_dx || null;
          if (suggestedDx && data.diagnosis) {
            const wa = new Set(suggestedDx.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > 3));
            const wb = new Set(data.diagnosis.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > 3));
            let shared = 0;
            for (const w of wa) if (wb.has(w)) shared++;
            const union = new Set([...wa, ...wb]).size;
            const hit = union > 0 && shared / union >= 0.4;
            await db.execute(sql`
              UPDATE cases SET ontology = jsonb_set(
                COALESCE(ontology, '{}'::jsonb), '{platformHit}', ${hit}::text::jsonb
              ) WHERE id = ${caseId}
                AND tenant_id = ${context.principal.tenantId}
                AND data_environment = ${context.dataEnvironment}
            `);
          }
        } catch {}
      })();

      broadcastEvent("case:resolved", {
        id: caseId,
        tenantId: context.principal.tenantId,
        dataEnvironment: context.dataEnvironment,
      });
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/alerts/:id/confirm", requireSignalReview, async (req, res) => {
    try {
      const context = getAtlasContext(req);
      const id = routeParam(req.params.id);
      const revision = req.body?.evidenceRevision;
      if (revision !== undefined && (!Number.isInteger(revision) || revision < 1 || revision > 2147483647)) {
        return res.status(400).json({ message: "Invalid alert evidence revision" });
      }
      const updated = await db.execute(sql`
        UPDATE alerts SET confirmed = true
        WHERE id = ${id}
          AND tenant_id = ${context.principal.tenantId}
          AND data_environment = ${context.dataEnvironment}
          AND confirmed IS DISTINCT FROM true
          AND id NOT LIKE 'SYN-A-%'
          AND generated_active IS DISTINCT FROM false
          AND (generated_active IS NULL OR evidence_revision = ${revision ?? null})
      `);
      if (updated.rowCount !== 1) {
        return res.status(404).json({ message: "No alert available to confirm" });
      }
      broadcastEvent("alert:confirmed", {
        id,
        tenantId: context.principal.tenantId,
        dataEnvironment: context.dataEnvironment,
      });
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ message: "Could not confirm alert" });
    }
  });

  app.post("/api/consult/message", requireCaseRead, async (req, res) => {
    try {
      const data = consultMessageSchema.parse(req.body);
      const systemPrompt = data.systemContext || "You are an expert clinical AI consultant on the Cortexa Health platform. You help clinicians with differential diagnosis, suggest investigations, and discuss clinical reasoning. Be concise, evidence-based, and practical. Format your responses clearly with bullet points where appropriate.";
      const reply = await callClaude(data.messages, systemPrompt, 1024);
      res.json({ reply });
    } catch (e: any) {
      console.error("Consult error:", e);
      res.status(500).json({ message: "AI consultation error", error: e.message });
    }
  });

  // Denial-prevention review (Phase 2 / WS-2b). Thin clients (Co-pilot EMS, Epic-store
  // hospital app) post DE-IDENTIFIED encounter signals + a billing profile; the engine
  // returns documentation gaps, denial-risk scoring, code suggestions, and CDI queries.
  app.post("/api/denial/review", requireCaseRead, async (req, res) => {
    try {
      const body = req.body || {};
      const profile = body.profile;
      if (profile !== "ems" && profile !== "hospital") {
        return res.status(400).json({ message: "profile must be 'ems' or 'hospital'." });
      }
      const asStr = (v: unknown) => (typeof v === "string" ? v : undefined);
      const asStrArr = (v: unknown) =>
        Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : undefined;
      const input: DenialEncounterInput = {
        profile,
        payerId: asStr(body.payerId),
        chiefComplaint: asStr(body.chiefComplaint),
        primaryImpression: asStr(body.primaryImpression),
        narrativeText: asStr(body.narrativeText)?.slice(0, 50000),
        age: typeof body.age === "number" ? body.age : undefined,
        vitalsCaptured: asStrArr(body.vitalsCaptured),
        proceduresPerformed: asStrArr(body.proceduresPerformed),
        medicationsGiven: asStrArr(body.medicationsGiven),
        transportDestination: asStr(body.transportDestination),
        transported: typeof body.transported === "boolean" ? body.transported : undefined,
        allergyStatusDocumented:
          typeof body.allergyStatusDocumented === "boolean" ? body.allergyStatusDocumented : undefined,
      };
      res.json(reviewEncounter(input));
    } catch (error: any) {
      console.error("Denial review error:", error);
      res.status(500).json({ message: error?.message || "Denial review failed" });
    }
  });

  // List available payer rule configurations (for client selection).
  app.get("/api/denial/payers", requireCaseRead, (_req, res) => {
    res.json({ payers: listPayers() });
  });

  // RCM analytics (WS-2c): review a batch of de-identified encounters and return the
  // aggregate denial-risk summary (risk distribution, top findings, rework exposure).
  app.post("/api/denial/summary", requireCaseRead, async (req, res) => {
    try {
      const encounters = Array.isArray(req.body?.encounters) ? req.body.encounters.slice(0, 1000) : [];
      const perClaim = typeof req.body?.perClaimReworkCost === "number" ? req.body.perClaimReworkCost : undefined;
      const assessments = encounters.map((e: any) => reviewEncounter(coerceDenialInput(e)));
      res.json(summarizeAssessments(assessments, perClaim));
    } catch (error: any) {
      console.error("Denial summary error:", error);
      res.status(500).json({ message: error?.message || "Denial summary failed" });
    }
  });

  // RFI / appeal packaging (#14): review one encounter and return an attachable
  // documentation package (risk, gaps, CDI queries, summary text).
  app.post("/api/denial/package", requireCaseRead, async (req, res) => {
    try {
      const input = coerceDenialInput(req.body);
      res.json(buildDocumentationPackage(input, reviewEncounter(input)));
    } catch (error: any) {
      console.error("Denial package error:", error);
      res.status(500).json({ message: error?.message || "Denial package failed" });
    }
  });

  app.post("/api/differential", requireCaseRead, async (req, res) => {
    try {
      const data = differentialRequestSchema.parse(req.body);
      const prompt = `Clinical case narrative: "${data.narrative}". Demographics: ${data.demographics || data.ageRange || "unknown"} ${data.sex || ""}. Return ONLY a JSON array of top 4 differentials: [{"diagnosis":"string","confidence":number (0-100),"basis":"string (max 12 words)","urgency":"high|medium|low","pivot":"string (key confirmatory test, max 10 words)"}]. No other text.`;
      const reply = await callClaude(
        [{ role: "user", content: prompt }],
        "You are a clinical AI differential engine operating within the Cortexia Atlas ontology. Classify diagnoses by dx_type (COMMON/UNCOMMON/RARE/ULTRA_RARE). Check rare disease triggers: diagnostic odyssey >6mo, multi-system >=3 organs, unusual organism in sterile site, markedly elevated ferritin >10000. Return only valid JSON arrays.",
        800,
      );
      const clean = reply.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      res.json(parsed);
    } catch (e: any) {
      console.error("Differential error:", e);
      res.status(500).json({ message: "Differential generation error" });
    }
  });

  app.post("/api/ddx/generate", requireCaseRead, async (req, res) => {
    try {
      const { presentation, trajectory, mode } = req.body;
      if (!presentation || typeof presentation !== "string" || presentation.trim().length < 20) {
        return res.status(400).json({ message: "Provide a clinical presentation of at least 20 characters." });
      }
      try { assertLegacyModelInvocation("reasoning_shared"); }
      catch { return res.status(503).json({ message: "Model admission unavailable" }); }
      const exposures = exposureRecordSchema.optional().safeParse(req.body.exposures);
      if (!exposures.success) return res.status(400).json({ message: "Exposure history is not valid." });
      const exposureText = describeExposures(exposures.data);
      // Phase 3: trajectory-aware matching. When the caller passes the in-progress
      // decision trajectory, fold it into the embedded text so matching favours cases
      // whose management path resembles this one (not just the presentation).
      const trajectorySteps: any[] = Array.isArray(trajectory) ? trajectory : [];
      const trajectoryText = trajectorySteps
        .map((s: any) => `T+${s.tOffsetMin ?? 0}m [${s.tool ?? ""}] ${s.action ?? ""}`)
        .join("; ");
      const embedInput = (mode === "trajectory" && trajectoryText) ? `${presentation}\n${trajectoryText}${exposureText}` : `${presentation}${exposureText}`;

      let groundingCases: Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean; origin?: string | null; outcome?: string | null; diagnosisTime?: string | null; trajectorySteps?: Case["trajectorySteps"] }> = [];
      let vectorState: RetrievalMethodState = "not_ready";
      let textState: RetrievalMethodState = "not_attempted";
      const [litContext] = await Promise.all([
        fetchLiteratureContext(presentation, 3).catch(() => ""),
        (async () => {
          try {
            if (await storage.hasSearchableVectors()) {
              const vec = await embedText(embedInput, "query");
              groundingCases = await storage.searchCasesByVector(`[${vec.join(",")}]`, 6);
              vectorState = "succeeded";
            }
          } catch {
            vectorState = "failed";
          }
          // Text lookup is independent: an embedding/vector failure cannot skip it.
          if (groundingCases.length < 3) {
            try {
              const fts = await storage.searchCasesByText(presentation, 6);
              textState = "succeeded";
              const seen = new Set(groundingCases.map(c => c.id));
              for (const c of fts) {
                if (!seen.has(c.id)) { groundingCases.push(c); seen.add(c.id); }
                if (groundingCases.length >= 8) break;
              }
            } catch {
              textState = "failed";
            }
          }
        })(),
      ]);
      const grounding = summarizeCaseRetrieval(groundingCases.length, vectorState, textState);

      let corpusBlock = "";
      if (groundingCases.length > 0) {
        const lines = groundingCases.map((c, i) => {
          const tags = (c.tags || []).slice(0, 4).join(", ");
          return `Case ${i + 1} [${c.id} | ${c.flag} ${c.loc}]: ${c.symptoms}${c.dx ? ` → DIAGNOSIS: ${c.dx}` : ""}${c.cracked ? ` | PIVOT: ${c.cracked}` : ""}${c.pearl ? ` | PEARL: ${c.pearl}` : ""}${tags ? ` | TAGS: ${tags}` : ""}`;
        });
        corpusBlock = `\n\nCORTEXA CORPUS GROUNDING (${groundingCases.length} similar resolved cases from the global database — use these patterns to sharpen your differential and pivot):\n${lines.join("\n")}`;
      }

      const systemPrompt = `You are a world-class clinical diagnostic AI for Cortexa, a global clinical intelligence platform used by specialist physicians.

CORTEXIA ATLAS ONTOLOGY CONTEXT:
You operate within the Cortexia Atlas clinical ontology. Key object types: ClinicalCase (CCX), Presentation (PRS), Diagnosis (DXO).
Diagnosis classification: dx_type = COMMON | UNCOMMON | RARE | ULTRA_RARE. Disease categories: INFECTIOUS | AUTOIMMUNE | NEOPLASTIC | GENETIC | METABOLIC | NEUROLOGICAL | CARDIOVASCULAR | ENDOCRINE | HAEMATOLOGICAL | TOXICOLOGICAL | ENVIRONMENTAL | PSYCHIATRIC | MULTISYSTEM.
Rare disease triggers to check: diagnostic odyssey >6mo, >3 clinicians seen without dx, multi-system >=3 organ systems, markedly elevated ferritin >10000, unusual organism in sterile site, unexplained lactic acidosis, family history pattern, episodic with normal interictal periods.
Always consider rare and ultra-rare diagnoses when triggers are present. Disagreement and minority signals should be surfaced, not suppressed.

When given a clinical presentation, generate a structured differential diagnosis in JSON format only. No preamble, no markdown fences, just valid JSON.

Return this exact structure:
{
  "differential": [
    {
      "diagnosis": "Full diagnosis name",
      "category": "Disease category (e.g. Autoimmune, Infectious, Metabolic)",
      "confidence": 94,
      "rationale": "2-3 sentence clinical reasoning referencing specific findings mentioned",
      "keyTests": ["Specific test 1", "Specific test 2", "Specific test 3"]
    }
  ],
  "redFlags": ["Urgent finding or feature requiring immediate action"],
  "pivot": "One paragraph describing the single most important diagnostic pivot -- the test or finding that would definitively crack this case. Write as a senior clinician would speak.",
  "immediateActions": ["Specific action 1", "Action 2", "Action 3"]
}

Rules:
- Rank by confidence descending, max 5 differentials
- Be specific and clinical -- name exact tests (e.g. "Anti-NMDA receptor antibody panel in CSF and serum" not just "antibody test")
- Confidence should reflect genuine probability given the findings, not be uniformly high
- Red flags: only include genuinely urgent features, 0-4 items
- Immediate actions: 3-5 specific, actionable, prioritised steps
- Pivot: write this as the insight a senior consultant would offer -- the one thing that changes everything
- If corpus grounding cases are provided, reference their diagnostic pivots when relevant to this presentation
${DDX_EVIDENCE_RULES}`;

      const reply = await callClaude(
        [{ role: "user", content: `Clinical presentation: ${presentation}${exposureText}${litContext}${corpusBlock}` }],
        systemPrompt,
        DDX_MAX_TOKENS,
      );
      let parsed;
      try {
        parsed = JSON.parse(reply.replace(/```json|```/g, "").trim());
      } catch {
        parsed = JSON.parse(repairJson(reply));
      }
      // Retrieval finds similar cases without aligning their timelines to this encounter.
      parsed.similarTrajectories = groundingCases
        .filter((c) => Array.isArray(c.trajectorySteps) && c.trajectorySteps.length > 0)
        .slice(0, 5)
        .map((c) => ({
          caseId: c.id,
          dx: c.dx,
          cracked: c.cracked,
          outcome: c.outcome ?? null,
          daysToResolution: c.diagnosisTime ?? null,
          alignmentStatus: "not_assessed",
          recordedActions: c.trajectorySteps?.map(step => step?.action)
            .filter((action): action is string => typeof action === "string" && action.trim().length > 0)
            .slice(0, 6) ?? [],
          // Keep the legacy array for API consumers. No encounter-relative actions are available.
          nextActions: [],
        }));

      parsed.grounding = grounding;
      parsed.historyGaps = historyGaps(exposures.data);
      res.json(parsed);
    } catch (e: any) {
      console.error("DDx generate error:", e);
      res.status(500).json({ message: "Could not generate differential. Try again." });
    }
  });

  app.post("/api/ddx/panel-review", requireCaseRead, async (req, res) => {
    try {
      const { presentation } = req.body;
      if (!presentation || typeof presentation !== "string" || presentation.trim().length < 20) {
        return res.status(400).json({ message: "Provide a clinical presentation of at least 20 characters." });
      }
      const exposures = exposureRecordSchema.optional().safeParse(req.body.exposures);
      if (!exposures.success) return res.status(400).json({ message: "Exposure history is not valid." });
      const exposureText = describeExposures(exposures.data);

      // Fetch literature context in parallel with specialist calls
      const litContext = await fetchLiteratureContext(presentation, 3).catch(() => "");
      const userMsg = `Clinical presentation:\n\n${presentation}${exposureText}${litContext}`;

      // Launch all 8 specialists in parallel — each with an independent system prompt
      const specialistResults = await Promise.allSettled(
        SPECIALIST_CONFIGS.map(spec =>
          callClaude([{ role: "user", content: userMsg }], spec.system, 1000)
            .then(reply => {
              let parsed: any;
              try { parsed = JSON.parse(reply.replace(/```json|```/g, "").trim()); }
              catch { parsed = JSON.parse(repairJson(reply)); }
              return { specialist: spec.name, ...parsed };
            })
            .catch(() => ({
              specialist: spec.name, relevant: false, differential: null,
              keyQuestion: null, urgentTests: null,
            }))
        )
      );

      const panel = specialistResults.map(r =>
        r.status === "fulfilled" ? r.value : {
          specialist: "Unknown", relevant: false, differential: null,
          keyQuestion: null, urgentTests: null,
        }
      );

      // Normalise panel entries
      for (const p of panel) {
        if (typeof p.relevant !== "boolean") p.relevant = !!p.differential;
        if (p.differential && !Array.isArray(p.differential)) p.differential = null;
        if (p.urgentTests && !Array.isArray(p.urgentTests)) p.urgentTests = null;
      }

      // Synthesis call — receives all specialist outputs + original context
      const synthReply = await callClaude(
        [{
          role: "user",
          content: `Original presentation: ${presentation}${exposureText}${litContext}\n\nSpecialist assessments:\n${JSON.stringify(panel, null, 2)}`,
        }],
        SYNTHESIS_SYSTEM_PROMPT,
        2500,
      );

      let synthesis: any;
      try {
        const synthParsed = JSON.parse(synthReply.replace(/```json|```/g, "").trim());
        synthesis = synthParsed.synthesis || synthParsed;
      } catch {
        try {
          const synthParsed = JSON.parse(repairJson(synthReply));
          synthesis = synthParsed.synthesis || synthParsed;
        } catch {
          synthesis = {};
        }
      }

      if (!Array.isArray(synthesis.topDiagnoses)) synthesis.topDiagnoses = [];
      if (!Array.isArray(synthesis.immediateActions)) synthesis.immediateActions = [];
      if (!Array.isArray(synthesis.redFlags)) synthesis.redFlags = [];
      if (typeof synthesis.consensus !== "string") synthesis.consensus = "";
      if (typeof synthesis.panelDisagreement !== "string") synthesis.panelDisagreement = "";
      if (typeof synthesis.pivot !== "string") synthesis.pivot = "";

      res.json({ panel, synthesis });
    } catch (e: any) {
      console.error("Panel review error:", e);
      res.status(500).json({ message: "Could not convene panel. Try again." });
    }
  });

  // Bayesian DDx refinement — update differential posteriors given new findings
  app.post("/api/ddx/refine", requireCaseRead, async (req, res) => {
    try {
      const { ddxRefineSchema } = await import("@shared/schema");
      const data = ddxRefineSchema.parse(req.body);
      const priorJson = JSON.stringify(data.priorDifferential, null, 2);
      const reply = await callClaude(
        [{
          role: "user",
          content: `Original presentation: ${data.presentation}\n\nNew clinical findings: ${data.newFindings}\n\nPrior differential:\n${priorJson}`,
        }],
        BAYESIAN_REFINE_SYSTEM_PROMPT,
        1800,
      );
      let parsed: any;
      try { parsed = JSON.parse(reply.replace(/```json|```/g, "").trim()); }
      catch { parsed = JSON.parse(repairJson(reply)); }
      if (!Array.isArray(parsed.differential)) parsed.differential = [];
      if (typeof parsed.refinementNotes !== "string") parsed.refinementNotes = "";
      if (typeof parsed.pivot !== "string") parsed.pivot = "";
      if (!Array.isArray(parsed.redFlags)) parsed.redFlags = [];
      res.json(parsed);
    } catch (e: any) {
      console.error("DDx refine error:", e);
      res.status(400).json({ message: e.message || "Could not refine differential." });
    }
  });

  // Streaming DDx — same corpus grounding as /api/ddx/generate but streamed token-by-token
  app.post("/api/ddx/stream", requireCaseRead, async (req, res) => {
    const { presentation } = req.body;
    if (!presentation || typeof presentation !== "string" || presentation.trim().length < 20) {
      return res.status(400).json({ message: "Provide a clinical presentation of at least 20 characters." });
    }

    try { assertLegacyModelInvocation("ddx_stream"); }
    catch { return res.status(503).json({ message: "Model admission unavailable" }); }
    const exposures = exposureRecordSchema.optional().safeParse(req.body.exposures);
    if (!exposures.success) return res.status(400).json({ message: "Exposure history is not valid." });
    const exposureText = describeExposures(exposures.data);
    let groundingCases: Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }> = [];
    let vectorState: RetrievalMethodState = "not_ready";
    let textState: RetrievalMethodState = "not_attempted";
    const [litContext] = await Promise.all([
      fetchLiteratureContext(presentation, 3).catch(() => ""),
      (async () => {
        try {
          if (await storage.hasSearchableVectors()) {
            const vec = await embedText(`${presentation}${exposureText}`, "query");
            groundingCases = await storage.searchCasesByVector(`[${vec.join(",")}]`, 6);
            vectorState = "succeeded";
          }
        } catch {
          vectorState = "failed";
        }
        // Text lookup is independent: an embedding/vector failure cannot skip it.
        if (groundingCases.length < 3) {
          try {
            const fts = await storage.searchCasesByText(presentation, 6);
            textState = "succeeded";
            const seen = new Set(groundingCases.map(c => c.id));
            for (const c of fts) {
              if (!seen.has(c.id)) { groundingCases.push(c); seen.add(c.id); }
              if (groundingCases.length >= 8) break;
            }
          } catch {
            textState = "failed";
          }
        }
      })(),
    ]);
    const grounding = summarizeCaseRetrieval(groundingCases.length, vectorState, textState);

    let corpusBlock = "";
    if (groundingCases.length > 0) {
      const lines = groundingCases.map((c, i) => {
        const tags = (c.tags || []).slice(0, 4).join(", ");
        return `Case ${i + 1} [${c.id} | ${c.flag} ${c.loc}]: ${c.symptoms}${c.dx ? ` → DIAGNOSIS: ${c.dx}` : ""}${c.cracked ? ` | PIVOT: ${c.cracked}` : ""}${c.pearl ? ` | PEARL: ${c.pearl}` : ""}${tags ? ` | TAGS: ${tags}` : ""}`;
      });
      corpusBlock = `\n\nCORTEXA CORPUS GROUNDING (${groundingCases.length} similar resolved cases):\n${lines.join("\n")}`;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    try {
      res.write(`data: ${JSON.stringify({ grounding, historyGaps: historyGaps(exposures.data) })}\n\n`);
      assertLegacyModelInvocation("ddx_stream");
      const stream = anthropic.messages.stream({
        model: LEGACY_REASONING_MODEL,
        max_tokens: DDX_MAX_TOKENS,
        system: DDX_STREAM_SYSTEM,
        messages: [{ role: "user", content: `Clinical presentation: ${presentation}${exposureText}${litContext}${corpusBlock}` }],
      });

      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (e: any) {
      if (!res.headersSent) {
        res.status(500).json({ message: "Stream error" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Model stream unavailable" })}\n\n`);
        res.end();
      }
    }
  });


  app.post("/api/pivot-suggestions", requireCaseRead, async (req, res) => {
    try {
      const { caseId, symptoms, diagnosis, pivot } = req.body;
      const prompt = `A clinician is closing the outcome loop on a medical case.
Case ID: ${caseId}
Symptoms: ${symptoms || "Unknown"}
Final Diagnosis: ${diagnosis || "Not yet provided"}
Diagnostic Pivot: ${pivot || "Not yet provided"}

Generate 3-4 AI pivot suggestions analyzing why this case was diagnostically challenging and what key learning points emerge. Also generate one clinical pearl.

Return ONLY valid JSON in this format:
{
  "pivots": [
    {"num": 1, "text": "string describing a pivot insight (max 30 words)"},
    {"num": 2, "text": "string"},
    {"num": 3, "text": "string"}
  ],
  "pearl": "A concise clinical pearl learned from this case (max 40 words)"
}`;
      const reply = await callClaude(
        [{ role: "user", content: prompt }],
        "You are a clinical AI analyzing diagnostic pivots for case closure. Return only valid JSON.",
        600,
      );
      const clean = reply.replace(/```json|```/g, "").trim();
      res.json(JSON.parse(clean));
    } catch (e: any) {
      console.error("Pivot suggestions error:", e);
      res.status(500).json({ message: "Pivot suggestion generation error" });
    }
  });

  app.post("/api/image-analysis", requireCaseRead, async (req, res) => {
    try {
      const { markers, modality, caseContext } = req.body;
      const markerDesc = markers?.length > 0
        ? `${markers.length} regions of interest marked at positions: ${markers.map((m: any) => `(${Math.round(m.x)},${Math.round(m.y)})`).join(", ")}.`
        : "No specific regions marked.";
      const prompt = `Analyze this ${modality || "MRI"} for ${caseContext || "a clinical case"}. ${markerDesc} Provide AI findings as JSON: {"findings":["string","string","string"],"concern_level":"low|moderate|high|critical","recommendation":"string","differential_imaging":["string","string"]}`;
      const reply = await callClaude(
        [{ role: "user", content: prompt }],
        "You are a neuroradiology AI assistant. Analyze imaging findings. Return only valid JSON.",
        600,
      );
      const clean = reply.replace(/```json|```/g, "").trim();
      res.json(JSON.parse(clean));
    } catch (e: any) {
      console.error("Image analysis error:", e);
      res.status(500).json({ message: "Image analysis error" });
    }
  });

  app.get("/api/sourcer/search", requireAtlasRead, async (req, res) => {
    try {
      const query = req.query.query as string;
      const maxResults = parseInt(req.query.maxResults as string) || 8;
      if (!query) return res.status(400).json({ message: "query parameter required" });
      res.json(await searchPubMed(query, maxResults));
    } catch (e: any) {
      console.error("PubMed search error:", e);
      res.status(500).json({ message: "PubMed search error" });
    }
  });

  app.get("/api/sourcer/abstract/:pmid", requireAtlasRead, async (req, res) => {
    try {
      const { pmid } = req.params;
      const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${pmid}&rettype=abstract&retmode=text`;
      const fetchRes = await fetch(url);
      if (!fetchRes.ok) return res.status(502).json({ message: "PubMed abstract unavailable" });
      const text = await fetchRes.text();
      const match = text.match(/(?:Abstract|ABSTRACT)\s*\n+([\s\S]+?)(?:\n\n(?:PMID|Copyright|DOI|©)|$)/i);
      const abstract = match ? match[1].trim().slice(0, 2000) : text.trim().slice(0, 1500);
      res.json({ abstract });
    } catch (e: any) {
      console.error("Abstract fetch error:", e);
      res.status(500).json({ message: "Abstract fetch error" });
    }
  });

  const EXTRACTION_SYSTEM = EXTRACTION_SYSTEM_PROMPT;

  app.post("/api/sourcer/extract", requireCaseWrite, async (req, res) => {
    try {
      const { article, specialty } = req.body;
      if (!article?.title) return res.status(400).json({ message: "article with title required" });
      const runtimeInfo = getRuntimeInfo();

      if (!hasSufficientClinicalContent(article.abstract)) {
        return res.status(200).json(
          buildMetadataOnlyLiteratureRecord(article, runtimeInfo.dataEnvironment),
        );
      }

      const caseId = `SY-${Math.floor(1000 + Math.random() * 9000)}`;
      const prompt = `Extract this case report into Cortexa format JSON.

ARTICLE:
Title: ${article.title}
Authors: ${article.authors || "Unknown"}
Journal: ${article.journal || "Unknown"} (${article.pubDate || "Unknown"})
Abstract: ${article.abstract}

TARGET SPECIALTY: ${specialty || "General"}

Return ONLY this JSON structure (no markdown):
{
  "id": "${caseId}",
  "title": "string -- clean descriptive title (not the journal title verbatim, rewrite clinically)",
  "symptoms": "Symptom 1, Symptom 2, Symptom 3",
  "tags": ["TAG1", "TAG2"],
  "specialty": "${specialty || "General"}",
  "loc": "City, Country (from case, not authors institution)",
  "country": "Country name",
  "flag": "XX (2-letter ISO country code, e.g. GB, NG, JP, BR)",
  "resolved": true,
  "dx": "Final confirmed diagnosis",
  "cracked": "The SPECIFIC test, finding, or clinical insight that confirmed the diagnosis -- be concrete and precise, 1-2 sentences",
  "crackedBy": "Dr. [First Author Last Name]",
  "crackedBySpec": "${specialty || "General"} -- [Institution if mentioned]",
  "diagnosisTime": null,
  "keyMarker": "The key lab value, imaging finding, or test result that was definitive",
  "response": "Treatment that worked (drug name + dose if available)",
  "outcome": "Full recovery | Significant improvement | Partial improvement | Stabilised | Deceased",
  "presentation": "2-3 sentence clinical narrative: age, sex, presenting complaint, timeline, key exam findings, what was tried",
  "differential": [
    {"num": "01", "name": "First diagnosis considered", "status": "ruled-out"},
    {"num": "02", "name": "Second diagnosis considered", "status": "ruled-out"},
    {"num": "03", "name": "Final confirmed diagnosis", "status": "final"}
  ],
  "pearl": "One specific actionable clinical teaching point from this case -- what should a clinician remember?",
  "treatment": "Full treatment plan including drug, dose, duration if available",
  "followUp": null,
  "pivot": "Same as cracked -- 1-2 sentence description of the diagnostic pivot",
  "exposures": [{"category": "medication|supplement|substance|diet|water|animal|occupation|environment|travel|residence|contact|family_history|event|timing", "state": "present|absent", "detail": "what the article says, required when present"}],
  "authorSpec": "${specialty || "General"}",
  "emoji": "XX (2-letter specialty abbreviation like NR, ID, GN, RM, HM, ON)"
}`;

      const reply = await callClaude(
        [{ role: "user", content: prompt }],
        EXTRACTION_SYSTEM,
        1200,
      );
      const clean = reply.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      parsed.exposureRecord = exposuresFromExtraction(parsed.exposures);
      delete parsed.exposures;
      parsed.source = typeof article.source === "string" ? article.source.trim() || undefined : undefined;
      parsed.pmid = article.pmid;
      parsed.sourceUrl = article.url;
      parsed.sourceAuthors = article.authors;
      parsed.sourceJournal = article.journal;
      parsed.sourcePubDate = article.pubDate;
      parsed.pubDate = article.pubDate; // A model cannot invent a second publication date.
      parsed.recordType = "clinical_case_extraction";
      parsed.dataEnvironment = runtimeInfo.dataEnvironment;
      parsed.synthetic =
        runtimeInfo.dataEnvironment === "demo" ||
        runtimeInfo.dataEnvironment === "synthetic_validation";
      parsed.clinicalMatchingEligible = true;
      parsed.modelEvaluationEligible = false;
      // An extraction model cannot supply source-rights authority. The current
      // literature transport has no verified per-article license adapter.
      parsed.license = "UNKNOWN";
      res.json(parsed);
    } catch (e: any) {
      console.error("Extraction error:", e);
      res.status(500).json({ message: "Case extraction error" });
    }
  });

  app.post("/api/sourcer/import", requireAdministration, requireLegacyArchiveAccess("administration:manage"), async (req, res) => {
    try {
      const cases = req.body?.cases;
      if (!Array.isArray(cases) || !cases.length) return res.status(400).json({ message: "cases array required" });
      if (cases.length > 50) return res.status(400).json({ message: "Maximum 50 cases per import batch" });

      // Mandatory minimum, independent of the legacy opt-in flag. This checks
      // declared labels, not verified source rights or clinical eligibility.
      const importRuntime = getRuntimeInfo();
      const plan = planLegacyImport(cases, importRuntime.dataEnvironment);
      const entries: SourceImportEntry[] = [];
      const ingestedAt = new Date().toISOString();
      for (const c of plan.accepted) {
        const sourceProvenance = buildManualSourceProvenance(c, ingestedAt);
        const newCase: Case = {
          id: c.id,
          flag: c.flag || "XX",
          loc: c.loc || "Unknown",
          country: c.country || "Unknown",
          symptoms: typeof c.symptoms === "string" ? c.symptoms : (c.symptoms || []).join(", "),
          tags: c.tags || [],
          resolved: c.resolved,
          dx: c.dx || null,
          cracked: c.cracked || null,
          crackedBy: c.crackedBy || null,
          crackedBySpec: c.crackedBySpec || null,
          diagnosisTime: c.diagnosisTime || null,
          dxDate: c.date || null,
          keyMarker: c.keyMarker || null,
          response: c.response || null,
          differential: c.differential || [],
          presentation: c.presentation || null,
          pearl: c.pearl || null,
          treatment: c.treatment || null,
          outcome: c.outcome || null,
          followUp: c.followUp || null,
          experts: [],
          timeline: [
            { label: "Reported publication", time: sourceProvenance.publication.value ?? "Unknown", done: sourceProvenance.publication.state === "reported" },
            { label: "Imported to Cortexa", time: ingestedAt, done: true },
          ],
          source: sourceProvenance.sourceName ?? undefined,
          pmid: c.pmid || undefined,
          sourceUrl: c.sourceUrl || undefined,
          sourceAuthors: c.sourceAuthors || c.authors || undefined,
          sourceJournal: c.sourceJournal || c.journal || undefined,
          sourcePubDate: sourceProvenance.publication.value ?? undefined,
          sourceProvenance,
          importedAt: ingestedAt,
          license: c.license || "UNKNOWN",
          exposureRecord: exposuresFromExtraction(c.exposureRecord),
        };
        let study: CaseStudy | undefined;
        if (c.resolved && c.pivot) {
          study = {
            id: `CS-${crypto.randomBytes(8).toString("hex")}`,
            flag: newCase.flag,
            loc: newCase.loc,
            specialty: c.specialty || "General",
            title: c.title || newCase.symptoms,
            pivot: c.pivot || c.cracked || "",
            author: c.crackedBy || "Unknown",
            authorSpec: c.authorSpec || c.crackedBySpec || c.specialty || "",
            date: sourceProvenance.publication.value ?? "Unknown",
            sourceProvenance,
            emoji: c.emoji || "CS",
            tags: c.tags || [],
            source: sourceProvenance.sourceName ?? undefined,
            pmid: c.pmid || undefined,
            sourceUrl: c.sourceUrl || undefined,
          };
        }
        entries.push({ case: newCase, study });
      }
      // Only publish results/refreshes after every admitted case and study commits.
      const { imported, duplicateCount, conflictCount } = await storage.importSourceBatch(entries);

      const { totalCases, totalStudies } = await storage.getSourceImportTotals();
      if (imported.length > 0) {
        indexNewCases(imported).catch(() => console.error("[case-index] import refresh failed"));
        broadcastEvent("case:new", { count: imported.length });
      }
      res.json({
        policyVersion: IMPORT_ADMISSION_POLICY,
        provenance: countSourceProvenance(entries.filter(e => imported.includes(e.case.id)).filter((e, i, all) => all.findIndex(a => a.case.id === e.case.id) === i).map(e => e.case.sourceProvenance!)),
        submittedCount: cases.length,
        imported,
        count: imported.length,
        duplicateCount,
        conflictCount,
        rejectedLicense: plan.rejectedLicense,
        rejectedMetadataOnly: plan.rejectedMetadataOnly,
        rejectedSynthetic: plan.rejectedSynthetic,
        rejectedMalformed: plan.rejectedMalformed,
        totalCases,
        totalStudies,
      });

      if (imported.length > 0 && !ontologyEnrichmentRunning) {
        (async () => {
          for (const caseId of imported) {
            try {
              const c = await storage.getCase(caseId);
              if (c && !c.ontology) {
                const ontology = await enrichCaseOntology(c);
                if (ontology) {
                  await storage.updateCase(c.id, { ontology } as any);
                  console.log(`[ontology] Auto-enriched imported case ${c.id}`);
                }
              }
            } catch (err: any) {
              console.error(`[ontology] Auto-enrich error for ${caseId}:`, err.message?.slice(0, 150));
            }
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        })();
      }
    } catch (e: any) {
      console.error("[sourcer] import failed");
      res.status(500).json({ message: "Import status unavailable. Refresh the corpus before retrying." });
    }
  });

  app.get("/api/sourcer/europepmc/search", requireAtlasRead, async (req, res) => {
    try {
      const query = req.query.query as string;
      const maxResults = parseInt(req.query.maxResults as string) || 8;
      if (!query) return res.status(400).json({ message: "query parameter required" });
      res.json(await searchEuropePMC(query, maxResults));
    } catch (e: any) {
      console.error("Europe PMC search error:", e);
      res.status(500).json({ message: "Europe PMC search error" });
    }
  });

  app.get("/api/sourcer/europepmc/abstract/:source/:id", requireAtlasRead, async (req, res) => {
    try {
      const { source, id } = req.params;
      const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:${id} AND SRC:${source}&format=json&resultType=core`;
      const fetchRes = await fetch(url);
      if (!fetchRes.ok) return res.status(502).json({ message: "Europe PMC abstract unavailable" });
      const data = await fetchRes.json() as any;
      const result = data.resultList?.result?.[0];
      const abstract = result?.abstractText || "";
      res.json({ abstract: abstract.slice(0, 2000) });
    } catch (e: any) {
      console.error("Europe PMC abstract error:", e);
      res.status(500).json({ message: "Europe PMC abstract error" });
    }
  });

  app.get("/api/sourcer/openalex/search", requireAtlasRead, async (req, res) => {
    try {
      const query = req.query.query as string;
      const maxResults = parseInt(req.query.maxResults as string) || 8;
      if (!query) return res.status(400).json({ message: "query parameter required" });
      res.json(await searchOpenAlex(query, maxResults));
    } catch (e: any) {
      console.error("OpenAlex search error:", e);
      res.status(500).json({ message: "OpenAlex search error" });
    }
  });

  app.get("/api/sourcer/semanticscholar/search", requireAtlasRead, async (req, res) => {
    try {
      const query = req.query.query as string;
      const maxResults = parseInt(req.query.maxResults as string) || 8;
      if (!query) return res.status(400).json({ message: "query parameter required" });
      res.json(await searchSemanticScholar(query, maxResults));
    } catch (e: any) {
      console.error("Semantic Scholar search error:", e);
      res.status(500).json({ message: "Semantic Scholar search error" });
    }
  });

  app.get("/api/sourcer/crossref/search", requireAtlasRead, async (req, res) => {
    try {
      const query = req.query.query as string;
      const maxResults = parseInt(req.query.maxResults as string) || 8;
      if (!query) return res.status(400).json({ message: "query parameter required" });
      res.json(await searchCrossRef(query, maxResults));
    } catch (e: any) {
      console.error("CrossRef search error:", e);
      res.status(500).json({ message: "CrossRef search error" });
    }
  });

  app.get("/api/sourcer/who/search", requireAtlasRead, async (req, res) => {
    try {
      const query = req.query.query as string;
      const maxResults = parseInt(req.query.maxResults as string) || 8;
      if (!query) return res.status(400).json({ message: "query parameter required" });
      res.json(await searchWHO(query, maxResults));
    } catch (e: any) {
      console.error("WHO DON search error:", e);
      res.status(500).json({ message: "WHO DON search error" });
    }
  });

  app.get("/api/stats/aggregate", requireAtlasRead, requireLegacyDerivedAccess("atlas:read"), async (_req, res) => {
    try {
      const stats = await storage.getAggregateStats();
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ message: "Stats error" });
    }
  });

  app.get("/api/stats/ingestion", requireAdministration, requireLegacyDerivedAccess("administration:manage"), async (_req, res) => {
    try {
      const caseCount = await storage.getCaseCount();
      const queryIndex = await storage.getKV("bulkQueryIndex");
      assertLegacyDerivedAccess("administration:manage");
      const target = ingestionState.target;
      const status = ingestionState.status;
      const progress = Math.min(100, Math.round((caseCount / target) * 100));
      res.json({
        caseCount,
        target,
        status,
        progress,
        queryIndex: queryIndex ? parseInt(queryIndex) : 0,
        totalQueries: 150,
      });
    } catch (e: any) {
      res.status(500).json({ message: "Ingestion stats error" });
    }
  });

  app.post("/api/sourcer/bulk-pull", requireAdministration, async (req, res) => {
    try {
      const { query, maxPerSource = 10 } = req.body;
      if (!query) return res.status(400).json({ message: "query required" });

      const cappedMax = Math.min(maxPerSource, 25);

      const fetchers = [
        { name: "PubMed", fn: () => searchPubMed(query, cappedMax) },
        { name: "Europe PMC", fn: () => searchEuropePMC(query, cappedMax) },
        { name: "OpenAlex", fn: () => searchOpenAlex(query, cappedMax) },
        { name: "Semantic Scholar", fn: () => searchSemanticScholar(query, cappedMax) },
        { name: "CrossRef", fn: () => searchCrossRef(query, cappedMax) },
        { name: "WHO DON", fn: () => searchWHO(query, cappedMax) },
      ];

      const results = await Promise.allSettled(fetchers.map(f => f.fn().catch(() => [])));

      const allArticles: any[] = [];
      const breakdown: Record<string, number> = {};
      const seenTitles = new Set<string>();
      const seenPmids = new Set<string>();

      for (let i = 0; i < fetchers.length; i++) {
        const r = results[i];
        const name = fetchers[i].name;
        const articles = r.status === "fulfilled" ? (r.value || []) : [];
        let count = 0;
        for (const a of articles) {
          const normTitle = (a.title || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80);
          const normPmid = a.pmid || "";
          if (normTitle && seenTitles.has(normTitle)) continue;
          if (normPmid && normPmid.length > 3 && seenPmids.has(normPmid)) continue;
          if (normTitle) seenTitles.add(normTitle);
          if (normPmid && normPmid.length > 3) seenPmids.add(normPmid);
          allArticles.push(a);
          count++;
        }
        breakdown[name] = count;
      }

      const capped = allArticles.slice(0, 100);
      res.json({ articles: capped, total: capped.length, breakdown });
    } catch (e: any) {
      console.error("Bulk pull error:", e);
      res.status(500).json({ message: "Bulk pull error" });
    }
  });

  const ONTOLOGY_ENRICHMENT_PROMPT = `You are the Cortexia Atlas Clinical Ontology Indexer. Your role is to analyze a clinical case and extract structured ontology metadata according to the Cortexia Atlas schema.

OBJECT MODEL:
The Cortexia Atlas indexes every clinical case into semantic objects: ClinicalCase (CCX), Presentation (PRS), Diagnosis (DXO). You are extracting the DXO and PRS metadata for archival indexing.

DIAGNOSIS OBJECT FIELDS:
- dx_type: COMMON | UNCOMMON | RARE | ULTRA_RARE | UNDIAGNOSED | WORKING
  Use RARE for conditions with prevalence <1/2000. ULTRA_RARE for <1/100,000. UNCOMMON for conditions that most generalists see <5 times in a career.
- disease_category: Array from [INFECTIOUS, AUTOIMMUNE, NEOPLASTIC, GENETIC, METABOLIC, NEUROLOGICAL, CARDIOVASCULAR, ENDOCRINE, HAEMATOLOGICAL, TOXICOLOGICAL, ENVIRONMENTAL, PSYCHIATRIC, MULTISYSTEM, OTHER]
- icd10_code: ICD-10-CM code (e.g. "E83.01" for Wilson disease). Use the most specific code available.
- icd11_code: ICD-11 code if known, else null
- orphanet_id: Orphanet identifier for rare/ultra-rare diseases (e.g. "ORPHA:905"). null if not rare.
- omim_id: OMIM number for genetic conditions (e.g. "277900"). null if not genetic.
- snomed_ct_concept: SNOMED CT concept name (not code) for the diagnosis
- confidence_level: CONFIRMED | PROBABLE | POSSIBLE | WORKING | EXCLUDED
- confidence_score: Float 0.0-1.0 based on evidence strength in the case

CASE TEMPORAL FIELDS:
- diagnostic_odyssey_duration_days: Days from first symptom to diagnosis. null if unknown.
- clinicians_seen_prior: Number of clinicians consulted before diagnosis. null if unknown.
- illness_duration_category: ACUTE (<14d) | SUBACUTE (14-90d) | CHRONIC (>90d) | RELAPSING_REMITTING | PROGRESSIVE
- trajectory: IMPROVING | STABLE | DETERIORATING | FLUCTUATING | RESOLVED | DECEASED | UNKNOWN

PATIENT CONTEXT:
- age_range: NEONATE | INFANT | TODDLER | CHILD | ADOLESCENT | YOUNG_ADULT | ADULT | OLDER_ADULT | ELDERLY. null if unknown.
- biological_sex: MALE | FEMALE | NOT_RECORDED. null if unknown.

RARE DISEASE TRIGGERS (check ALL that apply):
- DIAGNOSTIC_ODYSSEY_>6MO: Diagnosis took >6 months
- MULTIPLE_CLINICIANS_>3: >3 clinicians seen without diagnosis
- MULTI_SYSTEM_>=3: 3+ unrelated organ systems involved
- NOVEL_PRESENTATION: Atypical presentation for the diagnosis
- FAMILY_HISTORY_PATTERN: Hereditary pattern evident
- EPISODIC_WITH_NORMAL_INTERICTAL: Recurrent episodes with normal intervals
- MARKEDLY_ELEVATED_FERRITIN: Ferritin >10,000
- UNUSUAL_ORGANISM_STERILE_SITE: Opportunistic infection
- UNEXPLAINED_LACTIC_ACIDOSIS: Lactate >5 without clear cause
Return empty array if none apply.

CLINICAL SIGNAL FIELDS:
- key_symptom_clusters: Array of the 3-5 most diagnostically significant symptom groupings (e.g. ["ascending weakness + areflexia", "albuminocytologic dissociation"])
- key_labs_flags: Array of significant lab/investigation flags (e.g. ["PANCYTOPAENIA", "ANION_GAP", "ANA_POSITIVE_SPECKLED"])
- misdiagnoses_prior: Array of diagnoses previously assigned then excluded. Empty array if none mentioned.

META:
- teaching_case_flag: true if the case demonstrates a classic diagnostic pivot, rare disease recognition, or important clinical pearl
- data_quality_score: Float 0.0-1.0 assessing completeness of clinical information in the source case

CRITICAL RULES:
1. Return ONLY valid JSON - no markdown, no preamble
2. Use null for genuinely unknown fields - never fabricate
3. Be precise with ICD-10 codes - use the most specific code
4. For orphanet_id, only populate for diseases actually in Orphanet
5. teaching_case_flag should be true for ~30% of cases - those with clear diagnostic pivots or rare disease recognition
6. data_quality_score reflects the SOURCE data quality, not your enrichment quality`;

  async function enrichCaseOntology(c: Case): Promise<CaseOntology | null> {
    try {
      const caseContext = [
        `Case ID: ${c.id}`,
        `Location: ${c.loc}, ${c.country}`,
        `Diagnosis: ${c.dx || "Unknown"}`,
        `Symptoms: ${c.symptoms}`,
        c.presentation ? `Presentation: ${c.presentation}` : null,
        c.cracked ? `Diagnostic Pivot: ${c.cracked}` : null,
        c.pearl ? `Clinical Pearl: ${c.pearl}` : null,
        c.treatment ? `Treatment: ${c.treatment}` : null,
        c.outcome ? `Outcome: ${c.outcome}` : null,
        c.keyMarker ? `Key Marker: ${c.keyMarker}` : null,
        c.tags?.length ? `Tags: ${c.tags.join(", ")}` : null,
        c.differential?.length ? `Differential: ${c.differential.map(d => d.name).join(", ")}` : null,
        c.resolved ? "Status: Resolved" : "Status: Open/Ongoing",
      ].filter(Boolean).join("\n");

      const result = await callClaude(
        [{ role: "user", content: `Analyze this clinical case and extract the Cortexia Atlas ontology metadata:\n\n${caseContext}` }],
        ONTOLOGY_ENRICHMENT_PROMPT,
        1200
      );

      let cleaned = result.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
      }

      const raw = JSON.parse(cleaned);
      const dx = raw.dx || raw.diagnosis || {};
      const prs = raw.prs || raw.presentation || raw.case_temporal || {};
      const meta = raw.meta || {};
      const patient = raw.patient_context || raw.patient || {};
      const triggers = raw.rare_disease_triggers || raw.triggers || {};

      const parsed: CaseOntology = {
        dx_type: dx.dx_type || raw.dx_type || "COMMON",
        disease_category: dx.disease_category || raw.disease_category || [],
        icd10_code: dx.icd10_code || raw.icd10_code || null,
        icd11_code: dx.icd11_code || raw.icd11_code || null,
        orphanet_id: dx.orphanet_id || raw.orphanet_id || null,
        omim_id: dx.omim_id || raw.omim_id || null,
        snomed_ct_concept: dx.snomed_ct_concept || raw.snomed_ct_concept || null,
        confidence_level: dx.confidence_level || raw.confidence_level || "PROBABLE",
        confidence_score: typeof (dx.confidence_score ?? raw.confidence_score) === "number" ? (dx.confidence_score ?? raw.confidence_score) : 0.5,
        diagnostic_odyssey_duration_days: prs.diagnostic_odyssey_duration_days ?? raw.diagnostic_odyssey_duration_days ?? null,
        clinicians_seen_prior: prs.clinicians_seen_prior ?? raw.clinicians_seen_prior ?? null,
        misdiagnoses_prior: prs.misdiagnoses_prior || raw.misdiagnoses_prior || [],
        rare_disease_triggers: (Array.isArray(triggers) ? triggers : raw.rare_disease_triggers) || [],
        age_range: patient.age_range || prs.age_range || raw.age_range || null,
        biological_sex: patient.biological_sex || prs.biological_sex || raw.biological_sex || null,
        illness_duration_category: prs.illness_duration_category || raw.illness_duration_category || null,
        trajectory: prs.trajectory || raw.trajectory || null,
        key_symptom_clusters: prs.key_symptom_clusters || raw.key_symptom_clusters || [],
        key_labs_flags: prs.key_labs_flags || raw.key_labs_flags || [],
        teaching_case_flag: meta.teaching_case_flag ?? raw.teaching_case_flag ?? false,
        data_quality_score: typeof (meta.data_quality_score ?? raw.data_quality_score) === "number" ? (meta.data_quality_score ?? raw.data_quality_score) : 0.5,
        enriched_at: new Date().toISOString(),
      };

      if (!Array.isArray(parsed.disease_category)) parsed.disease_category = parsed.disease_category ? [parsed.disease_category as any] : [];
      if (!Array.isArray(parsed.misdiagnoses_prior)) parsed.misdiagnoses_prior = [];
      if (!Array.isArray(parsed.rare_disease_triggers)) parsed.rare_disease_triggers = [];
      if (!Array.isArray(parsed.key_symptom_clusters)) parsed.key_symptom_clusters = [];
      if (!Array.isArray(parsed.key_labs_flags)) parsed.key_labs_flags = [];
      parsed.confidence_score = Math.max(0, Math.min(1, parsed.confidence_score));
      parsed.data_quality_score = Math.max(0, Math.min(1, parsed.data_quality_score));
      const VALID_DX_TYPES = ["COMMON", "UNCOMMON", "RARE", "ULTRA_RARE", "UNDIAGNOSED", "WORKING"];
      if (!VALID_DX_TYPES.includes(parsed.dx_type)) parsed.dx_type = "COMMON";
      const VALID_CONF = ["CONFIRMED", "PROBABLE", "POSSIBLE", "WORKING", "EXCLUDED"];
      if (!VALID_CONF.includes(parsed.confidence_level)) parsed.confidence_level = "PROBABLE";

      return parsed;
    } catch (err: any) {
      console.error(`[ontology] Error enriching ${c.id}:`, err.message?.slice(0, 200));
      return null;
    }
  }

  let ontologyEnrichmentRunning = false;
  let ontologyProgress = { processed: 0, total: 0, errors: 0, running: false };

  app.get("/api/ontology/status", requireAtlasRead, (_req, res) => {
    res.json(ontologyProgress);
  });

  app.post("/api/ontology/enrich-all", requireAdministration, async (_req, res) => {
    if (ontologyEnrichmentRunning) {
      return res.status(409).json({ message: "Enrichment already running", progress: ontologyProgress });
    }

    ontologyEnrichmentRunning = true;
    let unenrichedIds: string[];
    try {
      unenrichedIds = await storage.getUnenrichedCaseIds(5000);
    } catch (err) {
      ontologyEnrichmentRunning = false;
      return res.status(500).json({ message: "Failed to load cases" });
    }
    ontologyProgress = { processed: 0, total: unenrichedIds.length, errors: 0, running: true };

    res.json({ message: "Enrichment started", total: unenrichedIds.length });

    const BATCH_SIZE = 3;
    const DELAY_MS = 1500;

    (async () => { try {
    let idsToProcess = unenrichedIds;
    let sweep = 0;
    const failedIds = new Set<string>();
    const MAX_SWEEPS = 3;
    while (idsToProcess.length > 0) {
      if (sweep > 0) {
        console.log(`[ontology] Sweep ${sweep}: found ${idsToProcess.length} new unenriched cases`);
        ontologyProgress.total += idsToProcess.length;
      }
      for (let i = 0; i < idsToProcess.length; i += BATCH_SIZE) {
        const batchIds = idsToProcess.slice(i, i + BATCH_SIZE);
        const promises = batchIds.map(async (caseId) => {
          const c = await storage.getCase(caseId);
          if (!c) { ontologyProgress.processed++; return; }
          const ontology = await enrichCaseOntology(c);
          if (ontology) {
            await storage.updateCase(c.id, { ontology } as any);
            ontologyProgress.processed++;
            console.log(`[ontology] Enriched ${c.id} (${ontologyProgress.processed}/${ontologyProgress.total})`);
          } else {
            failedIds.add(c.id);
            ontologyProgress.errors++;
            ontologyProgress.processed++;
          }
        });

        await Promise.all(promises);

        if (i + BATCH_SIZE < idsToProcess.length) {
          await new Promise(resolve => setTimeout(resolve, DELAY_MS));
        }

        if (ontologyProgress.processed % 50 === 0 || ontologyProgress.processed === ontologyProgress.total) {
          broadcastEvent({ type: "ontology_progress", data: ontologyProgress });
        }
      }
      sweep++;
      if (sweep > MAX_SWEEPS) {
        console.log(`[ontology] Max sweeps (${MAX_SWEEPS}) reached. Stopping.`);
        break;
      }
      const freshIds = await storage.getUnenrichedCaseIds(5000);
      idsToProcess = freshIds.filter(id => !failedIds.has(id));
    }

    } catch (outerErr: any) {
      console.error("[ontology] Fatal enrichment error:", outerErr.message);
    } finally {
      ontologyEnrichmentRunning = false;
      ontologyProgress.running = false;
      console.log(`[ontology] Enrichment complete: ${ontologyProgress.processed - ontologyProgress.errors} succeeded, ${ontologyProgress.errors} errors`);
      broadcastEvent({ type: "ontology_complete", data: ontologyProgress });
    }
    })();
  });

  app.post("/api/ontology/reset", requireAdministration, async (_req, res) => {
    const cleared = await storage.clearOntologyAll();
    res.json({ cleared });
  });

  app.get("/api/ontology/stats", requireAtlasRead, async (_req, res) => {
    const stats = await storage.getOntologyStats();
    res.json(stats);
  });

  // ── Rare Disease Knowledge Graph (Orphanet) ────────────────────────────────

  app.get("/api/rare-disease/phenotype", requireAtlasRead, async (req, res) => {
    try {
      const query = req.query.symptoms;
      const symptoms = typeof query === "string"
        ? query.split(",").map(s => s.trim()).filter(Boolean).slice(0, 3)
        : [];
      if (!symptoms.length) return res.status(400).json({ message: "symptoms parameter required" });

      // Older keys can contain empty entries written during provider outages.
      const cacheKey = `orphanet:v2:${crypto.createHash("sha256").update(JSON.stringify(symptoms)).digest("hex")}`;
      const cached = await storage.getKV(cacheKey);
      if (cached) {
        try {
          const { data, cachedAt } = JSON.parse(cached);
          const age = Date.now() - cachedAt;
          if (Array.isArray(data) && age >= 0 && age < 86400000) return res.json(data);
        } catch {}
      }

      const results: Record<string, unknown>[] = [];
      for (const symptom of symptoms) {
        try {
          const url = `https://api.orphacode.org/EN/ClinicalEntity/approximation/Name/${encodeURIComponent(symptom)}`;
          const fetchRes = await fetch(url, {
            headers: process.env.ORPHANET_API_KEY ? { "apiKey": process.env.ORPHANET_API_KEY } : {},
            signal: AbortSignal.timeout(4000),
          });
          if (!fetchRes.ok) throw new Error("Catalog unavailable");
          const data = await fetchRes.json();
          if (!Array.isArray(data) || data.some(entity => !entity || typeof entity !== "object" || Array.isArray(entity))) {
            throw new Error("Invalid catalog response");
          }
          results.push(...data.slice(0, 3));
        } catch {
          // Even a partial response lacks coverage for one or more search terms.
          return res.status(503).json({ message: "Orphanet search temporarily unavailable" });
        }
      }

      await storage.setKV(cacheKey, JSON.stringify({ data: results, cachedAt: Date.now() }));
      res.json(results);
    } catch (e: any) {
      res.status(500).json({ message: "Orphanet query failed" });
    }
  });

  // ── Federated Case Network ─────────────────────────────────────────────────

  app.post(
    "/api/federate/push",
    requireAtlasPermission("federation:write", {
      allowedPurposes: ["public_health", "system_operations"],
      resourceType: "federation",
    }),
    async (req, res) => {
    try {
      const context = getAtlasContext(req);
      if (
        context.dataEnvironment === "demo" ||
        context.dataEnvironment === "synthetic_validation"
      ) {
        return res.status(403).json({
          message: "Synthetic environments cannot federate records",
          code: "SYNTHETIC_FEDERATION_BLOCKED",
        });
      }
      const { cases: incomingCases, networkName } = req.body as { cases: any[]; networkName: string };
      if (!Array.isArray(incomingCases) || !networkName) {
        return res.status(400).json({ message: "cases array and networkName required" });
      }

      let imported = 0;
      const importedIds: string[] = [];
      for (const c of incomingCases.slice(0, 50)) {
        if (!c.id || !c.symptoms) continue;
        if (
          c.synthetic === true ||
          c.dataEnvironment === "demo" ||
          c.dataEnvironment === "synthetic_validation" ||
          (c.dataEnvironment && c.dataEnvironment !== context.dataEnvironment)
        ) {
          continue;
        }
        const sessionRef = c.session_ref ?? c.sessionRef ?? null;
        // Deduplicate by session_ref (point-of-care), then PMID, then case ID
        if (sessionRef) {
          const existing = await db.execute(sql`
            SELECT id FROM cases
            WHERE tenant_id = ${context.principal.tenantId}
              AND data_environment = ${context.dataEnvironment}
              AND session_ref = ${sessionRef}
            LIMIT 1
          `);
          if ((existing.rows as any[]).length > 0) continue;
        } else if (c.pmid) {
          const existing = await db.execute(sql`
            SELECT id FROM cases
            WHERE tenant_id = ${context.principal.tenantId}
              AND data_environment = ${context.dataEnvironment}
              AND pmid = ${c.pmid}
            LIMIT 1
          `);
          if ((existing.rows as any[]).length > 0) continue;
        } else {
          const existing = await db.execute(sql`
            SELECT id FROM cases
            WHERE tenant_id = ${context.principal.tenantId}
              AND data_environment = ${context.dataEnvironment}
              AND id = ${c.id}
            LIMIT 1
          `);
          if ((existing.rows as any[]).length > 0) continue;
        }
        const caseToAdd = {
          ...c,
          tenantId: context.principal.tenantId,
          dataEnvironment: context.dataEnvironment,
          sourceNetwork: networkName,
          trajectorySteps: c.trajectory_steps ?? c.trajectorySteps ?? [],
          trajectoryText: c.trajectory_text ?? c.trajectoryText ?? null,
          sessionRef,
          origin: c.origin ?? (sessionRef ? "point_of_care" : "literature"),
        };
        await storage.addCase(caseToAdd);
        importedIds.push(caseToAdd.id);
        imported++;
      }

      if (importedIds.length > 0) indexNewCases(importedIds).catch(() => console.error("[case-index] push refresh failed"));

      broadcastEvent("stats:update", {
        tenantId: context.principal.tenantId,
        dataEnvironment: context.dataEnvironment,
      });
      res.json({ imported, total: incomingCases.length });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
    },
  );

  app.get(
    "/api/federate/export",
    requireAtlasPermission("federation:read", {
      allowedPurposes: ["public_health", "system_operations"],
      resourceType: "federation",
    }),
    async (req, res) => {
    try {
      const context = getAtlasContext(req);
      if (
        context.dataEnvironment === "demo" ||
        context.dataEnvironment === "synthetic_validation"
      ) {
        return res.status(403).json({
          message: "Synthetic environments cannot export federated records",
          code: "SYNTHETIC_FEDERATION_BLOCKED",
        });
      }
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 100, 500);
      const offset = (page - 1) * limit;
      // Federate resolved cortexa cases AND resolved point-of-care trajectories.
      // De-identified trajectory_text/steps cross the boundary; session_ref (the
      // pseudonymous key) is deliberately NOT exported so it never federates.
      const rows = await db.execute(sql`
        SELECT id, flag, loc, country, symptoms, tags, resolved, dx, cracked,
               presentation, pearl, treatment, outcome, source, pmid, source_url,
               source_authors, source_journal, source_pub_date, ontology,
               origin, trajectory_text, trajectory_steps
        FROM cases
        WHERE tenant_id = ${context.principal.tenantId}
          AND data_environment = ${context.dataEnvironment}
          AND (source_network = 'cortexa' OR origin = 'point_of_care')
          AND resolved = true
        ORDER BY id DESC
        LIMIT ${limit} OFFSET ${offset}
      `);
      res.json({ cases: rows.rows, page, limit });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
    },
  );

  // ── Diagnostic Accuracy Tracking ──────────────────────────────────────────

  app.get("/api/stats/accuracy", requireAtlasRead, requireLegacyDerivedAccess("atlas:read"), async (_req, res) => {
    try {
      const stats = await storage.getPlatformAccuracyStats();
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ message: "Accuracy stats error" });
    }
  });
}
