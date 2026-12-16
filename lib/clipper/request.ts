import { logError } from "./log";

/** Largest JSON body the booking API reads. Real payloads are well under 1 KB. */
const MAX_JSON_BODY_BYTES = 16 * 1024;

type Rejected = { ok: false; response: Response };
type JsonBody<T> = { ok: true; body: T } | Rejected;

/** The booking API's error response. */
export function jsonError(status: number, error: string): Response {
  return Response.json({ ok: false, error }, { status });
}

/** A trimmed, non-empty string, or undefined. */
export function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/** Runs `handler`, turning anything it throws into a logged 500 that tells the customer `userError`. */
export async function withErrorResponse(
  handler: () => Promise<Response>,
  failure: { log: string; userError: string; fields?: Record<string, unknown> },
): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    logError(failure.log, error, failure.fields);
    return jsonError(500, failure.userError);
  }
}

function reject(status: 400 | 413, error: string): Rejected {
  return { ok: false, response: jsonError(status, error) };
}

/**
 * Reads a JSON object body, refusing it once it passes MAX_JSON_BODY_BYTES instead of buffering it
 * whole: an isolate has 128 MB of memory, and Cloudflare accepts request bodies up to 100 MB.
 */
export async function readJsonBody<T extends object>(request: Request): Promise<JsonBody<T>> {
  if (Number(request.headers.get("content-length")) > MAX_JSON_BODY_BYTES) {
    return reject(413, "Request body is too large.");
  }

  const text = await readAtMost(request.body, MAX_JSON_BODY_BYTES);
  if (text === null) return reject(413, "Request body is too large.");

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reject(400, "Request body must be valid JSON.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return reject(400, "Request body must be a JSON object.");
  }
  return { ok: true, body: body as T };
}

/** The whole stream as text, or null once it passes `maxBytes`: Content-Length can be missing or wrong. */
async function readAtMost(
  stream: ReadableStream<Uint8Array<ArrayBuffer>> | null,
  maxBytes: number,
): Promise<string | null> {
  if (!stream) return "";

  const reader = stream.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new Blob(chunks).text();
}
