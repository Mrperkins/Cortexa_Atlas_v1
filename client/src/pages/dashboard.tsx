import { useState, useEffect, useMemo, memo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import type { Case, Alert, AlertWithCases, CaseSummary, TrendingVector, Clinician } from "@shared/schema";

interface MapMarker {
  id: string;
  flag: string;
  loc: string;
  country: string;
  resolved: boolean;
  dx: string | null;
  symptoms: string;
  crackedBy: string | null;
  crackedBySpec: string | null;
}

interface TickerCase {
  id: string;
  flag: string;
  loc: string;
  country: string;
  symptoms: string;
  resolved: boolean;
  dx: string | null;
  aiNote?: string | null;
}

interface AggStats {
  totalCases: number;
  countries: number;
  specialties: number;
  journals: number;
  sources: number;
  resolved: number;
  open: number;
  avgDxTime: string;
  dxMeasured: number;
  matchCount: number;
  resolutionRate: number;
  topDiagnoses?: Array<{ dx: string; count: number }>;
  topCountries?: Array<{ country: string; flag: string; count: number }>;
  tagDistribution?: Array<{ tag: string; count: number }>;
  casesByYear?: Array<{ year: string; count: number }>;
}
import { ComposableMap, Geographies, Geography, ZoomableGroup, Marker, Line, Graticule } from "react-simple-maps";
import { useSSE } from "@/hooks/use-sse";
import { OUTBREAK_ALERTS, OUTBREAK_SOURCES, REGION_NORM, REGIONS, SEVERITIES, SEV_COLOR, DCLS_COLOR, type DiseaseClass, type OutbreakAlert, type Severity } from "@/lib/outbreak-data";
import type { RuntimeInfo } from "@shared/runtime";

const GEO_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

const COORD_LOOKUP: Record<string, { lat: number; lng: number; city: string }> = {
  "Singapore": { lat: 1.35, lng: 103.82, city: "Singapore" },
  "London, UK": { lat: 51.51, lng: -0.13, city: "London" },
  "Cairo, Egypt": { lat: 30.04, lng: 31.24, city: "Cairo" },
  "Lagos, Nigeria": { lat: 6.52, lng: 3.38, city: "Lagos" },
  "Minas Gerais, Brazil": { lat: -19.92, lng: -43.94, city: "Minas Gerais" },
  "Banda Aceh, Indonesia": { lat: 5.55, lng: 95.32, city: "Banda Aceh" },
  "Berlin, DE": { lat: 52.52, lng: 13.40, city: "Berlin" },
  "Tokyo, JP": { lat: 35.68, lng: 139.69, city: "Tokyo" },
  "São Paulo, BR": { lat: -23.55, lng: -46.63, city: "São Paulo" },
  "New York, USA": { lat: 40.71, lng: -74.01, city: "New York" },
  "Mumbai, India": { lat: 19.07, lng: 72.88, city: "Mumbai" },
  "Nairobi, Kenya": { lat: -1.29, lng: 36.82, city: "Nairobi" },
  "Lima, Peru": { lat: -12.05, lng: -77.04, city: "Lima" },
  "Accra, Ghana": { lat: 5.56, lng: -0.20, city: "Accra" },
  "Bangkok, Thailand": { lat: 13.75, lng: 100.52, city: "Bangkok" },
  "Karachi, Pakistan": { lat: 24.86, lng: 67.01, city: "Karachi" },
  "Osaka, Japan": { lat: 34.69, lng: 135.50, city: "Osaka" },
  "United Kingdom": { lat: 51.51, lng: -0.13, city: "London" },
  "Egypt": { lat: 30.04, lng: 31.24, city: "Cairo" },
  "Nigeria": { lat: 6.52, lng: 3.38, city: "Lagos" },
  "Brazil": { lat: -23.55, lng: -46.63, city: "São Paulo" },
  "Indonesia": { lat: -6.21, lng: 106.85, city: "Jakarta" },
  "Germany": { lat: 52.52, lng: 13.40, city: "Berlin" },
  "Japan": { lat: 35.68, lng: 139.69, city: "Tokyo" },
  "United States": { lat: 40.71, lng: -74.01, city: "New York" },
  "India": { lat: 19.07, lng: 72.88, city: "Mumbai" },
  "Kenya": { lat: -1.29, lng: 36.82, city: "Nairobi" },
  "Peru": { lat: -12.05, lng: -77.04, city: "Lima" },
  "Ghana": { lat: 5.56, lng: -0.20, city: "Accra" },
  "Thailand": { lat: 13.75, lng: 100.52, city: "Bangkok" },
  "Pakistan": { lat: 24.86, lng: 67.01, city: "Karachi" },
  "Saudi Arabia": { lat: 24.71, lng: 46.67, city: "Riyadh" },
  "Vietnam": { lat: 21.03, lng: 105.85, city: "Hanoi" },
  "South Korea": { lat: 37.57, lng: 126.98, city: "Seoul" },
  "Italy": { lat: 41.90, lng: 12.50, city: "Rome" },
  "China": { lat: 39.90, lng: 116.40, city: "Beijing" },
  "France": { lat: 48.86, lng: 2.35, city: "Paris" },
  "Australia": { lat: -33.87, lng: 151.21, city: "Sydney" },
  "South Africa": { lat: -33.93, lng: 18.42, city: "Cape Town" },
  "Mexico": { lat: 19.43, lng: -99.13, city: "Mexico City" },
  "Argentina": { lat: -34.60, lng: -58.38, city: "Buenos Aires" },
  "Colombia": { lat: 4.71, lng: -74.07, city: "Bogota" },
  "Chile": { lat: -33.45, lng: -70.67, city: "Santiago" },
  "Iran": { lat: 35.69, lng: 51.39, city: "Tehran" },
  "Turkey": { lat: 41.01, lng: 28.98, city: "Istanbul" },
  "Jordan": { lat: 31.95, lng: 35.93, city: "Amman" },
  "Philippines": { lat: 14.60, lng: 120.98, city: "Manila" },
  "Bangladesh": { lat: 23.81, lng: 90.41, city: "Dhaka" },
  "Morocco": { lat: 33.97, lng: -6.85, city: "Rabat" },
  "Algeria": { lat: 36.75, lng: 3.06, city: "Algiers" },
  "Denmark": { lat: 55.68, lng: 12.57, city: "Copenhagen" },
  "Norway": { lat: 59.91, lng: 10.75, city: "Oslo" },
  "Spain": { lat: 40.42, lng: -3.70, city: "Madrid" },
  "Netherlands": { lat: 52.37, lng: 4.90, city: "Amsterdam" },
  "Romania": { lat: 44.43, lng: 26.10, city: "Bucharest" },
  "Poland": { lat: 52.23, lng: 21.01, city: "Warsaw" },
  "Russia": { lat: 55.76, lng: 37.62, city: "Moscow" },
  "Malaysia": { lat: 3.14, lng: 101.69, city: "Kuala Lumpur" },
  "Democratic Republic of Congo": { lat: -4.32, lng: 15.31, city: "Kinshasa" },
  "Uganda": { lat: 0.35, lng: 32.58, city: "Kampala" },
  "Tanzania": { lat: -6.79, lng: 39.28, city: "Dar es Salaam" },
  "Ethiopia": { lat: 9.02, lng: 38.75, city: "Addis Ababa" },
  "Taiwan": { lat: 25.03, lng: 121.57, city: "Taipei" },
  "Greece": { lat: 37.98, lng: 23.73, city: "Athens" },
  "Sweden": { lat: 59.33, lng: 18.07, city: "Stockholm" },
  "Switzerland": { lat: 46.95, lng: 7.45, city: "Bern" },
  "Nepal": { lat: 27.72, lng: 85.32, city: "Kathmandu" },
  "Myanmar": { lat: 16.87, lng: 96.20, city: "Yangon" },
  "Cambodia": { lat: 11.56, lng: 104.92, city: "Phnom Penh" },
  "New Zealand": { lat: -36.85, lng: 174.76, city: "Auckland" },
  "Canada": { lat: 43.65, lng: -79.38, city: "Toronto" },
  "Cuba": { lat: 23.11, lng: -82.37, city: "Havana" },
  "Ecuador": { lat: -0.18, lng: -78.47, city: "Quito" },
  "Venezuela": { lat: 10.49, lng: -66.88, city: "Caracas" },
  "Tunisia": { lat: 36.81, lng: 10.17, city: "Tunis" },
  "Libya": { lat: 32.90, lng: 13.18, city: "Tripoli" },
  "Iraq": { lat: 33.31, lng: 44.37, city: "Baghdad" },
  "Lebanon": { lat: 33.89, lng: 35.50, city: "Beirut" },
  "UAE": { lat: 25.20, lng: 55.27, city: "Dubai" },
  "United Arab Emirates": { lat: 25.20, lng: 55.27, city: "Dubai" },
  "Sri Lanka": { lat: 6.93, lng: 79.84, city: "Colombo" },
  "Senegal": { lat: 14.69, lng: -17.44, city: "Dakar" },
  "Cameroon": { lat: 3.87, lng: 11.52, city: "Yaounde" },
  "Mozambique": { lat: -25.97, lng: 32.59, city: "Maputo" },
  "Bolivia": { lat: -16.50, lng: -68.15, city: "La Paz" },
  "Paraguay": { lat: -25.28, lng: -57.63, city: "Asuncion" },
};

function resolveCoords(loc: string, country: string): { lat: number; lng: number; city: string } | null {
  return COORD_LOOKUP[loc] || COORD_LOOKUP[country] || null;
}

const FLAG_MAP: Record<string, string> = {
  GB: "\u{1F1EC}\u{1F1E7}", SG: "\u{1F1F8}\u{1F1EC}", EG: "\u{1F1EA}\u{1F1EC}", NG: "\u{1F1F3}\u{1F1EC}",
  BR: "\u{1F1E7}\u{1F1F7}", ID: "\u{1F1EE}\u{1F1E9}", DE: "\u{1F1E9}\u{1F1EA}", JP: "\u{1F1EF}\u{1F1F5}",
  US: "\u{1F1FA}\u{1F1F8}", IN: "\u{1F1EE}\u{1F1F3}", KE: "\u{1F1F0}\u{1F1EA}", PE: "\u{1F1F5}\u{1F1EA}",
  GH: "\u{1F1EC}\u{1F1ED}", TH: "\u{1F1F9}\u{1F1ED}", PK: "\u{1F1F5}\u{1F1F0}", SA: "\u{1F1F8}\u{1F1E6}",
  VN: "\u{1F1FB}\u{1F1F3}", KR: "\u{1F1F0}\u{1F1F7}", IT: "\u{1F1EE}\u{1F1F9}", CN: "\u{1F1E8}\u{1F1F3}",
  FR: "\u{1F1EB}\u{1F1F7}", AU: "\u{1F1E6}\u{1F1FA}", ZA: "\u{1F1FF}\u{1F1E6}", MX: "\u{1F1F2}\u{1F1FD}",
  AR: "\u{1F1E6}\u{1F1F7}", CO: "\u{1F1E8}\u{1F1F4}", CL: "\u{1F1E8}\u{1F1F1}", IR: "\u{1F1EE}\u{1F1F7}",
  TR: "\u{1F1F9}\u{1F1F7}", JO: "\u{1F1EF}\u{1F1F4}", PH: "\u{1F1F5}\u{1F1ED}", BD: "\u{1F1E7}\u{1F1E9}",
  MA: "\u{1F1F2}\u{1F1E6}", DZ: "\u{1F1E9}\u{1F1FF}", DK: "\u{1F1E9}\u{1F1F0}", NO: "\u{1F1F3}\u{1F1F4}",
  ES: "\u{1F1EA}\u{1F1F8}", NL: "\u{1F1F3}\u{1F1F1}", RO: "\u{1F1F7}\u{1F1F4}", PL: "\u{1F1F5}\u{1F1F1}",
  RU: "\u{1F1F7}\u{1F1FA}", MY: "\u{1F1F2}\u{1F1FE}", CD: "\u{1F1E8}\u{1F1E9}", UG: "\u{1F1FA}\u{1F1EC}",
  TZ: "\u{1F1F9}\u{1F1FF}", ET: "\u{1F1EA}\u{1F1F9}", TW: "\u{1F1F9}\u{1F1FC}", GR: "\u{1F1EC}\u{1F1F7}",
  SE: "\u{1F1F8}\u{1F1EA}", CH: "\u{1F1E8}\u{1F1ED}", NP: "\u{1F1F3}\u{1F1F5}", MM: "\u{1F1F2}\u{1F1F2}",
  KH: "\u{1F1F0}\u{1F1ED}", NZ: "\u{1F1F3}\u{1F1FF}", CA: "\u{1F1E8}\u{1F1E6}", CU: "\u{1F1E8}\u{1F1FA}",
  EC: "\u{1F1EA}\u{1F1E8}", VE: "\u{1F1FB}\u{1F1EA}", TN: "\u{1F1F9}\u{1F1F3}", LY: "\u{1F1F1}\u{1F1FE}",
  IQ: "\u{1F1EE}\u{1F1F6}", LB: "\u{1F1F1}\u{1F1E7}", AE: "\u{1F1E6}\u{1F1EA}", LK: "\u{1F1F1}\u{1F1F0}",
  SN: "\u{1F1F8}\u{1F1F3}", CM: "\u{1F1E8}\u{1F1F2}", MZ: "\u{1F1F2}\u{1F1FF}", BO: "\u{1F1E7}\u{1F1F4}",
  PY: "\u{1F1F5}\u{1F1FE}", UN: "\u{1F310}",
  XX: "\u{1F310}",
};

interface MapNode {
  id: string;
  city: string;
  flag: string;
  lat: number;
  lng: number;
  hasAlert: boolean;
  resolved: boolean;
  dx: string;
}

interface MapArc {
  a: { lat: number; lng: number };
  b: { lat: number; lng: number };
  color: string;
  delay: number;
  strokeWidth: number;
  opacity: number;
}

function buildTickerData(tickerCases: TickerCase[], alerts: Alert[]) {
  const items: { flag: string; city: string; msg: string; urgent: boolean }[] = [];
  const matchAlerts = alerts.filter(a => a.type === "match" && a.conf).sort((a, b) => (b.conf ?? 0) - (a.conf ?? 0)).slice(0, 4);
  for (const a of matchAlerts) {
    items.push({
      flag: FLAG_MAP[a.flag] || FLAG_MAP.XX,
      city: a.loc.split(",")[0],
      msg: `${a.caseId} -- ${a.conf}/100 ${a.similarityScore != null ? "similarity" : "match score"} -- ${a.dx?.split(" -- ")[0] || "match"}`,
      urgent: false,
    });
  }
  const coldSweeps = alerts.filter(a => a.type === "cold_sweep").slice(0, 2);
  for (const a of coldSweeps) {
    items.push({
      flag: FLAG_MAP[a.flag] || FLAG_MAP.XX,
      city: a.loc.split(",")[0],
      msg: `Cold case sweep -- ${a.id}`,
      urgent: false,
    });
  }
  for (const c of tickerCases.slice(0, 4)) {
    items.push({
      flag: FLAG_MAP[c.flag] || FLAG_MAP.XX,
      city: (c.loc || c.country).split(",")[0],
      msg: `${c.id} -- ${c.symptoms.split(",")[0]}`,
      urgent: false,
    });
  }
  if (items.length === 0) {
    items.push({ flag: FLAG_MAP.XX, city: "Network", msg: "Cortexa Health -- monitoring active", urgent: false });
  }
  return items;
}

function LiveDot({ color = G.teal, size = 6 }: { color?: string; size?: number }) {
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

const GeoBackground = memo(function GeoBackground() {
  return (
    <>
      <Graticule stroke="rgba(255,255,255,0.03)" strokeWidth={0.3} />
      <Geographies geography={GEO_URL}>
        {({ geographies }) =>
          geographies.map((geo) => (
            <Geography
              key={geo.rsmKey}
              geography={geo}
              fill="#132B45"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth={0.5}
              style={{
                default: { outline: "none" },
                hover: { outline: "none", fill: "#1A3A5C" },
                pressed: { outline: "none" },
              }}
            />
          ))
        }
      </Geographies>
    </>
  );
});

function WorldMap({ onSelect, onDoubleClick, selected, nodes, arcs }: { onSelect: (node: MapNode | null) => void; onDoubleClick: (node: MapNode) => void; selected: string | null; nodes: MapNode[]; arcs: MapArc[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 300); return () => clearTimeout(t); }, []);

  const totalCases = nodes.length;
  const resolvedCount = nodes.filter(n => n.resolved).length;
  const resolvedPct = totalCases > 0 ? Math.round((resolvedCount / totalCases) * 100) : 0;
  const countries = new Set(nodes.map(n => n.flag)).size;

  return (
    <div data-testid="world-map" style={{ position: "absolute", inset: 0, background: G.navy, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, opacity: ready ? 1 : 0, transition: "opacity 0.8s" }}>
        <ComposableMap
          projection="geoMercator"
          projectionConfig={{ scale: 120, center: [20, 15] }}
          style={{ width: "100%", height: "100%" }}
        >
          <ZoomableGroup>
            <GeoBackground />

            {arcs.map((arc, i) => (
              <Line
                key={i}
                from={[arc.a.lng, arc.a.lat]}
                to={[arc.b.lng, arc.b.lat]}
                stroke={arc.color}
                strokeWidth={arc.strokeWidth}
                strokeLinecap="round"
                style={{ opacity: 0, animation: `arcIn 1.8s ${arc.delay}s ease forwards`, ["--arc-opacity" as string]: arc.opacity }}
              />
            ))}

            {nodes.map((n, i) => {
              const isSel = selected === n.id;
              const color = n.resolved ? G.teal : n.hasAlert ? "#C0392B" : G.amber;
              const r = n.hasAlert && !n.resolved ? 7.5 : 5.5;
              return (
                <Marker key={n.id} coordinates={[n.lng, n.lat]}>
                  <g data-testid={`map-node-${n.id}`} onClick={() => onSelect(isSel ? null : n)} onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick(n); }} style={{ cursor: "pointer" }}>
                    {n.hasAlert && !n.resolved && (
                      <circle r={r + 8} fill={color} opacity="0.06" style={{ animation: `pulseRing 2.5s ${i * 0.25}s infinite` }} />
                    )}
                    <circle r={r + 2.5} fill={color} opacity="0.18"
                      style={{ animation: `nodeIn 0.4s ${0.8 + i * 0.06}s ease both` }} />
                    <circle r={r} fill={color} opacity={isSel ? 1 : 0.88}
                      style={{ animation: `nodeIn 0.4s ${0.8 + i * 0.06}s ease both`, filter: isSel ? `drop-shadow(0 0 5px ${color})` : "none" }} />
                    <circle r={r * 0.35} fill="rgba(255,255,255,0.75)"
                      style={{ animation: `nodeIn 0.4s ${0.8 + i * 0.06}s ease both` }} />
                  </g>
                </Marker>
              );
            })}
          </ZoomableGroup>
        </ComposableMap>
      </div>

      <div style={{ position: "absolute", top: 12, left: 14, display: "flex", alignItems: "center", gap: 7, pointerEvents: "none" }}>
        <LiveDot size={5} />
        <Mono color="rgba(255,255,255,0.4)" size={8} spacing="0.14em">GLOBAL CASE NETWORK</Mono>
      </div>

      <div style={{ position: "absolute", bottom: 12, left: 14, display: "flex", gap: 20, pointerEvents: "none" }}>
        {([[String(totalCases), "CASES"], [String(countries), "COUNTRIES"], [`${resolvedPct}%`, "RESOLVED"]] as const).map(([v, l]) => (
          <div key={l}>
            <div style={{ fontFamily: G.serif, fontSize: 17, color: "#fff", lineHeight: 1 }}>{v}</div>
            <Mono color="rgba(255,255,255,0.25)" size={7}>{l}</Mono>
          </div>
        ))}
      </div>

      <div style={{ position: "absolute", bottom: 12, right: 14, display: "flex", flexDirection: "column", gap: 5, pointerEvents: "none" }}>
        {([["#C0392B", "ALERT"], [G.amber, "OPEN"], [G.teal, "RESOLVED"]] as const).map(([c, l]) => (
          <div key={l} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <div style={{ width: 5, height: 5, borderRadius: "50%", background: c }} />
            <Mono color="rgba(255,255,255,0.25)" size={6.5}>{l}</Mono>
          </div>
        ))}
      </div>
    </div>
  );
}

