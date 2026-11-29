import { MockApiError } from "@/lib/mock-api";
import type { Vehicle } from "@/types/domain";

import type { MockDb } from "../db";

export type MarkVehicleSoldResult = {
  vehicle: Vehicle;
  stoppedCampaignIds: string[];
};

/**
 * Pure mock-DB transition for marking a vehicle as sold.
 * Updates the vehicle, appends an InventoryHistoryRecord, and explicitly stops
 * any active campaigns for that vehicle with an append-only CampaignHistoryRecord.
 */
export function markVehicleSoldInDb(
  db: MockDb,
  vehicleId: string,
  now: Date = new Date(),
): MarkVehicleSoldResult {
  const vehicle = db.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) {
    throw new MockApiError(`Vehicle ${vehicleId} not found`, 404);
  }
  if (vehicle.status === "sold") {
    throw new MockApiError(`Vehicle ${vehicle.stockReference} is already sold`, 409);
  }

  const nowIso = now.toISOString();
  const previousStatus = vehicle.status;
  vehicle.status = "sold";

  db.inventoryHistory.push({
    id: `ih-${vehicle.id}-${db.inventoryHistory.length + 1}`,
    vehicleId: vehicle.id,
    occurredAt: nowIso,
    type: "status_changed",
    from: previousStatus,
    to: "sold",
  });

  const stoppedCampaignIds: string[] = [];
  for (const campaign of db.campaigns) {
    if (campaign.vehicleId === vehicle.id && campaign.status === "active") {
      campaign.status = "stopped";
      campaign.endedAt = nowIso;
      stoppedCampaignIds.push(campaign.id);

      db.campaignHistory.push({
        id: `ch-${campaign.id}-${db.campaignHistory.length + 1}`,
        campaignId: campaign.id,
        vehicleId: vehicle.id,
        occurredAt: nowIso,
        type: "stopped",
        note: "Stopped automatically when vehicle was sold",
      });
    }
  }

  return { vehicle, stoppedCampaignIds };
}
