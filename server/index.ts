import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes, searchPubMed, searchEuropePMC, searchOpenAlex, searchCrossRef, searchWHO, callClaude, EXTRACTION_SYSTEM_PROMPT } from "./routes";
import { broadcastEvent } from "./sse";
import { storage } from "./storage";
import { serveStatic } from "./static";
import { createServer } from "http";
import type { Case, CaseStudy } from "@shared/schema";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

const INGESTION_SPECIALTIES = [
  "Neurology", "Infectious Disease", "Rare Disease", "Cardiology",
  "Oncology", "Rheumatology", "Pulmonology", "Haematology",
  "Dermatology", "Paediatrics", "Tropical Medicine", "Genetics",
];
const usedQueries = new Map<string, number>();
let ingestionIndex = 0;
const QUERY_COOLDOWN_MS = 60 * 60 * 1000;

async function extractAndImportArticle(article: any, specialty: string): Promise<string | null> {
  try {
    const caseId = `SY-${Math.floor(1000 + Math.random() * 9000)}`;
    const existing = await storage.getCase(caseId);
    if (existing) return null;

    const prompt = `Extract this case report into Syndex format JSON.

ARTICLE:
Title: ${article.title}
Authors: ${article.authors || "Unknown"}
Journal: ${article.journal || "Unknown"} (${article.pubDate || "Unknown"})
Abstract: ${article.abstract || "(abstract not available -- infer from title)"}

TARGET SPECIALTY: ${specialty}

Return ONLY this JSON structure (no markdown):
{
  "id": "${caseId}",
  "title": "string -- clean descriptive title",
  "symptoms": "Symptom 1, Symptom 2, Symptom 3",
  "tags": ["TAG1", "TAG2"],
  "specialty": "${specialty}",
  "loc": "City, Country (from case, not authors institution)",
  "country": "Country name",
  "flag": "XX (2-letter ISO country code)",
  "resolved": true,
  "dx": "Final confirmed diagnosis",
  "cracked": "The SPECIFIC test or finding that confirmed diagnosis",
  "crackedBy": "Dr. [First Author Last Name]",
  "crackedBySpec": "${specialty}",
  "diagnosisTime": null,
  "keyMarker": "Key lab/imaging finding",
  "response": "Treatment that worked",
  "outcome": "Full recovery | Significant improvement | Partial improvement | Stabilised | Deceased",
  "presentation": "2-3 sentence clinical narrative",
  "differential": [
    {"num": "01", "name": "First diagnosis", "status": "ruled-out"},
    {"num": "02", "name": "Second diagnosis", "status": "ruled-out"},
    {"num": "03", "name": "Final diagnosis", "status": "final"}
  ],
  "pearl": "One actionable clinical teaching point",
  "treatment": "Full treatment plan",
  "pivot": "Same as cracked",
  "emoji": "XX (2-letter specialty abbreviation)"
}`;

    const reply = await callClaude(
      [{ role: "user", content: prompt }],
      EXTRACTION_SYSTEM_PROMPT,
      1200,
    );
    const clean = reply.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);

    const newCase: Case = {
      id: parsed.id || caseId,
      flag: parsed.flag || "XX",
      loc: parsed.loc || "Unknown",
      country: parsed.country || "Unknown",
      symptoms: typeof parsed.symptoms === "string" ? parsed.symptoms : (parsed.symptoms || []).join(", "),
      tags: parsed.tags || [],
      resolved: parsed.resolved ?? true,
      dx: parsed.dx || null,
      cracked: parsed.cracked || null,
      crackedBy: parsed.crackedBy || null,
      crackedBySpec: parsed.crackedBySpec || null,
      diagnosisTime: parsed.diagnosisTime || null,
      dxDate: parsed.date || null,
      keyMarker: parsed.keyMarker || null,
      response: parsed.response || null,
      differential: parsed.differential || [],
      presentation: parsed.presentation || null,
      pearl: parsed.pearl || null,
      treatment: parsed.treatment || null,
      outcome: parsed.outcome || null,
      followUp: null,
      experts: [],
      timeline: [
        { label: "Published", time: article.pubDate || "Imported", done: true },
        { label: "Auto-imported to Syndex", time: new Date().toLocaleDateString(), done: true },
      ],
      source: article.source || "PubMed",
      pmid: article.pmid || null,
      sourceUrl: article.url || null,
      sourceAuthors: article.authors || null,
      sourceJournal: article.journal || null,
      sourcePubDate: article.pubDate || null,
    };

    await storage.addCase(newCase);

    if (parsed.resolved && parsed.pivot) {
      const study: CaseStudy = {
        id: `CS-${Math.floor(1000 + Math.random() * 9000)}`,
        flag: newCase.flag,
        loc: newCase.loc,
        specialty: parsed.specialty || specialty,
        title: parsed.title || newCase.symptoms,
        pivot: parsed.pivot || parsed.cracked || "",
        author: parsed.crackedBy || "Unknown",
        authorSpec: parsed.crackedBySpec || specialty,
        date: article.pubDate || new Date().toLocaleDateString(),
        emoji: parsed.emoji || "CS",
        tags: parsed.tags || [],
        source: article.source || "PubMed",
        pmid: article.pmid,
        sourceUrl: article.url,
      };
      await storage.addCaseStudy(study);
    }

    return newCase.id;
  } catch (e: any) {
    console.error(`[auto-ingest] Extraction failed for "${article.title?.slice(0, 50)}": ${e.message}`);
    return null;
  }
}

