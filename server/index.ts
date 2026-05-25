import express, { type Request, Response, NextFunction } from "express";
import compression from "compression";
import cors from "cors";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { registerRoutes, searchPubMed, searchEuropePMC, searchOpenAlex, searchCrossRef, searchWHO, callClaude, EXTRACTION_SYSTEM_PROMPT } from "./routes";
import { broadcastEvent, initSSEListener } from "./sse";
import { ingestionState } from "./ingestion-state";
import { storage } from "./storage";
import { serveStatic } from "./static";
import { createServer } from "http";
import { runStartupMigrations, pool } from "./db";
import { computeCaseEmbeddings, getEmbeddingStatus } from "./embeddings";
import { registerSmartRoutes } from "./smart-fhir";
import type { Case, CaseStudy } from "@shared/schema";

const app = express();
app.use(compression());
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

app.use(cors({ origin: true, credentials: true }));

const PgStore = connectPgSimple(session);
app.use(session({
  store: new PgStore({ pool: pool as any, tableName: "smart_sessions", createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET ?? "cortexa-smart-dev-secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 3600000,
  },
}));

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

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      log(`${req.method} ${path} ${res.statusCode} in ${duration}ms`);
    }
  });

  next();
});

const INGESTION_SPECIALTIES = [
  "Neurology", "Infectious Disease", "Rare Disease", "Cardiology",
  "Oncology", "Rheumatology", "Pulmonology", "Haematology",
  "Dermatology", "Paediatrics", "Tropical Medicine", "Genetics",
  "Endocrinology", "Nephrology", "Gastroenterology", "Ophthalmology",
  "Emergency Medicine", "Critical Care", "Toxicology", "Immunology",
  "Hepatology", "Allergy", "Vascular Medicine", "Neonatology",
];

const OUTBREAK_QUERIES = [
  "disease outbreak case report", "emerging infectious disease",
  "novel pathogen case report", "epidemic surveillance clinical",
  "drug-resistant infection case", "zoonotic disease transmission",
  "arboviral infection case report", "hemorrhagic fever clinical",
  "respiratory outbreak cluster", "foodborne illness outbreak",
  "antimicrobial resistance case", "nosocomial infection cluster",
  "vector-borne disease emergence", "pandemic preparedness clinical",
  "travel-associated infection case", "occupational disease outbreak",
  "waterborne disease outbreak", "vaccine-preventable outbreak",
  "bioterrorism agent case report", "climate-linked disease emergence",
];

