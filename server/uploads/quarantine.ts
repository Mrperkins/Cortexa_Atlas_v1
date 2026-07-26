import crypto from "crypto";
import path from "path";
import { promises as fs } from "fs";
import sharp from "sharp";
import { and, eq, inArray, lte } from "drizzle-orm";
import {
  quarantineArtifactsTable,
  type QuarantineStatus,
} from "../../shared/schema.ts";
import type { AtlasRequestContext } from "../../shared/security.ts";
import type { DataEnvironment } from "../../shared/runtime.ts";
import { db } from "../db";
import { appendDomainEvent, recordSecurityAudit } from "../security/audit";
import { redactPhi } from "./deidentify";
import { inspectUpload, type UploadInspection } from "./inspection";
import { scanForMalware } from "./malware";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface UploadArtifactResponse {
  id: string;
  name: string;
  size: number;
  type: string;
  filename: string;
  status: QuarantineStatus;
  workflowStatus: QuarantineStatus;
  previewAvailable: boolean;
  previewUrl: string | null;
  derivativeUrl: string | null;
  phiFindings: Array<{ category: string; count: number }>;
  limitations: string[];
  networkEligible: boolean;
  originalDownloadAvailable: false;
  retentionExpiresAt: string;
}

type ArtifactRow = typeof quarantineArtifactsTable.$inferSelect;

export interface MemoryUploadFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

interface UploadRoots {
  quarantine: string;
  approved: string;
}

function roots(): UploadRoots {
  return {
    quarantine:
      process.env.ATLAS_QUARANTINE_ROOT?.trim() ||
      path.join(process.cwd(), "secure-uploads", "quarantine"),
    approved:
      process.env.ATLAS_APPROVED_UPLOAD_ROOT?.trim() ||
      path.join(process.cwd(), "secure-uploads", "approved"),
  };
}

function tenantSegment(tenantId: string): string {
  return crypto.createHash("sha256").update(tenantId).digest("hex").slice(0, 24);
}

function artifactDirectory(root: string, tenantId: string, artifactId: string): string {
  return path.join(root, tenantSegment(tenantId), artifactId);
}

function assertWithin(root: string, candidate: string): string {
  const resolvedRoot = path.resolve(root);
  const resolvedCandidate = path.resolve(candidate);
  if (
    resolvedCandidate !== resolvedRoot &&
    !resolvedCandidate.startsWith(`${resolvedRoot}${path.sep}`)
  ) {
    throw new Error("artifact_path_outside_managed_root");
  }
  return resolvedCandidate;
}

async function ensurePrivateDirectory(directory: string): Promise<void> {
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  await fs.chmod(directory, 0o700);
}

async function writePrivateFile(filePath: string, contents: Buffer | string): Promise<void> {
  await fs.writeFile(filePath, contents, { mode: 0o600, flag: "wx" });
  await fs.chmod(filePath, 0o600);
}

async function removeManagedPath(root: string, candidate: string | null): Promise<void> {
  if (!candidate) return;
  const safe = assertWithin(root, candidate);
  await fs.rm(safe, { recursive: true, force: true });
}

function retentionExpiry(): Date {
  const hours = Number(process.env.ATLAS_QUARANTINE_RETENTION_HOURS || 24);
  const boundedHours = Number.isFinite(hours) ? Math.min(168, Math.max(1, hours)) : 24;
  return new Date(Date.now() + boundedHours * 60 * 60 * 1000);
}

