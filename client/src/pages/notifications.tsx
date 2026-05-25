import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import { apiRequest } from "@/lib/queryClient";
import { ChevronRight, Eye, Snowflake, GitMerge, Trophy, BookOpen, CheckCircle, ArrowRight, Zap, ExternalLink, FlaskConical } from "lucide-react";
import type { AlertWithCases, CaseSummary } from "@shared/schema";

function CaseMiniCard({ c, label, labelColor }: { c: CaseSummary; label: string; labelColor: string }) {
  return (
    <div data-testid={`case-mini-${c.id}`} style={{
      flex: 1, minWidth: 0, padding: "10px 12px",
      background: G.bg, border: `1px solid ${G.border}`, borderRadius: 8,
    }}>
      <div style={{ fontFamily: G.mono, fontSize: 7, fontWeight: 700, letterSpacing: "0.1em", color: labelColor, marginBottom: 5 }}>
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 4 }}>
        <span style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: G.teal, letterSpacing: "0.07em" }}>{c.id}</span>
        <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{c.flag}</span>
        <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{c.loc}</span>
      </div>
      <div style={{ fontFamily: G.sans, fontSize: 11, color: G.text, lineHeight: 1.4, marginBottom: 4 }}>
        {c.symptoms?.split(",").slice(0, 2).join(", ")}
      </div>
      {c.dx && (
        <div style={{
          fontFamily: G.serif, fontSize: 12, fontStyle: "italic", fontWeight: 700,
          color: c.resolved ? G.teal : G.amber, lineHeight: 1.3,
        }}>
          {c.dx}
        </div>
      )}
      {!c.dx && (
        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.amber, letterSpacing: "0.06em" }}>
          UNDER INVESTIGATION
        </div>
      )}
      <div style={{
        fontFamily: G.mono, fontSize: 7, marginTop: 4,
        color: c.resolved ? G.teal : G.amber, letterSpacing: "0.08em",
      }}>
        {c.resolved ? "RESOLVED" : "OPEN"}
      </div>
    </div>
  );
}