function NodeCard({ node, onClose, onViewCase }: { node: MapNode; onClose: () => void; onViewCase: (id: string) => void }) {
  const color = node.resolved ? G.teal : node.hasAlert ? "#C0392B" : G.amber;
  return (
    <div data-testid={`node-card-${node.id}`} style={{
      position: "absolute", top: 52, left: 14, zIndex: 20, maxWidth: 240,
      background: "rgba(10,22,40,0.95)", backdropFilter: "blur(8px)",
      border: `1px solid ${color}30`, borderLeft: `3px solid ${color}`,
      borderRadius: 10, padding: "11px 13px", animation: "slideUp 0.18s ease",
      cursor: "pointer",
    }} onClick={() => onViewCase(node.id)}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Mono color={G.teal} size={9} spacing="0.07em">{node.id}</Mono>
          <span>{node.flag}</span>
          <Mono color="rgba(255,255,255,0.3)" size={8}>{node.city}</Mono>
        </div>
        <button data-testid="button-close-node-card" onClick={(e) => { e.stopPropagation(); onClose(); }} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer", fontSize: 15, lineHeight: 1 }}>x</button>
      </div>
      <div style={{ fontFamily: G.serif, fontSize: 15, fontStyle: "italic", color: "#fff", lineHeight: 1.4, marginBottom: 5 }}>{node.dx}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Mono color={color} size={8}>{node.resolved ? "\u2713 RESOLVED" : "OPEN"}{node.hasAlert && !node.resolved ? " -- ALERT ACTIVE" : ""}</Mono>
      </div>
      <button data-testid={`button-view-case-${node.id}`} onClick={(e) => { e.stopPropagation(); onViewCase(node.id); }} style={{
        width: "100%", marginTop: 8, background: G.teal, border: "none", color: "#fff",
        borderRadius: 6, padding: "7px 0", fontFamily: G.mono, fontSize: 8, fontWeight: 700,
        letterSpacing: "0.12em", cursor: "pointer",
      }}>VIEW CASE</button>
    </div>
  );
}

