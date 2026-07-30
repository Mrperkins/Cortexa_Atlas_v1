import {
  DATA_ENVIRONMENTS,
  type ArchivePatternSignal,
  type DataEnvironment,
  type MetadataOnlyLiteratureRecord,
  type RuntimeInfo,
} from "../../shared/runtime.ts";

const environmentSet = new Set<string>(DATA_ENVIRONMENTS);

export function resolveDataEnvironment(
  configured = process.env.ATLAS_DATA_ENVIRONMENT,
  nodeEnvironment = process.env.NODE_ENV,
): DataEnvironment {
  if (configured && environmentSet.has(configured)) {
    return configured as DataEnvironment;
  }
  return nodeEnvironment === "production" ? "production" : "development";
}

export function isDemoDataEnabled(
  dataEnvironment: DataEnvironment,
  configured = process.env.ATLAS_ENABLE_DEMO_DATA,
): boolean {
  return dataEnvironment === "demo" && configured === "true";
}

export function getRuntimeInfo(
  configuredEnvironment = process.env.ATLAS_DATA_ENVIRONMENT,
  nodeEnvironment = process.env.NODE_ENV,
  configuredDemoData = process.env.ATLAS_ENABLE_DEMO_DATA,
): RuntimeInfo {
  const dataEnvironment = resolveDataEnvironment(configuredEnvironment, nodeEnvironment);
  const demoDataEnabled = isDemoDataEnabled(dataEnvironment, configuredDemoData);

  const labels: Partial<Record<DataEnvironment, string>> = {
    demo: "SYNTHETIC DEMO DATA — NOT FOR CLINICAL USE",
    synthetic_validation: "SYNTHETIC VALIDATION DATA — NOT FOR CLINICAL USE",
    development: "DEVELOPMENT ENVIRONMENT — NOT FOR CLINICAL USE",
    staging: "STAGING ENVIRONMENT — NOT FOR CLINICAL USE",
  };

  return {
    dataEnvironment,
    demoDataEnabled,
    bannerRequired: dataEnvironment !== "production",
    bannerLabel: labels[dataEnvironment] ?? null,
  };
}

function cleanLabel(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.trim().replace(/\s+/g, " ");
  return cleaned || fallback;
}

export function buildArchivePatternSignal(input: {
  id: string;
  tag: string;
  observedCount: number;
  unresolvedRecordCount?: number;
  countries?: string[];
  country?: string;
  dataEnvironment: DataEnvironment;
}): ArchivePatternSignal {
  const disease = cleanLabel(input.tag, "Unclassified");
  const countries = (input.countries ?? [])
    .map(country => cleanLabel(country, ""))
    .filter(Boolean);
  const country = cleanLabel(input.country ?? countries[0], "Unknown");
  const distinctCountries = new Set(countries).size;
  const geographicPrecision =
    distinctCountries > 1 ? "multi_country" : country !== "Unknown" ? "country" : "unknown";
  const observedCount = Math.max(0, Math.trunc(input.observedCount || 0));
  const unresolvedRecordCount = Math.max(0, Math.trunc(input.unresolvedRecordCount || 0));
  const scope =
    geographicPrecision === "multi_country"
      ? `${distinctCountries} countries`
      : geographicPrecision === "country"
        ? country
        : "records without usable geography";

  return {
    id: cleanLabel(input.id, "SIG-UNKNOWN"),
    recordKind: "signal",
    signalType: "archive_pattern",
    dataEnvironment: input.dataEnvironment,
    synthetic: input.dataEnvironment === "demo" || input.dataEnvironment === "synthetic_validation",
    isEpidemiologicalEvent: false,
    source: "Cortexa case archive",
    sourceCount: 1,
    title: `${disease} archive pattern — ${observedCount} indexed records`,
    disease,
    country,
    region: "Unknown",
    geographicPrecision,
    lat: null,
    lng: null,
    severity: "unknown",
    dclass: "unknown",
    date: null,
    cases: null,
    deaths: null,
    novel: null,
    observedCount,
    unresolvedRecordCount,
    summary:
      `${observedCount} archive records tagged ${disease} span ${scope}. ` +
      "This is a retrieval pattern, not a verified incidence change or infectious outbreak.",
    limitations: [
      "Patient-level case count unavailable; indexed records may not represent unique patients.",
      "Mortality, onset date, hospitalization, severity, and event status are unknown.",
      "Archive tags are not a population baseline and cannot establish incidence.",
      `Derived from ${1} participating archive source.`,
    ],
  };
}

export function hasSufficientClinicalContent(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const normalized = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return normalized.length >= 120 && normalized.split(" ").length >= 20;
}

export function buildMetadataOnlyLiteratureRecord(
  article: Record<string, unknown>,
  dataEnvironment: DataEnvironment,
): MetadataOnlyLiteratureRecord {
  const source = cleanLabel(article.source, "Unknown source");
  const sourceId = cleanLabel(article.pmid ?? article.doi, "unidentified");

  return {
    id: `META-${sourceId}`.replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 80),
    recordType: "metadata_only",
    dataEnvironment,
    synthetic: dataEnvironment === "demo" || dataEnvironment === "synthetic_validation",
    clinicalMatchingEligible: false,
    modelEvaluationEligible: false,
    reviewStatus: "requires_full_text_or_human_review",
    title: cleanLabel(article.title, "Untitled literature record"),
    source,
    pmid: typeof article.pmid === "string" && article.pmid.trim() ? article.pmid.trim() : null,
    sourceUrl: typeof article.url === "string" && article.url.trim() ? article.url.trim() : null,
    sourceAuthors: typeof article.authors === "string" && article.authors.trim() ? article.authors.trim() : null,
    sourceJournal: typeof article.journal === "string" && article.journal.trim() ? article.journal.trim() : null,
    sourcePubDate: typeof article.pubDate === "string" && article.pubDate.trim() ? article.pubDate.trim() : null,
    limitation:
      "Insufficient clinical content for case extraction. This bibliographic record is excluded from patient-level matching and model evaluation until full text or human review is available.",
  };
}
