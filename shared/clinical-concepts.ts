export const ATLAS_CONCEPT_REGISTRY_VERSION = "atlas-concepts-2026.1";

export type ClinicalConceptKind = "disease" | "phenotype";
export type ClinicalConceptStatus = "active" | "draft" | "deprecated" | "retired";

export interface ClinicalConcept {
  id: string;
  kind: ClinicalConceptKind;
  preferredName: string;
  parentId: string | null;
  synonyms: string[];
  abbreviations: string[];
  organSystem: string[];
  diseaseFamily: string | null;
  infectiousness: "infectious" | "noninfectious" | "mixed_or_unknown";
  course: "acute" | "chronic" | "episodic" | "progressive" | "mixed_or_unknown";
  status: ClinicalConceptStatus;
  registryVersion: typeof ATLAS_CONCEPT_REGISTRY_VERSION;
  terminologyCodes: [];
}

type ConceptSeed = Omit<
  ClinicalConcept,
  | "kind"
  | "synonyms"
  | "abbreviations"
  | "organSystem"
  | "diseaseFamily"
  | "infectiousness"
  | "course"
  | "status"
  | "registryVersion"
  | "terminologyCodes"
> &
  Partial<
    Pick<
      ClinicalConcept,
      | "synonyms"
      | "abbreviations"
      | "organSystem"
      | "diseaseFamily"
      | "infectiousness"
      | "course"
      | "status"
    >
  >;

function disease(seed: ConceptSeed): ClinicalConcept {
  return {
    ...seed,
    kind: "disease",
    synonyms: seed.synonyms ?? [],
    abbreviations: seed.abbreviations ?? [],
    organSystem: seed.organSystem ?? [],
    diseaseFamily: seed.diseaseFamily ?? null,
    infectiousness: seed.infectiousness ?? "noninfectious",
    course: seed.course ?? "mixed_or_unknown",
    status: seed.status ?? "draft",
    registryVersion: ATLAS_CONCEPT_REGISTRY_VERSION,
    // This starter registry intentionally does not invent or infer terminology codes.
    terminologyCodes: [],
  };
}

function phenotype(seed: ConceptSeed): ClinicalConcept {
  return {
    ...seed,
    kind: "phenotype",
    synonyms: seed.synonyms ?? [],
    abbreviations: seed.abbreviations ?? [],
    organSystem: seed.organSystem ?? [],
    diseaseFamily: seed.diseaseFamily ?? null,
    infectiousness: "mixed_or_unknown",
    course: seed.course ?? "mixed_or_unknown",
    status: seed.status ?? "draft",
    registryVersion: ATLAS_CONCEPT_REGISTRY_VERSION,
    terminologyCodes: [],
  };
}

const D = "atlas:disease:";
const P = "atlas:phenotype:";

