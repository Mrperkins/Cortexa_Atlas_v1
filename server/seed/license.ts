// Seed-corpus license policy.
//
// Cold-start seeding may ONLY admit sources whose license permits commercial use
// and redistribution inside a product index. Research-only / NonCommercial / DUA
// data (MIMIC, PMC-Patients, WHO/DON, BMJ Case Reports, OMIM descriptive text)
// must never enter the production `cases` table — it can only ever be used to
// benchmark, in a physically separate store.
//
// This module is the single gate. Every seed source declares its license; the
// loader calls assertCommercialUse() before any case is emitted for import.

export type SeedLicense =
  | "CC0-1.0"
  | "CC-BY-4.0"
  | "CC-BY-3.0"
  | "CC-BY-SA-4.0"
  | "US-PUBLIC-DOMAIN" // US federal work (openFDA, ClinicalTrials.gov, CDC, NPPES)
  | "HPO" // custom HPO license: commercial OK, attribution + version, no modified redistribution
  // --- below: NOT admissible to the production index ---
  | "CC-BY-NC-4.0"
  | "CC-BY-NC-SA-3.0-IGO"
  | "PHYSIONET-DUA"
  | "PROPRIETARY"
  | "UNKNOWN";

// Licenses cleared for the commercial production corpus.
const COMMERCIAL_OK: ReadonlySet<SeedLicense> = new Set<SeedLicense>([
  "CC0-1.0",
  "CC-BY-4.0",
  "CC-BY-3.0",
  "CC-BY-SA-4.0",
  "US-PUBLIC-DOMAIN",
  "HPO",
]);

export function isCommercialUseOk(license: SeedLicense): boolean {
  return COMMERCIAL_OK.has(license);
}

export class LicenseViolationError extends Error {
  sourceName: string;
  license: SeedLicense;
  constructor(sourceName: string, license: SeedLicense) {
    super(
      `Refusing to seed "${sourceName}": license "${license}" is not cleared for the commercial production corpus. ` +
        `Research-only/NonCommercial/DUA data must be kept out of the cases index.`,
    );
    this.name = "LicenseViolationError";
    this.sourceName = sourceName;
    this.license = license;
  }
}

// Hard gate — throws rather than silently dropping, so a misconfigured source
// fails loudly in CI instead of leaking restricted data into the index.
export function assertCommercialUse(sourceName: string, license: SeedLicense): void {
  if (!isCommercialUseOk(license)) {
    throw new LicenseViolationError(sourceName, license);
  }
}
