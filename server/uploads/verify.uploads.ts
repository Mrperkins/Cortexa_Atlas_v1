import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { redactPhi } from "./deidentify.ts";
import {
  containsEicarMarker,
  inspectUpload,
  sanitizeUploadName,
} from "./inspection.ts";

const text = Buffer.from(
  "Patient Name: Jane Example\nDOB: 01/02/1980\nMRN: ABC-12345\n" +
  "Phone: (817) 555-1212\nEmail: jane@example.test\nClinical finding: ataxia.",
);
const inspected = inspectUpload({
  buffer: text,
  originalName: "../../unsafe chart.txt",
  declaredMimeType: "text/plain",
});
assert.equal(inspected.kind, "text");
assert.equal(inspected.detectedMimeType, "text/plain");
assert.equal(inspected.safeName.includes(".."), false);
assert.equal(sanitizeUploadName("\0../../chart.txt"), "chart.txt");

const redacted = redactPhi(text.toString("utf8"));
assert.doesNotMatch(redacted.redactedText, /Jane Example/);
assert.doesNotMatch(redacted.redactedText, /01\/02\/1980/);
assert.doesNotMatch(redacted.redactedText, /ABC-12345/);
assert.doesNotMatch(redacted.redactedText, /jane@example\.test/);
assert.match(redacted.redactedText, /Clinical finding: ataxia/);
assert.ok(redacted.findings.length >= 4);

const png = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
]);
assert.equal(
  inspectUpload({
    buffer: png,
    originalName: "image.png",
    declaredMimeType: "image/png",
  }).detectedMimeType,
  "image/png",
);
assert.throws(() =>
  inspectUpload({
    buffer: png,
    originalName: "image.pdf",
    declaredMimeType: "application/pdf",
  }),
);

assert.throws(
  () =>
    inspectUpload({
      buffer: Buffer.from("%PDF-1.7\n1 0 obj\n<< /OpenAction << /S /JavaScript >> >>\nendobj"),
      originalName: "active.pdf",
      declaredMimeType: "application/pdf",
    }),
  /active_pdf_content_rejected/,
);

const eicar = Buffer.from(
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*",
);
assert.equal(containsEicarMarker(eicar), true);
assert.throws(() =>
  inspectUpload({
    buffer: eicar,
    originalName: "eicar.txt",
    declaredMimeType: "text/plain",
  }),
);

const routesSource = readFileSync(new URL("../routes.ts", import.meta.url), "utf8");
assert.match(routesSource, /multer\.memoryStorage/);
assert.match(routesSource, /publicationRequiresHumanApproval/);
assert.doesNotMatch(routesSource, /sendFile\(filePath\)/);
assert.doesNotMatch(routesSource, /filename:\s*f\.filename/);

const quarantineSource = readFileSync(
  new URL("./quarantine.ts", import.meta.url),
  "utf8",
);
assert.match(quarantineSource, /appendDomainEventInTransaction/);
assert.match(quarantineSource, /upload\.publication_staged/);
assert.match(quarantineSource, /recovery_required/);
assert.match(quarantineSource, /recoverInterruptedUploadOperations/);
assert.match(quarantineSource, /fs\.copyFile/);
assert.doesNotMatch(quarantineSource, /async function movePrivateFile/);

console.log("upload-quarantine proof passed");
