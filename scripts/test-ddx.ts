/**
 * DDx Engine Test Harness
 *
 * Tests quick DDx, selective panel review, and instant case matching
 * against 5 complex mock cases covering different specialties.
 *
 * Usage:
 *   npx tsx scripts/test-ddx.ts [--base http://localhost:5000] [--mode quick|panel|match|all]
 *
 * Requires the Atlas server to be running.
 */

const BASE = (() => {
  const idx = process.argv.indexOf("--base");
  return idx !== -1 ? process.argv[idx + 1] : "http://localhost:5000";
})();

const MODE = (() => {
  const idx = process.argv.indexOf("--mode");
  return idx !== -1 ? process.argv[idx + 1] : "all";
})();

// ── ANSI colours ──────────────────────────────────────────────────────────────
const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  teal: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  grey: "\x1b[90m",
};

function header(text: string) {
  console.log(`\n${C.bold}${C.teal}${"═".repeat(70)}${C.reset}`);
  console.log(`${C.bold}${C.teal}  ${text}${C.reset}`);
  console.log(`${C.teal}${"═".repeat(70)}${C.reset}`);
}

function subheader(text: string) {
  console.log(`\n${C.bold}${C.blue}  ▶ ${text}${C.reset}`);
}

function ok(label: string, value: string) {
  console.log(`  ${C.green}✓${C.reset} ${C.dim}${label}:${C.reset} ${value}`);
}

function warn(label: string, value: string) {
  console.log(`  ${C.yellow}⚠${C.reset} ${C.dim}${label}:${C.reset} ${value}`);
}

function err(label: string, value: string) {
  console.log(`  ${C.red}✗${C.reset} ${C.dim}${label}:${C.reset} ${value}`);
}

function timing(ms: number): string {
  const color = ms < 5000 ? C.green : ms < 15000 ? C.yellow : C.red;
  return `${color}${(ms / 1000).toFixed(1)}s${C.reset}`;
}

