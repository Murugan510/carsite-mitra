/**
 * Helpers for the mock API layer. Feature services call these instead of
 * `fetch` so the UI exercises real loading and error states without a backend.
 */

const DEFAULT_LATENCY_MS = 400;

export class MockApiError extends Error {
  constructor(
    message: string,
    public readonly status: number = 500,
  ) {
    super(message);
    this.name = "MockApiError";
  }
}

export function delay(ms: number = DEFAULT_LATENCY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Resolve `data` after simulated network latency. Returns a copy so callers can't mutate the mock source. */
export async function mockResponse<T>(
  data: T,
  latencyMs: number = DEFAULT_LATENCY_MS,
): Promise<T> {
  await delay(latencyMs);
  return structuredClone(data);
}
