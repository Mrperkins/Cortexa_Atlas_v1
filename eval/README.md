# Unsolved-case benchmark

Fifty published case reports from late 2026, paraphrased. Each keeps the early
picture, the context clue and the answer apart, so a run shows whether Atlas finds
the answer, whether it asks for the clue, and how much the clue helps.

```
node --import tsx scripts/run-unsolved-case-eval.ts --dry-run
ANTHROPIC_API_KEY=... node --import tsx scripts/run-unsolved-case-eval.ts --limit 8
ANTHROPIC_API_KEY=... node --import tsx scripts/run-unsolved-case-eval.ts
```

A full run is 86 model calls. Results are saved in `eval/results/`.

Read the score with these limits in mind:

- Eight cases were read in full (`readFrom: full_text`). The other 42 were read
  from the abstract and need checking against the article.
- Twelve answers are clinical or probable diagnoses, not confirmed ones.
- Fifteen clues name the cause outright. They are scored apart.
- The set over-represents rare and instructive cases, because those get published.
  It does not estimate accuracy in practice.
- Scoring matches diagnosis names. Read the misses before trusting a total.
- The runner tests reasoning only. It does not use the case archive or PubMed.
