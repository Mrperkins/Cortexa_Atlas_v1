/**
 * Payer rule configuration (Phase 2 / #20 — payer-rule volatility).
 *
 * "Payer A vs Payer B require different things" expressed as DATA: a payer config enables
 * a subset of rules and/or overrides their weight/severity. `resolvePayerRules` is pure
 * and takes the config list as an argument, so production can load configs from a payer
 * policy store/DB/JSON without touching the engine.
 *
 * SEED configs below are illustrative starter data, not authoritative payer policy.
 */

import type { BillingProfile, DenialRule, PayerRuleConfig } from "../../shared/denial.ts";
import { getRulesForProfile } from "./rules.ts";

export const SEED_PAYER_CONFIGS: PayerRuleConfig[] = [
  {
    payerId: "medicare-advantage-generic",
    name: "Medicare Advantage (generic)",
    profile: "ems",
    // MA plans deny ambulance claims aggressively on medical necessity — escalate it.
    overrides: {
      "ems-transport-medical-necessity": { severity: "critical", weight: 45 },
    },
  },
  {
    payerId: "commercial-generic",
    name: "Commercial (generic)",
    profile: "hospital",
    // Commercial DRG review is strict on specificity — raise its weight.
    overrides: {
      "hosp-respiratory-failure-specificity": { weight: 35 },
      "hosp-sepsis-source": { weight: 35 },
    },
  },
];

export interface ResolvedRules {
  rules: DenialRule[];
  appliedPayer?: string;
}

/** Resolve the active rule set for a profile + optional payer. Pure. */
export function resolvePayerRules(
  profile: BillingProfile,
  payerId?: string,
  configs: PayerRuleConfig[] = SEED_PAYER_CONFIGS,
): ResolvedRules {
  const base = getRulesForProfile(profile);
  if (!payerId) return { rules: base };

  const cfg = configs.find((c) => c.payerId === payerId && c.profile === profile);
  if (!cfg) return { rules: base }; // unknown payer → fall back to base profile rules

  let rules = base;
  if (cfg.enabledRuleIds && cfg.enabledRuleIds.length > 0) {
    const allow = new Set(cfg.enabledRuleIds);
    rules = rules.filter((r) => allow.has(r.id));
  }
  if (cfg.overrides) {
    rules = rules.map((r) => {
      const o = cfg.overrides![r.id];
      if (!o) return r;
      return { ...r, weight: o.weight ?? r.weight, severity: o.severity ?? r.severity };
    });
  }
  return { rules, appliedPayer: cfg.name };
}

/** List available payer configs (for client selection). */
export function listPayers(configs: PayerRuleConfig[] = SEED_PAYER_CONFIGS) {
  return configs.map((c) => ({ payerId: c.payerId, name: c.name, profile: c.profile }));
}
