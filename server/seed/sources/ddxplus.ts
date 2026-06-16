// DDXPlus -> SeedCase adapter.
//
// DDXPlus (Tchango et al., 2022 — https://github.com/mila-iqia/ddxplus, arXiv:2205.09148)
// is ~1.3M SYNTHETIC patients, CC BY 4.0 (commercial-OK). Each patient row carries a
// ground-truth pathology plus an explicit ranked differential, which is exactly the
// presentation -> differential -> diagnosis signal Atlas keys on. Being synthetic, it
// has zero PHI and is safe to seed at volume for cold-start.
//
// This adapter is PURE (no file IO) so it is unit-testable offline. A thin loader
// (not included here) parses the released CSV/JSON + the two dictionaries and feeds
// them in. NOTE: confirm exact field/column names against the release you download —
// the public release uses these keys, but versions vary:
//   patient row:  AGE, SEX, PATHOLOGY, EVIDENCES[], INITIAL_EVIDENCE, DIFFERENTIAL_DIAGNOSIS[[name, prob]]
//   release_evidences.json:   code -> { question_en, data_type, value_meaning?: { V_x: { en } } }
//   release_conditions.json:  pathology -> { cond-name-eng / condition_name, icd10-id?, ... }

import type { Differential } from "../../../shared/schema.ts";
import type { SeedAdapter, SeedCase, SeedSource } from "../types.ts";

export interface DdxplusPatient {
  AGE: number;
  SEX: string; // "M" | "F"
  PATHOLOGY: string; // ground-truth pathology key
  EVIDENCES: string[]; // e.g. ["E_55", "E_204_@_V_89"]
  INITIAL_EVIDENCE?: string;
  DIFFERENTIAL_DIAGNOSIS?: Array<[string, number]>; // [[pathology, probability], ...]
}

export interface DdxplusEvidence {
  question_en?: string;
  data_type?: string;
  value_meaning?: Record<string, { en?: string }>;
}

export interface DdxplusCondition {
  // tolerate both key styles seen across releases
  condition_name?: string;
  ["cond-name-eng"]?: string;
  icd10?: string;
  ["icd10-id"]?: string;
  category?: string; // optional body-system/category if present
}

export interface DdxplusDicts {
  evidences: Record<string, DdxplusEvidence>;
  conditions: Record<string, DdxplusCondition>;
}

export const DDXPLUS_SOURCE: SeedSource = {
  name: "DDXPlus",
  license: "CC-BY-4.0",
  sourceUrl: "https://github.com/mila-iqia/ddxplus",
  attribution: "DDXPlus (Tchango et al., 2022), CC BY 4.0",
};

function conditionName(cond: DdxplusCondition | undefined, key: string): string {
  return cond?.condition_name ?? cond?.["cond-name-eng"] ?? key;
}

// Translate a single evidence code into a human-readable phrase.
// Handles binary ("E_55") and categorical/value ("E_204_@_V_89") forms; degrades
// to the raw code if the dictionary lacks an entry.
export function translateEvidence(code: string, dict: Record<string, DdxplusEvidence>): string {
  const [base, value] = code.split("_@_");
  const ev = dict[base];
  if (!ev?.question_en) return code;
  const question = ev.question_en.replace(/\?+$/, "").trim();
  if (value) {
    const meaning = ev.value_meaning?.[value]?.en ?? value;
    return `${question}: ${meaning}`;
  }
  return question;
}

function buildPresentation(p: DdxplusPatient, dicts: DdxplusDicts): string {
  const sex = p.SEX === "M" ? "male" : p.SEX === "F" ? "female" : "patient";
  const findings = (p.EVIDENCES ?? []).map((e) => translateEvidence(e, dicts.evidences));
  const lead = p.INITIAL_EVIDENCE
    ? translateEvidence(p.INITIAL_EVIDENCE, dicts.evidences)
    : findings[0];
  const header = `${p.AGE}-year-old ${sex} presenting with ${lead ?? "an undifferentiated complaint"}.`;
  const body = findings.length
    ? ` Reported findings: ${findings.join("; ")}.`
    : "";
  return header + body;
}

function buildDifferential(p: DdxplusPatient, dicts: DdxplusDicts): Differential[] {
  const dd = p.DIFFERENTIAL_DIAGNOSIS ?? [];
  return dd.map(([pathology, prob], i) => ({
    num: String(i + 1),
    name: conditionName(dicts.conditions[pathology], pathology),
    status: pathology === p.PATHOLOGY ? "Ground truth" : `Considered (${(prob * 100).toFixed(0)}%)`,
  }));
}

export function ddxplusPatientToSeedCase(
  p: DdxplusPatient,
  dicts: DdxplusDicts,
  rowIndex: number,
): SeedCase {
  const cond = dicts.conditions[p.PATHOLOGY];
  const dx = conditionName(cond, p.PATHOLOGY);
  const findings = (p.EVIDENCES ?? []).map((e) => translateEvidence(e, dicts.evidences));
  const tags = ["SYNTHETIC", "DDX-REASONING"];
  if (cond?.category) tags.push(cond.category.toUpperCase());

  return {
    idSuffix: `R${rowIndex}`,
    presentation: buildPresentation(p, dicts),
    symptoms: findings.slice(0, 12),
    tags,
    dx,
    differential: buildDifferential(p, dicts),
    // Synthetic data encodes no real diagnostic pivot/outcome; keep them null so
    // the endpoint does NOT mint a (misleading) CaseStudy. Value here is the
    // presentation->differential->dx structure for vector grounding.
    cracked: null,
    pearl: `Synthetic differential-reasoning case (DDXPlus). Ground-truth diagnosis: ${dx}.`,
    resolved: true,
    ageRange: `${p.AGE}`,
    sex: p.SEX,
  };
}

export function ddxplusAdapter(
  patients: Iterable<DdxplusPatient>,
  dicts: DdxplusDicts,
): SeedAdapter {
  return {
    source: DDXPLUS_SOURCE,
    *build(): Iterable<SeedCase> {
      let i = 0;
      for (const p of patients) {
        yield ddxplusPatientToSeedCase(p, dicts, i++);
      }
    },
  };
}
