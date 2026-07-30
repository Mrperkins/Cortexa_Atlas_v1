import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, UserRoundSearch } from "lucide-react";
import type { CommandSignal, SignalMember } from "@/command/types";
import { G } from "@/lib/constants";

export function AffectedPatients({
  signals,
}: {
  signals: CommandSignal[];
}) {
  const signal = signals.find(value => value.investigationId) ?? signals[0];
  const membersQuery = useQuery<{
    members: SignalMember[];
    limitations: string[];
  }>({
    queryKey: ["/api/v1/command/signals", signal?.id, "memberships"],
    enabled: !!signal,
  });
  const members = membersQuery.data?.members ?? [];

  return (
    <div
      style={{
        margin: "0 18px 18px",
        borderRadius: 14,
        border: "1px solid rgba(255,255,255,.08)",
        background: "#0a1828",
        minHeight: 430,
        overflow: "hidden",
      }}
    >
      <header
        style={{
          padding: 14,
          borderBottom: "1px solid rgba(255,255,255,.07)",
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div
            style={{
              color: "#6f879b",
              fontFamily: G.mono,
              fontSize: 8,
              letterSpacing: ".11em",
            }}
          >
            AUTHORIZED SIGNAL MEMBERSHIP
          </div>
          <h2 style={{ margin: "5px 0 0", color: "#edf4f8", fontSize: 15 }}>
            {signal?.title ?? "No active signal"}
          </h2>
        </div>
        <div
          style={{
            color: "#7fd8c9",
            fontFamily: G.mono,
            fontSize: 8,
          }}
        >
          {members.length} SYNTHETIC PATIENT REFERENCE(S)
        </div>
      </header>
      {!signal ? (
        <div
          style={{
            minHeight: 360,
            display: "grid",
            placeItems: "center",
            color: "#8297a9",
            fontSize: 11,
          }}
        >
          Detect a governed signal before reviewing affected synthetic patients.
        </div>
      ) : membersQuery.isError ? (
        <div
          style={{
            minHeight: 360,
            display: "grid",
            placeItems: "center",
            padding: 28,
            textAlign: "center",
            color: "#8ea2b4",
            fontSize: 11,
            lineHeight: 1.65,
          }}
        >
          <div>
            <ShieldCheck size={27} color={G.teal} />
            <div style={{ marginTop: 9 }}>
              Patient membership is unavailable for this role, purpose, or
              deployment environment.
            </div>
          </div>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "minmax(150px,.7fr) minmax(170px,.8fr) minmax(200px,1.2fr) minmax(150px,.7fr)",
              gap: 0,
              color: "#6f879b",
              fontFamily: G.mono,
              fontSize: 7,
              letterSpacing: ".08em",
              padding: "9px 13px",
              borderBottom: "1px solid rgba(255,255,255,.05)",
            }}
          >
            <span>PSEUDONYM</span>
            <span>FACILITY / ENCOUNTER</span>
            <span>SOURCE WORDING</span>
            <span>OBSERVED</span>
          </div>
          <div style={{ maxHeight: 500, overflow: "auto" }}>
            {members.map(member => (
              <article
                key={member.observationId}
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "minmax(150px,.7fr) minmax(170px,.8fr) minmax(200px,1.2fr) minmax(150px,.7fr)",
                  gap: 0,
                  padding: "11px 13px",
                  borderBottom: "1px solid rgba(255,255,255,.05)",
                  color: "#aebdca",
                  fontSize: 10,
                }}
              >
                <div>
                  <UserRoundSearch
                    size={13}
                    color={G.teal}
                    style={{ marginRight: 6, verticalAlign: "middle" }}
                  />
                  <strong style={{ color: "#e2ebf1" }}>{member.pseudonym}</strong>
                  <div
                    style={{
                      marginTop: 4,
                      color: "#657e92",
                      fontFamily: G.mono,
                      fontSize: 7,
                    }}
                  >
                    {member.patientId}
                  </div>
                </div>
                <div>
                  {member.facilityId}
                  <div style={{ marginTop: 4, color: "#6f879b", fontSize: 8 }}>
                    {member.encounterId}
                  </div>
                </div>
                <div style={{ lineHeight: 1.5 }}>
                  “{member.originalWording}”
                  <div
                    style={{
                      marginTop: 4,
                      color: "#6f879b",
                      fontFamily: G.mono,
                      fontSize: 7,
                    }}
                  >
                    {member.phenotypeConceptId}
                  </div>
                </div>
                <div>
                  {new Date(member.observedAt).toLocaleString()}
                  <div style={{ marginTop: 4, color: "#6f879b", fontSize: 8 }}>
                    {member.sourceId}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <footer
            style={{
              padding: 11,
              borderTop: "1px solid rgba(255,255,255,.06)",
              color: "#71889a",
              fontSize: 9,
              lineHeight: 1.55,
            }}
          >
            Synthetic references only. Patient and facility scopes are applied
            server-side; staging and production access is disabled.
          </footer>
        </>
      )}
    </div>
  );
}
