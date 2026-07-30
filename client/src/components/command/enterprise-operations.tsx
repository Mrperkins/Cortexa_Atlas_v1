import {
  ArrowRightLeft,
  Building2,
  Cable,
  Clock3,
  DatabaseZap,
  ShieldAlert,
} from "lucide-react";
import type {
  ConnectorHealth,
  EnterpriseOverview,
} from "@/command/types";
import { G } from "@/lib/constants";

function Section({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}) {
  return (
    <section style={{ border: "1px solid rgba(255,255,255,.08)", borderRadius: 14, background: "#0a1828", overflow: "hidden" }}>
      <div style={{ padding: 13, borderBottom: "1px solid rgba(255,255,255,.07)" }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: "#6f879b", letterSpacing: ".11em" }}>{eyebrow}</div>
        <h2 style={{ margin: "5px 0 0", fontSize: 14 }}>{title}</h2>
      </div>
      {children}
    </section>
  );
}

export function EnterpriseOperations({
  enterprise,
  connectors,
}: {
  enterprise: EnterpriseOverview | undefined;
  connectors: ConnectorHealth[];
}) {
  return (
    <div style={{ margin: "0 18px 18px", display: "grid", gap: 12 }}>
      <div className="atlas-wave3-three" style={{ gap: 10 }}>
        <div style={{ padding: 13, borderRadius: 11, background: "#0a1828", border: "1px solid rgba(255,255,255,.08)" }}>
          <Building2 size={15} color="#75c9bc" />
          <div style={{ marginTop: 8, fontFamily: G.serif, fontSize: 23 }}>{enterprise?.capacity.length ?? 0}</div>
          <div style={{ fontFamily: G.mono, fontSize: 7, color: "#71889c" }}>CAPACITY SNAPSHOTS</div>
        </div>
        <div style={{ padding: 13, borderRadius: 11, background: "#0a1828", border: "1px solid rgba(255,255,255,.08)" }}>
          <ArrowRightLeft size={15} color="#7fb3de" />
          <div style={{ marginTop: 8, fontFamily: G.serif, fontSize: 23 }}>{enterprise?.transfers.length ?? 0}</div>
          <div style={{ fontFamily: G.mono, fontSize: 7, color: "#71889c" }}>TRANSFER EPISODES</div>
        </div>
        <div style={{ padding: 13, borderRadius: 11, background: "#0a1828", border: "1px solid rgba(255,255,255,.08)" }}>
          <Cable size={15} color="#d6aa68" />
          <div style={{ marginTop: 8, fontFamily: G.serif, fontSize: 23 }}>{enterprise?.connectorSandboxes.length ?? 0}</div>
          <div style={{ fontFamily: G.mono, fontSize: 7, color: "#71889c" }}>CONNECTOR SANDBOXES</div>
        </div>
      </div>

      <div className="atlas-wave3-two" style={{ gap: 12 }}>
        <Section title="Facility and transfer intelligence" eyebrow="VERIFIED SYNTHETIC SNAPSHOTS">
          <div style={{ display: "grid" }}>
            {(enterprise?.capacity ?? []).map(snapshot => (
              <div key={snapshot.id} style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.06)", display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 11 }}>{snapshot.facilityId.replace("SYN-FAC-", "")}</strong>
                  <div style={{ marginTop: 4, color: "#859caf", fontSize: 10 }}>
                    {snapshot.metric.replaceAll("_", " ")} ·{" "}
                    {snapshot.value === null
                      ? "Value unavailable"
                      : `${snapshot.value} ${snapshot.unit ?? ""}`}
                  </div>
                </div>
                <span style={{ fontFamily: G.mono, fontSize: 7, color: snapshot.availability === "available" ? "#7bd3c5" : "#e5b56c" }}>
                  {snapshot.availability.toUpperCase()}
                </span>
              </div>
            ))}
            {(enterprise?.transfers ?? []).map(transfer => (
              <div key={transfer.id} style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.06)" }}>
                <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
                  <ArrowRightLeft size={13} color="#78aeda" />
                  <strong style={{ fontSize: 11 }}>
                    {transfer.originFacilityId.replace("SYN-FAC-", "")} →{" "}
                    {transfer.destinationFacilityId?.replace("SYN-FAC-", "") ?? "unassigned"}
                  </strong>
                </div>
                <div style={{ marginTop: 5, color: "#859caf", fontSize: 9, lineHeight: 1.5 }}>
                  {transfer.status.replaceAll("_", " ")} · {transfer.reason}
                </div>
              </div>
            ))}
            {!enterprise?.capacity.length && (
              <div style={{ padding: 16, color: "#8297aa", fontSize: 11 }}>
                No synthetic enterprise scenario installed.
              </div>
            )}
          </div>
        </Section>

        <Section title="Connector truth and recovery" eyebrow="NO CONNECTOR CLAIMS WITHOUT HEALTH">
          <div style={{ display: "grid" }}>
            {connectors.map(connector => (
              <div key={connector.id} style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.06)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong style={{ fontSize: 11 }}>{connector.displayName}</strong>
                  <span style={{ fontFamily: G.mono, fontSize: 7, color: connector.state === "healthy" ? "#78d2c4" : "#e2b16c" }}>
                    {connector.state.toUpperCase()}
                  </span>
                </div>
                <div style={{ marginTop: 5, display: "flex", gap: 10, color: "#8298aa", fontSize: 9, flexWrap: "wrap" }}>
                  <span>{connector.authenticated ? "Authenticated" : "Not authenticated"}</span>
                  <span>{connector.recordsImported} imported</span>
                  <span>{connector.currentLagSeconds === null ? "Lag unknown" : `${connector.currentLagSeconds}s lag`}</span>
                </div>
              </div>
            ))}
            {(enterprise?.connectorRecovery ?? []).map(recovery => (
              <div key={recovery.id} style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.06)", background: "rgba(205,151,61,.05)" }}>
                <div style={{ display: "flex", gap: 7, alignItems: "center", color: "#e1b370" }}>
                  <Clock3 size={13} />
                  <strong style={{ fontSize: 10 }}>
                    Retry {recovery.attemptNumber} · {recovery.state}
                  </strong>
                </div>
                <div style={{ marginTop: 5, color: "#9e947f", fontSize: 9, lineHeight: 1.5 }}>
                  {recovery.reason} No remote system was contacted.
                </div>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <section style={{ padding: 13, borderRadius: 12, border: "1px solid rgba(210,151,64,.24)", background: "rgba(210,151,64,.08)", display: "flex", gap: 10, alignItems: "flex-start" }}>
        <ShieldAlert size={17} color="#e0af66" />
        <div>
          <div style={{ fontWeight: 800, fontSize: 11, color: "#edc78d" }}>Enterprise activation remains blocked</div>
          <div style={{ marginTop: 4, color: "#bda98a", fontSize: 10, lineHeight: 1.55 }}>
            SMART on FHIR, HL7 v2, NEMSIS, laboratory, remote-monitoring,
            transfer, and capacity contracts are represented by synthetic
            sandboxes only. Credentials, license approval, transport, and real
            patient data are absent by design.
          </div>
        </div>
        <DatabaseZap size={15} color="#a68e67" style={{ marginLeft: "auto" }} />
      </section>
    </div>
  );
}
