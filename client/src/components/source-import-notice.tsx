import React from "react";

export function SourceImportNotice({ eligibleCount, excludedCount }: { eligibleCount: number; excludedCount: number }) {
  return <section aria-label="Source import requirements" style={{ padding: "10px 16px", fontSize: 12, lineHeight: 1.5 }}>
    <p>Imports require a recognized declared license. Unknown or restricted licenses and metadata-only records stay outside the case index. A license label does not establish verified source authorization.</p>
    <p>Each admitted batch saves new cases and teaching studies together. Existing cases are skipped; older incomplete imports require separate review. If the response is unavailable, refresh before retrying.</p>
    <p>Missing sources and publication dates remain unknown. Supplied case dates are separate from reported publication and server import time; source declarations do not establish verified provenance.</p>
    <p role="status">Eligible for the minimum import check: {eligibleCount}. Excluded for metadata or license: {excludedCount}.</p>
  </section>;
}
