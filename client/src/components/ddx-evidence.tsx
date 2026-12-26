import { G } from "@/lib/constants";
import type { DDxResultData } from "@/lib/ddx-result";

const TEXT = "#5A544C";
type Diagnosis = DDxResultData["differential"][number];

/** Older results have no evidence lists. Say so only when some were returned,
 * and never present an empty "against" list as proof that nothing argues against it. */
export function DiagnosisEvidence({ diagnosis }: { diagnosis: Diagnosis }) {
  const { evidenceFor, evidenceAgainst, missingEvidence } = diagnosis;
  if (!evidenceFor && !evidenceAgainst && !missingEvidence) return null;
  const groups = [
    { title: "Fits", items: evidenceFor, empty: "None listed", color: G.teal },
    { title: "Doesn't fit", items: evidenceAgainst, empty: "None listed. Check this yourself.", color: "#B42318" },
    { title: "Still unknown", items: missingEvidence, empty: "None listed", color: "#8A5A00" },
  ];
  return (
    <div data-testid="ddx-evidence" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, margin: "4px 0 10px" }}>
      {groups.map(group => (
        <div key={group.title}>
          <div style={{ fontFamily: G.sans, fontSize: 13, fontWeight: 700, color: group.color, marginBottom: 4 }}>{group.title}</div>
          {group.items?.length
            ? <ul style={{ margin: 0, paddingLeft: 16, fontFamily: G.sans, fontSize: 13, lineHeight: 1.55, color: G.text }}>{group.items.map((item, index) => <li key={index}>{item}</li>)}</ul>
            : <div style={{ fontFamily: G.sans, fontSize: 13, color: TEXT }}>{group.empty}</div>}
        </div>
      ))}
    </div>
  );
}

export function NextStep({ result }: { result: DDxResultData }) {
  const { nextTest, historyQuestions } = result;
  if (!nextTest && !historyQuestions?.length) return null;
  const text = { fontFamily: G.sans, fontSize: 14, lineHeight: 1.6, color: G.text };
  return (
    <section data-testid="ddx-next-step" aria-label="Next step" style={{ background: G.white, border: `1px solid ${G.teal}55`, borderRadius: 12, padding: "14px 16px" }}>
      {nextTest && (
        <div>
          <h3 style={{ ...text, fontSize: 13, fontWeight: 700, color: G.teal, margin: "0 0 4px" }}>Test that would best separate these</h3>
          <div style={{ ...text, fontWeight: 700 }}>{nextTest.test}</div>
          {nextTest.why && <div style={text}>{nextTest.why}</div>}
          {nextTest.ifPositive && <div style={text}><strong>If positive:</strong> {nextTest.ifPositive}</div>}
          {nextTest.ifNegative && <div style={text}><strong>If negative:</strong> {nextTest.ifNegative}</div>}
        </div>
      )}
      {historyQuestions && historyQuestions.length > 0 && (
        <div style={{ marginTop: nextTest ? 14 : 0 }}>
          <h3 style={{ ...text, fontSize: 13, fontWeight: 700, color: G.teal, margin: "0 0 4px" }}>Ask the patient</h3>
          <ul style={{ ...text, margin: 0, paddingLeft: 18 }}>
            {historyQuestions.map((item, index) => <li key={index}>{item.question}{item.why && <span style={{ color: TEXT }}> {item.why}</span>}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