async function post(path: string, body: unknown): Promise<{ data: any; ms: number }> {
  const t = Date.now();
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const ms = Date.now() - t;
  if (!res.ok) {
    const txt = await res.text().catch(() => res.statusText);
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`);
  }
  return { data: await res.json(), ms };
}

async function get(path: string): Promise<{ data: any; ms: number }> {
  const t = Date.now();
  const res = await fetch(`${BASE}${path}`);
  const ms = Date.now() - t;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return { data: await res.json(), ms };
}

// ── Mock complex cases ────────────────────────────────────────────────────────

const CASES = [
  {
    id: "NMDA_ENCEPHALITIS",
    label: "Anti-NMDA Receptor Encephalitis",
    specialty: "Neurology / Autoimmune",
    presentation: `22-year-old female university student. 3-week progressive course starting with flu-like prodrome, followed by psychiatric symptoms (paranoia, auditory hallucinations, agitation) that led to initial psychiatric admission. Now day 10 of ICU admission with orofacial dyskinesias, catatonic features, autonomic instability (HR 140s, BP labile 80/50 to 180/110), and respiratory failure requiring intubation.

Labs: CSF pleocytosis (48 WBC, lymphocytic), elevated protein 62 mg/dL. MRI brain: subtle FLAIR signal in bilateral mesial temporal lobes. EEG: delta brush pattern. No infectious etiology found after extensive workup including HSV PCR negative.

Ovarian ultrasound pending. Prior workup: comprehensive metabolic panel normal, TSH normal, ANA 1:80, anti-dsDNA negative. Previous psychiatrists attributed to acute psychosis and started antipsychotics (olanzapine), which appeared to worsen agitation.`,
    expectedDx: "Anti-NMDA Receptor Encephalitis",
    recommendedSpecialists: ["neurology", "rheumatology", "infectious-disease"],
  },
  {
    id: "WILSONS",
    label: "Wilson's Disease",
    specialty: "Metabolic / Hepatology",
    presentation: `19-year-old male with 8-month diagnostic odyssey. Presenting with: tremor (rest and intention), dysarthria, personality change (impulsivity, school performance decline), and 3 episodes of self-resolving jaundice over past 6 months. Family history: older sister died age 24 of "liver failure," cause unknown.

Labs: AST 89, ALT 112, total bilirubin 2.8, direct 1.9, albumin 3.1. CBC: Hgb 9.8 (Coombs-negative haemolytic anaemia). Ceruloplasmin: 8 mg/dL (low, ref 20-35). 24-hr urine copper: 180 mcg/day (elevated, ref <50). Slit-lamp exam by ophthalmology: Kayser-Fleischer rings present bilaterally. MRI brain: T2 hyperintensity in bilateral putamen and caudate.

Previously attributed to viral hepatitis (HBsAg negative, HCV negative) and essential tremor.`,
    expectedDx: "Wilson's Disease",
    recommendedSpecialists: ["gastroenterology", "neurology", "haematology"],
  },
  {
    id: "AL_AMYLOIDOSIS",
    label: "AL Amyloidosis",
    specialty: "Haematology / Multi-system",
    presentation: `68-year-old male with 14-month history of progressive fatigue, 18-pound unintentional weight loss, bilateral leg oedema, and new-onset periorbital purpura ("raccoon eyes"). Recently diagnosed with "restrictive cardiomyopathy" on echo (EF 55%, concentric LVH, granular sparkling appearance, diastolic dysfunction grade III). Macroglossia noted. Carpal tunnel syndrome bilateral — had surgery 2 years ago.

Labs: BNP 1,840, troponin T 0.08 (chronically elevated). Creatinine 1.9 (up from 1.1 one year ago). 24-hr urine protein 4.2g (nephrotic range). SPEP: small M-spike 0.4g/dL (IgG lambda). Free light chain ratio: kappa 12, lambda 890, ratio 0.013. Bone marrow biopsy pending.

Congo red stain on fat pad aspirate: positive (apple-green birefringence under polarised light).`,
    expectedDx: "AL (Light Chain) Amyloidosis",
    recommendedSpecialists: ["haematology", "gastroenterology", "endocrinology"],
  },
  {
    id: "STILL_DISEASE",
    label: "Adult-onset Still's Disease",
    specialty: "Rheumatology / Rare",
    presentation: `34-year-old male presenting with 6-week illness: daily quotidian fever spikes to 39.8°C (occurring late afternoon/evening, resolving by morning), arthralgia (wrists, knees, MCPs), salmon-coloured evanescent rash appearing with fever and disappearing when afebrile, sore throat. Seen by 4 physicians across 3 facilities.

Labs: WBC 24,000 (neutrophilic), CRP 18.4, ESR 112. ALT 156, AST 134. Ferritin: 48,000 ng/mL (markedly elevated). Ferritin glycosylated fraction: 12% (ref >20% in healthy). ANA negative, ANCA negative, RF negative, anti-CCP negative. Blood cultures x4 negative. Viral panel (EBV, CMV, parvovirus, hepatitis): negative. CT chest/abdomen: mild splenomegaly, bilateral small pleural effusions, no lymphadenopathy.

Previous treatment attempts: antibiotics x3 courses (no response), NSAIDs (partial fever suppression).`,
    expectedDx: "Adult-onset Still's Disease",
    recommendedSpecialists: ["rheumatology", "rare-disease", "haematology"],
  },
  {
    id: "LYME_NEURO",
    label: "Lyme Neuroborreliosis",
    specialty: "Infectious / Neurology",
    presentation: `47-year-old male outdoor enthusiast (frequent hiker, Connecticut resident). 10-week history of progressive course: began with flu-like illness, denied rash (though wife recalls brief neck erythema 3 months ago). Now with: bilateral facial nerve palsy (right > left), severe radicular pain shooting down both arms, cognitive slowing, concentration difficulties, and new sensorineural hearing loss on right. No tick found but tick exposure confirmed.

CSF: WBC 112 (lymphocytic pleocytosis), protein 78, glucose normal. CSF/serum antibody index elevated for Borrelia burgdorferi. Serum Lyme Western blot: IgM and IgG positive with 5 IgG bands. MRI brain: leptomeningeal enhancement posterior fossa, cranial nerve VII enhancement bilaterally. EMG/NCS: axonal sensorimotor polyneuropathy.

Previous diagnosis: Bell's palsy (bilateral) — treated with steroids with temporary improvement then relapse.`,
    expectedDx: "Lyme Neuroborreliosis (CNS Lyme Disease)",
    recommendedSpecialists: ["infectious-disease", "neurology"],
  },
];

// ── Test runners ──────────────────────────────────────────────────────────────

async function testQuickDdx() {
  header("QUICK DDX — /api/ddx/generate");
  let pass = 0, fail = 0;

  for (const c of CASES) {
    subheader(`${c.id}: ${c.label} (${c.specialty})`);
    try {
      const { data, ms } = await post("/api/ddx/generate", { presentation: c.presentation });
      const diff: Array<{ diagnosis: string; confidence: number; rationale?: string; keyTests?: string[] }> =
        data.differential ?? [];

      ok("Time", timing(ms));
      ok("Differentials returned", `${diff.length}`);

      if (diff.length > 0) {
        const top = diff[0];
        ok("Top diagnosis", `${C.bold}${top.diagnosis}${C.reset} (${top.confidence}%)`);

        const matched = diff.some(d =>
          d.diagnosis.toLowerCase().includes(c.expectedDx.split(" ")[0].toLowerCase())
        );
        if (matched) {
          ok("Expected dx found", `${C.green}YES${C.reset} — ${c.expectedDx}`);
          pass++;
        } else {
          warn("Expected dx found", `NO — expected "${c.expectedDx}"`);
          fail++;
        }

        if (data.redFlags?.length) ok("Red flags", data.redFlags.slice(0, 2).join("; "));
        if (data.pivot) ok("Pivot insight", data.pivot.slice(0, 100) + "…");
      }
    } catch (e: any) {
      err("FAILED", e.message);
      fail++;
    }
    console.log();
  }

  console.log(`${C.bold}  Quick DDx Summary: ${C.green}${pass} pass${C.reset}${C.bold} / ${C.red}${fail} fail${C.reset}`);
  return { pass, fail };
}

