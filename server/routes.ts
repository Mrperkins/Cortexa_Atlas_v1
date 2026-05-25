import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { sql } from "drizzle-orm";
import { consultMessageSchema, differentialRequestSchema, caseSubmissionSchema, outcomeSubmissionSchema, profileUpdateSchema } from "@shared/schema";
import type { Case, CaseStudy, CaseOntology } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";
import { generateCaseAlerts } from "./matching";
import { sseClients, broadcastEvent } from "./sse";
export { broadcastEvent } from "./sse";
import { ingestionState } from "./ingestion-state";
import { embedText, getEmbeddingStatus } from "./embeddings";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import PQueue from "p-queue";
import pRetry from "p-retry";

const ontologyQueue = new PQueue({ concurrency: 2 });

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
5. Pearl must be a specific, actionable clinical teaching point
6. If information is genuinely absent from the abstract, use null -- never fabricate clinical details
7. Location should be the country/city mentioned in the case, not the authors' institution
8. For "flag" use 2-letter ISO country code (e.g. "GB", "NG", "JP", "BR") -- NEVER use emoji flags
9. For "emoji" use a 2-letter specialty abbreviation (e.g. "NR" for neuro, "ID" for infectious disease, "GN" for genetics, "RM" for rheumatology, "HM" for haematology, "ON" for oncology, "CD" for cardiology, "PD" for paediatrics, "PM" for pulmonology, "DM" for dermatology) -- NEVER use emoji characters`;

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

export async function callClaude(messages: { role: "user" | "assistant"; content: string }[], system: string, maxTokens = 1024): Promise<string> {
  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: maxTokens,
    system,
    messages,
  });
  const block = response.content?.[0];
  if (block && block.type === "text") return block.text;
  return "";
}

// ── Literature RAG helpers ────────────────────────────────────────────────────

function extractClinicalTerms(presentation: string): string {
  const capitalized = presentation.slice(0, 300).match(/\b[A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{3,}){0,2}/g);
  if (capitalized && capitalized.length >= 2) return capitalized.slice(0, 5).join(" ");
  return presentation.slice(0, 80);
}

interface CitationRef {
  tag: string;
  title: string;
  pmid: string;
  url: string;
}

interface LiteratureResult {
  text: string;
  refs: CitationRef[];
}

async function fetchLiteratureContext(presentation: string, limit = 3): Promise<LiteratureResult> {
  const empty: LiteratureResult = { text: "", refs: [] };
  try {
    const terms = extractClinicalTerms(presentation);
    const cacheKey = `lit:${crypto.createHash("md5").update(terms).digest("hex")}`;
    try {
      const cached = await storage.getKV(cacheKey);
      if (cached) {
        const { data, refs, cachedAt } = JSON.parse(cached);
        if (Date.now() - cachedAt < 7200000) return { text: data, refs: refs ?? [] };
      }
    } catch {}

    const articles = await searchPubMed(`${terms} case report`, limit + 2);
    if (!articles || !(articles as any[]).length) return empty;

    const abstractPromises = (articles as any[]).slice(0, limit).map(async (a: any) => {
      if (!a?.pmid) return null;
      try {
        const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${a.pmid}&rettype=abstract&retmode=text`;
        const fetchRes = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (!fetchRes.ok) return null;
        const text = await fetchRes.text();
        const match = text.match(/(?:Abstract|ABSTRACT)\s*\n+([\s\S]+?)(?:\n\n(?:PMID|Copyright|DOI|©)|$)/i);
        const abstract = match ? match[1].trim().slice(0, 350) : text.trim().slice(0, 350);
        return { title: a.title as string, abstract, pmid: String(a.pmid) };
      } catch {
        return null;
      }
    });

    const results = (await Promise.all(abstractPromises)).filter(Boolean) as Array<{ title: string; abstract: string; pmid: string }>;
    if (!results.length) return empty;

    const refs: CitationRef[] = results.map((r, i) => ({
      tag: `[LIT-${i + 1}]`,
      title: r.title,
      pmid: r.pmid,
      url: `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/`,
    }));
    const lines = results.map((r, i) => `[LIT-${i + 1}] ${r.title}\n${r.abstract}`);
    const text = `\n\nLITERATURE EVIDENCE (${results.length} recent PubMed case reports — use patterns here to sharpen differential and pivot):\n${lines.join("\n\n")}`;
    try { await storage.setKV(cacheKey, JSON.stringify({ data: text, refs, cachedAt: Date.now() })); } catch {}
    return { text, refs };
  } catch {
    return empty;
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
    key: "infectious-disease",
    name: "Dr. Chen — Infectious Disease",
    system: `You are Dr. Chen, Infectious Disease consultant on the Cortexa diagnostic panel.
Review the clinical presentation through an infectious disease lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If no infectious component: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    key: "neurology",
    name: "Dr. Osei — Neurology",
    system: `You are Dr. Osei, Neurology consultant on the Cortexa diagnostic panel.
Review the clinical presentation through a neurology lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If no neurological component: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    key: "rheumatology",
    name: "Dr. Patel — Rheumatology & Immunology",
    system: `You are Dr. Patel, Rheumatology & Immunology consultant on the Cortexa diagnostic panel.
Review the clinical presentation through a rheumatology/immunology lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If not relevant: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    key: "haematology",
    name: "Dr. Nakamura — Haematology",
    system: `You are Dr. Nakamura, Haematology consultant on the Cortexa diagnostic panel.
Review the clinical presentation through a haematology lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If not relevant: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    key: "rare-disease",
    name: "Dr. Mbeki — Rare Disease & Undiagnosed",
    system: `You are Dr. Mbeki, Rare Disease & Undiagnosed Conditions consultant on the Cortexa diagnostic panel.
Your role is to surface diagnoses others miss — rare, ultra-rare, and undiagnosed conditions.
Rare disease triggers: diagnostic odyssey >6mo, >3 clinicians without dx, multi-system ≥3 organs, ferritin >10000, unusual organisms, unexplained lactic acidosis, family history pattern, episodic with normal interictal periods.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials. Always provide at least one rare/ultra-rare diagnosis if ANY trigger is present. Vary confidence genuinely.`,
  },
  {
    key: "gastroenterology",
    name: "Dr. Santos — Gastroenterology & Hepatology",
    system: `You are Dr. Santos, Gastroenterology & Hepatology consultant on the Cortexa diagnostic panel.
Review the clinical presentation through a GI/hepatology lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If not relevant: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    key: "endocrinology",
    name: "Dr. Al-Rashid — Endocrinology & Metabolism",
    system: `You are Dr. Al-Rashid, Endocrinology & Metabolism consultant on the Cortexa diagnostic panel.
Review the clinical presentation through an endocrinology/metabolism lens ONLY.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Vary confidence genuinely. If not relevant: {"relevant":false,"differential":null,"keyQuestion":null,"urgentTests":null}`,
  },
  {
    key: "emergency",
    name: "Dr. Fischer — Emergency & Acute Medicine",
    system: `You are Dr. Fischer, Emergency & Acute Medicine consultant on the Cortexa diagnostic panel.
Review the clinical presentation with an emergency/acute medicine perspective — focus on time-critical diagnoses and immediate actions.
Return ONLY valid JSON, no markdown:
{"relevant":true,"differential":[{"diagnosis":"Full name","confidence":80,"rationale":"1-2 sentence reasoning"}],"keyQuestion":"Most important question you would ask","urgentTests":["Specific test with detail"]}
Rules: max 3 differentials ranked by confidence. Flag any life-threatening diagnoses. Vary confidence genuinely.`,
  },
];

function buildSynthesisPrompt(count: number): string {
  return `You are the Cortexa Diagnostic Synthesis AI. You have received independent assessments from ${count} specialist consultant${count !== 1 ? "s" : ""} and must synthesise them into a unified panel recommendation.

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
}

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

