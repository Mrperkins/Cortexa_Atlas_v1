/** A legacy origin/license label is a declaration, not patient entitlement or
 * verified public-knowledge admission. Canonical resolution remains required.
 */
export const LEGACY_ARCHIVE_ACCESS_VERSION = "legacy_archive_boundary_v1";
export const LEGACY_ARCHIVE_UNAVAILABLE_CODE = "ATLAS_LEGACY_ARCHIVE_SCOPE_UNRESOLVED";
export const LEGACY_ARCHIVE_UNAVAILABLE_MESSAGE = "Case evidence is unavailable for this access scope.";
export function isLegacyArchiveQuery(key: readonly unknown[]): boolean {
  return typeof key[0] === "string" && (/^\/api\/cases(?:\/|\?|$)/.test(key[0]) || /^\/api\/case-studies(?:\/|\?|$)/.test(key[0]) || /^\/api\/vectors\/[^/]+\/cases(?:\?|$)/.test(key.filter(v => typeof v === "string").join("/")) || /^\/api\/(?:alerts|profile)(?:\?|$)/.test(key[0]));
}
