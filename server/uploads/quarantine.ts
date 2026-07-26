import crypto from "crypto";
import path from "path";
import { promises as fs } from "fs";
import sharp from "sharp";
import { and, eq, inArray, lte, or } from "drizzle-orm";
import {
  quarantineArtifactsTable,
  type QuarantineStatus,
} from "../../shared/schema.ts";
import type { AtlasRequestContext } from "../../shared/security.ts";
import type { DataEnvironment } from "../../shared/runtime.ts";
import { db } from "../db";
import {
  appendDomainEventInTransaction,
  recordSecurityAuditInTransaction,
  type AtlasTransaction,
} from "../security/audit";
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

function contentsSha256(contents: Buffer | string): string {
  return crypto.createHash("sha256").update(contents).digest("hex");
}

async function fileSha256(filePath: string): Promise<string> {
  return contentsSha256(await fs.readFile(filePath));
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
  sha256: string | null;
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
      sha256: contentsSha256(redaction.redactedText),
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
      sha256: contentsSha256(derivative),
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
    sha256: null,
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
  tx: AtlasTransaction,
  context: AtlasRequestContext,
  row: ArtifactRow,
  eventType: string,
  payload: Record<string, unknown>,
  operationId: string,
): Promise<void> {
  await appendDomainEventInTransaction(tx, context, {
    streamId: `quarantine-artifact:${row.id}`,
    eventType,
    sourceSystem: "atlas_upload_quarantine",
    provenance: uploadProvenance(row.id, context, row.limitations),
    verification: eventType === "upload.derivative_published" ? "clinician_verified" : "system_verified",
    idempotencyKey: `${row.id}:${eventType}:${operationId}`,
    outboxTopic: "atlas.upload.lifecycle",
    payload,
  });
}

