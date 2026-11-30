import { Badge } from "@/components/ui/badge";
import type { CampaignStatus } from "@/types/domain";

const CAMPAIGN_BADGE: Record<
  CampaignStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  active: { label: "Active", variant: "default" },
  activation_failed: { label: "Activation failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
  stopped: { label: "Stopped (sold)", variant: "secondary" },
  upgraded: { label: "Upgraded", variant: "secondary" },
};

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const badge = CAMPAIGN_BADGE[status];
  return <Badge variant={badge.variant}>{badge.label}</Badge>;
}
