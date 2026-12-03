import {CaseHistoryPanel} from "./case-history";
import {PublicSourceJobsPanel} from "./public-source-jobs";
import { SourceManifestPanel } from "./source-manifests";
import { WorldDraftPanel } from "./world-drafts";
import {
  Ban,
  CheckCircle2,
  Database,
  GitMerge,
  LockKeyhole,
  Microscope,
  Network,
  ShieldCheck,
} from "lucide-react";
import type { EnterpriseOverview, Wave3Status } from "@/command/types";
import { G } from "@/lib/constants";
import { ClinicianActorLinksPanel } from "./clinician-actor-links";
import { ReputationReconciliationPanel } from "./reputation-reconciliation";
import { ModelReadinessPanel } from "./model-readiness";
import { WorldEvidencePreviewPanel } from "./world-evidence-preview";

const NEXT_ACTION_STATE: Record<string, string | undefined> = {
  preview: "approved",
  approved: "committing",
  committing: "committed",
  committed: "confirmed",
  confirmed: "reconciled",
};

function Gate({
  label,
  blocked,
}: {
  label: string;
  blocked: boolean;
}) {
  return (
    <div style={{ padding: "8px 9px", borderRadius: 8, background: blocked ? "rgba(204,112,76,.08)" : "rgba(74,171,153,.08)", border: `1px solid ${blocked ? "rgba(204,112,76,.18)" : "rgba(74,171,153,.18)"}`, display: "flex", gap: 7, alignItems: "center" }}>
      {blocked ? <LockKeyhole size={12} color="#dd956f" /> : <CheckCircle2 size={12} color="#76cdbf" />}
      <span style={{ fontSize: 9, color: blocked ? "#cba08b" : "#9bcfc7" }}>{label}</span>
    </div>
  );
}

