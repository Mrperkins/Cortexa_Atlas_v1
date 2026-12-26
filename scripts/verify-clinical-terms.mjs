import assert from "node:assert/strict";
import { clinicalSearchTerms } from "../server/clinical-terms.ts";

const terms = clinicalSearchTerms("Previously healthy child with acute arm weakness, ptosis and dysphagia. No fever or diarrhoea. Cerebrospinal fluid was unremarkable. Treated with steroids.");
assert.deepEqual(new Set(terms), new Set(["ptosis", "dysphagia", "weakness"]), "Findings only: no sentence openers and nothing the patient does not have");

const later = clinicalSearchTerms(`${"The history was taken at the clinic. ".repeat(20)}She then developed purpura and pneumothorax.`);
assert.deepEqual(later.sort(), ["pneumothorax", "purpura"], "Findings late in a long narrative still count");

assert.deepEqual(clinicalSearchTerms("Denies headache, vomiting or rash, but has seizures. Urinalysis normal."), ["seizures"]);
assert.ok(clinicalSearchTerms("Fever, cough, rash, headache, vomiting, seizures, weakness").length <= 4, "PubMed requires every term, so the list stays short");
assert.deepEqual(clinicalSearchTerms("Fever fever FEVER"), ["fever"]);
assert.ok(clinicalSearchTerms("Patient reports feeling strange since yesterday evening").length > 0, "Unrecognised wording still produces a search");
assert.deepEqual(clinicalSearchTerms(""), []);
console.log("Clinical search terms passed (findings over capitals, negation, late findings, limits and plain-wording fallback).");
