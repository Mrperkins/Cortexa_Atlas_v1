import { useId, useState } from "react";
import { G } from "@/lib/constants";
import { EXPOSURE_CATEGORIES, historyGaps, type ExposureCategory, type ExposureRecord } from "@shared/exposure-record";

const TEXT = "#5A544C";
export interface ExposureDraft {
  region: string;
  onset: string;
  answers: Partial<Record<ExposureCategory, { state: "present" | "absent"; detail: string }>>;
}
export const EMPTY_EXPOSURES: ExposureDraft = { region: "", onset: "", answers: {} };

/** Unfinished "Yes" answers stay "not asked" so nothing blank reaches the case. */
export function toExposureRecord(draft: ExposureDraft): ExposureRecord | undefined {
  const items = EXPOSURE_CATEGORIES.flatMap(([category]): ExposureRecord["items"] => {
    const answer = draft.answers[category];
    if (answer?.state === "absent") return [{ category, state: "absent" as const }];
    return answer?.detail.trim() ? [{ category, state: "present" as const, detail: answer.detail.trim().slice(0, 300) }] : [];
  });
  const region = draft.region.trim().slice(0, 300);
  const onset = /^[12]\d{3}-(0[1-9]|1[0-2])$/.test(draft.onset) ? { precision: "month" as const, value: draft.onset } : undefined;
  if (!items.length && !region && !onset) return undefined;
  return { version: "exposure_record_v1", items, ...(region ? { region } : {}), ...(onset ? { onset } : {}) };
}

const input = { width: "100%", background: G.white, border: `1px solid ${G.border}`, borderRadius: 8, padding: "10px 12px", fontSize: 14, fontFamily: G.sans, color: G.text, boxSizing: "border-box" as const };

export function ExposureHistory({ value, onChange, startOpen = false }: { value: ExposureDraft; onChange: (next: ExposureDraft) => void; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  const gaps = historyGaps(toExposureRecord(value)).length;
  const answered = EXPOSURE_CATEGORIES.length - gaps;
  const answer = (category: ExposureCategory, state: "present" | "absent" | null) => {
    const answers = { ...value.answers };
    if (state === null) delete answers[category];
    else answers[category] = { state, detail: answers[category]?.detail ?? "" };
    onChange({ ...value, answers });
  };
  return (
    <section aria-labelledby={`${id}-title`} data-testid="exposure-history" style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 12, marginBottom: 12 }}>
      <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen(!open)} data-testid="button-toggle-exposures"
        style={{ width: "100%", minHeight: 48, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, background: "none", border: "none", padding: "12px 16px", cursor: "pointer", textAlign: "left" }}>
        <span id={`${id}-title`} style={{ fontFamily: G.sans, fontSize: 14, fontWeight: 700, color: G.text }}>Exposure and context history</span>
        <span style={{ fontFamily: G.sans, fontSize: 13, color: TEXT }}>{answered} of {EXPOSURE_CATEGORIES.length} asked {open ? "\u2212" : "+"}</span>
      </button>
      {open && (
        <div id={`${id}-body`} style={{ padding: "0 16px 16px" }}>
          <p style={{ fontFamily: G.sans, fontSize: 13, lineHeight: 1.6, color: TEXT, margin: "0 0 12px" }}>
            Leave a question on Not asked if nobody has asked it. Don't enter names, addresses or exact dates.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 8 }}>
            <label style={{ fontFamily: G.sans, fontSize: 13, color: TEXT }}>State or region
              <input data-testid="input-exposure-region" value={value.region} maxLength={300} onChange={event => onChange({ ...value, region: event.target.value })} style={{ ...input, marginTop: 4 }} />
            </label>
            <label style={{ fontFamily: G.sans, fontSize: 13, color: TEXT }}>Month symptoms began
              <input data-testid="input-exposure-onset" type="month" value={value.onset} onChange={event => onChange({ ...value, onset: event.target.value })} style={{ ...input, marginTop: 4 }} />
            </label>
          </div>
          {EXPOSURE_CATEGORIES.map(([category, label, question]) => {
            const current = value.answers[category];
            return (
              <fieldset key={category} data-testid={`exposure-${category}`} style={{ border: "none", borderTop: `1px solid ${G.border}`, margin: 0, padding: "12px 0" }}>
                <legend style={{ fontFamily: G.sans, fontSize: 14, fontWeight: 700, color: G.text, padding: 0, float: "left", width: "100%" }}>{label}</legend>
                <div style={{ fontFamily: G.sans, fontSize: 13, lineHeight: 1.5, color: TEXT, margin: "2px 0 8px", clear: "both" }}>{question}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {([[null, "Not asked"], ["present", "Yes"], ["absent", "No"]] as const).map(([state, text]) => {
                    const checked = (current?.state ?? null) === state;
                    return (
                      <label key={text} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 40, padding: "0 12px", borderRadius: 8, cursor: "pointer", fontFamily: G.sans, fontSize: 13, color: G.text, background: checked ? `${G.teal}14` : G.white, border: `1px solid ${checked ? G.teal : G.border}` }}>
                        <input type="radio" name={`${id}-${category}`} checked={checked} onChange={() => answer(category, state)} style={{ accentColor: G.teal }} />{text}
                      </label>
                    );
                  })}
                </div>
                {current?.state === "present" && (
                  <input aria-label={`${label}: details`} data-testid={`input-exposure-${category}`} value={current.detail} maxLength={300} placeholder="What, how much and roughly when"
                    onChange={event => onChange({ ...value, answers: { ...value.answers, [category]: { state: "present", detail: event.target.value } } })} style={{ ...input, marginTop: 8 }} />
                )}
              </fieldset>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Read-only view for a saved case. */
export function ExposureSummary({ record }: { record: ExposureRecord | null | undefined }) {
  if (!record) return null;
  const label = new Map<string, string>(EXPOSURE_CATEGORIES.map(([id, name]) => [id, name]));
  const present = record.items.filter(item => item.state === "present");
  const absent = record.items.filter(item => item.state === "absent");
  const gaps = historyGaps(record);
  const line = { fontFamily: G.sans, fontSize: 13, lineHeight: 1.6, color: G.text, margin: "0 0 6px" };
  return (
    <section data-testid="exposure-summary" aria-label="Exposure and context history" style={{ background: G.white, border: `1px solid ${G.border}`, borderRadius: 12, padding: "14px 16px" }}>
      <h3 style={{ fontFamily: G.sans, fontSize: 14, margin: "0 0 8px", color: G.text }}>Exposure and context history</h3>
      {(record.region || record.onset?.value) && <p style={line}>{[record.region, record.onset?.value && `onset ${record.onset.value}`].filter(Boolean).join(", ")}</p>}
      {present.map((item, index) => <p key={index} style={line}><strong>{label.get(item.category)}:</strong> {item.detail}</p>)}
      {absent.length > 0 && <p style={line}><strong>Asked, answer was no:</strong> {absent.map(item => label.get(item.category)).join("; ")}</p>}
      {gaps.length > 0 && <p style={{ ...line, color: TEXT }}><strong>Not asked:</strong> {gaps.map(gap => gap.label).join("; ")}</p>}
    </section>
  );
}