export const DISEASE_CONCEPTS: readonly ClinicalConcept[] = [
  disease({ id: `${D}cardiovascular`, preferredName: "Cardiovascular", parentId: null, organSystem: ["cardiovascular"] }),
  disease({ id: `${D}ischemic-heart-disease`, preferredName: "Ischemic heart disease", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"] }),
  disease({ id: `${D}coronary-artery-disease`, preferredName: "Coronary artery disease", parentId: `${D}ischemic-heart-disease`, abbreviations: ["CAD"], organSystem: ["cardiovascular"] }),
  disease({ id: `${D}acute-coronary-syndrome`, preferredName: "Acute coronary syndrome", parentId: `${D}ischemic-heart-disease`, abbreviations: ["ACS"], organSystem: ["cardiovascular"], course: "acute" }),
  disease({ id: `${D}myocardial-infarction`, preferredName: "Myocardial infarction", parentId: `${D}acute-coronary-syndrome`, synonyms: ["heart attack", "acute myocardial infarction"], abbreviations: ["MI", "AMI"], organSystem: ["cardiovascular"], course: "acute" }),
  disease({ id: `${D}stemi`, preferredName: "ST-elevation myocardial infarction", parentId: `${D}myocardial-infarction`, synonyms: ["ST elevation myocardial infarction"], abbreviations: ["STEMI"], organSystem: ["cardiovascular"], course: "acute" }),
  disease({ id: `${D}nstemi`, preferredName: "Non-ST-elevation myocardial infarction", parentId: `${D}myocardial-infarction`, synonyms: ["non-ST elevation myocardial infarction"], abbreviations: ["NSTEMI"], organSystem: ["cardiovascular"], course: "acute" }),
  disease({ id: `${D}unstable-angina`, preferredName: "Unstable angina", parentId: `${D}acute-coronary-syndrome`, organSystem: ["cardiovascular"], course: "acute" }),
  disease({ id: `${D}heart-failure`, preferredName: "Heart failure", parentId: `${D}cardiovascular`, abbreviations: ["HF"], organSystem: ["cardiovascular"], course: "chronic" }),
  disease({ id: `${D}hfref`, preferredName: "Heart failure with reduced ejection fraction", parentId: `${D}heart-failure`, abbreviations: ["HFrEF"], organSystem: ["cardiovascular"], course: "chronic" }),
  disease({ id: `${D}hfpef`, preferredName: "Heart failure with preserved ejection fraction", parentId: `${D}heart-failure`, abbreviations: ["HFpEF"], organSystem: ["cardiovascular"], course: "chronic" }),
  disease({ id: `${D}acute-decompensated-heart-failure`, preferredName: "Acute decompensated heart failure", parentId: `${D}heart-failure`, abbreviations: ["ADHF"], organSystem: ["cardiovascular"], course: "acute" }),
  disease({ id: `${D}arrhythmias`, preferredName: "Arrhythmias", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"] }),
  disease({ id: `${D}atrial-fibrillation`, preferredName: "Atrial fibrillation", parentId: `${D}arrhythmias`, abbreviations: ["AF", "AFib"], organSystem: ["cardiovascular"], course: "episodic" }),
  disease({ id: `${D}ventricular-tachycardia`, preferredName: "Ventricular tachycardia", parentId: `${D}arrhythmias`, abbreviations: ["VT"], organSystem: ["cardiovascular"], course: "episodic" }),
  disease({ id: `${D}bradyarrhythmias`, preferredName: "Bradyarrhythmias", parentId: `${D}arrhythmias`, organSystem: ["cardiovascular"], course: "episodic" }),
  disease({ id: `${D}cardiomyopathies`, preferredName: "Cardiomyopathies", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"] }),
  disease({ id: `${D}valvular-disease`, preferredName: "Valvular disease", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"], course: "chronic" }),
  disease({ id: `${D}hypertensive-disease`, preferredName: "Hypertensive disease", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"], course: "chronic" }),
  disease({ id: `${D}aortic-disease`, preferredName: "Aortic disease", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"] }),
  disease({ id: `${D}congenital-heart-disease`, preferredName: "Congenital heart disease", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"], course: "chronic" }),
  disease({ id: `${D}pericardial-disease`, preferredName: "Pericardial disease", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"] }),
  disease({ id: `${D}myocarditis`, preferredName: "Myocarditis", parentId: `${D}cardiovascular`, organSystem: ["cardiovascular"], infectiousness: "mixed_or_unknown" }),

  disease({ id: `${D}cerebrovascular`, preferredName: "Cerebrovascular", parentId: null, organSystem: ["neurologic", "cardiovascular"] }),
  disease({ id: `${D}ischemic-stroke`, preferredName: "Ischemic stroke", parentId: `${D}cerebrovascular`, synonyms: ["cerebral infarction"], organSystem: ["neurologic", "cardiovascular"], course: "acute" }),
  disease({ id: `${D}hemorrhagic-stroke`, preferredName: "Hemorrhagic stroke", parentId: `${D}cerebrovascular`, organSystem: ["neurologic", "cardiovascular"], course: "acute" }),
  disease({ id: `${D}subarachnoid-hemorrhage`, preferredName: "Subarachnoid hemorrhage", parentId: `${D}cerebrovascular`, abbreviations: ["SAH"], organSystem: ["neurologic", "cardiovascular"], course: "acute" }),
  disease({ id: `${D}tia`, preferredName: "Transient ischemic attack", parentId: `${D}cerebrovascular`, abbreviations: ["TIA"], organSystem: ["neurologic", "cardiovascular"], course: "acute" }),
  disease({ id: `${D}cerebral-venous-sinus-thrombosis`, preferredName: "Cerebral venous sinus thrombosis", parentId: `${D}cerebrovascular`, abbreviations: ["CVST"], organSystem: ["neurologic", "cardiovascular"], course: "acute" }),
  disease({ id: `${D}carotid-disease`, preferredName: "Carotid disease", parentId: `${D}cerebrovascular`, organSystem: ["neurologic", "cardiovascular"], course: "chronic" }),
  disease({ id: `${D}cerebral-vasculitis`, preferredName: "Cerebral vasculitis", parentId: `${D}cerebrovascular`, organSystem: ["neurologic", "autoimmune"] }),
  disease({ id: `${D}stroke-uncertain-cause`, preferredName: "Stroke of uncertain cause", parentId: `${D}cerebrovascular`, synonyms: ["cryptogenic stroke"], organSystem: ["neurologic", "cardiovascular"], course: "acute" }),

  disease({ id: `${D}neuroimmune-demyelinating`, preferredName: "Neuroimmune and demyelinating", parentId: null, organSystem: ["neurologic", "immune"] }),
  disease({ id: `${D}multiple-sclerosis`, preferredName: "Multiple sclerosis", parentId: `${D}neuroimmune-demyelinating`, abbreviations: ["MS"], organSystem: ["neurologic", "immune"], course: "chronic" }),
  disease({ id: `${D}nmosd`, preferredName: "Neuromyelitis optica spectrum disorder", parentId: `${D}neuroimmune-demyelinating`, synonyms: ["Devic disease"], abbreviations: ["NMOSD", "NMO"], organSystem: ["neurologic", "immune"], course: "episodic" }),
  disease({ id: `${D}mog-antibody-disease`, preferredName: "MOG-antibody disease", parentId: `${D}neuroimmune-demyelinating`, abbreviations: ["MOGAD"], organSystem: ["neurologic", "immune"], course: "episodic" }),
  disease({ id: `${D}adem`, preferredName: "Acute disseminated encephalomyelitis", parentId: `${D}neuroimmune-demyelinating`, abbreviations: ["ADEM"], organSystem: ["neurologic", "immune"], course: "acute" }),
  disease({ id: `${D}autoimmune-encephalitis`, preferredName: "Autoimmune encephalitis", parentId: `${D}neuroimmune-demyelinating`, organSystem: ["neurologic", "immune"] }),
  disease({ id: `${D}transverse-myelitis`, preferredName: "Transverse myelitis", parentId: `${D}neuroimmune-demyelinating`, organSystem: ["neurologic", "immune"] }),
  disease({ id: `${D}guillain-barre-spectrum`, preferredName: "Guillain-Barré spectrum", parentId: `${D}neuroimmune-demyelinating`, abbreviations: ["GBS"], organSystem: ["neurologic", "immune"], course: "acute" }),

  disease({ id: `${D}neurodegenerative-cognitive`, preferredName: "Neurodegenerative and cognitive", parentId: null, organSystem: ["neurologic"] }),
  disease({ id: `${D}alzheimer-disease`, preferredName: "Alzheimer disease", parentId: `${D}neurodegenerative-cognitive`, synonyms: ["Alzheimer's disease"], organSystem: ["neurologic"], course: "progressive" }),
  disease({ id: `${D}vascular-dementia`, preferredName: "Vascular dementia", parentId: `${D}neurodegenerative-cognitive`, organSystem: ["neurologic", "cardiovascular"], course: "progressive" }),
  disease({ id: `${D}lewy-body-dementia`, preferredName: "Lewy body dementia", parentId: `${D}neurodegenerative-cognitive`, abbreviations: ["LBD"], organSystem: ["neurologic"], course: "progressive" }),
  disease({ id: `${D}frontotemporal-dementia`, preferredName: "Frontotemporal dementia", parentId: `${D}neurodegenerative-cognitive`, abbreviations: ["FTD"], organSystem: ["neurologic"], course: "progressive" }),
  disease({ id: `${D}parkinson-disease`, preferredName: "Parkinson disease", parentId: `${D}neurodegenerative-cognitive`, synonyms: ["Parkinson's disease"], abbreviations: ["PD"], organSystem: ["neurologic"], course: "progressive" }),
  disease({ id: `${D}atypical-parkinsonism`, preferredName: "Atypical parkinsonism", parentId: `${D}neurodegenerative-cognitive`, organSystem: ["neurologic"], course: "progressive" }),
  disease({ id: `${D}als-motor-neuron`, preferredName: "ALS and motor-neuron disease", parentId: `${D}neurodegenerative-cognitive`, abbreviations: ["ALS", "MND"], organSystem: ["neurologic"], course: "progressive" }),
  disease({ id: `${D}huntington-disease`, preferredName: "Huntington disease", parentId: `${D}neurodegenerative-cognitive`, synonyms: ["Huntington's disease"], organSystem: ["neurologic"], course: "progressive" }),
  disease({ id: `${D}mild-cognitive-impairment`, preferredName: "Mild cognitive impairment", parentId: `${D}neurodegenerative-cognitive`, abbreviations: ["MCI"], organSystem: ["neurologic"], course: "progressive" }),
  disease({ id: `${D}progressive-cognitive-decline-unspecified`, preferredName: "Unspecified progressive cognitive decline", parentId: `${D}neurodegenerative-cognitive`, organSystem: ["neurologic"], course: "progressive" }),

  ...[
    ["infectious-disease", "Infectious disease", "infectious"],
    ["respiratory-disease", "Respiratory disease", "respiratory"],
    ["gastrointestinal-hepatic", "Gastrointestinal and hepatic disease", "gastrointestinal"],
    ["renal-genitourinary", "Renal and genitourinary disease", "renal"],
    ["endocrine-metabolic", "Endocrine and metabolic disease", "endocrine"],
    ["hematology", "Hematology", "hematologic"],
    ["oncology", "Oncology", "oncologic"],
    ["autoimmune-rheumatologic", "Autoimmune and rheumatologic disease", "immune"],
    ["dermatology", "Dermatology", "dermatologic"],
    ["musculoskeletal", "Musculoskeletal disease", "musculoskeletal"],
    ["maternal-obstetric", "Maternal and obstetric disease", "obstetric"],
    ["neonatal-pediatric", "Neonatal and pediatric disease", "pediatric"],
    ["mental-behavioral", "Mental and behavioral health", "behavioral"],
    ["toxicology", "Toxicology", "toxicologic"],
    ["environmental-occupational", "Environmental and occupational disease", "environmental"],
    ["rare-genetic", "Rare and genetic disease", "genetic"],
    ["congenital-disease", "Congenital disease", "congenital"],
    ["trauma", "Trauma", "trauma"],
    ["undiagnosed-multisystem", "Undiagnosed and multisystem disease", "multisystem"],
  ].map(([id, preferredName, organSystem]) =>
    disease({
      id: `${D}${id}`,
      preferredName,
      parentId: null,
      organSystem: [organSystem],
      infectiousness: id === "infectious-disease" ? "infectious" : "noninfectious",
    }),
  ),
] as const;

export const PHENOTYPE_CONCEPTS: readonly ClinicalConcept[] = [
  phenotype({ id: `${P}gastrointestinal`, preferredName: "Gastrointestinal symptoms", parentId: null, organSystem: ["gastrointestinal"] }),
  phenotype({ id: `${P}high-volume-diarrhea`, preferredName: "Explosive or high-volume diarrhea", parentId: `${P}gastrointestinal`, synonyms: ["explosive diarrhea", "high-volume diarrhea", "water pouring diarrhea"], organSystem: ["gastrointestinal"], course: "acute" }),
  phenotype({ id: `${P}vomiting`, preferredName: "Vomiting", parentId: `${P}gastrointestinal`, synonyms: ["emesis"], organSystem: ["gastrointestinal"] }),
  phenotype({ id: `${P}acute-abdominal-pain`, preferredName: "Acute abdominal pain", parentId: `${P}gastrointestinal`, organSystem: ["gastrointestinal"], course: "acute" }),
  phenotype({ id: `${P}systemic`, preferredName: "Systemic symptoms", parentId: null, organSystem: ["systemic"] }),
  phenotype({ id: `${P}fever`, preferredName: "Fever", parentId: `${P}systemic`, synonyms: ["febrile"], organSystem: ["systemic"] }),
  phenotype({ id: `${P}weight-loss`, preferredName: "Weight loss", parentId: `${P}systemic`, organSystem: ["systemic"] }),
  phenotype({ id: `${P}dermatologic`, preferredName: "Dermatologic symptoms", parentId: null, organSystem: ["dermatologic"] }),
  phenotype({ id: `${P}rash`, preferredName: "Rash", parentId: `${P}dermatologic`, organSystem: ["dermatologic"] }),
  phenotype({ id: `${P}neurologic`, preferredName: "Neurologic symptoms", parentId: null, organSystem: ["neurologic"] }),
  phenotype({ id: `${P}encephalopathy`, preferredName: "Encephalopathy", parentId: `${P}neurologic`, synonyms: ["altered mental status"], organSystem: ["neurologic"] }),
  phenotype({ id: `${P}new-weakness`, preferredName: "New weakness", parentId: `${P}neurologic`, organSystem: ["neurologic"] }),
  phenotype({ id: `${P}ataxia`, preferredName: "Ataxia", parentId: `${P}neurologic`, organSystem: ["neurologic"] }),
  phenotype({ id: `${P}tremor`, preferredName: "Tremor", parentId: `${P}neurologic`, organSystem: ["neurologic"] }),
  phenotype({ id: `${P}cognitive-decline`, preferredName: "Cognitive decline", parentId: `${P}neurologic`, organSystem: ["neurologic"], course: "progressive" }),
  phenotype({ id: `${P}syncope`, preferredName: "Syncope", parentId: `${P}neurologic`, synonyms: ["fainting"], organSystem: ["neurologic", "cardiovascular"], course: "episodic" }),
  phenotype({ id: `${P}recurrent-unexplained-falls`, preferredName: "Recurrent unexplained falls", parentId: `${P}neurologic`, organSystem: ["neurologic"], course: "episodic" }),
  phenotype({ id: `${P}treatment-resistant-seizure`, preferredName: "Treatment-resistant seizure", parentId: `${P}neurologic`, synonyms: ["drug-resistant seizure"], organSystem: ["neurologic"], course: "episodic" }),
  phenotype({ id: `${P}cardiorespiratory`, preferredName: "Cardiorespiratory symptoms", parentId: null, organSystem: ["cardiovascular", "respiratory"] }),
  phenotype({ id: `${P}chest-pain`, preferredName: "Chest pain", parentId: `${P}cardiorespiratory`, organSystem: ["cardiovascular", "respiratory"] }),
  phenotype({ id: `${P}dyspnea`, preferredName: "Dyspnea", parentId: `${P}cardiorespiratory`, synonyms: ["shortness of breath"], abbreviations: ["SOB"], organSystem: ["respiratory", "cardiovascular"] }),
  phenotype({ id: `${P}hypoxia`, preferredName: "Hypoxia", parentId: `${P}cardiorespiratory`, synonyms: ["low oxygen saturation"], organSystem: ["respiratory"] }),
  phenotype({ id: `${P}edema`, preferredName: "Edema", parentId: `${P}cardiorespiratory`, synonyms: ["swelling"], organSystem: ["cardiovascular", "renal"] }),
  phenotype({ id: `${P}hematologic`, preferredName: "Hematologic symptoms", parentId: null, organSystem: ["hematologic"] }),
  phenotype({ id: `${P}abnormal-bleeding`, preferredName: "Abnormal bleeding", parentId: `${P}hematologic`, organSystem: ["hematologic"] }),
  phenotype({ id: `${P}hepatorenal`, preferredName: "Hepatic and renal changes", parentId: null, organSystem: ["gastrointestinal", "renal"] }),
  phenotype({ id: `${P}jaundice`, preferredName: "Jaundice", parentId: `${P}hepatorenal`, organSystem: ["gastrointestinal"] }),
  phenotype({ id: `${P}renal-decline`, preferredName: "Renal decline", parentId: `${P}hepatorenal`, synonyms: ["worsening kidney function"], organSystem: ["renal"] }),
  phenotype({ id: `${P}hemodynamic`, preferredName: "Hemodynamic changes", parentId: null, organSystem: ["cardiovascular"] }),
  phenotype({ id: `${P}repeated-unexplained-hypotension`, preferredName: "Repeated unexplained hypotension", parentId: `${P}hemodynamic`, organSystem: ["cardiovascular"], course: "episodic" }),
] as const;

export const CLINICAL_CONCEPTS: readonly ClinicalConcept[] = [
  ...DISEASE_CONCEPTS,
  ...PHENOTYPE_CONCEPTS,
];

const conceptById = new Map(CLINICAL_CONCEPTS.map(concept => [concept.id, concept]));

export function getClinicalConcept(id: string): ClinicalConcept | null {
  return conceptById.get(id) ?? null;
}

export function descendantsOf(id: string): ClinicalConcept[] {
  const result: ClinicalConcept[] = [];
  const queue = [id];
  while (queue.length > 0) {
    const parentId = queue.shift()!;
    for (const concept of CLINICAL_CONCEPTS) {
      if (concept.parentId === parentId) {
        result.push(concept);
        queue.push(concept.id);
      }
    }
  }
  return result;
}

function normalizeTerm(value: string): string {
  return value.trim().toLocaleLowerCase("en-US").replace(/[’']/g, "'");
}

export interface ConceptResolution {
  query: string;
  candidates: Array<{
    concept: ClinicalConcept;
    matchedTerm: string;
    matchType: "preferred_name" | "synonym" | "abbreviation" | "partial";
  }>;
  requiresDisambiguation: boolean;
  ambiguityReason: string | null;
}

const AMBIGUOUS_TERMS: Record<string, string> = {
  ms: "MS is context-dependent and must be confirmed as multiple sclerosis rather than another clinical abbreviation.",
  pd: "PD is context-dependent and must be confirmed before selecting Parkinson disease.",
};

export function resolveClinicalConcepts(
  query: string,
  options: { kind?: ClinicalConceptKind; limit?: number } = {},
): ConceptResolution {
  const normalized = normalizeTerm(query);
  const matches = CLINICAL_CONCEPTS.flatMap(concept => {
    if (options.kind && concept.kind !== options.kind) return [];
    const terms: Array<readonly [
      string,
      ConceptResolution["candidates"][number]["matchType"],
    ]> = [
      [concept.preferredName, "preferred_name"],
      ...concept.synonyms.map(term => [term, "synonym"] as const),
      ...concept.abbreviations.map(term => [term, "abbreviation"] as const),
    ];
    const exact = terms.find(([term]) => normalizeTerm(term) === normalized);
    if (exact) {
      return [{ concept, matchedTerm: exact[0], matchType: exact[1] }];
    }
    if (
      normalized.length >= 3 &&
      terms.some(([term]) => normalizeTerm(term).includes(normalized))
    ) {
      const partial = terms.find(([term]) => normalizeTerm(term).includes(normalized))!;
      return [{ concept, matchedTerm: partial[0], matchType: "partial" as const }];
    }
    return [];
  })
    .sort((left, right) => {
      const rank = { preferred_name: 0, synonym: 1, abbreviation: 2, partial: 3 };
      return rank[left.matchType] - rank[right.matchType] ||
        left.concept.preferredName.localeCompare(right.concept.preferredName);
    })
    .slice(0, Math.max(1, Math.min(options.limit ?? 20, 50)));
  const ambiguityReason = AMBIGUOUS_TERMS[normalized] ?? null;
  return {
    query,
    candidates: matches,
    requiresDisambiguation: Boolean(ambiguityReason) || matches.length > 1,
    ambiguityReason,
  };
}
