import crypto from "node:crypto";
import { runLegacyArchiveRequest } from "../../server/security/legacy-archive.ts";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { parseJwt, verifyParsedJwt } from "../../server/security/token.ts";
import { getRuntimeInfo } from "../../server/safety/truth.ts";
import { assertPrincipalDeploymentScope } from "../../server/security/deployment-scope.ts";
import { evaluatePolicy, ATLAS_ROLES, PURPOSES_OF_USE } from "../../shared/security.ts";

export function parseSource(path) { return ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true); }
export function compileNode(node, file, bindings) {
  const code = ts.transpileModule("(" + node.getText(file).replace(/^export\s+/, "") + ")", { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  return new Function(...Object.keys(bindings), "return " + code)(...Object.values(bindings));
}
export function namedFunction(file, name, bindings) {
  const node = file.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === name);
  if (!node) throw Error("missing actual function: " + name);
  return compileNode(node, file, bindings);
}
export function actualGovernanceResolver(db, orm, tables) {
  const source = parseSource("server/security/governance.ts");
  const bindings = { db, ...orm, ...tables, ATLAS_ROLES, PURPOSES_OF_USE };
  for (const name of ["intersectScope", "validRoles", "validPurposes"]) bindings[name] = namedFunction(source, name, bindings);
  return namedFunction(source, "resolveGovernedPrincipal", bindings);
}
export function createAuthHarness(resolveGovernedPrincipal = async p => p) {
  const source = parseSource("server/security/auth.ts");
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const counts = { governedReads: 0, audits: 0, consentReads: 0 };
  const bindings = { crypto, getRuntimeInfo, assertPrincipalDeploymentScope, parseJwt, verifyParsedJwt, runLegacyArchiveRequest,
    resolveSigningKey: async () => publicKey,
    resolveGovernedPrincipal: async (...args) => { counts.governedReads++; return resolveGovernedPrincipal(...args); },
    evaluatePolicy, evaluateConsent: async () => { counts.consentReads++; return { allowed: true, reason: "synthetic_fixture", directiveId: null, subjectRef: null }; },
    persistDecision: async () => { counts.audits++; },
  };
  for (const name of ["requireConfig", "maxTokenLifetimeSeconds", "bearerToken", "resolveAuthMode", "syntheticPrincipal", "safeRequestId", "requireContext", "jwtPrincipal"]) bindings[name] = namedFunction(source, name, bindings);
  const declaration = source.statements.filter(ts.isVariableStatement).flatMap(s => [...s.declarationList.declarations]).find(d => d.name.getText(source) === "atlasSecurityContext");
  const middleware = compileNode(declaration.initializer, source, bindings);
  const requirePermission = namedFunction(source, "requireAtlasPermission", bindings);
  const sign = (overrides = {}) => {
    const now = Math.floor(Date.now() / 1000);
    const claims = { iss: "https://synthetic.identity.test", aud: "synthetic-atlas", sub: "SYN-SUBJECT", exp: now + 600, iat: now, jti: crypto.randomUUID(),
      tenant_id: "synthetic-tenant", organization_id: "synthetic-organization", data_environment: "development", actor_id: "SYN-ACTOR", actor_type: "human", roles: ["clinician"], purpose_of_use: "treatment", ...overrides };
    const segments = [Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url"), Buffer.from(JSON.stringify(claims)).toString("base64url")];
    const input = segments.join("."); return input + "." + crypto.sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
  };
  return { middleware, requirePermission, principal: bindings.jwtPrincipal, counts, sign, publicKey };
}
export function configuredFixtureEnvironment() {
  const names = ["ATLAS_AUTH_MODE", "ATLAS_AUTH_ISSUER", "ATLAS_AUTH_AUDIENCE", "ATLAS_TENANT_ID", "ATLAS_ORGANIZATION_ID", "ATLAS_DATA_ENVIRONMENT", "NODE_ENV", "PGOPTIONS"];
  const old = Object.fromEntries(names.map(n => [n, process.env[n]]));
  process.env.ATLAS_AUTH_MODE = "jwt"; process.env.ATLAS_AUTH_ISSUER = "https://synthetic.identity.test";
  process.env.ATLAS_AUTH_AUDIENCE = "synthetic-atlas"; process.env.NODE_ENV = "test";
  for (const n of ["ATLAS_TENANT_ID", "ATLAS_ORGANIZATION_ID", "ATLAS_DATA_ENVIRONMENT", "PGOPTIONS"]) delete process.env[n];
  return () => { for (const n of names) { if (old[n] === undefined) delete process.env[n]; else process.env[n] = old[n]; } };
}
export const request = token => ({ header: name => name === "authorization" ? "Bearer " + token : undefined, path: "/api/events", method: "GET" });