async function testSelectivePanel() {
  header("SELECTIVE SPECIALIST PANEL — /api/ddx/panel-review");

  // Fetch available specialists
  const { data: specialists } = await get("/api/ddx/specialists");
  ok("Specialists available", specialists.map((s: any) => s.key).join(", "));

  // Test 1: NMDA encephalitis with targeted specialists (Neurology + Rheumatology + ID)
  const nmda = CASES[0];
  subheader(`${nmda.id}: Targeted panel (${nmda.recommendedSpecialists.join(", ")})`);
  try {
    const { data, ms } = await post("/api/ddx/panel-review", {
      presentation: nmda.presentation,
      specialists: nmda.recommendedSpecialists,
    });
    ok("Time", timing(ms));
    ok("Panel size", `${data.panel?.length ?? 0} specialists (requested ${nmda.recommendedSpecialists.length})`);

    const relevant = (data.panel ?? []).filter((p: any) => p.relevant);
    ok("Flagged relevant", `${relevant.length}/${data.panel?.length ?? 0}`);

    if (data.synthesis?.topDiagnoses?.length) {
      ok("Top consensus dx", `${data.synthesis.topDiagnoses[0].diagnosis} (${data.synthesis.topDiagnoses[0].confidence}%)`);
    }
    if (data.synthesis?.pivot) ok("Synthesis pivot", data.synthesis.pivot.slice(0, 120) + "…");
  } catch (e: any) {
    err("FAILED", e.message);
  }
  console.log();

  // Test 2: Wilson's with GI + Neurology + Haematology
  const wilsons = CASES[1];
  subheader(`${wilsons.id}: Targeted panel (${wilsons.recommendedSpecialists.join(", ")})`);
  try {
    const { data, ms } = await post("/api/ddx/panel-review", {
      presentation: wilsons.presentation,
      specialists: wilsons.recommendedSpecialists,
    });
    ok("Time", timing(ms));
    const topDx = data.synthesis?.topDiagnoses?.[0];
    if (topDx) ok("Top consensus dx", `${topDx.diagnosis} (${topDx.confidence}%)`);
    const matched = data.synthesis?.topDiagnoses?.some((d: any) =>
      d.diagnosis.toLowerCase().includes("wilson")
    );
    matched ? ok("Wilson's identified", "YES") : warn("Wilson's identified", "NO");
  } catch (e: any) {
    err("FAILED", e.message);
  }
  console.log();

  // Test 3: Still's with rare disease specialist included
  const stills = CASES[3];
  subheader(`${stills.id}: Full panel (all 8 specialists) vs targeted`);
  try {
    // Full panel
    const t1 = Date.now();
    const { data: fullData } = await post("/api/ddx/panel-review", { presentation: stills.presentation });
    const fullMs = Date.now() - t1;

    // Targeted panel
    const { data: targetData, ms: targetMs } = await post("/api/ddx/panel-review", {
      presentation: stills.presentation,
      specialists: stills.recommendedSpecialists,
    });

    ok("Full panel (8)", `${timing(fullMs)} — top: ${fullData.synthesis?.topDiagnoses?.[0]?.diagnosis ?? "N/A"}`);
    ok(`Targeted (${stills.recommendedSpecialists.length})`, `${timing(targetMs)} — top: ${targetData.synthesis?.topDiagnoses?.[0]?.diagnosis ?? "N/A"}`);
    ok("Time saved", `${timing(fullMs - targetMs)} faster with targeted panel`);

    if (fullData.synthesis?.panelDisagreement) {
      ok("Disagreement captured", fullData.synthesis.panelDisagreement.slice(0, 100) + "…");
    }
  } catch (e: any) {
    err("FAILED", e.message);
  }
}

