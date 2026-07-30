import { useState, useEffect, useMemo, memo } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { G } from "@/lib/constants";
import type { RuntimeInfo } from "@shared/runtime";
import { ComposableMap, Geographies, Geography, ZoomableGroup, Marker, Graticule } from "react-simple-maps";
import {
  OUTBREAK_ALERTS as SEED_ALERTS, OUTBREAK_SOURCES, OUTBREAK_STUDIES,
  SEV_COLOR, DCLS_COLOR, REGION_NORM, REGIONS, DCLASSES, SEVERITIES,
  type OutbreakAlert, type OutbreakSource, type Severity,
} from "@/lib/outbreak-data";

const FLAG_MAP: Record<string, string> = {
  "Thailand": "\u{1F1F9}\u{1F1ED}", "Nigeria": "\u{1F1F3}\u{1F1EC}", "DRC": "\u{1F1E8}\u{1F1E9}",
  "Germany": "\u{1F1E9}\u{1F1EA}", "United States": "\u{1F1FA}\u{1F1F8}", "Brazil": "\u{1F1E7}\u{1F1F7}",
  "Sudan": "\u{1F1F8}\u{1F1E9}", "Ethiopia": "\u{1F1EA}\u{1F1F9}", "South Africa": "\u{1F1FF}\u{1F1E6}",
  "India": "\u{1F1EE}\u{1F1F3}", "Indonesia": "\u{1F1EE}\u{1F1E9}", "Bangladesh": "\u{1F1E7}\u{1F1E9}",
  "China": "\u{1F1E8}\u{1F1F3}", "Japan": "\u{1F1EF}\u{1F1F5}", "South Korea": "\u{1F1F0}\u{1F1F7}",
  "United Kingdom": "\u{1F1EC}\u{1F1E7}", "France": "\u{1F1EB}\u{1F1F7}", "Italy": "\u{1F1EE}\u{1F1F9}",
  "Spain": "\u{1F1EA}\u{1F1F8}", "Australia": "\u{1F1E6}\u{1F1FA}", "Mexico": "\u{1F1F2}\u{1F1FD}",
  "Canada": "\u{1F1E8}\u{1F1E6}", "Egypt": "\u{1F1EA}\u{1F1EC}", "Turkey": "\u{1F1F9}\u{1F1F7}",
  "Kenya": "\u{1F1F0}\u{1F1EA}", "Colombia": "\u{1F1E8}\u{1F1F4}", "Philippines": "\u{1F1F5}\u{1F1ED}",
  "South Sudan": "\u{1F1F8}\u{1F1F8}", "Czech Republic": "\u{1F1E8}\u{1F1FF}",
  "Iran": "\u{1F1EE}\u{1F1F7}", "Pakistan": "\u{1F1F5}\u{1F1F0}", "Saudi Arabia": "\u{1F1F8}\u{1F1E6}",
  "Ghana": "\u{1F1EC}\u{1F1ED}", "Argentina": "\u{1F1E6}\u{1F1F7}", "Peru": "\u{1F1F5}\u{1F1EA}",
  "Vietnam": "\u{1F1FB}\u{1F1F3}", "Malaysia": "\u{1F1F2}\u{1F1FE}", "Singapore": "\u{1F1F8}\u{1F1EC}",
  "Russia": "\u{1F1F7}\u{1F1FA}", "Poland": "\u{1F1F5}\u{1F1F1}", "Sweden": "\u{1F1F8}\u{1F1EA}",
  "Israel": "\u{1F1EE}\u{1F1F1}", "Uganda": "\u{1F1FA}\u{1F1EC}", "Tanzania": "\u{1F1F9}\u{1F1FF}",
  "Nepal": "\u{1F1F3}\u{1F1F5}", "Cambodia": "\u{1F1F0}\u{1F1ED}", "Morocco": "\u{1F1F2}\u{1F1E6}",
};

const GEO_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

function LiveDot({ color = "#C0392B", size = 6 }: { color?: string; size?: number }) {
  return (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", width: size + 8, height: size + 8, flexShrink: 0 }}>
      <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: color, opacity: 0.2, animation: "pulseRing 2.2s infinite" }} />
      <span style={{ width: size, height: size, borderRadius: "50%", background: color, display: "block", animation: "pulseDot 2.5s infinite", flexShrink: 0 }} />
    </span>
  );
}

function Mono({ children, size = 8, color = G.muted, spacing = "0.12em" }: { children: React.ReactNode; size?: number; color?: string; spacing?: string }) {
  return <span style={{ fontFamily: G.mono, fontSize: size, color, letterSpacing: spacing }}>{children}</span>;
}