function MarkerOverlap({ sourceTags, matchedTags }: { sourceTags: string[]; matchedTags: string[] }) {
  if (!sourceTags.length || !matchedTags.length) return null;
  const sourceSet = new Set(sourceTags.map(t => t.toUpperCase()));
  const shared = matchedTags.filter(t => sourceSet.has(t.toUpperCase()));
  const unique = matchedTags.filter(t => !sourceSet.has(t.toUpperCase()));
  const total = new Set([...sourceTags.map(t => t.toUpperCase()), ...matchedTags.map(t => t.toUpperCase())]).size;
  if (total === 0) return null;
  const pct = Math.round((shared.length / total) * 100);

  return (
    <div style={{ marginBottom: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
        <div style={{ fontFamily: G.mono, fontSize: 7, fontWeight: 700, letterSpacing: "0.08em", color: G.teal }}>
          {pct}% PHENOTYPIC OVERLAP
        </div>
        <div style={{ fontFamily: G.mono, fontSize: 7, color: G.muted }}>
          {shared.length}/{total} MARKERS
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
        {shared.slice(0, 4).map(t => (
          <span key={t} style={{
            fontFamily: G.mono, fontSize: 6, padding: "2px 5px", borderRadius: 3,
            background: `${G.teal}15`, color: G.teal, letterSpacing: "0.05em",
          }}>✓ {t}</span>
        ))}
        {unique.slice(0, 2).map(t => (
          <span key={t} style={{
            fontFamily: G.mono, fontSize: 6, padding: "2px 5px", borderRadius: 3,
            background: `${G.amber}15`, color: G.amber, letterSpacing: "0.05em",
          }}>→ {t}</span>
        ))}
      </div>
      {unique.length > 0 && (
        <div style={{ fontFamily: G.sans, fontSize: 9, color: G.amber, marginTop: 4, lineHeight: 1.4 }}>
          Key differentiator: <span style={{ fontWeight: 700 }}>{unique[0]}</span>
        </div>
      )}
    </div>
  );
}

function SolutionCard({ c, sourceTags }: { c: CaseSummary; sourceTags?: string[] }) {
  const citation = c.sourceJournal || c.source;
  const hasLink = !!(c.sourceUrl || (c.pmid && `https://pubmed.ncbi.nlm.nih.gov/${c.pmid}/`));
  const linkUrl = c.sourceUrl || (c.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${c.pmid}/` : null);

  return (
    <div style={{
      flex: 1, minWidth: 0, padding: "10px 12px",
      background: `${G.teal}08`, border: `1px solid ${G.teal}30`, borderRadius: 8,
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 5 }}>
        <div style={{ fontFamily: G.mono, fontSize: 7, fontWeight: 700, letterSpacing: "0.1em", color: G.teal }}>
          SOLUTION FOUND
        </div>
        {c.diagnosisTime && (
          <div style={{ fontFamily: G.mono, fontSize: 7, color: G.muted, letterSpacing: "0.05em" }}>
            {c.diagnosisTime}
          </div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
        <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{c.flag}</span>
        <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{c.loc}</span>
      </div>

      {c.dx && (
        <div style={{
          fontFamily: G.serif, fontSize: 13, fontStyle: "italic", fontWeight: 700,
          color: G.teal, lineHeight: 1.3, marginBottom: 6,
        }}>
          {c.dx}
        </div>
      )}

      {sourceTags && c.tags && c.tags.length > 0 && (
        <MarkerOverlap sourceTags={sourceTags} matchedTags={c.tags} />
      )}

      {c.cracked && (
        <div style={{
          background: G.white, borderRadius: 5, padding: "6px 8px",
          border: `1px solid ${G.border}`, marginBottom: 5,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 3 }}>
            <FlaskConical size={9} color={G.teal} />
            <span style={{ fontFamily: G.mono, fontSize: 6, fontWeight: 700, color: G.teal, letterSpacing: "0.08em" }}>DIAGNOSTIC TEST</span>
          </div>
          <div style={{ fontFamily: G.sans, fontSize: 9, color: G.text, lineHeight: 1.4 }}>
            {c.cracked.slice(0, 110)}{c.cracked.length > 110 ? "…" : ""}
          </div>
        </div>
      )}

      {c.treatment && (
        <div style={{
          background: G.white, borderRadius: 5, padding: "6px 8px",
          border: `1px solid ${G.border}`, marginBottom: 5,
        }}>
          <div style={{ fontFamily: G.mono, fontSize: 6, fontWeight: 700, color: G.teal, letterSpacing: "0.08em", marginBottom: 3 }}>
            THERAPEUTIC PROTOCOL
          </div>
          <div style={{ fontFamily: G.sans, fontSize: 9, color: G.text, lineHeight: 1.4 }}>
            {c.treatment.slice(0, 100)}{c.treatment.length > 100 ? "…" : ""}
          </div>
        </div>
      )}

      {c.crackedBy && (
        <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted, marginBottom: 5 }}>
          <span style={{ fontWeight: 700, color: G.text }}>{c.crackedBy}</span>
          {c.crackedBySpec && <span> · {c.crackedBySpec}</span>}
        </div>
      )}

      {citation && (
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <div style={{ fontFamily: G.mono, fontSize: 6, color: G.muted, letterSpacing: "0.05em", flex: 1 }}>
            {citation}
          </div>
          {hasLink && linkUrl && (
            <a
              href={linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              style={{ display: "flex", alignItems: "center", gap: 3, color: G.teal, textDecoration: "none" }}
            >
              <ExternalLink size={9} color={G.teal} />
              <span style={{ fontFamily: G.mono, fontSize: 6, letterSpacing: "0.06em" }}>PRIMARY SOURCE</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function MatchAlertCard({
  alert,
  onClick,
  delay = 0,
}: {
  alert: AlertWithCases;
  onClick?: () => void;
  delay?: number;
}) {
  const queryClient = useQueryClient();
  const isSeenThis = alert.type === "seen_this";
  const isColdSweep = alert.type === "cold_sweep";
  const hasSolution = isColdSweep && alert.matchedCase?.resolved && (alert.matchedCase?.treatment || alert.matchedCase?.crackedBy);

  const typeLabel = isSeenThis ? "I'VE SEEN THIS" : hasSolution ? "SOLUTION FOUND" : isColdSweep ? "COLD CASE SWEEP" : "MATCH ALERT";
  const typeLabelColor = isSeenThis ? G.amber : hasSolution ? G.teal : isColdSweep ? G.cyan : G.teal;
  const borderColor = hasSolution ? `${G.teal}35` : isSeenThis ? G.amberBorder : isColdSweep ? `${G.cyan}30` : `${G.teal}25`;

  const icon = isSeenThis
    ? <Eye size={16} color={G.amber} />
    : hasSolution
    ? <Zap size={16} color={G.teal} />
    : isColdSweep
    ? <Snowflake size={16} color={G.cyan} />
    : <GitMerge size={16} color={G.teal} />;

  const confirmMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/alerts/${alert.id}/confirm`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/alerts"] }),
  });

  return (
    <div
      data-testid={`match-card-${alert.id}`}
      onClick={onClick}
      className="animate-fade-up"
      style={{
        background: G.white,
        border: `1px solid ${borderColor}`,
        borderRadius: 12,
        marginBottom: 12,
        cursor: onClick ? "pointer" : "default",
        overflow: "hidden",
        animationDelay: `${delay}s`,
      }}
    >
      <div style={{
        padding: "10px 14px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        borderBottom: `1px solid ${G.border}`,
        background: hasSolution ? `${G.teal}06` : "transparent",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 7,
            background: `${typeLabelColor}12`, display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            {icon}
          </div>
          <div>
            <div style={{ fontFamily: G.mono, fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", color: typeLabelColor }}>
              {typeLabel}
            </div>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, marginTop: 1 }}>
              {alert.id} -- {alert.ago} ago
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {alert.conf !== null && (
            <div style={{ textAlign: "right" }}>
              {hasSolution && alert.matchedCase?.sourceJournal ? (
                <>
                  <div style={{ fontFamily: G.mono, fontSize: 7, fontWeight: 700, color: G.teal, letterSpacing: "0.06em", whiteSpace: "nowrap" }}>
                    {alert.matchedCase.sourceJournal.slice(0, 18)}
                  </div>
                  <div style={{ fontFamily: G.mono, fontSize: 6, color: G.muted, letterSpacing: "0.08em" }}>
                    {alert.conf}% MATCH
                  </div>
                </>
              ) : (
                <>
                  <div style={{
                    fontFamily: G.serif, fontSize: 22, fontWeight: 700, lineHeight: 1,
                    color: (alert.conf ?? 0) >= 90 ? G.teal : G.amber,
                  }}>
                    {alert.conf}%
                  </div>
                  <div style={{ fontFamily: G.mono, fontSize: 6, color: G.muted, letterSpacing: "0.1em" }}>CONF</div>
                </>
              )}
            </div>
          )}
          {alert.confirmed ? (
            <div style={{ fontFamily: G.mono, fontSize: 7, color: G.teal, letterSpacing: "0.08em", whiteSpace: "nowrap" }}>
              CONFIRMED ✓
            </div>
          ) : (
            <button
              onClick={e => { e.stopPropagation(); confirmMutation.mutate(); }}
              disabled={confirmMutation.isPending}
              style={{
                background: "transparent", border: `1px solid ${typeLabelColor}40`, color: typeLabelColor,
                borderRadius: 6, padding: "5px 9px", fontFamily: G.mono, fontSize: 7,
                letterSpacing: "0.08em", cursor: "pointer", whiteSpace: "nowrap",
                opacity: confirmMutation.isPending ? 0.5 : 1,
              }}
            >
              {confirmMutation.isPending ? "..." : "CONFIRM"}
            </button>
          )}
          <ChevronRight size={16} color={G.muted} />
        </div>
      </div>

      {alert.dx && !hasSolution && (
        <div style={{ padding: "8px 14px", borderBottom: `1px solid ${G.border}` }}>
          <div style={{ fontFamily: G.serif, fontSize: 15, fontStyle: "italic", fontWeight: 700, color: G.text, lineHeight: 1.35 }}>
            {alert.dx}
          </div>
        </div>
      )}

      {isSeenThis && alert.docName && (
        <div style={{ padding: "8px 14px", borderBottom: `1px solid ${G.border}` }}>
          <div style={{ fontFamily: G.sans, fontSize: 12, color: G.text, lineHeight: 1.4 }}>
            <span style={{ fontWeight: 700 }}>{alert.docName}</span> flagged a similar pattern on this case
          </div>
        </div>
      )}

      <div style={{ padding: "10px 14px" }}>
        {hasSolution && alert.sourceCase && alert.matchedCase ? (
          <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
            <CaseMiniCard c={alert.sourceCase} label="YOUR CASE" labelColor={G.teal} />
            <div style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
              <ArrowRight size={14} color={G.teal} />
            </div>
            <SolutionCard c={alert.matchedCase} sourceTags={alert.sourceCase.tags} />
          </div>
        ) : alert.sourceCase && alert.matchedCase ? (
          <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
            <CaseMiniCard c={alert.sourceCase} label="SOURCE CASE" labelColor={typeLabelColor} />
            <div style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
              <ArrowRight size={14} color={typeLabelColor} />
            </div>
            <CaseMiniCard c={alert.matchedCase} label="MATCHED CASE" labelColor={typeLabelColor} />
          </div>
        ) : alert.sourceCase ? (
          <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
            <CaseMiniCard c={alert.sourceCase} label="SOURCE CASE" labelColor={typeLabelColor} />
            <div style={{
              flex: 1, minWidth: 0, padding: "10px 12px",
              background: `${typeLabelColor}08`, border: `1px dashed ${typeLabelColor}30`, borderRadius: 8,
              display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center",
            }}>
              <div style={{ fontFamily: G.mono, fontSize: 7, fontWeight: 700, letterSpacing: "0.1em", color: typeLabelColor, marginBottom: 5 }}>
                MATCH LOCATION
              </div>
              <div style={{ fontFamily: G.mono, fontSize: 10, color: G.text, fontWeight: 700 }}>
                {alert.flag} {alert.loc}
              </div>
              {alert.dx && (
                <div style={{ fontFamily: G.sans, fontSize: 10, color: G.muted, marginTop: 3, textAlign: "center" }}>
                  {alert.dx}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>
            {alert.flag} {alert.loc} -- {alert.caseId}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Notifications() {
  const [, navigate] = useLocation();
  const { data: alerts = [] } = useQuery<AlertWithCases[]>({ queryKey: ["/api/alerts"] });
  const { data: recentCases = [] } = useQuery<any[]>({ queryKey: ["/api/cases/recent"], queryFn: () => fetch("/api/cases/recent?limit=10").then(r => r.json()) });

  const solutionAlerts = alerts.filter(a => a.type === "cold_sweep" && a.matchedCase?.resolved && (a.matchedCase?.treatment || a.matchedCase?.crackedBy));
  const otherAlerts = alerts.filter(a => !solutionAlerts.includes(a));

  const activityNotifs = useMemo(() => {
      const items: { id: string; type: string; typeLabel: string; typeLabelColor: string; title: string; subtitle: string; subtitleColor: string; ago: string; bg: string; icon: React.ReactNode; borderColor: string }[] = [];

      const resolvedCases = recentCases.filter((c: any) => c.resolved && c.dx).slice(0, 3);
      resolvedCases.forEach((c: any) => {
        items.push({
          id: `N-out-${c.id}`,
          type: "outcome",
          typeLabel: "OUTCOME CONFIRMED",
          typeLabelColor: G.green,
          title: `Outcome Submitted -- ${c.id}`,
          subtitle: `${c.dx} confirmed${c.crackedBy ? ` -- ${c.crackedBy}` : ""}`,
          subtitleColor: G.green,
          ago: c.dxDate || "recently",
          bg: G.greenBg,
          icon: <CheckCircle size={18} color={G.green} />,
          borderColor: `${G.green}30`,
        });
      });

      const recentImports = recentCases.filter((c: any) => c.source).slice(0, 3);
      recentImports.forEach((c: any) => {
        items.push({
          id: `N-imp-${c.id}`,
          type: "study",
          typeLabel: "CASE IMPORTED",
          typeLabelColor: G.teal,
          title: `New case from ${c.source || "PubMed"}`,
          subtitle: `${c.id} -- ${c.symptoms?.split(",")[0]} -- ${c.country}`,
          subtitleColor: G.teal,
          ago: "imported",
          bg: `${G.teal}15`,
          icon: <BookOpen size={18} color={G.teal} />,
          borderColor: G.border,
        });
      });

      const matchAlerts = alerts.filter(a => a.type === "match" && a.conf).slice(0, 2);
      matchAlerts.forEach(a => {
        items.push({
          id: `N-match-${a.id}`,
          type: "match",
          typeLabel: "MATCH FOUND",
          typeLabelColor: G.amber,
          title: `Match alert -- ${a.caseId}`,
          subtitle: `${a.conf}% confidence -- ${a.dx?.split(" -- ")[0] || "Pattern detected"}`,
          subtitleColor: G.amber,
          ago: a.ago || "recently",
          bg: `${G.gold}18`,
          icon: <Trophy size={18} color={G.gold} />,
          borderColor: `${G.gold}40`,
        });
      });

      return items.slice(0, 8);
    }, [recentCases, alerts]);

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", gap: 12 }}>
        <button data-testid="button-back-notifs" onClick={() => navigate("/")} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>
          ← Back
        </button>
        <div>
          <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", color: G.text }}>AI MATCH INTELLIGENCE</div>
          <div style={{ fontFamily: G.sans, fontSize: 9, color: G.muted }}>
            {solutionAlerts.length > 0 && <span style={{ color: G.teal, fontWeight: 700 }}>{solutionAlerts.length} solutions found</span>}
            {solutionAlerts.length > 0 && otherAlerts.length > 0 && " -- "}
            {otherAlerts.length > 0 && `${otherAlerts.length} match alerts`}
            {" -- "}{activityNotifs.length} activity
          </div>
        </div>
      </div>

      <div style={{ padding: "14px 18px 0" }}>
        {solutionAlerts.length > 0 && (
          <>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 10 }}>
              SOLUTIONS FOUND — GLOBAL REGISTRY MATCH
            </div>
            {solutionAlerts.map((a, i) => (
              <MatchAlertCard
                key={a.id}
                alert={a}
                delay={i * 0.06}
                onClick={() => navigate(`/case/${a.caseId}`)}
              />
            ))}
          </>
        )}

        {otherAlerts.length > 0 && (
          <>
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 10, marginTop: solutionAlerts.length > 0 ? 18 : 0 }}>
              CASE-TO-CASE MATCHES
            </div>
            {otherAlerts.map((a, i) => (
              <MatchAlertCard
                key={a.id}
                alert={a}
                delay={i * 0.06}
                onClick={() => navigate(`/case/${a.caseId}`)}
              />
            ))}
          </>
        )}

        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", fontWeight: 700, marginBottom: 10, marginTop: 18 }}>
          ACTIVITY
        </div>
        {activityNotifs.map((n, i) => (
          <div
            key={n.id}
            data-testid={`notif-activity-${n.id}`}
            className="animate-fade-up"
            style={{
              padding: "12px 14px",
              background: G.white,
              border: `1px solid ${n.borderColor || G.border}`,
              borderRadius: 9,
              display: "flex",
              gap: 12,
              alignItems: "center",
              marginBottom: 8,
              animationDelay: `${0.3 + i * 0.05}s`,
            }}
          >
            <div style={{
              width: 38, height: 38, borderRadius: 9,
              background: n.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
            }}>
              {n.icon}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 3 }}>
                <div style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: n.typeLabelColor }}>
                  {n.typeLabel}
                </div>
                <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, flexShrink: 0 }}>
                  {n.ago}
                </div>
              </div>
              <div style={{ fontFamily: G.sans, fontSize: 13, fontWeight: 700, color: G.text, marginBottom: 2, lineHeight: 1.3 }}>
                {n.title}
              </div>
              <div style={{ fontFamily: G.sans, fontSize: 10, color: n.subtitleColor || G.muted, lineHeight: 1.3 }}>
                {n.subtitle}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
