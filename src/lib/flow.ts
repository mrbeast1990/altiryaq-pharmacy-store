/** Public catalog records deliberately exclude selling prices and accounting names. */
export interface PublicCatalogProduct {
  id: string;
  displayName: string;
  description: string;
  imageUrl: string;
  categoryId: string;
  available: boolean;
  displayOrder: number;
}
export type CatalogSnapshot =
  | { status: "disconnected"; products: []; reason: "not_configured" }
  | { status: "connected"; products: PublicCatalogProduct[] };
export interface TeryaqFlowClient {
  getPublicCatalog(): Promise<CatalogSnapshot>;
}

/** A price-bearing product. Only ever sent to a signed-in customer whose account is approved. */
export interface ApprovedCatalogProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  imageUrl: string;
  price: number | null;
  priceUnit: string;
  featured: boolean;
  /** Flow Store API v1 does not report stock. */
  availability: "unknown";
}

/** What the signed-in caller gets. Every state except "connected" carries no products. */
export type ApprovedCatalog =
  | { status: "connected"; products: ApprovedCatalogProduct[] }
  | { status: "locked"; reason: "pending" | "rejected" | "unverified"; products: [] }
  | { status: "unavailable"; reason: "not_configured" | "unavailable"; products: [] };

/** Safe manager-only connectivity result. It never contains product records or credentials. */
export type FlowConnectionTestResult =
  | { status: "connected"; productCount: number }
  | { status: "rejected" | "unavailable" | "not_configured" };
