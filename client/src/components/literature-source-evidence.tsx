import React from "react";
import { manualSourceProvenanceSchema } from "../../../shared/source-provenance.ts";

export function LiteratureSourceEvidence({ provenance }: { provenance: unknown }) {
  const parsed = manualSourceProvenanceSchema.safeParse(provenance);
  if (!parsed.success) return <section aria-label="Source evidence"><p>Source provenance unavailable. Legacy source and date fields have not been verified.</p></section>;
  const p = parsed.data;
  return <section aria-label="Source evidence" style={{ padding: 12, fontSize: 12, lineHeight: 1.6, overflowWrap: "anywhere" }}>
    <p>Declared source: {p.sourceName ?? "Unknown"}. Source attribution is unverified; source rights are not verified.</p>
    <p>Reported publication: {p.publication.value ?? "Unknown"}{p.publication.precision ? ` (${p.publication.precision} precision)` : ""}. Metadata state: {p.publication.state}.</p>
    {p.publication.state !== "reported" && (p.publication.supplied.sourcePubDate || p.publication.supplied.pubDate) &&
      <p>Supplied publication fields — sourcePubDate: {p.publication.supplied.sourcePubDate ?? "Unknown"}; pubDate: {p.publication.supplied.pubDate ?? "Unknown"}. These do not establish a publication event.</p>}
    <p>Reported case date: {p.reportedCaseDate ?? "Unknown"}. Imported: {p.ingestedAt}.</p>
    {(p.sourceReference.pmid || p.sourceReference.url) && <p>Supplied reference (unverified): PMID {p.sourceReference.pmid ?? "Unknown"}; URL {p.sourceReference.url ?? "Unknown"}.</p>}
    <p>Declared license: {p.declaredLicense}. A license label and a citation identifier do not authorize clinical use.</p>
  </section>;
}