async function transitionToRecovery(
  row: ArtifactRow,
  context: AtlasRequestContext,
  pendingOperation: string,
  operationId: string,
  error: unknown,
): Promise<ArtifactRow> {
  const message =
    error instanceof Error ? error.message.slice(0, 1000) : "filesystem_operation_failed";
  return db.transaction(async tx => {
    const updated = await tx
      .update(quarantineArtifactsTable)
      .set({
        status: "recovery_required",
        pendingOperation,
        operationId,
        recoveryRequired: true,
        lastError: message,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(quarantineArtifactsTable.id, row.id),
          eq(quarantineArtifactsTable.tenantId, context.principal.tenantId),
          eq(quarantineArtifactsTable.dataEnvironment, context.dataEnvironment),
        ),
      )
      .returning();
    if (!updated[0]) throw new Error("upload_recovery_state_write_failed");
    await lifecycleEvent(
      tx,
      context,
      updated[0],
      "upload.recovery_required",
      {
        artifactId: row.id,
        pendingOperation,
        recoveryReason: "filesystem_or_state_operation_failed",
      },
      operationId,
    );
    return updated[0];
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

    const row = await db.transaction(async tx => {
      const inserted = await tx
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
          derivativeSha256: derivative.sha256,
          extractionMethod: derivative.extractionMethod,
          deidentificationMethod: derivative.deidentificationMethod,
          phiFindings: derivative.phiFindings,
          limitations,
          retentionExpiresAt: expiresAt,
          operationId: id,
        })
        .returning();
      const insertedRow = inserted[0];
      if (!insertedRow) throw new Error("quarantine_metadata_write_failed");
      await lifecycleEvent(tx, context, insertedRow, "upload.quarantined", {
        artifactId: id,
        detectedMimeType: insertedRow.detectedMimeType,
        sizeBytes: insertedRow.sizeBytes,
        sha256: insertedRow.sha256,
        malwareScanResult: insertedRow.malwareScanResult,
        derivativeAvailable: Boolean(insertedRow.derivativePath),
        derivativeSha256: insertedRow.derivativeSha256,
        phiFindings: insertedRow.phiFindings,
        retentionExpiresAt: insertedRow.retentionExpiresAt.toISOString(),
      }, id);
      return insertedRow;
    });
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
  if (!row || !["awaiting_review", "approved"].includes(row.status)) return null;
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
  const operationId = crypto.randomUUID();
  const extension =
    inspection.kind === "text"
      ? ".txt"
      : inspection.kind === "image"
        ? ".png"
        : path.extname(inspection.safeName) || ".bin";
  const derivativePath = path.join(
    directory,
    `human-review-${operationId}${extension}`,
  );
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
  try {
    const updatedRow = await db.transaction(async tx => {
      const derivativeMimeType =
        inspection.kind === "text"
          ? "text/plain"
          : inspection.kind === "image"
            ? "image/png"
            : inspection.detectedMimeType;
      const updated = await tx
        .update(quarantineArtifactsTable)
        .set({
          derivativePath,
          derivativeMimeType,
          derivativeSha256: contentsSha256(contents),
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
          pendingOperation: null,
          operationId,
          recoveryRequired: false,
          lastError: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(quarantineArtifactsTable.id, id),
            eq(quarantineArtifactsTable.tenantId, context.principal.tenantId),
            eq(quarantineArtifactsTable.dataEnvironment, context.dataEnvironment),
            eq(quarantineArtifactsTable.status, row.status),
          ),
        )
        .returning();
      if (!updated[0]) return null;
      await lifecycleEvent(
        tx,
        context,
        updated[0],
        "upload.derivative_replaced",
        {
          artifactId: id,
          derivativeMimeType,
          derivativeSha256: contentsSha256(contents),
          phiFindings,
        },
        operationId,
      );
      return updated[0];
    });
    if (!updatedRow) {
      await removeManagedPath(uploadRoots.quarantine, derivativePath);
      return null;
    }
    if (row.derivativePath && row.derivativePath !== derivativePath) {
      await removeManagedPath(uploadRoots.quarantine, row.derivativePath).catch(error =>
        console.warn("[uploads] Superseded derivative cleanup deferred", {
          artifactId: id,
          error: error instanceof Error ? error.message : "cleanup_failed",
        }),
      );
    }
    return artifactResponse(updatedRow);
  } catch (error) {
    await removeManagedPath(uploadRoots.quarantine, derivativePath).catch(() => {});
    throw error;
  }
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
  const operationId = crypto.randomUUID();
  const status: QuarantineStatus = input.approved ? "approved" : "rejected";
  const uploadRoots = roots();
  const reviewedRow = await db.transaction(async tx => {
    const updated = await tx
      .update(quarantineArtifactsTable)
      .set({
        status,
        reviewDecision: input.approved ? "approved" : "rejected",
        reviewJustification: input.justification.trim(),
        reviewedBy: context.principal.actorId,
        reviewedAt: now,
        pendingOperation: input.approved ? null : "delete_rejected",
        operationId,
        recoveryRequired: false,
        lastError: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(quarantineArtifactsTable.id, id),
          eq(quarantineArtifactsTable.tenantId, context.principal.tenantId),
          eq(quarantineArtifactsTable.dataEnvironment, context.dataEnvironment),
          eq(quarantineArtifactsTable.status, "awaiting_review"),
        ),
      )
      .returning();
    if (!updated[0]) return null;
    await lifecycleEvent(
      tx,
      context,
      updated[0],
      input.approved
        ? "upload.derivative_approved"
        : "upload.derivative_rejected",
      {
        artifactId: id,
        decision: updated[0].reviewDecision,
        justification: updated[0].reviewJustification,
        originalDeleted: false,
        deletionScheduled: !input.approved,
      },
      operationId,
    );
    return updated[0];
  });
  if (!reviewedRow || input.approved) {
    return reviewedRow ? artifactResponse(reviewedRow) : null;
  }

  const directory = artifactDirectory(uploadRoots.quarantine, row.tenantId, row.id);
  try {
    await removeManagedPath(uploadRoots.quarantine, directory);
    const finalized = await db.transaction(async tx => {
      const updated = await tx
        .update(quarantineArtifactsTable)
        .set({
          status: "rejected",
          quarantinePath: null,
          derivativePath: null,
          derivativeMimeType: null,
          originalDeletedAt: new Date(),
          pendingOperation: null,
          recoveryRequired: false,
          lastError: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(quarantineArtifactsTable.id, id),
            eq(quarantineArtifactsTable.status, "rejected"),
            eq(quarantineArtifactsTable.operationId, operationId),
          ),
        )
        .returning();
      if (!updated[0]) throw new Error("rejection_cleanup_state_conflict");
      await lifecycleEvent(
        tx,
        context,
        updated[0],
        "upload.quarantine_deleted",
        {
          artifactId: id,
          reason: "review_rejected",
          originalDeleted: true,
        },
        operationId,
      );
      return updated[0];
    });
    return artifactResponse(finalized);
  } catch (error) {
    return artifactResponse(
      await transitionToRecovery(
        reviewedRow,
        context,
        "delete_rejected",
        operationId,
        error,
      ),
    );
  }
}

