import { createServerFn } from "@tanstack/react-start";
import { createTeryaqFlowClient } from "./flow.server";
export const getPublicCatalog = createServerFn({ method: "GET" }).handler(async () =>
  createTeryaqFlowClient().getPublicCatalog(),
);