function Tag({ children, color = G.teal }: { children: React.ReactNode; color?: string }) {
  return (
    <span style={{ fontFamily: G.mono, fontSize: 8, color, background: `${color}18`, border: `1px solid ${color}30`, borderRadius: 4, padding: "2px 7px", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

function SevBadge({ sev }: { sev: Severity }) {
  const c = SEV_COLOR[sev] || "#999";
  return <Tag color={c}>{sev.toUpperCase()}</Tag>;
}

function DclsBadge({ dc }: { dc: string }) {
  const c = (DCLS_COLOR as Record<string, string>)[dc] || "#999";
  return <Tag color={c}>{dc.toUpperCase()}</Tag>;
}

function Chips({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
      <span style={{ fontFamily: G.mono, fontSize: 7, color: G.muted, letterSpacing: "0.1em", minWidth: 52 }}>{label}</span>
      {options.map(v => (
        <button key={v} data-testid={`chip-${label.toLowerCase()}-${v.toLowerCase()}`} onClick={() => onChange(v)}
          style={{
            fontFamily: G.mono, fontSize: 8, letterSpacing: "0.07em",
            background: value === v ? G.navy : "transparent",
            color: value === v ? "#fff" : "#5A544C",
            border: value === v ? `1px solid ${G.navy}` : `1px solid ${G.border}`,
            borderRadius: 5, padding: "5px 9px", cursor: "pointer", whiteSpace: "nowrap",
          }}>
          {v}
        </button>
      ))}
    </div>
  );
}

function FilterBar({ region, setRegion, dclass, setDclass, sev, setSev, search, setSearch }:
  { region: string; setRegion: (v: string) => void; dclass: string; setDclass: (v: string) => void; sev: string; setSev: (v: string) => void; search: string; setSearch: (v: string) => void }) {
  return (
    <div data-testid="outbreak-filter-bar" style={{ background: G.warm, borderBottom: `1px solid ${G.border}`, padding: "10px 16px", display: "flex", flexDirection: "column", gap: 9 }}>
      <input data-testid="input-outbreak-search" value={search} onChange={e => setSearch(e.target.value)}
        placeholder="Search disease, country, source, keyword..."
        style={{ width: "100%", background: "white", border: `1px solid ${G.border}`, borderRadius: 8, padding: "8px 12px", fontFamily: G.sans, fontSize: 13, color: G.text, outline: "none" }} />
      <Chips label="REGION" options={REGIONS} value={region} onChange={setRegion} />
      <Chips label="CLASS" options={DCLASSES} value={dclass} onChange={setDclass} />
      <Chips label="SEVERITY" options={SEVERITIES} value={sev} onChange={setSev} />
    </div>
  );
}

function AlertCard({ alert, onClick }: { alert: OutbreakAlert; onClick: (a: OutbreakAlert) => void }) {
  const sc = SEV_COLOR[alert.severity] || "#999";
  return (
    <div data-testid={`outbreak-card-${alert.id}`} onClick={() => onClick(alert)}
      style={{
        background: "white", border: `1px solid ${G.border}`, borderLeft: `3px solid ${sc}`,
        borderRadius: 12, padding: "13px 14px", cursor: "pointer", animation: "fadeUp 0.3s ease", transition: "box-shadow 0.15s",
      }}
      onMouseEnter={e => (e.currentTarget.style.boxShadow = "0 2px 14px rgba(0,0,0,0.08)")}
      onMouseLeave={e => (e.currentTarget.style.boxShadow = "none")}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
          {alert.severity === "critical" && <LiveDot color={sc} size={5} />}
          <Mono color={G.teal} size={9} spacing="0.07em">{alert.id}</Mono>
          <Mono color={G.muted} size={8}>{alert.source}</Mono>
        </div>
        <Mono color={G.muted} size={8}>{alert.date ?? "EVENT TIME UNKNOWN"}</Mono>
      </div>
      <div style={{ fontSize: 14, fontWeight: 700, color: G.text, lineHeight: 1.4, marginBottom: 7 }}>{alert.title}</div>
      <div style={{ fontSize: 12, color: "#5A544C", lineHeight: 1.65, marginBottom: 10, fontFamily: G.sans }}>{alert.summary}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
        <SevBadge sev={alert.severity} />
        <DclsBadge dc={alert.dclass} />
        {alert.novel && <Tag color={G.gold}>NOVEL</Tag>}
        {alert.synthetic && <Tag color="#C0392B">SYNTHETIC DEMO</Tag>}
        {alert.signalType === "archive_pattern" && <Tag color={G.blue}>ARCHIVE PATTERN</Tag>}
        <Mono color={G.muted} size={8} spacing="0.05em">{alert.country}</Mono>
      </div>
      {(alert.observedCount != null || alert.cases != null || (alert.deaths ?? 0) > 0) && (
        <div style={{ display: "flex", gap: 20, marginTop: 10, paddingTop: 10, borderTop: `1px solid ${G.border}` }}>
          {alert.observedCount != null ? (
            <div>
              <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text, lineHeight: 1 }}>{alert.observedCount.toLocaleString()}</div>
              <Mono color={G.muted} size={7}>INDEXED RECORDS</Mono>
            </div>
          ) : alert.cases != null ? (
            <div>
              <div style={{ fontFamily: G.serif, fontSize: 20, color: G.text, lineHeight: 1 }}>{alert.cases.toLocaleString()}</div>
              <Mono color={G.muted} size={7}>{alert.synthetic ? "SYNTHETIC CASES" : "VERIFIED CASES"}</Mono>
            </div>
          ) : null}
          {(alert.deaths ?? 0) > 0 && (
            <div>
              <div style={{ fontFamily: G.serif, fontSize: 20, color: "#C0392B", lineHeight: 1 }}>{alert.deaths}</div>
              <Mono color={G.muted} size={7}>{alert.synthetic ? "SYNTHETIC DEATHS" : "VERIFIED DEATHS"}</Mono>
            </div>
          )}
        </div>
      )}
      {alert.signalType === "archive_pattern" && (
        <div style={{ marginTop: 10, color: G.muted, fontSize: 10, lineHeight: 1.5 }}>
          Case count unavailable · Mortality unknown · Etiology unconfirmed · Geographic precision: {alert.geographicPrecision?.replace("_", " ") ?? "unknown"}
        </div>
      )}
    </div>
  );
}

function AlertDrawer({ alert, onClose }: { alert: OutbreakAlert; onClose: () => void }) {
  const [, navigate] = useLocation();
  const sc = SEV_COLOR[alert.severity] || "#999";
  return (
    <div data-testid="outbreak-detail-drawer" style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", alignItems: "flex-end" }}>
      <div data-testid="outbreak-detail-backdrop" onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(10,22,40,0.55)", backdropFilter: "blur(4px)" }} />
      <div style={{
        position: "relative", width: "100%", maxWidth: 640, margin: "0 auto",
        background: G.navy, borderRadius: "20px 20px 0 0",
        maxHeight: "82vh", overflowY: "auto", animation: "slideUp 0.22s ease",
      }}>
        <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 0" }}>
          <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.15)" }} />
        </div>
        <div style={{ padding: "14px 20px 38px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <LiveDot color={sc} size={5} />
              <Mono color="rgba(255,255,255,0.4)" size={9} spacing="0.1em">
                {alert.synthetic ? "SYNTHETIC DEMO SIGNAL" : "SIGNAL RECORD"}
              </Mono>
            </div>
            <button data-testid="button-close-outbreak-detail" onClick={onClose}
              style={{ background: "rgba(255,255,255,0.07)", border: "none", color: "rgba(255,255,255,0.5)", borderRadius: 6, padding: "5px 11px", cursor: "pointer", fontFamily: G.mono, fontSize: 8 }}>
              x CLOSE
            </button>
          </div>
          <Mono color={G.teal} size={9} spacing="0.07em">{alert.id} -- {alert.source} -- {alert.date ?? "event time unknown"}</Mono>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#fff", lineHeight: 1.35, marginBottom: 14, marginTop: 7 }}>{alert.title}</div>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 16 }}>
            <SevBadge sev={alert.severity} />
            <DclsBadge dc={alert.dclass} />
            {alert.novel && <Tag color={G.gold}>NOVEL PRESENTATION</Tag>}
            {alert.synthetic && <Tag color="#C0392B">SYNTHETIC DEMO DATA</Tag>}
            {alert.signalType === "archive_pattern" && <Tag color={G.blue}>NOT AN OUTBREAK</Tag>}
            <Tag color={G.cyan}>{alert.region}</Tag>
          </div>
          <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: 10, padding: "13px 15px", marginBottom: 16 }}>
            <Mono color="rgba(255,255,255,0.3)" size={7} spacing="0.12em">SITUATION SUMMARY</Mono>
            <div style={{ fontSize: 14, color: "rgba(255,255,255,0.78)", lineHeight: 1.75, marginTop: 7, fontFamily: G.sans }}>{alert.summary}</div>
          </div>
          <div style={{ display: "flex", gap: 0, marginBottom: 16, borderRadius: 10, overflow: "hidden" }}>
            {([
              [alert.observedCount != null ? "INDEXED RECORDS" : "CASE COUNT", alert.observedCount?.toLocaleString() ?? alert.cases?.toLocaleString() ?? "UNAVAILABLE", "#fff"],
              ["MORTALITY", alert.deaths != null ? alert.deaths : "UNKNOWN", (alert.deaths ?? 0) > 0 ? "#C0392B" : "#fff"],
              ["GEOGRAPHY", alert.geographicPrecision?.replace("_", " ") ?? alert.country, G.teal],
            ] as [string, string | number, string][]).map(([l, v, c]) => (
              <div key={l} data-testid={`outbreak-detail-stat-${l.toLowerCase()}`} style={{ flex: 1, padding: "12px 14px", background: "rgba(255,255,255,0.04)", borderRight: "1px solid rgba(255,255,255,0.05)" }}>
                <div style={{ fontFamily: G.serif, fontSize: 20, color: c, lineHeight: 1 }}>{v}</div>
                <Mono color="rgba(255,255,255,0.25)" size={7} spacing="0.1em">{l}</Mono>
              </div>
            ))}
          </div>
          {alert.limitations && alert.limitations.length > 0 && (
            <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 10, padding: "12px 14px", marginBottom: 16 }}>
              <Mono color="rgba(255,255,255,0.35)" size={7} spacing="0.12em">KNOWN LIMITATIONS</Mono>
              {alert.limitations.map(limitation => (
                <div key={limitation} style={{ color: "rgba(255,255,255,0.55)", fontSize: 11, lineHeight: 1.55, marginTop: 6 }}>
                  {limitation}
                </div>
              ))}
            </div>
          )}
          <div style={{ background: "rgba(10,124,110,0.12)", borderLeft: `2px solid ${G.teal}`, borderRadius: "0 10px 10px 0", padding: "13px 15px" }}>
            <Mono color={G.teal} size={7} spacing="0.12em">CORTEXA CROSS-REFERENCE</Mono>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.55)", lineHeight: 1.65, marginBottom: 12, marginTop: 8, fontFamily: G.sans }}>
              Search the Cortexa case archive for matching presentations from {alert.country} and surrounding region.
            </div>
            <button data-testid="button-search-cases-from-drawer" onClick={() => navigate(`/archive?q=${encodeURIComponent(alert.disease)}`)} style={{
              background: G.teal, border: "none", color: "#fff", borderRadius: 8,
              padding: "11px 18px", fontFamily: G.mono, fontSize: 9, fontWeight: 700,
              letterSpacing: "0.1em", cursor: "pointer",
            }}>
              SEARCH CORTEXA CASES
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const GeoBackground = memo(function GeoBackground() {
  return (
    <>
      <Graticule stroke="rgba(255,255,255,0.03)" strokeWidth={0.3} />
      <Geographies geography={GEO_URL}>
        {({ geographies }) =>
          geographies.map((geo) => (
            <Geography key={geo.rsmKey} geography={geo} fill="#132B45" stroke="rgba(255,255,255,0.12)" strokeWidth={0.5}
              style={{ default: { outline: "none" }, hover: { outline: "none", fill: "#1A3A5C" }, pressed: { outline: "none" } }} />
          ))
        }
      </Geographies>
    </>
  );
});