const BULK_QUERIES = [
  "encephalitis case report", "meningitis clinical case", "stroke unusual presentation",
  "epilepsy rare case", "multiple sclerosis atypical", "Guillain-Barre syndrome case",
  "myasthenia gravis diagnosis", "Parkinson disease young onset", "brain abscess case report",
  "cerebral venous thrombosis case", "neurocysticercosis case", "prion disease case report",
  "tuberculous meningitis case", "autoimmune encephalitis case", "ADEM case report",
  "dengue hemorrhagic fever case", "malaria severe case report", "typhoid fever complications",
  "leptospirosis case report", "brucellosis human case", "rabies case report clinical",
  "Ebola case management", "Zika virus neurological case", "chikungunya complications case",
  "leishmaniasis visceral case", "schistosomiasis case report", "trypanosomiasis case report",
  "cholera severe case", "plague case report clinical", "anthrax case report human",
  "Wilson disease hepatic case", "Fabry disease case report", "Gaucher disease diagnosis",
  "porphyria acute case report", "amyloidosis cardiac case", "sarcoidosis pulmonary case",
  "hemophagocytic lymphohistiocytosis case", "Addison disease crisis case",
  "pheochromocytoma case report", "carcinoid syndrome case", "mastocytosis case report",
  "myocarditis case report", "endocarditis infective case", "pericarditis constrictive case",
  "Takotsubo cardiomyopathy case", "aortic dissection case report", "pulmonary embolism massive",
  "cardiac tamponade case", "Brugada syndrome case", "long QT syndrome case report",
  "hypertrophic cardiomyopathy case", "arrhythmogenic right ventricular case",
  "melanoma metastatic case", "pancreatic cancer case report", "hepatocellular carcinoma case",
  "cholangiocarcinoma case report", "renal cell carcinoma atypical", "thyroid cancer rare",
  "lymphoma case report unusual", "leukemia atypical presentation", "myeloma multiple case",
  "sarcoma soft tissue case", "mesothelioma case report", "paraganglioma case report",
  "lupus nephritis case report", "vasculitis ANCA case", "dermatomyositis case report",
  "scleroderma case report", "Behcet disease case", "antiphospholipid syndrome case",
  "relapsing polychondritis case", "IgG4 disease case report", "adult Still disease case",
  "ARDS case report", "pneumothorax tension case", "pulmonary fibrosis case report",
  "aspergillosis invasive case", "pneumocystis pneumonia case", "bronchiectasis case report",
  "pulmonary alveolar proteinosis", "histoplasmosis pulmonary case", "coccidioidomycosis case",
  "sickle cell disease crisis case", "thalassemia case report", "thrombotic thrombocytopenic purpura case",
  "hemolytic uremic syndrome case", "aplastic anemia case", "myelofibrosis case report",
  "polycythemia vera case", "essential thrombocythemia case", "DIC case report clinical",
  "Stevens-Johnson syndrome case", "pemphigus vulgaris case", "bullous pemphigoid case",
  "toxic epidermal necrolysis case", "cutaneous lymphoma case", "dermatitis herpetiformis case",
  "psoriasis erythrodermic case", "melanocytic nevus atypical", "morphea case report",
  "Kawasaki disease case report", "neonatal sepsis case", "intussusception pediatric case",
  "Henoch-Schonlein purpura case", "croup severe case report", "pertussis infant case",
  "congenital heart disease case", "biliary atresia case report", "nephrotic syndrome pediatric",
  "hookworm infection case", "strongyloides hyperinfection case", "toxoplasmosis cerebral case",
  "Chagas disease case report", "filariasis case report", "echinococcosis case report",
  "fascioliasis case report", "paragonimiasis case report", "Buruli ulcer case report",
  "Marfan syndrome case report", "Ehlers-Danlos syndrome case", "osteogenesis imperfecta case",
  "tuberous sclerosis case", "neurofibromatosis case report", "Turner syndrome case",
  "Klinefelter syndrome case", "phenylketonuria case report", "maple syrup urine disease case",
  "acute kidney injury case report", "glomerulonephritis case report", "nephrolithiasis unusual case",
  "diabetic ketoacidosis case", "thyroid storm case report", "myxedema coma case report",
  "Cushing syndrome case", "acromegaly case report", "hyperaldosteronism case report",
  "pancreatitis acute severe case", "Crohn disease case report", "ulcerative colitis case",
  "hepatic encephalopathy case", "portal hypertension case", "Budd-Chiari syndrome case",
  "celiac disease atypical case", "tropical sprue case report", "Whipple disease case report",
  "necrotizing fasciitis case report", "osteomyelitis case report", "septic arthritis case",
  "botulism case report", "tetanus case report clinical", "diphtheria case report",
  "rickettsial infection case", "Q fever case report", "tularemia case report",
  "hantavirus case report", "Crimean-Congo hemorrhagic fever", "Rift Valley fever case",
  "yellow fever case report", "Japanese encephalitis case", "West Nile encephalitis case",
  "Nipah virus case report", "MERS-CoV case report", "avian influenza human case",
  "monkeypox case report clinical", "measles encephalitis case", "mumps orchitis case report",
  "rubella congenital case report", "varicella pneumonia case", "herpes encephalitis case",
  "CMV retinitis case report", "EBV lymphoproliferative case", "parvovirus B19 case report",
  "acetaminophen overdose case", "organophosphate poisoning case", "snake envenomation case report",
  "spider bite necrotic case", "scorpion sting case report", "mushroom poisoning case report",
  "lead poisoning case report", "arsenic poisoning case", "mercury poisoning case report",
  "methanol poisoning case report", "ethylene glycol poisoning case", "carbon monoxide poisoning case",
  "anaphylaxis case report", "angioedema hereditary case", "drug hypersensitivity case report",
  "serum sickness case report", "transplant rejection case", "graft versus host disease case",
  "spinal cord injury case", "traumatic brain injury case", "burn injury severe case report",
  "hypothermia accidental case", "heat stroke case report", "drowning near-drowning case",
  "altitude sickness case", "decompression sickness case", "radiation injury case report",
];

