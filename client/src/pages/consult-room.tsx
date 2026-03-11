import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { G } from "@/lib/constants";
import { Avatar, TierBadge, Dot, Spinner } from "@/components/syndex-ui";
import type { Case, Clinician, ConsultMessage } from "@shared/schema";

function formatTime(date: Date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ConsultRoom() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { data: caseData } = useQuery<Case>({ queryKey: ["/api/cases", id] });
  const { data: specialists = [] } = useQuery<Clinician[]>({ queryKey: ["/api/specialists"] });

  const [messages, setMessages] = useState<ConsultMessage[]>([]);
  const [timestamps, setTimestamps] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [showPanel, setShowPanel] = useState(false);
  const [showSeenBanner, setShowSeenBanner] = useState(false);
  const [showColdSweep, setShowColdSweep] = useState(false);
  const [dismissedSeen, setDismissedSeen] = useState(false);
  const [dismissedCold, setDismissedCold] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const coldSweepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (messages.length >= 2 && !dismissedSeen) {
      setShowSeenBanner(true);
    }
  }, [messages, dismissedSeen]);

  const sendMutation = useMutation({
    mutationFn: async (newMessage: string) => {
      const updated: ConsultMessage[] = [...messages, { role: "user" as const, content: newMessage }];
      setMessages(updated);
      setTimestamps(prev => [...prev, formatTime(new Date())]);
      const res = await apiRequest("POST", "/api/consult/message", {
        caseId: id,
        messages: updated,
        systemContext: `You are an expert clinical AI consultant on Cortexa Health. Case ${id}: ${caseData?.symptoms || "Unknown"}. Location: ${caseData?.loc || "Unknown"}. ${caseData?.presentation || ""}. Help with differential diagnosis and clinical reasoning. Be concise and evidence-based.`,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
      setTimestamps(prev => [...prev, formatTime(new Date())]);

      if (!dismissedCold) {
        if (coldSweepTimer.current) clearTimeout(coldSweepTimer.current);
        coldSweepTimer.current = setTimeout(() => {
          setShowColdSweep(true);
        }, 4000);
      }
    },
  });

  const handleSend = () => {
    if (!input.trim() || sendMutation.isPending) return;
    const msg = input.trim();
    setInput("");
    sendMutation.mutate(msg);
  };

  const caseExperts = specialists.filter(s => caseData?.experts?.includes(s.id));

  const isDisabled = sendMutation.isPending || !input.trim();

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", background: G.bg, overflow: "hidden" }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexShrink: 0 }}>
        <button data-testid="button-back-consult" onClick={() => navigate(`/case/${id}`)} style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}>← Back</button>
        <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>CONSULT ROOM</div>
        <button
          data-testid="button-toggle-panel"
          onClick={() => setShowPanel(!showPanel)}
          style={{ background: showPanel ? G.navy : G.white, border: `1px solid ${showPanel ? G.navy : G.border}`, color: showPanel ? G.teal : G.muted, borderRadius: 6, padding: "4px 10px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, cursor: "pointer", letterSpacing: "0.08em" }}
        >
          PANEL
        </button>
      </div>

      {caseData && (
        <div style={{ padding: "10px 18px", borderBottom: `1px solid ${G.border}`, background: G.warm, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontFamily: G.mono, fontSize: 11, color: G.teal, fontWeight: 700 }}>{caseData.id}</span>
            <span style={{ fontSize: 12, color: G.text }}>{caseData.symptoms.split(",")[0]}</span>
            <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{caseData.flag} {caseData.loc}</span>
          </div>
        </div>
      )}

      {showPanel && (
        <div className="animate-slide-in" style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, flexShrink: 0 }}>
          <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", marginBottom: 8, fontWeight: 700 }}>SPECIALIST PANEL</div>
          {caseExperts.map(s => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${G.border}`, flexWrap: "wrap" }}>
              <Avatar initials={s.initials} size={28} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: G.text }}>{s.name}</div>
                <div style={{ fontFamily: G.sans, fontSize: 8, color: G.muted }}>{s.specialty}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <Dot color={s.status === "active" ? G.green : G.amber} />
                <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{s.status?.toUpperCase()}</span>
              </div>
              <TierBadge tier={s.tier} />
            </div>
          ))}
        </div>
      )}

      {showSeenBanner && !dismissedSeen && (
        <div
          data-testid="banner-seen-this"
          style={{
            margin: "10px 18px 0",
            padding: "10px 14px",
            background: `${G.amber}15`,
            border: `1px solid ${G.amberBorder}`,
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: `${G.amber}20`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={G.amber} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: G.amber, letterSpacing: "0.08em" }}>I'VE SEEN THIS</div>
              <div style={{ fontSize: 11, color: G.text, marginTop: 2 }}>A similar pattern was flagged by 3 specialists in the network.</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <button
              data-testid="button-connect-seen"
              onClick={() => setDismissedSeen(true)}
              style={{
                background: G.amber,
                border: "none",
                color: G.white,
                borderRadius: 6,
                padding: "6px 14px",
                fontFamily: G.mono,
                fontSize: 10,
                fontWeight: 700,
                cursor: "pointer",
                letterSpacing: "0.08em",
              }}
            >
              CONNECT
            </button>
            <button
              data-testid="button-dismiss-seen"
              onClick={() => setDismissedSeen(true)}
              style={{ background: "none", border: "none", color: G.muted, cursor: "pointer", fontSize: 16, lineHeight: 1 }}
            >
              ×
            </button>
          </div>
        </div>
      )}

      {showColdSweep && !dismissedCold && (
        <div
          data-testid="banner-cold-sweep"
          style={{
            margin: "10px 18px 0",
            padding: "10px 14px",
            background: `${G.teal}10`,
            border: `1px solid ${G.teal}30`,
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: `${G.teal}20`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={G.teal} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 0 1 9-9" />
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: G.teal, letterSpacing: "0.08em" }}>COLD CASE SWEEP</div>
              <div style={{ fontSize: 11, color: G.text, marginTop: 2 }}>This case matches 2 unresolved cold cases in the network. Review and contribute?</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <button
              data-testid="button-review-cold"
              onClick={() => setDismissedCold(true)}
              style={{
                background: G.teal,
                border: "none",
                color: G.white,
                borderRadius: 6,
                padding: "6px 14px",
                fontFamily: G.mono,
                fontSize: 10,
                fontWeight: 700,
                cursor: "pointer",
                letterSpacing: "0.08em",
              }}
            >
              REVIEW
            </button>
            <button
              data-testid="button-dismiss-cold"
              onClick={() => setDismissedCold(true)}
              style={{ background: "none", border: "none", color: G.muted, cursor: "pointer", fontSize: 16, lineHeight: 1 }}
            >
              ×
            </button>
          </div>
        </div>
      )}

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "16px 18px" }}>
        {messages.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 20px" }}>
            <div style={{ fontFamily: G.mono, fontSize: 20, color: G.teal, marginBottom: 12, fontWeight: 700 }}>Dx</div>
            <div style={{ fontFamily: G.serif, fontSize: 18, color: G.text, marginBottom: 8 }}>AI Consult Room</div>
            <div style={{ fontSize: 12, color: G.muted, lineHeight: 1.6, maxWidth: 280, margin: "0 auto" }}>
              Discuss this case with the Cortexa AI consultant. Ask about differentials, investigations, or clinical reasoning.
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            data-testid={`message-${m.role}-${i}`}
            className="animate-slide-up"
            style={{
              marginBottom: 14,
              display: "flex",
              flexDirection: "column",
              alignItems: m.role === "user" ? "flex-end" : "flex-start",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
              <span style={{
                fontFamily: G.mono,
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: "0.1em",
                color: m.role === "user" ? G.muted : G.teal,
              }}>
                {m.role === "user" ? "YOU" : "CORTEXA AI"}
              </span>
              {timestamps[i] && (
                <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>
                  {timestamps[i]}
                </span>
              )}
            </div>
            {m.role === "assistant" ? (
              <div
                style={{
                  background: G.navy,
                  borderLeft: `3px solid ${G.teal}`,
                  color: "#D1D9E6",
                  borderRadius: "0 12px 12px 12px",
                  padding: "12px 14px",
                  maxWidth: "85%",
                  fontSize: 13,
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                  fontFamily: G.sans,
                }}
              >
                {m.content}
              </div>
            ) : (
              <div
                style={{
                  background: G.white,
                  color: G.text,
                  border: `1px solid ${G.border}`,
                  borderRadius: "10px 10px 4px 10px",
                  padding: "12px 14px",
                  maxWidth: "85%",
                  fontSize: 13,
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                  fontFamily: G.sans,
                }}
              >
                {m.content}
              </div>
            )}
          </div>
        ))}
        {sendMutation.isPending && (
          <div
            data-testid="loading-dots"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              marginBottom: 14,
            }}
          >
            <span style={{ fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", color: G.teal, marginBottom: 4 }}>CORTEXA AI</span>
            <div style={{
              background: G.navy,
              borderLeft: `3px solid ${G.teal}`,
              borderRadius: "0 12px 12px 12px",
              padding: "14px 18px",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}>
              <Spinner color={G.teal} size={6} />
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: "12px 18px", borderTop: `1px solid ${G.border}`, background: G.white, flexShrink: 0 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            data-testid="input-consult-message"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder="Ask about differentials, investigations..."
            style={{
              flex: 1,
              background: G.warm,
              border: `1px solid ${G.border}`,
              borderRadius: 8,
              padding: "10px 14px",
              fontSize: 13,
              color: G.text,
              outline: "none",
              fontFamily: G.sans,
            }}
          />
          <button
            data-testid="button-send-message"
            onClick={handleSend}
            disabled={isDisabled}
            style={{
              background: G.teal,
              border: "none",
              color: "#fff",
              borderRadius: 8,
              padding: "10px 18px",
              fontFamily: G.mono,
              fontSize: 11,
              fontWeight: 700,
              cursor: isDisabled ? "not-allowed" : "pointer",
              letterSpacing: "0.08em",
              opacity: isDisabled ? 0.5 : 1,
              transition: "opacity 0.2s",
            }}
          >
            SEND
          </button>
        </div>
      </div>
    </div>
  );
}
