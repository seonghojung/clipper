/** Largest JSON body the booking API reads. Real payloads are well under 1 KB. */
export const MAX_JSON_BODY_BYTES = 16 * 1024;

type Rejected = { ok: false; response: Response };
type JsonBody<T> = { ok: true; body: T } | Rejected;

function reject(status: 400 | 413, error: string): Rejected {
  return { ok: false, response: Response.json({ ok: false, error }, { status }) };
}

/**
 * Reads a JSON object body, refusing it once it passes `maxBytes` instead of buffering it whole:
 * an isolate has 128 MB of memory, and Cloudflare accepts request bodies up to 100 MB.
 */
export async function readJsonBody<T extends object>(
  request: Request,
  maxBytes: number = MAX_JSON_BODY_BYTES,
): Promise<JsonBody<T>> {
  if (Number(request.headers.get("content-length")) > maxBytes) {
    return reject(413, "Request body is too large.");
  }

  const bytes = await readAtMost(request.body, maxBytes);
  if (!bytes) return reject(413, "Request body is too large.");

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return reject(400, "Request body must be valid JSON.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return reject(400, "Request body must be a JSON object.");
  }
  return { ok: true, body: body as T };
}

/** The whole stream, or null once it passes `maxBytes`: Content-Length can be missing or wrong. */
async function readAtMost(
  stream: ReadableStream<Uint8Array> | null,
  maxBytes: number,
): Promise<Uint8Array | null> {
  if (!stream) return new Uint8Array();

  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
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

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
