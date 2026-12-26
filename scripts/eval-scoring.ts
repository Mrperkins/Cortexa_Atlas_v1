export interface EvalCase {
  id: string; pmid: string; doi: string; early: string; answer: string; accept: string[];
  contextType: string | null; contextClue: string | null; clueNamesCause: boolean;
  frequency: "common" | "uncommon" | "rare"; certainty: "confirmed" | "clinical" | "probable"; readFrom: string;
}
export interface EvalAnswer { id: string; arm: "early" | "with_context"; diagnoses: string[]; askedAbout: string[]; error?: boolean }

/** Position of the first accepted diagnosis, or null. Only the diagnosis name is
 * scored, so mentioning the answer in passing earns nothing. */
export function rankOf(entry: Pick<EvalCase, "accept">, diagnoses: string[]): number | null {
  const index = diagnoses.findIndex(name => entry.accept.some(pattern => new RegExp(pattern, "i").test(name)));
  return index < 0 ? null : index + 1;
}

export function summarize(cases: EvalCase[], answers: EvalAnswer[]) {
  const find = (id: string, arm: EvalAnswer["arm"]) => answers.find(answer => answer.id === id && answer.arm === arm && !answer.error);
  const tally = (group: EvalCase[], arm: EvalAnswer["arm"]) => {
    const scored = group.flatMap(entry => { const answer = find(entry.id, arm); return answer ? [rankOf(entry, answer.diagnoses)] : []; });
    const within = (limit: number) => scored.filter(rank => rank !== null && rank <= limit).length;
    return { cases: scored.length, top1: within(1), top3: within(3), top5: within(5) };
  };
  // Compare arms on the same cases only. A clue that names the cause is counted
  // apart, because finding the answer in the question is not reasoning.
  const paired = cases.filter(entry => entry.contextClue && find(entry.id, "early") && find(entry.id, "with_context"));
  const fair = paired.filter(entry => !entry.clueNamesCause);
  const gained = (group: EvalCase[]) => group.filter(entry => !rankOf(entry, find(entry.id, "early")!.diagnoses) && rankOf(entry, find(entry.id, "with_context")!.diagnoses)).map(entry => entry.id);
  const lost = (group: EvalCase[]) => group.filter(entry => rankOf(entry, find(entry.id, "early")!.diagnoses) && !rankOf(entry, find(entry.id, "with_context")!.diagnoses)).map(entry => entry.id);
  const arms = (group: EvalCase[]) => ({ early: tally(group, "early"), withContext: tally(group, "with_context"), gained: gained(group), lost: lost(group) });
  const askable = cases.filter(entry => entry.contextType && find(entry.id, "early"));
  return {
    earlyPictureOnly: tally(cases, "early"),
    confirmedOnly: tally(cases.filter(entry => entry.certainty === "confirmed"), "early"),
    byFrequency: Object.fromEntries((["common", "uncommon", "rare"] as const).map(level => [level, tally(cases.filter(entry => entry.frequency === level), "early")])),
    contextEffect: { indirectClues: arms(fair), cluesThatNameTheCause: arms(paired.filter(entry => entry.clueNamesCause)) },
    askedForTheClue: { cases: askable.length, asked: askable.filter(entry => find(entry.id, "early")!.askedAbout.includes(entry.contextType!)).length },
    errors: answers.filter(answer => answer.error).map(answer => `${answer.id} ${answer.arm}`),
  };
}