export async function publishArtifact(
  id: string,
  context: AtlasRequestContext,
): Promise<UploadArtifactResponse | null> {
  const row = await getQuarantineArtifact(id, context);
  if (!row || row.status !== "approved" || !row.derivativePath) return null;
  const operationId = crypto.randomUUID();
  const uploadRoots = roots();
  const derivativePath = assertWithin(uploadRoots.quarantine, row.derivativePath);
  const derivativeSha256 = await fileSha256(derivativePath);
  if (row.derivativeSha256 && row.derivativeSha256 !== derivativeSha256) {
    throw new Error("approved_derivative_integrity_mismatch");
  }
  const approvedDirectory = artifactDirectory(
    uploadRoots.approved,
    context.principal.tenantId,
    id,
  );
  await ensurePrivateDirectory(approvedDirectory);
  const publishedPath = path.join(
    approvedDirectory,
    `approved-${operationId}${path.extname(row.derivativePath) || ".bin"}`,
  );

  let stagedRow: ArtifactRow | null = null;
  try {
    stagedRow = await db.transaction(async tx => {
      const updated = await tx
        .update(quarantineArtifactsTable)
        .set({
          status: "publishing",
          stagedPath: publishedPath,
          derivativeSha256,
          pendingOperation: "publish",
          operationId,
          recoveryRequired: false,
          lastError: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(quarantineArtifactsTable.id, id),
            eq(quarantineArtifactsTable.tenantId, context.principal.tenantId),
            eq(quarantineArtifactsTable.dataEnvironment, context.dataEnvironment),
            eq(quarantineArtifactsTable.status, "approved"),
          ),
        )
        .returning();
      if (!updated[0]) return null;
      await lifecycleEvent(
        tx,
        context,
        updated[0],
        "upload.publication_staged",
        {
          artifactId: id,
          approvedBy: row.reviewedBy,
          quarantineDeletionPending: true,
          networkEligible: false,
          derivativeSha256,
        },
        operationId,
      );
      return updated[0];
    });
  } catch (error) {
    throw error;
  }
  if (!stagedRow) {
    return null;
  }

  const quarantineDirectory = artifactDirectory(
    uploadRoots.quarantine,
    context.principal.tenantId,
    id,
  );
  try {
    await fs.copyFile(
      derivativePath,
      assertWithin(uploadRoots.approved, publishedPath),
    );
    await fs.chmod(publishedPath, 0o600);
    if (await fileSha256(publishedPath) !== derivativeSha256) {
      throw new Error("staged_derivative_integrity_mismatch");
    }
    await removeManagedPath(uploadRoots.quarantine, quarantineDirectory);
    const now = new Date();
    const publishedRow = await db.transaction(async tx => {
      const updated = await tx
        .update(quarantineArtifactsTable)
        .set({
          status: "published",
          publishedPath,
          stagedPath: null,
          publishedAt: now,
          originalDeletedAt: now,
          quarantinePath: null,
          derivativePath: null,
          derivativeMimeType: row.derivativeMimeType,
          pendingOperation: null,
          recoveryRequired: false,
          lastError: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(quarantineArtifactsTable.id, id),
            eq(quarantineArtifactsTable.status, "publishing"),
            eq(quarantineArtifactsTable.operationId, operationId),
          ),
        )
        .returning();
      if (!updated[0]) throw new Error("publication_state_conflict");
      await lifecycleEvent(
        tx,
        context,
        updated[0],
        "upload.derivative_published",
        {
          artifactId: id,
          originalDeleted: true,
          networkEligible: true,
          approvedBy: row.reviewedBy,
        },
        operationId,
      );
      return updated[0];
    });
    return artifactResponse(publishedRow);
  } catch (error) {
    return artifactResponse(
      await transitionToRecovery(
        stagedRow,
        context,
        "publish",
        operationId,
        error,
      ),
    );
  }
}

