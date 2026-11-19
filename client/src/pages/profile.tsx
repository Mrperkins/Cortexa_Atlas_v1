import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { G, getTierInfo, TIER_INFO } from "@/lib/constants";
import { Avatar, Pill, Spinner, SectionLabel, TierBadge } from "@/components/syndex-ui";
import type { UserProfile, Case, CaseStudy, ActivityItem, Achievement, PointBreakdown } from "@shared/schema";
import { ArrowLeft, ExternalLink, Clock, Zap, BookOpen, MessageSquare, Users, Target, Award, Lock, ChevronRight, Pencil, X, Check } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type TabId = "cases" | "contributions" | "studies" | "activity";

function ProfileHeader({ profile }: { profile: UserProfile }) {
  const c = profile.clinician;

  return (
    <div
      data-testid="profile-header"
      style={{
        background: G.navy,
        padding: "24px 18px 20px",
        borderRadius: "0 0 16px 16px",
      }}
    >
      <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 16 }}>
        <Avatar initials={c.initials} size={64} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            data-testid="text-profile-name"
            style={{ fontFamily: G.serif, fontSize: 22, color: G.white, lineHeight: 1.15, marginBottom: 4 }}
          >
            {c.name}
          </div>
          <div style={{ fontFamily: G.sans, fontSize: 13, color: `${G.white}99`, marginBottom: 6 }}>
            {c.specialty} -- {c.country}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <TierBadge tier={c.tier} />
            <span
              data-testid="text-member-since"
              style={{ fontFamily: G.mono, fontSize: 9, color: `${G.white}60`, letterSpacing: "0.08em" }}
            >
              SINCE {profile.memberSince.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
          <span style={{ fontFamily: G.mono, fontSize: 9, color: `${G.white}70`, letterSpacing: "0.1em" }}>REPUTATION</span>
          <span style={{ fontFamily: G.serif, fontSize: 20, color: G.gold, lineHeight: 1 }}>{c.reputationScore == null ? "Unknown" : c.reputationScore.toLocaleString()}</span>
        </div>
        {profile.nextTier && <div style={{ height: 4, background: `${G.white}15`, borderRadius: 2, overflow: "hidden" }}>
          <div
            data-testid="progress-reputation"
            style={{
              height: "100%",
              width: `${profile.nextTier?.progress || 100}%`,
              background: `linear-gradient(90deg, ${G.teal}, ${G.gold})`,
              borderRadius: 2,
              transition: "width 1s ease",
            }}
          />
        </div>}
        {profile.nextTier && (
          <div style={{ fontFamily: G.mono, fontSize: 8, color: `${G.white}50`, marginTop: 4, letterSpacing: "0.06em" }}>
            {profile.nextTier.progress}% to {profile.nextTier.name} -- {profile.nextTier.requirement}
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        {profile.leaderboardRanks.diagnostic && (
          <RankChip label="DIAGNOSTIC" rank={profile.leaderboardRanks.diagnostic} />
        )}
        {profile.leaderboardRanks.responder && (
          <RankChip label="RESPONDER" rank={profile.leaderboardRanks.responder} />
        )}
        {profile.leaderboardRanks.regional && (
          <RankChip label="REGIONAL" rank={profile.leaderboardRanks.regional} />
        )}
      </div>
    </div>
  );
}

interface EditFormData {
  displayName: string;
  specialty: string;
  country: string;
  institution: string;
  bio: string;
  responseTimeGoal: string;
}

function EditProfileForm({ profile, onClose }: { profile: UserProfile; onClose: () => void }) {
  const { toast } = useToast();
  const [form, setForm] = useState<EditFormData>({
    displayName: profile.clinician.name,
    specialty: profile.clinician.specialty,
    country: profile.clinician.country,
    institution: profile.institution || "",
    bio: profile.bio || "",
    responseTimeGoal: profile.responseTimeGoal ?? "",
  });

  const mutation = useMutation({
    mutationFn: async (data: EditFormData) => {
      const res = await apiRequest("PUT", "/api/profile", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      toast({ title: "Profile updated", description: "Your changes have been saved." });
      onClose();
    },
    onError: (err: any) => {
      toast({ title: "Save failed", description: err.message || "Please try again.", variant: "destructive" });
    },
  });

  const handleChange = (field: keyof EditFormData, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const inputStyle = {
    width: "100%",
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.15)",
    borderRadius: 8,
    padding: "10px 12px",
    fontFamily: G.sans,
    fontSize: 14,
    color: G.white,
    outline: "none",
  } as const;

  const labelStyle = {
    fontFamily: G.mono,
    fontSize: 8,
    letterSpacing: "0.14em",
    color: `${G.white}70`,
    marginBottom: 6,
    display: "block",
  } as const;

  return (
    <div data-testid="edit-profile-form" style={{ background: G.navy, padding: "20px 18px 24px", borderRadius: "0 0 16px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <span style={{ fontFamily: G.serif, fontSize: 20, color: G.white }}>Edit Profile</span>
        <button data-testid="button-cancel-edit" onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: `${G.white}70`, padding: 4 }}>
          <X size={18} />
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <label style={labelStyle}>DISPLAY NAME</label>
          <input
            data-testid="input-display-name"
            value={form.displayName}
            onChange={e => handleChange("displayName", e.target.value)}
            style={inputStyle}
            placeholder="Your name"
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <label style={labelStyle}>SPECIALTY</label>
            <input
              data-testid="input-specialty"
              value={form.specialty}
              onChange={e => handleChange("specialty", e.target.value)}
              style={inputStyle}
              placeholder="e.g. Neurology"
            />
          </div>
          <div>
            <label style={labelStyle}>COUNTRY</label>
            <input
              data-testid="input-country"
              value={form.country}
              onChange={e => handleChange("country", e.target.value)}
              style={inputStyle}
              placeholder="e.g. SG"
            />
          </div>
        </div>

        <div>
          <label style={labelStyle}>INSTITUTION / AFFILIATION</label>
          <input
            data-testid="input-institution"
            value={form.institution}
            onChange={e => handleChange("institution", e.target.value)}
            style={inputStyle}
            placeholder="e.g. Johns Hopkins, WHO, Independent"
          />
        </div>

        <div>
          <label style={labelStyle}>BIO</label>
          <textarea
            data-testid="input-bio"
            value={form.bio}
            onChange={e => handleChange("bio", e.target.value)}
            rows={3}
            style={{ ...inputStyle, resize: "vertical", lineHeight: 1.55 }}
            placeholder="Brief clinical background or research focus..."
          />
        </div>

        <div>
          <label style={labelStyle}>RESPONSE TIME GOAL</label>
          <input
            data-testid="input-response-time"
            value={form.responseTimeGoal}
            onChange={e => handleChange("responseTimeGoal", e.target.value)}
            style={inputStyle}
            placeholder="e.g. within 20 minutes"
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
        <button
          data-testid="button-cancel-edit-bottom"
          onClick={onClose}
          style={{
            flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 8, padding: "11px 0", fontFamily: G.mono, fontSize: 10, fontWeight: 700,
            letterSpacing: "0.1em", color: `${G.white}80`, cursor: "pointer",
          }}
        >
          CANCEL
        </button>
        <button
          data-testid="button-save-profile"
          onClick={() => mutation.mutate(form)}
          disabled={mutation.isPending}
          style={{
            flex: 1, background: G.teal, border: "none",
            borderRadius: 8, padding: "11px 0", fontFamily: G.mono, fontSize: 10, fontWeight: 700,
            letterSpacing: "0.1em", color: G.white, cursor: mutation.isPending ? "wait" : "pointer",
            opacity: mutation.isPending ? 0.7 : 1,
          }}
        >
          {mutation.isPending ? "SAVING..." : "SAVE CHANGES"}
        </button>
      </div>
    </div>
  );
}

function RankChip({ label, rank }: { label: string; rank: number }) {
  return (
    <div
      data-testid={`rank-chip-${label.toLowerCase()}`}
      style={{
        fontFamily: G.mono,
        fontSize: 9,
        color: G.gold,
        background: `${G.gold}15`,
        border: `1px solid ${G.gold}30`,
        borderRadius: 4,
        padding: "3px 8px",
        letterSpacing: "0.08em",
        fontWeight: 700,
      }}
    >
      #{rank} {label}
    </div>
  );
}

function StatsGrid({ profile }: { profile: UserProfile }) {
  const stats = [
    { label: "CASES CONTRIBUTED", value: profile.stats.casesContributed, color: G.teal, icon: <Users size={14} /> },
    { label: "PIVOTS CONFIRMED", value: profile.clinician.pivots, color: G.gold, icon: <Target size={14} /> },
    { label: "AVG RESPONSE", value: profile.stats.avgResponseTime, color: G.cyan, icon: <Clock size={14} /> },
    { label: "OPEN CASES", value: profile.stats.openCasesActive, color: G.amber, icon: <Zap size={14} /> },
  ];

  return (
    <div
      data-testid="stats-grid"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 10,
        padding: "0 18px",
        marginTop: -10,
      }}
    >
      {stats.map((s, i) => (
        <div
          key={i}
          data-testid={`profile-stat-${i}`}
          style={{
            background: G.white,
            border: `1px solid ${G.border}`,
            borderRadius: 10,
            padding: "12px 12px 10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 8 }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontFamily: G.mono, fontSize: 7, color: G.muted, letterSpacing: "0.12em" }}>{s.label}</span>
          </div>
          <div style={{ fontFamily: G.serif, fontSize: 26, color: G.text, lineHeight: 1 }}>
            {typeof s.value === "number" ? s.value : s.value}
          </div>
        </div>
      ))}
    </div>
  );
}

function TabRow({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  const tabs: { id: TabId; label: string }[] = [
    { id: "contributions", label: "CONTRIBUTIONS" },
    { id: "cases", label: "MY CASES" },
    { id: "studies", label: "STUDIES" },
    { id: "activity", label: "ACTIVITY" },
  ];

  return (
    <div
      data-testid="profile-tabs"
      style={{
        display: "flex",
        borderBottom: `1px solid ${G.border}`,
        margin: "0 18px",
        gap: 0,
      }}
    >
      {tabs.map(t => (
        <button
          key={t.id}
          data-testid={`tab-${t.id}`}
          onClick={() => onChange(t.id)}
          style={{
            flex: 1,
            fontFamily: G.mono,
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: "0.1em",
            color: active === t.id ? G.teal : G.muted,
            background: "none",
            border: "none",
            borderBottom: active === t.id ? `2px solid ${G.teal}` : "2px solid transparent",
            padding: "10px 4px",
            cursor: "pointer",
            transition: "all 0.15s",
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function ContributionsTab({ cases, navigate }: { cases: Case[]; navigate: (p: string) => void }) {
  if (cases.length === 0) {
    return <EmptyState message="No contributions yet" />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {cases.map(c => (
        <button
          key={c.id}
          data-testid={`contribution-case-${c.id}`}
          onClick={() => navigate(`/case/${c.id}`)}
          style={{
            background: G.white,
            border: `1px solid ${G.border}`,
            borderRadius: 10,
            padding: "12px 14px",
            cursor: "pointer",
            textAlign: "left",
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            width: "100%",
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <span style={{ fontFamily: G.mono, fontSize: 11, fontWeight: 700, color: G.text }}>{c.id}</span>
              <span style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{c.flag}</span>
              <Pill label={c.resolved ? "RESOLVED" : "OPEN"} type={c.resolved ? "resolved" : "open"} small />
            </div>
            <div style={{ fontFamily: G.sans, fontSize: 12, color: G.text, lineHeight: 1.4, marginBottom: 4 }}>
              {c.symptoms}
            </div>
            {c.dx && (
              <div style={{ fontFamily: G.mono, fontSize: 9, color: G.teal, letterSpacing: "0.06em" }}>
                Dx: {c.dx}
              </div>
            )}
            {c.aiNote && (
              <div style={{ fontFamily: G.mono, fontSize: 9, color: G.amber, letterSpacing: "0.06em" }}>
                {c.aiNote}
              </div>
            )}
          </div>
          <ChevronRight size={16} color={G.muted} style={{ flexShrink: 0, marginTop: 2 }} />
        </button>
      ))}
    </div>
  );
}

function MyCasesTab({ navigate }: { navigate: (p: string) => void }) {
  return (
    <div
      data-testid="empty-my-cases"
      style={{
        background: G.white,
        border: `1px solid ${G.border}`,
        borderRadius: 10,
        padding: "32px 18px",
        textAlign: "center",
      }}
    >
      <div style={{ fontFamily: G.sans, fontSize: 14, color: G.text, marginBottom: 6 }}>No cases submitted yet</div>
      <div style={{ fontFamily: G.sans, fontSize: 12, color: G.muted, marginBottom: 16 }}>
        Submit your first case to contribute to the global intelligence mesh
      </div>
      <button
        data-testid="button-submit-case"
        onClick={() => navigate("/ddx")}
        style={{
          fontFamily: G.mono,
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: "0.1em",
          color: G.white,
          background: G.teal,
          border: "none",
          borderRadius: 6,
          padding: "10px 20px",
          cursor: "pointer",
        }}
      >
        SUBMIT CASE
      </button>
    </div>
  );
}

function StudiesTab({ studies, navigate }: { studies: CaseStudy[]; navigate: (p: string) => void }) {
  if (studies.length === 0) {
    return (
      <div
        data-testid="empty-studies"
        style={{
          background: G.white,
          border: `1px solid ${G.border}`,
          borderRadius: 10,
          padding: "32px 18px",
          textAlign: "center",
        }}
      >
        <div style={{ fontFamily: G.sans, fontSize: 14, color: G.text, marginBottom: 6 }}>No case studies published</div>
        <div style={{ fontFamily: G.sans, fontSize: 12, color: G.muted, marginBottom: 16 }}>
          Publish resolved cases as case studies to share clinical pearls with the community
        </div>
        <button
          data-testid="button-browse-studies"
          onClick={() => navigate("/case-studies")}
          style={{
            fontFamily: G.mono,
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.1em",
            color: G.teal,
            background: `${G.teal}12`,
            border: `1px solid ${G.teal}40`,
            borderRadius: 6,
            padding: "10px 20px",
            cursor: "pointer",
          }}
        >
          BROWSE LIBRARY
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {studies.map(s => (
        <div
          key={s.id}
          data-testid={`study-card-${s.id}`}
          style={{
            background: G.white,
            border: `1px solid ${G.border}`,
            borderRadius: 10,
            padding: "12px 14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <span style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: G.text }}>{s.id}</span>
            <Pill label={s.specialty} type="teal" small />
          </div>
          <div style={{ fontFamily: G.serif, fontSize: 14, color: G.text, lineHeight: 1.3, marginBottom: 4 }}>
            {s.title}
          </div>
          <div style={{ fontFamily: G.mono, fontSize: 9, color: G.muted }}>{s.date}</div>
        </div>
      ))}
    </div>
  );
}

function ActivityIcon({ type }: { type: ActivityItem["type"] }) {
  const iconMap: Record<string, { bg: string; color: string; icon: JSX.Element }> = {
    contributed: { bg: `${G.teal}15`, color: G.teal, icon: <Users size={14} /> },
    cracked: { bg: `${G.gold}15`, color: G.gold, icon: <Target size={14} /> },
    study_published: { bg: `${G.blue}15`, color: G.blue, icon: <BookOpen size={14} /> },
    consult: { bg: `${G.cyan}15`, color: G.cyan, icon: <MessageSquare size={14} /> },
    outcome_closed: { bg: `${G.green}15`, color: G.green, icon: <Award size={14} /> },
    seen_this: { bg: `${G.amber}15`, color: G.amber, icon: <Zap size={14} /> },
    joined: { bg: `${G.navy}15`, color: G.navy, icon: <ExternalLink size={14} /> },
  };
  const item = iconMap[type] || iconMap.contributed;

  return (
    <div
      style={{
        width: 32,
        height: 32,
        borderRadius: 8,
        background: item.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        color: item.color,
      }}
    >
      {item.icon}
    </div>
  );
}

function ActivityTab({ activity, navigate }: { activity: ActivityItem[]; navigate: (p: string) => void }) {
  if (activity.length === 0) {
    return <EmptyState message="No activity recorded" />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      {activity.map((a, i) => (
        <button
          key={a.id}
          data-testid={`activity-item-${a.id}`}
          onClick={() => a.caseId && navigate(`/case/${a.caseId}`)}
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            padding: "10px 0",
            borderBottom: i < activity.length - 1 ? `1px solid ${G.border}` : "none",
            background: "none",
            border: i < activity.length - 1 ? undefined : "none",
            borderLeft: "none",
            borderRight: "none",
            borderTop: "none",
            cursor: a.caseId ? "pointer" : "default",
            textAlign: "left",
            width: "100%",
          }}
        >
          <ActivityIcon type={a.type} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: G.sans, fontSize: 12, color: G.text, lineHeight: 1.4, marginBottom: 2 }}>
              {a.title}
            </div>
            <div style={{ fontFamily: G.sans, fontSize: 11, color: G.muted, lineHeight: 1.3 }}>
              {a.subtitle}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2, flexShrink: 0 }}>
            <span style={{ fontFamily: G.mono, fontSize: 8, color: G.muted, letterSpacing: "0.06em" }}>{a.timestamp}</span>
            {a.points && (
              <span style={{ fontFamily: G.mono, fontSize: 9, color: G.gold, fontWeight: 700, letterSpacing: "0.06em" }}>
                +{a.points}
              </span>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div style={{ padding: "32px 18px", textAlign: "center" }}>
      <div style={{ fontFamily: G.sans, fontSize: 13, color: G.muted }}>{message}</div>
    </div>
  );
}

function AchievementsSection({ achievements }: { achievements: Achievement[] }) {
  const unlocked = achievements.filter(a => a.unlocked);
  const locked = achievements.filter(a => !a.unlocked);

  const categoryColors: Record<string, string> = {
    diagnostic: G.teal,
    collaboration: G.cyan,
    speed: G.gold,
    milestone: G.blue,
  };

  return (
    <div style={{ padding: "0 18px" }}>
      <SectionLabel text="ACHIEVEMENTS" />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {unlocked.map(a => (
          <div
            key={a.id}
            data-testid={`achievement-${a.id}`}
            style={{
              background: G.white,
              border: `1px solid ${categoryColors[a.category]}40`,
              borderRadius: 10,
              padding: "10px 12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
              <Award size={14} color={categoryColors[a.category]} />
              <span style={{ fontFamily: G.mono, fontSize: 9, fontWeight: 700, color: categoryColors[a.category], letterSpacing: "0.06em" }}>
                {a.name.toUpperCase()}
              </span>
            </div>
            <div style={{ fontFamily: G.sans, fontSize: 10, color: G.muted, lineHeight: 1.4 }}>
              {a.description}
            </div>
          </div>
        ))}
        {locked.map(a => (
          <div
            key={a.id}
            data-testid={`achievement-locked-${a.id}`}
            style={{
              background: `${G.bg}`,
              border: `1px solid ${G.border}`,
              borderRadius: 10,
              padding: "10px 12px",
              opacity: 0.55,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
              <Lock size={12} color={G.muted} />
              <span style={{ fontFamily: G.mono, fontSize: 9, fontWeight: 700, color: G.muted, letterSpacing: "0.06em" }}>
                {a.name.toUpperCase()}
              </span>
            </div>
            <div style={{ fontFamily: G.sans, fontSize: 10, color: G.muted, lineHeight: 1.4 }}>
              {a.description}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PointsBreakdown({ breakdown, total }: { breakdown: PointBreakdown[]; total: number }) {
  return (
    <div style={{ padding: "0 18px" }}>
      <div
        data-testid="points-breakdown"
        style={{
          background: G.navy,
          borderRadius: 12,
          padding: "16px",
          overflow: "hidden",
        }}
      >
        <div style={{
          fontFamily: G.mono,
          fontSize: 9,
          color: `${G.white}60`,
          letterSpacing: "0.12em",
          fontWeight: 700,
          marginBottom: 12,
        }}>
          REPUTATION BREAKDOWN
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {breakdown.filter(b => b.total > 0).map((b, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: G.sans, fontSize: 12, color: `${G.white}90` }}>{b.source}</div>
                <div style={{ fontFamily: G.mono, fontSize: 8, color: `${G.white}45` }}>
                  {b.pointsPerAction} pts x {b.count}
                </div>
              </div>
              <span style={{ fontFamily: G.serif, fontSize: 16, color: G.gold }}>{b.total.toLocaleString()}</span>
            </div>
          ))}
        </div>

        <div style={{
          borderTop: `1px solid ${G.white}15`,
          marginTop: 12,
          paddingTop: 10,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
        }}>
          <span style={{ fontFamily: G.mono, fontSize: 9, color: `${G.white}60`, letterSpacing: "0.1em", fontWeight: 700 }}>TOTAL</span>
          <span style={{ fontFamily: G.serif, fontSize: 22, color: G.gold }}>{total.toLocaleString()}</span>
        </div>

        <div style={{
          fontFamily: G.mono,
          fontSize: 8,
          color: `${G.white}35`,
          letterSpacing: "0.06em",
          marginTop: 8,
          textAlign: "center",
        }}>
          VISIBLE ONLY TO YOU
        </div>
      </div>
    </div>
  );
}

function TierLadder({ currentTier }: { currentTier: number }) {
  return (
    <div style={{ padding: "0 18px" }}>
      <SectionLabel text="TIER PROGRESSION" />
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {TIER_INFO.map(t => {
          const isCurrent = t.tier === currentTier;
          const isAbove = t.tier > currentTier;
          return (
            <div
              key={t.tier}
              data-testid={`tier-row-${t.tier}`}
              style={{
                background: isCurrent ? G.white : isAbove ? `${G.bg}` : G.white,
                border: isCurrent ? `1.5px solid ${t.color}` : `1px solid ${G.border}`,
                borderRadius: 8,
                padding: "8px 12px",
                opacity: isAbove ? 0.5 : 1,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div style={{
                fontFamily: G.mono,
                fontSize: 10,
                fontWeight: 700,
                color: t.color,
                minWidth: 18,
              }}>
                T{t.tier}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontFamily: G.mono, fontSize: 10, fontWeight: 700, color: isCurrent ? G.text : G.muted, letterSpacing: "0.06em" }}>
                    {t.name.toUpperCase()}
                  </span>
                  <span style={{ fontFamily: G.mono, fontSize: 10, color: t.color, letterSpacing: "0.05em" }}>
                    {t.diamonds}
                  </span>
                </div>
                <div style={{ fontFamily: G.sans, fontSize: 10, color: G.muted, marginTop: 1 }}>
                  {t.desc}
                </div>
              </div>
              {isCurrent && (
                <span style={{
                  fontFamily: G.mono,
                  fontSize: 8,
                  fontWeight: 700,
                  color: G.white,
                  background: t.color,
                  borderRadius: 4,
                  padding: "2px 6px",
                  letterSpacing: "0.08em",
                  flexShrink: 0,
                }}>
                  YOU
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Profile() {
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<TabId>("contributions");
  const [editing, setEditing] = useState(false);

  const { data: profile, isLoading } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
  });

  if (isLoading || !profile) {
    return (
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 40 }}>
        <Spinner />
      </div>
    );
  }

  return (
    <div data-testid="profile-page" style={{ flex: 1, overflowY: "auto", paddingBottom: 80 }}>
      <div style={{ padding: "12px 18px 0", position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button
          data-testid="button-back"
          onClick={() => navigate("/")}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontFamily: G.mono,
            fontSize: 10,
            color: G.muted,
            letterSpacing: "0.08em",
            padding: 0,
          }}
        >
          <ArrowLeft size={14} />
          BACK
        </button>
        {!editing && (
          <button
            data-testid="button-edit-profile"
            onClick={() => setEditing(true)}
            style={{
              background: "none",
              border: `1px solid ${G.border}`,
              borderRadius: 6,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontFamily: G.mono,
              fontSize: 9,
              fontWeight: 700,
              color: G.teal,
              letterSpacing: "0.1em",
              padding: "5px 10px",
            }}
          >
            <Pencil size={11} />
            EDIT
          </button>
        )}
      </div>

      {editing ? (
        <EditProfileForm profile={profile} onClose={() => setEditing(false)} />
      ) : (
        <ProfileHeader profile={profile} />
      )}

      {!editing && profile.bio && (
        <div style={{ padding: "10px 18px 0" }}>
          <div style={{
            background: G.white, border: `1px solid ${G.border}`, borderRadius: 10,
            padding: "12px 14px",
          }}>
            <div style={{ fontFamily: G.mono, fontSize: 7, letterSpacing: "0.12em", color: G.muted, marginBottom: 6 }}>BIO</div>
            <div data-testid="text-bio" style={{ fontFamily: G.sans, fontSize: 13, color: G.text, lineHeight: 1.55 }}>{profile.bio}</div>
          </div>
        </div>
      )}

      {!editing && profile.institution && (
        <div style={{ padding: "8px 18px 0" }}>
          <div style={{
            background: G.white, border: `1px solid ${G.border}`, borderRadius: 10,
            padding: "10px 14px", display: "flex", alignItems: "center", gap: 8,
          }}>
            <div style={{ fontFamily: G.mono, fontSize: 7, letterSpacing: "0.12em", color: G.muted }}>INSTITUTION</div>
            <div data-testid="text-institution" style={{ fontFamily: G.sans, fontSize: 13, color: G.text }}>{profile.institution}</div>
          </div>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <StatsGrid profile={profile} />
      </div>

      <div style={{ marginTop: 20 }}>
        <TabRow active={activeTab} onChange={setActiveTab} />
      </div>

      <div style={{ padding: "12px 18px" }}>
        {activeTab === "contributions" && <ContributionsTab cases={profile.casesContributed} navigate={navigate} />}
        {activeTab === "cases" && <MyCasesTab navigate={navigate} />}
        {activeTab === "studies" && <StudiesTab studies={profile.caseStudiesAuthored} navigate={navigate} />}
        {activeTab === "activity" && <ActivityTab activity={profile.activity} navigate={navigate} />}
      </div>

      <div style={{ marginTop: 12 }}>
        <AchievementsSection achievements={profile.achievements} />
      </div>

      <div style={{ marginTop: 20 }}>
        {profile.stats.totalPoints == null
          ? <div role="status" style={{ padding: "0 18px", color: G.muted }}>Reputation evidence is unavailable.</div>
          : <PointsBreakdown breakdown={profile.pointsBreakdown} total={profile.stats.totalPoints} />}
      </div>

      <div style={{ marginTop: 20, marginBottom: 20 }}>
        <TierLadder currentTier={profile.clinician.tier} />
      </div>
    </div>
  );
}
