# Current work

- [x] Build Arabic storefront, category browsing, empty catalog and cart.
- [x] Build account and password recovery screens without authentication.
- [x] Build disconnected admin dashboard and typed Flow boundary.
- [x] Check desktop/mobile navigation, forms and empty states.

- [x] Activate email/password accounts, customer profiles and approval, staff roles, protected /admin and audit log.
- [x] Save pharmacy settings (names, contact, hours, delivery, banner) for managers and show them on the storefront.
- [x] Add a manager-only manual Teryaq Flow connection test in حالة الربط.

- [x] Manager-only catalog management in /admin through Flow Store Admin API v1: item search, drafts, image upload, text suggestions, preview, reviewed publish and hide.

## Waiting on the owner

- Add STORE_ADMIN_V1_SECRET in Project Settings → Secrets; until then catalog management shows a missing-key state and writes nothing. Live catalog calls have not been tested.
- Customers cannot see uploaded product images until Flow offers an approved image delivery mechanism.

## Disconnected by initial scope

- Server-confirmed ordering is not built yet.
- Flow Store API v1 adapter is built and gated to approved customers; the manager-only connection diagnostic is available, but live connectivity was not tested in this check.
- Visitor catalog stays empty until Flow offers a price-free endpoint; product detail pages, stock and ordering are not built.
- Category and order changes, real exports and WhatsApp checkout remain disabled.
- Real pharmacy logo has not been supplied; address, contact numbers and hours are blank until a manager enters them in إعدادات المتجر.
