import { G } from "@/lib/constants";
import type { AggregateMapCell } from "@/command/types";

function point(cell: AggregateMapCell): { x: number; y: number } | null {
  if (!cell.centroid) return null;
  const x = ((cell.centroid.longitude + 97.65) / 1.35) * 100;
  const y = ((33.35 - cell.centroid.latitude) / 1) * 100;
  return {
    x: Math.max(4, Math.min(96, x)),
    y: Math.max(5, Math.min(95, y)),
  };
}

export function AggregateMap({
  cells,
  mode,
  minimumCellSize,
  onSelect,
}: {
  cells: AggregateMapCell[];
  mode: "symptom_activity" | "disease_burden";
  minimumCellSize: number;
  onSelect: (cell: AggregateMapCell) => void;
}) {
  const visible = cells.filter(cell => !cell.suppressed && point(cell));
  return (
    <section
      aria-label="Privacy-enforced aggregate healthcare intelligence map"
      style={{
        position: "relative",
        minHeight: 390,
        overflow: "hidden",
        borderRadius: 14,
        border: "1px solid rgba(255,255,255,.09)",
        background:
          "radial-gradient(circle at 48% 42%, rgba(21,120,112,.19), transparent 37%), #0a1a2d",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.19,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.15) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.15) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={`${mode.replaceAll("_", " ")} aggregate cells`}
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        <path
          d="M9 17 L36 7 L65 13 L91 32 L84 71 L63 92 L29 87 L7 61 Z"
          fill="rgba(31,92,123,.18)"
          stroke="rgba(119,180,203,.35)"
          strokeWidth=".45"
          strokeDasharray="2 1.5"
        />
        {visible.map(cell => {
          const position = point(cell)!;
          const radius = Math.min(6.5, 2.7 + Math.sqrt(cell.displayedCount ?? 0) * 0.55);
          return (
            <g
              key={cell.cellId}
              role="button"
              tabIndex={0}
              aria-label={`${cell.cellId}, ${cell.displayedCount} aggregated records`}
              onClick={() => onSelect(cell)}
              onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                  onSelect(cell);
                }
              }}
              style={{ cursor: "pointer" }}
            >
              <circle
                cx={position.x}
                cy={position.y}
                r={radius + 2}
                fill={`${G.teal}25`}
                stroke={`${G.teal}55`}
                strokeWidth=".6"
              />
              <circle
                cx={position.x}
                cy={position.y}
                r={radius}
                fill={mode === "symptom_activity" ? G.teal : G.cyan}
                stroke="#c8fff5"
                strokeWidth=".45"
              />
              <text
                x={position.x}
                y={position.y + 1.1}
                textAnchor="middle"
                fill="white"
                fontSize="3.2"
                fontWeight="800"
              >
                {cell.displayedCount}
              </text>
            </g>
          );
        })}
      </svg>
      <div style={{ position: "absolute", top: 14, left: 14 }}>
        <div style={{ fontFamily: G.mono, fontSize: 9, letterSpacing: ".12em", color: "#9ed8d1" }}>
          SYNTHETIC DFW VALIDATION REGION
        </div>
        <div style={{ marginTop: 5, fontSize: 20, fontFamily: G.serif, color: "white" }}>
          {mode === "symptom_activity" ? "Symptom activity" : "Disease burden"}
        </div>
      </div>
      {visible.length === 0 && (
        <div
          role="status"
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            color: "#9fb0bf",
            textAlign: "center",
            padding: 40,
            fontSize: 13,
          }}
        >
          No authorized aggregate cells meet this query and privacy threshold.
        </div>
      )}
      <div
        style={{
          position: "absolute",
          left: 14,
          bottom: 12,
          right: 14,
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          color: "#9fb0bf",
          fontFamily: G.mono,
          fontSize: 8,
          letterSpacing: ".06em",
        }}
      >
        <span>AGGREGATE FACILITY CELLS · MINIMUM N={minimumCellSize}</span>
        <span>PATIENT DOTS DISABLED</span>
      </div>
    </section>
  );
}
