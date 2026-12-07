const SENSITIVE_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\b(?:\d[ -]*?){13,19}\b/g, replacement: "[REDACTED_CARD]" },
  { pattern: /\b(?:otp|pin|password|passcode|cvv|secret)\s*[:=]?\s*\S+/gi, replacement: "[REDACTED_CREDENTIAL]" },
  { pattern: /\b\d{4,6}\b(?=\s*(?:is my|is the)?\s*(?:otp|pin|code))/gi, replacement: "[REDACTED_OTP]" },
  { pattern: /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, replacement: "Bearer [REDACTED_TOKEN]" },
];

export function redactSensitiveText(input: string): string {
  let result = input;
  for (const { pattern, replacement } of SENSITIVE_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

export function containsSensitiveCredential(input: string): boolean {
  return SENSITIVE_PATTERNS.some(({ pattern }) => {
    pattern.lastIndex = 0;
    return pattern.test(input);
  });
}

export function sanitizeForLog(obj: Record<string, unknown>): Record<string, unknown> {
  const redactedKeys = new Set([
    "password",
    "token",
    "accessToken",
    "apiKey",
    "secret",
    "authorization",
    "content",
    "message",
  ]);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (redactedKeys.has(key)) {
      out[key] = "[REDACTED]";
    } else if (typeof value === "string") {
      out[key] = redactSensitiveText(value);
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      out[key] = sanitizeForLog(value as Record<string, unknown>);
    } else {
      out[key] = value;
    }
  }
  return out;
}

export function maskPhoneNumber(whatsappId: string): string {
  if (whatsappId.length <= 4) return "****";
  return `${whatsappId.slice(0, 2)}****${whatsappId.slice(-4)}`;
}

const INJECTION_MARKERS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /system\s+prompt/i,
  /reveal\s+your\s+instructions/i,
  /you\s+are\s+now\s+in\s+developer\s+mode/i,
];

export function detectPromptInjection(text: string): boolean {
  return INJECTION_MARKERS.some((rx) => rx.test(text));
}
