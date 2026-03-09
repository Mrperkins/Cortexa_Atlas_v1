import { useState, useEffect, useMemo, memo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G } from "@/lib/constants";
import type { Case, Alert, TrendingVector } from "@shared/schema";
import { ComposableMap, Geographies, Geography, ZoomableGroup, Marker, Line, Graticule } from "react-simple-maps";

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
}

const TICKER_DATA = [
  { flag: "\u{1F1F8}\u{1F1EC}", city: "Singapore", msg: "SY-4412 -- 98% Anti-NMDA match", urgent: true },
  { flag: "\u{1F1E7}\u{1F1F7}", city: "S\u00e3o Paulo", msg: "SY-8842 -- specialist notified", urgent: false },
  { flag: "\u{1F1EF}\u{1F1F5}", city: "Tokyo", msg: "Dr. Park joined consult on SY-4412", urgent: false },
  { flag: "\u{1F1F3}\u{1F1EC}", city: "Lagos", msg: "SY-7701 outcome loop closed", urgent: false },
  { flag: "\u{1F1F0}\u{1F1EA}", city: "Nairobi", msg: "SY-6612 -- cluster pattern detected", urgent: false },
  { flag: "\u{1F1EE}\u{1F1F3}", city: "Mumbai", msg: "SY-3391 haematology consult open", urgent: false },
  { flag: "\u{1F1E9}\u{1F1EA}", city: "Berlin", msg: "Cold case sweep triggered -- SYN-B291", urgent: false },
  { flag: "\u{1F1EC}\u{1F1ED}", city: "Accra", msg: "SY-1190 -- peer reviewed", urgent: false },
];

const ACTIVE_CASES = [
  { id: "SY-4412", flag: "\u{1F1F8}\u{1F1EC}", city: "Singapore", symptoms: "Progressive ataxia -- Visual auras -- Cognitive decline", day: 4, match: "98%", urgent: true },
  { id: "SY-8842", flag: "\u{1F1E7}\u{1F1F7}", city: "S\u00e3o Paulo", symptoms: "Neurological tremor -- Cluster presentation", day: 6, match: "79%", urgent: true },
  { id: "SY-6612", flag: "\u{1F1F0}\u{1F1EA}", city: "Nairobi", symptoms: "Cyclical fever -- Paediatric cluster -- 4 children", day: 3, match: null, urgent: true },
  { id: "SY-3391", flag: "\u{1F1EE}\u{1F1F3}", city: "Mumbai", symptoms: "Haemolytic anaemia -- Unexplained origin", day: 11, match: null, urgent: false },
  { id: "SY-5501", flag: "\u{1F1E9}\u{1F1EA}", city: "Berlin", symptoms: "Encephalitis workup -- CSF lymphocytosis", day: 2, match: "92%", urgent: false },
];

const MATCH_ALERTS = [
  { pct: 98, id: "SYN-B291", flag: "\u{1F1E9}\u{1F1EA}", city: "Berlin", dx: "Anti-NMDA Receptor Encephalitis", forCase: "SY-4412", time: "2m" },
  { pct: 92, id: "SYN-X912", flag: "\u{1F1EF}\u{1F1F5}", city: "Tokyo", dx: "Bickerstaff Brainstem Encephalitis", forCase: "SY-4412", time: "11m" },
  { pct: 79, id: "SYN-3310", flag: "\u{1F1E7}\u{1F1F7}", city: "S\u00e3o Paulo", dx: "Toxic heavy metal neuropathy cluster", forCase: "SY-8842", time: "2h" },
];

const CRACKED = [
  { id: "SY-9284", flag: "\u{1F1EC}\u{1F1E7}", city: "London", dx: "Wilson Disease", pivot: "Ceruloplasmin <0.1 g/L + Kayser-Fleischer rings on slit-lamp", dr: "Dr. Elena Rossi", days: 2.2 },
  { id: "SY-1055", flag: "\u{1F1EA}\u{1F1EC}", city: "Cairo", dx: "Familial Mediterranean Fever", pivot: "MEFV E148Q/M694V compound heterozygous mutation confirmed", dr: "Dr. Karim Nasser", days: 6.1 },
  { id: "SY-2281", flag: "\u{1F1EF}\u{1F1F5}", city: "Tokyo", dx: "Bickerstaff Encephalitis", pivot: "Anti-GQ1b IgG positive -- dorsal midbrain T2 hyperintensity", dr: "Dr. Park Junho", days: 3.4 },
];