export function GovernanceCenter({
  status,
  enterprise,
  onAdvanceAction,
  advancingActionId,
}: {
  status: Wave3Status | undefined;
  enterprise: EnterpriseOverview | undefined;
  onAdvanceAction: (actionId: string, state: string) => void;
  advancingActionId: string | null;
}) {
  const action = enterprise?.externalActions[0];
  const nextState = action ? NEXT_ACTION_STATE[action.state] : undefined;
  return (
    <div style={{ margin: "0 18px 18px", display: "grid", gap: 12 }}>
      <ClinicianActorLinksPanel enabled={!!status?.synthetic && status.navigation.includes("administration")} />
      <ReputationReconciliationPanel enabled={!!status?.synthetic && status.navigation.includes("administration")} />
      <ModelReadinessPanel enabled={!!status?.roles.includes("administrator") && status.navigation.includes("administration")} />
      <WorldEvidencePreviewPanel enabled={!!status?.synthetic && status.roles.includes("administrator") && status.navigation.includes("administration")} />
      <WorldDraftPanel enabled={!!status?.synthetic && status.roles.includes("administrator") && status.navigation.includes("administration")} />
      <CaseHistoryPanel enabled={!!status?.synthetic && status.roles.includes("administrator") && status.navigation.includes("administration")} />
      <PublicSourceJobsPanel enabled={!!status?.synthetic && status.roles.includes("administrator") && status.navigation.includes("administration")} />
      <SourceManifestPanel enabled={!!status?.synthetic && status.roles.includes("administrator") && status.navigation.includes("administration")} />
      <section style={{ padding: 14, borderRadius: 14, border: "1px solid rgba(255,255,255,.08)", background: "#0a1828" }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: "#6e879c", letterSpacing: ".12em" }}>
          PRODUCTION GATE MATRIX
        </div>
        <div className="atlas-wave3-four" style={{ marginTop: 10, gap: 7 }}>
          <Gate label="Synthetic isolation" blocked={false} />
          <Gate label="Real connector transport" blocked={!status || !status.boundaries.realConnectors} />
          <Gate label="Federation transport" blocked={!status || !status.boundaries.federationTransport} />
          <Gate label="Research export" blocked={!status || !status.boundaries.researchExport} />
          <Gate label="External network delivery" blocked={!status || !status.boundaries.externalNetworkDelivery} />
          <Gate label="Production write-back" blocked={!status || !status.boundaries.productionWriteBack} />
          <Gate label="Production model use" blocked={!status || !status.boundaries.productionModelUse} />
          <Gate label="Patient speculation excluded" blocked={false} />
        </div>
      </section>

      <div className="atlas-wave3-two" style={{ gap: 12 }}>
        <section style={{ border: "1px solid rgba(255,255,255,.08)", borderRadius: 14, background: "#0a1828", overflow: "hidden" }}>
          <div style={{ padding: 13, borderBottom: "1px solid rgba(255,255,255,.07)" }}>
            <div style={{ display: "flex", gap: 7, alignItems: "center", color: "#78cfc1" }}>
              <GitMerge size={14} />
              <strong style={{ fontSize: 12 }}>Approved action lifecycle</strong>
            </div>
          </div>
          {!action ? (
            <div style={{ padding: 16, color: "#8298aa", fontSize: 10 }}>
              Install the Wave 3 scenario to create a sandbox-only write-back preview.
            </div>
          ) : (
            <div style={{ padding: 14, display: "grid", gap: 10 }}>
              <div style={{ padding: 11, borderRadius: 9, background: "#071321" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong style={{ fontSize: 11 }}>{action.actionType.replaceAll("_", " ")}</strong>
                  <span style={{ fontFamily: G.mono, fontSize: 8, color: "#79cfc2" }}>{action.state.toUpperCase()}</span>
                </div>
                <div style={{ marginTop: 6, color: "#879daf", fontSize: 9 }}>
                  {action.targetSystem} · {action.targetResourceId}
                </div>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {["preview", "approved", "committing", "committed", "confirmed", "reconciled"].map((state, index) => {
                  const currentIndex = ["preview", "approved", "committing", "committed", "confirmed", "reconciled"].indexOf(action.state);
                  return (
                    <span key={state} style={{ padding: "5px 7px", borderRadius: 999, fontFamily: G.mono, fontSize: 7, border: "1px solid rgba(255,255,255,.08)", background: index <= currentIndex ? "rgba(53,161,143,.16)" : "#071321", color: index <= currentIndex ? "#90dacf" : "#60788e" }}>
                      {state.toUpperCase()}
                    </span>
                  );
                })}
              </div>
              {nextState ? (
                <button
                  type="button"
                  disabled={advancingActionId === action.id}
                  onClick={() => onAdvanceAction(action.id, nextState)}
                  style={{ minHeight: 40, borderRadius: 8, border: `1px solid ${G.teal}`, background: `${G.teal}22`, color: "#cafff7", fontWeight: 800, cursor: "pointer" }}
                >
                  Advance synthetic adapter to {nextState}
                </button>
              ) : (
                <div style={{ color: "#8bd6ca", fontSize: 10 }}>
                  Synthetic receipt reconciled. External delivery remained false.
                </div>
              )}
              <div style={{ color: "#7d91a3", fontSize: 9, lineHeight: 1.55 }}>
                Every transition is immutable and replayable. The adapter performs
                no network request and is permanently production-ineligible.
              </div>
            </div>
          )}
        </section>

        <section style={{ border: "1px solid rgba(255,255,255,.08)", borderRadius: 14, background: "#0a1828", overflow: "hidden" }}>
          <div style={{ padding: 13, borderBottom: "1px solid rgba(255,255,255,.07)", display: "flex", gap: 7, alignItems: "center", color: "#89bce4" }}>
            <Network size={14} />
            <strong style={{ fontSize: 12 }}>Federation privacy preview</strong>
          </div>
          <div style={{ padding: 14 }}>
            <div style={{ display: "grid", gap: 7 }}>
              {(enterprise?.federatedPrivacyPreview ?? []).map(cell => (
                <div key={cell.cellId} style={{ padding: 9, borderRadius: 8, background: "#071321", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ fontSize: 10 }}>{cell.cellId}</span>
                  <span style={{ fontFamily: G.mono, fontSize: 8, color: cell.suppressed ? "#d5a169" : "#7fcfc3" }}>
                    {cell.suppressed
                      ? `SUPPRESSED · ${cell.suppressionReason}`
                      : `${cell.count} · ${cell.sourceOrganizationCount} ORGS`}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 9, color: "#7e93a5", fontSize: 9, lineHeight: 1.55 }}>
              Small-cell and independent-organization rules run locally. No peer
              endpoint or credential exists.
            </div>
          </div>
        </section>
      </div>

      <div className="atlas-wave3-two" style={{ gap: 12 }}>
        <section style={{ padding: 14, borderRadius: 14, border: "1px solid rgba(255,255,255,.08)", background: "#0a1828" }}>
          <div style={{ display: "flex", gap: 7, alignItems: "center", color: "#bcabea" }}>
            <Microscope size={14} />
            <strong style={{ fontSize: 12 }}>Research governance</strong>
          </div>
          {(enterprise?.researchCohorts ?? []).map(cohort => (
            <div key={cohort.id} style={{ marginTop: 10, padding: 11, borderRadius: 9, background: "#071321" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong style={{ fontSize: 10 }}>{cohort.name}</strong>
                <span style={{ fontFamily: G.mono, fontSize: 7, color: "#d7a968" }}>{cohort.reviewState.toUpperCase().replaceAll("_", " ")}</span>
              </div>
              <div style={{ marginTop: 6, color: "#8499ab", fontSize: 9, lineHeight: 1.5 }}>
                k ≥ {cohort.minimumCellSize} · expires {cohort.expiresAt ? new Date(cohort.expiresAt).toLocaleDateString() : "unknown"} · export eligible: no
              </div>
            </div>
          ))}
          {!enterprise?.researchCohorts.length && (
            <div style={{ marginTop: 10, color: "#8298aa", fontSize: 10 }}>No governed cohort preview installed.</div>
          )}
        </section>

        <section style={{ padding: 14, borderRadius: 14, border: "1px solid rgba(255,255,255,.08)", background: "#0a1828" }}>
          <div style={{ display: "flex", gap: 7, alignItems: "center", color: "#82c9d9" }}>
            <Database size={14} />
            <strong style={{ fontSize: 12 }}>Model governance</strong>
          </div>
          {(enterprise?.models ?? []).map(model => (
            <div key={model.id} style={{ marginTop: 10, padding: 11, borderRadius: 9, background: "#071321" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong style={{ fontSize: 10 }}>{model.name}</strong>
                <span style={{ fontFamily: G.mono, fontSize: 7, color: "#7ecfc2" }}>{model.lifecycleStage.toUpperCase().replaceAll("_", " ")}</span>
              </div>
              <div style={{ marginTop: 6, color: "#8499ab", fontSize: 9, lineHeight: 1.5 }}>
                v{model.modelVersion} · outcome-confirmed labels only · production eligible: no
              </div>
            </div>
          ))}
          {!enterprise?.models.length && (
            <div style={{ marginTop: 10, color: "#8298aa", fontSize: 10 }}>No governed model registered.</div>
          )}
        </section>
      </div>

      <section style={{ padding: 13, borderRadius: 12, border: "1px solid rgba(202,105,72,.22)", background: "rgba(202,105,72,.07)", display: "flex", gap: 9 }}>
        <Ban size={15} color="#dd906f" />
        <div style={{ color: "#c9a08d", fontSize: 9, lineHeight: 1.55 }}>
          Production activation cannot be inferred from a green sandbox proof.
          Identity, consent, licenses, real connector health, clinical validation,
          privacy review, federation agreements, write-back approval, and recovery
          evidence remain explicit owner-controlled gates.
        </div>
        <ShieldCheck size={15} color="#8dcfc4" style={{ marginLeft: "auto" }} />
      </section>
    </div>
  );
}