async function testInstantMatch() {
  header("INSTANT CASE MATCHING — /api/cases/:id/instant-match");

  // Submit a mock case first
  subheader("Submitting mock case (NMDA encephalitis-like presentation)");
  const mockCase = CASES[0];
  let caseId: string | null = null;

  try {
    const { data, ms } = await post("/api/cases", {
      mode: "ongoing",
      narrative: mockCase.presentation,
      symptoms: ["encephalitis", "psychiatric symptoms", "autonomic instability", "orofacial dyskinesias"],
      country: "United States",
      ageRange: "20-29",
      sex: "F",
      workingDx: "Autoimmune encephalitis",
      tags: ["NEUROLOGICAL", "AUTOIMMUNE"],
    });
    caseId = data.id;
    ok("Case submitted", `ID: ${C.bold}${caseId}${C.reset} in ${timing(ms)}`);
  } catch (e: any) {
    err("Case submission failed", e.message);
    return;
  }

  // Run instant match
  subheader(`Running instant match for ${caseId}`);
  try {
    const { data, ms } = await post(`/api/cases/${caseId}/instant-match`, {});
    ok("Match time", timing(ms));
    ok("Method used", data.method);
    ok("Matches found", `${data.matches?.length ?? 0}`);

    if (data.matches?.length > 0) {
      console.log(`\n  ${C.dim}Top matches:${C.reset}`);
      for (const m of (data.matches ?? []).slice(0, 3)) {
        const resolved = m.resolved ? `${C.green}[RESOLVED]${C.reset}` : `${C.yellow}[OPEN]${C.reset}`;
        console.log(`    ${resolved} ${m.flag} ${m.loc} — ${m.dx ?? "Dx pending"} — ${C.teal}${m.conf}%${C.reset}`);
      }
    }
  } catch (e: any) {
    err("Instant match failed", e.message);
  }

  // Test a second case — AL Amyloidosis
  console.log();
  subheader("Submitting mock case (AL Amyloidosis-like)");
  let caseId2: string | null = null;
  const amyloid = CASES[2];
  try {
    const { data } = await post("/api/cases", {
      mode: "ongoing",
      narrative: amyloid.presentation,
      symptoms: ["restrictive cardiomyopathy", "macroglossia", "nephrotic syndrome", "periorbital purpura", "carpal tunnel"],
      country: "United States",
      ageRange: "60-69",
      sex: "M",
      workingDx: "Systemic amyloidosis",
    });
    caseId2 = data.id;
    ok("Case submitted", `ID: ${C.bold}${caseId2}${C.reset}`);
  } catch (e: any) {
    err("Case submission failed", e.message);
    return;
  }

  try {
    const { data, ms } = await post(`/api/cases/${caseId2}/instant-match`, {});
    ok("Match time", timing(ms));
    ok("Matches found", `${data.matches?.length ?? 0} (method: ${data.method})`);
    for (const m of (data.matches ?? []).slice(0, 3)) {
      const resolved = m.resolved ? `${C.green}[RESOLVED]${C.reset}` : `${C.yellow}[OPEN]${C.reset}`;
      console.log(`    ${resolved} ${m.flag} ${m.loc} — ${m.dx ?? "Dx pending"} — ${C.teal}${m.conf}%${C.reset}`);
    }
  } catch (e: any) {
    err("Instant match failed", e.message);
  }
}

async function testServerHealth() {
  header("SERVER HEALTH CHECK");
  try {
    const { data, ms } = await get("/api/stats/aggregate");
    ok("Server reachable", `${BASE} — ${timing(ms)}`);
    ok("Total cases", `${data.totalCases}`);
    ok("Resolved cases", `${data.resolved}`);
    ok("Countries", `${data.countries}`);

    const { data: specialists } = await get("/api/ddx/specialists");
    ok("DDx specialists endpoint", `${specialists.length} specialists available`);
    specialists.forEach((s: any) => console.log(`    ${C.grey}${s.key.padEnd(24)} ${s.name}${C.reset}`));
  } catch (e: any) {
    err("Server unreachable", `${BASE} — ${e.message}`);
    process.exit(1);
  }
}

// ── Entry point ───────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n${C.bold}${C.teal}CORTEXA ATLAS — DDx Engine Test Harness${C.reset}`);
  console.log(`${C.dim}Base URL: ${BASE}  |  Mode: ${MODE}${C.reset}`);

  await testServerHealth();

  if (MODE === "all" || MODE === "quick") await testQuickDdx();
  if (MODE === "all" || MODE === "panel") await testSelectivePanel();
  if (MODE === "all" || MODE === "match") await testInstantMatch();

  console.log(`\n${C.bold}${C.teal}${"═".repeat(70)}${C.reset}`);
  console.log(`${C.bold}${C.green}  Tests complete.${C.reset}`);
  console.log(`${C.teal}${"═".repeat(70)}${C.reset}\n`);
}

main().catch(e => {
  console.error(`\n${C.red}${C.bold}Fatal error:${C.reset} ${e.message}`);
  process.exit(1);
});