const CLUSTERS = [
  { id: "V-81", name: "Dengue Variant B", count: 1248, pct: 100, delta: "+12%", geo: "SE Asia -- Lat Am" },
  { id: "CLUSTER_X", name: "Unknown Respiratory Syndrome", count: 412, pct: 33, delta: "+4%", geo: "East Africa -- South Asia" },
  { id: "L-04", name: "Lyme-like Vector Disease", count: 892, pct: 71, delta: "0%", geo: "N. Europe -- N. America" },
  { id: "NE-09", name: "Paediatric Encephalitis Cluster", count: 234, pct: 19, delta: "+28%", geo: "Sub-Saharan Africa" },
];

const SPECIALISTS = [
  { i: "PJ", name: "Dr. Park Junho", spec: "Neurology", flag: "\u{1F1EF}\u{1F1F5}", tier: "Fellow of Syndex", on: true },
  { i: "ER", name: "Dr. Elena Rossi", spec: "Rare Disease", flag: "\u{1F1EE}\u{1F1F9}", tier: "Fellow of Syndex", on: true },
  { i: "AB", name: "Dr. Amina Bello", spec: "Infectious Dis.", flag: "\u{1F1F3}\u{1F1EC}", tier: "Consultant", on: true },
  { i: "KN", name: "Dr. Karim Nasser", spec: "Rheumatology", flag: "\u{1F1EA}\u{1F1EC}", tier: "Consultant", on: false },
  { i: "SC", name: "Dr. Sofia Chen", spec: "Haematology", flag: "\u{1F1E8}\u{1F1F3}", tier: "Attending", on: true },
];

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

