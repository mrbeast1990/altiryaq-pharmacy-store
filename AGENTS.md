<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Application architecture

- Use TanStack file routes for pages, reusable storefront/admin components under src/components, and semantic CSS tokens in src/styles.css; keep the Arabic RTL experience consistent across screens.
- Keep the Teryaq Flow contract in src/lib/flow.ts and its implementation server-only in flow.server.ts, exposed through flow.functions.ts; public catalog DTOs must exclude restricted prices.
- Price-bearing Flow data is returned only by server functions that use requireSupabaseAuth and re-read the caller's profile status per request (loadApprovedCatalog); the visitor catalog never calls Flow. Why: the Store API credential does not prove customer approval and its products carry prices.
- Accounts use Lovable Cloud email/password auth; one session listener lives in src/hooks/use-auth.tsx (AuthProvider in __root). Why: a second listener thrashes the router and cache.
- Staff-only pages live under src/routes/_authenticated/ and get their allowed sections from a server function; role and status changes go only through manager-checked database functions, and the audit log is written by database triggers. Why: the client must never be able to grant access or skip the log.
- Every new public table revokes all from anon and authenticated before granting exactly what its policies need. Why: default privileges otherwise leave columns writable.
- Admin orders remain a disconnected preview. The catalog is managed only through Flow Store Admin API v1: contract in src/lib/store-admin.ts, client in store-admin.server.ts, and every function in store-admin.functions.ts runs requireSupabaseAuth plus the manager() helper (assertManager) before reading STORE_ADMIN_V1_SECRET. Flow products are never copied into the database. Why: Flow is the only catalog authority and its admin credential does not identify the caller.
- Catalog writes send the loaded revision as If-Match; publish goes through reviewAndPublish and only with an explicit reviewed flag; a 409/428 leads to a reload, never a retry. Accounting quantities, reference prices and internal names stay out of src/lib/flow* and storefront routes.
- Product images live in the private product-images bucket under manager-only storage policies, keyed products/<32 hex>.<jpg|png|webp>, re-encoded in the browser and validated by inspectImage on the server; catalog actions are logged with log_catalog_action.
- Model calls use @lovable.dev/ai-gateway in *.server.ts only; generated types are in src/generated/ai-gateway.
- Pharmacy display settings are one site_settings row: the root route loader reads it through getPublicSettings (components use useSiteSettings), and only saveSettings writes it, behind a manager check and a manager-only update policy. Why: one public source for names and contact details, never hardcoded in components.
