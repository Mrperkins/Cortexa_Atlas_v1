import { z } from "zod";

const optionalText = z.string().nullish().transform(value => value ?? undefined);
const optionalTextList = z.array(z.string()).nullish().transform(value => value ?? undefined);
const score = z.number().finite().min(0).max(100);

const ddxResult = z.object({
  differential: z.array(z.object({
    diagnosis: z.string().trim().min(1),
    category: optionalText,
    confidence: score.optional().catch(undefined),
    rationale: optionalText,
    keyTests: optionalTextList,
  })),
  redFlags: optionalTextList,
  pivot: optionalText,
  immediateActions: optionalTextList,
  refinementNotes: optionalText,
}).passthrough();

export type DDxResultData = z.infer<typeof ddxResult>;

export function parseDdxResult(value: unknown): DDxResultData {
  return ddxResult.parse(value);
}
