import crypto from "crypto";
import path from "path";

export type UploadKind =
  | "image"
  | "pdf"
  | "dicom"
  | "document"
  | "text";

export interface UploadInspection {
  originalName: string;
  safeName: string;
  declaredMimeType: string;
  detectedMimeType: string;
  kind: UploadKind;
  sha256: string;
  sizeBytes: number;
  requiresManualDerivative: boolean;
  limitations: string[];
}

const EICAR_MARKER = "EICAR-STANDARD-ANTIVIRUS-TEST-FILE";

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  return bytes.every((byte, index) => buffer[index] === byte);
}

function ascii(buffer: Buffer, start: number, length: number): string {
  return buffer.subarray(start, start + length).toString("ascii");
}

function isUtf8Text(buffer: Buffer): boolean {
  if (buffer.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return true;
  } catch {
    return false;
  }
}

export function sanitizeUploadName(name: string): string {
  const base = path.basename(name || "upload")
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[^A-Za-z0-9._ -]/g, "_")
    .replace(/\s+/g, " ")
    .trim();
  const safe = base || "upload";
  return safe.slice(0, 180);
}

export function containsEicarMarker(buffer: Buffer): boolean {
  return buffer.toString("latin1").includes(EICAR_MARKER);
}

function detectMime(
  buffer: Buffer,
  originalName: string,
  declaredMimeType: string,
): { mime: string; kind: UploadKind; manual: boolean } {
  const extension = path.extname(originalName).toLowerCase();
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) {
    return { mime: "image/jpeg", kind: "image", manual: false };
  }
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", kind: "image", manual: false };
  }
  if (ascii(buffer, 0, 6) === "GIF87a" || ascii(buffer, 0, 6) === "GIF89a") {
    return { mime: "image/gif", kind: "image", manual: false };
  }
  if (ascii(buffer, 0, 4) === "RIFF" && ascii(buffer, 8, 4) === "WEBP") {
    return { mime: "image/webp", kind: "image", manual: false };
  }
  if (ascii(buffer, 0, 2) === "BM") {
    return { mime: "image/bmp", kind: "image", manual: false };
  }
  if (
    startsWith(buffer, [0x49, 0x49, 0x2a, 0x00]) ||
    startsWith(buffer, [0x4d, 0x4d, 0x00, 0x2a])
  ) {
    return { mime: "image/tiff", kind: "image", manual: false };
  }
  if (ascii(buffer, 0, 5) === "%PDF-") {
    return { mime: "application/pdf", kind: "pdf", manual: true };
  }
  if (buffer.length >= 132 && ascii(buffer, 128, 4) === "DICM") {
    return { mime: "application/dicom", kind: "dicom", manual: true };
  }
  if (startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    return { mime: "application/msword", kind: "document", manual: true };
  }
  if (
    startsWith(buffer, [0x50, 0x4b, 0x03, 0x04]) &&
    extension === ".docx" &&
    declaredMimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return {
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      kind: "document",
      manual: true,
    };
  }
  if (
    isUtf8Text(buffer) &&
    (declaredMimeType === "text/plain" ||
      declaredMimeType === "text/csv" ||
      extension === ".txt" ||
      extension === ".csv")
  ) {
    return {
      mime: extension === ".csv" || declaredMimeType === "text/csv" ? "text/csv" : "text/plain",
      kind: "text",
      manual: false,
    };
  }
  throw new Error("file_signature_not_supported");
}

function expectedDeclaredTypes(detected: string): string[] {
  const groups: Record<string, string[]> = {
    "image/jpeg": ["image/jpeg", "image/jpg"],
    "image/png": ["image/png"],
    "image/gif": ["image/gif"],
    "image/webp": ["image/webp"],
    "image/bmp": ["image/bmp", "image/x-ms-bmp"],
    "image/tiff": ["image/tiff"],
    "application/pdf": ["application/pdf"],
    "application/dicom": ["application/dicom", "application/octet-stream"],
    "application/msword": ["application/msword", "application/octet-stream"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/zip",
      "application/octet-stream",
    ],
    "text/plain": ["text/plain", "application/octet-stream"],
    "text/csv": ["text/csv", "text/plain", "application/vnd.ms-excel"],
  };
  return groups[detected] ?? [];
}

function detectActiveContent(buffer: Buffer, mime: string): void {
  if (mime !== "application/pdf") return;
  const sample = buffer.toString("latin1");
  if (/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia)\b/i.test(sample)) {
    throw new Error("active_pdf_content_rejected");
  }
}

export function inspectUpload(input: {
  buffer: Buffer;
  originalName: string;
  declaredMimeType: string;
  maxBytes?: number;
}): UploadInspection {
  const maxBytes = input.maxBytes ?? 25 * 1024 * 1024;
  if (!Buffer.isBuffer(input.buffer) || input.buffer.length === 0) {
    throw new Error("empty_upload_rejected");
  }
  if (input.buffer.length > maxBytes) throw new Error("upload_size_limit_exceeded");
  if (containsEicarMarker(input.buffer)) throw new Error("malware_test_signature_detected");

  const safeName = sanitizeUploadName(input.originalName);
  const detected = detectMime(input.buffer, safeName, input.declaredMimeType);
  if (!expectedDeclaredTypes(detected.mime).includes(input.declaredMimeType)) {
    throw new Error("declared_mime_does_not_match_signature");
  }
  detectActiveContent(input.buffer, detected.mime);

  const limitations = [
    "Automated inspection does not establish that the artifact is de-identified.",
    "Human confirmation is required before publication to the clinical network.",
  ];
  if (detected.manual) {
    limitations.push(
      "This format requires an approved redacted derivative; the quarantined original is never published.",
    );
  }
  if (detected.kind === "image" || detected.kind === "dicom") {
    limitations.push("Burned-in text may contain identifiers and requires visual review.");
  }

  return {
    originalName: input.originalName,
    safeName,
    declaredMimeType: input.declaredMimeType,
    detectedMimeType: detected.mime,
    kind: detected.kind,
    sha256: crypto.createHash("sha256").update(input.buffer).digest("hex"),
    sizeBytes: input.buffer.length,
    requiresManualDerivative: detected.manual,
    limitations,
  };
}