const usedQueries = new Map<string, number>();
let ingestionIndex = 0;
let bulkQueryIndex = 0;
const QUERY_COOLDOWN_MS = 60 * 60 * 1000;

async function extractAndImportArticle(article: any, specialty: string): Promise<string | null> {
  try {
    const caseId = `SY-${Math.floor(1000 + Math.random() * 9000)}`;
    const existing = await storage.getCase(caseId);
    if (existing) return null;

    const prompt = `Extract this case report into Cortexa format JSON.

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
        { label: "Auto-imported to Cortexa", time: new Date().toLocaleDateString(), done: true },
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

async function fetchArticlesForQuery(query: string, perSource: number = 5): Promise<any[]> {
  const sources = [
    { name: "PubMed", fn: () => searchPubMed(query, perSource) },
    { name: "Europe PMC", fn: () => searchEuropePMC(query, perSource) },
    { name: "OpenAlex", fn: () => searchOpenAlex(query, Math.ceil(perSource * 0.6)) },
    { name: "CrossRef", fn: () => searchCrossRef(query, Math.ceil(perSource * 0.6)) },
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
      await new Promise(r => setTimeout(r, 400));
    } catch (e) {
      console.error(`[auto-ingest] ${src.name} failed for "${query}":`, (e as Error).message);
    }
  }
  return allArticles;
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
    const allArticles = await fetchArticlesForQuery(query, 5);
    console.log(`[auto-ingest] Found ${allArticles.length} unique articles for ${specialty}`);

    const toProcess = allArticles.slice(0, 8);
    let imported = 0;
    for (const article of toProcess) {
      const id = await extractAndImportArticle(article, specialty);
      if (id) {
        imported++;
        broadcastEvent("case:new", { id });
        console.log(`[auto-ingest] Imported case ${id}`);
      }
      await new Promise(r => setTimeout(r, 800));
    }

    if (imported > 0) {
      const { generateCaseAlerts } = await import("./matching");
      generateCaseAlerts().catch(e => console.error("[matching] error:", e));
      broadcastEvent("alert:new");

      await storage.computeTrendingVectors();
      broadcastEvent("stats:update");

      await storage.refreshSpecialistDynamics();
      broadcastEvent("stats:update");

      broadcastEvent("outbreak:update", { source: "ingestion" });
    }

    console.log(`[auto-ingest] Cycle complete: ${imported} new cases from ${specialty}`);
  } catch (e) {
    console.error("[auto-ingest] Cycle error:", e);
  }
}

let outbreakQueryIndex = 0;
async function runOutbreakIngestion() {
  const query = OUTBREAK_QUERIES[outbreakQueryIndex % OUTBREAK_QUERIES.length];
  outbreakQueryIndex++;

  const lastUsed = usedQueries.get(query);
  if (lastUsed && Date.now() - lastUsed < QUERY_COOLDOWN_MS) {
    console.log(`[outbreak-ingest] Query on cooldown, skipping: ${query}`);
    return;
  }
  usedQueries.set(query, Date.now());

  console.log(`[outbreak-ingest] Starting cycle for: ${query}`);
  try {
    const allArticles = await fetchArticlesForQuery(query, 5);
    console.log(`[outbreak-ingest] Found ${allArticles.length} unique articles`);

    const toProcess = allArticles.slice(0, 6);
    let imported = 0;
    for (const article of toProcess) {
      const id = await extractAndImportArticle(article, "Infectious Disease");
      if (id) {
        imported++;
        broadcastEvent("case:new", { id });
        console.log(`[outbreak-ingest] Imported case ${id}`);
      }
      await new Promise(r => setTimeout(r, 800));
    }

    if (imported > 0) {
      const { generateCaseAlerts } = await import("./matching");
      generateCaseAlerts().catch(e => console.error("[matching] error:", e));
      broadcastEvent("alert:new");
      await storage.computeTrendingVectors();
      broadcastEvent("stats:update");
      broadcastEvent("outbreak:update", { source: "outbreak-ingestion" });
    }
    console.log(`[outbreak-ingest] Cycle complete: ${imported} new cases`);
  } catch (e) {
    console.error("[outbreak-ingest] Cycle error:", e);
  }
}

async function runBulkIngestion(batchSize: number = 10) {
  const caseCount = await storage.getCaseCount();
  console.log(`[bulk-ingest] Starting bulk ingestion. Current case count: ${caseCount}`);

  const queriesToRun = BULK_QUERIES.slice(bulkQueryIndex, bulkQueryIndex + batchSize);
  if (queriesToRun.length === 0) {
    bulkQueryIndex = 0;
    console.log("[bulk-ingest] All queries exhausted, resetting index");
    return 0;
  }
  bulkQueryIndex += queriesToRun.length;

  let totalImported = 0;

  for (const query of queriesToRun) {
    try {
      const articles = await fetchArticlesForQuery(query, 8);
      console.log(`[bulk-ingest] "${query}" -> ${articles.length} articles`);

      const specMap: Record<string, string> = {
        "encephalitis": "Neurology", "meningitis": "Neurology", "stroke": "Neurology",
        "epilepsy": "Neurology", "sclerosis": "Neurology", "Guillain": "Neurology",
        "myasthenia": "Neurology", "Parkinson": "Neurology", "brain": "Neurology",
        "cerebral": "Neurology", "prion": "Neurology", "neuropathy": "Neurology",
        "dengue": "Infectious Disease", "malaria": "Infectious Disease", "typhoid": "Infectious Disease",
        "leptospirosis": "Infectious Disease", "brucellosis": "Infectious Disease",
        "rabies": "Infectious Disease", "Ebola": "Infectious Disease", "Zika": "Infectious Disease",
        "chikungunya": "Infectious Disease", "cholera": "Infectious Disease", "plague": "Infectious Disease",
        "anthrax": "Infectious Disease", "tuberculosis": "Infectious Disease",
        "sepsis": "Infectious Disease", "necrotizing": "Infectious Disease",
        "osteomyelitis": "Infectious Disease", "botulism": "Infectious Disease",
        "tetanus": "Infectious Disease", "diphtheria": "Infectious Disease",
        "rickettsial": "Infectious Disease", "tularemia": "Infectious Disease",
        "hantavirus": "Infectious Disease", "Crimean": "Infectious Disease",
        "yellow fever": "Infectious Disease", "Japanese": "Infectious Disease",
        "West Nile": "Infectious Disease", "Nipah": "Infectious Disease",
        "MERS": "Infectious Disease", "influenza": "Infectious Disease",
        "monkeypox": "Infectious Disease", "measles": "Infectious Disease",
        "mumps": "Infectious Disease", "rubella": "Infectious Disease",
        "varicella": "Infectious Disease", "herpes": "Infectious Disease",
        "CMV": "Infectious Disease", "EBV": "Infectious Disease", "parvovirus": "Infectious Disease",
        "Wilson": "Rare Disease", "Fabry": "Rare Disease", "Gaucher": "Rare Disease",
        "porphyria": "Rare Disease", "amyloidosis": "Rare Disease", "Marfan": "Rare Disease",
        "Ehlers": "Rare Disease", "osteogenesis": "Rare Disease", "tuberous": "Rare Disease",
        "neurofibromatosis": "Rare Disease", "Turner": "Rare Disease", "Klinefelter": "Rare Disease",
        "phenylketonuria": "Rare Disease", "maple syrup": "Rare Disease",
        "myocarditis": "Cardiology", "endocarditis": "Cardiology", "pericarditis": "Cardiology",
        "Takotsubo": "Cardiology", "dissection": "Cardiology", "embolism": "Cardiology",
        "tamponade": "Cardiology", "Brugada": "Cardiology", "long QT": "Cardiology",
        "cardiomyopathy": "Cardiology", "arrhythmogenic": "Cardiology",
        "melanoma": "Oncology", "cancer": "Oncology", "carcinoma": "Oncology",
        "lymphoma": "Oncology", "leukemia": "Oncology", "myeloma": "Oncology",
        "sarcoma": "Oncology", "mesothelioma": "Oncology", "paraganglioma": "Oncology",
        "lupus": "Rheumatology", "vasculitis": "Rheumatology", "dermatomyositis": "Rheumatology",
        "scleroderma": "Rheumatology", "Behcet": "Rheumatology", "antiphospholipid": "Rheumatology",
        "polychondritis": "Rheumatology", "IgG4": "Rheumatology", "Still": "Rheumatology",
        "ARDS": "Pulmonology", "pneumothorax": "Pulmonology", "fibrosis": "Pulmonology",
        "aspergillosis": "Pulmonology", "pneumocystis": "Pulmonology", "bronchiectasis": "Pulmonology",
        "alveolar": "Pulmonology", "histoplasmosis": "Pulmonology", "coccidioidomycosis": "Pulmonology",
        "sickle cell": "Haematology", "thalassemia": "Haematology", "thrombocytopenic": "Haematology",
        "hemolytic": "Haematology", "aplastic": "Haematology", "myelofibrosis": "Haematology",
        "polycythemia": "Haematology", "thrombocythemia": "Haematology", "DIC": "Haematology",
        "Stevens-Johnson": "Dermatology", "pemphigus": "Dermatology", "pemphigoid": "Dermatology",
        "necrolysis": "Dermatology", "cutaneous": "Dermatology", "dermatitis": "Dermatology",
        "psoriasis": "Dermatology", "melanocytic": "Dermatology", "morphea": "Dermatology",
        "Kawasaki": "Paediatrics", "neonatal": "Paediatrics", "intussusception": "Paediatrics",
        "Henoch": "Paediatrics", "croup": "Paediatrics", "pertussis": "Paediatrics",
        "congenital": "Paediatrics", "biliary atresia": "Paediatrics", "nephrotic": "Paediatrics",
        "hookworm": "Tropical Medicine", "strongyloides": "Tropical Medicine",
        "toxoplasmosis": "Tropical Medicine", "Chagas": "Tropical Medicine",
        "filariasis": "Tropical Medicine", "echinococcosis": "Tropical Medicine",
        "fascioliasis": "Tropical Medicine", "paragonimiasis": "Tropical Medicine",
        "Buruli": "Tropical Medicine", "leishmaniasis": "Tropical Medicine",
        "schistosomiasis": "Tropical Medicine", "trypanosomiasis": "Tropical Medicine",
        "kidney": "Nephrology", "glomerulonephritis": "Nephrology", "nephrolithiasis": "Nephrology",
        "diabetic": "Endocrinology", "thyroid": "Endocrinology", "myxedema": "Endocrinology",
        "Cushing": "Endocrinology", "acromegaly": "Endocrinology", "hyperaldosteronism": "Endocrinology",
        "Addison": "Endocrinology", "pheochromocytoma": "Endocrinology", "carcinoid": "Endocrinology",
        "pancreatitis": "Gastroenterology", "Crohn": "Gastroenterology", "ulcerative": "Gastroenterology",
        "hepatic": "Gastroenterology", "portal": "Gastroenterology", "Budd-Chiari": "Gastroenterology",
        "celiac": "Gastroenterology", "sprue": "Gastroenterology", "Whipple": "Gastroenterology",
        "acetaminophen": "Toxicology", "organophosphate": "Toxicology", "snake": "Toxicology",
        "spider": "Toxicology", "scorpion": "Toxicology", "mushroom": "Toxicology",
        "lead": "Toxicology", "arsenic": "Toxicology", "mercury": "Toxicology",
        "methanol": "Toxicology", "ethylene glycol": "Toxicology", "carbon monoxide": "Toxicology",
        "anaphylaxis": "Immunology", "angioedema": "Immunology", "hypersensitivity": "Immunology",
        "serum sickness": "Immunology", "transplant": "Immunology", "graft": "Immunology",
      };

      let specialty = "General Medicine";
      for (const [key, spec] of Object.entries(specMap)) {
        if (query.toLowerCase().includes(key.toLowerCase())) { specialty = spec; break; }
      }

      const toProcess = articles.slice(0, 8);
      for (let i = 0; i < toProcess.length; i += 3) {
        const batch = toProcess.slice(i, i + 3);
        const results = await Promise.allSettled(
          batch.map(article => extractAndImportArticle(article, specialty))
        );
        for (const r of results) {
          if (r.status === "fulfilled" && r.value) {
            totalImported++;
            broadcastEvent("case:new", { id: r.value });
          }
        }
        await new Promise(r => setTimeout(r, 300));
      }

      await new Promise(r => setTimeout(r, 500));
    } catch (e) {
      console.error(`[bulk-ingest] Query "${query}" failed:`, (e as Error).message);
    }
  }

  if (totalImported > 0) {
    const { generateCaseAlerts } = await import("./matching");
    await generateCaseAlerts().catch(console.error);
    await storage.computeTrendingVectors().catch(console.error);
    await storage.refreshSpecialistDynamics().catch(console.error);
    broadcastEvent("stats:update");
  }

  console.log(`[bulk-ingest] Batch complete: ${totalImported} new cases from ${queriesToRun.length} queries`);
  return totalImported;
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
      broadcastEvent("outbreak:update", { source: "WHO" });
    }
    console.log(`[auto-ingest] WHO cycle complete: ${imported} new cases`);
  } catch (e) {
    console.error("[auto-ingest] WHO cycle error:", e);
  }
}

(async () => {
  await runStartupMigrations();
  await initSSEListener().catch(err => console.error("[sse] LISTEN init failed:", err.message));
  await storage.seed();
  await registerRoutes(httpServer, app);
  registerSmartRoutes(app);

  const { generateCaseAlerts } = await import("./matching");
  generateCaseAlerts().catch(e => console.error("[matching] startup error:", e));

  await storage.computeTrendingVectors().catch(e => console.error("[vectors] startup error:", e));
  await storage.refreshSpecialistDynamics().catch(e => console.error("[specialists] startup error:", e));

  async function runEmbeddingPipeline(attempt = 0) {
    try {
      await computeCaseEmbeddings();
      await storage.buildSimilarityIndex();
      broadcastEvent("stats:update");
    } catch (e: any) {
      console.error(`[embed] pipeline attempt ${attempt + 1} failed:`, e.message);
      if (attempt < 2) {
        const retryDelay = 30_000 * (attempt + 1);
        console.log(`[embed] retrying in ${retryDelay / 1000}s...`);
        setTimeout(() => runEmbeddingPipeline(attempt + 1), retryDelay);
      } else {
        console.error("[embed] pipeline failed after 3 attempts — cases will be unembedded until next restart");
      }
    }
  }
  setTimeout(() => runEmbeddingPipeline(), 3000);

  const savedIndex = await storage.getKV("bulkQueryIndex").catch(() => null);
  if (savedIndex) {
    bulkQueryIndex = parseInt(savedIndex) || 0;
    console.log(`[bulk-ingest] Restored query index from DB: ${bulkQueryIndex}`);
  }

  async function continuousBulkIngestion() {
    let caseCount = await storage.getCaseCount();
    console.log(`[bulk-ingest] Continuous ingestion starting. Current: ${caseCount} cases. Target: 100000+`);
    ingestionState.status = "ingesting";

    while (true) {
      try {
        caseCount = await storage.getCaseCount();
        if (caseCount >= 100000) {
          console.log(`[bulk-ingest] Target reached: ${caseCount} cases. Switching to maintenance mode.`);
          ingestionState.status = "maintenance";
          break;
        }
        console.log(`[bulk-ingest] Progress: ${caseCount} cases (${Math.round((caseCount/100000)*100)}%). Query index: ${bulkQueryIndex}. Running next batch...`);
        await runBulkIngestion(12).catch(e => console.error("[bulk-ingest] batch error:", e));
        await storage.setKV("bulkQueryIndex", String(bulkQueryIndex)).catch(() => {});
        await runWHOIngestion().catch(e => console.error("[bulk-ingest] WHO error:", e));
        await new Promise(r => setTimeout(r, 2000));
      } catch (e) {
        console.error("[bulk-ingest] loop error (continuing):", e);
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }
  // Ingestion disabled — uncomment to re-enable
  // setTimeout(() => continuousBulkIngestion().catch(console.error), 10000);
  // setInterval(() => runIngestionCycle().catch(console.error), 10 * 60 * 1000);
  // setInterval(() => runOutbreakIngestion().catch(console.error), 15 * 60 * 1000);
  // setInterval(() => runWHOIngestion().catch(console.error), 30 * 60 * 1000);

  setInterval(async () => {
    try {
      await storage.refreshSpecialistDynamics();
      broadcastEvent("stats:update");
    } catch (e) { console.error("[specialists] refresh error:", e); }
  }, 5 * 60 * 1000);

  setInterval(async () => {
    const { generateCaseAlerts } = await import("./matching");
    generateCaseAlerts().catch(e => console.error("[sweep] scheduled cold sweep error:", e));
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
