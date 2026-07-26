export interface PhiFindingSummary {
  category: string;
  count: number;
}

export interface RedactionResult {
  redactedText: string;
  findings: PhiFindingSummary[];
  method: "deterministic_safe_harbor_screen_v1";
  limitations: string[];
}

interface Pattern {
  category: string;
  expression: RegExp;
  replacement: string | ((match: string) => string);
}

const PATTERNS: Pattern[] = [
  {
    category: "email_address",
    expression: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: "[REDACTED_EMAIL]",
  },
  {
    category: "social_security_number",
    expression: /\b\d{3}[- ]?\d{2}[- ]?\d{4}\b/g,
    replacement: "[REDACTED_SSN]",
  },
  {
    category: "phone_or_fax",
    expression: /(?<!\d)(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}(?!\d)/g,
    replacement: "[REDACTED_PHONE]",
  },
  {
    category: "internet_address",
    expression: /\b(?:https?:\/\/|www\.)[^\s<>{}]+/gi,
    replacement: "[REDACTED_URL]",
  },
  {
    category: "ip_address",
    expression: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    replacement: "[REDACTED_IP]",
  },
  {
    category: "medical_record_identifier",
    expression: /\b(?:MRN|FIN|ACCOUNT|PATIENT\s*ID|ENCOUNTER\s*ID)\s*[:#-]\s*[A-Z0-9-]{4,}\b/gi,
    replacement: "[REDACTED_RECORD_ID]",
  },
  {
    category: "date_of_birth",
    expression: /\b(?:DOB|DATE\s+OF\s+BIRTH)\s*[:#-]?\s*(?:\d{1,2}[/-]){2}\d{2,4}\b/gi,
    replacement: "[REDACTED_DOB]",
  },
  {
    category: "calendar_date",
    expression: /\b(?:19|20)\d{2}[-/](?:0?[1-9]|1[0-2])[-/](?:0?[1-9]|[12]\d|3[01])\b/g,
    replacement: "[REDACTED_DATE]",
  },
  {
    category: "calendar_date",
    expression: /\b(?:0?[1-9]|1[0-2])[/-](?:0?[1-9]|[12]\d|3[01])[/-](?:19|20)?\d{2}\b/g,
    replacement: "[REDACTED_DATE]",
  },
  {
    category: "named_patient",
    expression: /\b(?:PATIENT\s+NAME|NAME)\s*[:#-]\s*[A-Z][A-Z' -]{1,80}\b/gi,
    replacement: "[REDACTED_NAME]",
  },
  {
    category: "street_address",
    expression: /\b\d{1,6}\s+[A-Z0-9.' -]{2,60}\s(?:ST|STREET|AVE|AVENUE|RD|ROAD|BLVD|DR|DRIVE|LN|LANE|CT|COURT)\b/gi,
    replacement: "[REDACTED_ADDRESS]",
  },
  {
    category: "zip_code",
    expression: /\b(?:ZIP|POSTAL\s+CODE)\s*[:#-]?\s*\d{5}(?:-\d{4})?\b/gi,
    replacement: "[REDACTED_POSTAL_CODE]",
  },
];

export function redactPhi(text: string): RedactionResult {
  let redactedText = text.replace(/\r\n/g, "\n");
  const counts = new Map<string, number>();

  for (const pattern of PATTERNS) {
    redactedText = redactedText.replace(pattern.expression, (...args: unknown[]) => {
      const match = String(args[0]);
      counts.set(pattern.category, (counts.get(pattern.category) ?? 0) + 1);
      return typeof pattern.replacement === "function"
        ? pattern.replacement(match)
        : pattern.replacement;
    });
  }

  return {
    redactedText,
    findings: Array.from(counts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((left, right) => left.category.localeCompare(right.category)),
    method: "deterministic_safe_harbor_screen_v1",
    limitations: [
      "Automated redaction is a screening aid, not a certification of HIPAA de-identification.",
      "Unlabeled names, uncommon identifiers, embedded images, and contextual re-identification risk may remain.",
      "A qualified human reviewer must approve the derivative before network publication.",
    ],
  };
}
