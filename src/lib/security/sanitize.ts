const SECRET_KEY_PATTERN =
  /(password|secret|token|authorization|cookie|apikey|api_key|privatekey|private_key|database_url|redis_url)/i;

const SECRET_VALUE_PATTERN =
  /(sk-[a-zA-Z0-9_-]{8,}|mongodb\+srv:\/\/\S+|postgres(?:ql)?:\/\/\S+|Bearer\s+[A-Za-z0-9\-._~+/]+=*)/gi;

export function redactSensitiveString(input: string): string {
  return input.replace(SECRET_VALUE_PATTERN, "[REDACTED]");
}

export function sanitizeForLog(value: unknown): unknown {
  if (typeof value === "string") {
    return redactSensitiveString(value);
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeForLog);
  }

  if (value && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      clean[k] = SECRET_KEY_PATTERN.test(k) ? "[REDACTED]" : sanitizeForLog(v);
    }
    return clean;
  }

  return value;
}

export function safeLogError(context: string, error: unknown): void {
  const message =
    error instanceof Error
      ? redactSensitiveString(error.message)
      : "Unexpected server error";

  console.error(
    JSON.stringify({
      level: "error",
      timestamp: new Date().toISOString(),
      context,
      message,
    })
  );
}