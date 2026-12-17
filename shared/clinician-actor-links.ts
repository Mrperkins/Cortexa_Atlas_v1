import { z } from "zod";

const id = z.string().trim().min(1).max(100);
const syntheticId = z.string().trim().regex(/^SYN-[A-Za-z0-9._:-]{1,96}$/);
const stateFields = {
  actorId: id,
  clinicianId: syntheticId.nullable(),
  state: z.enum(["linked", "revoked"]),
  contributionId: syntheticId,
  reason: z.string().trim().min(10).max(1000),
};
const validState = (value: { state: string; clinicianId: string | null }) =>
  (value.state === "linked") === (value.clinicianId !== null);
export const clinicianActorLinkInputSchema = z.object({
  ...stateFields,
  expectedSequence: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  idempotencyKey: z.string().trim().min(8).max(180),
}).strict().refine(validState, { message: "A link requires a clinician; revocation must not specify one" });
export type ClinicianActorLinkInput = z.infer<typeof clinicianActorLinkInputSchema>;
export const clinicianActorLinkSchema = z.object({
  ...stateFields,
  policy: z.literal("synthetic_actor_link_v1"),
  linkId: syntheticId,
  contributionEventId: id,
  reviewerActorId: id,
  synthetic: z.literal(true),
  eventId: id,
  sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  recordedAt: z.string().datetime({ offset: true }),
}).strict().refine(validState, { message: "Invalid link state" });
export type ClinicianActorLink = z.infer<typeof clinicianActorLinkSchema>;
export interface ClinicianActorLinkOverview {
  links: ClinicianActorLink[];
  clinicians: Array<{ id: string; displayName: string }>;
  unavailableCount: number;
  realIdentityVerified: false;
  credentialsVerified: false;
  clinicalRoutingAllowed: false;
}