function WorldMap({ onSelect, selected, nodes, arcs }: { onSelect: (node: MapNode | null) => void; selected: string | null; nodes: MapNode[]; arcs: MapArc[] }) {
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
                strokeWidth={1.8}
                strokeLinecap="round"
                style={{ opacity: 0, animation: `arcIn 1.8s ${arc.delay}s ease forwards` }}
              />
            ))}

            {nodes.map((n, i) => {
              const isSel = selected === n.id;
              const color = n.resolved ? G.teal : n.hasAlert ? "#C0392B" : G.amber;
              const r = n.hasAlert && !n.resolved ? 7.5 : 5.5;
              return (
                <Marker key={n.id} coordinates={[n.lng, n.lat]}>
                  <g data-testid={`map-node-${n.id}`} onClick={() => onSelect(isSel ? null : n)} style={{ cursor: "pointer" }}>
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
        <Mono color="rgba(255,255,255,0.4)" size={8} spacing="0.14em">LIVE GLOBAL NETWORK</Mono>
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

function NodeCard({ node, onClose }: { node: MapNode; onClose: () => void }) {
  const color = node.resolved ? G.teal : node.hasAlert ? "#C0392B" : G.amber;
  return (
    <div data-testid={`node-card-${node.id}`} style={{
      position: "absolute", top: 52, left: 14, zIndex: 20, maxWidth: 240,
      background: "rgba(10,22,40,0.95)", backdropFilter: "blur(8px)",
      border: `1px solid ${color}30`, borderLeft: `3px solid ${color}`,
      borderRadius: 10, padding: "11px 13px", animation: "slideUp 0.18s ease",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Mono color={G.teal} size={9} spacing="0.07em">{node.id}</Mono>
          <span>{node.flag}</span>
          <Mono color="rgba(255,255,255,0.3)" size={8}>{node.city}</Mono>
        </div>
        <button data-testid="button-close-node-card" onClick={onClose} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer", fontSize: 15, lineHeight: 1 }}>x</button>
      </div>
      <div style={{ fontFamily: G.serif, fontSize: 15, fontStyle: "italic", color: "#fff", lineHeight: 1.4, marginBottom: 5 }}>{node.dx}</div>
      <Mono color={color} size={8}>{node.resolved ? "\u2713 RESOLVED" : "OPEN"}{node.hasAlert && !node.resolved ? " -- ALERT ACTIVE" : ""}</Mono>
    </div>
  );
}

function CasesList({ onOpenSpotlight }: { onOpenSpotlight: (c: typeof ACTIVE_CASES[number]) => void }) {
  const [, navigate] = useLocation();
  return (
    <div style={{ height: "100%", overflowY: "auto", background: G.bg }}>
      <div data-testid="live-ticker" style={{
        background: G.panel, height: 30, overflow: "hidden", display: "flex", alignItems: "center",
        borderLeft: `2px solid ${G.teal}`, borderBottom: "1px solid rgba(255,255,255,0.04)", flexShrink: 0,
      }}>
        <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, letterSpacing: "0.14em", padding: "0 12px", flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.07)" }}>LIVE</div>
        <div style={{ overflow: "hidden", flex: 1 }}>
          <div style={{ display: "flex", animation: "ticker 65s linear infinite", width: "max-content" }}>
            {[...TICKER_DATA, ...TICKER_DATA].map((t, i) => (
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
        <Mono color={G.muted} size={8}>{ACTIVE_CASES.length} open</Mono>
      </div>

      {ACTIVE_CASES.map((c, i) => (
        <div key={c.id} data-testid={`active-case-${c.id}`} onClick={() => onOpenSpotlight(c)}
          style={{
            padding: "12px 14px", borderBottom: `1px solid ${G.border}`, cursor: "pointer",
            background: "white", transition: "background 0.15s",
            animation: `fadeUp 0.35s ${i * 0.06}s ease both`,
          }}
          onMouseEnter={e => (e.currentTarget.style.background = "#F8F5F0")}
          onMouseLeave={e => (e.currentTarget.style.background = "white")}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {c.urgent && <LiveDot color="#C0392B" size={4} />}
              <Mono color={G.teal} size={10} spacing="0.07em">{c.id}</Mono>
              <span style={{ fontSize: 13 }}>{c.flag}</span>
              <Mono color="#5A544C" size={8}>{c.city}</Mono>
            </div>
            <Mono color={G.muted} size={8}>Day {c.day}</Mono>
          </div>
          <div style={{ fontSize: 13, color: G.text, lineHeight: 1.55, marginBottom: c.match ? 6 : 0 }}>{c.symptoms}</div>
          {c.match && (
            <span style={{
              fontFamily: G.mono, fontSize: 8, color: G.teal,
              background: "rgba(10,124,110,0.11)", border: "1px solid rgba(10,124,110,0.18)",
              borderRadius: 4, padding: "2px 8px", display: "inline-block",
            }}>
              \u25c8 {c.match} MATCH FOUND
            </span>
          )}
        </div>
      ))}

      <div style={{ padding: 14 }}>
        <button data-testid="button-submit-case-hero" onClick={() => navigate("/submit")} style={{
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

function Spotlight({ c, onClose }: { c: typeof ACTIVE_CASES[number]; onClose: () => void }) {
  const [, navigate] = useLocation();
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
            {c.urgent && (
              <span style={{ fontFamily: G.mono, fontSize: 8, color: "#C0392B", background: "rgba(192,57,43,0.12)", border: "1px solid rgba(192,57,43,0.25)", borderRadius: 4, padding: "3px 9px", fontWeight: 700 }}>URGENT</span>
            )}
          </div>

          <Mono color={G.teal} size={10} spacing="0.07em">{c.id} -- {c.flag} {c.city} -- Day {c.day}</Mono>
          <div style={{ fontFamily: G.serif, fontSize: 24, fontStyle: "italic", color: "#fff", lineHeight: 1.3, margin: "8px 0 16px" }}>
            {c.symptoms} -- 28F
          </div>

          <div style={{ background: "rgba(10,124,110,0.09)", borderLeft: `2px solid ${G.teal}`, borderRadius: "0 10px 10px 0", padding: "12px 14px", marginBottom: 14 }}>
            <Mono color={G.teal} size={7} spacing="0.14em">AI DIFFERENTIAL -- LIVE</Mono>
            <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 7 }}>
              {[
                { p: "98%", d: "Anti-NMDA Receptor Encephalitis", top: true },
                { p: "92%", d: "Bickerstaff Brainstem Encephalitis", top: false },
                { p: "71%", d: "Autoimmune Encephalitis NOS", top: false },
              ].map(x => (
                <div key={x.d} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Mono color={x.top ? G.teal : "rgba(255,255,255,0.25)"} size={10} spacing="0.05em">{x.p}</Mono>
                  <span style={{ fontSize: 13, color: x.top ? "#fff" : "rgba(255,255,255,0.4)", lineHeight: 1.4 }}>{x.d}</span>
                </div>
              ))}
            </div>
          </div>

          <Mono color="rgba(255,255,255,0.28)" size={9} spacing="0.04em">CSF analysis pending -- MRI requested -- Anti-NMDA panel ordered</Mono>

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
  const [spotlight, setSpotlight] = useState<typeof ACTIVE_CASES[number] | null>(null);
  const [utc, setUtc] = useState("");
  const [, navigate] = useLocation();

  const { data: cases = [] } = useQuery<Case[]>({ queryKey: ["/api/cases"] });
  const { data: alerts = [] } = useQuery<Alert[]>({ queryKey: ["/api/alerts"] });
  useQuery<TrendingVector[]>({ queryKey: ["/api/vectors"] });

  const caseIdsSet = useMemo(() => new Set(cases.map(c => c.id)), [cases]);
  const alertedCaseIds = useMemo(() => new Set(alerts.map(a => a.caseId)), [alerts]);

  const mapNodes = useMemo<MapNode[]>(() => {
    return cases
      .map(c => {
        const coords = resolveCoords(c.loc, c.country);
        if (!coords) return null;
        return {
          id: c.id,
          city: coords.city,
          flag: FLAG_MAP[c.flag] || FLAG_MAP.XX,
          lat: coords.lat,
          lng: coords.lng,
          hasAlert: alertedCaseIds.has(c.id),
          resolved: c.resolved,
          dx: c.dx || c.symptoms?.split(",")[0] || "Under investigation",
        };
      })
      .filter((n): n is MapNode => n !== null);
  }, [cases, alertedCaseIds]);

  const mapArcs = useMemo<MapArc[]>(() => {
    const result: MapArc[] = [];
    alerts.forEach((a, i) => {
      const sourceCase = cases.find(c => c.id === a.caseId);
      if (!sourceCase) return;
      const sourceCoords = resolveCoords(sourceCase.loc, sourceCase.country);
      if (!sourceCoords) return;

      let targetCoords: { lat: number; lng: number } | null = null;
      if (a.matchedCaseId) {
        const matchedCase = cases.find(c => c.id === a.matchedCaseId);
        if (matchedCase) targetCoords = resolveCoords(matchedCase.loc, matchedCase.country);
      }
      if (!targetCoords) {
        targetCoords = COORD_LOOKUP[a.loc] || null;
      }
      if (!targetCoords) return;
      if (sourceCoords.lat === targetCoords.lat && sourceCoords.lng === targetCoords.lng) return;

      const color = a.type === "cold_sweep" ? G.cyan : (a.conf ?? 0) >= 90 ? G.teal : G.amber;
      result.push({
        a: { lat: sourceCoords.lat, lng: sourceCoords.lng },
        b: { lat: targetCoords.lat, lng: targetCoords.lng },
        color,
        delay: 0.2 + i * 0.4,
      });
    });
    return result;
  }, [cases, alerts]);

  const urgentCount = mapNodes.filter(n => n.hasAlert && !n.resolved).length;

  const safeNavigateToCase = (caseId: string) => {
    if (caseIdsSet.has(caseId)) {
      navigate(`/case/${caseId}`);
    }
  };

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
          <span data-testid="text-syndex-logo" style={{ fontFamily: G.mono, fontSize: 13, fontWeight: 700, color: "#fff", letterSpacing: "0.12em" }}>SYNDEX</span>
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

      <div className="syndex-hero">
        <div className="syndex-hero-map" style={{ position: "relative" }}>
          <WorldMap onSelect={setSelected} selected={selected?.id ?? null} nodes={mapNodes} arcs={mapArcs} />
          {selected && <NodeCard node={selected} onClose={() => setSelected(null)} />}
        </div>
        <div className="syndex-hero-cases">
          <CasesList onOpenSpotlight={setSpotlight} />
        </div>
      </div>

      <div className="syndex-below">
        <div style={{ background: G.navy, padding: "20px 16px", borderTop: "1px solid rgba(255,255,255,0.04)" }}>
          <Mono color="rgba(255,255,255,0.2)" size={7} spacing="0.16em">PLATFORM IMPACT</Mono>
          <div style={{ display: "flex", gap: 0, marginTop: 16 }}>
            {[
              { val: "4.2", unit: "DAYS", label: "AVG. DX TIME", delta: "\u22120.8 days" },
              { val: "14,202", unit: "", label: "CASES MATCHED", delta: "+12% this week" },
              { val: "71%", unit: "", label: "RESOLUTION RATE", delta: "+3% this month" },
            ].map((s, i) => (
              <div key={s.label} data-testid={`stat-impact-${i}`} style={{ flex: 1, padding: "0 0 0 16px", borderLeft: i > 0 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
                  <span style={{ fontFamily: G.serif, fontSize: 34, color: "#fff", lineHeight: 1 }}>{s.val}</span>
                  {s.unit && <Mono color="rgba(255,255,255,0.25)" size={9}>{s.unit}</Mono>}
                </div>
                <Mono color="rgba(255,255,255,0.25)" size={7} spacing="0.1em">{s.label}</Mono>
                <div style={{ fontFamily: G.mono, fontSize: 8, color: G.teal, marginTop: 4, animation: "breathe 3s infinite" }}>\u2191 {s.delta}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="syndex-grid-2">
          <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
            <div style={{ padding: "12px 14px 10px", borderBottom: `1px solid ${G.border}`, display: "flex", alignItems: "center", gap: 7 }}>
              <LiveDot size={5} />
              <Mono color={G.text} size={8} spacing="0.12em">AI MATCH ALERTS</Mono>
            </div>
            {MATCH_ALERTS.map((a, i) => (
              <div key={a.id} data-testid={`match-alert-${a.id}`} onClick={() => safeNavigateToCase(a.forCase)}
                style={{ padding: "12px 14px", borderBottom: i < MATCH_ALERTS.length - 1 ? `1px solid ${G.border}` : "none", display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer" }}>
                <div style={{ flexShrink: 0, textAlign: "center", minWidth: 44 }}>
                  <div style={{ fontFamily: G.serif, fontSize: 26, color: a.pct >= 90 ? G.teal : G.amber, lineHeight: 1 }}>{a.pct}%</div>
                  <Mono color={G.muted} size={7} spacing="0.06em">CONF</Mono>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Mono color={G.teal} size={8} spacing="0.06em">{a.id} -- {a.flag} {a.city} -- {a.time} ago</Mono>
                  <div style={{ fontSize: 13, fontWeight: 700, color: G.text, lineHeight: 1.35, margin: "4px 0 3px" }}>{a.dx}</div>
                  <Mono color={G.muted} size={8} spacing="0.04em">for {a.forCase}</Mono>
                </div>
                <span style={{ color: G.teal, fontSize: 16, flexShrink: 0 }}>\u2192</span>
              </div>
            ))}
          </div>

          <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
            <div style={{ padding: "12px 14px 10px", borderBottom: `1px solid ${G.border}` }}>
              <Mono color={G.text} size={8} spacing="0.12em">RECENTLY CRACKED</Mono>
            </div>
            {CRACKED.map((r, i) => (
              <div key={r.id} data-testid={`cracked-case-${r.id}`} style={{ padding: "12px 14px", borderBottom: i < CRACKED.length - 1 ? `1px solid ${G.border}` : "none" }}>
                <Mono color={G.teal} size={8} spacing="0.06em">{r.id} -- {r.flag} {r.city}</Mono>
                <div style={{ fontFamily: G.serif, fontSize: 17, fontStyle: "italic", color: G.text, margin: "5px 0 8px", lineHeight: 1.35 }}>{r.dx}</div>
                <div style={{ background: "rgba(10,124,110,0.11)", borderLeft: `2px solid ${G.teal}`, borderRadius: "0 7px 7px 0", padding: "8px 11px", marginBottom: 8 }}>
                  <Mono color={G.teal} size={7} spacing="0.12em">CRACKED BY</Mono>
                  <div style={{ fontSize: 12, color: G.text, lineHeight: 1.6, marginTop: 3 }}>{r.pivot}</div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Mono color="#5A544C" size={9} spacing="0.04em">{r.dr}</Mono>
                  <span style={{ fontFamily: G.serif, fontSize: 17, color: G.teal }}>{r.days}<Mono color={G.muted} size={8}> days</Mono></span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ padding: "0 16px 16px" }}>
          <Mono color={G.muted} size={8} spacing="0.14em">TRENDING CLINICAL CLUSTERS</Mono>
          <div style={{ background: G.navy, borderRadius: 14, marginTop: 10, overflow: "hidden", borderTop: `1px solid rgba(10,124,110,0.18)` }}>
            {CLUSTERS.map((v, i, arr) => (
              <div key={v.id} data-testid={`cluster-${v.id}`} style={{ padding: "14px 16px", borderBottom: i < arr.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                  <div>
                    <Mono color="rgba(255,255,255,0.22)" size={7} spacing="0.1em">VECTOR {v.id}</Mono>
                    <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", marginTop: 3 }}>{v.name}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontFamily: G.serif, fontSize: 26, color: "#fff", lineHeight: 1 }}>{v.count.toLocaleString()}</div>
                    <Mono color={v.delta.startsWith("+") ? G.teal : G.muted} size={8}>{v.delta}</Mono>
                  </div>
                </div>
                <div style={{ height: 2, background: "rgba(255,255,255,0.06)", borderRadius: 1, marginBottom: 5 }}>
                  <div style={{ height: "100%", width: `${v.pct}%`, background: G.teal, borderRadius: 1 }} />
                </div>
                <Mono color="rgba(255,255,255,0.25)" size={7.5}>{v.geo}</Mono>
              </div>
            ))}
          </div>
        </div>

        <div style={{ padding: "0 16px 32px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <Mono color={G.muted} size={8} spacing="0.14em">SPECIALISTS ONLINE</Mono>
            <Mono color={G.teal} size={8} spacing="0.06em">847 GLOBALLY \u2192</Mono>
          </div>
          <div style={{ background: "white", border: `1px solid ${G.border}`, borderRadius: 14, overflow: "hidden" }}>
            {SPECIALISTS.map((s, idx, arr) => (
              <div key={s.name} data-testid={`specialist-${s.i}`} style={{ padding: "11px 14px", borderBottom: idx < arr.length - 1 ? `1px solid ${G.border}` : "none", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ position: "relative", flexShrink: 0 }}>
                  <div style={{ width: 38, height: 38, borderRadius: "50%", background: G.navy, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: G.mono, fontSize: 11, fontWeight: 700, color: G.teal }}>{s.i}</div>
                  {s.on && <div style={{ position: "absolute", bottom: 1, right: 1, width: 8, height: 8, borderRadius: "50%", background: G.teal, border: "2px solid white" }} />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: G.text, display: "flex", alignItems: "center", gap: 5 }}>{s.name} <span>{s.flag}</span></div>
                  <Mono color={G.muted} size={8} spacing="0.04em">{s.spec} -- {s.tier}</Mono>
                </div>
                {s.on && <LiveDot size={4} />}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div data-testid="bottom-nav" style={{
        background: G.white, borderTop: `1px solid ${G.border}`, display: "flex",
        position: "sticky", bottom: 0, zIndex: 100, flexShrink: 0,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}>
        {([
          { id: "/", label: "NETWORK", icon: "network" },
          { id: "/archive", label: "ARCHIVE", icon: "archive" },
          { id: "/submit", label: "SUBMIT", icon: "submit" },
          { id: "/notifications", label: "ALERTS", icon: "alerts" },
          { id: "/leaderboard", label: "RANKS", icon: "ranks" },
          { id: "/profile", label: "PROFILE", icon: "profile" },
        ] as const).map(n => {
          const active = n.id === "/";
          const isSubmit = n.icon === "submit";
          const color = active ? G.teal : G.muted;
          return (
            <button key={n.id} data-testid={`nav-${n.label.toLowerCase()}`} onClick={() => { if (n.id !== "/") navigate(n.id); }}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                padding: "9px 0", flex: 1, border: "none", background: "none", cursor: "pointer",
                color, fontFamily: G.mono, transition: "color 0.15s",
              }}>
              <span style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {n.icon === "network" && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
                    <circle cx="12" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" />
                    <circle cx="18" cy="10" r="2" /><circle cx="6" cy="10" r="2" />
                    <line x1="12" y1="8" x2="6" y2="10" /><line x1="12" y1="8" x2="18" y2="10" />
                    <line x1="6" y1="12" x2="6" y2="16" /><line x1="18" y1="12" x2="18" y2="16" />
                  </svg>
                )}
                {n.icon === "archive" && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="4" rx="1" /><path d="M3 7v11a2 2 0 002 2h14a2 2 0 002-2V7" /><line x1="10" y1="12" x2="14" y2="12" />
                  </svg>
                )}
                {isSubmit && (
                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: G.teal, display: "flex", alignItems: "center", justifyContent: "center" }}>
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

      {spotlight && <Spotlight c={spotlight} onClose={() => setSpotlight(null)} />}
    </div>
  );
}