function SevBadge({ sev }: { sev: Severity }) {
  const c = SEV_COLOR[sev] || "#999";
  return (
    <span style={{ fontFamily: G.mono, fontSize: 8, color: c, background: `${c}18`, border: `1px solid ${c}30`, borderRadius: 4, padding: "2px 7px", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>
      {sev.toUpperCase()}
    </span>
  );
}

function DclsBadge({ dc }: { dc: DiseaseClass }) {
  const c = DCLS_COLOR[dc] || "#999";
  return (
    <span style={{ fontFamily: G.mono, fontSize: 8, color: c, background: `${c}18`, border: `1px solid ${c}30`, borderRadius: 4, padding: "2px 7px", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>
      {dc.toUpperCase()}
    </span>
  );
}

function OutbreakMap({ alerts, onSelect }: { alerts: OutbreakAlert[]; onSelect: (a: OutbreakAlert) => void }) {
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
    <div data-testid="outbreak-map" style={{ position: "absolute", inset: 0, background: G.navy, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, opacity: ready ? 1 : 0, transition: "opacity 0.8s" }}>
        <ComposableMap
          projection="geoMercator"
          projectionConfig={{ scale: 120, center: [20, 15] }}
          style={{ width: "100%", height: "100%" }}
        >
          <ZoomableGroup>
            <GeoBackground />
            {mappableAlerts.map((a, i) => {
              const c = SEV_COLOR[a.severity] || "#999";
              const r = a.severity === "critical" ? 7.5 : a.severity === "high" ? 6 : a.severity === "moderate" ? 5 : 4;
              return (
                <Marker key={a.id} coordinates={[a.lng, a.lat]}>
                  <g data-testid={`outbreak-dot-${a.id}`} onClick={() => onSelect(a)} style={{ cursor: "pointer" }}>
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

      <div style={{ position: "absolute", top: 12, left: 14, display: "flex", alignItems: "center", gap: 7, pointerEvents: "none" }}>
        <Mono color="rgba(255,255,255,0.4)" size={8} spacing="0.14em">SIGNAL MAP -- {mappableAlerts.length} MAPPABLE RECORDS</Mono>
      </div>
      {mappableAlerts.length === 0 && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 30, textAlign: "center", pointerEvents: "none" }}>
          <Mono color="rgba(255,255,255,0.55)" size={9} spacing="0.08em">
            NO REVIEWED COORDINATES · COUNTRY-LEVEL ARCHIVE PATTERNS ARE NOT PLOTTED AS PATIENT OR EVENT LOCATIONS
          </Mono>
        </div>
      )}

      <div style={{ position: "absolute", bottom: 12, left: 14, display: "flex", gap: 20, pointerEvents: "none" }}>
        {([[String(critCount), "CRITICAL", "#C0392B"], [String(novelCount), "NOVEL", G.gold]] as const).map(([v, l, c]) => (
          <div key={l}>
            <div style={{ fontFamily: G.serif, fontSize: 17, color: c, lineHeight: 1 }}>{v}</div>
            <Mono color="rgba(255,255,255,0.25)" size={7}>{l}</Mono>
          </div>
        ))}
      </div>

      <div style={{ position: "absolute", bottom: 12, right: 14, display: "flex", flexDirection: "column", gap: 5, pointerEvents: "none" }}>
        {(Object.entries(SEV_COLOR) as [string, string][]).map(([s, c]) => (
          <div key={s} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <div style={{ width: 5, height: 5, borderRadius: "50%", background: c }} />
            <Mono color="rgba(255,255,255,0.25)" size={6.5}>{s.toUpperCase()}</Mono>
          </div>
        ))}
      </div>
    </div>
  );
}

function OutbreakAlertDrawer({ alert, onClose }: { alert: OutbreakAlert; onClose: () => void }) {
  const sc = SEV_COLOR[alert.severity] || "#999";
  return (
    <div data-testid="outbreak-alert-drawer" style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", alignItems: "flex-end" }}>
      <div data-testid="outbreak-drawer-backdrop" onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(10,22,40,0.55)", backdropFilter: "blur(4px)" }} />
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
            <button data-testid="button-close-outbreak-drawer" onClick={onClose}
              style={{ background: "rgba(255,255,255,0.07)", border: "none", color: "rgba(255,255,255,0.5)",
                borderRadius: 6, padding: "5px 11px", cursor: "pointer", fontFamily: G.mono, fontSize: 8 }}>
              x CLOSE
            </button>
          </div>

          <Mono color={G.teal} size={9} spacing="0.07em">{alert.id} -- {alert.source} -- {alert.date ?? "event time unknown"}</Mono>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#fff", lineHeight: 1.35, marginBottom: 14, marginTop: 7 }}>{alert.title}</div>

          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 16 }}>
            <SevBadge sev={alert.severity} />
            <DclsBadge dc={alert.dclass} />
            {alert.novel && <span style={{ fontFamily: G.mono, fontSize: 8, color: G.gold, background: `${G.gold}18`, border: `1px solid ${G.gold}30`, borderRadius: 4, padding: "2px 7px", letterSpacing: "0.08em" }}>NOVEL PRESENTATION</span>}
            {alert.synthetic && <span style={{ fontFamily: G.mono, fontSize: 8, color: "#C0392B", background: "rgba(192,57,43,0.16)", border: "1px solid rgba(192,57,43,0.3)", borderRadius: 4, padding: "2px 7px" }}>SYNTHETIC DEMO DATA</span>}
            {alert.signalType === "archive_pattern" && <span style={{ fontFamily: G.mono, fontSize: 8, color: G.blue }}>ARCHIVE PATTERN · NOT AN OUTBREAK</span>}
          </div>

          <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: 10, padding: "13px 15px", marginBottom: 16 }}>
            <Mono color="rgba(255,255,255,0.3)" size={7} spacing="0.12em">SITUATION SUMMARY</Mono>
            <div style={{ fontSize: 14, color: "rgba(255,255,255,0.78)", lineHeight: 1.75, marginTop: 7, fontFamily: "Lato, sans-serif" }}>{alert.summary}</div>
          </div>

          <div style={{ display: "flex", gap: 0, marginBottom: 16, borderRadius: 10, overflow: "hidden" }}>
            {([
              [alert.observedCount != null ? "INDEXED RECORDS" : "CASE COUNT", alert.observedCount?.toLocaleString() ?? alert.cases?.toLocaleString() ?? "UNAVAILABLE", "#fff"],
              ["MORTALITY", alert.deaths != null ? alert.deaths : "UNKNOWN", (alert.deaths ?? 0) > 0 ? "#C0392B" : "#fff"],
              ["GEOGRAPHY", alert.geographicPrecision?.replace("_", " ") ?? alert.country, G.teal],
            ] as [string, string | number, string][]).map(([l, v, c]) => (
              <div key={l} data-testid={`outbreak-stat-${l.toLowerCase()}`} style={{ flex: 1, padding: "12px 14px", background: "rgba(255,255,255,0.04)", borderRight: "1px solid rgba(255,255,255,0.05)" }}>
                <div style={{ fontFamily: G.serif, fontSize: 20, color: c, lineHeight: 1 }}>{v}</div>
                <Mono color="rgba(255,255,255,0.25)" size={7} spacing="0.1em">{l}</Mono>
              </div>
            ))}
          </div>
          {alert.limitations && alert.limitations.length > 0 && (
            <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 10, padding: "12px 14px", marginBottom: 16 }}>
              <Mono color="rgba(255,255,255,0.35)" size={7} spacing="0.12em">KNOWN LIMITATIONS</Mono>
              {alert.limitations.map(limitation => (
                <div key={limitation} style={{ color: "rgba(255,255,255,0.55)", fontSize: 11, lineHeight: 1.55, marginTop: 6 }}>{limitation}</div>
              ))}
            </div>
          )}

          <div style={{ background: "rgba(10,124,110,0.12)", borderLeft: `2px solid ${G.teal}`, borderRadius: "0 10px 10px 0", padding: "13px 15px" }}>
            <Mono color={G.teal} size={7} spacing="0.12em">CORTEXA CROSS-REFERENCE</Mono>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.55)", lineHeight: 1.65, marginBottom: 12, marginTop: 8, fontFamily: "Lato, sans-serif" }}>
              Search the Cortexa case archive for matching presentations from {alert.country} and surrounding region.
            </div>
            <button data-testid="button-search-syndex-cases" style={{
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

function ClusterDrawer({ vector, onClose }: { vector: TrendingVector; onClose: () => void }) {
  const [, navigate] = useLocation();
  const { data: clusterCases = [], isLoading } = useQuery<Case[]>({
    queryKey: ["/api/vectors", vector.name, "cases"],
    queryFn: async () => {
      const res = await fetch(`/api/vectors/${encodeURIComponent(vector.name)}/cases?limit=20`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  return (
    <div data-testid="cluster-drawer" style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", alignItems: "flex-end" }}>
      <div data-testid="cluster-drawer-backdrop" onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(10,22,40,0.55)", backdropFilter: "blur(4px)" }} />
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
              <LiveDot color={G.teal} size={5} />
              <Mono color="rgba(255,255,255,0.4)" size={9} spacing="0.1em">CLINICAL CLUSTER</Mono>
            </div>
            <button data-testid="button-close-cluster-drawer" onClick={onClose}
              style={{ background: "rgba(255,255,255,0.07)", border: "none", color: "rgba(255,255,255,0.5)",
                borderRadius: 6, padding: "5px 11px", cursor: "pointer", fontFamily: G.mono, fontSize: 8 }}>
              x CLOSE
            </button>
          </div>

          <Mono color={G.teal} size={9} spacing="0.07em">{vector.code}</Mono>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#fff", lineHeight: 1.35, marginBottom: 6, marginTop: 5 }}>{vector.name}</div>
          <div style={{ fontFamily: G.sans, fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 18 }}>
            {vector.count} indexed cases {vector.delta}
          </div>

          <div style={{ display: "flex", gap: 0, marginBottom: 18, borderRadius: 10, overflow: "hidden" }}>
            {([
              ["INDEXED", vector.count, "#fff"],
              ["TREND", vector.delta, vector.up ? G.teal : "#C0392B"],
              ["MATCHING", isLoading ? "--" : String(clusterCases.length), G.teal],
            ] as [string, string, string][]).map(([l, v, c]) => (
              <div key={l} style={{ flex: 1, padding: "12px 14px", background: "rgba(255,255,255,0.04)", borderRight: "1px solid rgba(255,255,255,0.05)" }}>
                <div style={{ fontFamily: G.serif, fontSize: 20, color: c, lineHeight: 1 }}>{v}</div>
                <Mono color="rgba(255,255,255,0.25)" size={7} spacing="0.1em">{l}</Mono>
              </div>
            ))}
          </div>

          {isLoading ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "20px 0" }}>
              <div style={{ width: 14, height: 14, border: "2px solid rgba(255,255,255,0.1)", borderTop: `2px solid ${G.teal}`, borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <Mono color="rgba(255,255,255,0.4)" size={9}>Loading cases...</Mono>
            </div>
          ) : clusterCases.length === 0 ? (
            <div style={{ padding: "20px 0", textAlign: "center" }}>
              <Mono color="rgba(255,255,255,0.3)" size={9}>No matching cases found</Mono>
            </div>
          ) : (
            <div>
              <Mono color="rgba(255,255,255,0.25)" size={7} spacing="0.12em">MATCHING CASES</Mono>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
                {clusterCases.map(c => (
                  <button key={c.id} data-testid={`cluster-case-${c.id}`}
                    onClick={() => { onClose(); navigate(`/case/${c.id}`); }}
                    style={{
                      display: "flex", alignItems: "center", gap: 12,
                      background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)",
                      borderRadius: 10, padding: "11px 14px", cursor: "pointer",
                      textAlign: "left", width: "100%",
                      transition: "background 0.15s",
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.08)")}
                    onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}
                  >
                    <div style={{
                      width: 32, height: 32, borderRadius: "50%",
                      background: c.resolved ? `${G.teal}22` : `${G.gold}22`,
                      border: `1px solid ${c.resolved ? G.teal : G.gold}40`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontFamily: G.mono, fontSize: 8, color: c.resolved ? G.teal : G.gold,
                      flexShrink: 0,
                    }}>
                      {c.resolved ? "\u2713" : "?"}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                        <Mono color={G.teal} size={8}>{c.id}</Mono>
                        <span style={{ fontSize: 11, color: "rgba(255,255,255,0.35)" }}>{c.flag}</span>
                      </div>
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", lineHeight: 1.4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {c.dx || c.symptoms}
                      </div>
                      <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                        <Mono color="rgba(255,255,255,0.25)" size={7}>{c.loc}</Mono>
                        <Mono color={c.resolved ? G.teal : G.gold} size={7}>{c.resolved ? "RESOLVED" : "OPEN"}</Mono>
                      </div>
                    </div>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop: 18, background: "rgba(10,124,110,0.12)", borderLeft: `2px solid ${G.teal}`, borderRadius: "0 10px 10px 0", padding: "13px 15px" }}>
            <Mono color={G.teal} size={7} spacing="0.12em">EXPLORE FURTHER</Mono>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.55)", lineHeight: 1.65, marginBottom: 12, marginTop: 8, fontFamily: "Lato, sans-serif" }}>
              Browse the full archive for all {vector.name.toLowerCase()} cases or generate a differential diagnosis.
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button data-testid="button-cluster-archive" onClick={() => { onClose(); navigate("/archive"); }}
                style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", borderRadius: 8, padding: "10px 16px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", cursor: "pointer" }}>
                VIEW ARCHIVE
              </button>
              <button data-testid="button-cluster-ddx" onClick={() => { onClose(); navigate("/ddx"); }}
                style={{ background: G.teal, border: "none", color: "#fff", borderRadius: 8, padding: "10px 16px", fontFamily: G.mono, fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", cursor: "pointer" }}>
                GENERATE DDx
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CasesList({ onSelectCase, tickerCases, alerts }: { onSelectCase: (id: string) => void; tickerCases: TickerCase[]; alerts: Alert[] }) {
  const [, navigate] = useLocation();
    const matchAlertMap = new Map(alerts.filter(a => a.type === "match" && a.conf).map(a => [a.caseId, a]));
  return (
    <div style={{ height: "100%", overflowY: "auto", background: G.bg }}>
      <div data-testid="live-ticker" style={{
        background: G.panel, height: 30, overflow: "hidden", display: "flex", alignItems: "center",
        borderLeft: `2px solid ${G.teal}`, borderBottom: "1px solid rgba(255,255,255,0.04)", flexShrink: 0,
      }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", padding: "0 12px", flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.07)" }}>NETWORK</div>
        <div style={{ overflow: "hidden", flex: 1 }}>
          <div style={{ display: "flex", animation: "ticker 65s linear infinite", width: "max-content" }}>
            {[...buildTickerData(tickerCases, alerts), ...buildTickerData(tickerCases, alerts)].map((t, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 7, padding: "0 20px", borderRight: "1px solid rgba(255,255,255,0.04)", whiteSpace: "nowrap" }}>
                <span style={{ fontSize: 11 }}>{t.flag}</span>
                <Mono color={t.urgent ? "#C0392B" : "rgba(255,255,255,0.5)"} size={8.5}>{t.city}</Mono>
                <Mono color="rgba(255,255,255,0.15)" size={8}>--</Mono>
                <Mono color={t.urgent ? "rgba(192,57,43,0.7)" : "rgba(255,255,255,0.28)"} size={8.5}>{t.msg}</Mono>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={{
        padding: "12px 14px 10px", borderBottom: `1px solid ${G.border}`, background: G.warm,
        position: "sticky", top: 0, zIndex: 5, display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <LiveDot color="#C0392B" size={5} />
          <Mono color={G.text} size={8} spacing="0.12em">NEEDS ATTENTION</Mono>
        </div>
        <Mono color={G.muted} size={8}>{tickerCases.length} open</Mono>
      </div>

      {tickerCases.map((c, i) => {
          const alert = matchAlertMap.get(c.id);
          const matchPct = alert ? `${alert.conf}/100 ${alert.similarityScore != null ? "SIMILARITY" : "MATCH SCORE"}` : null;
          const cityName = (c.loc || c.country).split(",")[0];
          return (
            <div key={c.id} data-testid={`active-case-${c.id}`} onClick={() => onSelectCase(c.id)}
              style={{
                padding: "12px 14px", borderBottom: `1px solid ${G.border}`, cursor: "pointer",
                background: "white", transition: "background 0.15s",
                animation: `fadeUp 0.35s ${i * 0.06}s ease both`,
              }}
              onMouseEnter={e => (e.currentTarget.style.background = "#F8F5F0")}
              onMouseLeave={e => (e.currentTarget.style.background = "white")}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {alert && <LiveDot color="#C0392B" size={4} />}
                  <Mono color={G.teal} size={10} spacing="0.07em">{c.id}</Mono>
                  <span style={{ fontSize: 13 }}>{FLAG_MAP[c.flag] || c.flag}</span>
                  <Mono color="#5A544C" size={8}>{cityName}</Mono>
                </div>
              </div>
              <div style={{ fontSize: 13, color: G.text, lineHeight: 1.55, marginBottom: matchPct ? 6 : 0 }}>{c.symptoms}</div>
              {matchPct && (
                <span style={{
                  fontFamily: G.mono, fontSize: 8, color: G.teal,
                  background: "rgba(10,124,110,0.11)", border: "1px solid rgba(10,124,110,0.18)",
                  borderRadius: 4, padding: "2px 8px", display: "inline-block",
                }}>
                  {matchPct}
                </span>
              )}
            </div>
          );
        })}

      <div style={{ padding: 14 }}>
        <button data-testid="button-submit-case-hero" onClick={() => navigate("/ddx")} style={{
          width: "100%", background: G.teal, border: "none", color: "#fff", borderRadius: 11,
          padding: "13px 0", fontFamily: G.mono, fontSize: 10, fontWeight: 700,
          letterSpacing: "0.12em", cursor: "pointer",
        }}>
          + SUBMIT NEW CASE
        </button>
      </div>
    </div>
  );
}

function OutbreakCasesList({ onSelect, alerts }: { onSelect: (a: OutbreakAlert) => void; alerts: OutbreakAlert[] }) {
  const [, navigate] = useLocation();
  const [regionFilter, setRegionFilter] = useState("All");
  const [sevFilter, setSevFilter] = useState("All");

  const filtered = alerts.filter(a => {
    if (regionFilter !== "All" && REGION_NORM[a.region] !== regionFilter) return false;
    if (sevFilter !== "All" && a.severity.toLowerCase() !== sevFilter.toLowerCase()) return false;
    return true;
  });
  const signalTicker = alerts.slice(0, 10).map(alert => ({
    flag: "\u{1F310}",
    text: alert.observedCount != null
      ? `${alert.country} -- ${alert.disease} -- ${alert.observedCount.toLocaleString()} indexed records`
      : `${alert.country} -- ${alert.disease} -- ${alert.cases?.toLocaleString() ?? "case count unavailable"}${alert.synthetic ? " synthetic cases" : ""}`,
    urgent: alert.severity === "critical",
  }));
  const tickerItems = signalTicker.length > 0
    ? signalTicker
    : [{ flag: "\u{1F310}", text: "No verified signal records available", urgent: false }];

  return (
    <div style={{ height: "100%", overflowY: "auto", background: G.bg }}>
      <div data-testid="outbreak-ticker" style={{
        background: "#0D1E35", height: 30, overflow: "hidden", display: "flex", alignItems: "center",
        borderLeft: "2px solid #C0392B", borderBottom: "1px solid rgba(255,255,255,0.04)", flexShrink: 0,
      }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", padding: "0 12px", flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.07)" }}>SIGNALS</div>
        <div style={{ overflow: "hidden", flex: 1 }}>
          <div style={{ display: "flex", animation: "ticker 42s linear infinite", width: "max-content" }}>
            {[...tickerItems, ...tickerItems].map((t, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 7, padding: "0 20px", borderRight: "1px solid rgba(255,255,255,0.04)", whiteSpace: "nowrap" }}>
                <span style={{ fontSize: 11 }}>{t.flag}</span>
                <Mono color={t.urgent ? "#C0392B" : "rgba(255,255,255,0.42)"} size={8.5}>{t.text}</Mono>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{
        padding: "10px 14px 8px", borderBottom: `1px solid ${G.border}`, background: G.warm,
        position: "sticky", top: 0, zIndex: 5,
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Mono color={G.text} size={8} spacing="0.12em">DISEASE & SIGNAL RECORDS</Mono>
          </div>
          <Mono color={G.muted} size={8}>{filtered.length} available</Mono>
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {REGIONS.map(r => (
            <button key={r} data-testid={`hero-region-${r.toLowerCase()}`} onClick={() => setRegionFilter(r)}
              style={{
                fontFamily: G.mono, fontSize: 7, letterSpacing: "0.06em",
                background: regionFilter === r ? G.navy : "transparent",
                color: regionFilter === r ? "#fff" : "#5A544C",
                border: regionFilter === r ? `1px solid ${G.navy}` : `1px solid ${G.border}`,
                borderRadius: 4, padding: "3px 7px", cursor: "pointer",
              }}>
              {r}
            </button>
          ))}
        </div>
      </div>

      {filtered.map((a, i) => {
        const sc = SEV_COLOR[a.severity] || "#999";
        return (
          <div key={a.id} data-testid={`outbreak-case-${a.id}`} onClick={() => onSelect(a)}
            style={{
              padding: "12px 14px", borderBottom: `1px solid ${G.border}`, cursor: "pointer",
              background: "white", transition: "background 0.15s", borderLeft: `3px solid ${sc}`,
              animation: `fadeUp 0.35s ${i * 0.06}s ease both`,
            }}
            onMouseEnter={e => (e.currentTarget.style.background = "#F8F5F0")}
            onMouseLeave={e => (e.currentTarget.style.background = "white")}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {a.severity === "critical" && <LiveDot color={sc} size={4} />}
                <Mono color={G.teal} size={10} spacing="0.07em">{a.id}</Mono>
                <Mono color={G.muted} size={8}>{a.source}</Mono>
              </div>
              <SevBadge sev={a.severity} />
            </div>
            <div style={{ fontSize: 13, color: G.text, lineHeight: 1.55, marginBottom: 4 }}>{a.title}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Mono color="#5A544C" size={8}>{a.country}</Mono>
              {a.observedCount != null
                ? <Mono color={G.muted} size={8}>{a.observedCount.toLocaleString()} indexed records</Mono>
                : a.cases != null
                  ? <Mono color={G.muted} size={8}>{a.cases.toLocaleString()} {a.synthetic ? "synthetic cases" : "verified cases"}</Mono>
                  : <Mono color={G.muted} size={8}>case count unavailable</Mono>}
              {a.synthetic && <span style={{ fontFamily: G.mono, fontSize: 7, color: "#C0392B" }}>SYNTHETIC DEMO</span>}
              {a.novel && <span style={{ fontFamily: G.mono, fontSize: 7, color: G.gold, background: `${G.gold}18`, border: `1px solid ${G.gold}30`, borderRadius: 3, padding: "1px 5px" }}>NOVEL</span>}
            </div>
          </div>
        );
      })}

      <div style={{ padding: 14 }}>
        <button data-testid="button-view-outbreaks-page" onClick={() => navigate("/outbreaks")} style={{
          width: "100%", background: G.navy, border: `1px solid ${G.teal}40`, color: G.teal, borderRadius: 11,
          padding: "13px 0", fontFamily: G.mono, fontSize: 10, fontWeight: 700,
          letterSpacing: "0.12em", cursor: "pointer",
        }}>
          VIEW FULL SIGNAL INTELLIGENCE
        </button>
      </div>
    </div>
  );
}

function Spotlight({ c, onClose }: { c: Case; onClose: () => void }) {
    const [, navigate] = useLocation();
    const cityName = (c.loc || c.country).split(",")[0];
    const diffItems = (c.differential || []).map((d, di) => ({
      p: d.status === "final" ? "98%" : `${Math.max(50, 95 - di * 18)}%`,
      d: d.name,
      top: d.status === "final",
    }));
    return (
      <div style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "flex-end" }}>
        <div data-testid="spotlight-backdrop" onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(10,22,40,0.5)", backdropFilter: "blur(3px)" }} />
        <div data-testid="spotlight-drawer" style={{
          position: "relative", width: "100%", maxWidth: 600, margin: "0 auto",
          background: G.navy, borderRadius: "18px 18px 0 0",
          maxHeight: "85vh", overflowY: "auto", animation: "slideUp 0.25s ease",
        }}>
          <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 0" }}>
            <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.15)" }} />
          </div>

          <div style={{ padding: "12px 18px 32px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <LiveDot color="#C0392B" size={5} />
                <Mono color="rgba(255,255,255,0.4)" size={8} spacing="0.12em">CASE NEEDS ATTENTION</Mono>
              </div>
              {!c.resolved && (
                <span style={{ fontFamily: G.mono, fontSize: 8, color: "#C0392B", background: "rgba(192,57,43,0.12)", border: "1px solid rgba(192,57,43,0.25)", borderRadius: 4, padding: "3px 9px", fontWeight: 700 }}>OPEN</span>
              )}
            </div>

            <Mono color={G.teal} size={10} spacing="0.07em">{c.id} -- {FLAG_MAP[c.flag] || c.flag} {cityName}</Mono>
            <div style={{ fontFamily: G.serif, fontSize: 24, fontStyle: "italic", color: "#fff", lineHeight: 1.3, margin: "8px 0 16px" }}>
              {c.symptoms}
            </div>

            {diffItems.length > 0 && (
              <div style={{ background: "rgba(10,124,110,0.09)", borderLeft: `2px solid ${G.teal}`, borderRadius: "0 10px 10px 0", padding: "12px 14px", marginBottom: 14 }}>
                <Mono color={G.teal} size={7} spacing="0.14em">AI DIFFERENTIAL</Mono>
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 7 }}>
                  {diffItems.map(x => (
                    <div key={x.d} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <Mono color={x.top ? G.teal : "rgba(255,255,255,0.25)"} size={10} spacing="0.05em">{x.p}</Mono>
                      <span style={{ fontSize: 13, color: x.top ? "#fff" : "rgba(255,255,255,0.4)", lineHeight: 1.4 }}>{x.d}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {c.keyMarker && <Mono color="rgba(255,255,255,0.28)" size={9} spacing="0.04em">{c.keyMarker}</Mono>}

            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button data-testid="button-open-consult" onClick={() => navigate(`/consult/${c.id}`)} style={{
                flex: 1, background: G.teal, border: "none", color: "#fff", borderRadius: 10, padding: "13px 0",
                fontFamily: G.mono, fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", cursor: "pointer",
              }}>OPEN CONSULT</button>
              <button data-testid="button-contribute" onClick={() => navigate(`/case/${c.id}`)} style={{
                flex: 1, background: "transparent", border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.5)",
                borderRadius: 10, padding: "13px 0", fontFamily: G.mono, fontSize: 10, letterSpacing: "0.08em", cursor: "pointer",
              }}>CONTRIBUTE</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

export default function Dashboard() {
  const [selected, setSelected] = useState<MapNode | null>(null);
  const [selectedOutbreak, setSelectedOutbreak] = useState<OutbreakAlert | null>(null);
  const [selectedCluster, setSelectedCluster] = useState<TrendingVector | null>(null);
  const [heroSlide, setHeroSlide] = useState<0 | 1>(0);
  const [spotlight, setSpotlight] = useState<string | null>(null);
  const [utc, setUtc] = useState("");
  const [, navigate] = useLocation();
  const { status: sseStatus, lastEvent } = useSSE();
  const [eventFlash, setEventFlash] = useState(false);

  useEffect(() => {
    if (lastEvent) {
      setEventFlash(true);
      const t = setTimeout(() => setEventFlash(false), 1200);
      return () => clearTimeout(t);
    }
  }, [lastEvent]);

  const { data: mapMarkers = [] } = useQuery<MapMarker[]>({ queryKey: ["/api/cases/map"] });
  const { data: tickerCases = [] } = useQuery<TickerCase[]>({ queryKey: ["/api/cases/ticker"] });
  const { data: recentCases = [] } = useQuery<any[]>({ queryKey: ["/api/cases/recent"] });
  const { data: alerts = [] } = useQuery<Alert[]>({ queryKey: ["/api/alerts"] });
  const { data: vectors = [] } = useQuery<TrendingVector[]>({ queryKey: ["/api/vectors"] });
  const { data: specialists = [] } = useQuery<Clinician[]>({ queryKey: ["/api/specialists"] });
  const { data: aggStats } = useQuery<AggStats>({ queryKey: ["/api/stats/aggregate"], refetchInterval: 30000 });
  const { data: runtimeInfo } = useQuery<RuntimeInfo>({ queryKey: ["/api/runtime-info"] });
  const { data: serverSignals = [] } = useQuery<OutbreakAlert[]>({
    queryKey: ["/api/signals"],
    refetchInterval: 60000,
  });
  const [showAbout, setShowAbout] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [showInstall, setShowInstall] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("syndex-pwa-dismissed")) return;
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
      setShowInstall(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setShowInstall(false);
    setInstallPrompt(null);
  };

  const dismissInstall = () => {
    setShowInstall(false);
    localStorage.setItem("syndex-pwa-dismissed", "1");
  };

  const markerMap = useMemo(() => new Map(mapMarkers.map(m => [m.id, m])), [mapMarkers]);
  const alertedCaseIds = useMemo(() => new Set(alerts.map(a => a.caseId)), [alerts]);
  const displaySignals = useMemo(
    () => serverSignals.length > 0
      ? serverSignals
      : runtimeInfo?.demoDataEnabled
        ? OUTBREAK_ALERTS
        : [],
    [runtimeInfo?.demoDataEnabled, serverSignals],
  );

  const mapNodes = useMemo<MapNode[]>(() => {
    return mapMarkers
      .map(m => {
        const coords = resolveCoords(m.loc, m.country);
        if (!coords) return null;
        return {
          id: m.id,
          city: coords.city,
          flag: FLAG_MAP[m.flag] || FLAG_MAP.XX,
          lat: coords.lat,
          lng: coords.lng,
          hasAlert: alertedCaseIds.has(m.id),
          resolved: m.resolved,
          dx: m.dx || m.symptoms?.split(",")[0] || "Under investigation",
        };
      })
      .filter((n): n is MapNode => n !== null);
  }, [mapMarkers, alertedCaseIds]);

  const mapArcs = useMemo<MapArc[]>(() => {
    const result: MapArc[] = [];
    alerts.forEach((a, i) => {
      const sourceMarker = markerMap.get(a.caseId);
      if (!sourceMarker) return;
      const sourceCoords = resolveCoords(sourceMarker.loc, sourceMarker.country);
      if (!sourceCoords) return;

      let targetCoords: { lat: number; lng: number } | null = null;
      if (a.matchedCaseId) {
        const matchedMarker = markerMap.get(a.matchedCaseId);
        if (matchedMarker) targetCoords = resolveCoords(matchedMarker.loc, matchedMarker.country);
      }
      if (!targetCoords) {
        targetCoords = COORD_LOOKUP[a.loc] || null;
      }
      if (!targetCoords) return;
      if (sourceCoords.lat === targetCoords.lat && sourceCoords.lng === targetCoords.lng) return;

      const conf = a.conf ?? 0;
      const color = a.type === "cold_sweep" ? G.cyan : conf >= 90 ? G.teal : G.amber;
      const strokeWidth = conf >= 90 ? 2.0 : conf >= 80 ? 1.6 : 1.2;
      const opacity = conf >= 90 ? 0.9 : conf >= 80 ? 0.7 : 0.4;
      result.push({
        a: { lat: sourceCoords.lat, lng: sourceCoords.lng },
        b: { lat: targetCoords.lat, lng: targetCoords.lng },
        color,
        delay: 0.2 + i * 0.3,
        strokeWidth,
        opacity,
      });
    });
    return result.sort((a, b) => b.opacity - a.opacity).slice(0, 20);
  }, [markerMap, alerts]);

  const urgentCount = mapNodes.filter(n => n.hasAlert && !n.resolved).length;

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setUtc(`${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="syndex-shell">
      <nav data-testid="top-nav" style={{
        background: G.navy, height: 50, padding: "0 16px", display: "flex", alignItems: "center",
        justifyContent: "space-between", borderBottom: "1px solid rgba(255,255,255,0.05)",
        flexShrink: 0, position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <svg viewBox="0 0 20 20" width="17" height="17">
            <circle cx="10" cy="4.5" r="2.3" fill={G.teal} />
            <circle cx="3.5" cy="15.5" r="2" fill={G.blue} />
            <circle cx="16.5" cy="15.5" r="2" fill={G.cyan} />
            <circle cx="10" cy="11" r="1.6" fill={G.teal} opacity="0.4" />
            <line x1="10" y1="6.8" x2="10" y2="9.4" stroke={G.teal} strokeWidth="1.1" />
            <line x1="8.7" y1="10.2" x2="5.2" y2="14" stroke={G.blue} strokeWidth="1.1" />
            <line x1="11.3" y1="10.2" x2="14.8" y2="14" stroke={G.cyan} strokeWidth="1.1" />
          </svg>
          <span data-testid="text-syndex-logo" style={{ fontFamily: G.mono, fontSize: 13, fontWeight: 700, color: "#fff", letterSpacing: "0.12em" }}>CORTEXA</span>
          <div data-testid="indicator-sse-status" style={{
            display: "flex", alignItems: "center", gap: 5,
            background: sseStatus === "connected"
              ? eventFlash ? "rgba(10,124,110,0.25)" : "rgba(10,124,110,0.10)"
              : "rgba(217,119,6,0.12)",
            border: `1px solid ${sseStatus === "connected" ? G.teal : G.amber}30`,
            borderRadius: 6, padding: "3px 8px",
            transition: "background 0.4s ease",
          }}>
            <div style={{
              width: 6, height: 6, borderRadius: "50%",
              background: sseStatus === "connected" ? G.teal : G.amber,
              boxShadow: sseStatus === "connected"
                ? `0 0 ${eventFlash ? "8px" : "4px"} ${G.teal}`
                : `0 0 4px ${G.amber}`,
              animation: sseStatus === "connected" ? "pulse 2s infinite" : "none",
              transition: "box-shadow 0.3s ease",
            }} />
            <span style={{
              fontFamily: G.mono, fontSize: 7, fontWeight: 700,
              letterSpacing: "0.1em",
              color: sseStatus === "connected" ? G.teal : G.amber,
            }}>
              {sseStatus === "connected" ? "LIVE" : "RECONNECTING"}
            </span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span data-testid="text-utc-clock" style={{ fontFamily: G.mono, fontSize: 8, color: "rgba(255,255,255,0.2)" }}>{utc}</span>
          {urgentCount > 0 && (
            <div data-testid="badge-urgent" style={{
              display: "flex", alignItems: "center", gap: 5,
              background: "rgba(192,57,43,0.14)", border: "1px solid rgba(192,57,43,0.28)",
              borderRadius: 6, padding: "4px 9px",
            }}>
              <LiveDot color="#C0392B" size={5} />
              <Mono color="#C0392B" size={8} spacing="0.08em">{urgentCount} URGENT</Mono>
            </div>
          )}
          <button data-testid="button-profile-nav" onClick={() => navigate("/profile")} style={{
            width: 30, height: 30, borderRadius: "50%", background: "rgba(255,255,255,0.06)",
            border: `1px solid ${G.teal}40`, display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: G.mono, fontSize: 9, fontWeight: 700, color: G.teal, cursor: "pointer",
          }}>SC</button>
        </div>
      </nav>

      {showInstall && (
        <div data-testid="pwa-install-banner" style={{
          background: `linear-gradient(135deg, ${G.navy} 0%, #0F2038 100%)`,
          padding: "10px 16px", display: "flex", alignItems: "center", justifyContent: "space-between",
          borderBottom: `1px solid ${G.teal}30`,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <svg viewBox="0 0 20 20" width="16" height="16"><path d="M10 2v10m0 0l-3-3m3 3l3-3M4 14v2a1 1 0 001 1h10a1 1 0 001-1v-2" stroke={G.teal} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span style={{ fontFamily: G.mono, fontSize: 9, color: "rgba(255,255,255,0.75)", letterSpacing: "0.06em" }}>INSTALL CORTEXA FOR OFFLINE ACCESS</span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button data-testid="button-install-app" onClick={handleInstall} style={{
              background: G.teal, border: "none", borderRadius: 5, padding: "5px 12px",
              fontFamily: G.mono, fontSize: 8, fontWeight: 700, color: "white", letterSpacing: "0.08em", cursor: "pointer",
            }}>INSTALL</button>
            <button data-testid="button-dismiss-install" onClick={dismissInstall} style={{
              background: "transparent", border: `1px solid rgba(255,255,255,0.12)`, borderRadius: 5, padding: "5px 8px",
              fontFamily: G.mono, fontSize: 8, color: "rgba(255,255,255,0.4)", cursor: "pointer",
            }}>DISMISS</button>
          </div>
        </div>
      )}

      <div className="syndex-hero">
        <div className="syndex-hero-map" style={{ position: "relative" }}>
          <div style={{
            position: "absolute", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 15,
            display: "flex", gap: 0, background: "rgba(10,22,40,0.85)", backdropFilter: "blur(6px)",
            borderRadius: 8, border: "1px solid rgba(255,255,255,0.08)", overflow: "hidden",
          }}>
            {([["NETWORK", 0], ["SIGNALS", 1]] as const).map(([label, idx]) => (
              <button key={label} data-testid={`hero-tab-${label.toLowerCase()}`}
                onClick={() => { setHeroSlide(idx as 0 | 1); if (idx === 0) setSelectedOutbreak(null); else setSelected(null); }}
                style={{
                  background: heroSlide === idx ? "rgba(10,124,110,0.18)" : "transparent",
                  border: "none", borderBottom: heroSlide === idx ? `2px solid ${G.teal}` : "2px solid transparent",
                  fontFamily: G.mono, fontSize: 8, fontWeight: 700, letterSpacing: "0.1em",
                  color: heroSlide === idx ? G.teal : "rgba(255,255,255,0.35)",
                  padding: "7px 14px", cursor: "pointer", transition: "all 0.2s ease",
                }}>
                {label}
                {idx === 1 && (
                  <span style={{
                    marginLeft: 6, background: heroSlide === 1 ? G.teal : "rgba(255,255,255,0.1)",
                    color: heroSlide === 1 ? "#fff" : "rgba(255,255,255,0.3)",
                    borderRadius: 3, padding: "1px 5px", fontSize: 7,
                  }}>{displaySignals.length}</span>
                )}
              </button>
            ))}
          </div>

          {heroSlide === 0 ? (
            <div style={{ position: "absolute", inset: 0, animation: "fadeUp 0.25s ease" }}>
              <WorldMap onSelect={setSelected} onDoubleClick={(node) => {
                navigate(`/case/${node.id}`);
              }} selected={selected?.id ?? null} nodes={mapNodes} arcs={mapArcs} />
              {selected && <NodeCard node={selected} onClose={() => setSelected(null)} onViewCase={(id) => {
                navigate(`/case/${id}`);
              }} />}
            </div>
          ) : (
            <div style={{ position: "absolute", inset: 0, animation: "fadeUp 0.25s ease" }}>
              <OutbreakMap alerts={displaySignals} onSelect={setSelectedOutbreak} />
              <button data-testid="button-view-all-outbreaks" onClick={() => navigate("/outbreaks")} style={{
                position: "absolute", top: 10, right: 14, zIndex: 16,
                background: "rgba(10,124,110,0.18)", border: `1px solid ${G.teal}40`,
                borderRadius: 6, padding: "5px 11px", cursor: "pointer",
                fontFamily: G.mono, fontSize: 8, fontWeight: 700, letterSpacing: "0.1em", color: G.teal,
              }}>VIEW ALL</button>
            </div>
          )}
        </div>
        <div className="syndex-hero-cases">
          {heroSlide === 0 ? (
            <CasesList onSelectCase={(id) => navigate(`/case/${id}`)} tickerCases={tickerCases} alerts={alerts} />
          ) : (
            <OutbreakCasesList onSelect={setSelectedOutbreak} alerts={displaySignals} />
          )}
        </div>
      </div>

      {selectedOutbreak && <OutbreakAlertDrawer alert={selectedOutbreak} onClose={() => setSelectedOutbreak(null)} />}
      {selectedCluster && <ClusterDrawer vector={selectedCluster} onClose={() => setSelectedCluster(null)} />}

      <div className="syndex-below">
          {heroSlide === 0 ? (
            <>
              <div style={{ background: G.navy, padding: "20px 16px", borderTop: "1px solid rgba(255,255,255,0.04)" }}>
                <Mono color="rgba(255,255,255,0.2)" size={7} spacing="0.16em">PLATFORM IMPACT</Mono>
                <div style={{ display: "flex", gap: 0, marginTop: 16 }}>
                  {[
                    { val: aggStats?.avgDxTime || "--", unit: "DAYS", label: "AVG. DX TIME", delta: `${aggStats?.dxMeasured || 0} measured` },
                    { val: String(aggStats?.matchCount || 0), unit: "", label: "CASES MATCHED", delta: `${aggStats?.totalCases || 0} total cases` },
                    { val: `${aggStats?.resolutionRate || 0}%`, unit: "", label: "RESOLUTION RATE", delta: `${aggStats?.resolved || 0} resolved` },
                  ].map((s, i) => (
                    <div key={s.label} data-testid={`stat-impact-${i}`} style={{ flex: 1, padding: "0 0 0 16px", borderLeft: i > 0 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
                        <span style={{ fontFamily: G.serif, fontSize: 34, color: "#fff", lineHeight: 1 }}>{s.val}</span>
                        {s.unit && <Mono color="rgba(255,255,255,0.25)" size={9}>{s.unit}</Mono>}
                      </div>
                      <Mono color="rgba(255,255,255,0.25)" size={7} spacing="0.1em">{s.label}</Mono>
                      <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, marginTop: 4, animation: "breathe 3s infinite" }}>↑ {s.delta}</div>
                    </div>
                  ))}
                </div>
              </div>

              {aggStats && (
                <div style={{ padding: "0 16px 16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <Mono color={G.muted} size={8} spacing="0.14em">PLATFORM INTELLIGENCE</Mono>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button data-testid="button-open-ddx" onClick={() => navigate("/ddx")} style={{
                        background: `${G.navy}14`, border: `1px solid ${G.navy}20`, borderRadius: 6,
                        padding: "3px 10px", cursor: "pointer", fontFamily: G.mono, fontSize: 7, fontWeight: 700,
                        letterSpacing: "0.1em", color: G.navy,
                      }}>DDx</button>
                      <button data-testid="button-about-syndex" onClick={() => setShowAbout(true)} style={{
                        background: "rgba(10,124,110,0.12)", border: `1px solid ${G.teal}30`, borderRadius: 6,
                        padding: "3px 10px", cursor: "pointer", fontFamily: G.mono, fontSize: 7, fontWeight: 700,
                        letterSpacing: "0.1em", color: G.teal,
                      }}>ABOUT</button>
                    </div>
                  </div>
                  <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 0 }}>
                      {[
                        { val: aggStats.totalCases.toLocaleString(), label: "CASES INDEXED", color: G.teal },
                        { val: String(aggStats.countries), label: "COUNTRIES", color: G.blue },
                        { val: String(aggStats.specialties), label: "SPECIALTIES", color: G.gold },
                        { val: String(aggStats.journals), label: "JOURNALS", color: G.cyan },
                        { val: String(aggStats.resolved), label: "RESOLVED", color: G.teal },
                        { val: String(aggStats.open), label: "OPEN CASES", color: "#C0392B" },
                      ].map((s, i) => (
                        <div key={s.label} data-testid={`stat-intel-${i}`} style={{
                          padding: "14px 12px", textAlign: "center",
                          borderRight: (i % 3 < 2) ? `1px solid ${G.border}` : "none",
                          borderBottom: i < 3 ? `1px solid ${G.border}` : "none",
                        }}>
                          <div style={{ fontFamily: G.serif, fontSize: 28, color: s.color, lineHeight: 1 }}>{s.val}</div>
                          <Mono color={G.muted} size={7} spacing="0.1em">{s.label}</Mono>
                        </div>
                      ))}
                    </div>
                  </div>

                  {aggStats.topDiagnoses && aggStats.topDiagnoses.length > 0 && (
                    <div style={{ marginTop: 10, background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                      <div style={{ padding: "10px 14px 8px", borderBottom: `1px solid ${G.border}` }}>
                        <Mono color={G.muted} size={7} spacing="0.14em">TOP DIAGNOSES IN CORPUS</Mono>
                      </div>
                      {aggStats.topDiagnoses.slice(0, 5).map((d, i) => {
                        const maxCount = aggStats.topDiagnoses![0].count;
                        const pct = Math.round((d.count / maxCount) * 100);
                        return (
                          <div key={d.dx} data-testid={`top-dx-${i}`} style={{ padding: "8px 14px", borderBottom: i < 4 ? `1px solid ${G.border}` : "none" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                              <span style={{ fontFamily: G.sans, fontSize: 11, color: G.text, fontWeight: 500, flex: 1, marginRight: 8, lineHeight: 1.3 }}>{d.dx}</span>
                              <Mono color={G.teal} size={8}>{d.count}</Mono>
                            </div>
                            <div style={{ height: 2, background: G.border, borderRadius: 1 }}>
                              <div style={{ height: 2, width: `${pct}%`, background: G.teal, borderRadius: 1 }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {aggStats.topCountries && aggStats.topCountries.length > 0 && (
                    <div style={{ marginTop: 10, background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                      <div style={{ padding: "10px 14px 8px", borderBottom: `1px solid ${G.border}` }}>
                        <Mono color={G.muted} size={7} spacing="0.14em">CASES BY COUNTRY</Mono>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0 }}>
                        {aggStats.topCountries.slice(0, 6).map((c, i) => (
                          <div key={c.country} data-testid={`top-country-${i}`} style={{
                            padding: "8px 12px",
                            borderRight: i % 2 === 0 ? `1px solid ${G.border}` : "none",
                            borderBottom: i < 4 ? `1px solid ${G.border}` : "none",
                            display: "flex", alignItems: "center", gap: 7,
                          }}>
                            <span style={{ fontSize: 14 }}>{(() => { try { return c.flag.toUpperCase().replace(/./g, ch => String.fromCodePoint(0x1F1E0 - 65 + ch.codePointAt(0)!)); } catch { return c.flag; } })()}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontFamily: G.sans, fontSize: 10, color: G.text, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.country}</div>
                              <Mono color={G.teal} size={7}>{c.count} cases</Mono>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="syndex-grid-2">
                <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                  <div style={{ padding: "12px 14px 10px", borderBottom: `1px solid ${G.border}`, display: "flex", alignItems: "center", gap: 7 }}>
                    <LiveDot size={5} />
                    <Mono color={G.text} size={8} spacing="0.12em">AI MATCH ALERTS</Mono>
                  </div>
                  {alerts.filter(a => a.type === "match" && a.conf).sort((a, b) => (b.conf ?? 0) - (a.conf ?? 0)).slice(0, 3).map((a, i, arr) => {
                      const cityName = a.loc.split(",")[0];
                      return (
                      <div key={a.id} data-testid={`match-alert-${a.id}`} onClick={() => navigate(`/case/${a.caseId}`)}
                        style={{ padding: "12px 14px", borderBottom: i < arr.length - 1 ? `1px solid ${G.border}` : "none", display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer" }}>
                        <div style={{ flexShrink: 0, textAlign: "center", minWidth: 44 }}>
                          <div style={{ fontFamily: G.serif, fontSize: 26, color: G.teal, lineHeight: 1 }}>{a.conf}/100</div>
                          <Mono color={G.muted} size={7} spacing="0.06em">{a.similarityScore != null ? "SIMILARITY" : "MATCH SCORE"}</Mono>
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <Mono color={G.teal} size={8} spacing="0.06em">{a.id} -- {FLAG_MAP[a.flag] || a.flag} {cityName} -- {a.ago === "unknown" ? "Time unknown" : a.ago}</Mono>
                          <div style={{ fontSize: 13, fontWeight: 700, color: G.text, lineHeight: 1.35, margin: "4px 0 3px" }}>{a.dx?.split(" -- ")[0] || "Match detected"}</div>
                          <Mono color={G.muted} size={8} spacing="0.04em">for {a.caseId}{a.matchedCaseId ? ` ↔ ${a.matchedCaseId}` : ""}</Mono>
                        </div>
                        <span style={{ color: G.teal, fontSize: 16, flexShrink: 0 }}>→</span>
                      </div>
                      );
                    })}
                </div>

                <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                  <div style={{ padding: "12px 14px 10px", borderBottom: `1px solid ${G.border}` }}>
                    <Mono color={G.text} size={8} spacing="0.12em">RECENTLY CRACKED</Mono>
                  </div>
                  {recentCases.filter((c: any) => c.resolved && c.cracked).slice(0, 3).map((r: any, i: number, arr: any[]) => {
                      const cityName = (r.loc || r.country).split(",")[0];
                      return (
                      <div key={r.id} data-testid={`cracked-case-${r.id}`} style={{ padding: "12px 14px", borderBottom: i < arr.length - 1 ? `1px solid ${G.border}` : "none" }}>
                        <Mono color={G.teal} size={8} spacing="0.06em">{r.id} -- {FLAG_MAP[r.flag] || r.flag} {cityName}</Mono>
                        <div style={{ fontFamily: G.serif, fontSize: 17, fontStyle: "italic", color: G.text, margin: "5px 0 8px", lineHeight: 1.35 }}>{r.dx || "Resolved"}</div>
                        <div style={{ background: "rgba(10,124,110,0.11)", borderLeft: `2px solid ${G.teal}`, borderRadius: "0 7px 7px 0", padding: "8px 11px", marginBottom: 8 }}>
                          <Mono color={G.teal} size={7} spacing="0.12em">CRACKED BY</Mono>
                          <div style={{ fontSize: 12, color: G.text, lineHeight: 1.6, marginTop: 3 }}>{r.cracked}</div>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <Mono color="#5A544C" size={9} spacing="0.04em">{r.crackedBy || "Team"}</Mono>
                          {r.diagnosisTime && <span style={{ fontFamily: G.serif, fontSize: 17, color: G.teal }}>{r.diagnosisTime}<Mono color={G.muted} size={8}> days</Mono></span>}
                        </div>
                      </div>
                      );
                    })}
                </div>
              </div>

              <div style={{ padding: "0 16px 16px" }}>
                <Mono color={G.muted} size={8} spacing="0.14em">TRENDING CLINICAL CLUSTERS</Mono>
                <div style={{ background: G.navy, borderRadius: 14, marginTop: 10, overflow: "hidden", borderTop: `1px solid rgba(10,124,110,0.18)` }}>
                  {vectors.map((v, i, arr) => {
                      const countNum = parseInt(v.count.replace(/,/g, "")) || 0;
                      const maxCount = Math.max(...vectors.map(x => parseInt(x.count.replace(/,/g, "")) || 0), 1);
                      const pct = Math.round((countNum / maxCount) * 100);
                      return (
                      <div key={v.code} data-testid={`cluster-${v.code}`}
                        onClick={() => setSelectedCluster(v)}
                        style={{ padding: "14px 16px", borderBottom: i < arr.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none", cursor: "pointer", transition: "background 0.15s" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                          <div>
                            <Mono color="rgba(255,255,255,0.22)" size={7} spacing="0.1em">VECTOR {v.code}</Mono>
                            <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", marginTop: 3 }}>{v.name}</div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ textAlign: "right" }}>
                              <div style={{ fontFamily: G.serif, fontSize: 26, color: "#fff", lineHeight: 1 }}>{v.count}</div>
                              <Mono color={v.delta.startsWith("+") ? G.teal : G.muted} size={8}>{v.delta}</Mono>
                            </div>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="9 18 15 12 9 6" />
                            </svg>
                          </div>
                        </div>
                        <div style={{ height: 2, background: "rgba(255,255,255,0.06)", borderRadius: 1, marginBottom: 5 }}>
                          <div style={{ height: "100%", width: `${pct}%`, background: G.teal, borderRadius: 1 }} />
                        </div>
                      </div>
                      );
                    })}
                </div>
              </div>

              <div style={{ padding: "0 16px 32px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <Mono color={G.muted} size={8} spacing="0.14em">SPECIALISTS ONLINE</Mono>
                  <Mono color={G.teal} size={8} spacing="0.06em">{specialists.filter(s => s.status === "active").length} ACTIVE →</Mono>
                </div>
                <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                  {specialists.map((s, idx, arr) => (
                      <div key={s.id} data-testid={`specialist-${s.initials}`} style={{ padding: "11px 14px", borderBottom: idx < arr.length - 1 ? `1px solid ${G.border}` : "none", display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{ position: "relative", flexShrink: 0 }}>
                          <div style={{ width: 38, height: 38, borderRadius: "50%", background: G.navy, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: G.mono, fontSize: 11, fontWeight: 700, color: G.teal }}>{s.initials}</div>
                          {s.status === "active" && <div style={{ position: "absolute", bottom: 1, right: 1, width: 8, height: 8, borderRadius: "50%", background: G.teal, border: "2px solid white" }} />}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: G.text, display: "flex", alignItems: "center", gap: 5 }}>{s.name} <span>{FLAG_MAP[s.countryFlag] || s.countryFlag}</span></div>
                          <Mono color={G.muted} size={8} spacing="0.04em">{s.specialty} -- {s.badge}</Mono>
                        </div>
                        {s.status === "active" && <LiveDot size={4} />}
                      </div>
                    ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div style={{ background: G.navy, padding: "20px 16px", borderTop: "1px solid rgba(255,255,255,0.04)" }}>
                <Mono color="rgba(255,255,255,0.2)" size={7} spacing="0.16em">DISEASE & SIGNAL INTELLIGENCE</Mono>
                <div style={{ display: "flex", gap: 0, marginTop: 16 }}>
                  {[
                    { val: String(displaySignals.length), unit: "", label: "SIGNAL RECORDS", delta: "review state varies" },
                    { val: String(displaySignals.filter(a => a.severity === "critical").length), unit: "", label: "CRITICAL", delta: "verified or synthetic only", color: "#C0392B" },
                    { val: String(displaySignals.filter(a => a.novel).length), unit: "", label: "NOVEL", delta: "explicit field only", color: G.gold },
                    { val: String(OUTBREAK_SOURCES.filter(source => source.status === "healthy").length), unit: "", label: "HEALTHY CONNECTORS", delta: "health-evidenced only" },
                  ].map((s, i) => (
                    <div key={s.label} data-testid={`stat-outbreak-${i}`} style={{ flex: 1, padding: "0 0 0 12px", borderLeft: i > 0 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
                      <div style={{ fontFamily: G.serif, fontSize: 28, color: s.color || "#fff", lineHeight: 1 }}>{s.val}</div>
                      <Mono color="rgba(255,255,255,0.25)" size={7} spacing="0.1em">{s.label}</Mono>
                      <div style={{ fontFamily: G.mono, fontSize: 8, color: s.color || G.teal, marginTop: 4, animation: "breathe 3s infinite" }}>↑ {s.delta}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="syndex-grid-2">
                <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                  <div style={{ padding: "12px 14px 10px", borderBottom: `1px solid ${G.border}`, display: "flex", alignItems: "center", gap: 7 }}>
                    <LiveDot color="#C0392B" size={5} />
                    <Mono color={G.text} size={8} spacing="0.12em">CRITICAL SIGNALS</Mono>
                  </div>
                  {displaySignals.filter(a => a.severity === "critical").slice(0, 4).map((a, i, arr) => {
                      const sc = SEV_COLOR[a.severity] || "#999";
                      return (
                      <div key={a.id} data-testid={`critical-alert-${a.id}`} onClick={() => setSelectedOutbreak(a)}
                        style={{ padding: "12px 14px", borderBottom: i < arr.length - 1 ? `1px solid ${G.border}` : "none", cursor: "pointer", borderLeft: `3px solid ${sc}` }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 3 }}>
                          <Mono color={G.teal} size={8} spacing="0.06em">{a.id} -- {a.source}</Mono>
                          <SevBadge sev={a.severity} />
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: G.text, lineHeight: 1.35, marginBottom: 3 }}>{a.title}</div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <Mono color="#5A544C" size={8}>{a.country}</Mono>
                          {a.observedCount != null && <Mono color={G.muted} size={8}>{a.observedCount.toLocaleString()} indexed records</Mono>}
                          {a.cases != null && <Mono color={G.muted} size={8}>{a.cases.toLocaleString()} {a.synthetic ? "synthetic cases" : "verified cases"}</Mono>}
                          {(a.deaths ?? 0) > 0 && <Mono color="#C0392B" size={8}>{a.deaths} {a.synthetic ? "synthetic deaths" : "verified deaths"}</Mono>}
                        </div>
                      </div>
                      );
                    })}
                </div>

                <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                  <div style={{ padding: "12px 14px 10px", borderBottom: `1px solid ${G.border}`, display: "flex", alignItems: "center", gap: 7 }}>
                    <LiveDot color={G.gold} size={5} />
                    <Mono color={G.text} size={8} spacing="0.12em">NOVEL PRESENTATIONS</Mono>
                  </div>
                  {displaySignals.filter(a => a.novel).slice(0, 4).map((a, i, arr) => (
                      <div key={a.id} data-testid={`novel-alert-${a.id}`} onClick={() => setSelectedOutbreak(a)}
                        style={{ padding: "12px 14px", borderBottom: i < arr.length - 1 ? `1px solid ${G.border}` : "none", cursor: "pointer", borderLeft: `3px solid ${G.gold}` }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 3 }}>
                          <Mono color={G.teal} size={8} spacing="0.06em">{a.id}</Mono>
                          <DclsBadge dc={a.dclass} />
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: G.text, lineHeight: 1.35, marginBottom: 3 }}>{a.title}</div>
                        <Mono color="#5A544C" size={8}>{a.country} -- {a.date}</Mono>
                      </div>
                    ))}
                </div>
              </div>

              <div style={{ padding: "0 16px 16px" }}>
                <Mono color={G.muted} size={8} spacing="0.14em">DISEASE DISTRIBUTION</Mono>
                <div style={{ background: G.navy, borderRadius: 14, marginTop: 10, overflow: "hidden", borderTop: "1px solid rgba(192,57,43,0.18)" }}>
                  {(() => {
                    const dclsCounts: Record<string, number> = {};
                    displaySignals.forEach(a => { dclsCounts[a.dclass] = (dclsCounts[a.dclass] || 0) + 1; });
                    const sorted = Object.entries(dclsCounts).sort((a, b) => b[1] - a[1]);
                    const maxC = Math.max(...sorted.map(s => s[1]), 1);
                    return sorted.map(([dc, count], i) => {
                      const c = (DCLS_COLOR as Record<string, string>)[dc] || "#999";
                      const pct = Math.round((count / maxC) * 100);
                      return (
                        <div key={dc} data-testid={`dcls-dist-${dc}`} style={{ padding: "14px 16px", borderBottom: i < sorted.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                            <div>
                              <Mono color={c} size={7} spacing="0.1em">{dc.toUpperCase()}</Mono>
                              <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", marginTop: 3 }}>
                                {displaySignals.filter(a => a.dclass === dc).map(a => a.title.split(":")[0].split(" ").slice(0, 2).join(" ")).filter((v, idx, arr) => arr.indexOf(v) === idx).slice(0, 3).join(", ")}
                              </div>
                            </div>
                            <div style={{ textAlign: "right" }}>
                              <div style={{ fontFamily: G.serif, fontSize: 26, color: c, lineHeight: 1 }}>{count}</div>
                              <Mono color="rgba(255,255,255,0.25)" size={8}>records</Mono>
                            </div>
                          </div>
                          <div style={{ height: 2, background: "rgba(255,255,255,0.06)", borderRadius: 1 }}>
                            <div style={{ height: "100%", width: `${pct}%`, background: c, borderRadius: 1 }} />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              <div style={{ padding: "0 16px 16px" }}>
                <Mono color={G.muted} size={8} spacing="0.14em">CONNECTOR CAPABILITY CATALOG</Mono>
                <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden", marginTop: 10 }}>
                  {OUTBREAK_SOURCES.slice(0, 5).map((s, idx, arr) => (
                    <div key={s.name} data-testid={`feed-${idx}`} style={{ padding: "11px 14px", borderBottom: idx < arr.length - 1 ? `1px solid ${G.border}` : "none", display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 7, height: 7, borderRadius: "50%", background: s.status === "healthy" ? G.teal : G.muted }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: G.text }}>{s.name}</div>
                        <Mono color={G.muted} size={8} spacing="0.04em">{s.org} · planned {s.freq}</Mono>
                      </div>
                      <Mono color={s.status === "healthy" ? G.teal : G.muted} size={8}>{s.status.toUpperCase()}</Mono>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ padding: "0 16px 32px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <Mono color={G.muted} size={8} spacing="0.14em">SPECIALISTS ONLINE</Mono>
                  <Mono color={G.teal} size={8} spacing="0.06em">{specialists.filter(s => s.status === "active").length} ACTIVE →</Mono>
                </div>
                <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
                  {specialists.map((s, idx, arr) => (
                      <div key={s.id} data-testid={`specialist-${s.initials}`} style={{ padding: "11px 14px", borderBottom: idx < arr.length - 1 ? `1px solid ${G.border}` : "none", display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{ position: "relative", flexShrink: 0 }}>
                          <div style={{ width: 38, height: 38, borderRadius: "50%", background: G.navy, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: G.mono, fontSize: 11, fontWeight: 700, color: G.teal }}>{s.initials}</div>
                          {s.status === "active" && <div style={{ position: "absolute", bottom: 1, right: 1, width: 8, height: 8, borderRadius: "50%", background: G.teal, border: "2px solid white" }} />}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: G.text, display: "flex", alignItems: "center", gap: 5 }}>{s.name} <span>{FLAG_MAP[s.countryFlag] || s.countryFlag}</span></div>
                          <Mono color={G.muted} size={8} spacing="0.04em">{s.specialty} -- {s.badge}</Mono>
                        </div>
                        {s.status === "active" && <LiveDot size={4} />}
                      </div>
                    ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div data-testid="bottom-nav" style={{
          background: heroSlide === 1 ? G.navy : G.white, borderTop: `1px solid ${heroSlide === 1 ? "rgba(255,255,255,0.08)" : G.border}`, display: "flex",
          position: "sticky", bottom: 0, zIndex: 100, flexShrink: 0,
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
          transition: "background 0.3s, border-color 0.3s",
        }}>
          {(heroSlide === 0 ? [
            { id: "/", label: "HOME", icon: "home" },
            { id: "/feed", label: "FEED", icon: "network" },
            { id: "/ddx", label: "SUBMIT", icon: "submit" },
            { id: "/archive", label: "ARCHIVE", icon: "archive" },
            { id: "/notifications", label: "ALERTS", icon: "alerts" },
          ] : [
            { id: "/", label: "HOME", icon: "home" },
            { id: "outbreaks-home", label: "SIGNALS", icon: "outbreaks" },
            { id: "/outbreaks", label: "FULL VIEW", icon: "fullview" },
            { id: "/ddx", label: "SUBMIT", icon: "submit" },
            { id: "/notifications", label: "ALERTS", icon: "alerts" },
          ]).map(n => {
            const active = heroSlide === 0 ? n.id === "/feed" : n.id === "outbreaks-home";
            const isSubmit = n.icon === "submit";
            const color = active ? (heroSlide === 1 ? "#C0392B" : G.teal) : (heroSlide === 1 ? "rgba(255,255,255,0.35)" : G.muted);
            return (
              <button key={n.id} data-testid={`nav-${n.label.toLowerCase().replace(" ", "-")}`} onClick={() => {
                if (n.id === "outbreaks-home") { /* already in outbreak mode */ }
                else if (n.id === "/feed") { /* already on feed */ }
                else navigate(n.id);
              }}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                  padding: "9px 0", flex: 1, border: "none", background: "none", cursor: "pointer",
                  color, fontFamily: G.mono, transition: "color 0.15s",
                }}>
                <span style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {n.icon === "home" && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                      <polyline points="9 22 9 12 15 12 15 22" />
                    </svg>
                  )}
                  {n.icon === "network" && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
                      <circle cx="12" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" />
                      <circle cx="18" cy="10" r="2" /><circle cx="6" cy="10" r="2" />
                      <line x1="12" y1="8" x2="6" y2="10" /><line x1="12" y1="8" x2="18" y2="10" />
                      <line x1="6" y1="12" x2="6" y2="16" /><line x1="18" y1="12" x2="18" y2="16" />
                    </svg>
                  )}
                  {n.icon === "outbreaks" && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 000 20 14.5 14.5 0 000-20" /><line x1="2" y1="12" x2="22" y2="12" />
                    </svg>
                  )}
                  {n.icon === "fullview" && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="21" x2="9" y2="9" />
                    </svg>
                  )}
                  {n.icon === "archive" && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="4" rx="1" /><path d="M3 7v11a2 2 0 002 2h14a2 2 0 002-2V7" /><line x1="10" y1="12" x2="14" y2="12" />
                    </svg>
                  )}
                  {isSubmit && (
                    <div style={{ width: 28, height: 28, borderRadius: "50%", background: heroSlide === 1 ? "#C0392B" : G.teal, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={G.white} strokeWidth="2.5" strokeLinecap="round">
                        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                    </div>
                  )}
                  {n.icon === "alerts" && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" />
                    </svg>
                  )}
                  {n.icon === "ranks" && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 9H4.5a2.5 2.5 0 010-5C7 4 7 7 7 7" /><path d="M18 9h1.5a2.5 2.5 0 000-5C17 4 17 7 17 7" />
                      <path d="M4 22h16" /><path d="M10 22V2h4v20" /><path d="M6 22V10h4" /><path d="M14 10h4v12" />
                    </svg>
                  )}
                  {n.icon === "profile" && (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0112 0v1" />
                    </svg>
                  )}
                </span>
                <span style={{ fontSize: 8, letterSpacing: "0.1em", color }}>{n.label}</span>
              </button>
            );
          })}
        </div>

      

      {showAbout && (
        <div data-testid="modal-about" onClick={() => setShowAbout(false)} style={{
          position: "fixed", inset: 0, zIndex: 200, background: "rgba(10,22,40,0.85)",
          backdropFilter: "blur(8px)", display: "flex", alignItems: "center", justifyContent: "center",
          padding: 20, animation: "fadeUp 0.2s ease",
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: "#fff", borderRadius: 16, maxWidth: 400, width: "100%",
            overflow: "hidden", boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
          }}>
            <div style={{ background: G.navy, padding: "20px 20px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                <svg viewBox="0 0 20 20" width="22" height="22">
                  <circle cx="10" cy="4.5" r="2.3" fill={G.teal} />
                  <circle cx="3.5" cy="15.5" r="2" fill={G.blue} />
                  <circle cx="16.5" cy="15.5" r="2" fill={G.cyan} />
                  <circle cx="10" cy="11" r="1.6" fill={G.teal} opacity="0.4" />
                  <line x1="10" y1="6.8" x2="10" y2="9.4" stroke={G.teal} strokeWidth="1.1" />
                  <line x1="8.7" y1="10.2" x2="5.2" y2="14" stroke={G.blue} strokeWidth="1.1" />
                  <line x1="11.3" y1="10.2" x2="14.8" y2="14" stroke={G.cyan} strokeWidth="1.1" />
                </svg>
                <span style={{ fontFamily: G.serif, fontSize: 22, color: "#fff" }}>Cortexa Health</span>
              </div>
              <div style={{ fontFamily: G.mono, fontSize: 8, letterSpacing: "0.14em", color: G.teal }}>CLINICAL INTELLIGENCE SHARING PLATFORM</div>
            </div>
            <div style={{ padding: "18px 20px 24px" }}>
              <p style={{ fontFamily: "Lato, sans-serif", fontSize: 14, color: G.text, lineHeight: 1.65, margin: "0 0 14px" }}>
                Cortexa is a clinical intelligence sharing platform built for cases that do not have easy answers. It connects clinicians and researchers with AI-assisted tools for difficult presentations. Literature records require sufficient clinical content or human review before they can enter patient-level matching.
              </p>
              <p style={{ fontFamily: "Lato, sans-serif", fontSize: 14, color: G.text, lineHeight: 1.65, margin: "0 0 16px" }}>
                The matching engine can surface diagnostic overlaps across indexed records. Archive patterns are labeled as retrieval signals and are not treated as incidence changes or outbreaks without verified surveillance evidence and human review.
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {[
                  "Complex case resolution engine",
                  "AI-powered differential diagnosis",
                  "Cross-regional pattern detection",
                  "Provenance-labeled signal review",
                  "Global specialist network",
                  "Multi-disciplinary panel review",
                ].map(f => (
                  <div key={f} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 0" }}>
                    <div style={{ width: 5, height: 5, borderRadius: "50%", background: G.teal, flexShrink: 0 }} />
                    <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted, letterSpacing: "0.04em" }}>{f}</span>
                  </div>
                ))}
              </div>
              <button data-testid="button-close-about" onClick={() => setShowAbout(false)} style={{
                width: "100%", marginTop: 18, background: G.navy, border: "none", color: "#fff",
                borderRadius: 10, padding: "12px 0", fontFamily: G.mono, fontSize: 10, fontWeight: 700,
                letterSpacing: "0.1em", cursor: "pointer",
              }}>CLOSE</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
