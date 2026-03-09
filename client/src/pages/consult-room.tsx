import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { G } from "@/lib/constants";
import { Avatar, TierBadge, Dot, Spinner } from "@/components/syndex-ui";
import type { Case, Clinician, ConsultMessage } from "@shared/schema";

export default function ConsultRoom() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { data: caseData } = useQuery<Case>({ queryKey: ["/api/cases", id] });
  const { data: specialists = [] } = useQuery<Clinician[]>({ queryKey: ["/api/specialists"] });

  const [messages, setMessages] = useState<ConsultMessage[]>([]);
  const [input, setInput] = useState("");
  const [showPanel, setShowPanel] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMutation = useMutation({
    mutationFn: async (newMessage: string) => {
      const updated: ConsultMessage[] = [...messages, { role: "user" as const, content: newMessage }];
      setMessages(updated);
      const res = await apiRequest("POST", "/api/consult/message", {
        caseId: id,
        messages: updated,
        systemContext: `You are an expert clinical AI consultant on Syndex Health. Case ${id}: ${caseData?.symptoms || "Unknown"}. Location: ${caseData?.loc || "Unknown"}. ${caseData?.presentation || ""}. Help with differential diagnosis and clinical reasoning. Be concise and evidence-based.`,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
    },
  });

  const handleSend = () => {
    if (!input.trim() || sendMutation.isPending) return;
    const msg = input.trim();
    setInput("");
    sendMutation.mutate(msg);
  };

  const caseExperts = specialists.filter(s => caseData?.experts?.includes(s.id));

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", background: G.bg, overflow: "hidden" }}>
      <div style={{ padding: "12px 18px", borderBottom: `1px solid ${G.border}`, background: G.white, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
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
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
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
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${G.border}` }}>
              <Avatar initials={s.initials} size={28} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: G.text }}>{s.name}</div>
                <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted }}>{s.specialty}</div>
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

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "16px 18px" }}>
        {messages.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 20px" }}>
            <div style={{ fontFamily: G.mono, fontSize: 20, color: G.teal, marginBottom: 12, fontWeight: 700 }}>Dx</div>
            <div style={{ fontFamily: G.serif, fontSize: 18, color: G.text, marginBottom: 8 }}>AI Consult Room</div>
            <div style={{ fontSize: 12, color: G.muted, lineHeight: 1.6, maxWidth: 280, margin: "0 auto" }}>
              Discuss this case with the Syndex AI consultant. Ask about differentials, investigations, or clinical reasoning.
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            data-testid={`message-${m.role}-${i}`}
            className="animate-slide-up"
            style={{
              marginBottom: 12,
              display: "flex",
              flexDirection: "column",
              alignItems: m.role === "user" ? "flex-end" : "flex-start",
            }}
          >
            <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.1em", marginBottom: 4 }}>
              {m.role === "user" ? "YOU" : "SYNDEX AI"}
            </div>
            <div
              style={{
                background: m.role === "user" ? G.navy : G.white,
                color: m.role === "user" ? "#E5E0D8" : G.text,
                border: m.role === "user" ? "none" : `1px solid ${G.border}`,
                borderRadius: 10,
                padding: "12px 14px",
                maxWidth: "85%",
                fontSize: 13,
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
              }}
            >
              {m.content}
            </div>
          </div>
        ))}
        {sendMutation.isPending && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0" }}>
            <Spinner color={G.teal} size={5} />
            <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>AI is thinking…</span>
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
            placeholder="Ask about differentials, investigations…"
            style={{ flex: 1, background: G.bg, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: G.text, outline: "none" }}
          />
          <button
            data-testid="button-send-message"
            onClick={handleSend}
            disabled={sendMutation.isPending || !input.trim()}
            style={{
              background: G.teal,
              border: "none",
              color: "#fff",
              borderRadius: 8,
              padding: "10px 16px",
              fontFamily: G.mono,
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.08em",
              opacity: sendMutation.isPending || !input.trim() ? 0.5 : 1,
            }}
          >
            SEND
          </button>
        </div>
      </div>
    </div>
  );
}
