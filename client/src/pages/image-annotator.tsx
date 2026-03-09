import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation, useParams } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { G } from "@/lib/constants";
import { Spinner } from "@/components/syndex-ui";

interface Marker {
  id: number;
  x: number;
  y: number;
}

interface AIFindings {
  findings: string[];
  concern_level: string;
  recommendation: string;
  differential_imaging: string[];
}

type Modality = "mri" | "ct" | "xray";

function drawMRIBackground(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0B1A2E");
  grad.addColorStop(0.5, "#0E2240");
  grad.addColorStop(1, "#081428");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const radial = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 2);
  radial.addColorStop(0, "rgba(14, 124, 123, 0.08)");
  radial.addColorStop(1, "rgba(10, 22, 40, 0.4)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  [
    { cx: W / 2, cy: H / 2 - 8, rx: 45, ry: 38 },
    { cx: W / 2 - 28, cy: H / 2 + 10, rx: 22, ry: 18 },
    { cx: W / 2 + 28, cy: H / 2 + 10, rx: 22, ry: 18 },
  ].forEach(s => {
    ctx.beginPath();
    ctx.ellipse(s.cx, s.cy, s.rx, s.ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(120,190,240,0.15)";
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2 - 20, 55, 50, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(100,160,220,0.1)";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(W / 2, H / 2 - 70);
  ctx.lineTo(W / 2, H / 2 + 50);
  ctx.strokeStyle = "rgba(80,140,200,0.06)";
  ctx.lineWidth = 1;
  ctx.stroke();

  for (let y = 0; y < H; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.strokeStyle = `rgba(0,200,170,${Math.random() * 0.03})`;
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
}

function drawCTBackground(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#111820");
  grad.addColorStop(0.5, "#1A2230");
  grad.addColorStop(1, "#0D1520");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2, 70, 65, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(180,180,200,0.12)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2, 50, 45, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(60,70,90,0.15)";
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(W / 2 - 15, H / 2, 12, 18, -0.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(40,50,70,0.2)";
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(W / 2 + 15, H / 2, 12, 18, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(40,50,70,0.2)";
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2 + 25, 20, 8, 0, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(140,150,170,0.1)";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  for (let x = 0; x < W; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.strokeStyle = `rgba(100,120,150,${Math.random() * 0.02})`;
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
}

function drawXRayBackground(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
  grad.addColorStop(0, "#2A3040");
  grad.addColorStop(0.6, "#181E28");
  grad.addColorStop(1, "#0E1218");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.beginPath();
  ctx.moveTo(W / 2, H * 0.12);
  ctx.lineTo(W / 2, H * 0.85);
  ctx.strokeStyle = "rgba(200,210,220,0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const ribY = H * 0.3;
  for (let i = 0; i < 5; i++) {
    const y = ribY + i * 22;
    ctx.beginPath();
    ctx.ellipse(W / 2 - 30, y, 35, 6, -0.15, 0, Math.PI);
    ctx.strokeStyle = "rgba(200,210,220,0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(W / 2 + 30, y, 35, 6, 0.15, 0, Math.PI);
    ctx.strokeStyle = "rgba(200,210,220,0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.ellipse(W / 2 - 10, H * 0.35, 18, 22, -0.1, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(160,170,190,0.06)";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(W / 2 - 25, H * 0.12);
  ctx.quadraticCurveTo(W / 2 - 50, H * 0.2, W / 2 - 40, H * 0.35);
  ctx.strokeStyle = "rgba(180,190,200,0.06)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 + 25, H * 0.12);
  ctx.quadraticCurveTo(W / 2 + 50, H * 0.2, W / 2 + 40, H * 0.35);
  ctx.strokeStyle = "rgba(180,190,200,0.06)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  for (let y = 0; y < H; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.strokeStyle = `rgba(160,170,190,${Math.random() * 0.015})`;
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
}

export default function ImageAnnotator() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [activeTab, setActiveTab] = useState<Modality>("mri");
  const [aiFindings, setAiFindings] = useState<AIFindings | null>(null);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;

    ctx.clearRect(0, 0, W, H);

    if (activeTab === "ct") {
      drawCTBackground(ctx, W, H);
    } else if (activeTab === "xray") {
      drawXRayBackground(ctx, W, H);
    } else {
      drawMRIBackground(ctx, W, H);
    }

    markers.forEach(m => {
      ctx.beginPath();
      ctx.arc(m.x, m.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = `${G.teal}20`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(m.x, m.y, 8, 0, Math.PI * 2);
      ctx.strokeStyle = G.teal;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(m.x, m.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = G.teal;
      ctx.fill();

      ctx.fillStyle = "#fff";
      ctx.font = "bold 9px monospace";
      ctx.fillText(`M${m.id}`, m.x + 12, m.y - 4);
    });
  }, [markers, activeTab]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    setMarkers(prev => [...prev, { id: prev.length + 1, x, y }]);
  };

  const removeMarker = (markerId: number) => {
    setMarkers(prev => prev.filter(m => m.id !== markerId));
  };

  const analysisMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/image-analysis", {
        markers,
        modality: activeTab,
        caseContext: `Case ${id}`,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setAiFindings(data);
    },
  });

  const concernColor: Record<string, string> = {
    low: G.green,
    moderate: G.amber,
    high: G.critical,
    critical: G.critical,
  };

  const modalityLabels: Record<Modality, string> = {
    mri: "MRI",
    ct: "CT",
    xray: "X-RAY",
  };

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 80, background: G.bg }}>
      <div style={{
        padding: "12px 18px",
        borderBottom: `1px solid ${G.border}`,
        background: G.white,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
      }}>
        <button
          data-testid="button-back-annotator"
          onClick={() => navigate(`/case/${id}`)}
          style={{ background: "none", border: "none", color: G.teal, fontFamily: G.mono, fontSize: 13, cursor: "pointer" }}
        >
          ← Back
        </button>
        <div style={{ fontFamily: G.mono, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", color: G.text }}>
          IMAGE ANNOTATOR
        </div>
        <button
          data-testid="button-clear-markers"
          onClick={() => { setMarkers([]); setAiFindings(null); }}
          style={{ background: "none", border: "none", color: G.muted, fontFamily: G.mono, fontSize: 10, cursor: "pointer", letterSpacing: "0.06em" }}
        >
          CLEAR
        </button>
      </div>

      <div style={{ display: "flex", gap: 0, borderBottom: `1px solid ${G.border}`, background: G.white }}>
        {(["mri", "ct", "xray"] as Modality[]).map(t => (
          <button
            key={t}
            data-testid={`tab-modality-${t}`}
            onClick={() => { setActiveTab(t); setAiFindings(null); setMarkers([]); }}
            style={{
              flex: 1,
              background: "none",
              border: "none",
              borderBottom: `2px solid ${activeTab === t ? G.teal : "transparent"}`,
              color: activeTab === t ? G.teal : G.muted,
              padding: "10px 0",
              fontFamily: G.mono,
              fontSize: 10,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: "0.08em",
              transition: "all 0.15s",
            }}
          >
            {modalityLabels[t]}
          </button>
        ))}
      </div>

      <div style={{ padding: "14px 18px" }}>
        <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, marginBottom: 8, letterSpacing: "0.1em" }}>
          TAP TO PLACE MARKERS · {markers.length} PLACED
        </div>
        <canvas
          ref={canvasRef}
          width={320}
          height={220}
          data-testid="canvas-annotator"
          onClick={handleCanvasClick}
          style={{
            width: "100%",
            borderRadius: 10,
            cursor: "crosshair",
            border: `1px solid ${G.border}`,
          }}
        />

        {markers.length > 0 && (
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {markers.map(m => (
              <div
                key={m.id}
                data-testid={`chip-marker-${m.id}`}
                style={{
                  fontFamily: G.mono,
                  fontSize: 9,
                  color: G.teal,
                  background: `${G.teal}10`,
                  border: `1px solid ${G.teal}25`,
                  borderRadius: 5,
                  padding: "3px 9px",
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                M{m.id}
                <span
                  data-testid={`button-remove-marker-${m.id}`}
                  onClick={() => removeMarker(m.id)}
                  style={{ cursor: "pointer", color: G.muted, fontSize: 12, lineHeight: 1 }}
                >
                  ×
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding: "0 18px 14px" }}>
        <button
          data-testid="button-run-ai"
          onClick={() => analysisMutation.mutate()}
          disabled={analysisMutation.isPending}
          style={{
            width: "100%",
            background: G.navy,
            border: "none",
            color: "#fff",
            borderRadius: 10,
            padding: "13px",
            fontFamily: G.mono,
            fontSize: 12,
            fontWeight: 700,
            cursor: analysisMutation.isPending ? "default" : "pointer",
            letterSpacing: "0.08em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            opacity: analysisMutation.isPending ? 0.7 : 1,
            transition: "all 0.15s",
          }}
        >
          {analysisMutation.isPending ? (
            <><Spinner color={G.teal} size={5} />ANALYSING...</>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={G.teal} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              RUN AI FINDINGS OVERLAY
            </>
          )}
        </button>
      </div>

      {aiFindings && (
        <div className="animate-fade-up" style={{ padding: "0 18px 18px" }}>
          <div style={{ background: G.navy, borderRadius: 12, padding: "16px", marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={G.teal} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
                AI FINDINGS OVERLAY
              </div>
              <div
                data-testid="chip-concern-level"
                style={{
                  fontFamily: G.mono,
                  fontSize: 9,
                  color: concernColor[aiFindings.concern_level] || G.muted,
                  background: `${concernColor[aiFindings.concern_level] || G.muted}20`,
                  border: `1px solid ${concernColor[aiFindings.concern_level] || G.muted}40`,
                  borderRadius: 4,
                  padding: "2px 8px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                }}
              >
                {aiFindings.concern_level?.toUpperCase()}
              </div>
            </div>

            {aiFindings.findings?.map((f, i) => (
              <div
                key={i}
                data-testid={`text-finding-${i}`}
                style={{
                  padding: "8px 0",
                  borderBottom: i < aiFindings.findings.length - 1 ? "1px solid rgba(255,255,255,0.06)" : "none",
                  display: "flex",
                  gap: 8,
                }}
              >
                <span style={{ fontFamily: G.mono, fontSize: 10, color: G.teal, flexShrink: 0 }}>
                  ◎{i + 1}
                </span>
                <span style={{ fontSize: 12, color: "#C5CDD8", lineHeight: 1.6, fontFamily: G.sans }}>
                  {f}
                </span>
              </div>
            ))}

            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontFamily: G.mono, fontSize: 8, color: "#4B5563", letterSpacing: "0.1em", marginBottom: 5 }}>
                RECOMMENDATION
              </div>
              <div data-testid="text-recommendation" style={{ fontSize: 12, color: "#E5E0D8", lineHeight: 1.6, fontFamily: G.sans }}>
                {aiFindings.recommendation}
              </div>
            </div>
          </div>

          {aiFindings.differential_imaging?.length > 0 && (
            <div style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.12em", marginBottom: 8 }}>
                DIFFERENTIAL — IMAGING
              </div>
              {aiFindings.differential_imaging.map((d, i) => (
                <div
                  key={i}
                  data-testid={`text-differential-${i}`}
                  style={{
                    fontSize: 12,
                    color: G.text,
                    padding: "6px 0",
                    borderBottom: i < aiFindings.differential_imaging.length - 1 ? `1px solid ${G.border}` : "none",
                    display: "flex",
                    gap: 8,
                    fontFamily: G.sans,
                  }}
                >
                  <span style={{ fontFamily: G.mono, color: G.muted, fontSize: 10, width: 20, flexShrink: 0 }}>
                    {i + 1}.
                  </span>
                  {d}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
