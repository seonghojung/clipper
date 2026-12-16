// Structured JSON logs, so Workers Logs can search and filter by field.

type LogFields = Record<string, unknown>;

/** An Error's message, and its cause's (Drizzle wraps the D1 error, which says what failed). */
function errorFields(error: unknown): LogFields {
  if (!(error instanceof Error)) return { error: String(error) };
  return {
    error: error.message,
    errorName: error.name,
    cause: error.cause instanceof Error ? error.cause.message : undefined,
  };
}

export function logInfo(message: string, fields: LogFields = {}): void {
  console.log(JSON.stringify({ message, ...fields }));
}

export function logError(message: string, error: unknown, fields: LogFields = {}): void {
  console.error(JSON.stringify({ message, ...fields, ...errorFields(error) }));
}
