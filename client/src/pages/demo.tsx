import React, { useState, useEffect, useCallback, useRef } from 'react';
import { G } from '@/lib/constants';

// ─── Design tokens ───────────────────────────────────────────────────────────
const navy   = G.navy;
const teal   = G.teal;
const gold   = G.gold;
const bg     = G.bg;
const warm   = G.warm;
const border = G.border;
const text   = G.text;
const muted  = G.muted;
const serif  = G.serif;
const mono   = G.mono;
const sans   = G.sans;
const panel  = G.panel;

// ─── Mock Screens ────────────────────────────────────────────────────────────

function PulseRing({ color = gold }: { color?: string }) {
  return (
    <div style={{
      position: 'absolute', inset: -4, borderRadius: '50%',
      border: `2px solid ${color}`,
      animation: 'atlas-ring 2s ease-in-out infinite',
      pointerEvents: 'none',
    }} />
  );
}

function Badge({ label, color = teal }: { label: string; color?: string }) {
  return (
    <span style={{
      fontFamily: mono, fontSize: 9, letterSpacing: '0.08em',
      color, border: `1px solid ${color}`, borderRadius: 3,
      padding: '2px 6px', textTransform: 'uppercase',
    }}>{label}</span>
  );
}

// Screen 1: Live Feed
function ScreenLiveFeed() {
  const cases = [
    { id: 'CX-0041', label: 'URGENT', labelColor: '#DC2626', title: '67F — progressive proximal muscle weakness, CK 4,200', tags: ['Myositis', 'Inflammatory'], votes: 12, time: '8 min ago' },
    { id: 'CX-0040', label: 'NEW', labelColor: teal, title: '34M — recurrent angioedema, no identifiable trigger', tags: ['HAE', 'Allergy'], votes: 7, time: '22 min ago' },
    { id: 'CX-0039', label: 'ACTIVE', labelColor: gold, title: '52F — bilateral visual field loss, optic disc pallor', tags: ['Neurology', 'Ophthalmology'], votes: 19, time: '1 hr ago' },
    { id: 'CX-0038', label: 'SOLVED', labelColor: '#16A34A', title: '28M — hyperpigmentation, fatigue, sodium 128', tags: ['Adrenal', 'Endocrine'], votes: 31, time: '3 hr ago' },
  ];
  return (
    <div style={{ height: '100%', background: bg, display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: sans }}>
      {/* Header */}
      <div style={{ background: navy, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>
          <circle cx="18" cy="10" r="2"/><circle cx="6" cy="10" r="2"/>
          <line x1="12" y1="8" x2="6" y2="10"/><line x1="12" y1="8" x2="18" y2="10"/>
          <line x1="6" y1="12" x2="6" y2="16"/><line x1="18" y1="12" x2="18" y2="16"/>
        </svg>
        <span style={{ fontFamily: serif, fontSize: 16, color: '#fff' }}>Cortexa Atlas</span>
        <span style={{ marginLeft: 'auto', fontFamily: mono, fontSize: 9, color: teal, letterSpacing: '0.1em' }}>LIVE FEED ● 4 ACTIVE</span>
      </div>
      {/* Cases */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {cases.map(c => (
          <div key={c.id} style={{
            background: '#fff', border: `1px solid ${border}`, borderRadius: 8,
            padding: '12px 14px', borderLeft: `3px solid ${c.labelColor}`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Badge label={c.label} color={c.labelColor} />
              <span style={{ fontFamily: mono, fontSize: 9, color: muted }}>{c.id}</span>
              <span style={{ marginLeft: 'auto', fontFamily: mono, fontSize: 9, color: muted }}>{c.time}</span>
            </div>
            <p style={{ fontFamily: sans, fontSize: 13, color: text, lineHeight: 1.5, margin: '0 0 8px', fontWeight: 500 }}>{c.title}</p>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {c.tags.map(t => (
                  <span key={t} style={{ fontFamily: mono, fontSize: 9, color: teal, background: `${teal}12`, padding: '2px 7px', borderRadius: 3 }}>{t}</span>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={muted} strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                <span style={{ fontFamily: mono, fontSize: 9, color: muted }}>{c.votes}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 2: DDx Generator
function ScreenDDxGenerator() {
  const ddx = [
    { rank: 1, dx: 'Dermatomyositis', prob: 72, evidence: 'CK elevation, proximal weakness, heliotrope rash', conf: '#16A34A' },
    { rank: 2, dx: 'Polymyositis', prob: 18, evidence: 'Symmetric proximal weakness, no rash component', conf: gold },
    { rank: 3, dx: 'Inclusion Body Myositis', prob: 6, evidence: 'Age-appropriate, distal involvement possible', conf: '#D97706' },
    { rank: 4, dx: 'Statin-Induced Myopathy', prob: 4, evidence: 'Rule out — confirm med history', conf: '#DC2626' },
  ];
  return (
    <div style={{ height: '100%', background: bg, display: 'flex', flexDirection: 'column', fontFamily: sans, overflow: 'hidden' }}>
      <div style={{ background: navy, padding: '12px 16px', flexShrink: 0 }}>
        <span style={{ fontFamily: mono, fontSize: 10, color: gold, letterSpacing: '0.1em' }}>DDX GENERATOR — AI ANALYSIS</span>
      </div>
      {/* Case context */}
      <div style={{ background: '#fff', borderBottom: `1px solid ${border}`, padding: '10px 16px', flexShrink: 0 }}>
        <p style={{ fontFamily: sans, fontSize: 12, color: text, margin: 0, lineHeight: 1.6 }}>
          <strong>67F</strong> · Progressive proximal weakness × 6 weeks · CK 4,200 U/L · ESR 68 · Heliotrope rash, Gottron papules · No statin use
        </p>
      </div>
      {/* DDx cards */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {ddx.map((d, i) => (
          <div key={i} style={{ background: '#fff', border: `1px solid ${border}`, borderRadius: 8, padding: '10px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <div style={{
                width: 22, height: 22, borderRadius: '50%', background: navy,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: mono, fontSize: 10, color: '#fff', fontWeight: 700, flexShrink: 0,
              }}>{d.rank}</div>
              <span style={{ fontFamily: sans, fontSize: 13, color: text, fontWeight: 600, flex: 1 }}>{d.dx}</span>
              <span style={{ fontFamily: mono, fontSize: 13, color: d.conf, fontWeight: 700 }}>{d.prob}%</span>
            </div>
            {/* Probability bar */}
            <div style={{ height: 4, background: border, borderRadius: 2, marginBottom: 6 }}>
              <div style={{ height: '100%', width: `${d.prob}%`, background: d.conf, borderRadius: 2, transition: 'width 0.8s' }} />
            </div>
            <p style={{ fontFamily: sans, fontSize: 11, color: muted, margin: 0, lineHeight: 1.5 }}>{d.evidence}</p>
          </div>
        ))}
        <div style={{ background: `${teal}10`, border: `1px solid ${teal}30`, borderRadius: 8, padding: '10px 14px' }}>
          <p style={{ fontFamily: mono, fontSize: 10, color: teal, margin: '0 0 4px', letterSpacing: '0.08em' }}>RECOMMENDED WORKUP</p>
          <p style={{ fontFamily: sans, fontSize: 11, color: text, margin: 0, lineHeight: 1.6 }}>
            MRI thighs · Anti-Jo-1 · Anti-Mi-2 · Skin biopsy · EMG/NCS · Chest CT (ILD screen)
          </p>
        </div>
      </div>
    </div>
  );
}

// Screen 3: Case Matching
function ScreenCaseMatching() {
  const matches = [
    { id: 'CX-0028', similarity: 94, title: '64F — inflammatory myopathy, CK 3,800', outcome: 'IV methylprednisolone → IVIG remission', institution: 'Cleveland Clinic', days: 18 },
    { id: 'CX-0019', similarity: 87, title: '71F — dermatomyositis + lung involvement', outcome: 'Azathioprine + prednisone taper', institution: 'Mayo Clinic', days: 31 },
    { id: 'CX-0011', similarity: 79, title: '58M — anti-Jo-1 positive myositis', outcome: 'Rituximab after steroid failure', institution: 'Johns Hopkins', days: 45 },
  ];
  return (
    <div style={{ height: '100%', background: bg, display: 'flex', flexDirection: 'column', fontFamily: sans, overflow: 'hidden' }}>
      <div style={{ background: navy, padding: '12px 16px', flexShrink: 0 }}>
        <span style={{ fontFamily: mono, fontSize: 10, color: gold, letterSpacing: '0.1em' }}>CASE MATCHING — SEMANTIC SIMILARITY</span>
      </div>
      <div style={{ padding: '10px 16px', background: '#fff', borderBottom: `1px solid ${border}`, flexShrink: 0 }}>
        <p style={{ fontFamily: mono, fontSize: 10, color: teal, margin: '0 0 2px', letterSpacing: '0.08em' }}>MATCHING AGAINST 12,400 RESOLVED CASES</p>
        <p style={{ fontFamily: sans, fontSize: 11, color: muted, margin: 0 }}>Embedding-based search · Specialty: Rheumatology / Neuromuscular</p>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {matches.map((m, i) => (
          <div key={i} style={{ background: '#fff', border: `1px solid ${border}`, borderRadius: 8, overflow: 'hidden' }}>
            <div style={{ background: i === 0 ? `${teal}08` : '#fff', padding: '10px 14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{
                  fontFamily: mono, fontSize: 11, color: '#fff', fontWeight: 700,
                  background: i === 0 ? teal : muted, borderRadius: 4, padding: '2px 8px',
                }}>{m.similarity}% match</span>
                <span style={{ fontFamily: mono, fontSize: 9, color: muted }}>{m.id}</span>
                <span style={{ marginLeft: 'auto', fontFamily: mono, fontSize: 9, color: muted }}>{m.institution}</span>
              </div>
              <p style={{ fontFamily: sans, fontSize: 12, color: text, margin: '0 0 6px', fontWeight: 500 }}>{m.title}</p>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={teal} strokeWidth="2" strokeLinecap="round" style={{ marginTop: 1, flexShrink: 0 }}><polyline points="20 6 9 17 4 12"/></svg>
                <p style={{ fontFamily: sans, fontSize: 11, color: teal, margin: 0, lineHeight: 1.5 }}>{m.outcome}</p>
              </div>
              <p style={{ fontFamily: mono, fontSize: 9, color: muted, margin: '4px 0 0', letterSpacing: '0.04em' }}>Resolved in {m.days} days</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 4: Outbreak Intelligence
function ScreenOutbreakIntelligence() {
  const alerts = [
    { region: 'Northeast US', condition: 'Unusual E. coli O157:H7 clustering', cases: 14, risk: 'HIGH', riskColor: '#DC2626', trend: '+6 in 48h' },
    { region: 'Gulf Coast', condition: 'Vibrio vulnificus — wound infections post-flooding', cases: 8, risk: 'MODERATE', riskColor: gold, trend: '+2 in 72h' },
    { region: 'Global', condition: 'Mpox clade Ib genomic signal', cases: 203, risk: 'WATCH', riskColor: teal, trend: 'Stable' },
  ];
  return (
    <div style={{ height: '100%', background: bg, display: 'flex', flexDirection: 'column', fontFamily: sans, overflow: 'hidden' }}>
      <div style={{ background: navy, padding: '12px 16px', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontFamily: mono, fontSize: 10, color: '#DC2626', letterSpacing: '0.1em' }}>◉ OUTBREAK INTELLIGENCE</span>
        <span style={{ marginLeft: 'auto', fontFamily: mono, fontSize: 9, color: muted }}>Updated 4 min ago</span>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {alerts.map((a, i) => (
          <div key={i} style={{ background: '#fff', border: `1px solid ${border}`, borderRadius: 8, padding: '12px 14px', borderLeft: `3px solid ${a.riskColor}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Badge label={a.risk} color={a.riskColor} />
              <span style={{ fontFamily: mono, fontSize: 9, color: muted }}>{a.region}</span>
              <span style={{ marginLeft: 'auto', fontFamily: mono, fontSize: 9, color: muted }}>{a.trend}</span>
            </div>
            <p style={{ fontFamily: sans, fontSize: 13, color: text, fontWeight: 500, margin: '0 0 6px', lineHeight: 1.5 }}>{a.condition}</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontFamily: mono, fontSize: 10, color: a.riskColor }}>{a.cases} reported cases</span>
            </div>
          </div>
        ))}
        {/* Heatmap placeholder */}
        <div style={{ background: panel, borderRadius: 8, padding: '14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontFamily: mono, fontSize: 9, color: teal, letterSpacing: '0.08em' }}>GEOGRAPHIC SIGNAL HEATMAP</span>
          <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {Array.from({ length: 40 }).map((_, i) => {
              const intensity = Math.random();
              const clr = intensity > 0.85 ? '#DC2626' : intensity > 0.6 ? gold : intensity > 0.35 ? teal : '#ffffff10';
              return <div key={i} style={{ width: 10, height: 10, borderRadius: 2, background: clr, opacity: 0.7 + intensity * 0.3 }} />;
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const DEMO_SCREENS: Record<string, React.ComponentType> = {
  live_feed: ScreenLiveFeed,
  ddx_generator: ScreenDDxGenerator,
  case_matching: ScreenCaseMatching,
  outbreak_intel: ScreenOutbreakIntelligence,
};

// ─── Demo Steps ──────────────────────────────────────────────────────────────
interface AtlasDemoStep {
  screenId: string;
  narration: string;
  annotation?: { text: string; position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' };
}

const ATLAS_DEMO: AtlasDemoStep[] = [
  {
    screenId: 'live_feed',
    narration: 'Cortexa Atlas is the clinical intelligence network for complex and rare disease — a living knowledge base built by specialists, for specialists.',
    annotation: { text: '4 active collaborative consults', position: 'top-right' },
  },
  {
    screenId: 'ddx_generator',
    narration: 'Describe the presentation and Atlas generates a ranked differential in seconds — embedding-based reasoning grounded in 12,400+ resolved specialist cases, not hallucinated output.',
    annotation: { text: 'Ranked by Bayesian probability', position: 'top-right' },
  },
  {
    screenId: 'case_matching',
    narration: 'Semantic case matching surfaces the most similar solved cases from your network — with outcomes, timelines, and treating institutions attached. The answer may already exist.',
    annotation: { text: '94% semantic similarity match', position: 'top-left' },
  },
  {
    screenId: 'outbreak_intel',
    narration: 'Outbreak Intelligence monitors epidemiological signals in real time — surfacing emerging clusters before they hit the news cycle. Early pattern recognition changes outcomes.',
    annotation: { text: 'Real-time geographic signal analysis', position: 'bottom-right' },
  },
];

// ─── Mini Demo Player (embedded, not full-screen) ─────────────────────────────
const AUTO_MS = 6000;

function AtlasDemoPlayer({ onWaitlist }: { onWaitlist: () => void }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);

  const step = ATLAS_DEMO[stepIndex];
  const isLast = stepIndex === ATLAS_DEMO.length - 1;
  const Screen = DEMO_SCREENS[step?.screenId];

  const goTo = useCallback((i: number) => {
    setStepIndex(i);
    setProgress(0);
    startRef.current = 0;
  }, []);

  const goNext = useCallback(() => {
    if (stepIndex < ATLAS_DEMO.length - 1) goTo(stepIndex + 1);
    else setAutoPlay(false);
  }, [stepIndex, goTo]);

  const goPrev = useCallback(() => {
    if (stepIndex > 0) goTo(stepIndex - 1);
  }, [stepIndex, goTo]);

  useEffect(() => {
    if (!autoPlay) return;
    cancelAnimationFrame(rafRef.current);
    const tick = (now: number) => {
      if (!startRef.current) startRef.current = now;
      const pct = Math.min((now - startRef.current) / AUTO_MS, 1);
      setProgress(pct);
      if (pct < 1) rafRef.current = requestAnimationFrame(tick);
      else goNext();
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [autoPlay, stepIndex, goNext]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goNext, goPrev]);

  return (
    <div style={{
      border: `1px solid ${border}`, borderRadius: 12, overflow: 'hidden',
      boxShadow: '0 20px 60px rgba(0,0,0,0.12)',
      display: 'flex', flexDirection: 'column',
      maxWidth: 480, width: '100%',
    }}>
      <style>{`
        @keyframes atlas-ring { 0%,100%{box-shadow:0 0 0 0 rgba(201,148,58,0.6)} 50%{box-shadow:0 0 0 6px rgba(201,148,58,0)} }
      `}</style>

      {/* Header */}
      <div style={{ background: navy, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>
          <circle cx="18" cy="10" r="2"/><circle cx="6" cy="10" r="2"/>
          <line x1="12" y1="8" x2="6" y2="10"/><line x1="12" y1="8" x2="18" y2="10"/>
          <line x1="6" y1="12" x2="6" y2="16"/><line x1="18" y1="12" x2="18" y2="16"/>
        </svg>
        <span style={{ fontFamily: serif, fontSize: 14, color: '#fff' }}>Cortexa Atlas</span>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => { setAutoPlay(p => !p); startRef.current = 0; setProgress(0); }}
            style={{
              fontFamily: mono, fontSize: 9, color: autoPlay ? gold : muted,
              background: 'none', border: `1px solid ${autoPlay ? gold : '#ffffff30'}`,
              borderRadius: 20, padding: '3px 10px', cursor: 'pointer',
            }}
          >
            {autoPlay ? '⏸ PAUSE' : '▶ PLAY'}
          </button>
        </div>
      </div>

      {/* Progress bar */}
      {autoPlay && (
        <div style={{ height: 2, background: '#ffffff15' }}>
          <div style={{ height: '100%', background: gold, width: `${progress * 100}%`, transition: 'none' }} />
        </div>
      )}

      {/* Screen area */}
      <div style={{ height: 380, background: bg, position: 'relative', overflow: 'hidden' }}>
        {Screen ? <Screen /> : null}

        {/* Annotation */}
        {step?.annotation && (
          <div style={{
            position: 'absolute',
            ...(step.annotation.position === 'top-left'     ? { top: 14, left: 14 }    : {}),
            ...(step.annotation.position === 'top-right'    ? { top: 14, right: 14 }   : {}),
            ...(step.annotation.position === 'bottom-left'  ? { bottom: 70, left: 14 } : {}),
            ...(step.annotation.position === 'bottom-right' ? { bottom: 70, right: 14 }: {}),
            background: `${gold}18`, border: `1px solid ${gold}`,
            borderRadius: 6, padding: '5px 10px',
            fontFamily: mono, fontSize: 9, color: gold, letterSpacing: '0.06em',
            animation: 'atlas-ring 2s ease-in-out infinite',
            maxWidth: 200, zIndex: 10,
          }}>
            ◆ {step.annotation.text}
          </div>
        )}

        {/* Step counter */}
        <div style={{
          position: 'absolute', top: 12, right: 12,
          background: 'rgba(0,0,0,0.55)', borderRadius: 20,
          padding: '3px 10px', fontFamily: mono, fontSize: 8, color: '#ffffff80', backdropFilter: 'blur(4px)',
        }}>
          {stepIndex + 1} / {ATLAS_DEMO.length}
        </div>
      </div>

      {/* Dots */}
      <div style={{ background: '#fff', borderTop: `1px solid ${border}`, padding: '8px', display: 'flex', justifyContent: 'center', gap: 5 }}>
        {ATLAS_DEMO.map((_, i) => (
          <button key={i} onClick={() => goTo(i)} style={{
            width: i === stepIndex ? 18 : 6, height: 6, borderRadius: 3,
            background: i === stepIndex ? teal : i < stepIndex ? `${teal}50` : border,
            border: 'none', cursor: 'pointer', padding: 0, transition: 'all 0.2s',
          }} />
        ))}
      </div>

      {/* Narration */}
      <div style={{ background: '#fff', borderTop: `1px solid ${border}`, padding: '14px 16px' }}>
        <p style={{ fontFamily: serif, fontSize: 14, fontStyle: 'italic', color: '#444', lineHeight: 1.65, margin: '0 0 12px', minHeight: 44 }}>
          "{step?.narration}"
        </p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            onClick={goPrev}
            disabled={stepIndex === 0}
            style={{
              fontFamily: mono, fontSize: 10, color: stepIndex === 0 ? muted : text,
              background: 'none', border: `1px solid ${stepIndex === 0 ? border : '#ccc'}`,
              borderRadius: 20, padding: '6px 16px', cursor: stepIndex === 0 ? 'default' : 'pointer',
              opacity: stepIndex === 0 ? 0.4 : 1,
            }}
          >
            ← BACK
          </button>
          {isLast ? (
            <button
              onClick={onWaitlist}
              style={{
                fontFamily: mono, fontSize: 10, color: '#fff',
                background: teal, border: 'none', borderRadius: 20,
                padding: '7px 22px', cursor: 'pointer', fontWeight: 600, letterSpacing: '0.06em',
              }}
            >
              JOIN WAITLIST →
            </button>
          ) : (
            <button
              onClick={goNext}
              style={{
                fontFamily: mono, fontSize: 10, color: '#fff',
                background: teal, border: 'none', borderRadius: 20,
                padding: '7px 22px', cursor: 'pointer', fontWeight: 600, letterSpacing: '0.06em',
              }}
            >
              NEXT →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Waitlist Modal ───────────────────────────────────────────────────────────
function WaitlistModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', organization: '', role: '' });
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('loading');
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, plan_interest: 'atlas_early_access' }),
      });
      if (!res.ok) throw new Error('Failed to submit');
      setStatus('success');
    } catch {
      setStatus('error');
      setError('Something went wrong. Please try again.');
    }
  };

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ background: '#fff', borderRadius: 10, padding: 28, width: '100%', maxWidth: 400, position: 'relative', borderTop: `3px solid ${teal}` }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 10, right: 12, background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: muted }}>×</button>
        {status === 'success' ? (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>◆</div>
            <h3 style={{ fontFamily: serif, fontSize: 22, color: text, marginBottom: 8, fontWeight: 400 }}>You're on the list</h3>
            <p style={{ fontFamily: sans, fontSize: 13, color: muted, lineHeight: 1.6 }}>We'll reach out when Atlas Early Access opens. Thank you.</p>
            <button onClick={onClose} style={{ marginTop: 20, fontFamily: mono, fontSize: 11, color: '#fff', background: teal, border: 'none', borderRadius: 20, padding: '8px 24px', cursor: 'pointer' }}>Done</button>
          </div>
        ) : (
          <>
            <h3 style={{ fontFamily: serif, fontSize: 22, color: text, marginBottom: 4, fontWeight: 400 }}>Join Atlas Early Access</h3>
            <p style={{ fontFamily: sans, fontSize: 13, color: muted, lineHeight: 1.6, marginBottom: 20 }}>
              Clinical intelligence for complex and rare disease — be first in.
            </p>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { placeholder: 'Full name *', key: 'name', type: 'text', required: true },
                { placeholder: 'Work email *', key: 'email', type: 'email', required: true },
                { placeholder: 'Institution / Organization', key: 'organization', type: 'text', required: false },
                { placeholder: 'Specialty / Role', key: 'role', type: 'text', required: false },
              ].map(f => (
                <input
                  key={f.key}
                  type={f.type}
                  required={f.required}
                  placeholder={f.placeholder}
                  value={(form as any)[f.key]}
                  onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                  style={{ fontFamily: sans, fontSize: 13, color: text, background: warm, border: `1px solid ${border}`, borderRadius: 6, padding: '9px 12px', outline: 'none' }}
                />
              ))}
              {status === 'error' && <p style={{ fontFamily: sans, fontSize: 12, color: '#DC2626', margin: 0 }}>{error}</p>}
              <button
                type="submit"
                disabled={status === 'loading'}
                style={{ fontFamily: mono, fontSize: 11, color: '#fff', background: teal, border: 'none', borderRadius: 6, padding: '11px 0', cursor: 'pointer', fontWeight: 600, opacity: status === 'loading' ? 0.7 : 1, marginTop: 4 }}
              >
                {status === 'loading' ? 'Submitting…' : 'Join Waitlist'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Demo Page ────────────────────────────────────────────────────────────────
export default function DemoPage() {
  const [waitlistOpen, setWaitlistOpen] = useState(false);

  const features = [
    { icon: '◈', title: 'Collaborative Consult Rooms', desc: 'Real-time multi-specialist discussion on active complex cases — with voting, differential ranking, and outcome tracking.' },
    { icon: '◉', title: 'AI-Powered DDx Generator', desc: 'Embedding-based differential diagnosis ranked by probability — grounded in 12,400+ specialist-resolved cases, not LLM guesswork.' },
    { icon: '◇', title: 'Semantic Case Matching', desc: 'Find the most similar solved cases in the network by presentation, not keywords. Outcomes, timelines, and treating institutions included.' },
    { icon: '▲', title: 'Outbreak Intelligence', desc: 'Real-time epidemiological signal monitoring. Emerging clusters surface before they hit the news cycle — so you can act, not react.' },
  ];

  return (
    <div style={{ background: bg, minHeight: '100dvh', fontFamily: sans }}>
      {/* Nav */}
      <nav style={{ background: navy, padding: '14px 24px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={gold} strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>
          <circle cx="18" cy="10" r="2"/><circle cx="6" cy="10" r="2"/>
          <line x1="12" y1="8" x2="6" y2="10"/><line x1="12" y1="8" x2="18" y2="10"/>
          <line x1="6" y1="12" x2="6" y2="16"/><line x1="18" y1="12" x2="18" y2="16"/>
        </svg>
        <span style={{ fontFamily: serif, fontSize: 18, color: '#fff' }}>Cortexa Atlas</span>
        <span style={{ fontFamily: mono, fontSize: 9, color: teal, letterSpacing: '0.1em', marginLeft: 4 }}>DEMO</span>
        <button
          onClick={() => setWaitlistOpen(true)}
          style={{ marginLeft: 'auto', fontFamily: mono, fontSize: 10, color: navy, background: gold, border: 'none', borderRadius: 20, padding: '7px 20px', cursor: 'pointer', fontWeight: 600, letterSpacing: '0.06em' }}
        >
          JOIN WAITLIST
        </button>
      </nav>

      {/* Hero */}
      <div style={{ background: navy, padding: 'clamp(48px, 8vw, 80px) 24px', textAlign: 'center' }}>
        <p style={{ fontFamily: mono, fontSize: 11, color: teal, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 20 }}>
          Clinical Intelligence for Complex & Rare Disease
        </p>
        <h1 style={{ fontFamily: serif, fontSize: 'clamp(28px, 5vw, 52px)', color: '#fff', fontWeight: 400, lineHeight: 1.2, maxWidth: 720, margin: '0 auto 20px' }}>
          The knowledge network for cases without easy answers.
        </h1>
        <p style={{ fontFamily: sans, fontSize: 'clamp(14px, 2vw, 17px)', color: '#ffffffaa', lineHeight: 1.7, maxWidth: 540, margin: '0 auto 32px', fontWeight: 300 }}>
          Cortexa Atlas connects specialists on rare and diagnostically challenging cases — with AI-powered differential generation, semantic case matching, and real-time outbreak intelligence.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <button
            onClick={() => setWaitlistOpen(true)}
            style={{
              fontFamily: mono, fontSize: 11, color: navy, background: gold, border: 'none',
              borderRadius: 20, padding: '12px 32px', cursor: 'pointer', fontWeight: 600, letterSpacing: '0.08em',
              boxShadow: `0 0 30px ${gold}40`,
            }}
          >
            JOIN WAITLIST →
          </button>
          <a
            href="#demo"
            style={{
              fontFamily: mono, fontSize: 11, color: '#ffffffcc', background: 'none',
              border: '1px solid #ffffff30', borderRadius: 20, padding: '12px 28px', cursor: 'pointer',
              letterSpacing: '0.08em', textDecoration: 'none',
            }}
          >
            SEE IT IN ACTION ↓
          </a>
        </div>
      </div>

      {/* Stats bar */}
      <div style={{ background: warm, borderBottom: `1px solid ${border}`, padding: '16px 24px' }}>
        <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px 48px' }}>
          {[
            { n: '12,400+', label: 'Resolved Cases' },
            { n: '340+', label: 'Specialist Contributors' },
            { n: '87%', label: 'Diagnostic Accuracy' },
            { n: '48 hrs', label: 'Avg. Time to Dx Pivot' },
          ].map(s => (
            <div key={s.label} style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: serif, fontSize: 22, color: teal, marginBottom: 2 }}>{s.n}</div>
              <div style={{ fontFamily: mono, fontSize: 9, color: muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Demo section */}
      <div id="demo" style={{ maxWidth: 960, margin: '0 auto', padding: 'clamp(40px, 6vw, 64px) 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <p style={{ fontFamily: mono, fontSize: 10, color: teal, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 12 }}>Interactive Demo</p>
          <h2 style={{ fontFamily: serif, fontSize: 'clamp(22px, 3.5vw, 36px)', color: text, fontWeight: 400, lineHeight: 1.3, marginBottom: 12 }}>
            See Atlas in action — no login required.
          </h2>
          <p style={{ fontFamily: sans, fontSize: 14, color: muted, lineHeight: 1.7, maxWidth: 480, margin: '0 auto' }}>
            Walk through the four core capabilities that make Atlas the only specialist-grade clinical intelligence platform.
          </p>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <AtlasDemoPlayer onWaitlist={() => setWaitlistOpen(true)} />
        </div>
      </div>

      {/* Feature grid */}
      <div style={{ background: warm, borderTop: `1px solid ${border}`, borderBottom: `1px solid ${border}` }}>
        <div style={{ maxWidth: 960, margin: '0 auto', padding: 'clamp(40px, 6vw, 64px) 24px' }}>
          <p style={{ fontFamily: mono, fontSize: 10, color: teal, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 32, textAlign: 'center' }}>Core Capabilities</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20 }}>
            {features.map(f => (
              <div key={f.title} style={{ background: '#fff', border: `1px solid ${border}`, borderRadius: 8, padding: '18px 20px' }}>
                <div style={{ fontFamily: mono, fontSize: 20, color: teal, marginBottom: 10 }}>{f.icon}</div>
                <h3 style={{ fontFamily: serif, fontSize: 16, color: text, fontWeight: 400, marginBottom: 8, lineHeight: 1.3 }}>{f.title}</h3>
                <p style={{ fontFamily: sans, fontSize: 12, color: muted, lineHeight: 1.6, margin: 0, fontWeight: 300 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA strip */}
      <div style={{ background: navy, padding: 'clamp(40px, 6vw, 60px) 24px', textAlign: 'center' }}>
        <h2 style={{ fontFamily: serif, fontSize: 'clamp(22px, 3.5vw, 36px)', color: '#fff', fontWeight: 400, marginBottom: 12 }}>
          Ready to bring Atlas to your institution?
        </h2>
        <p style={{ fontFamily: sans, fontSize: 14, color: '#ffffffaa', lineHeight: 1.7, maxWidth: 440, margin: '0 auto 28px', fontWeight: 300 }}>
          We're in closed beta, onboarding specialty departments and academic medical centers. Request early access today.
        </p>
        <button
          onClick={() => setWaitlistOpen(true)}
          style={{
            fontFamily: mono, fontSize: 11, color: navy, background: gold, border: 'none',
            borderRadius: 20, padding: '13px 36px', cursor: 'pointer', fontWeight: 600, letterSpacing: '0.08em',
            boxShadow: `0 0 30px ${gold}40`,
          }}
        >
          JOIN THE WAITLIST →
        </button>
      </div>

      {/* Footer */}
      <footer style={{ background: navy, borderTop: `1px solid #ffffff10`, padding: '20px 24px', textAlign: 'center' }}>
        <p style={{ fontFamily: mono, fontSize: 10, color: muted, letterSpacing: '0.06em' }}>
          © {new Date().getFullYear()} Cortexa Health Systems · For clinical decision support only · Not a substitute for clinical judgment
        </p>
      </footer>

      {waitlistOpen && <WaitlistModal onClose={() => setWaitlistOpen(false)} />}
    </div>
  );
}
