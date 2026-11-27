import { QueryCache } from "@tanstack/react-query";
import { isLegacyArchiveQuery, isLegacyDerivedQuery } from "../../../shared/archive-access.ts";

/** A failed refresh is unavailable evidence, not the prior successful payload.
 * This clears only the failed archive request, not a complete identity/cache
 * lifecycle. Session-wide revocation remains a separate release requirement.
 */
export function createArchiveAwareQueryCache() {
  return new QueryCache({ onError: (_error, query) => {
    if ((isLegacyArchiveQuery(query.queryKey) || isLegacyDerivedQuery(query.queryKey))) query.setState({ data: undefined, dataUpdatedAt: 0 });
  } });
}