function PageOutbreakMap({ alerts, onSelect }: { alerts: OutbreakAlert[]; onSelect: (a: OutbreakAlert) => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 350); return () => clearTimeout(t); }, []);
  const critCount = alerts.filter(a => a.severity === "critical").length;
  const novelCount = alerts.filter(a => a.novel).length;
  const mappableAlerts = alerts.filter(
    (alert): alert is OutbreakAlert & { lat: number; lng: number } =>
      typeof alert.lat === "number" && Number.isFinite(alert.lat) &&
      typeof alert.lng === "number" && Number.isFinite(alert.lng),
  );
  return (
    <div data-testid="outbreaks-page-map" style={{ background: G.navy, borderRadius: 16, overflow: "hidden", position: "relative", paddingBottom: "50%" }}>
      <div style={{ position: "absolute", inset: 0, opacity: ready ? 1 : 0, transition: "opacity 0.8s" }}>
        <ComposableMap projection="geoMercator" projectionConfig={{ scale: 120, center: [20, 15] }} style={{ width: "100%", height: "100%" }}>
          <ZoomableGroup>
            <GeoBackground />
            {mappableAlerts.map((a, i) => {
              const c = SEV_COLOR[a.severity] || "#999";
              const r = a.severity === "critical" ? 7.5 : a.severity === "high" ? 6 : a.severity === "moderate" ? 5 : 4;
              return (
                <Marker key={a.id} coordinates={[a.lng, a.lat]}>
                  <g data-testid={`page-outbreak-dot-${a.id}`} onClick={() => onSelect(a)} style={{ cursor: "pointer" }}>
                    {(a.severity === "critical" || a.severity === "high") && (
                      <circle r={r + 8} fill={c} opacity="0.07" style={{ animation: `pulseRing 2.5s ${i * 0.18}s infinite` }} />
                    )}
                    <circle r={r + 2.5} fill={c} opacity="0.18" style={{ animation: `nodeIn 0.4s ${0.5 + i * 0.05}s ease both` }} />
                    <circle r={r} fill={c} opacity="0.9" style={{ animation: `nodeIn 0.4s ${0.5 + i * 0.05}s ease both` }} />
                    <circle r={r * 0.36} fill="rgba(255,255,255,0.8)" style={{ animation: `nodeIn 0.4s ${0.5 + i * 0.05}s ease both` }} />
                  </g>
                </Marker>
              );
            })}
          </ZoomableGroup>
        </ComposableMap>
      </div>
      <div style={{ position: "absolute", top: 10, left: 12, display: "flex", alignItems: "center", gap: 7, pointerEvents: "none" }}>
        <Mono color="rgba(255,255,255,0.4)" size={7.5} spacing="0.12em">SIGNAL MAP -- {mappableAlerts.length} MAPPABLE RECORDS</Mono>
      </div>
      {mappableAlerts.length === 0 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 30, textAlign: "center", pointerEvents: "none" }}>
          <Mono color="rgba(255,255,255,0.55)" size={9} spacing="0.08em">
            NO REVIEWED COORDINATES · ARCHIVE PATTERNS REMAIN AT COUNTRY OR MULTI-COUNTRY PRECISION
          </Mono>
        </div>
      )}
      <div style={{ position: "absolute", bottom: 10, right: 12, display: "flex", flexDirection: "column", gap: 4, pointerEvents: "none" }}>
        {(Object.entries(SEV_COLOR) as [string, string][]).map(([s, c]) => (
          <div key={s} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <div style={{ width: 5, height: 5, borderRadius: "50%", background: c }} />
            <Mono color="rgba(255,255,255,0.25)" size={6.5}>{s.toUpperCase()}</Mono>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", bottom: 10, left: 12, display: "flex", gap: 20, pointerEvents: "none" }}>
        {([[String(critCount), "CRITICAL", "#C0392B"], [String(novelCount), "NOVEL", G.gold]] as const).map(([v, l, c]) => (
          <div key={l}>
            <div style={{ fontFamily: G.serif, fontSize: 18, color: c, lineHeight: 1 }}>{v}</div>
            <Mono color="rgba(255,255,255,0.25)" size={7}>{l}</Mono>
          </div>
        ))}
      </div>
    </div>
  );
}

function SourcesView() {
  const healthy = OUTBREAK_SOURCES.filter(s => s.status === "healthy");
  const byType = (type: string) => OUTBREAK_SOURCES.filter(s => s.type === type);

  const TypeSection = ({ label, arr, color }: { label: string; arr: OutbreakSource[]; color: string }) => arr.length === 0 ? null : (
    <div>
      <Mono color={color} size={7} spacing="0.12em">{label}</Mono>
      <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
        {arr.map(s => (
          <div key={s.id} data-testid={`source-${s.id}`} style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 10, padding: "11px 13px", display: "flex", gap: 10, alignItems: "center" }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: s.status === "healthy" ? G.green : G.muted, flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: G.text }}>{s.name}</div>
              <Mono color={G.muted} size={8}>{s.org} · planned cadence {s.freq}</Mono>
              <div style={{ marginTop: 5, fontSize: 10, color: G.muted }}>
                Last successful sync: {s.lastSuccessfulSync ?? "none"} · Records imported: {s.recordsImported ?? "unknown"} · License: {s.license ?? "not recorded"}
              </div>
            </div>
            <Tag color={s.status === "healthy" ? G.green : G.muted}>{s.status.toUpperCase()}</Tag>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div data-testid="outbreaks-sources-view" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: "rgba(10,124,110,0.11)", border: "1px solid rgba(10,124,110,0.2)", borderRadius: 12, padding: "12px 14px" }}>
        <Mono color={G.teal} size={8} spacing="0.12em">{healthy.length} VERIFIED HEALTHY CONNECTORS</Mono>
        <div style={{ fontSize: 13, color: "#5A544C", lineHeight: 1.65, marginTop: 6, fontFamily: G.sans }}>
          This page is a connector capability catalog. A source is not considered connected until configuration, authentication, synchronization, license, and health evidence are recorded.
        </div>
      </div>
      <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 16 }}>
        <TypeSection label="ALERT CAPABILITIES" arr={byType("alert")} color="#C0392B" />
        <TypeSection label="EPIDEMIOLOGICAL CAPABILITIES" arr={byType("epi")} color={G.blue} />
        <TypeSection label="LITERATURE CAPABILITIES" arr={byType("lit")} color={G.teal} />
      </div>
      <div style={{ background: G.navy, borderRadius: 14, padding: 16 }}>
        <Mono color="rgba(255,255,255,0.3)" size={7} spacing="0.12em">CONNECTOR FRAMEWORK STATUS</Mono>
        <div style={{ fontSize: 13, color: "rgba(255,255,255,0.55)", lineHeight: 1.65, marginBottom: 14, marginTop: 8, fontFamily: G.sans }}>
          {OUTBREAK_SOURCES.length} source capabilities are cataloged. No runtime health record currently proves an authenticated synchronization, imported record count, permitted use, or data-quality level.
        </div>
        <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, background: "rgba(10,124,110,0.1)", border: "1px solid rgba(10,124,110,0.2)", borderRadius: 8, padding: "10px 12px", lineHeight: 1.8 }}>
          CONNECTOR HEALTH CONTRACT REQUIRED
          <br />
          <span style={{ color: "rgba(255,255,255,0.3)" }}>
            Configured · Authenticated · Last sync · Lag · License · Permitted uses · Quality · Coverage
          </span>
        </div>
      </div>
    </div>
  );
}

