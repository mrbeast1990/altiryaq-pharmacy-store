import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getCustomerStatus } from "./accounts.server";
import { createTeryaqFlowClient, loadApprovedCatalog } from "./flow.server";

/** Visitors: always disconnected and empty, never calls Flow. */
export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async () =>
  createTeryaqFlowClient().getPublicCatalog(),
);

/** Signed-in callers only; products and prices are returned only while the account is approved. */
export const getApprovedCatalog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "no-store");
    return loadApprovedCatalog({
      getStatus: () => getCustomerStatus(context.supabase, context.userId),
      secret: process.env["FLOW_STORE_API_SECRET"],
    });
  });
