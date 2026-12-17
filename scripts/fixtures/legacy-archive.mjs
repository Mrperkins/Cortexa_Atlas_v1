import ts from "typescript";
import * as orm from "drizzle-orm";
import * as tables from "../../shared/schema.ts";
import { assertLegacyArchiveAccess, assertLegacyDerivedAccess } from "../../server/security/legacy-archive.ts";
import { buildArchivePatternSignal } from "../../server/safety/truth.ts";
import { parseSource, namedFunction } from "./realtime-auth.mjs";
export const ARCHIVE_METHODS = ["getCases","getCase","getCasesPaginated","getCasesForMap","getCasesForTicker","getRecentCases","getCasesByTag","getSimilarCases","searchCasesByText","searchCasesByVector","getCaseStudies","getAlerts","getAlertsWithCases","getUserProfile"];
export const DERIVED_METHODS = ["getTagCountsSQL","getArchivePatternData","getSignalPatterns","getVectors","computeTrendingVectors","getCaseCount","getAggregateStats","getPlatformAccuracyStats"];
export function actualArchiveStorage(db, path="server/storage.ts") {
  const source=parseSource(path), bindings={db,...orm,...tables,drizzleCount:orm.count,assertLegacyArchiveAccess,assertLegacyDerivedAccess,buildArchivePatternSignal};
  for(const name of ["rawSqlRowToCase","caseRowToCase","studyRowToStudy","alertRowToAlert"])bindings[name]=namedFunction(source,name,bindings);
  const storage={};
  function visit(n){if(ts.isMethodDeclaration(n)&&[...ARCHIVE_METHODS,...DERIVED_METHODS,"getSourceImportTotals","rowToListItem"].includes(n.name?.getText(source))){
    const async=n.modifiers?.some(m=>m.kind===ts.SyntaxKind.AsyncKeyword)?"async ":"";
    const declaration=n.getText(source).replace(/^private\s+/,"").replace(/^async\s+/,"");
    const js=ts.transpileModule("("+async+"function "+declaration+")",{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
    storage[n.name.getText(source)]=new Function(...Object.keys(bindings),"return "+js)(...Object.values(bindings));
  }ts.forEachChild(n,visit)}visit(source);return storage;
}
