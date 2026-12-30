import type { TeryaqFlowClient } from "./flow";
/** Integration boundary only. No operational URL or credentials have been supplied.
 * Replace with a reviewed, authenticated Flow adapter when its API contract exists.
 * Restricted prices, availability confirmation and ordering must remain server-only.
 */
export function createTeryaqFlowClient(): TeryaqFlowClient {
  return {
    async getPublicCatalog() {
      return { status: "disconnected", products: [], reason: "not_configured" };
    },
  };
}