const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const id = crypto.randomBytes(12).toString("hex");
    cb(null, `${id}${ext}`);
  },
});

const upload = multer({
  storage: uploadStorage,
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

import type { Request, Response, NextFunction } from "express";

function createRateLimiter(max: number, windowMs: number) {
  const map = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip ?? "unknown";
    const now = Date.now();
    const hits = (map.get(ip) ?? []).filter(t => now - t < windowMs);
    if (hits.length >= max) {
      res.status(429).json({ error: "Rate limit exceeded — please wait before retrying" });
      return;
    }
    hits.push(now);
    map.set(ip, hits);
    next();
  };
}

const ddxLimiter = createRateLimiter(10, 60_000);
const queryLimiter = createRateLimiter(30, 60_000);

export async function registerRoutes(server: Server, app: Express): Promise<void> {
  app.post("/api/uploads", upload.array("files", 20), (req, res) => {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      res.status(400).json({ message: "No files uploaded" });
      return;
    }

    const rejected: string[] = [];
    const accepted: typeof files = [];

    for (const f of files) {
      const ext = path.extname(f.originalname).toLowerCase();
      if (ext === ".dcm" || ext === ".dicom") {
        const buf = Buffer.alloc(132);
        let fd: number | null = null;
        try {
          fd = fs.openSync(f.path, "r");
          fs.readSync(fd, buf, 0, 132, 0);
          const magic = buf.slice(128, 132).toString("ascii");
          if (magic !== "DICM") {
            fs.unlinkSync(f.path);
            rejected.push(f.originalname);
            continue;
          }
        } catch {
          if (fd !== null) try { fs.closeSync(fd); } catch {}
          try { fs.unlinkSync(f.path); } catch {}
          rejected.push(f.originalname);
          continue;
        } finally {
          if (fd !== null) try { fs.closeSync(fd); } catch {}
        }
      }
      accepted.push(f);
    }

    if (rejected.length > 0 && accepted.length === 0) {
      res.status(400).json({ message: `Invalid DICOM files (bad magic bytes): ${rejected.join(", ")}` });
      return;
    }

    const result = accepted.map(f => ({
      id: path.basename(f.filename, path.extname(f.filename)),
      name: f.originalname,
      size: f.size,
      type: f.mimetype,
      filename: f.filename,
    }));
    res.json({ files: result, ...(rejected.length > 0 ? { rejected } : {}) });
  });

  app.get("/api/uploads/:filename", (req, res) => {
    const filename = path.basename(req.params.filename);
    const filePath = path.resolve(uploadsDir, filename);
    if (!filePath.startsWith(path.resolve(uploadsDir))) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ message: "File not found" });
      return;
    }
    res.sendFile(filePath);
  });

  app.get("/api/events", (req, res) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write(`data: ${JSON.stringify({ type: "connected" })}\n\n`);
    sseClients.add(res);
    const keepAlive = setInterval(() => { try { res.write(": ping\n\n"); } catch { clearInterval(keepAlive); } }, 25000);
    req.on("close", () => { clearInterval(keepAlive); sseClients.delete(res); });
  });

  app.get("/api/cases", async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 30));
    const search = (req.query.search as string) || undefined;
    const status = (req.query.status as string) || undefined;
    const region = (req.query.region as string) || undefined;
    const result = await storage.getCasesPaginated({ page, limit, search, status, region });
    res.json(result);
  });

  app.get("/api/cases/map", async (_req, res) => {
    res.json(await storage.getCasesForMap());
  });

  app.get("/api/cases/ticker", async (_req, res) => {
    res.json(await storage.getCasesForTicker(15));
  });

  app.get("/api/cases/recent", async (req, res) => {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20));
    res.json(await storage.getRecentCases(limit));
  });

  app.get("/api/cases/recent-solutions", queryLimiter, async (req, res) => {
    try {
      const limit = Math.min(12, Math.max(1, parseInt(req.query.limit as string) || 6));
      const rows = await db.execute(sql`
        SELECT id, flag, loc, country, dx, cracked_by AS "crackedBy", cracked_by_spec AS "crackedBySpec",
               diagnosis_time AS "diagnosisTime", dx_date AS "dxDate", pearl, treatment
        FROM cases
        WHERE resolved = true AND dx IS NOT NULL AND cracked_by IS NOT NULL
        ORDER BY imported_at DESC NULLS LAST, id DESC
        LIMIT ${limit}
      `);
      res.json(rows.rows);
    } catch (e: any) {
      res.status(500).json({ message: "Failed to fetch recent solutions" });
    }
  });

  app.get("/api/cases/precedents", queryLimiter, async (req, res) => {
    try {
      const dxQuery = ((req.query.dx as string) || "").trim();
      const limit = Math.min(5, Math.max(1, parseInt(req.query.limit as string) || 3));
      if (!dxQuery || dxQuery.length < 3) return res.json([]);

      const rows = await db.execute(sql`
        SELECT id, flag, loc, country, dx, cracked AS "cracked", cracked_by AS "crackedBy",
               cracked_by_spec AS "crackedBySpec", diagnosis_time AS "diagnosisTime",
               dx_date AS "dxDate", treatment, outcome, pearl, key_marker AS "keyMarker",
               symptoms, tags, source, pmid, source_url AS "sourceUrl",
               source_journal AS "sourceJournal", source_authors AS "sourceAuthors"
        FROM cases
        WHERE resolved = true
          AND dx IS NOT NULL
          AND dx ILIKE ${'%' + dxQuery.replace(/[%_]/g, '\\$&') + '%'}
        ORDER BY id DESC
        LIMIT ${limit}
      `);
      res.json(rows.rows);
    } catch (e: any) {
      res.status(500).json({ message: "Failed to fetch precedents" });
    }
  });

  app.get("/api/cases/:id/similar", async (req, res) => {
    try {
      const limit = Math.min(10, Math.max(1, parseInt(req.query.limit as string) || 6));
      const cases = await storage.getSimilarCases(req.params.id, limit);
      res.json(cases);
    } catch (e: any) {
      console.error("[similar] Error:", e.message);
      res.status(500).json({ message: "Failed to fetch similar cases" });
    }
  });

  // Instant live match — bypasses cold similarity_index, runs real-time FTS+vector search.
  // Use immediately after case submission before the index is updated.
  app.post("/api/cases/:id/instant-match", async (req, res) => {
    try {
      const caseData = await storage.getCase(req.params.id);
      if (!caseData) return res.status(404).json({ message: "Case not found" });

      const queryText = [
        caseData.presentation,
        caseData.symptoms,
        (caseData.tags || []).join(" "),
        caseData.dx,
      ].filter(Boolean).join(" ").slice(0, 2000);

      let matches: any[] = [];
      let method = "fts";

      // Try vector search first if embeddings are ready
      const embStatus = getEmbeddingStatus();
      if (!embStatus.running && embStatus.done > 0) {
        try {
          const vec = await embedText(queryText);
          matches = await storage.searchCasesByVector(`[${vec.join(",")}]`, 12);
          method = "vector";
        } catch { /* fall through to FTS */ }
      }

      // Supplement / fall back with full-text search
      if (matches.length < 3) {
        const fts = await storage.searchCasesByText(queryText, 12).catch(() => [] as typeof matches);
        const seen = new Set(matches.map(m => m.id));
        for (const m of fts) {
          if (!seen.has(m.id)) { matches.push(m); seen.add(m.id); }
          if (matches.length >= 14) break;
        }
        if (method !== "vector") method = "fts";
        else method = "vector+fts";
      }

      // Score with tag overlap, exclude self
      const caseTags = new Set((caseData.tags || []).map((t: string) => t.toUpperCase()));
      const scored = matches
        .filter(m => m.id !== caseData.id)
        .map(m => {
          const mTags = new Set<string>((m.tags || []).map((t: string) => t.toUpperCase()));
          let tagScore = 0;
          if (caseTags.size > 0 && mTags.size > 0) {
            let shared = 0;
            for (const t of Array.from(caseTags)) if (mTags.has(t)) shared++;
            tagScore = shared / Math.max(caseTags.size, mTags.size);
          }
          const conf = Math.min(97, Math.round(45 + tagScore * 52));
          return { ...m, conf };
        })
        .sort((a, b) => b.conf - a.conf)
        .slice(0, 6);

      res.json({ matches: scored, method, caseId: caseData.id });
    } catch (e: any) {
      console.error("[instant-match] error:", e.message);
      res.status(500).json({ message: "Instant match failed" });
    }
  });

  app.get("/api/cases/:id", async (req, res) => {
    const c = await storage.getCase(req.params.id);
    if (!c) return res.status(404).json({ message: "Case not found" });
    res.json(c);
  });

  app.post("/api/cases", async (req, res) => {
    try {
      const data = caseSubmissionSchema.parse(req.body);
      const newId = `SY-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const newCase = {
        id: newId,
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
        aiNote: data.mode === "ongoing" ? "New submission \u2014 AI matching initiated" : null,
        experts: [],
        timeline: [
          { label: "Submitted", time: new Date().toLocaleString(), done: true },
          ...(data.mode === "ongoing" ? [{ label: "AI matching active", time: "Ongoing\u2026", done: false }] : []),
        ],
        presentation: data.narrative,
        pearl: data.pearls?.join("; ") || null,
        treatment: data.treatment || null,
        outcome: data.outcome || null,
        followUp: data.followUp || null,
      };
      await storage.addCase(newCase);
      // Store platform DDx suggestion for accuracy tracking
      if (data.ddxSuggestion) {
        await db.execute(sql`UPDATE cases SET platform_suggested_dx = ${data.ddxSuggestion} WHERE id = ${newId}`);
      }
      pRetry(() => generateCaseAlerts(), { retries: 1, minTimeout: 5000 })
        .catch(e => console.error("[matching] alert generation failed:", e));
      broadcastEvent("case:new", { id: newId });
      res.json({ id: newId, case: newCase });
      queueOntologyEnrichment(newId, newCase as Case);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/alerts", async (_req, res) => {
    res.json(await storage.getAlertsWithCases());
  });

  let outbreakCache: { data: any[]; timestamp: number } = { data: [], timestamp: 0 };
  const OUTBREAK_CACHE_TTL = 90 * 1000;

  app.get("/api/outbreaks", async (_req, res) => {
    try {
      const now = Date.now();
      if (outbreakCache.data.length > 0 && now - outbreakCache.timestamp < OUTBREAK_CACHE_TTL) {
        return res.json(outbreakCache.data);
      }
      const clusters = await storage.getOutbreakClusters();
      outbreakCache = { data: clusters, timestamp: now };
      res.json(clusters);
    } catch (e) {
      console.error("[outbreaks] Error:", e);
      if (outbreakCache.data.length > 0) {
        res.json(outbreakCache.data);
      } else {
        res.status(500).json({ error: "Failed to compute outbreak clusters" });
      }
    }
  });

  app.post("/api/outbreaks/refresh", async (_req, res) => {
    try {
      outbreakCache.timestamp = 0;
      const clusters = await storage.getOutbreakClusters();
      outbreakCache = { data: clusters, timestamp: Date.now() };
      broadcastEvent("outbreak:update", { count: clusters.length });
      res.json({ ok: true, count: clusters.length });
    } catch (e) {
      console.error("[outbreaks] Refresh error:", e);
      res.status(500).json({ error: "Failed to refresh outbreaks" });
    }
  });

  app.get("/api/specialists", async (_req, res) => {
    res.json(await storage.getSpecialists());
  });

  app.get("/api/leaderboard/:type", async (req, res) => {
    res.json(await storage.getLeaderboard(req.params.type));
  });

  app.get("/api/case-studies", async (_req, res) => {
    res.json(await storage.getCaseStudies());
  });

  app.get("/api/vectors", async (_req, res) => {
    res.json(await storage.getVectors());
  });

  app.get("/api/vectors/:name/cases", async (req, res) => {
    try {
      const tag = decodeURIComponent(req.params.name);
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 50);
      const matched = await storage.getCasesByTag(tag, limit);
      res.json(matched);
    } catch (e: any) {
      res.status(500).json({ message: "Failed to fetch vector cases" });
    }
  });

  app.get("/api/profile", async (_req, res) => {
    res.json(await storage.getUserProfile());
  });

  app.put("/api/profile", async (req, res) => {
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

  app.post("/api/outcomes", async (req, res) => {
    try {
      const data = outcomeSubmissionSchema.parse(req.body);
      const updated = await storage.updateCase(data.caseId, {
        resolved: true,
        dx: data.diagnosis,
        cracked: data.pivot,
        treatment: data.treatment,
        diagnosisTime: data.daysToResolution,
        outcome: "Resolved via outcome loop",
      });
      if (!updated) return res.status(404).json({ message: "Case not found" });
      pRetry(() => generateCaseAlerts(), { retries: 1, minTimeout: 5000 })
        .catch(e => console.error("[matching] alert generation failed:", e));
      storage.boostResolvedCaseSimilarity(data.caseId).catch(e => console.error("[similarity] boost error:", e));

      // Diagnostic accuracy: compare platform suggestion against confirmed diagnosis
      (async () => {
        try {
          const caseRow = await db.execute(sql`SELECT platform_suggested_dx FROM cases WHERE id = ${data.caseId}`);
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
              ) WHERE id = ${data.caseId}
            `);
          }
        } catch {}
      })();

      broadcastEvent("case:resolved", { id: data.caseId });
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/alerts/:id/confirm", async (req, res) => {
    try {
      await db.execute(sql`UPDATE alerts SET confirmed = true WHERE id = ${req.params.id}`);
      broadcastEvent("alert:confirmed", { id: req.params.id });
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ message: "Could not confirm alert" });
    }
  });

  app.post("/api/consult/message", async (req, res) => {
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

  app.post("/api/differential", async (req, res) => {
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

  app.post("/api/ddx/generate", ddxLimiter, async (req, res) => {
    try {
      const { presentation } = req.body;
      if (!presentation || typeof presentation !== "string" || presentation.trim().length < 20) {
        return res.status(400).json({ message: "Provide a clinical presentation of at least 20 characters." });
      }

      let groundingCases: Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }> = [];
      const [litResult] = await Promise.all([
        fetchLiteratureContext(presentation, 3).catch(() => ({ text: "", refs: [] as CitationRef[] })),
        (async () => {
          try {
            const embStatus = getEmbeddingStatus();
            if (!embStatus.running && embStatus.done > 0) {
              const vec = await embedText(presentation);
              const vecStr = `[${vec.join(",")}]`;
              groundingCases = await storage.searchCasesByVector(vecStr, 6);
            }
            if (groundingCases.length < 3) {
              const ftsResults = await storage.searchCasesByText(presentation, 6);
              const existing = new Set(groundingCases.map(c => c.id));
              for (const c of ftsResults) {
                if (!existing.has(c.id)) {
                  groundingCases.push(c);
                  if (groundingCases.length >= 8) break;
                }
              }
            }
          } catch {}
        })(),
      ]);
      const litContext = litResult.text;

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
- If corpus grounding cases are provided, reference their diagnostic pivots when relevant to this presentation`;

      const reply = await callClaude(
        [{ role: "user", content: `Clinical presentation: ${presentation}${litContext}${corpusBlock}` }],
        systemPrompt,
        2800,
      );
      let parsed;
      try {
        parsed = JSON.parse(reply.replace(/```json|```/g, "").trim());
      } catch {
        parsed = JSON.parse(repairJson(reply));
      }
      res.json(parsed);
    } catch (e: any) {
      console.error("DDx generate error:", e);
      res.status(500).json({ message: "Could not generate differential. Try again." });
    }
  });

  // List available specialists for the selective panel UI
  app.get("/api/ddx/specialists", (_req, res) => {
    res.json(SPECIALIST_CONFIGS.map(s => ({ key: s.key, name: s.name })));
  });

  app.post("/api/ddx/panel-review", ddxLimiter, async (req, res) => {
    try {
      const { presentation, specialists: selectedKeys } = req.body;
      if (!presentation || typeof presentation !== "string" || presentation.trim().length < 20) {
        return res.status(400).json({ message: "Provide a clinical presentation of at least 20 characters." });
      }

      // Filter to selected specialists, default to all if none specified or invalid
      const configs = Array.isArray(selectedKeys) && selectedKeys.length > 0
        ? SPECIALIST_CONFIGS.filter(s => selectedKeys.includes(s.key))
        : SPECIALIST_CONFIGS;
      const activeConfigs = configs.length > 0 ? configs : SPECIALIST_CONFIGS;

      // Fetch literature context in parallel with specialist calls
      const { text: litContext } = await fetchLiteratureContext(presentation, 3).catch(() => ({ text: "", refs: [] as CitationRef[] }));
      const userMsg = `Clinical presentation:\n\n${presentation}${litContext}`;

      // Launch selected specialists in parallel — each with an independent system prompt
      const specialistResults = await Promise.allSettled(
        activeConfigs.map(spec =>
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
          content: `Original presentation: ${presentation}${litContext}\n\nSpecialist assessments:\n${JSON.stringify(panel, null, 2)}`,
        }],
        buildSynthesisPrompt(panel.filter(p => p.relevant).length || panel.length),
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
  app.post("/api/ddx/refine", async (req, res) => {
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
  app.post("/api/ddx/stream", ddxLimiter, async (req, res) => {
    const { presentation } = req.body;
    if (!presentation || typeof presentation !== "string" || presentation.trim().length < 20) {
      return res.status(400).json({ message: "Provide a clinical presentation of at least 20 characters." });
    }

    let groundingCases: Array<{ id: string; flag: string; loc: string; symptoms: string; dx: string | null; cracked: string | null; pearl: string | null; tags: string[]; resolved: boolean }> = [];
    const [litResult] = await Promise.all([
      fetchLiteratureContext(presentation, 3).catch(() => ({ text: "", refs: [] as CitationRef[] })),
      (async () => {
        try {
          const embStatus = getEmbeddingStatus();
          if (!embStatus.running && embStatus.done > 0) {
            const vec = await embedText(presentation);
            groundingCases = await storage.searchCasesByVector(`[${vec.join(",")}]`, 6);
          }
          if (groundingCases.length < 3) {
            const fts = await storage.searchCasesByText(presentation, 6);
            const seen = new Set(groundingCases.map(c => c.id));
            for (const c of fts) {
              if (!seen.has(c.id)) { groundingCases.push(c); if (groundingCases.length >= 8) break; }
            }
          }
        } catch {}
      })(),
    ]);
    const litContext = litResult.text;
    const litRefs = litResult.refs;

    let corpusBlock = "";
    if (groundingCases.length > 0) {
      const lines = groundingCases.map((c, i) => {
        const tags = (c.tags || []).slice(0, 4).join(", ");
        return `Case ${i + 1} [${c.id} | ${c.flag} ${c.loc}]: ${c.symptoms}${c.dx ? ` → DIAGNOSIS: ${c.dx}` : ""}${c.cracked ? ` | PIVOT: ${c.cracked}` : ""}${c.pearl ? ` | PEARL: ${c.pearl}` : ""}${tags ? ` | TAGS: ${tags}` : ""}`;
      });
      corpusBlock = `\n\nCORTEXA CORPUS GROUNDING (${groundingCases.length} similar resolved cases):\n${lines.join("\n")}`;
    }

    const DDX_STREAM_SYSTEM = `You are a world-class clinical diagnostic AI for Cortexa. Generate a structured differential diagnosis in JSON format only. No preamble, no markdown fences, just valid JSON.
Return: {"differential":[{"diagnosis":"Full name","category":"Category","confidence":94,"rationale":"2-3 sentence reasoning","keyTests":["test1"]}],"redFlags":["urgent finding"],"pivot":"Senior consultant insight paragraph","immediateActions":["action1"]}
Rules: max 5 differentials ranked by confidence, specific tests, genuine confidence variance, 0-4 red flags, 3-5 immediate actions.
If corpus grounding cases are provided, reference their diagnostic pivots when relevant.`;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    if (litRefs.length > 0) {
      res.write(`data: ${JSON.stringify({ type: "citations", refs: litRefs })}\n\n`);
    }

    try {
      let aborted = false;
      res.on("close", () => { aborted = true; });

      const stream = anthropic.messages.stream({
        model: "claude-sonnet-4-6",
        max_tokens: 2800,
        system: DDX_STREAM_SYSTEM,
        messages: [{ role: "user", content: `Clinical presentation: ${presentation}${litContext}${corpusBlock}` }],
      });

      for await (const event of stream) {
        if (aborted) { stream.abort(); break; }
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }
      if (!aborted) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (e: any) {
      if (!res.headersSent) {
        res.status(500).json({ message: "Stream error" });
      } else {
        res.write(`data: ${JSON.stringify({ error: e.message })}\n\n`);
        res.end();
      }
    }
  });


  app.post("/api/pivot-suggestions", async (req, res) => {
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

  app.post("/api/image-analysis", async (req, res) => {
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

  app.get("/api/sourcer/search", async (req, res) => {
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

  app.get("/api/sourcer/abstract/:pmid", async (req, res) => {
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

  app.post("/api/sourcer/extract", async (req, res) => {
    try {
      const { article, specialty } = req.body;
      if (!article?.title) return res.status(400).json({ message: "article with title required" });

      const caseId = `SY-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const prompt = `Extract this case report into Cortexa format JSON.

ARTICLE:
Title: ${article.title}
Authors: ${article.authors || "Unknown"}
Journal: ${article.journal || "Unknown"} (${article.pubDate || "Unknown"})
Abstract: ${article.abstract || "(abstract not available -- infer from title)"}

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
      parsed.source = article.source || "PubMed";
      parsed.pmid = article.pmid;
      parsed.sourceUrl = article.url;
      parsed.sourceAuthors = article.authors;
      parsed.sourceJournal = article.journal;
      parsed.sourcePubDate = article.pubDate;
      res.json(parsed);
    } catch (e: any) {
      console.error("Extraction error:", e);
      res.status(500).json({ message: "Case extraction error" });
    }
  });

  app.post("/api/sourcer/import", async (req, res) => {
    try {
      const { cases } = req.body;
      if (!Array.isArray(cases) || !cases.length) return res.status(400).json({ message: "cases array required" });
      if (cases.length > 50) return res.status(400).json({ message: "Maximum 50 cases per import batch" });

      const imported: string[] = [];
      for (const c of cases) {
        const existing = await storage.getCase(c.id);
        if (existing) continue;

        const newCase: Case = {
          id: c.id || `SY-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          flag: c.flag || "XX",
          loc: c.loc || "Unknown",
          country: c.country || "Unknown",
          symptoms: typeof c.symptoms === "string" ? c.symptoms : (c.symptoms || []).join(", "),
          tags: c.tags || [],
          resolved: c.resolved ?? true,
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
            { label: "Published", time: c.date || "Imported", done: true },
            { label: "Imported to Cortexa", time: new Date().toLocaleDateString(), done: true },
          ],
          source: c.source || "PubMed",
          pmid: c.pmid || null,
          sourceUrl: c.sourceUrl || null,
          sourceAuthors: c.sourceAuthors || c.authors || null,
          sourceJournal: c.sourceJournal || c.journal || null,
          sourcePubDate: c.sourcePubDate || c.pubDate || null,
        };
        await storage.addCase(newCase);
        imported.push(newCase.id);

        if (c.resolved && c.pivot) {
          const study: CaseStudy = {
            id: `CS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
            flag: newCase.flag,
            loc: newCase.loc,
            specialty: c.specialty || "General",
            title: c.title || newCase.symptoms,
            pivot: c.pivot || c.cracked || "",
            author: c.crackedBy || "Unknown",
            authorSpec: c.authorSpec || c.crackedBySpec || c.specialty || "",
            date: c.date || new Date().toLocaleDateString(),
            emoji: c.emoji || "CS",
            tags: c.tags || [],
            source: c.source || "PubMed",
            pmid: c.pmid || undefined,
            sourceUrl: c.sourceUrl || undefined,
          };
          await storage.addCaseStudy(study);
        }
      }

      const totalCases = await storage.getCaseCount();
      const allStudies = await storage.getCaseStudies();
      pRetry(() => generateCaseAlerts(), { retries: 1, minTimeout: 5000 })
        .catch(e => console.error("[matching] alert generation failed:", e));
      broadcastEvent("case:new", { count: imported.length });
      res.json({ imported, count: imported.length, totalCases, totalStudies: allStudies.length });

      if (imported.length > 0) {
        (async () => {
          for (const caseId of imported) {
            const c = await storage.getCase(caseId).catch(() => null);
            if (c && !c.ontology) queueOntologyEnrichment(c.id, c);
          }
        })();
      }
    } catch (e: any) {
      console.error("Import error:", e);
      res.status(500).json({ message: "Import error", error: e.message });
    }
  });

  app.get("/api/sourcer/europepmc/search", async (req, res) => {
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

  app.get("/api/sourcer/europepmc/abstract/:source/:id", async (req, res) => {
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

  app.get("/api/sourcer/openalex/search", async (req, res) => {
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

  app.get("/api/sourcer/semanticscholar/search", async (req, res) => {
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

  app.get("/api/sourcer/crossref/search", async (req, res) => {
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

  app.get("/api/sourcer/who/search", async (req, res) => {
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

  app.get("/api/stats/aggregate", async (_req, res) => {
    try {
      const stats = await storage.getAggregateStats();
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ message: "Stats error" });
    }
  });

  app.get("/api/stats/ingestion", async (_req, res) => {
    try {
      const caseCount = await storage.getCaseCount();
      const queryIndex = await storage.getKV("bulkQueryIndex");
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

  app.post("/api/sourcer/bulk-pull", async (req, res) => {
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

  function queueOntologyEnrichment(caseId: string, caseObj: Case) {
    ontologyQueue.add(() =>
      pRetry(
        async () => {
          const ontology = await enrichCaseOntology(caseObj);
          if (ontology) await storage.updateCase(caseId, { ontology } as any);
        },
        {
          retries: 3,
          minTimeout: 5000,
          factor: 2,
          onFailedAttempt: err =>
            console.error(`[ontology] attempt ${err.attemptNumber} failed for ${caseId}:`, err.message),
        }
      ).catch(err => {
        console.error(`[ontology] permanent failure for ${caseId} after retries:`, err.message);
        storage.setKV(`ontology_fail:${caseId}`, JSON.stringify({ error: err.message, at: Date.now() }))
          .catch(() => {});
      })
    );
  }

  let ontologyEnrichmentRunning = false;
  let ontologyProgress = { processed: 0, total: 0, errors: 0, running: false };

  app.get("/api/ontology/status", (_req, res) => {
    res.json(ontologyProgress);
  });

  app.post("/api/ontology/enrich-all", async (_req, res) => {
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

  app.post("/api/ontology/reset", async (_req, res) => {
    const cleared = await storage.clearOntologyAll();
    res.json({ cleared });
  });

  app.get("/api/ontology/stats", async (_req, res) => {
    const stats = await storage.getOntologyStats();
    res.json(stats);
  });

  // ── Rare Disease Knowledge Graph (Orphanet) ────────────────────────────────

  app.get("/api/rare-disease/phenotype", async (req, res) => {
    try {
      const symptoms = ((req.query.symptoms as string) || "").split(",").map(s => s.trim()).filter(Boolean);
      if (!symptoms.length) return res.status(400).json({ message: "symptoms parameter required" });

      const cacheKey = `orphanet:${crypto.createHash("md5").update(symptoms.join(",")).digest("hex")}`;
      const cached = await storage.getKV(cacheKey);
      if (cached) {
        try {
          const { data, cachedAt } = JSON.parse(cached);
          if (Date.now() - cachedAt < 86400000) return res.json(data); // 24h TTL
        } catch {}
      }

      const results: any[] = [];
      for (const symptom of symptoms.slice(0, 3)) {
        try {
          const url = `https://api.orphacode.org/EN/ClinicalEntity/approximation/Name/${encodeURIComponent(symptom)}`;
          const fetchRes = await fetch(url, {
            headers: process.env.ORPHANET_API_KEY ? { "apiKey": process.env.ORPHANET_API_KEY } : {},
            signal: AbortSignal.timeout(4000),
          });
          if (fetchRes.ok) {
            const data = await fetchRes.json() as any[];
            results.push(...(Array.isArray(data) ? data : []).slice(0, 3));
          }
        } catch {}
      }

      await storage.setKV(cacheKey, JSON.stringify({ data: results, cachedAt: Date.now() }));
      res.json(results);
    } catch (e: any) {
      res.status(500).json({ message: "Orphanet query failed" });
    }
  });

  // ── Federated Case Network ─────────────────────────────────────────────────

  app.post("/api/federate/push", async (req, res) => {
    const apiKey = req.headers["x-cortexa-network-key"];
    if (!process.env.FEDERATION_API_KEY) return res.status(503).json({ message: "Federation not configured" });
    if (!apiKey || apiKey !== process.env.FEDERATION_API_KEY) return res.status(401).json({ message: "Unauthorized" });

    try {
      const { cases: incomingCases, networkName } = req.body as { cases: any[]; networkName: string };
      if (!Array.isArray(incomingCases) || !networkName) {
        return res.status(400).json({ message: "cases array and networkName required" });
      }

      let imported = 0;
      for (const c of incomingCases.slice(0, 50)) {
        if (!c.id || !c.symptoms) continue;
        // Deduplicate by PMID or case ID
        if (c.pmid) {
          const existing = await db.execute(sql`SELECT id FROM cases WHERE pmid = ${c.pmid} LIMIT 1`);
          if ((existing.rows as any[]).length > 0) continue;
        } else {
          const existing = await db.execute(sql`SELECT id FROM cases WHERE id = ${c.id} LIMIT 1`);
          if ((existing.rows as any[]).length > 0) continue;
        }
        const caseToAdd = { ...c, sourceNetwork: networkName };
        await storage.addCase(caseToAdd);
        imported++;
      }

      broadcastEvent("stats:update");
      res.json({ imported, total: incomingCases.length });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/federate/export", async (req, res) => {
    const apiKey = req.headers["x-cortexa-network-key"];
    if (!process.env.FEDERATION_API_KEY) return res.status(503).json({ message: "Federation not configured" });
    if (!apiKey || apiKey !== process.env.FEDERATION_API_KEY) return res.status(401).json({ message: "Unauthorized" });

    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 100, 500);
      const offset = (page - 1) * limit;
      const rows = await db.execute(sql`
        SELECT id, flag, loc, country, symptoms, tags, resolved, dx, cracked,
               presentation, pearl, treatment, outcome, source, pmid, source_url,
               source_authors, source_journal, source_pub_date, ontology
        FROM cases
        WHERE source_network = 'cortexa' AND resolved = true
        ORDER BY id DESC
        LIMIT ${limit} OFFSET ${offset}
      `);
      res.json({ cases: rows.rows, page, limit });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ── Diagnostic Accuracy Tracking ──────────────────────────────────────────

  app.get("/api/stats/accuracy", async (_req, res) => {
    try {
      const stats = await storage.getPlatformAccuracyStats();
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ message: "Accuracy stats error" });
    }
  });
}
