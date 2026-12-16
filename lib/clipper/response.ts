/** The `error` message of a failed Clipper API response, or `fallback` when it has none. */
export async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error || fallback;
  } catch {
    return fallback;
  }
}
