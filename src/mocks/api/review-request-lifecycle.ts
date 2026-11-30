import type { ReviewRequestStatus, UserRole } from "@/types/domain";

import type { MockDb } from "../db";

/**
 * Closes the vehicle's open Marketing review request, if there is one, and appends the
 * history record. Called by the handlers whose outcome settles the request:
 * - activation / retry succeeded → `approved` (linked to the campaign)
 * - recommendation rejected or deferred, vehicle sold → `withdrawn`
 * No other mock API imports, so vehicles.ts and vehicle-detail.ts can both use it.
 */
export function closeOpenReviewRequest(
  db: MockDb,
  input: {
    vehicleId: string;
    status: Exclude<ReviewRequestStatus, "open">;
    role: UserRole | null;
    note: string;
    campaignId?: string;
  },
  now: Date,
): void {
  const request = db.reviewRequests.find(
    (r) => r.vehicleId === input.vehicleId && r.status === "open",
  );
  if (!request) return;
  const nowIso = now.toISOString();
  request.status = input.status;
  request.closedAt = nowIso;
  request.closedByRole = input.role;
  request.closeNote = input.note;
  if (input.campaignId) request.campaignId = input.campaignId;
  db.reviewRequestHistory.push({
    id: `rh-${request.id}-${db.reviewRequestHistory.length + 1}`,
    requestId: request.id,
    vehicleId: request.vehicleId,
    occurredAt: nowIso,
    type: input.status,
    role: input.role,
    note: input.note,
  });
}