async function createDerivative(
  buffer: Buffer,
  inspection: UploadInspection,
  directory: string,
): Promise<{
  path: string | null;
  mimeType: string | null;
  extractionMethod: string | null;
  deidentificationMethod: string | null;
  phiFindings: Array<{ category: string; count: number }>;
  limitations: string[];
}> {
  if (inspection.kind === "text") {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    const redaction = redactPhi(text);
    const derivativePath = path.join(directory, "review-derivative.txt");
    await writePrivateFile(derivativePath, redaction.redactedText);
    return {
      path: derivativePath,
      mimeType: "text/plain",
      extractionMethod: "utf8_text_v1",
      deidentificationMethod: redaction.method,
      phiFindings: redaction.findings,
      limitations: [...inspection.limitations, ...redaction.limitations],
    };
  }

  if (inspection.kind === "image") {
    const derivativePath = path.join(directory, "review-derivative.png");
    const derivative = await sharp(buffer, {
      failOn: "error",
      limitInputPixels: 80_000_000,
      pages: 1,
    })
      .rotate()
      .png({ compressionLevel: 9 })
      .toBuffer();
    await writePrivateFile(derivativePath, derivative);
    return {
      path: derivativePath,
      mimeType: "image/png",
      extractionMethod: "sharp_first_frame_render_v1",
      deidentificationMethod: "metadata_strip_only_v1",
      phiFindings: [],
      limitations: [
        ...inspection.limitations,
        "Metadata was stripped, but pixel content was not automatically redacted.",
        "Only the first frame or page was rendered into the review derivative.",
      ],
    };
  }

  return {
    path: null,
    mimeType: null,
    extractionMethod: null,
    deidentificationMethod: null,
    phiFindings: [],
    limitations: inspection.limitations,
  };
}

function artifactResponse(row: ArtifactRow): UploadArtifactResponse {
  const previewAvailable =
    Boolean(row.derivativePath) &&
    ["awaiting_review", "approved"].includes(row.status);
  return {
    id: row.id,
    name: row.originalName,
    size: row.sizeBytes,
    type: row.detectedMimeType,
    filename: row.id,
    status: row.status,
    workflowStatus: row.status,
    previewAvailable,
    previewUrl: previewAvailable ? `/api/uploads/${row.id}/preview` : null,
    derivativeUrl:
      row.status === "published" ? `/api/uploads/${row.id}/derivative` : null,
    phiFindings: row.phiFindings,
    limitations: row.limitations,
    networkEligible: row.status === "published",
    originalDownloadAvailable: false,
    retentionExpiresAt: row.retentionExpiresAt.toISOString(),
  };
}

function uploadProvenance(
  id: string,
  context: AtlasRequestContext,
  limitations: string[],
) {
  return {
    sourceId: `quarantine-artifact:${id}`,
    sourceSystem: "atlas_upload_quarantine",
    permittedUses: [context.principal.purposeOfUse],
    limitations,
  };
}

async function lifecycleEvent(
  context: AtlasRequestContext,
  row: ArtifactRow,
  eventType: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await appendDomainEvent(context, {
    streamId: `quarantine-artifact:${row.id}`,
    eventType,
    sourceSystem: "atlas_upload_quarantine",
    provenance: uploadProvenance(row.id, context, row.limitations),
    verification: eventType === "upload.derivative_published" ? "clinician_verified" : "system_verified",
    payload,
  });
}

export async function quarantineUpload(
  file: MemoryUploadFile,
  context: AtlasRequestContext,
): Promise<UploadArtifactResponse> {
  const inspection = inspectUpload({
    buffer: file.buffer,
    originalName: file.originalname,
    declaredMimeType: file.mimetype,
  });
  const scan = await scanForMalware(file.buffer);
  const id = crypto.randomUUID();
  const uploadRoots = roots();
  const directory = artifactDirectory(uploadRoots.quarantine, context.principal.tenantId, id);
  const originalPath = path.join(directory, "original.bin");
  const expiresAt = retentionExpiry();

  await ensurePrivateDirectory(directory);
  try {
    await writePrivateFile(originalPath, file.buffer);
    const derivative = await createDerivative(file.buffer, inspection, directory);
    const limitations = Array.from(new Set([
      ...derivative.limitations,
      scan.detail,
    ]));

    const inserted = await db
      .insert(quarantineArtifactsTable)
      .values({
        id,
        tenantId: context.principal.tenantId,
        organizationId: context.principal.organizationId,
        dataEnvironment: context.dataEnvironment,
        uploadedBy: context.principal.actorId,
        originalName: inspection.safeName,
        declaredMimeType: inspection.declaredMimeType,
        detectedMimeType: inspection.detectedMimeType,
        sizeBytes: inspection.sizeBytes,
        sha256: inspection.sha256,
        status: "awaiting_review",
        scanner: scan.scanner,
        malwareScanResult: scan.result,
        quarantinePath: originalPath,
        derivativePath: derivative.path,
        derivativeMimeType: derivative.mimeType,
        extractionMethod: derivative.extractionMethod,
        deidentificationMethod: derivative.deidentificationMethod,
        phiFindings: derivative.phiFindings,
        limitations,
        retentionExpiresAt: expiresAt,
      })
      .returning();
    const row = inserted[0];
    if (!row) throw new Error("quarantine_metadata_write_failed");

    try {
      await lifecycleEvent(context, row, "upload.quarantined", {
        artifactId: id,
        detectedMimeType: row.detectedMimeType,
        sizeBytes: row.sizeBytes,
        sha256: row.sha256,
        malwareScanResult: row.malwareScanResult,
        derivativeAvailable: Boolean(row.derivativePath),
        phiFindings: row.phiFindings,
        retentionExpiresAt: row.retentionExpiresAt.toISOString(),
      });
    } catch (error) {
      await db.delete(quarantineArtifactsTable).where(eq(quarantineArtifactsTable.id, id));
      throw error;
    }
    return artifactResponse(row);
  } catch (error) {
    await removeManagedPath(uploadRoots.quarantine, directory).catch(() => {});
    throw error;
  }
}

