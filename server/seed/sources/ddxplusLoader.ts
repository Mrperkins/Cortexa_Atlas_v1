// DDXPlus release loader: turns the distributed files into the ddxplusAdapter inputs.
//
// The public DDXPlus release ships:
//   - patient CSVs (release_{train,validate,test}_patients.csv) whose list-valued
//     columns are PYTHON-literal strings, e.g.
//       EVIDENCES:               "['E_53', 'E_54_@_V_10', 'E_55']"
//       DIFFERENTIAL_DIAGNOSIS:  "[['Pneumonia', 0.21], ['Bronchitis', 0.08]]"
//   - release_evidences.json   (code  -> { question_en, value_meaning: { V_x: { en } } })
//   - release_conditions.json  (name  -> { cond-name-eng / condition_name, icd10-id })
//
// This module is PURE: the caller reads files / parses CSV with whatever library it
// likes and passes plain row objects in. We handle the Python-literal list cells and
// coerce rows into the typed DdxplusPatient the adapter expects.

import { ddxplusAdapter, type DdxplusDicts, type DdxplusPatient } from "./ddxplus.ts";
import type { SeedAdapter } from "../types.ts";

// A raw CSV row as string-valued fields (e.g. from csv-parse with columns:true).
export type RawDdxplusRow = Record<string, string>;

// Parse a Python-literal list cell. Tries strict JSON first (some exports are already
// JSON), then normalizes single-quoted Python lists to JSON. Throws with context on
// failure so a malformed cell is loud, not silently dropped.
export function parsePyList(raw: string | undefined | null, fieldName: string): unknown[] {
  if (raw == null) return [];
  const s = String(raw).trim();
  if (s === "" || s === "[]" || s === "nan" || s === "None") return [];
  try {
    return JSON.parse(s);
  } catch {
    // Python -> JSON: single quotes to double, Python tokens to JSON tokens.
    const normalized = s
      .replace(/'/g, '"')
      .replace(/\bTrue\b/g, "true")
      .replace(/\bFalse\b/g, "false")
      .replace(/\bNone\b/g, "null")
      .replace(/\bnan\b/g, "null");
    try {
      return JSON.parse(normalized);
    } catch (e: any) {
      throw new Error(`DDXPlus: could not parse ${fieldName} cell: ${s.slice(0, 80)}... (${e.message})`);
    }
  }
}

export function parseEvidences(raw: string | undefined): string[] {
  return parsePyList(raw, "EVIDENCES").map((x) => String(x));
}

export function parseDifferential(raw: string | undefined): Array<[string, number]> {
  const list = parsePyList(raw, "DIFFERENTIAL_DIAGNOSIS");
  const out: Array<[string, number]> = [];
  for (const item of list) {
    if (Array.isArray(item) && item.length >= 2) {
      out.push([String(item[0]), Number(item[1])]);
    }
  }
  // Highest-probability first (the release is usually pre-sorted, but don't assume).
  return out.sort((a, b) => b[1] - a[1]);
}

// Coerce one raw CSV row into a typed patient. Tolerant of header casing variants.
export function coerceRow(row: RawDdxplusRow): DdxplusPatient {
  const get = (...keys: string[]): string | undefined => {
    for (const k of keys) {
      if (row[k] !== undefined) return row[k];
      const hit = Object.keys(row).find((rk) => rk.toUpperCase() === k.toUpperCase());
      if (hit) return row[hit];
    }
    return undefined;
  };
  return {
    AGE: Number(get("AGE") ?? "0"),
    SEX: (get("SEX") ?? "").toUpperCase().startsWith("M") ? "M" : "F",
    PATHOLOGY: get("PATHOLOGY") ?? "",
    EVIDENCES: parseEvidences(get("EVIDENCES")),
    INITIAL_EVIDENCE: get("INITIAL_EVIDENCE") || undefined,
    DIFFERENTIAL_DIAGNOSIS: parseDifferential(get("DIFFERENTIAL_DIAGNOSIS")),
  };
}

// Normalize the two metadata JSONs into the DdxplusDicts shape the adapter reads.
export function loadDicts(evidencesJson: Record<string, any>, conditionsJson: Record<string, any>): DdxplusDicts {
  return { evidences: evidencesJson ?? {}, conditions: conditionsJson ?? {} };
}

// Build a SeedAdapter from raw CSV rows + the metadata JSONs.
export function ddxplusFromRows(
  rows: Iterable<RawDdxplusRow>,
  evidencesJson: Record<string, any>,
  conditionsJson: Record<string, any>,
): SeedAdapter {
  const dicts = loadDicts(evidencesJson, conditionsJson);
  function* patients(): Iterable<DdxplusPatient> {
    for (const row of rows) yield coerceRow(row);
  }
  return ddxplusAdapter(patients(), dicts);
}
