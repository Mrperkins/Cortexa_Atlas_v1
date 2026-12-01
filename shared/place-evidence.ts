import {z} from "zod";
import {regionBoundaryVersionSchema} from "./region-boundaries.ts";
import {placeDraftQuerySchema} from "./place-drafts.ts";
import {sourceWorldPinSchema} from "./source-world.ts";
const stamp=z.string().datetime({offset:true}),hash=z.string().regex(/^[a-f0-9]{64}$/);
export const placeEvidenceQuerySchema=placeDraftQuerySchema.extend({eventId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),sequence:z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),resultHash:hash}).strict();
export const placeBoundaryDiagnosticSchema=z.object({
 regionId:z.string(),updatedAt:stamp,source:z.string(),regionType:z.string(),srid:z.number().int(),geometryType:z.string(),valid:z.boolean(),empty:z.boolean(),byteSize:z.number().int().nonnegative(),
 currentGeometryFingerprint:hash.nullable(),state:z.literal("current_registry_unversioned"),immutableBoundaryPin:z.null(),spatialContainmentEstablished:z.literal(false),
}).strict();
export const placeEvidenceAssessmentSchema=z.object({
 policy:z.literal("place_evidence_assessment_v1"),evaluatedAt:stamp,draft:placeEvidenceQuerySchema,currentFixtureFit:z.boolean(),
 boundary:placeBoundaryDiagnosticSchema.nullable(),capturedBoundary:regionBoundaryVersionSchema.optional(),rows:z.array(z.object({
  recordId:z.string(),sourcePin:sourceWorldPinSchema,evidenceState:z.enum(["observed","reported","modeled","forecast"]),verification:z.literal("unverified"),
  measurement:z.object({parameter:z.string(),value:z.number().finite().nullable(),unit:z.string().nullable()}).strict(),
  structuredSupport:z.object({kind:z.literal("normalized_fixture_metadata"),paths:z.tuple([z.literal("/payload/parameter"),z.literal("/payload/quantity/value"),z.literal("/payload/quantity/unit")]),state:z.literal("exact_saved_fields_only")}).strict(),
  publisherSpan:z.null(),publisherEntailment:z.literal("unavailable"),
  temporal:z.object({eventStart:stamp.nullable(),eventEnd:stamp.nullable(),publishedAt:stamp.nullable(),ingestedAt:stamp,windowStart:stamp,windowEnd:stamp,availableAtCapture:z.boolean(),overlapsRequestedWindow:z.boolean()}).strict(),
  reasons:z.array(z.string()).min(1),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false),
 }).strict()).max(10),reasons:z.array(z.string()).min(1),sourceAdmissionAllowed:z.literal(false),clinicalUseAllowed:z.literal(false),patientLinkAllowed:z.literal(false),publicRecordsImported:z.literal(0),
}).strict();
export type PlaceEvidenceAssessment=z.infer<typeof placeEvidenceAssessmentSchema>;
