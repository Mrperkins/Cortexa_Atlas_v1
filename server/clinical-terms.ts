/** Pick the findings worth searching for in a free-text case description.
 * Capital letters say where a sentence starts, not what the patient has. */
const FINDING_SUFFIX = /(?:itis|a?emias?|osis|oses|pathy|pathies|algia|uria|plegia|paresis|megaly|penia|cytosis|omas?|omata|phagia|pn(?:o)?ea|ptosis|ataxia|thorax|rrhagia|rrh(?:o)?ea|ectasis|cele|philia|edema|sclerosis|spasm|syncope|lysis|stenosis|plasia|trophy|purpura|kinesia|tonia)$/;
const FINDINGS = new Set(`abscess alopecia amnesia aphasia arrest ascites bleeding blindness blurred bradycardia
bruising calcification chorea clubbing collapse coma confusion consolidation convulsions cough cramps cyanosis deafness
delirium depression diplopia dizziness embolism encephalitis eosinophils eschar falls fatigue fever fistula flushing
fracture granuloma granulomas haemorrhage hallucinations headache hematuria hemorrhage hiccups hypotension hypertension
hypothermia hypoxia infarct infarction itching jaundice lethargy lymphadenopathy mass memory murmur necrosis neuropathy
nodule nodules numbness palpitations palsy pancytopenia paralysis perforation petechiae photophobia plaques pneumothorax
pruritus psychosis ptosis purpura purpuric rash recurrent retention rigidity seizure seizures shock spasticity stiffness
stroke sweats swelling tachycardia tetany thrombosis tinnitus tremor ulcer ulcers vertigo vesicles vomiting weakness
wheeze`.split(/\s+/));
// Words that describe course rather than a finding: useful, but only after findings.
const WEAK = new Set(["recurrent", "falls", "mass", "memory", "fatigue", "depression", "collapse", "blurred", "retention", "hypertension"]);
const NOT_FINDINGS = new Set(["diagnosis", "prognosis", "analysis", "urinalysis", "dialysis", "hemodialysis", "haemodialysis", "thrombolysis", "fibrinolysis", "diploma", "aroma"]);
// A negated finding would steer the search toward conditions already excluded.
const NEGATED = /\b(?:no|not|without|denie[sd]|denying|negative for|absence of|absent|excluded|excludes|never)\b[^.;:]*?(?=[.;:]|\bbut\b|\bhowever\b|\bthen\b|$)/gi;

export function clinicalSearchTerms(presentation: string, limit = 4): string[] {
  const asserted = presentation.slice(0, 20_000).replace(NEGATED, " ");
  const seen = new Map<string, { word: string; strength: number; order: number }>();
  let order = 0;
  for (const word of asserted.toLowerCase().match(/\p{L}{4,}/gu) ?? []) {
    order++;
    if (seen.has(word) || NOT_FINDINGS.has(word)) continue;
    const strength = WEAK.has(word) ? 1 : FINDING_SUFFIX.test(word) ? 3 : FINDINGS.has(word) ? 2 : 0;
    if (strength) seen.set(word, { word, strength, order });
  }
  const terms = [...seen.values()].sort((a, b) => b.strength - a.strength || a.order - b.order).slice(0, limit).map(entry => entry.word);
  if (terms.length) return terms;
  // Nothing recognised: use the longest plain words instead of guessing.
  return [...new Set(asserted.toLowerCase().match(/\p{L}{6,}/gu) ?? [])]
    .sort((a, b) => b.length - a.length).slice(0, 3);
}