function LiteratureView({ demoEnabled }: { demoEnabled: boolean }) {
  if (!demoEnabled) {
    return (
      <div data-testid="outbreaks-literature-view" style={{ padding: 16 }}>
        <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 12, padding: "18px 16px" }}>
          <Mono color={G.muted} size={8} spacing="0.12em">NO VERIFIED LITERATURE SYNCHRONIZATION</Mono>
          <div style={{ fontSize: 13, color: "#5A544C", lineHeight: 1.65, marginTop: 7 }}>
            Literature fixtures are hidden outside explicit demo mode. Configure a connector with provenance and health evidence before records appear here.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="outbreaks-literature-view" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
        <Mono color={G.muted} size={8} spacing="0.12em">SYNTHETIC DEMO LITERATURE FIXTURES</Mono>
        <Tag color="#C0392B">SYNTHETIC · {OUTBREAK_STUDIES.length}</Tag>
      </div>
      {OUTBREAK_STUDIES.map(s => (
        <div key={s.id} data-testid={`study-${s.id}`} style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 12, padding: "13px 14px", animation: "fadeUp 0.3s ease" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <Mono color={G.teal} size={8}>{s.source}</Mono>
            <Mono color={G.muted} size={8}>{s.date}</Mono>
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: G.text, lineHeight: 1.45, marginBottom: 9 }}>{s.title}</div>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
            <Mono color="#5A544C" size={8}>{s.journal}</Mono>
            <span style={{ color: G.border }}>--</span>
            <Mono color="#5A544C" size={8}>{s.country}</Mono>
            {s.oa && <Tag color={G.green}>OPEN ACCESS</Tag>}
            <Tag color={G.blue}>{s.disease}</Tag>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function CortexaOutbreaks() {
  const [view, setView] = useState("alerts");
  const [region, setRegion] = useState("All");
  const [dclass, setDclass] = useState("All");
  const [sev, setSev] = useState("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<OutbreakAlert | null>(null);
  const [utc, setUtc] = useState("");
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: runtimeInfo } = useQuery<RuntimeInfo>({
    queryKey: ["/api/runtime-info"],
  });
  const { data: serverSignals, isLoading } = useQuery<OutbreakAlert[]>({
    queryKey: ["/api/signals"],
    refetchInterval: 60000,
  });

  const allAlerts = useMemo(() => {
    const sevOrder: Record<string, number> = { critical: 0, high: 1, moderate: 2, watch: 3, unknown: 4 };
    if (serverSignals && serverSignals.length > 0) {
      return [...serverSignals].sort((a, b) =>
        (sevOrder[a.severity] ?? 5) - (sevOrder[b.severity] ?? 5) ||
        (b.observedCount ?? b.cases ?? 0) - (a.observedCount ?? a.cases ?? 0)
      );
    }
    if (runtimeInfo?.demoDataEnabled) {
      return [...SEED_ALERTS].sort((a, b) =>
        (sevOrder[a.severity] ?? 5) - (sevOrder[b.severity] ?? 5) || (b.cases ?? 0) - (a.cases ?? 0)
      );
    }
    return [];
  }, [runtimeInfo?.demoDataEnabled, serverSignals]);

  const ticker = useMemo(() => {
    return allAlerts.slice(0, 12).map(a => ({
      flag: FLAG_MAP[a.country] || "\u{1F310}",
      text: a.observedCount != null
        ? `${a.country} -- ${a.disease} -- ${a.observedCount.toLocaleString()} indexed records`
        : `${a.country} -- ${a.disease} -- ${a.cases?.toLocaleString() ?? "case count unavailable"}${a.synthetic ? " synthetic cases" : ""}`,
      urgent: a.severity === "critical",
    }));
  }, [allAlerts]);

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("signal:update", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/signals"] });
    });
    es.addEventListener("case:new", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/signals"] });
    });
    return () => es.close();
  }, [queryClient]);

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setUtc(`${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  const filtered = allAlerts.filter(a => {
    if (region !== "All" && REGION_NORM[a.region] !== region) return false;
    if (dclass !== "All" && a.dclass.toLowerCase() !== dclass.toLowerCase()) return false;
    if (sev !== "All" && a.severity.toLowerCase() !== sev.toLowerCase()) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!a.title.toLowerCase().includes(q) && !a.country.toLowerCase().includes(q) &&
        !a.disease.toLowerCase().includes(q) && !a.source.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const critCount = allAlerts.filter(a => a.severity === "critical").length;
  const novelCount = allAlerts.filter(a => a.novel).length;

  const TABS = [
    { id: "alerts", label: "SIGNALS", badge: filtered.length },
    { id: "map", label: "MAP", badge: null },
    { id: "literature", label: "LITERATURE", badge: runtimeInfo?.demoDataEnabled ? OUTBREAK_STUDIES.length : 0 },
    { id: "sources", label: "SOURCES", badge: OUTBREAK_SOURCES.length },
  ];

  return (
    <div data-testid="outbreaks-page" style={{ background: G.bg, minHeight: "100vh", fontFamily: G.sans, display: "flex", flexDirection: "column" }}>

      <nav data-testid="outbreaks-nav" style={{
        background: G.navy, height: 50, padding: "0 16px", display: "flex", alignItems: "center",
        justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100,
        borderBottom: "1px solid rgba(255,255,255,0.05)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button data-testid="button-back-to-network" onClick={() => navigate("/feed")} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", padding: 0 }}>
            <svg viewBox="0 0 20 20" width="17" height="17">
              <circle cx="10" cy="4.5" r="2.3" fill={G.teal} />
              <circle cx="3.5" cy="15.5" r="2" fill={G.blue} />
              <circle cx="16.5" cy="15.5" r="2" fill={G.cyan} />
              <circle cx="10" cy="11" r="1.6" fill={G.teal} opacity="0.4" />
              <line x1="10" y1="6.8" x2="10" y2="9.4" stroke={G.teal} strokeWidth="1.1" />
              <line x1="8.7" y1="10.2" x2="5.2" y2="14" stroke={G.blue} strokeWidth="1.1" />
              <line x1="11.3" y1="10.2" x2="14.8" y2="14" stroke={G.cyan} strokeWidth="1.1" />
            </svg>
          </button>
          <span style={{ fontFamily: G.mono, fontSize: 12, fontWeight: 700, color: "#fff", letterSpacing: "0.12em" }}>CORTEXA</span>
          <span style={{ fontFamily: G.mono, fontSize: 8, color: "rgba(255,255,255,0.35)", letterSpacing: "0.08em" }}>DISEASE & SIGNAL INTELLIGENCE</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Mono color="rgba(255,255,255,0.2)" size={8}>{utc}</Mono>
          {critCount > 0 && (
            <div data-testid="badge-critical-count" style={{
              display: "flex", alignItems: "center", gap: 5, background: "rgba(192,57,43,0.14)",
              border: "1px solid rgba(192,57,43,0.28)", borderRadius: 6, padding: "4px 9px",
            }}>
              <LiveDot color="#C0392B" size={4} />
              <Mono color="#C0392B" size={8} spacing="0.08em">{critCount} CRITICAL</Mono>
            </div>
          )}
        </div>
      </nav>

      <div data-testid="outbreaks-ticker" style={{
        background: "#0D1E35", height: 30, overflow: "hidden", display: "flex", alignItems: "center",
        borderLeft: "2px solid #C0392B", borderBottom: "1px solid rgba(255,255,255,0.04)", flexShrink: 0,
      }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", padding: "0 12px", flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.07)" }}>
          {runtimeInfo?.demoDataEnabled ? "SYNTHETIC" : "INDEX"}
        </div>
        <div style={{ overflow: "hidden", flex: 1 }}>
          <div style={{ display: "flex", animation: "ticker 42s linear infinite", width: "max-content" }}>
            {[...ticker, ...ticker].map((t, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 7, padding: "0 20px", borderRight: "1px solid rgba(255,255,255,0.04)", whiteSpace: "nowrap" }}>
                <span style={{ fontSize: 11 }}>{t.flag}</span>
                <Mono color={t.urgent ? "#C0392B" : "rgba(255,255,255,0.42)"} size={8.5}>{t.text}</Mono>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div data-testid="outbreaks-stats-strip" style={{
        background: G.navy, padding: "14px 16px", display: "flex", gap: 0,
        borderBottom: "1px solid rgba(255,255,255,0.04)",
      }}>
        {[
          { v: allAlerts.length, l: "SIGNAL RECORDS", c: "#fff" },
          { v: critCount, l: "CRITICAL", c: "#C0392B" },
          { v: novelCount, l: "NOVEL", c: G.gold },
          { v: OUTBREAK_SOURCES.filter(source => source.status === "healthy").length, l: "HEALTHY CONNECTORS", c: G.teal },
        ].map((s, i) => (
          <div key={s.l} data-testid={`stat-${s.l.toLowerCase().replace(/\//g, "-")}`} style={{ flex: 1, padding: "0 0 0 14px", borderLeft: i > 0 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
            <div style={{ fontFamily: G.serif, fontSize: 26, color: s.c, lineHeight: 1 }}>{s.v}</div>
            <Mono color="rgba(255,255,255,0.25)" size={7} spacing="0.1em">{s.l}</Mono>
          </div>
        ))}
      </div>

      <div data-testid="outbreaks-tabs" style={{
        background: G.warm, borderBottom: `1px solid ${G.border}`, padding: "0 16px",
        display: "flex", gap: 0, overflowX: "auto", flexShrink: 0,
      }}>
        {TABS.map(tab => (
          <button key={tab.id} data-testid={`tab-${tab.id}`} onClick={() => setView(tab.id)}
            style={{
              background: "none", border: "none",
              borderBottom: view === tab.id ? `2px solid ${G.teal}` : "2px solid transparent",
              fontFamily: G.mono, fontSize: 9, letterSpacing: "0.1em",
              color: view === tab.id ? G.teal : G.muted,
              padding: "12px 14px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
            }}>
            {tab.label}
            {tab.badge != null && (
              <span style={{
                background: view === tab.id ? G.teal : "rgba(0,0,0,0.06)",
                color: view === tab.id ? "#fff" : G.muted,
                borderRadius: 3, padding: "1px 5px", fontSize: 8,
              }}>
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {isLoading && (
        <div data-testid="outbreak-loading" style={{ background: G.warm, padding: "8px 16px", display: "flex", alignItems: "center", gap: 8, borderBottom: `1px solid ${G.border}` }}>
          <LiveDot color={G.teal} size={4} />
          <Mono color={G.muted} size={8}>Loading signal records and provenance...</Mono>
        </div>
      )}

      {serverSignals && serverSignals.length > 0 && (
        <div data-testid="outbreak-live-indicator" style={{ background: "rgba(10,124,110,0.06)", padding: "6px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${G.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Mono color={G.teal} size={8}>{serverSignals.length} archive-derived patterns · not verified outbreaks or incidence changes</Mono>
          </div>
          <Mono color={G.muted} size={7}>Refreshes index view</Mono>
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", maxWidth: 700, width: "100%", margin: "0 auto" }}>
        {(view === "alerts" || view === "map") && (
          <FilterBar region={region} setRegion={setRegion} dclass={dclass} setDclass={setDclass} sev={sev} setSev={setSev} search={search} setSearch={setSearch} />
        )}

        {view === "alerts" && (
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            {filtered.length === 0 ? (
              <div data-testid="text-no-alerts" style={{ textAlign: "center", padding: "50px 0", color: G.muted, fontFamily: G.mono, fontSize: 11 }}>
                No signal records match current filters
              </div>
            ) : filtered.map(a => <AlertCard key={a.id} alert={a} onClick={setSelected} />)}
          </div>
        )}

        {view === "map" && (
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            <PageOutbreakMap alerts={filtered} onSelect={setSelected} />
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              {filtered.slice(0, 6).map(a => (
                <div key={a.id} data-testid={`map-alert-${a.id}`} onClick={() => setSelected(a)}
                  style={{
                    background: "white", border: `1px solid ${SEV_COLOR[a.severity]}28`,
                    borderLeft: `3px solid ${SEV_COLOR[a.severity]}`, borderRadius: 10,
                    padding: "10px 13px", cursor: "pointer", display: "flex", alignItems: "center", gap: 10,
                  }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: G.text, marginBottom: 2, lineHeight: 1.35 }}>{a.title}</div>
                    <Mono color={G.muted} size={8}>{a.country} -- {a.source}</Mono>
                  </div>
                  <SevBadge sev={a.severity} />
                </div>
              ))}
            </div>
          </div>
        )}

        {view === "literature" && <LiteratureView demoEnabled={runtimeInfo?.demoDataEnabled === true} />}
        {view === "sources" && <SourcesView />}
      </div>

      <div data-testid="outbreaks-bottom-nav" style={{
        background: G.white, borderTop: `1px solid ${G.border}`, display: "flex", zIndex: 100,
        paddingBottom: "env(safe-area-inset-bottom, 0px)", flexShrink: 0,
      }}>
        {[
          { id: "/", label: "HOME", active: false },
          { id: "/feed", label: "FEED", active: false },
          { id: "/outbreaks", label: "SIGNALS", active: true },
          { id: "/ddx", label: "SUBMIT", active: false },
          { id: "/notifications", label: "ALERTS", active: false },
        ].map(n => (
          <button key={n.id} data-testid={`outbreaks-nav-${n.label.toLowerCase()}`} onClick={() => navigate(n.id)}
            style={{
              display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
              padding: "9px 0", flex: 1, border: "none", background: "none", cursor: "pointer",
              color: n.active ? G.teal : G.muted, transition: "color 0.15s", fontFamily: G.mono,
            }}>
            <span style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {n.label === "HOME" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={n.active ? G.teal : G.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              )}
              {n.label === "FEED" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={n.active ? G.teal : G.muted} strokeWidth="1.8" strokeLinecap="round">
                  <circle cx="12" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" />
                  <circle cx="18" cy="10" r="2" /><circle cx="6" cy="10" r="2" />
                  <line x1="12" y1="8" x2="6" y2="10" /><line x1="12" y1="8" x2="18" y2="10" />
                  <line x1="6" y1="12" x2="6" y2="16" /><line x1="18" y1="12" x2="18" y2="16" />
                </svg>
              )}
              {n.label === "SIGNALS" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={n.active ? G.teal : G.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a10 10 0 110 20 10 10 0 010-20z" />
                  <path d="M2 12h20" /><path d="M12 2a15 15 0 014 10 15 15 0 01-4 10" /><path d="M12 2a15 15 0 00-4 10 15 15 0 004 10" />
                </svg>
              )}
              {n.label === "ALERTS" && (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={n.active ? G.teal : G.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" />
                </svg>
              )}
              {n.label === "SUBMIT" && (
                <div style={{ width: 28, height: 28, borderRadius: "50%", background: G.teal, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={G.white} strokeWidth="2.5" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
              )}
            </span>
            <span style={{ fontSize: 8, letterSpacing: "0.1em" }}>{n.label}</span>
          </button>
        ))}
      </div>

      {selected && <AlertDrawer alert={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
