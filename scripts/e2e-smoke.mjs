// End-to-end smoke for the Co-Pilot <-> Atlas loop against a RUNNING Atlas.
//   docker compose up --build        # in another terminal
//   node scripts/e2e-smoke.mjs
//
// Exercises Phase 2 (trajectory push), Phase 3 (outcome backfill), and Phase 4a
// (federated export) — none of which need external API keys. The Phase 1/3 LLM
// `ddx` step is optional and only runs if the Atlas instance has Voyage+Anthropic keys.
//
// Idempotent: safe to re-run (deterministic ids, ON CONFLICT DO NOTHING server-side).

const BASE = process.env.ATLAS_BASE_URL || "http://localhost:5000";
const KEY = process.env.FEDERATION_API_KEY || "dev-federation-key";

let failures = 0;
const ok = (name, cond) => { console.log(`  ${cond ? "ok  " : "FAIL"}- ${name}`); if (!cond) failures++; };
const j = async (res) => { try { return await res.json(); } catch { return null; } };

async function waitForAtlas(tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`${BASE}/api/stats/aggregate`);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

const SREF = "smoke-sess-1";
const CASE_ID = `POC-${SREF}`;
const pocCase = {
  id: CASE_ID,
  session_ref: SREF,
  origin: "point_of_care",
  symptoms: "fever, hypotension, tachycardia, altered mentation",
  presentation: "58yo with septic shock: fever 39.1, MAP 58, lactate 4.2, tachypnea, confusion.",
  tags: ["SEPSIS", "HYPOTENSION"],
  trajectory_steps: [
    { seq: 0, tOffsetMin: 0, tool: "SepsisTool", kind: "recommendation", action: "Start sepsis bundle + 30ml/kg crystalloid", accepted: true },
    { seq: 1, tOffsetMin: 14, tool: "TitrationEngine", kind: "action", action: "Norepinephrine 0.05 mcg/kg/min", accepted: true },
    { seq: 2, tOffsetMin: 35, tool: "TitrationEngine", kind: "override", action: "Add vasopressin", accepted: false, overrideOf: "clinician escalated norepinephrine instead" },
  ],
  trajectory_text: "T+0m [SepsisTool] Start sepsis bundle — accepted; T+14m [TitrationEngine] Norepinephrine 0.05 — accepted; T+35m [TitrationEngine] Add vasopressin — OVERRIDDEN",
  resolved: false,
};

async function main() {
  console.log(`Atlas e2e smoke -> ${BASE}`);
  if (!(await waitForAtlas())) { console.log("FAIL- Atlas did not become reachable"); process.exit(1); }

  console.log("Phase 2 — push point-of-care trajectory:");
  const push = await fetch(`${BASE}/api/federate/push`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-cortexa-network-key": KEY },
    body: JSON.stringify({ networkName: "smoke-icu", cases: [pocCase] }),
  });
  ok("push accepted (200)", push.ok);
  const pushBody = await j(push);
  ok("imported >=1 or already present", pushBody && (pushBody.imported >= 1 || pushBody.imported === 0));

  console.log("read back the case:");
  const got = await j(await fetch(`${BASE}/api/cases/${CASE_ID}`));
  const c = got?.case ?? got;
  ok("case exists", Boolean(c && c.id === CASE_ID));
  ok("origin = point_of_care", c?.origin === "point_of_care");
  ok("trajectory persisted", Array.isArray(c?.trajectorySteps ?? c?.trajectory_steps) && (c?.trajectorySteps ?? c?.trajectory_steps).length === 3);

  console.log("Phase 3 — backfill outcome by session_ref:");
  const outcome = await fetch(`${BASE}/api/outcomes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sessionRef: SREF, diagnosis: "Septic shock 2/2 pyelonephritis", pivot: "Urine culture + CT abdomen/pelvis", treatment: "Broad-spectrum abx + norepinephrine", daysToResolution: "3" }),
  });
  ok("outcome accepted (200)", outcome.ok);
  const resolved = await j(await fetch(`${BASE}/api/cases/${CASE_ID}`));
  const rc = resolved?.case ?? resolved;
  ok("case now resolved", rc?.resolved === true);
  ok("diagnosis backfilled", typeof rc?.dx === "string" && rc.dx.toLowerCase().includes("septic"));

  console.log("Phase 4a — federated export includes the trajectory, not the session_ref:");
  const exp = await j(await fetch(`${BASE}/api/federate/export?limit=500`, { headers: { "x-cortexa-network-key": KEY } }));
  const exported = (exp?.cases || []).find((x) => x.id === CASE_ID);
  ok("resolved POC case is exported", Boolean(exported));
  ok("trajectory_text federated", typeof exported?.trajectory_text === "string" && exported.trajectory_text.length > 0);
  ok("session_ref NOT federated", exported && !("session_ref" in exported));

  console.log("Phase 1/3 — trajectory-aware ddx (optional; needs Voyage+Anthropic keys):");
  try {
    const ddx = await fetch(`${BASE}/api/ddx/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        presentation: "60yo septic shock, hypotension, elevated lactate, fever, confusion — early management.",
        mode: "trajectory",
        trajectory: [{ seq: 0, tOffsetMin: 0, tool: "SepsisTool", action: "Start sepsis bundle" }],
      }),
    });
    if (ddx.ok) {
      const d = await j(ddx);
      ok("ddx returns a differential", Array.isArray(d?.differential));
      ok("ddx returns similarTrajectories field", Array.isArray(d?.similarTrajectories));
    } else {
      console.log(`  skip - ddx returned ${ddx.status} (likely missing Voyage/Anthropic keys) — non-fatal`);
    }
  } catch (e) {
    console.log(`  skip - ddx unreachable (${e.message}) — non-fatal`);
  }

  console.log("");
  if (failures === 0) console.log("ALL E2E SMOKE CHECKS PASSED");
  else { console.log(`${failures} CHECK(S) FAILED`); process.exit(1); }
}

main().catch((e) => { console.error("smoke error:", e); process.exit(1); });
