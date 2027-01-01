import { getIntegrationStatus } from "@/lib/utils/env";
import { ok } from "@/lib/utils/http";

export async function GET() {
  return ok({
    status: "ok",
    service: "gigplan-backend",
    integrations: getIntegrationStatus(),
    timestamp: new Date().toISOString(),
  });
}
