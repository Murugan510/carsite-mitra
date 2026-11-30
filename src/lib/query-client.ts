import { QueryClient, isServer } from "@tanstack/react-query";

import { MockApiError } from "./mock-api";

/** Max retries for transient (5xx / network) query failures. */
const MAX_QUERY_RETRIES = 2;

/**
 * Client errors (400–499: forbidden, not found, conflict, validation) won't change on a
 * retry, so they show their error state at once. Only transient failures are retried.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof MockApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < MAX_QUERY_RETRIES;
}

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Avoid refetching immediately after hydration on the client.
        staleTime: 60 * 1000,
        refetchOnWindowFocus: false,
        retry: shouldRetryQuery,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

/**
 * Server: always a fresh client per request (no data shared between users).
 * Browser: a single client reused for the app's lifetime, so a React suspend
 * during the initial render doesn't throw the cache away.
 */
export function getQueryClient() {
  if (isServer) return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}