export async function getQuarantineArtifact(
  id: string,
  context: AtlasRequestContext,
): Promise<ArtifactRow | null> {
  const rows = await db
    .select()
    .from(quarantineArtifactsTable)
    .where(
      and(
        eq(quarantineArtifactsTable.id, id),
        eq(quarantineArtifactsTable.tenantId, context.principal.tenantId),
        eq(quarantineArtifactsTable.dataEnvironment, context.dataEnvironment),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getArtifactMetadata(
  id: string,
  context: AtlasRequestContext,
): Promise<UploadArtifactResponse | null> {
  const row = await getQuarantineArtifact(id, context);
  return row ? artifactResponse(row) : null;
}

export async function getArtifactFile(
  id: string,
  context: AtlasRequestContext,
  kind: "preview" | "published",
): Promise<{ filePath: string; mimeType: string; name: string } | null> {
  const row = await getQuarantineArtifact(id, context);
  if (!row) return null;
  if (kind === "preview") {
    if (!row.derivativePath || !["awaiting_review", "approved"].includes(row.status)) {
      return null;
    }
    return {
      filePath: assertWithin(roots().quarantine, row.derivativePath),
      mimeType: row.derivativeMimeType || "application/octet-stream",
      name: `redaction-preview-${row.id}${row.derivativePath.endsWith(".txt") ? ".txt" : ".png"}`,
    };
  }
  if (row.status !== "published" || !row.publishedPath) return null;
  return {
    filePath: assertWithin(roots().approved, row.publishedPath),
    mimeType: row.derivativeMimeType || row.detectedMimeType,
    name: `approved-derivative-${row.id}${path.extname(row.publishedPath)}`,
  };
}

export async function replaceReviewDerivative(
  id: string,
  file: MemoryUploadFile,
  context: AtlasRequestContext,
): Promise<UploadArtifactResponse | null> {
  const row = await getQuarantineArtifact(id, context);
  if (!row || ["published", "deleted"].includes(row.status)) return null;
  const inspection = inspectUpload({
    buffer: file.buffer,
    originalName: file.originalname,
    declaredMimeType: file.mimetype,
  });
  if (inspection.kind === "document" || inspection.kind === "dicom") {
    throw new Error("review_derivative_must_be_text_image_or_safe_pdf");
  }
  const scan = await scanForMalware(file.buffer);
  const uploadRoots = roots();
  const directory = artifactDirectory(uploadRoots.quarantine, context.principal.tenantId, id);
  await ensurePrivateDirectory(directory);
  if (row.derivativePath) {
    await removeManagedPath(uploadRoots.quarantine, row.derivativePath);
  }
  const extension =
    inspection.kind === "text"
      ? ".txt"
      : inspection.kind === "image"
        ? ".png"
        : path.extname(inspection.safeName) || ".bin";
  const derivativePath = path.join(directory, `human-review-derivative${extension}`);
  let contents = file.buffer;
  let phiFindings: Array<{ category: string; count: number }> = [];
  let method = "human_supplied_derivative_pending_review";
  if (inspection.kind === "text") {
    const redaction = redactPhi(new TextDecoder("utf-8", { fatal: true }).decode(file.buffer));
    contents = Buffer.from(redaction.redactedText, "utf8");
    phiFindings = redaction.findings;
    method = `${method}+${redaction.method}`;
  } else if (inspection.kind === "image") {
    contents = await sharp(file.buffer, {
      failOn: "error",
      limitInputPixels: 80_000_000,
      pages: 1,
    }).rotate().png({ compressionLevel: 9 }).toBuffer();
  }
  await writePrivateFile(derivativePath, contents);

  const updated = await db
    .update(quarantineArtifactsTable)
    .set({
      derivativePath,
      derivativeMimeType:
        inspection.kind === "text"
          ? "text/plain"
          : inspection.kind === "image"
            ? "image/png"
            : inspection.detectedMimeType,
      deidentificationMethod: method,
      extractionMethod: "human_supplied_derivative",
      phiFindings,
      limitations: Array.from(new Set([
        ...row.limitations,
        ...inspection.limitations,
        scan.detail,
        "A human-supplied derivative still requires a separate approval decision.",
      ])),
      status: "awaiting_review",
      reviewDecision: null,
      reviewJustification: null,
      reviewedBy: null,
      reviewedAt: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(quarantineArtifactsTable.id, id),
        eq(quarantineArtifactsTable.tenantId, context.principal.tenantId),
      ),
    )
    .returning();
  if (!updated[0]) return null;
  await lifecycleEvent(context, updated[0], "upload.derivative_replaced", {
    artifactId: id,
    derivativeMimeType: inspection.detectedMimeType,
    phiFindings,
  });
  return artifactResponse(updated[0]);
}

export async function reviewArtifact(
  id: string,
  input: { approved: boolean; justification: string },
  context: AtlasRequestContext,
): Promise<UploadArtifactResponse | null> {
  const row = await getQuarantineArtifact(id, context);
  if (!row || row.status !== "awaiting_review") return null;
  if (input.approved && !row.derivativePath) {
    throw new Error("approved_derivative_required");
  }
  if (input.justification.trim().length < 20) {
    throw new Error("review_justification_too_short");
  }

  const now = new Date();
  const status: QuarantineStatus = input.approved ? "approved" : "rejected";
  const uploadRoots = roots();
  if (!input.approved) {
    const directory = artifactDirectory(uploadRoots.quarantine, row.tenantId, row.id);
    await removeManagedPath(uploadRoots.quarantine, directory);
  }
  const updated = await db
    .update(quarantineArtifactsTable)
    .set({
      status,
      reviewDecision: input.approved ? "approved" : "rejected",
      reviewJustification: input.justification.trim(),
      reviewedBy: context.principal.actorId,
      reviewedAt: now,
      originalDeletedAt: input.approved ? row.originalDeletedAt : now,
      quarantinePath: input.approved ? row.quarantinePath : null,
      derivativePath: input.approved ? row.derivativePath : null,
      derivativeMimeType: input.approved ? row.derivativeMimeType : null,
      updatedAt: now,
    })
    .where(
      and(
        eq(quarantineArtifactsTable.id, id),
        eq(quarantineArtifactsTable.tenantId, context.principal.tenantId),
      ),
    )
    .returning();
  if (!updated[0]) return null;
  await lifecycleEvent(
    context,
    updated[0],
    input.approved ? "upload.derivative_approved" : "upload.derivative_rejected",
    {
      artifactId: id,
      decision: updated[0].reviewDecision,
      justification: updated[0].reviewJustification,
      originalDeleted: !input.approved,
    },
  );
  return artifactResponse(updated[0]);
}

async function movePrivateFile(source: string, destination: string): Promise<void> {
  try {
    await fs.rename(source, destination);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
    await fs.copyFile(source, destination);
    await fs.chmod(destination, 0o600);
    await fs.unlink(source);
  }
}

export async function publishArtifact(
  id: string,
  context: AtlasRequestContext,
): Promise<UploadArtifactResponse | null> {
  const row = await getQuarantineArtifact(id, context);
  if (!row || row.status !== "approved" || !row.derivativePath) return null;
  const uploadRoots = roots();
  const approvedDirectory = artifactDirectory(
    uploadRoots.approved,
    context.principal.tenantId,
    id,
  );
  await ensurePrivateDirectory(approvedDirectory);
  const publishedPath = path.join(
    approvedDirectory,
    `approved${path.extname(row.derivativePath) || ".bin"}`,
  );
  await movePrivateFile(
    assertWithin(uploadRoots.quarantine, row.derivativePath),
    assertWithin(uploadRoots.approved, publishedPath),
  );

  const quarantineDirectory = artifactDirectory(
    uploadRoots.quarantine,
    context.principal.tenantId,
    id,
  );
  await removeManagedPath(uploadRoots.quarantine, quarantineDirectory);
  const now = new Date();
  const updated = await db
    .update(quarantineArtifactsTable)
    .set({
      status: "published",
      publishedPath,
      publishedAt: now,
      originalDeletedAt: now,
      quarantinePath: null,
      derivativePath: null,
      derivativeMimeType: row.derivativeMimeType,
      updatedAt: now,
    })
    .where(
      and(
        eq(quarantineArtifactsTable.id, id),
        eq(quarantineArtifactsTable.tenantId, context.principal.tenantId),
      ),
    )
    .returning();
  if (!updated[0]) return null;
  await lifecycleEvent(context, updated[0], "upload.derivative_published", {
    artifactId: id,
    originalDeleted: true,
    networkEligible: true,
    approvedBy: row.reviewedBy,
  });
  return artifactResponse(updated[0]);
}

function systemContext(row: ArtifactRow): AtlasRequestContext {
  const now = new Date();
  return {
    requestId: crypto.randomUUID(),
    correlationId: crypto.randomUUID(),
    dataEnvironment: row.dataEnvironment as DataEnvironment,
    authenticatedAt: now.toISOString(),
    authMode: "system",
    principal: {
      actorId: "atlas-retention-worker",
      actorType: "system",
      subject: "atlas-retention-worker",
      tenantId: row.tenantId,
      organizationId: row.organizationId,
      roles: ["administrator"],
      purposeOfUse: "system_operations",
      facilityIds: [],
      regionIds: [],
      patientIds: [],
      investigationIds: [],
      tokenId: crypto.randomUUID(),
      issuedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 5 * 60 * 1000).toISOString(),
      breakGlass: null,
      synthetic: false,
    },
  };
}

export async function purgeExpiredQuarantineArtifacts(): Promise<number> {
  const now = new Date();
  const rows = await db
    .select()
    .from(quarantineArtifactsTable)
    .where(
      and(
        lte(quarantineArtifactsTable.retentionExpiresAt, now),
        inArray(quarantineArtifactsTable.status, [
          "quarantined",
          "awaiting_review",
          "approved",
          "scan_failed",
        ]),
      ),
    )
    .limit(100);
  let purged = 0;
  for (const row of rows) {
    const context = systemContext(row);
    const directory = artifactDirectory(roots().quarantine, row.tenantId, row.id);
    await removeManagedPath(roots().quarantine, directory);
    const updated = await db
      .update(quarantineArtifactsTable)
      .set({
        status: "deleted",
        quarantinePath: null,
        derivativePath: null,
        derivativeMimeType: null,
        originalDeletedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(quarantineArtifactsTable.id, row.id),
          eq(quarantineArtifactsTable.status, row.status),
        ),
      )
      .returning();
    if (!updated[0]) continue;
    await lifecycleEvent(context, updated[0], "upload.quarantine_expired", {
      artifactId: row.id,
      retentionExpiresAt: row.retentionExpiresAt.toISOString(),
      originalDeleted: true,
    });
    await recordSecurityAudit(context, {
      action: "upload:retention_delete",
      resourceType: "quarantine_artifact",
      resourceId: row.id,
      decision: "allow",
      reason: "retention_policy_expired",
    });
    purged += 1;
  }
  return purged;
}

export function startQuarantineRetentionWorker(): () => void {
  const run = () =>
    purgeExpiredQuarantineArtifacts().catch(error =>
      console.error("[uploads] Retention purge failed", {
        error: error instanceof Error ? error.message : "retention_purge_failed",
      }),
    );
  void run();
  const timer = setInterval(run, 60 * 60 * 1000);
  timer.unref();
  return () => clearInterval(timer);
}
