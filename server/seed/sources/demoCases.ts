// Synthetic demo seed — a tiny, self-contained cold-start corpus so a freshly-stood-up
// Atlas is non-empty without any external dataset download. Every case is SYNTHETIC
// (no real patient) and uses only canonical, textbook-level diagnostic associations.
// License CC0 so it's safe under ATLAS_STRICT_LICENSE.

import type { SeedAdapter, SeedCase, SeedSource } from "../types.ts";

export const DEMO_SOURCE: SeedSource = {
  name: "CortexaDemo",
  license: "CC0-1.0",
  attribution: "Cortexa synthetic teaching exemplars (CC0)",
};

interface DemoSpec {
  id: string;
  age: number;
  sex: "male" | "female";
  presentation: string;
  symptoms: string[];
  tags: string[];
  dx: string;
  cracked: string; // the diagnostic pivot
  treatment: string;
}

const DEMO: DemoSpec[] = [
  { id: "wilson", age: 24, sex: "male", presentation: "24yo with 6 months of tremor, dysarthria and personality change, plus deranged LFTs.", symptoms: ["tremor", "dysarthria", "personality change", "abnormal LFTs"], tags: ["NEUROLOGICAL", "HEPATIC", "GENETIC"], dx: "Wilson disease", cracked: "Low serum ceruloplasmin + elevated 24h urinary copper; Kayser-Fleischer rings on slit-lamp", treatment: "Copper chelation (penicillamine/trientine) + zinc" },
  { id: "pheo", age: 41, sex: "female", presentation: "41yo with episodic severe headache, palpitations and diaphoresis with paroxysmal hypertension.", symptoms: ["episodic headache", "palpitations", "diaphoresis", "paroxysmal hypertension"], tags: ["ENDOCRINE", "CARDIOVASCULAR"], dx: "Pheochromocytoma", cracked: "Elevated plasma free metanephrines, then adrenal CT", treatment: "Alpha-blockade (phenoxybenzamine) before beta-blockade, then resection" },
  { id: "dka", age: 19, sex: "male", presentation: "19yo with polyuria, polydipsia, vomiting and deep laboured breathing.", symptoms: ["polyuria", "polydipsia", "vomiting", "Kussmaul breathing"], tags: ["ENDOCRINE", "METABOLIC"], dx: "Diabetic ketoacidosis", cracked: "ABG with high anion-gap metabolic acidosis + ketonaemia + hyperglycaemia", treatment: "IV fluids, fixed-rate insulin infusion, potassium replacement" },
  { id: "pe", age: 58, sex: "female", presentation: "58yo post-op with sudden pleuritic chest pain, dyspnoea and unilateral calf swelling.", symptoms: ["pleuritic chest pain", "dyspnoea", "tachycardia", "unilateral leg swelling"], tags: ["CARDIOVASCULAR", "RESPIRATORY"], dx: "Pulmonary embolism", cracked: "CT pulmonary angiogram after a high Wells score", treatment: "Anticoagulation (LMWH/DOAC); thrombolysis if haemodynamically unstable" },
  { id: "sah", age: 47, sex: "male", presentation: "47yo with sudden worst-ever thunderclap headache peaking in seconds, with neck stiffness.", symptoms: ["thunderclap headache", "neck stiffness", "photophobia", "vomiting"], tags: ["NEUROLOGICAL"], dx: "Subarachnoid haemorrhage", cracked: "Non-contrast head CT; lumbar puncture for xanthochromia if CT negative", treatment: "Neurosurgical/IR referral, nimodipine, BP control" },
  { id: "addison", age: 35, sex: "female", presentation: "35yo with fatigue, weight loss, hyperpigmentation, hypotension and salt craving.", symptoms: ["fatigue", "hyperpigmentation", "hypotension", "hyponatraemia", "hyperkalaemia"], tags: ["ENDOCRINE"], dx: "Primary adrenal insufficiency (Addison disease)", cracked: "Short Synacthen (cosyntropin) stimulation test", treatment: "Hydrocortisone + fludrocortisone; stress dosing in crisis" },
  { id: "ttp", age: 33, sex: "female", presentation: "33yo with confusion, fever, bruising and dark urine.", symptoms: ["confusion", "fever", "thrombocytopenia", "haemolysis"], tags: ["HAEMATOLOGICAL", "NEUROLOGICAL"], dx: "Thrombotic thrombocytopenic purpura", cracked: "Schistocytes on film + severely deficient ADAMTS13 activity", treatment: "Urgent plasma exchange + steroids; avoid platelet transfusion" },
  { id: "dissection", age: 62, sex: "male", presentation: "62yo hypertensive with sudden tearing chest pain radiating to the back and a pulse deficit.", symptoms: ["tearing chest pain", "interscapular pain", "pulse deficit", "hypertension"], tags: ["CARDIOVASCULAR"], dx: "Acute aortic dissection", cracked: "CT angiography of the aorta", treatment: "Rate/BP control (esmolol), emergent surgery for type A" },
  { id: "meningitis", age: 21, sex: "male", presentation: "21yo with fever, severe headache, neck stiffness and a non-blanching rash.", symptoms: ["fever", "neck stiffness", "altered mentation", "non-blanching rash"], tags: ["INFECTIOUS", "NEUROLOGICAL"], dx: "Bacterial meningitis", cracked: "Lumbar puncture (do not delay empiric antibiotics)", treatment: "Empiric ceftriaxone + dexamethasone (± aciclovir until HSV excluded)" },
  { id: "appendicitis", age: 16, sex: "female", presentation: "16yo with peri-umbilical pain migrating to the right lower quadrant with anorexia.", symptoms: ["migratory abdominal pain", "RLQ tenderness", "anorexia", "low-grade fever"], tags: ["GASTROINTESTINAL"], dx: "Acute appendicitis", cracked: "RLQ ultrasound / CT abdomen-pelvis", treatment: "Appendicectomy; pre-op antibiotics" },
];

function toSeedCase(d: DemoSpec): SeedCase {
  return {
    idSuffix: d.id,
    presentation: d.presentation,
    symptoms: d.symptoms,
    tags: [...d.tags, "SYNTHETIC", "DEMO"],
    dx: d.dx,
    cracked: d.cracked,
    treatment: d.treatment,
    pearl: `Synthetic teaching exemplar. Pivot: ${d.cracked}.`,
    outcome: "Resolved (synthetic)",
    resolved: true,
    ageRange: String(d.age),
    sex: d.sex === "male" ? "M" : "F",
  };
}

export function demoAdapter(): SeedAdapter {
  return {
    source: DEMO_SOURCE,
    *build(): Iterable<SeedCase> {
      for (const d of DEMO) yield toSeedCase(d);
    },
  };
}
