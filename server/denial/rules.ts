/**
 * Denial-prevention seed rule packs (Phase 2 / WS-2b).
 *
 * SEED SET — deliberately small and high-precision. Production loads/extends these from
 * payer-policy config so rules can change with payer requirements (pain point #20) without
 * code changes. ICD-10 examples are illustrative, to be validated against the dictionary.
 *
 * Rules are pure data + a `triggered` predicate (see shared/denial.ts).
 */

import type { DenialEncounterInput, DenialRule } from "../../shared/denial.ts";

const lc = (s?: string) => (s || "").toLowerCase();
const impressionText = (e: DenialEncounterInput) =>
  `${lc(e.primaryImpression)} ${lc(e.narrativeText)}`;
const hasProcedure = (e: DenialEncounterInput, re: RegExp) =>
  (e.proceduresPerformed || []).some((p) => re.test(p)) || re.test(lc(e.narrativeText));

/** Rules that apply regardless of care setting. */
const SHARED_RULES: DenialRule[] = [
  {
    id: "allergy-status",
    profile: "all",
    category: "completeness",
    severity: "info",
    weight: 5,
    message: "Allergy status is not documented.",
    suggestion: "Document allergies or explicitly note NKDA (no known drug allergies).",
    triggered: (e) => e.allergyStatusDocumented === false,
  },
  {
    id: "ams-specificity",
    profile: "all",
    category: "specificity",
    severity: "warning",
    weight: 20,
    message: "Altered mental status documented without a specified etiology.",
    suggestion:
      "Specify the suspected etiology where supported (e.g., metabolic encephalopathy, toxic encephalopathy, hypoglycemia) — vague 'AMS' undercodes severity.",
    codeSuggestion: { system: "ICD-10-CM", code: "G93.41", label: "Metabolic encephalopathy (illustrative)" },
    cdiQuery:
      "The record documents altered mental status. If clinically supported, can you specify the etiology (e.g., metabolic encephalopathy, toxic encephalopathy, hypoglycemia, or other)?",
    triggered: (e) => {
      const isAms = /(altered|ams|confus|unrespons)/.test(`${lc(e.chiefComplaint)} ${lc(e.primaryImpression)}`);
      if (!isAms) return false;
      const etiologyGiven = /(hypoglycem|stroke|cva|sepsis|intoxicat|overdose|hypox|metabolic|encephalopath|seizure|postictal)/.test(
        impressionText(e),
      );
      return !etiologyGiven;
    },
  },
  {
    id: "chest-pain-ecg",
    profile: "all",
    category: "medical_necessity",
    severity: "warning",
    weight: 20,
    message: "Chest pain documented, but no 12-lead ECG is recorded.",
    suggestion: "Document a 12-lead ECG (and its interpretation), or the rationale if not obtained.",
    cdiQuery:
      "Chest pain is documented. Was a 12-lead ECG performed? If so, please document its interpretation; if not, please document the clinical rationale.",
    triggered: (e) => {
      const cp = /chest pain|chest pressure|chest discomfort/.test(lc(e.chiefComplaint));
      if (!cp) return false;
      return !hasProcedure(e, /(ecg|ekg|12.?lead)/i);
    },
  },
];

/** EMS / ground-ambulance (NEMSIS) rule pack. */
const EMS_RULES: DenialRule[] = [
  {
    id: "ems-transport-destination",
    profile: "ems",
    category: "completeness",
    severity: "critical",
    weight: 45,
    message: "Transport billed without a documented destination facility.",
    suggestion: "Record the receiving/destination facility — ground-ambulance claims are denied without it.",
    codeSuggestion: { system: "NEMSIS", code: "eDisposition.01", label: "Destination/Transferred To (illustrative)" },
    triggered: (e) => e.profile === "ems" && e.transported === true && !e.transportDestination,
  },
  {
    id: "ems-transport-medical-necessity",
    profile: "ems",
    category: "medical_necessity",
    severity: "warning",
    weight: 25,
    message: "Ambulance transport documented without a clear medical-necessity statement.",
    suggestion:
      "Document why ambulance transport was medically necessary (e.g., bed-confined, required continuous monitoring, unable to be safely transported by other means).",
    cdiQuery:
      "Transport by ambulance is documented. Can you document the medical necessity for ambulance transport (e.g., bed-confined status, monitoring required, or contraindication to other transport)?",
    triggered: (e) => {
      if (e.profile !== "ems" || e.transported !== true) return false;
      return !/(bed-?confined|unable to|required (continuous )?monitoring|unstable|could not safely|contraindicat)/i.test(
        lc(e.narrativeText),
      );
    },
  },
  {
    id: "ems-trauma-spinal",
    profile: "ems",
    category: "pertinent_negative",
    severity: "warning",
    weight: 20,
    message: "Trauma presentation without documented spinal pertinent negatives.",
    suggestion:
      "Add spinal pertinent negatives (e.g., denies neck/back pain, no midline cervical tenderness, normal distal motor/sensory).",
    triggered: (e) => {
      const trauma = /(trauma|mvc|mva|fall|assault|gsw|stabbing|collision)/.test(
        `${lc(e.chiefComplaint)} ${lc(e.primaryImpression)} ${lc(e.narrativeText)}`,
      );
      if (!trauma) return false;
      return !/(c-?spine|spinal|midline|neck pain|back pain|cervical)/i.test(lc(e.narrativeText));
    },
  },
];

/** Hospital (ICD-10-CM/CPT) rule pack. */
const HOSPITAL_RULES: DenialRule[] = [
  {
    id: "hosp-respiratory-failure-specificity",
    profile: "hospital",
    category: "specificity",
    severity: "warning",
    weight: 25,
    message: "Respiratory failure documented without acuity/type specificity.",
    suggestion:
      "Specify acute vs chronic and hypoxic vs hypercapnic respiratory failure — unspecified terms undercode severity (DRG impact).",
    codeSuggestion: { system: "ICD-10-CM", code: "J96.01", label: "Acute respiratory failure with hypoxia (illustrative)" },
    cdiQuery:
      "Respiratory failure is documented. If supported, can you specify acuity (acute, chronic, or acute-on-chronic) and type (hypoxic and/or hypercapnic)?",
    triggered: (e) => {
      const text = impressionText(e);
      if (!/respiratory failure/.test(text)) return false;
      const specified = /(acute|chronic|hypox|hypercap)/.test(text);
      return !specified;
    },
  },
  {
    id: "hosp-sepsis-source",
    profile: "hospital",
    category: "specificity",
    severity: "warning",
    weight: 25,
    message: "Sepsis documented without a source or severity (organ dysfunction).",
    suggestion:
      "Document the suspected source/organism and whether severe sepsis or septic shock (associated acute organ dysfunction) is present.",
    cdiQuery:
      "Sepsis is documented. Can you document the suspected source/organism and whether severe sepsis or septic shock with associated acute organ dysfunction is present?",
    triggered: (e) => {
      const text = impressionText(e);
      if (!/sepsis|septic/.test(text)) return false;
      const specified = /(source|due to|secondary to|severe sepsis|septic shock|organ (dys)?function|pneumonia|urinary|uti|cellulitis|abscess)/.test(text);
      return !specified;
    },
  },
];

/** Resolve the rule pack for a profile (shared rules always included). */
export function getRulesForProfile(profile: DenialEncounterInput["profile"]): DenialRule[] {
  const profilePack = profile === "ems" ? EMS_RULES : HOSPITAL_RULES;
  return [...SHARED_RULES, ...profilePack];
}

export const RULE_PACKS = { shared: SHARED_RULES, ems: EMS_RULES, hospital: HOSPITAL_RULES };
