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