function systemContext(
  row: ArtifactRow,
  actorId = "atlas-upload-recovery-worker",
): AtlasRequestContext {
  const now = new Date();
  return {
    requestId: crypto.randomUUID(),
    correlationId: crypto.randomUUID(),
    dataEnvironment: row.dataEnvironment as DataEnvironment,
    authenticatedAt: now.toISOString(),
    authMode: "system",
    principal: {
      actorId,
      actorType: "system",
      subject: actorId,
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

async function finishPrivateDeletion(
  row: ArtifactRow,
  context: AtlasRequestContext,
  operationId: string,
  finalStatus: "rejected" | "deleted",
  reason: "review_rejected" | "retention_policy_expired",
): Promise<ArtifactRow> {
  const now = new Date();
  return db.transaction(async tx => {
    const updated = await tx
      .update(quarantineArtifactsTable)
      .set({
        status: finalStatus,
        quarantinePath: null,
        derivativePath: null,
        derivativeMimeType: null,
        originalDeletedAt: now,
        pendingOperation: null,
        recoveryRequired: false,
        lastError: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(quarantineArtifactsTable.id, row.id),
          eq(quarantineArtifactsTable.operationId, operationId),
        ),
      )
      .returning();
    if (!updated[0]) throw new Error("private_deletion_state_conflict");
    await lifecycleEvent(
      tx,
      context,
      updated[0],
      reason === "retention_policy_expired"
        ? "upload.quarantine_expired"
        : "upload.quarantine_deleted",
      {
        artifactId: row.id,
        reason,
        retentionExpiresAt: row.retentionExpiresAt.toISOString(),
        originalDeleted: true,
      },
      operationId,
    );
    if (reason === "retention_policy_expired") {
      await recordSecurityAuditInTransaction(tx, context, {
        action: "upload:retention_delete",
        resourceType: "quarantine_artifact",
        resourceId: row.id,
        decision: "allow",
        reason,
      });
    }
    return updated[0];
  });
}

async function finishRecoveredPublication(
  row: ArtifactRow,
  context: AtlasRequestContext,
  operationId: string,
): Promise<ArtifactRow> {
  if (!row.stagedPath) throw new Error("publication_staged_derivative_missing");
  if (!row.derivativeSha256) {
    throw new Error("publication_derivative_integrity_hash_missing");
  }
  const stagedPath = assertWithin(roots().approved, row.stagedPath);
  let metadata = await fs.stat(stagedPath).catch(error => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  });
  let stagedSha256 = metadata?.isFile() ? await fileSha256(stagedPath) : null;
  if (
    (!metadata || stagedSha256 !== row.derivativeSha256) &&
    row.derivativePath
  ) {
    await ensurePrivateDirectory(path.dirname(stagedPath));
    await fs.copyFile(
      assertWithin(roots().quarantine, row.derivativePath),
      stagedPath,
    );
    await fs.chmod(stagedPath, 0o600);
    metadata = await fs.stat(stagedPath);
    stagedSha256 = await fileSha256(stagedPath);
  }
  if (!metadata) throw new Error("publication_staged_derivative_unavailable");
  if (!metadata.isFile()) throw new Error("publication_staged_derivative_invalid");
  if (stagedSha256 !== row.derivativeSha256) {
    throw new Error("staged_derivative_integrity_mismatch");
  }

  const quarantineDirectory = artifactDirectory(
    roots().quarantine,
    row.tenantId,
    row.id,
  );
  await removeManagedPath(roots().quarantine, quarantineDirectory);
  const now = new Date();
  return db.transaction(async tx => {
    const updated = await tx
      .update(quarantineArtifactsTable)
      .set({
        status: "published",
        publishedPath: stagedPath,
        stagedPath: null,
        publishedAt: now,
        originalDeletedAt: now,
        quarantinePath: null,
        derivativePath: null,
        pendingOperation: null,
        recoveryRequired: false,
        lastError: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(quarantineArtifactsTable.id, row.id),
          eq(quarantineArtifactsTable.operationId, operationId),
        ),
      )
      .returning();
    if (!updated[0]) throw new Error("publication_recovery_state_conflict");
    await lifecycleEvent(
      tx,
      context,
      updated[0],
      "upload.derivative_published",
      {
        artifactId: row.id,
        originalDeleted: true,
        networkEligible: true,
        approvedBy: row.reviewedBy,
        recovered: true,
      },
      operationId,
    );
    return updated[0];
  });
}

async function claimRecoveryOperation(
  row: ArtifactRow,
  context: AtlasRequestContext,
): Promise<ArtifactRow | null> {
  if (!row.operationId || !row.pendingOperation) return null;
  const operationId = row.operationId;
  const pendingOperation = row.pendingOperation;
  return db.transaction(async tx => {
    const claimed = await tx
      .update(quarantineArtifactsTable)
      .set({
        status: "recovering",
        recoveryRequired: false,
        lastError: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(quarantineArtifactsTable.id, row.id),
          eq(quarantineArtifactsTable.operationId, operationId),
          eq(quarantineArtifactsTable.status, row.status),
          eq(quarantineArtifactsTable.updatedAt, row.updatedAt),
        ),
      )
      .returning();
    if (!claimed[0]) return null;
    await lifecycleEvent(
      tx,
      context,
      claimed[0],
      "upload.recovery_started",
      {
        artifactId: row.id,
        pendingOperation,
      },
      operationId,
    );
    return claimed[0];
  });
}

export async function recoverInterruptedUploadOperations(): Promise<number> {
  const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
  const rows = await db
    .select()
    .from(quarantineArtifactsTable)
    .where(
      or(
        eq(quarantineArtifactsTable.status, "recovery_required"),
        and(
          inArray(quarantineArtifactsTable.status, [
            "publishing",
            "deleting",
            "rejected",
            "recovering",
          ]),
          lte(quarantineArtifactsTable.updatedAt, staleBefore),
        ),
      ),
    )
    .limit(100);
  let recovered = 0;
  for (const row of rows) {
    if (!row.pendingOperation || !row.operationId) continue;
    const context = systemContext(row);
    const claimed = await claimRecoveryOperation(row, context);
    if (!claimed) continue;
    try {
      if (claimed.pendingOperation === "publish") {
        await finishRecoveredPublication(
          claimed,
          context,
          claimed.operationId!,
        );
      } else if (claimed.pendingOperation === "delete_rejected") {
        const directory = artifactDirectory(
          roots().quarantine,
          claimed.tenantId,
          claimed.id,
        );
        await removeManagedPath(roots().quarantine, directory);
        await finishPrivateDeletion(
          claimed,
          context,
          claimed.operationId!,
          "rejected",
          "review_rejected",
        );
      } else if (claimed.pendingOperation === "retention_delete") {
        const directory = artifactDirectory(
          roots().quarantine,
          claimed.tenantId,
          claimed.id,
        );
        await removeManagedPath(roots().quarantine, directory);
        await finishPrivateDeletion(
          claimed,
          context,
          claimed.operationId!,
          "deleted",
          "retention_policy_expired",
        );
      } else {
        throw new Error("unsupported_upload_recovery_operation");
      }
      recovered += 1;
    } catch (error) {
      await transitionToRecovery(
        claimed,
        context,
        claimed.pendingOperation!,
        claimed.operationId!,
        error,
      ).catch(recoveryError =>
        console.error("[uploads] Recovery state persistence failed", {
          artifactId: claimed.id,
          error:
            recoveryError instanceof Error
              ? recoveryError.message
              : "recovery_state_failed",
        }),
      );
    }
  }
  return recovered;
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
    const context = systemContext(row, "atlas-retention-worker");
    const operationId = crypto.randomUUID();
    const scheduled = await db.transaction(async tx => {
      const updated = await tx
        .update(quarantineArtifactsTable)
        .set({
          status: "deleting",
          pendingOperation: "retention_delete",
          operationId,
          recoveryRequired: false,
          lastError: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(quarantineArtifactsTable.id, row.id),
            eq(quarantineArtifactsTable.status, row.status),
          ),
        )
        .returning();
      if (!updated[0]) return null;
      await lifecycleEvent(
        tx,
        context,
        updated[0],
        "upload.retention_delete_scheduled",
        {
          artifactId: row.id,
          retentionExpiresAt: row.retentionExpiresAt.toISOString(),
        },
        operationId,
      );
      return updated[0];
    });
    if (!scheduled) continue;
    const directory = artifactDirectory(roots().quarantine, row.tenantId, row.id);
    try {
      await removeManagedPath(roots().quarantine, directory);
      await finishPrivateDeletion(
        scheduled,
        context,
        operationId,
        "deleted",
        "retention_policy_expired",
      );
      purged += 1;
    } catch (error) {
      await transitionToRecovery(
        scheduled,
        context,
        "retention_delete",
        operationId,
        error,
      );
    }
  }
  return purged;
}

export function startQuarantineRetentionWorker(): () => void {
  let retentionRunning = false;
  let recoveryRunning = false;
  const runRetention = async () => {
    if (retentionRunning) return;
    retentionRunning = true;
    try {
      await purgeExpiredQuarantineArtifacts();
    } catch (error) {
      console.error("[uploads] Retention purge failed", {
        error: error instanceof Error ? error.message : "retention_purge_failed",
      });
    } finally {
      retentionRunning = false;
    }
  };
  const runRecovery = async () => {
    if (recoveryRunning) return;
    recoveryRunning = true;
    try {
      await recoverInterruptedUploadOperations();
    } catch (error) {
      console.error("[uploads] Recovery worker failed", {
        error: error instanceof Error ? error.message : "recovery_worker_failed",
      });
    } finally {
      recoveryRunning = false;
    }
  };
  void runRecovery();
  void runRetention();
  const retentionTimer = setInterval(runRetention, 60 * 60 * 1000);
  const recoveryTimer = setInterval(runRecovery, 60 * 1000);
  retentionTimer.unref();
  recoveryTimer.unref();
  return () => {
    clearInterval(retentionTimer);
    clearInterval(recoveryTimer);
  };
}