async function runIngestionCycle() {
  const specialty = INGESTION_SPECIALTIES[ingestionIndex % INGESTION_SPECIALTIES.length];
  ingestionIndex++;
  const query = `${specialty} case report clinical`;

  const lastUsed = usedQueries.get(query);
  if (lastUsed && Date.now() - lastUsed < QUERY_COOLDOWN_MS) {
    console.log(`[auto-ingest] Query on cooldown, skipping: ${query}`);
    return;
  }
  usedQueries.set(query, Date.now());

  console.log(`[auto-ingest] Starting cycle for: ${specialty}`);

  try {
    const sources = [
      { name: "PubMed", fn: () => searchPubMed(query, 3) },
      { name: "Europe PMC", fn: () => searchEuropePMC(query, 3) },
      { name: "OpenAlex", fn: () => searchOpenAlex(query, 2) },
      { name: "CrossRef", fn: () => searchCrossRef(query, 2) },
    ];

    const allArticles: any[] = [];
    const seenTitles = new Set<string>();

    for (const src of sources) {
      try {
        const articles = await src.fn();
        for (const a of articles) {
          const normTitle = (a.title || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80);
          if (normTitle && seenTitles.has(normTitle)) continue;
          if (normTitle) seenTitles.add(normTitle);
          allArticles.push(a);
        }
        await new Promise(r => setTimeout(r, 800));
      } catch (e) {
        console.error(`[auto-ingest] ${src.name} failed:`, e);
      }
    }

    console.log(`[auto-ingest] Found ${allArticles.length} unique articles for ${specialty}`);

    const toProcess = allArticles.slice(0, 3);
    let imported = 0;
    for (const article of toProcess) {
      const id = await extractAndImportArticle(article, specialty);
      if (id) {
        imported++;
        broadcastEvent("case:new", { id });
        console.log(`[auto-ingest] Imported case ${id}`);
      }
      await new Promise(r => setTimeout(r, 1500));
    }

    if (imported > 0) {
      const { generateCaseAlerts } = await import("./matching");
      generateCaseAlerts().catch(e => console.error("[matching] error:", e));
      broadcastEvent("alert:new");

      await storage.computeTrendingVectors();
      broadcastEvent("stats:update");

      await storage.refreshSpecialistDynamics();
      broadcastEvent("stats:update");
    }

    console.log(`[auto-ingest] Cycle complete: ${imported} new cases from ${specialty}`);
  } catch (e) {
    console.error("[auto-ingest] Cycle error:", e);
  }
}

async function runWHOIngestion() {
  console.log("[auto-ingest] Pulling WHO DON outbreak reports...");
  try {
    const whoTerms = ["outbreak", "disease", "infection", "epidemic"];
    const term = whoTerms[Math.floor(Math.random() * whoTerms.length)];
    const articles = await searchWHO(term, 5);
    console.log(`[auto-ingest] WHO DON returned ${articles.length} reports`);

    let imported = 0;
    for (const article of articles.slice(0, 2)) {
      const id = await extractAndImportArticle(article, "Infectious Disease");
      if (id) {
        imported++;
        broadcastEvent("case:new", { id });
        console.log(`[auto-ingest] Imported WHO case ${id}`);
      }
      await new Promise(r => setTimeout(r, 1500));
    }

    if (imported > 0) {
      const { generateCaseAlerts } = await import("./matching");
      generateCaseAlerts().catch(e => console.error("[matching] error:", e));
      broadcastEvent("alert:new");

      await storage.computeTrendingVectors();
      await storage.refreshSpecialistDynamics();
      broadcastEvent("stats:update");
    }
    console.log(`[auto-ingest] WHO cycle complete: ${imported} new cases`);
  } catch (e) {
    console.error("[auto-ingest] WHO cycle error:", e);
  }
}

(async () => {
  await storage.seed();
  await registerRoutes(httpServer, app);

  const { generateCaseAlerts } = await import("./matching");
  generateCaseAlerts().catch(e => console.error("[matching] startup error:", e));

  await storage.computeTrendingVectors().catch(e => console.error("[vectors] startup error:", e));
  await storage.refreshSpecialistDynamics().catch(e => console.error("[specialists] startup error:", e));

  async function initialIngestionBurst() {
    const cases = await storage.getAllCases();
    if (cases.length < 30) {
      console.log(`[auto-ingest] Low case count (${cases.length}), running initial burst...`);
      for (let i = 0; i < 6; i++) {
        await runIngestionCycle().catch(e => console.error("[auto-ingest] burst error:", e));
        await new Promise(r => setTimeout(r, 5000));
      }
      await runWHOIngestion().catch(e => console.error("[auto-ingest] WHO burst error:", e));
      const { generateCaseAlerts } = await import("./matching");
      await generateCaseAlerts().catch(console.error);
      await storage.computeTrendingVectors().catch(console.error);
      await storage.refreshSpecialistDynamics().catch(console.error);
      broadcastEvent("stats:update");
      console.log("[auto-ingest] Initial burst complete");
    }
  }
  setTimeout(() => initialIngestionBurst().catch(console.error), 15000);
  setInterval(() => runIngestionCycle().catch(console.error), 10 * 60 * 1000);
  setInterval(() => runWHOIngestion().catch(console.error), 30 * 60 * 1000);

  setInterval(async () => {
    try {
      await storage.refreshSpecialistDynamics();
      broadcastEvent("stats:update");
    } catch (e) { console.error("[specialists] refresh error:", e); }
  }, 5 * 60 * 1000);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
