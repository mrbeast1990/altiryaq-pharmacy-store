import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertManager, getCustomerStatus } from "./accounts.server";
import type { FlowConnectionTestResult } from "./flow";
import { createTeryaqFlowClient, diagnoseFlowConnection, loadApprovedCatalog } from "./flow.server";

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

/** Manager only: a manual connectivity check. No products, prices or credentials are returned. */
export const testFlowConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FlowConnectionTestResult> => {
    setResponseHeader("Cache-Control", "no-store");
    await assertManager(context.supabase, context.userId);
    return diagnoseFlowConnection({ secret: process.env["FLOW_STORE_API_SECRET"] });
  });
